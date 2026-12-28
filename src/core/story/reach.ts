/**
 * The long reaches of a puzzle (ft_1_84 rule 12): two notes farther apart than the five white keys under a hand, together or one
 * after the other. The rope ties them and says which fingers take them. Pure.
 */
import { diatonicIndex, type Chart, type Spelling } from '../chart';
import { searchedFingers } from '../fingering/chart';

/** The white keys under a hand at rest, less one. */
const UNDER_HAND = 4;
/** The most white keys one hand takes together, less one: an octave. `AX-3 provisional`. */
export const WIDEST = 7;
/** The same in half steps. */
export const WIDEST_HALF_STEPS = 12;

const apart = (a: Spelling, b: Spelling): number => Math.abs(diatonicIndex(a) - diatonicIndex(b));

/** The pairs of notes tied, by their place in the chart, the lower or earlier first. */
export function reaches(chart: Chart): (readonly [number, number])[] {
  const at = new Map<number, number[]>();
  chart.notes.forEach(({ tick }, i) => at.set(tick, [...(at.get(tick) ?? []), i]));
  const groups = [...at.values()], far = (a: number, b: number) => apart(chart.notes[a]!.spelling, chart.notes[b]!.spelling);
  return groups.flatMap((now, g) => {
    const wide = far(now[0]!, now.at(-1)!) > UNDER_HAND ? [[now[0]!, now.at(-1)!] as const] : [];
    const before = groups[g - 1];
    if (!before) return wide;
    // from one hold to the next the hand moves by the least of the ways between them
    const [near] = before.flatMap((a) => now.map((b) => [a, b] as const)).sort((p, q) => far(...p) - far(...q));
    return [...(far(...near!) > UNDER_HAND ? [near!] : []), ...wide];
  });
}

/** `chart` with a finger on every note of its first `bars` bars, for the hand of its clef. */
export function withFingers(chart: Chart, bars: number): Chart {
  const hand = chart.tracks[0]!.clef === 'bass' ? 'LH' : 'RH';
  const finger = searchedFingers({ ...chart, tracks: chart.tracks.map((track) => ({ ...track, hand })) });
  return { ...chart, notes: chart.notes.map((note, i) => (note.bar < bars ? { ...note, finger: finger(i) } : note)) };
}
