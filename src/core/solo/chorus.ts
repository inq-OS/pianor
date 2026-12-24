/**
 * A tune in a style of jazz for reading (ft_1_58 rule 1): a question and its answer over chords. A riff is said over the
 * first chord and said again over a later one, lines run between, and each phrase closes on a long note: the question away
 * from home, the answer at home. Riffs, lines and closes are the style's own cells (`cells.ts`), written as half steps over
 * a chord's root. Many drafts are made and the one that reads best is kept. Pure: one seed gives one tune.
 */
import { z } from 'zod';
import { chordInKey, parseNumeral, type BackingKey, type DegreeChord, type KeyedChord } from '../backing/degree.ts';
import { pitchClass } from '../chart/pitch.ts';
import { PPQ } from '../chart/time.ts';
import type { Random } from '../random.ts';
import { COLOUR_SCALES, colourOf, type Cell } from './cells.ts';
import { spells } from './riffTrade.ts';
import { chordAt, movedOver, rhythmOf, type SoloChord, type SoloNote } from './solo.ts';

/** The styles of jazz a tune can be made in (ft_1_58). */
export const STYLES = ['manouche', 'cool', 'blues'] as const;
export type StyleName = (typeof STYLES)[number];

export const BAR = 4 * PPQ;
const HALF = BAR / 2;
const EIGHTH = PPQ / 2;

/** The chords of a tune, one a bar: those of the question and as many of the answer. */
export interface ChorusForm {
  readonly style: StyleName;
  readonly mode: BackingKey['mode'];
  readonly question: readonly DegreeChord[];
  readonly answer: readonly DegreeChord[];
}

export const chorusFormsSchema = z.object({
  schemaVersion: z.literal(1),
  forms: z.array(z.object({ style: z.enum(STYLES), mode: z.enum(['major', 'minor']), chords: z.string().min(1) })).min(1),
});

export function loadForms(json: unknown): ChorusForm[] {
  return chorusFormsSchema.parse(json).forms.map(({ style, mode, chords }) => {
    const [question, answer] = chords.split('|').map((half) => half.trim().split(/\s+/).map((n) => {
      const chord = parseNumeral(n);
      if (!chord) throw new Error(`no chord: ${n} in ${chords}`);
      return chord;
    }));
    if (!question || question.length !== answer?.length) throw new Error(`a question as long as its answer: ${chords}`);
    return { style, mode, question, answer };
  });
}

/** A chord of the tune: what it is in the key, and what a soloist hears in it. */
export interface ChorusChord extends SoloChord {
  readonly keyed: KeyedChord;
}

/** The chords in a key, a bar each, with the kind of each by where it goes. */
export function chordsOf(form: ChorusForm, key: BackingKey): ChorusChord[] {
  const all = [...form.question, ...form.answer];
  const keyed = all.map((c) => chordInKey(key, c));
  const minor = (c: KeyedChord) => c.suffix.startsWith('m') && !c.suffix.startsWith('maj');
  return keyed.map((chord, i) => {
    // a dominant said twice still goes where it goes
    const next = keyed.slice(i + 1).find((c) => c.tones[0] !== chord.tones[0]) ?? keyed[0]!;
    const toMinor = minor(next) && pitchClass(next.tones[0]! - chord.tones[0]!) === 5;
    return { tick: i * BAR, ticks: BAR, root: chord.tones[0]!, colour: form.style === 'blues' ? 'blue' : colourOf(chord.suffix, toMinor, all[i]!.degree === 1 && all[i]!.alter === 0), keyed: chord };
  });
}

/** `AX-3 provisional:` what the styles ask of a tune, by their readers and the common vocabulary of the styles. */
interface StyleRules {
  /** Half steps over the home note the answer may end on. */
  readonly home: Readonly<Record<BackingKey['mode'], readonly number[]>>;
  /** The widest a tune lies, in half steps. */
  readonly span: number;
  /** How often a long close comes half a beat early, held over the bar line. */
  readonly early: number;
}
const STYLE_RULES: Readonly<Record<StyleName, StyleRules>> = {
  manouche: { home: { minor: [0, 3, 7, 9], major: [0, 4, 7, 9] }, span: 19, early: 0.45 },
  cool: { home: { minor: [0, 3, 7, 2], major: [0, 4, 7, 11, 2] }, span: 16, early: 0.5 },
  blues: { home: { minor: [0, 3, 7], major: [0, 4, 7] }, span: 17, early: 0.5 },
};

/** What a bar does: a riff, that riff again, a line that runs on, a close. */
type Part = 'riff' | 'again' | 'line' | 'close';
/**
 * `AX-3 provisional:` how a question and its answer go, by the bars of each. What readers of the saxophone's solos named as
 * holding a tune together is the idea that comes back, so nearly every plan says its riff again.
 */
type Plans = Readonly<Record<number, readonly { readonly question: readonly Part[]; readonly answer: readonly Part[]; readonly weight: number }[]>>;
const PLANS: Plans = {
  2: [
    { question: ['riff', 'close'], answer: ['again', 'close'], weight: 3 },
    { question: ['line', 'close'], answer: ['line', 'close'], weight: 2 },
    { question: ['riff', 'close'], answer: ['line', 'close'], weight: 2 },
    { question: ['riff', 'again'], answer: ['line', 'close'], weight: 3 },
  ],
  4: [
    { question: ['riff', 'again', 'line', 'close'], answer: ['again', 'again', 'line', 'close'], weight: 2 },
    { question: ['riff', 'again', 'line', 'close'], answer: ['again', 'line', 'line', 'close'], weight: 4 },
    { question: ['riff', 'line', 'again', 'close'], answer: ['again', 'line', 'line', 'close'], weight: 2 },
    { question: ['line', 'close', 'line', 'close'], answer: ['riff', 'again', 'line', 'close'], weight: 2 },
    { question: ['riff', 'close', 'again', 'close'], answer: ['again', 'line', 'again', 'close'], weight: 2 },
  ],
};

/** `AX-3 provisional:` a blues calls, calls again over the next chord, and answers. */
const BLUES_PLANS: Plans = {
  2: [
    { question: ['riff', 'again'], answer: ['line', 'close'], weight: 5 },
    { question: ['riff', 'close'], answer: ['line', 'close'], weight: 2 },
  ],
  4: [
    { question: ['riff', 'close', 'again', 'close'], answer: ['line', 'line', 'again', 'close'], weight: 3 },
    { question: ['riff', 'again', 'again', 'close'], answer: ['line', 'line', 'line', 'close'], weight: 2 },
    { question: ['riff', 'line', 'again', 'close'], answer: ['line', 'again', 'line', 'close'], weight: 3 },
    { question: ['riff', 'line', 'again', 'close'], answer: ['again', 'line', 'line', 'close'], weight: 3 },
  ],
};

export interface ChorusRequest {
  readonly style: StyleName;
  readonly key: BackingKey;
  readonly chords: readonly ChorusChord[];
  /** The style's cells the student reads. */
  readonly cells: readonly Cell[];
  readonly range: { readonly low: number; readonly high: number };
  /** Whether the student reads the moves between these notes. */
  readonly reads: (notes: readonly SoloNote[]) => boolean;
  /** Whether the student reads a note tied over the bar line. */
  readonly ties: boolean;
}

/** `AX-3 provisional:` drafts made, and of them those good enough to keep before the search stops early. */
const DRAFTS = 240;
const KEEP = 24;
/** How often a blues says its riff again on the same keys, where that spells the chord, and does not move it. */
const CALLED = 0.75;
/** The widest move out of a blue note, the lowered third or fifth, in half steps. */
const BLUE_MOVE = 3;
/** How likely a joint of so many half steps is inside a phrase, as the saxophone's (`SOLO_RULES`). */
const JOINT = [0.1, 1.5, 1.4, 0.9, 0.7, 0.6, 0.05, 0.3, 0.1, 0.1];
/** How far a tune's middle may drift from the middle of the range before it is drawn back, in half steps. */
const DRIFT = 6;
/** Notes one way in a row before a line reads as a scale. */
const RUN = 6;
/** Bars that may lean from an eighth into a long note, before that ending is a stamp. */
const LEANS = 2;

interface Bar {
  readonly notes: readonly SoloNote[];
  readonly part: Part;
}

const inChord = (c: SoloChord, midi: number) => COLOUR_SCALES[c.colour].rests.slice(0, 4).includes(pitchClass(midi - c.root));

/** Whether a note is of the scale of the chord it sounds over: the next bar's where it is held into that. */
const scaleHas = (chords: readonly SoloChord[], n: SoloNote) => {
  const chord = chordAt(chords, (n.tick % BAR) + n.dur > BAR ? n.tick + n.dur - 1 : n.tick);
  return COLOUR_SCALES[chord.colour].scale.includes(pitchClass(n.midi - chord.root));
};

class Composer {
  private readonly keyNotes: readonly number[];
  private readonly home: number;
  private readonly centre: number;
  private readonly rules: StyleRules;
  constructor(private readonly r: ChorusRequest, private readonly random: Random) {
    this.rules = STYLE_RULES[r.style];
    this.centre = (r.range.low + r.range.high) / 2;
    this.home = pitchClass(r.key.fifths * 7 + (r.key.mode === 'minor' ? 9 : 0));
    this.keyNotes = (r.style === 'blues' ? COLOUR_SCALES.blue.scale : r.key.mode === 'minor' ? [0, 2, 3, 5, 7, 8, 9, 10, 11] : [0, 2, 4, 5, 7, 9, 11]).map((n) => pitchClass(n + this.home));
  }

  private plays(midi: number): boolean {
    return midi >= this.r.range.low && midi <= this.r.range.high;
  }

  /** A cell of a role drawn at a moment, near the note before it. */
  private draw(role: Cell['role'], start: number, ticks: number, before: number | null, but: (notes: readonly SoloNote[]) => boolean = () => false): SoloNote[] | null {
    const chord = chordAt(this.r.chords, start);
    const ways: (readonly [SoloNote[], number])[] = [];
    for (const cell of this.r.cells) {
      if (cell.role !== role || cell.over !== chord.colour || (role === 'line' && cell.ticks !== ticks)) continue;
      for (let base = this.r.range.low - 24 + pitchClass(chord.root - this.r.range.low); base <= this.r.range.high; base += 12) {
        const notes = cell.notes.map((n) => ({ tick: start + n.at, dur: n.len, midi: base + n.half }));
        if (!notes.every((n) => this.plays(n.midi)) || but(notes)) continue;
        const mean = notes.reduce((sum, n) => sum + n.midi, 0) / notes.length;
        const joint = before === null ? 1 : (JOINT[Math.abs(notes[0]!.midi - before)] ?? 0.01);
        ways.push([notes, joint * Math.exp(-(((mean - this.centre) / DRIFT) ** 2))]);
      }
    }
    return ways.length === 0 ? null : this.random.weighted(ways);
  }

  /** A bar's line: one cell, or two of half a bar. */
  private line(start: number, before: number | null): SoloNote[] | null {
    if (this.random.chance(0.5)) {
      const whole = this.draw('line', start, BAR, before);
      if (whole) return whole;
    }
    const first = this.draw('line', start, HALF, before);
    const second = first && this.draw('line', start + HALF, HALF, first.at(-1)!.midi, (n) => n[0]!.midi === first[0]!.midi && n.at(-1)!.midi === first.at(-1)!.midi);
    return second ? [...first, ...second] : null;
  }

  private close(start: number, before: number, last: boolean, question: boolean): SoloNote[] | null {
    const home = this.rules.home[this.r.key.mode];
    return this.draw('close', start, BAR, before, (notes) => {
      const end = pitchClass(notes.at(-1)!.midi - this.home);
      return last ? !home.includes(end) : question && end === 0;
    });
  }

  /** One tune, bar by bar, or null where the plan finds no way. */
  private draft(): Bar[] | null {
    const half = this.r.chords.length / 2;
    const plan = this.random.weighted((this.r.style === 'blues' ? BLUES_PLANS : PLANS)[half]!.map((p) => [p, p.weight] as const));
    const parts = [...plan.question, ...plan.answer];
    const bars: Bar[] = [];
    let riff: readonly SoloNote[] | null = null;
    for (const [i, part] of parts.entries()) {
      const start = i * BAR;
      const before = bars.at(-1)?.notes.at(-1)!.midi ?? null;
      let notes: SoloNote[] | null = null;
      if (part === 'riff') riff = notes = this.draw('riff', start, BAR, before);
      else if (part === 'line') notes = this.line(start, before);
      else if (part === 'close') notes = this.close(start, before ?? this.centre, i === parts.length - 1, i === half - 1);
      else if (riff) {
        const at = Math.floor(riff[0]!.tick / BAR) * BAR;
        const called = this.r.style === 'blues' && this.random.chance(CALLED) ? this.calledAgain(riff, start - at) : null;
        const moved = called ?? movedOver(riff, start - at, this.r.chords, before ?? riff[0]!.midi, (m) => this.plays(m), this.random);
        // a blues riff moved to another chord takes that chord's notes, blue ones too, and none from outside
        const fits = called !== null || this.r.style !== 'blues' || (moved?.every((n) => scaleHas(this.r.chords, n)) ?? false);
        notes = moved && fits && spells(moved, this.r.chords, this.keyNotes) ? moved : null;
      }
      if (!notes) return null;
      const early = part === 'close' && this.r.ties && this.random.chance(this.rules.early) ? this.early(bars.at(-1), notes) : null;
      if (early) bars[bars.length - 1] = early.before;
      bars.push({ notes: early?.notes ?? notes, part });
    }
    return bars;
  }

  /**
   * A blues riff on the keys it was first played on, its major third lowered over the chord on the fourth, whose seventh that
   * is; null where the bar does not spell its chord so.
   */
  private calledAgain(riff: readonly SoloNote[], shift: number): SoloNote[] | null {
    const said = riff.map((n) => {
      const tick = n.tick + shift, fourth = pitchClass(chordAt(this.r.chords, tick).root - this.home) === 5;
      return { ...n, tick, midi: fourth && pitchClass(n.midi - this.home) === 4 ? n.midi - 1 : n.midi };
    });
    return said.every((n) => this.plays(n.midi)) && spells(said, this.r.chords, this.keyNotes) && said.every((n, i) => i === 0 || n.midi !== said[i - 1]!.midi || riff[i]!.midi === riff[i - 1]!.midi) ? said : null;
  }

  /** A close of one long note taken half a beat early, in place of the line's last eighth: the push that makes a line swing. */
  private early(before: Bar | undefined, notes: readonly SoloNote[]): { before: Bar; notes: SoloNote[] } | null {
    const close = notes[0]!, last = before?.notes.at(-1), prior = before?.notes.at(-2);
    if (!before || !last || !prior || notes.length !== 1 || last.dur !== EIGHTH || last.tick + EIGHTH !== close.tick) return null;
    const move = Math.abs(close.midi - prior.midi);
    if (move === 0 || move > 5) return null;
    return { before: { ...before, notes: before.notes.slice(0, -1) }, notes: [{ ...close, tick: close.tick - EIGHTH, dur: close.dur + EIGHTH }] };
  }

  /** What reads badly in a tune, 0 for nothing; Infinity for a tune not to be shown. */
  private cost(bars: readonly Bar[]): number {
    const notes = bars.flatMap((b) => b.notes);
    const midis = notes.map((n) => n.midi);
    const top = Math.max(...midis), low = Math.min(...midis);
    if (top - low > this.rules.span || !this.r.reads(notes)) return Infinity;
    // a leap past a sixth only after a breath, and none past an octave
    const parted = (i: number) => notes[i]!.tick - notes[i - 1]!.tick - notes[i - 1]!.dur >= EIGHTH || notes[i - 1]!.dur >= PPQ;
    if (midis.some((m, i) => i > 0 && Math.abs(m - midis[i - 1]!) > (parted(i) ? 12 : 9))) return Infinity;
    // a question never ends at home, and a note from outside its chord leans into a neighbour
    const asks = bars[bars.length / 2 - 1]!.notes.at(-1)!;
    if (pitchClass(asks.midi - this.home) === 0) return Infinity;
    if (notes.some((n, i) => !scaleHas(this.r.chords, n) && ![midis[i - 1], midis[i + 1]].some((m) => m !== undefined && Math.abs(m - n.midi) === 1))) return Infinity;
    if (this.r.style === 'blues' && !this.isBlues(bars)) return Infinity;
    let cost = 0;
    bars.forEach((b, i) => {
      const before = bars[i - 1];
      if (!before) return;
      const last = before.notes.at(-1)!, first = b.notes[0]!;
      const move = Math.abs(first.midi - last.midi);
      const breath = first.tick - last.tick - last.dur >= PPQ || last.dur >= HALF;
      // a line runs on by step or into the chord; a breath parts the ideas
      cost += Math.max(0, move - (breath ? 7 : 4));
      if (move === 0 && !breath && b.part !== 'again') cost += 2;
      if (b.notes.map((n) => n.midi).join() === before.notes.map((n) => n.midi).join()) cost += 4;
    });
    // one bar said a third time the same is a stamp
    const said = new Map<string, number>();
    for (const b of bars) said.set(b.notes.map((n) => n.midi).join(), (said.get(b.notes.map((n) => n.midi).join()) ?? 0) + 1);
    cost += [...said.values()].reduce((sum, n) => sum + 3 * Math.max(0, n - 2), 0);
    let run = 1, way = 0;
    for (let i = 1; i < midis.length; i++) {
      const now = Math.sign(midis[i]! - midis[i - 1]!);
      run = now !== 0 && now === way ? run + 1 : 1;
      way = now;
      if (run > RUN) cost += 1;
    }
    // one top, and not in the first bar
    const tops = midis.filter((m, i) => m === top && midis[i - 1] !== top).length;
    cost += Math.max(0, tops - 2) + (tops > 0 && bars[0]!.notes.some((n) => n.midi === top) && !bars.slice(1).some((b) => b.notes.some((n) => n.midi === top)) ? 1 : 0);
    // the beat a bar begins with tells its chord
    for (const n of notes) if (n.tick % (2 * PPQ) === 0 && n.dur >= PPQ && !inChord(chordAt(this.r.chords, n.tick), n.midi)) cost += 1;
    // the same rhythm in every bar goes nowhere
    const rhythms = new Set(bars.map((b) => rhythmOf(b.notes)));
    if (rhythms.size <= bars.length / 3) cost += 2;
    const leans = bars.filter((b) => b.notes.length === 2 && b.notes[0]!.dur === EIGHTH).length;
    cost += Math.max(0, leans - LEANS);
    // the answer ends elsewhere than the question did
    if (bars[bars.length / 2 - 1]!.notes.at(-1)!.midi === midis.at(-1)) cost += 1;
    // too little to swing
    const eighths = notes.filter((n) => n.dur === EIGHTH && n.tick % PPQ === EIGHTH).length;
    if (eighths < bars.length) cost += 2;
    return cost;
  }

  /** Whether every blue note goes on by a small move, and every bar of a few notes tells its chord by a third or the fifth. */
  private isBlues(bars: readonly Bar[]): boolean {
    const over = (n: SoloNote) => pitchClass(n.midi - chordAt(this.r.chords, n.tick).root);
    const notes = bars.flatMap((b) => b.notes);
    const goesOn = notes.every((n, i) => ![3, 6].includes(over(n)) || Math.abs((notes[i + 1]?.midi ?? Infinity) - n.midi) <= BLUE_MOVE);
    return goesOn && bars.every((b) => b.notes.length < 3 || b.notes.some((n) => [3, 4, 7].includes(over(n))));
  }

  compose(): SoloNote[] | null {
    let best: { cost: number; bars: Bar[] } | null = null;
    let kept = 0;
    for (let i = 0; i < DRAFTS && kept < KEEP; i++) {
      const bars = this.draft();
      if (!bars) continue;
      const cost = this.cost(bars) + this.random.next();
      if (cost < 1) kept++;
      if (cost < Infinity && (!best || cost < best.cost)) best = { cost, bars };
    }
    return best && best.bars.flatMap((b) => [...b.notes]);
  }
}

/** The tune over the chords, or null where no way through the cells reads well at this level. */
export const makeChorus = (request: ChorusRequest, random: Random): SoloNote[] | null => new Composer(request, random).compose();
