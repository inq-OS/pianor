import { barIndexAtTick, type Chart } from '../chart';
import { buildSteps, type JudgeEvent, type PlayMode } from '../judge';
import type { Transport } from '../transport';
import { ABILITY_GRADES, abilityGrade, rollPlayer, TOP_GRADE, type AbilityGrade } from './grades';
import { playPiece } from './run';

export type SweepMode = 'wait' | 'tempo';

/**
 * A place the sweep flags (ft_1_57 rule 9):
 * - `stall`: a run in Wait mode that stopped short of the end;
 * - `fault`: wrong or missed notes at one step by the clean grade, or by most runs of every grade;
 * - `stray`: a key the judge did not await that it did not call wrong;
 * - `crash`: the rules threw;
 * - `order`: a weaker grade scored better than a stronger one on the whole piece.
 */
export interface SweepFinding {
  piece: string;
  mode: SweepMode;
  kind: 'stall' | 'fault' | 'stray' | 'crash' | 'order';
  /** The step (0-based), or -1 for the whole piece. */
  step: number;
  /** The printed bar of the step (1-based), or null for the whole piece. */
  bar: number | null;
  /** The grades that went wrong there. */
  grades: number[];
  detail: string;
}

export interface SweepReport {
  runs: number;
  findings: SweepFinding[];
  /** Mean accuracy and completed share per grade over all pieces, per mode. */
  grades: { mode: SweepMode; grade: number; accuracy: number; completed: number }[];
}

export interface SweepOptions {
  /** Runs per piece, grade and mode: the first plays the grade's own numbers, the rest players the dice draws inside it. */
  runs: number;
  seed: number;
  modes?: readonly SweepMode[];
  /** Give up on one run after this much song time (ms). */
  maxMs?: number;
  /** The judge to play against (see `playPiece`): the real rules by default. */
  judge?: (chart: Chart, transport: Transport | null) => PlayMode;
}

/** A share of runs at one step above which the step counts against a grade. */
const MOSTLY = 0.5;

const faultSteps = (events: JudgeEvent[]) =>
  new Set(events.flatMap((e) => ((e.type === 'NoteJudged' && e.verdict === 'wrong') || e.type === 'NoteMissed' ? [e.stepIndex] : [])));
const accuracyOf = (events: JudgeEvent[]) => {
  const done = events.find((e) => e.type === 'PieceCompleted');
  return done?.type === 'PieceCompleted' ? done.result.accuracy : 0;
};

/**
 * Many headless runs of every piece by players of every grade (ft_1_57 rule 9), and the places where they go wrong in a
 * way a player cannot explain: the clean grade's faults, a step where every grade mostly fails, a stall, a crash, a key
 * the judge let through, a weaker grade outscoring a stronger one. A place where even the clean grade goes wrong points
 * at the rules. Pure and seeded: the same options give the same report.
 */
export function sweep(pieces: readonly { id: string; chart: Chart }[], options: SweepOptions): SweepReport {
  const modes = options.modes ?? (['wait', 'tempo'] as const);
  const findings: SweepFinding[] = [];
  const totals = new Map<string, { accuracy: number; completed: number; runs: number }>();
  let runs = 0;
  for (const { id, chart } of pieces) {
    const steps = buildSteps(chart);
    const barOf = (step: number) => {
      const tick = steps[step]?.tick;
      return tick === undefined ? null : barIndexAtTick(chart.bars, tick) + 1;
    };
    for (const mode of modes) {
      // per step, how many runs of each grade went wrong there; per grade, the mean accuracy
      const faults = new Map<number, Map<number, number>>();
      const stalls = new Map<number, Set<number>>();
      const accuracy = new Map<number, number>();
      const add = (kind: SweepFinding['kind'], step: number, grades: number[], detail: string) =>
        findings.push({ piece: id, mode, kind, step, bar: step < 0 ? null : barOf(step), grades, detail });
      for (const { grade } of ABILITY_GRADES) {
        let sum = 0;
        for (let r = 0; r < options.runs; r++) {
          const player: AbilityGrade = r === 0 ? abilityGrade(grade) : rollPlayer(grade, options.seed * 7919 + r * 104_729 + grade);
          const seed = options.seed * 1_000_003 + r * 31 + grade;
          runs++;
          let run;
          try {
            run = playPiece(chart, player, { seed, mode, ...(options.maxMs === undefined ? {} : { maxMs: options.maxMs }), ...(options.judge ? { judge: options.judge } : {}) });
          } catch (error) {
            add('crash', -1, [grade], `seed ${seed}: ${error instanceof Error ? error.message : String(error)}`);
            continue;
          }
          const total = totals.get(`${mode}:${grade}`) ?? { accuracy: 0, completed: 0, runs: 0 };
          total.runs++;
          total.accuracy += accuracyOf(run.events);
          total.completed += run.completed ? 1 : 0;
          totals.set(`${mode}:${grade}`, total);
          sum += accuracyOf(run.events);
          if (run.stuckAt !== null) {
            const set = stalls.get(run.stuckAt) ?? new Set<number>();
            set.add(grade);
            stalls.set(run.stuckAt, set);
          }
          for (const step of faultSteps(run.events)) {
            const byGrade = faults.get(step) ?? new Map<number, number>();
            byGrade.set(grade, (byGrade.get(grade) ?? 0) + 1);
            faults.set(step, byGrade);
          }
          const wrong = run.events.filter((e) => e.type === 'NoteJudged' && e.verdict === 'wrong').length;
          if (mode === 'wait' && run.strays !== wrong) add('stray', -1, [grade], `seed ${seed}: ${run.strays} keys not awaited, ${wrong} judged wrong`);
        }
        accuracy.set(grade, sum / options.runs);
      }
      for (const [step, grades] of [...stalls].sort((a, b) => a[0] - b[0])) add('stall', step, [...grades].sort(), 'the player had nothing left to press and the piece did not end');
      for (const [step, byGrade] of [...faults].sort((a, b) => a[0] - b[0])) {
        if (stalls.has(step)) continue;
        const mostly = ABILITY_GRADES.map((g) => g.grade).filter((g) => (byGrade.get(g) ?? 0) / options.runs >= MOSTLY);
        const clean = (byGrade.get(TOP_GRADE) ?? 0) > 0;
        if (clean || mostly.length === ABILITY_GRADES.length) {
          add('fault', step, clean ? [...new Set([...mostly, TOP_GRADE])].sort() : mostly, `wrong or missed in ${[...byGrade].map(([g, n]) => `grade ${g}: ${n}/${options.runs}`).join(', ')}`);
        }
      }
      // the weakest grade outscoring the middle one is not a player's doing
      const [weak, middle] = [accuracy.get(1) ?? 0, accuracy.get(3) ?? 0];
      if (weak > middle) add('order', -1, [1, 3], `grade 1 accuracy ${weak.toFixed(2)} above grade 3 ${middle.toFixed(2)}`);
    }
  }
  const grades = [...totals].map(([key, t]) => {
    const [mode, grade] = key.split(':') as [SweepMode, string];
    return { mode, grade: Number(grade), accuracy: t.accuracy / t.runs, completed: t.completed / t.runs };
  });
  return { runs, findings, grades };
}
