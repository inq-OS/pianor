/**
 * Which finger numbers to write (ft_1_30 rule 6): as few as tell the whole fingering, so the student reads the notes and
 * not the numbers. The reader's rule is one finger to a white key from the last number read; a number is written where that
 * rule would give another finger, on the first note of the hand, and on the first note of each phrase (the hand is set down
 * there again, and practice often starts there). Pure.
 */
import { diatonicIndex, type Chart, type LevelDefinition } from '../chart/index.ts';
import { chartHands, type ChartHand } from './chart.ts';
import type { Finger } from './costs.ts';
import { fingerAt } from './place.ts';
import { bestFingering } from './search.ts';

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
    const best = bestFingering(h.hand, slices);
    const notes = slicedNotes(h);
    const opens = new Set(phraseStarts.map((tick) => slices.findIndex((s) => s.start >= tick && !s.tied?.every(Boolean))));
    let thumb: number | null = null;
    best.fingers.forEach((fingers, s) => {
      if (fingers === null) {
        thumb = null;
        return;
      }
      const keys = notes[s]!.map((n) => diatonicIndex(chart.notes[n]!.spelling));
      fingers.forEach((f, k) => plan.fingers.set(notes[s]![k]!, f));
      const read = thumb !== null && fingers.every((f, k) => fingerAt(h.hand, thumb!, keys[k]!) === f);
      if (!read || opens.has(s)) notes[s]!.forEach((n) => plan.marks.add(n));
      if (!read) thumb = keys[0]! - (h.hand === 'RH' ? 1 : -1) * (fingers[0]! - 1);
    });
  }
  return plan;
}
