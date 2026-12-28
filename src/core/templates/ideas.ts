/**
 * A question and its answer made from an idea (core_21 rule 40): a bar of tune is said over a chord, said again higher, lower
 * or changed at its end over the next, a line runs on, and each phrase closes on its cadence. Many drafts are made and the
 * one that reads best is kept, as the tunes in a style of jazz are (`solo/chorus.ts`), with the templates' own rhythm cells,
 * figures and cadences, so a voice or a level changes what is drawn as before. Pure: one seed gives one tune.
 */
import { FOLK_FORMS } from '../folkForms.ts';
import type { Random } from '../random.ts';
import type { PlacedBar, Slot } from './instantiate.ts';

/** A rhythm cell of the level, with how often it is drawn inside a phrase and at its close. */
export interface IdeaCell {
  readonly cell: PlacedBar['cell'];
  readonly slots: readonly Slot[];
  readonly inside: number;
  readonly closing: number;
  /** It writes the level's new length, rest or mark. */
  readonly shows: boolean;
  /** Its last note is held into the next bar. */
  readonly tied: boolean;
}

/** Notes a figure places, or a single one. */
export interface IdeaNotes {
  readonly notes: readonly number[];
  readonly figure: { readonly id: string } | null;
  readonly pieces: number;
  /** It breaks no tune check inside. */
  readonly ok: boolean;
  /** It holds the level's new note or step. */
  readonly shows: boolean;
}

/** All a tune is made of at a level: notes are diatonic indices, chords and cadences degrees of the key (1 to 7). */
export interface IdeaRequest {
  /** Bars in a phrase. */
  readonly half: number;
  /** The answer begins with the question's first bar. */
  readonly repeated: boolean;
  readonly beat: number;
  readonly bar: number;
  readonly cells: readonly IdeaCell[];
  /** Placements by how many notes they hold: figures of a whole bar, and of a beat. */
  readonly whole: ReadonlyMap<number, readonly IdeaNotes[]>;
  readonly beats: ReadonlyMap<number, readonly IdeaNotes[]>;
  /** The notes of an idea moved or changed, as a placement; null where one is not read or a step inside is not. */
  readonly placed: (notes: readonly number[]) => IdeaNotes | null;
  readonly degree: (note: number) => number;
  /** The degree whose chord is diminished in this key: no tune is made over it. */
  readonly diminished: number;
  /** The degree whose chord leads home: 5, or 7 in an old mode with a low seventh, whose own chord on 5 does not. */
  readonly leads: 5 | 7;
  readonly canMove: (from: number, to: number) => boolean;
  /** The move is the level's new step. */
  readonly asks: (from: number, to: number) => boolean;
  /** The move is a seventh or a tritone. */
  readonly jars: (from: number, to: number) => boolean;
  readonly question: readonly [number, number] | null;
  readonly answer: readonly [number, number];
  /** The bar of each phrase that shows the new value, or -1. */
  readonly showAt: number;
  /** Why a tune may not be shown, or null. */
  readonly problem: (bars: readonly PlacedBar[]) => string | null;
  /** How little a voice likes a tune, 0 where nobody's is asked. */
  readonly dislike: (bars: readonly PlacedBar[]) => number;
  /** What was worked out for the tunes before in the same stock (all but this tune's own plan): never changes a tune, only how soon it is made. */
  readonly memory?: IdeaMemory;
  /** Drafts in one rhythm where `dislike` rules many out (`MORE_DRAFTS`); without it `DRAFTS`. */
  readonly drafts?: number;
}

/** The placements that may be picked at one place, in the list's order, with their weights and the sum of them. */
interface Ways {
  readonly notes: readonly IdeaNotes[];
  readonly weights: readonly number[];
  readonly all: number;
}
/** What the picks of one stock come to, read once: the chance of each placement in a list over a chord, and the ways on from a note. */
export interface IdeaMemory {
  readonly fits: Map<string, Float64Array>;
  readonly ways: Map<string, Ways>;
}
export const ideaMemory = (): IdeaMemory => ({ fits: new Map(), ways: new Map() });

/** What a bar does: says the idea, says it again moved or changed, the same notes, its rhythm on other notes, runs on, or closes. */
type Part = 'idea' | 'again' | 'same' | 'rhythm' | 'line' | 'close';
/** For each bar that plays an earlier one again, note for note: which, and moved by how many letters. */
type Copies = ReadonlyMap<number, { readonly from: number; readonly by: number }>;
interface Planned { readonly parts: readonly Part[]; readonly copies: Copies }
interface Plan {
  readonly question: readonly Part[];
  readonly answer: readonly Part[];
  readonly weight: number;
}
/** `AX-3 provisional:` how many rhythms a tune of eight bars is tried in a folk form before one without, and how a question and its answer go there and in four bars, by the bars of a phrase. */
const FORM_RHYTHMS = 12;
/** The forms a tune of eight bars is made in, with how often each is drawn: those the phrase rules read as one question and its answer. They hear two short pairs where the beginning is lifted, and none where it is said three times. */
const FORMS = [[FOLK_FORMS.answered, 1], [FOLK_FORMS.begins, 1]] as const;
const PLANS: Readonly<Record<number, readonly Plan[]>> = {
  2: [
    { question: ['idea', 'close'], answer: ['again', 'close'], weight: 5 },
    { question: ['idea', 'close'], answer: ['rhythm', 'close'], weight: 2 },
    { question: ['idea', 'close'], answer: ['line', 'close'], weight: 1 },
  ],
  4: [
    { question: ['idea', 'again', 'line', 'close'], answer: ['again', 'again', 'line', 'close'], weight: 3 },
    { question: ['idea', 'again', 'line', 'close'], answer: ['line', 'rhythm', 'line', 'close'], weight: 1 },
    { question: ['idea', 'line', 'again', 'close'], answer: ['again', 'line', 'line', 'close'], weight: 3 },
    { question: ['idea', 'line', 'again', 'close'], answer: ['line', 'line', 'again', 'close'], weight: 1 },
    { question: ['idea', 'rhythm', 'line', 'close'], answer: ['again', 'rhythm', 'line', 'close'], weight: 2 },
  ],
};
/** `AX-3 provisional:` the chords under a phrase, by the degree of their root; the question's last is chosen by the note it ends on. */
const CHORDS: Readonly<Record<number, { readonly question: readonly (readonly number[])[]; readonly answer: readonly (readonly number[])[] }>> = {
  2: { question: [[1], [1], [4]], answer: [[5, 1], [5, 1], [4, 1], [1, 1]] },
  4: { question: [[1, 1, 4], [1, 5, 1], [1, 4, 1], [1, 4, 5], [1, 6, 4]], answer: [[1, 1, 5, 1], [1, 4, 5, 1], [4, 1, 5, 1], [5, 1, 5, 1], [1, 6, 5, 1]] },
};
/** The chords a question may end over, the likeliest first. */
const OPEN_CHORDS = [5, 1, 4, 2] as const;

/** `AX-3 provisional:` rhythms tried for a tune, the drafts made in each, and the cost under which the best of one is good enough: a full rhythm has more to go wrong, so it is not held against a bare one. */
const RHYTHMS = 16;
export const DRAFTS = 16;
/** The same where the tune must also fit chords the left hand holds: among as few, the best that fits was a poorer tune (mean cost 0.70 against 0.55). */
export const MORE_DRAFTS = 40;
const GOOD = 0.8;
/** How likely a tune goes on by so many letters from one bar or beat to the next. */
const JOINT = [0.5, 1.6, 1.2, 0.7, 0.5, 0.25, 0.05, 0.2];
/** The same where the move is the level's new step: few figures hold a wide one, so it often stands between two bars or beats. */
const ASKED = 1.5;
/** How likely an idea is said again so many letters away; and with another last note. */
const MOVED = [0.5, 3, 2, 1.2, 0.8, 0.3, 0.1, 0.2];
const CHANGED = 0.25;
/** How much likelier what shows the level's new note or step is drawn. */
const SHOWS = 5;
/** How often the answer closes in the question's rhythm. */
const CLOSES_ALIKE = 0.6;
/** How much likelier a line runs on in a rhythm already heard than in a new one. */
const HEARD = 6;
/** The same in a folk form, where what is new between the bars that return would else be of another tune. */
const FORM_HEARD = 40;
/** What a tune of eight bars costs that jumps into its last bar, and one whose high point does not wait until after the question. */
const JUMPS_HOME = 0.9;
const EARLY_TOP = 0.5;
/** The widest a tune lies, and the narrowest before it is dull, in letters. */
const WIDE = 9;
const NARROW = 4;
/** Steps one way in a row before a tune reads as a scale. */
const RUN = 6;

interface Bar extends PlacedBar {
  readonly notes: readonly number[];
  readonly part: Part;
  readonly chord: number;
}

/** A tune, and the chord it was made over in each bar, by the degree of its root. */
export interface IdeaTune {
  readonly bars: PlacedBar[];
  readonly chords: readonly number[];
}

export class IdeaComposer {
  private readonly memory: IdeaMemory;
  constructor(private readonly r: IdeaRequest, private readonly random: Random) {
    this.memory = r.memory ?? ideaMemory();
  }

  private inChord(note: number, chord: number): boolean {
    return [0, 2, 4].includes((((this.r.degree(note) - chord) % 7) + 7) % 7);
  }

  /** How well notes tell a chord: a note outside it is at home between the beats, seldom on the first or held long. */
  private tells(notes: readonly number[], slots: readonly Slot[], chord: number): number {
    const { beat, bar } = this.r;
    return notes.reduce((w, n, i) => {
      if (this.inChord(n, chord)) return w;
      const { tick, ticks } = slots[i]!;
      if (tick === 0 || ticks >= 2 * beat) return w * 0.15;
      return w * (tick === bar / 2 ? 0.4 : tick % beat === 0 ? 0.6 : 0.85);
    }, 1);
  }

  /** The chance of each placement in a list over a chord, by the cell's slots it fills (`id`). */
  private fit(id: string, list: readonly IdeaNotes[], slots: readonly Slot[], chord: number | null): Float64Array {
    const key = `${id}/${chord ?? 0}`;
    let found = this.memory.fits.get(key);
    if (!found) {
      found = Float64Array.from(list, (o) => (o.ok ? Math.sqrt(o.pieces) * (o.shows ? SHOWS : 1) * (chord === null ? 1 : this.tells(o.notes, slots, chord)) : 0));
      this.memory.fits.set(key, found);
    }
    return found;
  }

  private joint(before: number | null, first: number): number {
    return before === null ? 1 : !this.r.canMove(before, first) ? 0 : this.r.asks(before, first) ? ASKED : (JOINT[Math.abs(first - before)] ?? 0.05);
  }

  private endsOn(notes: readonly number[], before: number | null, target: readonly [number | null, number] | null): boolean {
    if (!target) return true;
    const last = notes.at(-1)!, pen = notes.at(-2) ?? before;
    return this.r.degree(last) === target[1] && (target[0] === null || (pen !== null && this.r.degree(pen) === target[0]));
  }

  private pick(id: string, list: readonly IdeaNotes[], slots: readonly Slot[], chord: number | null, before: number | null, target: readonly [number | null, number] | null, onto: number | null): IdeaNotes | null {
    const { notes, weights, all } = this.ways(id, list, slots, chord, before, target, onto);
    if (!(all > 0)) return null;
    let at = this.random.next() * all;
    const found = weights.findIndex((w) => (at -= w) <= 0);
    return notes[found >= 0 ? found : weights.lastIndexOf(Math.max(...weights))]!;
  }

  /** The placements that may stand between two notes and end on a target, weighed: the same places come back in every draft. */
  private ways(id: string, list: readonly IdeaNotes[], slots: readonly Slot[], chord: number | null, before: number | null, target: readonly [number | null, number] | null, onto: number | null): Ways {
    const key = `${id}/${chord}/${before}/${target ? `${target[0]},${target[1]}` : ''}/${onto}`;
    let found = this.memory.ways.get(key);
    if (!found) {
      const fit = this.fit(id, list, slots, chord);
      const notes: IdeaNotes[] = [], weights: number[] = [], joints = new Map<number, number>();
      let all = 0;
      for (const [i, o] of list.entries()) {
        const first = o.notes[0]!;
        let joint = joints.get(first);
        if (joint === undefined) joints.set(first, (joint = this.joint(before, first)));
        if (!(fit[i]! > 0 && joint > 0) || !this.endsOn(o.notes, before, target)) continue;
        const weight = fit[i]! * joint * (onto === null ? 1 : this.joint(o.notes.at(-1)!, onto));
        if (!(weight > 0)) continue;
        notes.push(o);
        weights.push(weight);
        all += weight;
      }
      this.memory.ways.set(key, (found = { notes, weights, all }));
    }
    return found;
  }

  /** New notes for a bar: one figure of the whole bar, or one a beat; `onto` is the note after it, where that is known. */
  private fresh(c: IdeaCell, own: readonly Slot[], chord: number | null, before: number | null, target: readonly [number | null, number] | null, onto: number | null): { notes: number[]; figures: string[] } | null {
    const as = (parts: readonly IdeaNotes[]) => ({ notes: parts.flatMap((o) => o.notes), figures: parts.flatMap((o) => (o.figure ? [o.figure.id] : [])) });
    const { id } = c.cell;
    const whole = this.r.whole.get(own.length);
    const one = whole && this.pick(`${id}/${own.length}`, whole, own, chord, before, target, onto);
    if (one) return as([one]);
    const groups = new Map<number, Slot[]>();
    for (const s of own) groups.set(Math.floor(s.tick / this.r.beat), [...(groups.get(Math.floor(s.tick / this.r.beat)) ?? []), s]);
    const parts: IdeaNotes[] = [];
    let last = before;
    for (const [i, slots] of [...groups.values()].entries()) {
      const list = this.r.beats.get(slots.length);
      const next = list && this.pick(`${id}/${own.length}/${i}`, list, slots, chord, last, ...(i === groups.size - 1 ? [target, onto] as const : [null, null] as const));
      if (!next) return null;
      parts.push(next);
      last = next.notes.at(-1)!;
    }
    return as(parts);
  }

  /** A bar's notes again, moved by some letters, where the tune can go on to them. */
  private moved(from: Bar, by: number, before: number | null): { notes: readonly number[]; figures: readonly string[] } | null {
    const notes = from.notes.map((n) => n + by);
    return this.joint(before, notes[0]!) > 0 && (by === 0 || this.r.placed(notes)?.ok) ? { notes, figures: from.figures } : null;
  }

  /** The idea again: moved by some letters, or moved with another last note. */
  private again(from: Bar, own: readonly Slot[], chord: number, before: number | null, target: readonly [number | null, number] | null, last: readonly number[]): { notes: readonly number[]; figures: readonly string[] } | null {
    const ways: (readonly [{ notes: readonly number[]; figures: readonly string[] }, number])[] = [];
    for (let by = -7; by <= 7; by++) {
      const joint = this.joint(before, from.notes[0]! + by);
      if (joint === 0) continue;
      for (const turn of from.notes.length > 1 ? [0, -2, -1, 1, 2] : [0]) {
        const notes = from.notes.map((n, i) => n + by + (i === from.notes.length - 1 ? turn : 0));
        if (!this.endsOn(notes, before, target) || (notes.length === last.length && notes.every((n, i) => n === last[i]))) continue;
        const o = this.r.placed(notes);
        if (!o?.ok) continue;
        ways.push([{ notes, figures: turn === 0 ? from.figures : o.figure ? [o.figure.id] : [] }, joint * MOVED[Math.abs(by)]! * (turn === 0 ? 1 : CHANGED) * this.tells(notes, own, chord) * (o.shows ? SHOWS : 1)]);
      }
    }
    return ways.length > 0 ? this.random.weighted(ways) : null;
  }

  /** The bar a later one's notes, idea or rhythm come from. */
  private static sourceOf({ parts, copies }: Planned, i: number): number {
    return copies.get(i)?.from ?? Math.max(parts.slice(0, i).lastIndexOf('idea'), parts.slice(0, i).lastIndexOf('again'));
  }

  /** A cell for every bar, or null where the plan has none. */
  private rhythm(plan: Planned): IdeaCell[] | null {
    const { half, showAt, cells } = this.r;
    const { parts } = plan;
    const copies = (i: number) => parts[i] === 'again' || parts[i] === 'rhythm' || parts[i] === 'same';
    // a bar that must show the new value and copies another asks it of that one
    const shows = new Set(showAt < 0 ? [] : [showAt, half + showAt]);
    for (let i = parts.length - 1; i > 0; i--) if (shows.has(i) && copies(i)) shows.add(IdeaComposer.sourceOf(plan, i));
    const out: IdeaCell[] = [];
    for (const [i, part] of parts.entries()) {
      if (copies(i)) { out.push(out[IdeaComposer.sourceOf(plan, i)]!); continue; }
      const closing = part === 'close';
      const asked = out[half - 1];
      if (closing && asked && this.random.chance(CLOSES_ALIKE)) { out.push(asked); continue; }
      const heard = new Set(out.filter((_, at) => parts[at] !== 'close'));
      const ways = cells.filter((c) => (!shows.has(i) || c.shows) && !(closing && c.tied)).map((c) => [c, closing ? c.closing : c.inside * (heard.has(c) ? (plan.copies.size > 1 ? FORM_HEARD : HEARD) : 1)] as const).filter(([, w]) => w > 0);
      if (ways.length === 0) return null;
      out.push(this.random.weighted(ways));
    }
    return out;
  }

  /** What each bar does: in a folk form its first piece is the idea, a piece heard before is played again, and what is new runs on. */
  private planned(formed: boolean): Planned {
    const { half, repeated } = this.r;
    if (half === 4 && formed) {
      const bars = this.random.weighted(FORMS);
      const copies = new Map(bars.flatMap(({ piece, by }, i) => {
        const from = bars.findIndex((b) => b.piece === piece);
        return from < i ? [[i, { from, by }] as const] : [];
      }));
      return { copies, parts: bars.map((_, i) => (copies.has(i) ? 'same' : i === 0 ? 'idea' : i === half - 1 || i === 2 * half - 1 ? 'close' : 'line')) };
    }
    const plan = this.random.weighted(PLANS[half]!.map((p) => [p, p.weight] as const));
    const parts = [...plan.question, ...plan.answer];
    if (repeated) parts[half] = 'same';
    return { parts, copies: new Map(repeated ? [[half, { from: 0, by: 0 }]] : []) };
  }

  /** A tune in a rhythm, bar by bar over a row of chords, or null where it finds no way. */
  private draft(plan: Planned, rhythm: readonly IdeaCell[]): Bar[] | null {
    const { half, question, answer } = this.r;
    const { parts, copies } = plan;
    const leading = (chord: number) => (chord === 5 ? this.r.leads : chord);
    const plays = (row: readonly number[]) => !row.includes(this.r.diminished);
    const open = question ? OPEN_CHORDS.map(leading).filter((c) => plays([c])).find((c) => [0, 2, 4].includes((question[1] - c + 7) % 7))! : leading(5);
    const rows = CHORDS[half]!;
    const pick = (from: readonly (readonly number[])[]) => this.random.pick(from.map((row) => row.map(leading)).filter(plays));
    const chords = [...pick(rows.question), open, ...pick(rows.answer)];
    const targets = parts.map((_, i): readonly [number | null, number] | null => (i === half - 1 ? question : i === 2 * half - 1 ? answer : null));
    const tiedIn = rhythm.map((_, i) => i > 0 && rhythm[i - 1]!.tied);
    const ownOf = (i: number) => rhythm[i]!.slots.filter((s, at) => !s.rest && !s.tiedFrom && !(at === 0 && tiedIn[i]));
    const bars: Bar[] = [];
    let before: number | null = null;
    for (const [i, part] of parts.entries()) {
      const c = rhythm[i]!;
      if (tiedIn[i] && (c.slots[0]!.rest || before === null)) return null;
      const own = ownOf(i);
      const copy = copies.get(i), then = copies.get(i + 1);
      if (copy) chords[i] = ((((chords[copy.from]! - 1 + copy.by) % 7) + 7) % 7) + 1;
      const onto = then && then.from < i ? bars[then.from]!.notes[0]! + then.by : null;
      // a close of one note is stepped to from the bar before
      const next = targets[i + 1];
      const target = targets[i] ?? (next && next[0] !== null && ownOf(i + 1).length === 1 ? [null, next[0]] as const : null);
      let said: { notes: readonly number[]; figures: readonly string[] } | null;
      const from = bars[IdeaComposer.sourceOf(plan, i)];
      if (own.length === 0) said = target ? null : { notes: [], figures: [] };
      else if (part === 'same') said = own.length !== from!.notes.length ? null : this.moved(from!, copy!.by, before);
      else {
        said = part === 'again' && from!.notes.length === own.length ? this.again(from!, own, chords[i]!, before, target, bars[i - 1]!.notes) : null;
        said ??= this.fresh(c, own, targets[i] ? null : chords[i]!, before, target, onto ?? null);
      }
      if (!said) return null;
      const pitches: (number | null)[] = c.slots.map(() => null);
      let j = 0;
      c.slots.forEach((s, at) => {
        if (s.rest) return;
        pitches[at] = at === 0 && tiedIn[i] ? before : s.tiedFrom ? pitches[at - 1]! : said.notes[j++]!;
      });
      bars.push({ cell: c.cell, pitches, figures: [...said.figures], notes: said.notes, part, chord: chords[i]!, ...(tiedIn[i] ? { tiedIn: true } : {}) });
      before = pitches.reduce((last, p) => p ?? last, before);
    }
    return bars;
  }

  /** What reads badly in the way a tune of eight bars goes to its high point and home. */
  private arc(bars: readonly Bar[], top: number): number {
    const [close, before] = [bars[7]!.notes, bars[6]!.notes];
    const early = bars.findIndex((b) => b.notes.includes(top)) < 4 || close.includes(top);
    return (before.length > 0 && Math.abs(close[0]! - before.at(-1)!) >= 3 ? JUMPS_HOME : 0) + (early ? EARLY_TOP : 0);
  }

  /** What reads badly in a tune, 0 for nothing. */
  private cost(bars: readonly Bar[]): number {
    const { half } = this.r;
    const notes = bars.flatMap((b) => b.notes);
    const top = Math.max(...notes), low = Math.min(...notes);
    let cost = this.r.dislike(bars) + 1.5 * Math.max(0, top - low - WIDE) + Math.max(0, NARROW - (top - low));
    // one high point, neither at the start nor again and again
    const tops = notes.filter((n, i) => n === top && notes[i - 1] !== top).length;
    cost += 0.7 * Math.max(0, tops - 2) + (tops === 1 && bars[0]!.notes[0] === top ? 0.7 : 0);
    const moves = notes.slice(1).map((n, i) => n - notes[i]!);
    // a leap turns back, by step best; a seventh or a tritone jars
    moves.forEach((m, i) => {
      const next = moves[i + 1];
      if (Math.abs(m) >= 3 && next !== undefined && Math.sign(next) !== -Math.sign(m)) cost += 0.6;
      if (this.r.jars(notes[i]!, notes[i + 1]!)) cost += 1.5;
    });
    let run = 0;
    moves.forEach((m, i) => {
      run = Math.abs(m) === 1 && m === moves[i - 1] ? run + 1 : 1;
      if (run > RUN) cost += 0.7;
    });
    // back and forth over two notes, and a note struck again and again
    for (let i = 3; i < notes.length; i++) if (notes[i] === notes[i - 2] && notes[i - 1] === notes[i - 3] && notes[i] !== notes[i - 1]) cost += 0.6;
    cost += Math.max(0, moves.filter((m) => m === 0).length - notes.length / 6);
    // leaps now and then, not in every second move
    cost += 0.5 * Math.max(0, moves.filter((m) => Math.abs(m) >= 3).length - moves.length / 4);
    const rhythms = bars.map((b) => b.cell.id);
    const different = new Set(rhythms).size;
    if (half === 4) cost += 0.7 * Math.max(0, different - 4) + (different === 1 ? 1.5 : 0);
    // the answer takes up something of the question: a rhythm, or a bar's shape
    const shape = (b: Bar) => b.notes.map((n) => n - b.notes[0]!).join();
    const asked = bars.slice(0, half - 1);
    if (!bars.slice(half, -1).some((b) => asked.some((a) => a.cell.id === b.cell.id || (b.notes.length > 2 && shape(a) === shape(b))))) cost += 1;
    const said = new Map<string, number>();
    for (const b of bars) said.set(b.notes.join(), (said.get(b.notes.join()) ?? 0) + 1);
    cost += [...said.values()].reduce((sum, n) => sum + 1.5 * Math.max(0, n - 3), 0);
    // the end rests: its last note is the bar's longest, begins on a strong beat, and is not kept waiting by a rest
    for (const [b, much] of [[bars[half - 1]!, 0.6], [bars[2 * half - 1]!, half === 4 ? 2.5 : 1.5]] as const) {
      const { lengths } = b.cell;
      const last = lengths.at(-1)!;
      // a rest at the end is no rest on the note before it
      if (last.rest || last.ticks < Math.max(...lengths.map((l) => l.ticks)) || (last.ticks < 2 * this.r.beat && this.r.bar > 2 * this.r.beat)) cost += much;
      if (lengths[0]!.rest) cost += much;
    }
    // the answer keeps its home note for the end: a bar that rests on it before then comes home too soon
    for (const b of bars.slice(half, -1)) {
      const last = b.cell.lengths.at(-1)!;
      if (b.notes.length > 0 && this.r.degree(b.notes.at(-1)!) === 1) cost += !last.rest && last.ticks >= 2 * this.r.beat ? 1.2 : 0.4;
    }
    if (half === 4) cost += this.arc(bars, top);
    // the question's end stands apart from the bar before it
    if (bars[half - 1]!.notes.join() === bars[half - 2]!.notes.join()) cost += 1;
    return cost;
  }

  compose(): IdeaTune | null {
    let best: { cost: number; bars: Bar[] } | null = null;
    for (let i = 0; i < RHYTHMS && !(best && best.cost < GOOD); i++) {
      const plan = this.planned(best !== null || i < FORM_RHYTHMS);
      const rhythm = this.rhythm(plan);
      for (let j = 0; rhythm && j < (this.r.drafts ?? DRAFTS); j++) {
        const bars = this.draft(plan, rhythm);
        if (!bars) continue;
        const cost = this.cost(bars);
        // the checks take longest, so only a tune that would be kept is held to them
        if (cost < (best?.cost ?? Infinity) && !this.r.problem(bars)) best = { cost, bars };
      }
    }
    return best && {
      bars: best.bars.map(({ cell, pitches, figures, tiedIn }) => ({ cell, pitches, figures, ...(tiedIn ? { tiedIn } : {}) })),
      chords: best.bars.map((b) => b.chord),
    };
  }
}
