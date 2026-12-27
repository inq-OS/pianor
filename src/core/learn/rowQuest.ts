import { z } from 'zod';

/**
 * Where a piece stands in a side quest cleared step by step (ft_1_68 rules 4 and 6), and what a round does to it: so many counted
 * rounds in a row clear a step, a round not counted starts the row again and takes no step away. Pure, and apart from the rounds
 * themselves, so what only reads saves does not load the engines that make them.
 */
export interface RowProgress<S extends string> {
  /** The steps cleared, in the order they were. */
  cleared: S[];
  /** Counted rounds in a row toward the step now. */
  row: number;
  /** Rounds played to their end; at least one, or the quest is not begun. */
  rounds: number;
  /** What the latest round asked, so the next one asks something else. */
  last?: string;
}

/** The saved form of a quest whose steps are `steps`. */
export const rowProgressSchema = <const S extends readonly [string, ...string[]]>(steps: S) => z.object({
  cleared: z.array(z.enum(steps)),
  row: z.int().nonnegative(),
  rounds: z.int().nonnegative(),
  last: z.string().min(1).exactOptional(),
});

/** The round will not count: the row starts again at once, so leaving the round does not save it. */
export function afterMiss<S extends string>(progress: RowProgress<S>): RowProgress<S> {
  return { ...progress, row: 0 };
}

/** The step to play now of the piece's `steps`: the first not cleared, or the last again once all are. */
export function stepNow<S extends string>(steps: readonly S[], progress: RowProgress<S>): S {
  return steps.find((s) => !progress.cleared.includes(s)) ?? steps.at(-1)!;
}

/**
 * The steps to try for a round, best first, and whether each is an old one asked again: a round of such a step leaves the row as it
 * is. `due` is a step cleared on an earlier day that comes back first. `asked` is a character's asking, whose need the step `now`
 * may not fit: then the hardest step before it, asked again, and only then a harder one, which counts as any new step does.
 */
export function stepsToTry<S extends string>(steps: readonly S[], now: S, { due = null, asked = false }: { due?: S | null; asked?: boolean } = {}): { step: S; again: boolean }[] {
  const at = steps.indexOf(now), before = steps.slice(0, at);
  if (asked) return [{ step: now, again: false }, ...before.reverse().map((step) => ({ step, again: true })), ...steps.slice(at + 1).map((step) => ({ step, again: false }))];
  const others = steps.filter((s) => s !== now && s !== due).map((step) => ({ step, again: false }));
  return [...(due === null ? [] : [{ step: due, again: true }]), ...(due === now ? [] : [{ step: now, again: false }]), ...others];
}

/** Whether the quest is won: every one of the piece's `steps` cleared. */
export function rowWon<S extends string>(steps: readonly S[], progress: RowProgress<S>): boolean {
  return steps.length > 0 && steps.every((s) => progress.cleared.includes(s));
}

/** The row a finished round shows: the row it made, whole when it cleared the step (the kept row has then started again). */
export function rowShown<S extends string>(before: RowProgress<S>, counted: boolean): number {
  return counted ? before.row + 1 : 0;
}

/** The quest after a round of `step` played to its end: `need` counted in a row clear the step. */
export function afterRound<S extends string>(progress: RowProgress<S>, step: S, counted: boolean, asked: string, need: number): RowProgress<S> {
  const row = rowShown(progress, counted);
  const clears = row >= need;
  const cleared = clears && !progress.cleared.includes(step) ? [...progress.cleared, step] : progress.cleared;
  return { cleared, row: clears ? 0 : row, rounds: progress.rounds + 1, last: asked };
}

/**
 * A trainer whose steps can be opened in any order (ft_1_72 rule 6, ft_1_75 rule 7): the row and the step it is toward, which is
 * not always the first not cleared.
 */
export interface StepRow<S extends string> extends RowProgress<S> {
  rowOf?: S;
}

/** The saved form of such a trainer whose steps are `steps`. */
export const stepRowSchema = <const S extends readonly [string, ...string[]]>(steps: S) => rowProgressSchema(steps).extend({ rowOf: z.enum(steps).exactOptional() });

/** The counted rounds in a row toward `step`: none when the row was made on another one. */
export function rowToward<S extends string>(progress: StepRow<S>, step: S): number {
  return progress.rowOf === step ? progress.row : 0;
}

/** After a round of `step` played to its end; `need` counted in a row clear the step. */
export function afterStepRound<S extends string>(progress: StepRow<S>, step: S, counted: boolean, asked: string, need: number): StepRow<S> {
  return { ...afterRound({ ...progress, row: rowToward(progress, step) }, step, counted, asked, need), rowOf: step };
}

/** The round being played will not count: the row starts again at once, so leaving the round does not save it. */
export function afterStepMiss<S extends string>(progress: StepRow<S>): StepRow<S> {
  return { ...progress, ...afterMiss(progress) };
}

/** Whether a bar played to its end with `wrongKeys` wrong keys this time through ends the round; else it is played again. */
export function barEnds(wrongKeys: number): boolean {
  return wrongKeys === 0;
}
