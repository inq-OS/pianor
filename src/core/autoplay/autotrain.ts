import { sliceChart, type Chart } from '../chart';
import { afterTempoRun, nextTempoRun, startTempo, tempoSitDown, tempoStop, type TempoContext, type TempoRun } from '../autotrain/director';
import type { TempoProgress } from '../autotrain/progress';
import { autotrainRulesFor, type AutotrainRules } from '../autotrain/rules';
import { lapSection, playedBars, sectionWrittenBars, type TempoVerdict } from '../autotrain/verdict';
import { unrollRepeats } from '../chart/repeats';
import { WaitMode } from '../judge/wait';
import { pulseRun, START_PULSE } from '../learn/pulse';
import { START_PROGRESS } from '../learn/progress';
import type { AbilityGrade } from './grades';
import { playPiece, type PieceRun } from './run';

/**
 * A simulated student through Learn's Tempo layer (ft_1_35 rule 20): the auto-player plays every run the director asks for, a
 * session a day, until the layer is won or `sessions` days have passed. Pure and seeded. The student keeps to the click when it
 * sounds (and, the model having no memory of a tempo, also in the final pass) and plays at their own pace in a Wait lap. Each
 * pass is played whole and cut where the director stops it, as the screen would stop it.
 */
export interface JourneyOptions {
  seed: number;
  /** Days of sessions at most. */
  sessions: number;
  /** Runs in one session at most: a session past it is a finding (`endless`), never a hang. */
  maxRuns?: number;
  rules?: AutotrainRules;
  /** Runs stop for the day once this many steps are played; none: a session goes on until the director ends it. */
  stepsADay?: number;
}

/** Whoever plays the runs: a student of one grade who never changes (`steadyStudent`), or one who learns from each run (ft_1_71). */
export interface JourneyStudent {
  /** Their own steady pace before the layer opens (quarter notes a minute), as their last Pulse run would show it; null: none. */
  readonly bpm: number | null;
  /** Plays a run on day `at` (from 0, with the part of the sitting gone), `written` the written bar behind each bar of the chart. */
  play(run: { chart: Chart; written: readonly number[]; percent: number; timed: boolean; at: number }): PieceRun;
  /** The run was played this far, in steps: the director may have stopped it. */
  played(run: { chart: Chart; written: readonly number[]; at: number }, steps: number): void;
}

/** The part of a day a sitting's runs spread over. */
const SITTING = 0.05;

/** A student of `grade`, the same on the last day as on the first. */
export function steadyStudent(piece: Chart, grade: AbilityGrade, firstSeed: number): JourneyStudent {
  let seed = firstSeed;
  const own = playPiece(piece, grade, { seed: seed++, mode: 'wait' });
  return {
    bpm: pulseRun(piece, own.events, null).bpm,
    play: ({ chart, percent, timed }) => playPiece(chart, grade, timed ? { seed: seed++, mode: 'tempo', tempoPercent: percent, judge: (c) => new WaitMode(c) } : { seed: seed++, mode: 'wait', tempoPercent: percent }),
    played: () => undefined,
  };
}

export interface Journey {
  won: boolean;
  /** Sessions played, and on which the layer was won (1-based); null not won. */
  sessions: number;
  wonIn: number | null;
  /** Passes played to their end, every run, and the minutes played (count-ins included). */
  passes: number;
  runs: number;
  minutes: number;
  /** The tempo the layer started at, and where it ended, percent. */
  start: number;
  end: number;
  /** A session that hit `maxRuns`, and each time the tempo rose but not after `holdPasses` counted passes in a row (both must be none). */
  endless: number;
  risesUncounted: number;
  /** How the bars of the passes were judged, played up to where the director stopped them: what holds the climb back. */
  verdicts: Record<TempoVerdict | 'none', number>;
  progress: TempoProgress;
}

const day = (n: number) => `2000-${String(1 + Math.floor(n / 28)).padStart(2, '0')}-${String(1 + (n % 28)).padStart(2, '0')}`;

/** The chart the screen plays for `run`, and each of its played bars' written bar. */
function runChart(piece: Chart, run: TempoRun): { chart: Chart; written: number[] } {
  if (run.landing) {
    const chart = lapSection(piece, run.firstBar, run.lastBar);
    return { chart, written: unrollRepeats(chart).writtenBar.map((b) => b + run.firstBar) };
  }
  const whole = run.firstBar === 0 && run.lastBar === piece.bars.length - 1;
  return { chart: whole ? piece : sliceChart(piece, run.firstBar, run.lastBar), written: sectionWrittenBars(piece, run.firstBar, run.lastBar) };
}

export function autotrainJourney(piece: Chart, who: AbilityGrade | JourneyStudent, options: JourneyOptions): Journey {
  const rules = options.rules ?? autotrainRulesFor(undefined);
  const ctx: TempoContext = { piece, rules };
  const maxRuns = options.maxRuns ?? 2000;
  const student = 'play' in who ? who : steadyStudent(piece, who, options.seed);
  const { bpm } = student;
  const stepsADay = options.stepsADay ?? Infinity;
  let p = startTempo(piece, { ...START_PROGRESS, ...(bpm === null ? {} : { pulse: { ...START_PULSE, bpm } }) }, null);
  const start = p.pass;
  let passes = 0;
  let runs = 0;
  let ms = 0;
  let endless = 0;
  let risesUncounted = 0;
  let wonIn: number | null = null;
  const verdicts: Journey['verdicts'] = { clean: 0, wrong: 0, stop: 0, rush: 0, uneven: 0, slow: 0, none: 0 };
  let s = 0;
  for (; s < options.sessions && wonIn === null; s++) {
    const today = day(s);
    p = tempoSitDown(ctx, p, today);
    let inSession = 0;
    let steps = 0;
    for (let run = nextTempoRun(ctx, p); run !== null && steps < stepsADay; run = nextTempoRun(ctx, p)) {
      if (inSession++ >= maxRuns) {
        endless++;
        break;
      }
      const { chart, written } = runChart(piece, run);
      const at = s + (Number.isFinite(stepsADay) ? (SITTING * steps) / stepsADay : 0);
      const played = student.play({ chart, written, percent: run.percent, timed: run.timed, at });
      const clockBpm = (chart.tempoMap[0]!.bpm * run.percent) / 100;
      const pulse = pulseRun(chart, played.events, clockBpm, run.clock === 'fixed' ? { fixedBpm: clockBpm } : {});
      const bars = playedBars(chart, pulse, run.percent, written, rules, null);
      const stop = tempoStop(ctx, p, run, bars);
      const notes = stop ? pulse.notes.filter((n) => n.bar <= stop.at) : pulse.notes;
      student.played({ chart, written, at }, notes.length);
      steps += notes.length;
      const countIn = run.countIn ? (240_000 * chart.meterMap[0]!.num) / chart.meterMap[0]!.den / clockBpm : 0;
      ms += countIn + (notes.length > 1 ? notes.at(-1)!.timeMs - notes[0]!.timeMs : 0);
      if (run.kind === 'pass') for (const b of bars.slice(0, stop ? stop.at + 1 : bars.length)) verdicts[b.verdict ?? 'none']++;
      const before = p;
      p = afterTempoRun(ctx, p, run, { bars, complete: played.completed }, today);
      runs++;
      // a pass played to its end, whole or resumed after a fix, walk or rush
      if (run.kind === 'pass' && !stop && played.completed) passes++;
      const counted = run.kind === 'pass' && p.tests?.at(-1)?.counts === true;
      if (p.pass > before.pass && !(counted && (before.counted ?? 0) + 1 >= rules.holdPasses)) risesUncounted++;
      if (p.wonAt !== undefined) {
        wonIn = s + 1;
        break;
      }
    }
  }
  return { won: wonIn !== null, sessions: s, wonIn, passes, runs, minutes: ms / 60_000, start, end: p.pass, endless, risesUncounted, verdicts, progress: p };
}
