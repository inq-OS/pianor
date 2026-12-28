/**
 * Where the written finger numbers leave the student without a finger, or on the finger just used (ft_1_30 rule 6): the numbers
 * are few and the rest is read from them (`readOn`), so a number that is missing shows only when somebody reads on. Pure.
 */
import { diatonicIndex, type Chart } from '../chart/index.ts';
import { tiedEnds, tieLinks } from '../chart/ties.ts';
import { asFinger, LONG_NOTE } from './chart.ts';
import type { Finger, FingerHand } from './costs.ts';
import { readOn, struckTogether, type ReadNote } from './place.ts';

export type UnreadFinger =
  /** No number says which finger: the hand's first note has none (`start`), or the key lies outside the five under the hand and past what the open hand reaches. */
  | { note: number; kind: 'start' | 'outside' }
  /** The finger that just played the key beside it, with no time to lift the hand. */
  | { note: number; kind: 'same'; finger: Finger; from: number };

/** The fewest and most strokes that make a figure a student goes on with on other keys. AX-3 provisional. */
const FIGURE = { min: 3, max: 8 } as const;

/** White keys past the thumb or the little finger that the open hand still reaches with that finger, as in a broken chord. AX-3 provisional. */
const OPENS = 2;

interface Struck extends ReadNote {
  /** The chart's index. */
  index: number;
  end: number;
  short: boolean;
}

/** Every such place of the hands that have numbers, in the chart's order. A hand with no number at all is left to its reader. */
export function unreadFingers(chart: Chart): UnreadFinger[] {
  const hands = chart.tracks.filter((t) => t.role === 'play' && t.hand !== null);
  const links = tieLinks(chart, new Set(hands.map((t) => t.id)));
  const ends = tiedEnds(chart, links);
  const phraseStarts = new Set(chart.phrases.map((p) => chart.bars[p.startBar]!.startTick));
  return hands.flatMap(({ id, hand }) => {
    const notes = chart.notes.flatMap((n, index): Struck[] => (n.track !== id || links.continuations.has(index) ? [] : [{
      index, midi: n.midi, whiteKey: diatonicIndex(n.spelling), bar: n.bar, start: n.tick, end: ends[index]!, finger: asFinger(n.finger), short: n.articulations?.includes('staccato') ?? false,
    }]));
    if (notes.every((n) => n.finger === undefined)) return [];
    const fingers = readOn(hand!, notes);
    const strokes = struckTogether(notes);
    return [...outside(hand!, notes, fingers, strokes), ...onOneFinger(notes, fingers, strokes, phraseStarts)];
  }).sort((a, b) => a.note - b.note);
}

/** Strokes none of whose keys has a finger: the first of the hand once, and a key again only after another number. */
function outside(hand: FingerHand, notes: readonly Struck[], fingers: readonly (Finger | undefined)[], strokes: readonly number[][]): UnreadFinger[] {
  const out: UnreadFinger[] = [];
  let begun = false;
  let told = new Set<number>();
  let last: number[] = [];
  strokes.forEach((stroke, s) => {
    if (stroke.some((i) => notes[i]!.finger !== undefined)) {
      begun = true;
      told = new Set();
    }
    const read = stroke.filter((i) => fingers[i] !== undefined);
    if (read.length > 0) {
      last = read;
      return;
    }
    const first = notes[stroke[0]!]!;
    if (!begun) {
      if (s === 0) out.push({ note: first.index, kind: 'start' });
      return;
    }
    if (!told.has(first.midi) && !opensTo(hand, last.map((i) => ({ finger: fingers[i]!, whiteKey: notes[i]!.whiteKey })), stroke.map((i) => notes[i]!.whiteKey)) && !goesOn(notes, strokes, s)) out.push({ note: first.index, kind: 'outside' });
    told.add(first.midi);
  });
  return out;
}

/** Whether a hand that lies on `last` reaches one key by opening its thumb or little finger outwards, where that finger did not just play. */
function opensTo(hand: FingerHand, last: readonly { finger: Finger; whiteKey: number }[], keys: readonly number[]): boolean {
  if (keys.length > 1) return false;
  return last.length > 0 && last.every(({ finger, whiteKey }) => {
    // white keys from the thumb's towards the little finger's: 0 to 4 lie under the hand
    const place = (hand === 'RH' ? 1 : -1) * (keys[0]! - whiteKey) + finger - 1;
    return place < 0 ? finger !== 1 && place >= -OPENS : finger !== 5 && place <= 4 + OPENS;
  });
}

/** Whether the strokes up to `s` repeat, on whatever keys, the figure just before them: the student keeps its fingers. */
function goesOn(notes: readonly Struck[], strokes: readonly number[][], s: number): boolean {
  const lowest = (k: number) => Math.min(...strokes[k]!.map((i) => notes[i]!.whiteKey));
  const sameStroke = (a: number, b: number, from: number) => {
    const shape = (k: number, first: number) => [notes[strokes[k]![0]!]!.start - notes[strokes[first]![0]!]!.start, ...strokes[k]!.map((i) => notes[i]!.whiteKey - lowest(first)).sort((x, y) => x - y)].join();
    return shape(a, from) === shape(b, from + b - a);
  };
  for (let size = FIGURE.min; size <= FIGURE.max && s + 1 >= 2 * size; size++) {
    const from = s + 1 - 2 * size;
    if (Array.from({ length: size }, (_, k) => k).every((k) => sameStroke(from + k, from + size + k, from))) return true;
  }
  return false;
}

/** One finger on two neighbouring keys, one right after the other. Not where the hand has time to move, nor for a slide off a black key. */
function onOneFinger(notes: readonly Struck[], fingers: readonly (Finger | undefined)[], strokes: readonly number[][], phraseStarts: ReadonlySet<number>): UnreadFinger[] {
  return strokes.slice(1).flatMap((stroke, k): UnreadFinger[] => {
    const before = strokes[k]!;
    if (stroke.length > 1 || before.length > 1) return [];
    const [a, b] = [notes[before[0]!]!, notes[stroke[0]!]!];
    const finger = fingers[stroke[0]!];
    if (finger === undefined || finger !== fingers[before[0]!] || a.midi === b.midi || Math.abs(a.midi - b.midi) > 2) return [];
    if (a.end !== b.start || a.short || a.end - a.start >= LONG_NOTE || phraseStarts.has(b.start)) return [];
    // another voice of the hand holds it in place
    if (notes.some((n) => n !== a && n.start < b.start && n.end > a.start)) return [];
    return isBlack(a.midi) && !isBlack(b.midi) ? [] : [{ note: b.index, kind: 'same', finger, from: a.index }];
  });
}

const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12);
