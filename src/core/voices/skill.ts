/**
 * How a character's playing grows (ft_1_82 rule 25): the better it and the student know each other from playing together, its
 * level, the more of its music it plays for them. At first it plays short tunes of two lines, two to four bars, out of a few it
 * plays often, plainly, with the quiet piano between; at the full level whole tunes run on from one to the next, out of all it
 * has, with every habit of its hands, and it plays along with others. Pure.
 */
import type { Playing } from '../sound/sceneVoices.ts';
import type { Line, Sayings } from './sayings.ts';

/**
 * `AX-3 provisional:` the level at which nothing is held back, the lines of a tune at the lowest and at that level, the phrases
 * left to the piano after one at the lowest, from which level it plays along with others, and the fewest tunes it has. Tunables on
 * the System config page (ft_1_63), read at call time.
 */
export const SKILL_RULES = { full: 5, least: 2, most: 6, pause: 2, along: 3, tunes: 4 };

/** How much of its music a character of `level` plays; levels start at 0 or 1 and have no end. */
export function playingAt(level: number): Playing {
  const { full, least, most, pause, along } = SKILL_RULES;
  const share = Math.max(0, Math.min(1, (level - 1) / Math.max(1, full - 1)));
  return { lines: Math.round(least + (most - least) * share), pause: Math.ceil(pause * (1 - share)), share, along: level >= along };
}

/** The first of `all` that a character has who has this `share` of them, `least` at the fewest. */
export const shareOf = <T>(all: readonly T[], share: number, least = 0): readonly T[] => all.slice(0, Math.max(least, Math.round(all.length * share)));

/** The lines of the tunes a character plays by now: its call first, then its others in the order of its tunebook. */
export function linesBy({ lines }: Pick<Sayings, 'lines'>, call: string, share: number): readonly Line[] {
  if (share >= 1) return lines;
  const known = new Set(shareOf([...new Set([call, ...lines.map((l) => l.tune)])], share, SKILL_RULES.tunes));
  return lines.filter((l) => known.has(l.tune));
}
