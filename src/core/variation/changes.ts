/**
 * The changes (core_19 rule 3): each takes a known phrase, its argument and a seed, and returns the chart with the phrase's
 * bars changed and the notes it moved, or a refusal. The gate runs after, in `variation`. Pure.
 */
import type { Chart, ChartNote } from '../chart';
import { keyAlters, keyAt } from '../chart/key.ts';
import { diatonicIndex, spellingToMidi, STEPS, type Spelling } from '../chart/pitch.ts';
import { melodyOf } from '../phrases/index.ts';
import { Random } from '../random.ts';
import type { Change, Hand, KnownPhrase, MovedNote, Refusal } from './contract.ts';
import { handOf, notesIn } from './gate.ts';
import { mostlyOnLedgers, tuneProblem } from './tune.ts';

export interface Changed {
  readonly chart: Chart;
  readonly hand: Hand;
  readonly moved: readonly MovedNote[];
}

/** The widest interval `widen` makes: an octave (rule 3; the gate allows no wider leap). */
export const WIDEN_MAX = 8;

const refuse = (reason: Refusal['reason'], detail: string): Refusal => ({ reason, detail });

/** The hand a change works on: the one asked, else the melody's, else, where the melody rests through the phrase, the hand that plays. */
export function handFor(change: Change, phrase: KnownPhrase): Hand {
  if (change.hand) return change.hand;
  const chart = phrase.chart;
  const melody = chart.tracks.find((t) => t.id === melodyOf(chart));
  const hand = melody ? handOf(melody) : 'RH';
  const plays = (h: Hand) => notesIn(phrase).some((n) => tracksOf(chart, h).has(n.track));
  const other: Hand = hand === 'RH' ? 'LH' : 'RH';
  return !plays(hand) && plays(other) ? other : hand;
}

/** The ids of the play tracks of a hand. */
function tracksOf(chart: Chart, hand: Hand): Set<string> {
  return new Set(chart.tracks.filter((t) => t.role === 'play' && handOf(t) === hand).map((t) => t.id));
}

const shifted = (s: Spelling, octaves: number): Spelling => ({ ...s, octave: s.octave + octaves });

/**
 * The chart with the listed notes moved to new spellings, everything else as it was: graces and ornament notes of a moved
 * note move with it in `octave`; a tie that crosses the phrase's edge on a moved note is cut, since its two notes no longer match.
 */
function rebuilt(chart: Chart, to: ReadonlyMap<ChartNote, Spelling>, octaves: number): { chart: Chart; moved: MovedNote[] } {
  const moved: MovedNote[] = [];
  const movedAt = new Set<string>();
  const notes = chart.notes.map((n) => {
    const spelling = to.get(n);
    if (!spelling) return n;
    const midi = spellingToMidi(spelling);
    moved.push({ track: n.track, tick: n.tick, from: n.midi, to: midi });
    movedAt.add(`${n.track}@${n.tick}`);
    const { finger, ...rest } = n;
    // a moved note keeps its finger only when the whole hand moves (an octave keeps the hand's shape)
    return { ...(octaves !== 0 && finger !== undefined ? { ...rest, finger } : rest), spelling, midi };
  });
  // a tie joins two notes of one pitch: cut it where only one of the two moved
  const cut = notes.map((n, i) => {
    const before = chart.notes[i]!;
    if (!n.tieNext) return n;
    const j = chart.notes.findIndex((o) => o.track === before.track && o.voice === before.voice && o.midi === before.midi && o.tick === before.tick + before.dur);
    if (j < 0 || notes[j]!.midi === n.midi) return n;
    return { ...n, tieNext: undefined };
  });
  const graces = (chart.graces ?? []).map((g) =>
    octaves !== 0 && movedAt.has(`${g.track}@${g.tick}`)
      ? { ...g, pitch: { spelling: shifted(g.pitch.spelling, octaves), midi: g.pitch.midi + 12 * octaves } }
      : g,
  );
  const ornaments = (chart.ornaments ?? []).map((o) => {
    if (octaves === 0 || !movedAt.has(`${o.track}@${o.tick}`)) return o;
    const up = (p: typeof o.upper) => p && { spelling: shifted(p.spelling, octaves), midi: p.midi + 12 * octaves };
    return { ...o, ...(o.upper ? { upper: up(o.upper) } : {}), ...(o.lower ? { lower: up(o.lower) } : {}) };
  });
  const all = [...cut.map((n) => n.midi), ...graces.map((g) => g.pitch.midi)];
  const range = { low: Math.min(chart.range.low, ...all), high: Math.max(chart.range.high, ...all) };
  return {
    chart: { ...chart, notes: cut, range, ...(chart.graces ? { graces } : {}), ...(chart.ornaments ? { ornaments } : {}) },
    moved,
  };
}

/** `octave`: every note of one hand in the phrase's bars an octave up (`arg` 1) or down (-1). */
export function octave(change: Extract<Change, { kind: 'octave' }>, phrase: KnownPhrase): Changed | Refusal {
  if (change.arg !== 1 && change.arg !== -1) return refuse('bad-argument', `octave takes 1 (up) or -1 (down), not ${String(change.arg)}`);
  const hand = handFor(change, phrase);
  const tracks = tracksOf(phrase.chart, hand);
  const notes = notesIn(phrase).filter((n) => tracks.has(n.track));
  if (notes.length === 0) return refuse('no-hand', `no ${hand} notes in bars ${phrase.bars.from + 1} to ${phrase.bars.to + 1}`);
  const to = new Map(notes.map((n) => [n, shifted(n.spelling, change.arg)]));
  if (mostlyOnLedgers(phrase.chart, to)) return refuse('ledger', `most of the ${hand} notes would stand on ledger lines they did not need`);
  return { hand, ...rebuilt(phrase.chart, to, change.arg) };
}

/**
 * The melody line of a hand in the phrase: its first voice, the onsets where it plays one note, a note tied on from the
 * one before left out (it is not struck).
 */
function lineOf(phrase: KnownPhrase, tracks: ReadonlySet<string>): { note: ChartNote; single: boolean }[] {
  const notes = notesIn(phrase).filter((n) => tracks.has(n.track) && n.voice === 1);
  const tiedOn = (n: ChartNote) => phrase.chart.notes.some((o) => o.tieNext && o.track === n.track && o.voice === n.voice && o.midi === n.midi && o.tick + o.dur === n.tick);
  const byTick = new Map<number, ChartNote[]>();
  for (const n of notes) if (!tiedOn(n)) byTick.set(n.tick, [...(byTick.get(n.tick) ?? []), n]);
  return [...byTick.keys()].sort((a, b) => a - b).map((t) => {
    const group = byTick.get(t)!;
    // a note is single when nothing else of the hand, in any voice, sounds at its start
    const sounding = phrase.chart.notes.filter((o) => tracks.has(o.track) && o.voice !== 1 && o.tick <= t && t < o.tick + o.dur);
    return { note: group.reduce((a, b) => (b.midi > a.midi ? b : a)), single: group.length === 1 && sounding.length === 0 };
  });
}

/**
 * `widen`: one step of the melody (a second between two notes of one hand) widened to the interval `arg` (3 a third ...
 * 8 an octave) by moving its second note away within the key; never the phrase's first or last note, never a note held
 * by a tie or sounding in a chord. The seed picks the step.
 */
export function widen(change: Extract<Change, { kind: 'widen' }>, phrase: KnownPhrase, seed: string): Changed | Refusal {
  if (!Number.isInteger(change.arg) || change.arg < 3 || change.arg > WIDEN_MAX) return refuse('bad-argument', `widen takes a third to an octave (3 to ${WIDEN_MAX}), not ${String(change.arg)}`);
  const chart = phrase.chart;
  const hand = handFor(change, phrase);
  const line = lineOf(phrase, tracksOf(chart, hand));
  if (line.length === 0) return refuse('no-hand', `no ${hand} notes in bars ${phrase.bars.from + 1} to ${phrase.bars.to + 1}`);
  const notes = line.map((l) => l.note);
  const others = chart.notes.filter((n) => tracksOf(chart, hand === 'RH' ? 'LH' : 'RH').has(n.track));
  const steps: { to: ChartNote; spelling: Spelling }[] = [];
  const spoilt = new Map<string, number>();
  for (let i = 1; i < line.length - 1; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    if (!a.single || !b.single || b.note.tieNext) continue;
    const size = diatonicIndex(b.note.spelling) - diatonicIndex(a.note.spelling);
    // a step of the key: both notes the key's own, so a chromatic neighbour is never taken for a step
    if (Math.abs(size) !== 1 || !inKey(chart, a.note) || !inKey(chart, b.note)) continue;
    const spelling = widened(chart, a.note, b.note, size > 0, change.arg);
    const problem = tuneProblem(chart, notes, i, spellingToMidi(spelling), others);
    if (problem) spoilt.set(problem, (spoilt.get(problem) ?? 0) + 1);
    else steps.push({ to: b.note, spelling });
  }
  if (steps.length === 0) {
    const why = [...spoilt].map(([p, n]) => `${p} ${n}`).join(', ');
    return refuse('nothing-to-change', `no step of the ${hand} melody inside the phrase to widen${why ? ` without spoiling the tune (${why})` : ''}`);
  }
  const step = new Random(`variation#widen#${seed}`).pick(steps);
  return { hand, ...rebuilt(chart, new Map([[step.to, step.spelling]]), 0) };
}

/** The second note of a step moved away from the first to the generic interval `arg`, spelled in the key. */
function widened(chart: Chart, from: ChartNote, to: ChartNote, up: boolean, arg: number): Spelling {
  const index = diatonicIndex(from.spelling) + (up ? 1 : -1) * (arg - 1);
  const letter = STEPS[((index % 7) + 7) % 7]!;
  const alters = keyAlters(keyAt(chart.keyMap, to.tick).fifths);
  return { step: letter, alter: alters[letter], octave: Math.floor(index / 7) };
}

/** Whether a note is the key's own: its letter altered as the key signature alters it. */
function inKey(chart: Chart, n: ChartNote): boolean {
  return keyAlters(keyAt(chart.keyMap, n.tick).fifths)[n.spelling.step] === n.spelling.alter;
}
