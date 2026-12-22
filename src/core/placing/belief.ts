/**
 * What the placing round believes of a student (ft_1_74 rule 3): for each concept ladder, how likely each level is to be the
 * one they read up to. Every played step moves it by Bayes' rule: a step comes out right when all it asks is read, so what is
 * believed read already leaves the blame to what is not. Pure.
 *
 * AX-3 provisional: `PLACING_LIKELY`, the shares of a step read and of one guessed; no measured student is behind them.
 */

/** How a step came out: its key right at once, right but found slowly, right with nothing to time it by, or a wrong key first. A length is right or wrong. */
export type Outcome = 'quick' | 'slow' | 'right' | 'wrong';

/** How likely each outcome is when all a step asks is read, and when something in it is not. */
export const PLACING_LIKELY = {
  step: { read: { quick: 0.9, slow: 0.06, right: 0.96, wrong: 0.04 }, unread: { quick: 0.35, slow: 0.3, right: 0.65, wrong: 0.35 } },
  length: { read: { right: 0.9, wrong: 0.1 }, unread: { right: 0.45, wrong: 0.55 } },
} as const;

/** One thing a step asked: the ladder, the level that adds it, and how much it counts (a thing met many times in a tune counts less each time). */
export interface Asked {
  readonly ladder: string;
  readonly level: number;
  readonly weight: number;
}

/** One step's answer: everything it asked and how it came out. */
export type PlacingAnswer =
  | { readonly kind: 'step'; readonly asked: readonly Asked[]; readonly outcome: Outcome }
  | { readonly kind: 'length'; readonly asked: readonly Asked[]; readonly outcome: 'right' | 'wrong' };

/** Per ladder: the likelihood that the student reads up to exactly level 0, 1, 2 ... top; each adds up to 1. */
export type Belief = Readonly<Record<string, readonly number[]>>;

/** Shares made to add up to 1. */
export function shares(weights: readonly number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => w / sum);
}

/** The chance that the student reads a ladder at least up to `level`. */
export function chanceOf(at: readonly number[], level: number): number {
  return at.slice(Math.max(0, level)).reduce((a, b) => a + b, 0);
}

/** The belief after one step. Each ladder asked is moved with the others taken as believed so far. */
export function believe(belief: Belief, answer: PlacingAnswer): Belief {
  const [known, guessed] = answer.kind === 'step'
    ? [PLACING_LIKELY.step.read[answer.outcome], PLACING_LIKELY.step.unread[answer.outcome]]
    : [PLACING_LIKELY.length.read[answer.outcome], PLACING_LIKELY.length.unread[answer.outcome]];
  const hardest = new Map<string, Asked>();
  for (const a of answer.asked) if (belief[a.ladder] && a.level > (hardest.get(a.ladder)?.level ?? 0)) hardest.set(a.ladder, a);
  const chances = new Map([...hardest].map(([id, a]) => [id, chanceOf(belief[id]!, a.level)]));
  const next: Record<string, readonly number[]> = { ...belief };
  for (const [id, a] of hardest) {
    const others = [...chances].reduce((p, [other, chance]) => (other === id ? p : p * chance), 1);
    const ifRead = others * known + (1 - others) * guessed;
    next[id] = shares(belief[id]!.map((p, level) => p * (level >= a.level ? ifRead : guessed) ** a.weight));
  }
  return next;
}

/** The highest level the student reads up to with at least this chance: where the round places them, on the careful side. */
export function surely(at: readonly number[], chance: number): number {
  let level = at.length - 1;
  while (level > 0 && chanceOf(at, level) < chance - 1e-9) level--;
  return level;
}

/** How many levels the belief is spread over (its standard deviation). */
export function spread(at: readonly number[]): number {
  const mean = at.reduce((sum, p, level) => sum + p * level, 0);
  return Math.sqrt(Math.max(0, at.reduce((sum, p, level) => sum + p * (level - mean) ** 2, 0)));
}

/**
 * The belief after a whole tune, held back so that one tune never says more than `most` times what was thought before: a
 * student may be lucky, or lost, for the length of one tune.
 */
export function heldBack(before: readonly number[], after: readonly number[], most: number): number[] {
  const told = before.map((p, level) => (p > 0 ? after[level]! / p : 0));
  const least = Math.max(...told) / most;
  return shares(before.map((p, level) => p * Math.max(told[level]!, least)));
}
