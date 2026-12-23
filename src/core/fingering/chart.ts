/**
 * Fingering on a compiled chart (ft_1_30): each play track with a hand is searched on its own, so the linter can compare a
 * written finger with the best one and the difficulty estimator can read the hand's cost per note. Pure.
 */
import { diatonicIndex, noteName, type Chart, type LevelDefinition } from '../chart/index.ts';
import type { Finger, FingerHand } from './costs.ts';
import { PPQ } from '../chart/time.ts';
import { FingerReader, placedPreferences, type PlacedNote } from './place.ts';
import { bestFingering, type FingerSlice } from './search.ts';
import { handSlices, type HandSlices } from './slices.ts';

export interface ChartHand {
  track: string;
  hand: FingerHand;
  /** The chart's indexes of this track's notes, in the order `places` lists them. */
  notes: number[];
  sliced: HandSlices;
}

const asFinger = (n: number | undefined): Finger | undefined => (n !== undefined && n >= 1 && n <= 5 ? (n as Finger) : undefined);

type BarNote = PlacedNote & { bar: number };

/** After a note this long the hand has time to be lifted and set down in a new place (a half note). AX-3 provisional. */
const LONG_NOTE = 2 * PPQ;

/**
 * Marks where the hand is set down anew: a written finger on a key not tied, at a phrase's first note or after a long note.
 * Such a hop is a teacher's choice (Twinkle's 4 on G, then 4 on F), not a fault.
 */
function markSetDowns(chart: Chart, notes: BarNote[]): BarNote[] {
  const starts = chart.phrases.map((p) => chart.bars[p.startBar]!.startTick);
  const onsets = [...new Set(notes.map((n) => n.start))].sort((a, b) => a - b);
  const opens = new Set(starts.map((tick) => onsets.find((o) => o >= tick)));
  return notes.map((n) => {
    const before = onsets[onsets.indexOf(n.start) - 1];
    const time = before === undefined || opens.has(n.start) || n.start - before >= LONG_NOTE;
    const held = notes.some((p) => p.tieNext === true && p.end === n.start);
    return { ...n, setDown: n.finger !== undefined && time && !held };
  });
}

/**
 * How a student reads the notes between written numbers (`FingerReader`). The finger so read is preferred over
 * the level's position on every note without a number, so a piece with few numbers is fingered as its author meant.
 */
function readPreferences(hand: FingerHand, notes: readonly BarNote[], preferred: readonly (Finger | undefined)[]): (Finger | undefined)[] {
  const read = [...preferred];
  const reader = new FingerReader(hand);
  const onsets = new Map<number, number[]>();
  notes.forEach((n, i) => onsets.set(n.start, [...(onsets.get(n.start) ?? []), i]));
  for (const [, together] of [...onsets].sort(([a], [b]) => a - b)) {
    // a number anywhere in a chord places the hand for the whole chord
    const numbered = together.find((i) => notes[i]!.finger !== undefined);
    if (numbered !== undefined) reader.play(notes[numbered]!, notes[numbered]!.finger!);
    const fingers = together.map((i) => notes[i]!.finger ?? (numbered === undefined ? reader.read(notes[i]!) : reader.byPlace(notes[i]!.whiteKey)));
    together.forEach((i, k) => {
      if (fingers[k] === undefined) return;
      read[i] = fingers[k];
      reader.play(notes[i]!, fingers[k]);
    });
  }
  return read;
}

/** Every play track with a hand, as slices; the level's hand position (if given), or the part's own five keys, is the preferred finger, or with
 * `read` the one a student reads from the last written number. */
export function chartHands(chart: Chart, level?: Pick<LevelDefinition, 'fingerings'>, read = false): ChartHand[] {
  const out: ChartHand[] = [];
  for (const track of chart.tracks) {
    if (track.role !== 'play' || track.hand === null) continue;
    const hand = track.hand;
    const notes = chart.notes.map((n, i) => (n.track === track.id ? i : -1)).filter((i) => i >= 0);
    const table = level?.fingerings[hand];
    const placed = markSetDowns(chart, notes.map((i) => {
      const n = chart.notes[i]!;
      return { midi: n.midi, whiteKey: diatonicIndex(n.spelling), bar: n.bar, start: n.tick, end: n.tick + n.dur, finger: asFinger(n.finger), tieNext: n.tieNext, preferred: asFinger(table?.[noteName(n.spelling)]) };
    }));
    const own = placedPreferences(hand, placed);
    const preferred = read ? readPreferences(hand, placed, own) : own;
    const sliced = handSlices(placed.map((n, i) => ({ ...n, preferred: preferred[i] })));
    out.push({ track: track.id, hand, notes, sliced });
  }
  return out;
}

/** A written finger that costs the hand far more than another would, with the fingers the search would take there. */
export interface CostlyFinger {
  /** The chart's index of the note. */
  note: number;
  written: Finger;
  better: Finger;
  /** How many points the written finger costs over the better one, all other written fingers kept. */
  extra: number;
  /** Dear only for the move from the chord before it: the hand lets go of a chord, so the finger is no fault once it is set down anew. */
  afterChord: boolean;
}

/** Points over the best before a written finger is reported. AX-3 provisional: about a thumb passing too many (`THUMB_PASS` and rule 12). */
export const COSTLY_FINGER = 6;

const withoutFixed = (slices: readonly FingerSlice[], s: number): FingerSlice[] => slices.map((slice, i) => (i === s ? { ...slice, fixed: [] } : slice));

/**
 * Each written finger whose slice, searched freely with every other written finger kept, comes out `COSTLY_FINGER` or more
 * points cheaper with another finger on that note. A search per fingered slice: fine for a piece, not for a loop per frame.
 */
export function costlyFingers(chart: Chart, level?: Pick<LevelDefinition, 'fingerings'>): CostlyFinger[] {
  const out: CostlyFinger[] = [];
  for (const { hand, notes, sliced } of chartHands(chart, level)) {
    const { slices, places } = sliced;
    const asWritten = bestFingering(hand, slices);
    slices.forEach((slice, s) => {
      if (!slice.fixed?.some((f) => f !== undefined) || asWritten.fingers[s] === null) return;
      const free = bestFingering(hand, withoutFixed(slices, s));
      const extra = asWritten.cost - free.cost;
      if (extra < COSTLY_FINGER) return;
      const lifted = slices.map((other, i) => (i === s ? { ...other, setDown: true } : other));
      const chordBefore = (slices[s - 1]?.pitches.length ?? 0) > 2;
      const afterChord = chordBefore && bestFingering(hand, lifted).cost - bestFingering(hand, withoutFixed(lifted, s)).cost < COSTLY_FINGER;
      slice.fixed.forEach((written, key) => {
        const better = free.fingers[s]?.[key];
        if (written === undefined || better === undefined || better === written) return;
        const k = places.findIndex((p) => p.slice === s && p.key === key);
        out.push({ note: notes[k]!, written, better, extra, afterChord });
      });
    });
  }
  return out.sort((a, b) => a.note - b.note);
}

/**
 * The finger the search takes on one note of a chart with every other written finger kept and this note's left free, or
 * undefined when its slice has no fingering. The linter uses it to tell a thumb turn on a position note from a wrong finger.
 */
export function searchedFingerAt(chart: Chart, note: number, level?: Pick<LevelDefinition, 'fingerings'>): Finger | undefined {
  const hand = chartHands(chart, level).find((h) => h.notes.includes(note));
  if (!hand) return undefined;
  const place = hand.sliced.places[hand.notes.indexOf(note)]!;
  const slices = hand.sliced.slices.map((slice, i) => (i === place.slice ? { ...slice, fixed: (slice.fixed ?? []).map((f, k) => (k === place.key ? undefined : f)) } : slice));
  return bestFingering(hand.hand, slices).fingers[place.slice]?.[place.key];
}
