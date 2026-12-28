/**
 * A number of an old teaching book a semitone higher or lower, as the book asks (ft_1_59 rule 10): the whole number at its
 * new home, on the 61 keys. Pure.
 */
import type { Chart } from '../chart';
import { keyAt } from '../chart/key.ts';
import { fitToKeyboard } from '../import/keyboardFit.ts';
import { homesOf, wholeAtHome } from '../variation/index.ts';

/** The way a number moves, in semitones. */
export type SemitoneMove = 1 | -1;

/**
 * `chart` a semitone away, written with the fewest sharps or flats, `fingers`: its fingers kept. A passage that leaves the keys
 * there moves by octaves as any number's does (rule 2). Null where the number changes its key or has no place there.
 */
export function semitoneAway(chart: Chart, by: SemitoneMove, fingers: boolean): Chart | null {
  const phrase = { chart, bars: { from: 0, to: chart.bars.length - 1 } }, home = homesOf(phrase).find((h) => h.semitones === by);
  if (!home) return null;
  // six sharps or six flats: the name on the old key's own letter, F to F sharp and G to G flat, as the books say it
  const sixOnLetter = Math.abs(home.fifths) === 6 ? { semitones: by, letters: 0, fifths: keyAt(chart.keyMap, 0).fifths + 7 * by } : home;
  const moved = wholeAtHome(phrase, sixOnLetter, { fingers });
  return 'reason' in moved ? null : fitToKeyboard(moved.chart).chart;
}
