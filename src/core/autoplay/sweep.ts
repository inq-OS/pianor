import { barIndexAtTick, sectionHasNotes, sliceChart, type Chart } from '../chart';
import { buildSteps, type JudgeEvent, type PlayMode } from '../judge';
import { playMeasure, playXp } from '../progression/playXp';
import { passGrade } from '../scoring/grade';
import type { Transport } from '../transport';
import { ABILITY_GRADES, abilityGrade, rollPlayer, TOP_GRADE, type AbilityGrade } from './grades';
import { playPiece, type PieceRun } from './run';

export type SweepMode = 'wait' | 'tempo';

/**
 * A place the sweep flags (ft_1_57 rule 9):
 * - `stall`: a run that never reached the end (Wait: nothing left to press; Tempo: the time ran out);
 * - `fault`: wrong or missed notes at one step by the clean grade, or by most runs of every grade;
 * - `stray`: a key the judge did not await that it did not call wrong (Wait mode, where every such key must be wrong);
 * - `crash`: the rules threw;
 * - `order`: grade 1 scored better than grade 3 on a piece, or over all pieces a grade did not score above the one below;
 * - `level`: a clean simulated student that never rose on a concept ladder its pieces asked enough of (`sweepLevels`);
 * - `human`: a likely way of playing right (d349, `humanRuns`) judged wrong, missed or never ending;
 * - `timing`: an exact player's press or hold the Tempo judge did not judge as played (`timingTruth`);
 * - `xp`: a finished run graded above 0 earned no XP (or one graded 0 earned some, or XP that is not a number), or over all pieces a grade did not earn more XP than the one below.
 */
export interface SweepFinding {
  piece: string;
  mode: SweepMode;
  kind: 'stall' | 'fault' | 'stray' | 'crash' | 'order' | 'xp' | 'level' | 'timing' | 'human';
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
  /** Mean accuracy, completed share and player XP of a first pass (ft_0_10, `playXp`) per grade over all pieces, per mode. */
  grades: { mode: SweepMode; grade: number; accuracy: number; completed: number; xp: number; runs: number }[];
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
  /** Check that grade 1 never outscores grade 3 on a piece (default true): off for one-bar sections, too short to tell. */
  order?: boolean;
}

/**
 * The A to B sections a player may loop (core_03), each as the chart practice plays (`sliceChart`): every bar alone and
 * every two neighbouring bars, where they hold notes to play. A section the slicer refuses is a finding of its own.
 */
export function sectionsOf(pieces: readonly { id: string; chart: Chart }[]): { pieces: { id: string; chart: Chart }[]; refused: SweepFinding[] } {
  const out: { id: string; chart: Chart }[] = [];
  const refused: SweepFinding[] = [];
  for (const { id, chart } of pieces) {
    for (let first = 0; first < chart.bars.length; first++) {
      for (const last of [first, first + 1]) {
        if (last >= chart.bars.length || !sectionHasNotes(chart, first, last)) continue;
        const name = `${id} bars ${first + 1}-${last + 1}`;
        try {
          out.push({ id: name, chart: sliceChart(chart, first, last) });
        } catch (error) {
          // a refusal belongs to no mode and no step: it is listed under Wait, the whole section
          refused.push({ piece: name, mode: 'wait', kind: 'crash', step: -1, bar: first + 1, grades: [], detail: `the section would not slice: ${error instanceof Error ? error.message : String(error)}` });
        }
      }
    }
  }
  return { pieces: out, refused };
}

/** The seeds of one sweep run: the player the dice draws and the moves it plays, each its own for every piece, mode, grade and run. */
export function runSeeds(piece: string, mode: SweepMode, grade: number, run: number, seed: number): { player: number; play: number } {
  const player = hash(`${piece}:${mode}:${grade}:${run}:${seed}`);
  return { player, play: hash(`${player}:play`) };
}

/** A small string hash (FNV-1a), for seeds that differ per piece, mode, grade and run. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) % 2 ** 31;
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
 * The player XP a finished run earns as a first pass (ft_0_10): the practice screen's measure of the notes played right
 * (`playMeasure`) at the pass's grade (`passGrade` at the written tempo), before how new the piece is and the helps, and
 * that grade; null for a run that did not finish.
 */
export function runXp(chart: Chart, events: readonly JudgeEvent[]): { xp: number; grade: number } | null {
  const done = events.find((e) => e.type === 'PieceCompleted');
  if (done?.type !== 'PieceCompleted') return null;
  const onsets = events.flatMap((e) => (e.type === 'NoteJudged' && e.verdict === 'correct' ? [{ tick: chart.notes[e.noteIndex]!.tick, ms: e.timeMs }] : []));
  const grade = passGrade(done.result, 100);
  return { xp: playXp(playMeasure(chart, onsets), grade), grade };
}

/**
 * Many headless runs of every piece by players of every grade (ft_1_57 rule 9), and the places where they go wrong in a
 * way a player cannot explain: the clean grade's faults, a step where every grade mostly fails, a stall, a crash, a key
 * the judge let through, a weaker grade outscoring a stronger one. A place where even the clean grade goes wrong points
 * at the rules. Pure and seeded: the same options give the same report.
 */
export function sweep(pieces: readonly { id: string; chart: Chart }[], options: SweepOptions): SweepReport {
  const modes = options.modes ?? (['wait', 'tempo'] as const);
  const findings: SweepFinding[] = [];
  const totals: Totals = new Map();
  let runs = 0;
  for (const { id, chart } of pieces) {
    for (const mode of modes) runs += sweepOne(id, chart, mode, options, totals, findings);
  }
  const grades = [...totals].map(([key, t]) => {
    const [mode, grade] = key.split(':') as [SweepMode, string];
    return { mode, grade: Number(grade), accuracy: t.accuracy / t.runs, completed: t.completed / t.runs, xp: t.xp / t.runs, runs: t.runs };
  });
  findings.push(...orderFindings(grades, modes));
  return { runs, findings, grades };
}

/**
 * Sweeps of separate shares of the pieces (one a worker) as the one sweep of them all (ft_1_57.AC15): the runs and the
 * findings added up, each grade's means weighted by its runs, and the grades' order judged again over all pieces, since a
 * share's own order findings are about its share only.
 */
export function mergeSweeps(reports: readonly SweepReport[]): SweepReport {
  const totals: Totals = new Map();
  for (const g of reports.flatMap((r) => r.grades)) {
    const key = `${g.mode}:${g.grade}`;
    const total = totals.get(key) ?? { accuracy: 0, completed: 0, xp: 0, runs: 0 };
    totals.set(key, { accuracy: total.accuracy + g.accuracy * g.runs, completed: total.completed + g.completed * g.runs, xp: total.xp + g.xp * g.runs, runs: total.runs + g.runs });
  }
  const grades = [...totals].map(([key, t]) => {
    const [mode, grade] = key.split(':') as [SweepMode, string];
    return { mode, grade: Number(grade), accuracy: t.accuracy / t.runs, completed: t.completed / t.runs, xp: t.xp / t.runs, runs: t.runs };
  });
  const findings = reports.flatMap((r) => r.findings.filter((f) => f.piece !== '*'));
  findings.push(...orderFindings(grades, (['wait', 'tempo'] as const).filter((m) => grades.some((g) => g.mode === m))));
  return { runs: reports.reduce((n, r) => n + r.runs, 0), findings, grades };
}

type Totals = Map<string, { accuracy: number; completed: number; xp: number; runs: number }>;

/** Every grade's runs of one piece in one mode; its findings go into `findings`. Returns the number of runs. */
function sweepOne(id: string, chart: Chart, mode: SweepMode, options: SweepOptions, totals: Totals, findings: SweepFinding[]): number {
  const steps = buildSteps(chart);
  const barOf = (step: number) => {
    const tick = steps[step]?.tick;
    return tick === undefined ? null : barIndexAtTick(chart.bars, tick) + 1;
  };
  const add = (kind: SweepFinding['kind'], step: number, grades: number[], detail: string) =>
    findings.push({ piece: id, mode, kind, step, bar: step < 0 ? null : barOf(step), grades, detail });
  // per step, how many runs of each grade went wrong there; per grade, the mean accuracy of the runs that finished
  const faults = new Map<number, Map<number, number>>();
  const stalls = new Map<number, Set<number>>();
  const accuracy = new Map<number, number>();
  let runs = 0;
  for (const { grade } of ABILITY_GRADES) {
    let sum = 0;
    let finished = 0;
    for (let r = 0; r < options.runs; r++) {
      // every piece, mode, grade and run its own seed: one shared seed would make every piece's run 1 the same player's same slips
      const { player: playerSeed, play: seed } = runSeeds(id, mode, grade, r, options.seed);
      const player: AbilityGrade = r === 0 ? abilityGrade(grade) : rollPlayer(grade, playerSeed);
      runs++;
      let run;
      try {
        run = playPiece(chart, player, { seed, mode, ...(options.maxMs === undefined ? {} : { maxMs: options.maxMs }), ...(options.judge ? { judge: options.judge } : {}) });
      } catch (error) {
        add('crash', -1, [grade], `seed ${seed}: ${error instanceof Error ? error.message : String(error)}`);
        continue;
      }
      const wrongXp = countRun(chart, run, totals, `${mode}:${grade}`);
      if (wrongXp) add('xp', -1, [grade], `seed ${seed}: ${wrongXp}`);
      sum += accuracyOf(run.events);
      finished++;
      if (run.stuckAt !== null) stalls.set(run.stuckAt, (stalls.get(run.stuckAt) ?? new Set<number>()).add(grade));
      for (const step of faultSteps(run.events)) {
        const byGrade = faults.get(step) ?? new Map<number, number>();
        faults.set(step, byGrade.set(grade, (byGrade.get(grade) ?? 0) + 1));
      }
      const wrong = run.events.filter((e) => e.type === 'NoteJudged' && e.verdict === 'wrong').length;
      if (mode === 'wait' && run.strays !== wrong) add('stray', run.strayAt ?? -1, [grade], `seed ${seed}: ${run.strays} keys not awaited, ${wrong} judged wrong`);
    }
    if (finished > 0) accuracy.set(grade, sum / finished);
  }
  for (const [step, grades] of [...stalls].sort((a, b) => a[0] - b[0])) {
    add('stall', step, [...grades].sort(), mode === 'wait' ? 'the player had nothing left to press and the piece did not end' : 'the time ran out before the piece ended');
  }
  for (const [step, byGrade] of [...faults].sort((a, b) => a[0] - b[0])) {
    if (stalls.has(step)) continue;
    const mostly = ABILITY_GRADES.map((g) => g.grade).filter((g) => (byGrade.get(g) ?? 0) / options.runs >= MOSTLY);
    // every run of the top grade plays its own clean numbers (the dice leaves it as it is): any fault of it is the rules'
    const clean = (byGrade.get(TOP_GRADE) ?? 0) > 0;
    if (clean || mostly.length === ABILITY_GRADES.length) {
      add('fault', step, clean ? [...new Set([...mostly, TOP_GRADE])].sort() : mostly, `wrong or missed in ${[...byGrade].map(([g, n]) => `grade ${g}: ${n}/${options.runs}`).join(', ')}`);
    }
  }
  // the weakest grade outscoring the middle one on a piece is not a player's doing
  const [weak, middle] = [accuracy.get(1), accuracy.get(3)];
  if (options.order !== false && weak !== undefined && middle !== undefined && weak > middle) add('order', -1, [1, 3], `grade 1 accuracy ${weak.toFixed(2)} above grade 3 ${middle.toFixed(2)}`);
  return runs;
}

/**
 * One run into its grade's totals (accuracy, finished, XP); what is wrong with its XP, or null: a pass graded above 0 earns
 * XP and one graded 0 (no note right the first time) earns none, as the rules say.
 */
function countRun(chart: Chart, run: PieceRun, totals: Totals, key: string): string | null {
  const total = totals.get(key) ?? { accuracy: 0, completed: 0, xp: 0, runs: 0 };
  totals.set(key, total);
  total.runs++;
  total.accuracy += accuracyOf(run.events);
  total.completed += run.completed ? 1 : 0;
  const paid = runXp(chart, run.events);
  if (!paid) return null;
  total.xp += Number.isFinite(paid.xp) ? paid.xp : 0;
  return Number.isFinite(paid.xp) && paid.xp >= 0 && (paid.xp > 0) === (paid.grade > 0) ? null : `a finished run graded ${paid.grade.toFixed(2)} earned ${paid.xp} XP`;
}

/** Over all pieces each grade scores above the one below it; a tie is a finding too, unless both play every note right. */
function orderFindings(grades: SweepReport['grades'], modes: readonly SweepMode[]): SweepFinding[] {
  const out: SweepFinding[] = [];
  for (const mode of modes) {
    const rows = grades.filter((g) => g.mode === mode).sort((a, b) => a.grade - b.grade);
    for (let i = 1; i < rows.length; i++) {
      const [below, above] = [rows[i - 1]!, rows[i]!];
      if (above.accuracy < below.accuracy || (above.accuracy === below.accuracy && below.accuracy < 1)) {
        out.push({ piece: '*', mode, kind: 'order', step: -1, bar: null, grades: [below.grade, above.grade], detail: `over all pieces grade ${above.grade} accuracy ${above.accuracy.toFixed(3)} not above grade ${below.grade} ${below.accuracy.toFixed(3)}` });
      }
      // the better player earns more: XP that does not rise with the grade rewards the wrong thing (AX-1)
      if (!(above.xp > below.xp)) {
        out.push({ piece: '*', mode, kind: 'xp', step: -1, bar: null, grades: [below.grade, above.grade], detail: `over all pieces grade ${above.grade} earned ${above.xp.toFixed(1)} XP a run, not above grade ${below.grade} ${below.xp.toFixed(1)}` });
      }
    }
  }
  return out;
}
