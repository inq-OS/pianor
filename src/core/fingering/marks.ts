/**
 * Which finger numbers to write (ft_1_30 rule 6): as few as tell the whole fingering, so the student reads the notes and
 * not the numbers. The rule a student reads by is `FingerReader` (`place.ts`); a number is written where that
 * rule would give another finger, on the first note of the hand, and on the first note of each phrase (the hand is set down
 * there again, and practice often starts there). Pure.
 */
import { diatonicIndex, type Chart, type ChartNote, type LevelDefinition } from '../chart/index.ts';
import { chartHands, type ChartHand } from './chart.ts';
import type { Finger } from './costs.ts';
import { FingerReader, type KeyRead } from './place.ts';
import { steadyFingering } from './steady.ts';

export interface FingerPlan {
  /** The finger of every note, by the chart's index: the written ones kept, the rest from the search. */
  fingers: Map<number, Finger>;
  /** The notes whose number is to be written. */
  marks: Set<number>;
}

/** The chart's note indexes on each key of each slice of a hand, lowest key first: none on a key only held on, two where two voices share one. */
function slicedNotes(h: ChartHand): number[][][] {
  const out: number[][][] = h.sliced.slices.map((slice) => slice.pitches.map(() => []));
  h.sliced.places.forEach((p, k) => out[p.slice]![p.key]!.push(h.notes[k]!));
  return out;
}

const keyOf = (n: ChartNote): KeyRead => ({ midi: n.midi, whiteKey: diatonicIndex(n.spelling), bar: n.bar });

export function planFingers(chart: Chart, level?: Pick<LevelDefinition, 'fingerings'>): FingerPlan {
  const plan: FingerPlan = { fingers: new Map(), marks: new Set() };
  const phraseStarts = chart.phrases.map((p) => chart.bars[p.startBar]!.startTick);
  for (const h of chartHands(chart, level, true)) {
    const { slices } = h.sliced;
    const notes = slicedNotes(h);
    const best = steadyFingering(h.hand, slices, notes.map((keys) => chart.notes[keys.flat()[0]!]!.bar));
    const opens = new Set(phraseStarts.map((tick) => slices.findIndex((s) => s.start >= tick && !s.tied?.every(Boolean))));
    const reader = new FingerReader(h.hand);
    best.fingers.forEach((fingers, s) => {
      if (fingers === null) return;
      const struck = notes[s]!.flatMap((on, k) => (on.length === 0 ? [] : [{ on, finger: fingers[k]!, read: keyOf(chart.notes[on[0]!]!) }]));
      const read = struck.every(({ finger, read: key }) => reader.read(key) === finger);
      for (const { on, finger, read: key } of struck) {
        // one number on a key two voices share
        if (!read || opens.has(s)) plan.marks.add(on.find((n) => chart.notes[n]!.finger !== undefined) ?? on[0]!);
        for (const n of on) plan.fingers.set(n, finger);
        reader.play(key, finger);
      }
    });
  }
  return plan;
}
