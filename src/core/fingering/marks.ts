/**
 * Which finger numbers to write (ft_1_30 rule 6): as few as tell the whole fingering, so the student reads the notes and
 * not the numbers. The rule a student reads by is `FingerReader` (`place.ts`); a number is written where that
 * rule would give another finger, on the first note of the hand, and on the first note of each phrase (the hand is set down
 * there again, and practice often starts there). Pure.
 */
import { diatonicIndex, type Chart, type LevelDefinition } from '../chart/index.ts';
import { chartHands, type ChartHand } from './chart.ts';
import type { Finger } from './costs.ts';
import { FingerReader } from './place.ts';
import { steadyFingering } from './steady.ts';

export interface FingerPlan {
  /** The finger of every note, by the chart's index: the written ones kept, the rest from the search. */
  fingers: Map<number, Finger>;
  /** The notes whose number is to be written. */
  marks: Set<number>;
}

/** The chart's note indexes of each slice of a hand, lowest key first. */
function slicedNotes(h: ChartHand): number[][] {
  const out: number[][] = h.sliced.slices.map(() => []);
  h.sliced.places.forEach((p, k) => (out[p.slice]![p.key] = h.notes[k]!));
  return out;
}

export function planFingers(chart: Chart, level?: Pick<LevelDefinition, 'fingerings'>): FingerPlan {
  const plan: FingerPlan = { fingers: new Map(), marks: new Set() };
  const phraseStarts = chart.phrases.map((p) => chart.bars[p.startBar]!.startTick);
  for (const h of chartHands(chart, level, true)) {
    const { slices } = h.sliced;
    const notes = slicedNotes(h);
    const best = steadyFingering(h.hand, slices, notes.map((n) => chart.notes[n[0]!]!.bar));
    const opens = new Set(phraseStarts.map((tick) => slices.findIndex((s) => s.start >= tick && !s.tied?.every(Boolean))));
    const reader = new FingerReader(h.hand);
    best.fingers.forEach((fingers, s) => {
      if (fingers === null) return;
      const keys = notes[s]!.map((n) => ({ midi: chart.notes[n]!.midi, whiteKey: diatonicIndex(chart.notes[n]!.spelling), bar: chart.notes[n]!.bar }));
      const read = fingers.every((f, k) => reader.read(keys[k]!) === f);
      if (!read || opens.has(s)) notes[s]!.forEach((n) => plan.marks.add(n));
      fingers.forEach((f, k) => {
        plan.fingers.set(notes[s]![k]!, f);
        reader.play(keys[k]!, f);
      });
    });
  }
  return plan;
}
