/**
 * Finger marks filled from the auto-fingering (ft_1_44 rule 2): a chord placed on the keyboard gets the fingers the search of
 * ft_1_30 gives it, weighed after the chords placed before it (kept as written), so a progression moves the hand as little
 * as it can. The teacher changes any mark after. Pure: no DOM, no engine.
 */
import type { FingerPlacement, Hand } from '../layout/fingerMarks';
import { FINGERS, type Finger } from './costs';
import { bestFingering, type FingerSlice } from './search';

/** The marks of the chord `notes` in `hand`, after the chords `before` of the same hand; one mark a key, at most five, lowest first. */
export function presetFingers(notes: readonly number[], hand: Hand, before: readonly (readonly FingerPlacement[])[] = []): FingerPlacement[] {
  const pitches = [...new Set(notes)].sort((a, b) => a - b).slice(0, 5);
  if (pitches.length === 0) return [];
  const slices: FingerSlice[] = before.map((chord, i) => {
    const sorted = [...chord].sort((a, b) => a.midi - b.midi);
    return { pitches: sorted.map((p) => p.midi), start: i, end: i + 0.9, fixed: sorted.map((p) => p.finger as Finger) };
  });
  slices.push({ pitches, start: before.length, end: before.length + 0.9 });
  const searched = bestFingering(hand === 'L' ? 'LH' : 'RH', slices).fingers.at(-1) ?? bestFingering(hand === 'L' ? 'LH' : 'RH', [slices.at(-1)!]).fingers[0];
  const fallback = hand === 'L' ? [...FINGERS].reverse().slice(5 - pitches.length) : FINGERS.slice(0, pitches.length);
  const fingers = searched ?? fallback;
  return pitches.map((midi, i) => ({ midi, finger: fingers[i] ?? fallback[i]!, hand }));
}
