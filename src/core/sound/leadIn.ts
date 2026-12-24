/**
 * The quiet music leads into the piece to come (ft_1_41.AC9): as a piece opens, the tune of the place gives way to two chords
 * of the piece's own key, the one that wants to go home and home itself, so the student has the key in the ear before the first note. Pure.
 */
import { pitchClass } from '../chart/pitch.ts';
import type { Chart } from '../chart/schema.ts';
import type { MusicEvent } from './music';

export interface Home {
  /** The pitch class of the key's first note. */
  readonly tonic: number;
  readonly mode: 'major' | 'minor';
}

/** `AX-3 provisional:` seconds from its beginning to the chord of home, how long that one hums and then fades, and between two notes of a chord; how hard the piano plays, softer on the way. */
export const LEAD_IN = { home: 1.4, holds: 2, fades: 1.2, spread: 0.16, velocity: 0.24, way: 0.85 } as const;

/** Half steps in a fifth: a sharp more in the key signature puts its first note so much higher. */
const FIFTH = 7;

/** The key a piece is at home in; null where it changes key or its notes say that home is elsewhere (the lowest one at the end, as in the old modes) or of the other mode (more of the other third): a wrong home is worse than none. */
export function homeOf(chart: Chart): Home | null {
  const { fifths, mode } = chart.keyMap[0]!, last = Math.max(...chart.notes.map((n) => n.tick));
  if (chart.keyMap.some((k) => k.fifths !== fifths || k.mode !== mode)) return null;
  const tonic = pitchClass(fifths * FIFTH + (mode === 'minor' ? 9 : 0));
  const end = chart.notes.filter((n) => n.tick === last || n.tick + n.dur > last).map((n) => n.midi);
  const thirds = (half: number) => chart.notes.filter((n) => pitchClass(n.midi - tonic) === half).length, [major, minor] = [thirds(4), thirds(3)];
  if (mode === 'major' ? minor > major : major > minor) return null;
  return end.length > 0 && pitchClass(Math.min(...end)) === tonic ? { tonic, mode } : null;
}

/** The two chords from `at` (s) on: the bass hums them, the piano picks them from the lowest note up, around middle C. */
export function leadIn({ tonic, mode }: Home, at: number): MusicEvent[] {
  // the home note between F sharp under middle C and F over it, its hum two octaves or so lower
  const home = 54 + pitchClass(tonic - 54), third = mode === 'major' ? 4 : 3, hum = 36 + tonic;
  const chord = (from: number, notes: readonly number[], hard: number): MusicEvent[] => notes.map((n, i) => ({ kind: 'note', at: from + i * LEAD_IN.spread, midi: home + n, velocity: LEAD_IN.velocity * hard }));
  return [
    { kind: 'hum', at, midi: hum > 42 ? hum - 5 : hum + 7, length: LEAD_IN.home },
    // its fifth step, the note under home, the second and the fourth: each a step from where it goes
    ...chord(at, [-5, -1, 2, 5], LEAD_IN.way),
    { kind: 'hum', at: at + LEAD_IN.home, midi: hum, length: LEAD_IN.holds },
    ...chord(at + LEAD_IN.home, [-5, 0, third, 12], 1),
  ];
}
