/**
 * How varied the pitches of a piece are: Shannon entropy in bits, one of the three measures of the difficulty-aware
 * generation paper (Ramoneda et al. 2025, arXiv 2509.16913, from RubricNet, arXiv 2408.00473) that core_08 rule 25 tried on
 * the books. The other two (how far a hand jumps, Lempel-Ziv repetition) did not order the books better and are not here.
 * Read over the play tracks, each hand alone, a tied-on note no press; a piece's value is the mean over the hands that press
 * anything. The bench prints it; it is not in the score.
 */
import { tieLinks } from '../../src/core/chart/ties';
import type { Chart } from '../../src/core/chart';

/** Shannon entropy in bits of a list of symbols: 0 for one symbol, more the more evenly many are used. */
export function entropyOf(symbols: readonly (string | number)[]): number {
  if (symbols.length === 0) return 0;
  const counts = new Map<string | number, number>();
  for (const s of symbols) counts.set(s, (counts.get(s) ?? 0) + 1);
  let h = 0;
  for (const c of counts.values()) h -= (c / symbols.length) * Math.log2(c / symbols.length);
  return h;
}

/** The mean over the hands of the entropy of the pitches each presses (0 for a chart with no press). */
export function pitchEntropy(chart: Chart): number {
  const play = new Map(chart.tracks.filter((t) => t.role === 'play').map((t) => [t.id, t]));
  const continued = new Set([...tieLinks(chart, new Set(play.keys())).continuations].map((i) => chart.notes[i]!));
  const hands = new Map<string, number[]>();
  for (const n of chart.notes) {
    if (!play.has(n.track) || continued.has(n)) continue;
    const hand = play.get(n.track)!.hand ?? n.track;
    hands.set(hand, [...(hands.get(hand) ?? []), n.midi]);
  }
  const values = [...hands.values()].map(entropyOf);
  return values.length === 0 ? 0 : values.reduce((s, x) => s + x, 0) / values.length;
}
