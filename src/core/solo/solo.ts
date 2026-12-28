/**
 * A solo over a band's chords (ft_1_82): phrases made of a soloist's own cells (`cells.ts`). Inside a phrase each cell runs on
 * into the next by step, so chord changes are crossed the way players cross them; between phrases there is a breath, and the
 * next begins near where the last one ended, anywhere in the bar. A plan above it says how long each phrase is, how high it
 * lies and which take up an idea heard before and change it. Every joint is drawn at once by the exact chain of core_21, so
 * no phrase runs into a dead end. Pure: one seed gives one solo.
 */
import { pitchClass } from '../chart/pitch.ts';
import { swungTick } from '../chart/swing.ts';
import { PPQ } from '../chart/time.ts';
import type { Random } from '../random.ts';
import { ExactChain, type ChainModel } from '../templates/index.ts';
import { BORROWED, COLOUR_SCALES, type Cell, type Colour } from './cells.ts';

/** One chord of the form: its root as a pitch class. */
export interface SoloChord {
  readonly tick: number;
  readonly ticks: number;
  readonly root: number;
  readonly colour: Colour;
}

export interface SoloNote {
  readonly tick: number;
  readonly dur: number;
  readonly midi: number;
}

export interface SoloPhrase {
  readonly notes: readonly SoloNote[];
  /** What it began with: something new, a riff or that riff again over the chord now, or the opening of an earlier phrase and what was done to it. */
  readonly idea: 'new' | 'riff' | 'again' | Change;
}

export interface SoloRequest {
  readonly chords: readonly SoloChord[];
  readonly cells: readonly Cell[];
  readonly range: { readonly low: number; readonly high: number };
  /** 0 to 1: how long its phrases are, and how often it takes up an idea and changes it. */
  readonly talk: number;
  readonly develop: number;
  /** Rhythms (`rhythmOf`) of riffs heard lately: it opens with another, where there is one. */
  readonly heard?: readonly string[];
  /** For trials: cells drawn without regard to what came before. */
  readonly loose?: boolean;
}

/** A riff's rhythm from its first note on, by which a listener knows it again whatever its notes are. */
export const rhythmOf = (notes: readonly SoloNote[]): string => notes.map((n) => `${n.tick - notes[0]!.tick}:${n.dur}`).join(' ');

const EIGHTH = PPQ / 2;
/** Cells meet on the first and the third beat. */
const SLOT = 2 * PPQ;

/**
 * `AX-3 provisional:` measured on 207 swing solos of the Weimar Jazz Database (4,477 phrases, 100 to 240 beats a minute); the
 * weights of joints by the blind boards.
 */
export const SOLO_RULES = {
  /** Beats from a phrase's first note to its last, and from that to the next phrase, at a tenth, a quarter, half, three quarters and nine tenths of them. */
  length: [1.8, 3.5, 6.3, 11.5, 17],
  rest: [1.5, 2, 2.8, 4, 5.5],
  /** How likely a joint of so many half steps is, up or down. */
  joint: [0.12, 1.5, 1.4, 0.9, 0.7, 0.7, 0.04, 0.35, 0.12, 0.12],
  /** And the step from one phrase's last note to the next one's first: how far it still feels near. */
  near: 7,
  /** Solos lie this much higher at their top, which comes at this part of them. */
  arc: 5,
  top: 0.75,
  drafts: 24,
  /** A line going one way for more notes than this is a scale. */
  run: 8,
  span: 19,
  /** How often the last note of a cell gives way to one that leans into the next cell. */
  lean: 0.3,
  /** Even eighths in a row before a beat is told another way: three quarters of the players' runs are no longer than two, nine in ten than five. */
  even: [2, 6],
  /** Notes in a row that keep within a third or so go round in a circle after this many. */
  circle: 8,
  /** A riff's place in a solo: it opens it, and comes again after so many beats. */
  theme: 40,
} as const;

/** What is done to an idea when it comes back: moved to the chord now, a note left out, a turn put in, or begun half a beat later. */
export const CHANGES = ['moved', 'thinned', 'turned', 'later'] as const;
export type Change = (typeof CHANGES)[number];

const AT = [0.1, 0.25, 0.5, 0.75, 0.9] as const;
/** A number spread as the measured ones are. */
function spread(marks: readonly number[], u: number): number {
  const x = Math.min(0.97, Math.max(0.03, u));
  const i = Math.min(AT.length - 2, Math.max(0, AT.findIndex((a) => a >= x) - 1));
  const slope = (marks[i + 1]! - marks[i]!) / (AT[i + 1]! - AT[i]!);
  return marks[i]! + (x - AT[i]!) * slope;
}

export const chordAt = (chords: readonly SoloChord[], tick: number): SoloChord => chords.find((c) => tick < c.tick + c.ticks) ?? chords.at(-1)!;
const scaleHas = (c: SoloChord, midi: number) => COLOUR_SCALES[c.colour].scale.includes(pitchClass(midi - c.root));
const restsOn = (c: SoloChord, midi: number) => COLOUR_SCALES[c.colour].rests.includes(pitchClass(midi - c.root));

/**
 * An idea `shift` ticks later over the chords there, begun near `near`: the same rhythm and shape, each note moved to where it
 * fits; null where it fits badly.
 */
export function movedOver(notes: readonly SoloNote[], shift: number, chords: readonly SoloChord[], near: number, plays: (midi: number) => boolean, random: Random): SoloNote[] | null {
  let best: { cost: number; notes: SoloNote[] } | null = null;
  for (let move = -9; move <= 9; move++) {
    let cost = Math.abs(notes[0]!.midi + move - near) / 14 + random.next() * 0.5 + (move === 0 ? 0.5 : 0);
    const moved = notes.map((n, i): SoloNote => {
      const tick = n.tick + shift;
      const chord = chordAt(chords, tick);
      const midi = n.midi + move;
      const next = notes[i + 1];
      // a note that is held must be one to rest on
      if (n.dur > EIGHTH && !restsOn(chord, midi)) {
        const rest = [1, -1, 2, -2].map((d) => midi + d).find((m) => restsOn(chord, m));
        cost += rest === undefined ? 9 : 0.8;
        return { ...n, tick, midi: rest ?? midi };
      }
      // a note from outside may stay where it leans into the next
      if (scaleHas(chord, midi) || (next && tick % PPQ !== 0 && Math.abs(next.midi - n.midi) === 1)) {
        if (tick % PPQ === 0 && !restsOn(chord, midi)) cost += 0.6;
        return { ...n, tick, midi };
      }
      cost += 0.7;
      return { ...n, tick, midi: scaleHas(chord, midi - 1) ? midi - 1 : midi + 1 };
    });
    const tail = moved.at(-1)!;
    if (!restsOn(chordAt(chords, tail.tick), tail.midi)) cost += 1;
    // the shape is what is known again
    if (moved.some((n, i) => i > 0 && Math.sign(n.midi - moved[i - 1]!.midi) !== Math.sign(notes[i]!.midi - notes[i - 1]!.midi))) continue;
    if (moved.some((n) => !plays(n.midi))) continue;
    if (!best || cost < best.cost) best = { cost, notes: moved };
  }
  return best && best.cost < 0.45 * notes.length ? best.notes : null;
}

/** A cell laid on the keys at a moment. */
interface Laid {
  readonly cell: Cell;
  readonly notes: readonly SoloNote[];
}

interface Way {
  readonly laid: Laid;
  readonly weight: number;
  readonly slots: number;
}

class Soloist {
  /** Cells played lately, the latest last. */
  private used: Cell[] = [];
  constructor(private readonly r: SoloRequest, private readonly random: Random) {}

  /** The cells that can stand at `tick`, from `from` on where the phrase begins inside them. */
  private ways(tick: number, role: Cell['role'], from: number, end: number, centre: number): Way[] {
    const chord = chordAt(this.r.chords, tick);
    const room = chord.tick + chord.ticks - tick;
    const sources = [{ from: chord.colour, up: 0, weight: 1 }, ...BORROWED[chord.colour]];
    return sources.flatMap(({ from: colour, up, weight }) => this.r.cells.filter((c) => c.over === colour && c.role === role).flatMap((cell): Way[] => {
      if (role === 'line' && (cell.ticks > room || tick + cell.ticks > end)) return [];
      const own = cell.notes.filter((n) => tick + n.at >= from);
      if (own.length === 0 || tick + own[0]!.at !== Math.max(from, tick + cell.notes[0]!.at)) return [];
      // the last note of a phrase is one of the chord's
      if (role === 'close' && up !== 0) return [];
      const out: Way[] = [];
      for (let base = this.r.range.low - 24 + pitchClass(chord.root + up - this.r.range.low); base <= this.r.range.high; base += 12) {
        const notes = own.map((n) => ({ tick: tick + n.at, dur: n.len, midi: base + n.half }));
        if (notes.some((n) => n.midi < this.r.range.low || n.midi > this.r.range.high)) continue;
        const mean = notes.reduce((s, n) => s + n.midi, 0) / notes.length;
        const height = this.r.loose ? 1 : Math.exp(-(((mean - centre) / 7) ** 2));
        // long cells are few beside the short ones that would fill their room
        out.push({ laid: { cell, notes }, weight: weight * height * (cell.ticks > SLOT ? 1.5 : 1), slots: Math.max(1, cell.ticks / SLOT) });
      }
      return out;
    }));
  }

  private joint(from: number, to: number): number {
    if (this.r.loose) return 1;
    return SOLO_RULES.joint[Math.abs(to - from)] ?? 0.01;
  }

  /** Cells from `from` over `slots` half bars and a close, drawn whole; `before` is the note they go on from and how near they must begin. */
  private run(from: number, slots: number, before: { midi: number; joined: boolean } | null, centre: number): Laid[] | null {
    const first = Math.floor(from / SLOT) * SLOT;
    const end = first + slots * SLOT;
    const table = Array.from({ length: slots + 1 }, (_, i) => this.ways(first + i * SLOT, i < slots ? 'line' : 'close', from, end, centre));
    const model: ChainModel<Laid> = {
      length: slots + 1,
      accept: () => true,
      each(at, state, visit) {
        for (const w of table[at]!) {
          const midi = w.laid.notes[0]!.midi;
          const fit = state < 0 ? 1 : state >= 1000 ? Math.exp(-(((midi - (state - 1000)) / SOLO_RULES.near) ** 2)) : joint(state, midi);
          visit(w.weight * fit, w.laid.notes.at(-1)!.midi, w.slots, () => w.laid);
        }
      },
    };
    const joint = (a: number, b: number) => this.joint(a, b);
    const start = !before || this.r.loose ? -2 : before.joined ? before.midi : before.midi + 1000;
    const chain = new ExactChain(model);
    let best: { score: number; line: Laid[] } | null = null;
    for (let i = 0; i < (this.r.loose ? 1 : SOLO_RULES.drafts); i++) {
      const line = chain.sample(this.random, start);
      if (!line) return null;
      const score = this.score(line, before) + this.random.next();
      if (!best || score > best.score) best = { score, line };
    }
    return best!.line;
  }

  /** How a whole line reads: no endless scale, not too wide, one top, no cell just heard. */
  private score(line: readonly Laid[], before: { midi: number } | null): number {
    const midis = [...(before ? [before.midi] : []), ...line.flatMap((l) => l.notes.map((n) => n.midi))];
    let run = 0, longest = 0, same = 0;
    midis.forEach((m, i) => {
      if (i === 0) return;
      const way = Math.sign(m - midis[i - 1]!);
      run = i > 1 && way !== 0 && way === Math.sign(midis[i - 1]! - midis[i - 2]!) ? run + 1 : 1;
      longest = Math.max(longest, run);
      if (way === 0) same++;
    });
    const circles = midis.filter((_, i) => i >= SOLO_RULES.circle && Math.max(...midis.slice(i - SOLO_RULES.circle, i + 1)) - Math.min(...midis.slice(i - SOLO_RULES.circle, i + 1)) <= 5).length;
    const top = Math.max(...midis), low = Math.min(...midis);
    const recent = this.used.slice(-30);
    const again = line.reduce((s, l, i) => s + (line.slice(0, i).some((k) => k.cell === l.cell) ? 3 : recent.includes(l.cell) ? 0.7 : 0), 0);
    return -Math.max(0, longest - SOLO_RULES.run) - Math.max(0, top - low - SOLO_RULES.span) / 2 - again - same - circles - (midis.filter((m) => m === top).length > 1 ? 0.5 : 0);
  }

  /** Whether the instrument has the note. */
  private plays(midi: number): boolean {
    return midi >= this.r.range.low && midi <= this.r.range.high;
  }

  /** The last note of a cell leans into the first of the next: from a half step or a step of the scale, or from both sides of it. */
  private lean(line: SoloNote[][]): void {
    for (let i = 0; i + 1 < line.length; i++) {
      const here = line[i]!, target = line[i + 1]![0]!;
      const last = here.at(-1)!, prev = here.at(-2);
      const chord = chordAt(this.r.chords, target.tick);
      if (!prev || last.dur !== EIGHTH || last.tick + EIGHTH !== target.tick || !restsOn(chord, target.midi)) continue;
      const step = Math.abs(target.midi - last.midi);
      if (step > 0 && step <= 2 && !this.random.chance(SOLO_RULES.lean)) continue;
      const above = scaleHas(chord, target.midi + 1) ? target.midi + 1 : target.midi + 2;
      const near = (a: number, b: number) => Math.abs(a - b) >= 1 && Math.abs(a - b) <= 4;
      const before = here.at(-3);
      const choices: (readonly number[])[] = [[target.midi - 1], [above]].filter(([m]) => near(prev.midi, m!));
      if (before && prev.dur === EIGHTH && near(before.midi, above)) choices.push([above, target.midi - 1]);
      const played = choices.filter((c) => c.every((m) => this.plays(m)));
      if (played.length === 0) continue;
      const pick = this.random.pick(played);
      pick.forEach((midi, k) => { const at = here.length - pick.length + k; here[at] = { ...here[at]!, midi }; });
    }
  }

  /** A weak note left out, the one before it held over. */
  private thin(notes: SoloNote[]): SoloNote[] {
    const weak = notes.flatMap((n, i) => (i > 0 && i < notes.length - 1 && n.tick % PPQ === EIGHTH && n.dur === EIGHTH && notes[i - 1]!.dur === EIGHTH && notes[i - 1]!.tick + EIGHTH === n.tick ? [i] : []));
    if (weak.length === 0) return notes;
    const out = this.random.pick(weak);
    return notes.flatMap((n, i) => (i === out ? [] : i === out - 1 ? [{ ...n, dur: 2 * EIGHTH }] : [n]));
  }

  /**
   * Long runs of even eighths told as a player tells them: now and then a beat turns through the note between or over its two,
   * bites into the note above, or holds its first. What was said before (`kept` notes) stays as it is.
   */
  private speak(notes: readonly SoloNote[], kept: number): SoloNote[] {
    const out: SoloNote[] = [];
    let even = 0, most = this.random.int(...SOLO_RULES.even);
    for (let i = 0; i < notes.length; i++) {
      const a = notes[i]!, b = notes[i + 1];
      out.push(a);
      even = a.dur === EIGHTH ? even + 1 : 0;
      if (i < kept || i === 0 || i >= notes.length - 3 || even < most || a.tick % PPQ !== 0 || a.dur !== EIGHTH || b?.tick !== a.tick + EIGHTH || b.dur !== EIGHTH) continue;
      const chord = chordAt(this.r.chords, a.tick);
      const scale = (from: number, way: 1 | -1) => [1, 2, 3].map((k) => from + way * k).find((m) => scaleHas(chord, m))!;
      const up = b.midi > a.midi;
      const between = Math.abs(b.midi - a.midi) >= 3 ? scale(a.midi, up ? 1 : -1) : scale(Math.max(a.midi, b.midi), 1);
      if (!this.plays(between) || !this.plays(scale(a.midi, 1))) continue;
      const third = PPQ / 3;
      const way = this.random.weighted([['turn', 5], ['bite', 2], ['hold', restsOn(chord, a.midi) ? 3 : 0]] as const);
      out.pop();
      if (way === 'turn') out.push({ ...a, dur: third }, { tick: a.tick + third, dur: third, midi: between }, { ...b, tick: a.tick + 2 * third, dur: third });
      else if (way === 'bite') out.push({ ...a, dur: EIGHTH / 2 }, { tick: a.tick + EIGHTH / 2, dur: EIGHTH / 2, midi: scale(a.midi, 1) }, { ...b, midi: b.midi });
      else out.push({ ...a, dur: PPQ });
      i++;
      even = 0;
      most = this.random.int(...SOLO_RULES.even);
    }
    return out;
  }

  /** The opening of an earlier phrase, changed, and moved so that it fits the chords from `from` on; null where it fits badly. */
  private recall(idea: readonly SoloNote[], change: Change, from: number, near: number): SoloNote[] | null {
    let notes = [...idea];
    if (change === 'thinned') notes = this.thin(notes);
    if (change === 'turned') {
      const at = notes.findIndex((n, i) => n.tick % PPQ === 0 && n.dur === EIGHTH && notes[i + 1]?.tick === n.tick + EIGHTH && notes[i + 1]!.dur === EIGHTH && Math.abs(notes[i + 1]!.midi - n.midi) <= 2 && n.midi !== notes[i + 1]!.midi);
      if (at < 0) return null;
      const a = notes[at]!, b = notes[at + 1]!, third = PPQ / 3;
      // a note, the one over it, and on to the next
      const over = Math.max(a.midi, b.midi) + 2;
      notes.splice(at, 2, { ...a, dur: third }, { tick: a.tick + third, dur: third, midi: over }, { tick: a.tick + 2 * third, dur: third, midi: b.midi });
    }
    const shift = from - notes[0]!.tick;
    if (((shift % PPQ) + PPQ) % PPQ !== 0 && notes.some((n) => n.dur < EIGHTH)) return null;
    return movedOver(notes, shift, this.r.chords, near, (midi) => this.plays(midi), this.random);
  }

  /**
   * A riff said, said again in the same place of a later bar over the chord then, and the third time gone on from: what a
   * listener follows. Nothing where no riff fits the chords.
   */
  private theme(from: number, centre: number, end: number, near: number | null, old: readonly SoloNote[] | null): SoloPhrase[] {
    const bar = 2 * SLOT;
    const start = Math.ceil(from / bar) * bar;
    const all = old ? [] : this.ways(start, 'riff', start, end, centre);
    const fresh = all.filter((w) => !this.r.heard?.includes(rhythmOf(w.laid.notes)));
    const ways = fresh.length > 0 ? fresh : all;
    if (!old && ways.length === 0) return [];
    const riff = old
      ? this.recall(old, 'moved', start + (((old[0]!.tick % bar) + bar) % bar), near ?? centre)
      : [...this.random.weighted(ways.map((w) => [w, w.weight] as const)).laid.notes];
    if (!riff || start + bar > end) return [];
    const apart = riff.at(-1)!.tick + riff.at(-1)!.dur - start > bar || this.random.chance(0.4) ? 2 * bar : bar;
    const out: SoloPhrase[] = [{ notes: riff, idea: old ? 'moved' : 'riff' }];
    const again = riff[0]!.tick + apart;
    // once it is known, one saying is enough
    if (old || again + bar > end) return out;
    const second = this.recall(riff, this.random.chance(0.5) ? 'moved' : 'thinned', again, riff[0]!.midi);
    if (second) out.push({ notes: this.random.chance(0.5) ? this.otherEnd(second) : second, idea: 'again' });
    return out;
  }

  /** The same words with another last note, so that the second saying answers the first. */
  private otherEnd(notes: SoloNote[]): SoloNote[] {
    const last = notes.at(-1)!, chord = chordAt(this.r.chords, last.tick), from = notes.at(-2)!.midi;
    const ends = [-5, -4, -3, -2, 2, 3, 4, 5].map((d) => last.midi + d).filter((m) => restsOn(chord, m) && m !== from && Math.abs(m - from) <= 7 && this.plays(m));
    return ends.length === 0 ? notes : [...notes.slice(0, -1), { ...last, midi: this.random.pick(ends) }];
  }

  /** A phrase that begins with the opening of an earlier one, changed, and goes on with new notes; null where it does not fit. */
  private grow(out: readonly SoloPhrase[], follows: boolean, from: number, slots: number, centre: number, total: number): { line: SoloNote[][]; idea: Change } | null {
    const { random } = this;
    const said = out.at(-1)!;
    const source = (follows ? said : random.pick([said, said, out[0]!, out.at(-2) ?? out[0]!])).notes;
    const change = random.pick(CHANGES);
    // the same place in the bar's half, or half a beat after it
    const place = ((source[0]!.tick % SLOT) + (change === 'later' ? EIGHTH : 0)) % SLOT;
    const begin = from + (((place - (from % SLOT)) % SLOT) + SLOT) % SLOT;
    const first = Math.floor(begin / SLOT) * SLOT;
    const until = first + (random.chance(0.6) ? 2 : 1) * SLOT;
    const part = source.filter((n) => n.tick - source[0]!.tick + begin < until);
    const opening = part.length >= 3 && until < total - SLOT ? this.recall(part, change, begin, said.notes.at(-1)!.midi) : null;
    if (!opening) return null;
    const tail = opening.at(-1)!;
    if (until - tail.tick - tail.dur > EIGHTH) return null;
    // a held note gives way to what follows
    opening[opening.length - 1] = { ...tail, dur: Math.min(tail.dur, until - tail.tick) };
    const rest = this.run(until, Math.max(0, slots - (until - first) / SLOT), { midi: tail.midi, joined: true }, centre);
    if (!rest) return null;
    this.used.push(...rest.map((l) => l.cell));
    return { line: [opening, ...rest.map((l) => [...l.notes])], idea: change };
  }

  /** The height the notes are drawn to at this share of the solo: up to its top, and part of the way home. */
  private centreAt(share: number): number {
    const { top, arc } = SOLO_RULES;
    const rise = share < top ? share / top : 1 - (0.7 * (share - top)) / (1 - top);
    return (this.r.range.low + this.r.range.high) / 2 - 2 + (this.r.loose ? 0 : arc * rise) + (this.random.next() - 0.5) * 6;
  }

  play(): SoloPhrase[] {
    const { random } = this;
    const total = this.r.chords.at(-1)!.tick + this.r.chords.at(-1)!.ticks;
    const lean = (this.r.talk - 0.5) * 0.4;
    const out: SoloPhrase[] = [];
    let from = random.int(0, 5) * EIGHTH;
    let riff: readonly SoloNote[] | null = null;
    let themeAt = random.chance(this.r.develop) ? 0 : 8 * PPQ;
    let develops = false;
    // too late for more than a note or two, a player leaves it
    while (from < total - 2 * SLOT) {
      const wish = spread(SOLO_RULES.length, random.next() + lean) * PPQ;
      const first = Math.floor(from / SLOT) * SLOT;
      let slots = Math.max(0, Math.round((from + wish - first) / SLOT) - 0);
      const last = first + (slots + 2) * SLOT + spread(SOLO_RULES.rest, 0.5) * PPQ > total - SLOT;
      if (last) slots = Math.max(0, Math.floor((total - first) / SLOT) - 2);
      const centre = this.centreAt(from / total);
      const end = out.at(-1)?.notes.at(-1)!.midi ?? null;
      // a riff to be known by opens the solo, and comes back after some lines
      if (this.r.develop > 0 && !this.r.loose && from >= themeAt) {
        const said = this.theme(from, centre, total - 2 * SLOT, end, riff);
        if (said.length > 0) {
          riff ??= said[0]!.notes;
          out.push(...said);
          themeAt = from + SOLO_RULES.theme * PPQ;
          const tail = said.at(-1)!.notes.at(-1)!;
          from = tail.tick + tail.dur + random.int(1, 4) * EIGHTH;
          // heard again after some lines it is a greeting; the first time it is an idea to go on with
          develops = said.length > 1 && random.chance(0.5);
          continue;
        }
      }
      const grown = out.length > 0 && slots > 0 && (develops || random.chance(this.r.develop / 3)) ? this.grow(out, develops, from, slots, centre, total) : null;
      if (grown) develops = false;
      const idea: SoloPhrase['idea'] = grown?.idea ?? 'new';
      let line = grown?.line ?? null;
      if (!line) {
        const run = this.run(from, slots, end === null ? null : { midi: end, joined: false }, centre);
        if (!run) break;
        this.used.push(...run.map((l) => l.cell));
        line = run.map((l) => [...l.notes]);
      }
      if (!this.r.loose) {
        this.lean(line);
      }
      const notes = this.r.loose ? line.flat() : this.speak(line.flat(), idea === 'new' ? 0 : line[0]!.length);
      const close = notes.at(-1)!;
      // a held note stops where the next chord would rub against it
      const next = this.r.chords.find((c) => c.tick > close.tick && c.tick < close.tick + close.dur && !scaleHas(c, close.midi));
      const until = Math.min(close.tick + close.dur, total, next?.tick ?? total);
      notes[notes.length - 1] = { ...close, dur: Math.max(EIGHTH, until - close.tick) };
      out.push({ notes, idea });
      const over = close.tick + notes.at(-1)!.dur;
      from = Math.max(Math.round((close.tick + spread(SOLO_RULES.rest, random.next() - lean) * PPQ) / EIGHTH) * EIGHTH, Math.ceil(over / EIGHTH + 1) * EIGHTH);
      if (last) break;
    }
    return out;
  }
}

/** When a written tick of a phrase is heard: triplets and sixteenths lie even in a beat, eighths swing. */
export function heardIn(notes: readonly SoloNote[]): (tick: number) => number {
  const even = new Set(notes.filter((n) => n.dur % EIGHTH !== 0).map((n) => Math.floor(n.tick / PPQ)));
  return (tick) => (even.has(Math.floor(tick / PPQ)) ? tick : swungTick(tick));
}

/** A solo over the chords, phrase by phrase. */
export const makeSolo = (request: SoloRequest, random: Random): SoloPhrase[] => new Soloist(request, random).play();
