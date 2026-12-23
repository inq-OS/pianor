/**
 * Learn's stages after the notes, played by a simulated learner (ft_1_71 rule 9): Pulse (ft_1_64) by the game's gate and by
 * harder and gentler ones, Tempo (ft_1_35) by its director as built. What comes before a stage is passed by the gentlest gate, so
 * every crowd meets the stage alike and its days are the stage's own. Pure and seeded.
 *
 * What the model leaves out: a click makes nobody steadier (Pulse's help click changes no run), and a learner never quite stops
 * hesitating (`thinkShareKnown`), as it never stops slipping.
 */
import type { Chart } from '../chart';
import { WaitMode } from '../judge/wait';
import type { LearnStep } from '../learn/plan';
import type { LearnProgress } from '../learn/progress';
import { afterPulseRun, currentPulseRun, pulseByLine, pulseHelpDue, pulsePlan, pulseRun, pulseSitDown, pulseStartBpm, pulseWon, START_PULSE, type PulseAt, type PulseProgress, type PulseRun } from '../learn/pulse';
import { LearnRunJudge } from '../learn/run';
import { baselineBpm } from '../learn/tempo';
import { autotrainJourney, type Journey, type JourneyStudent } from './autotrain';
import { abilityGrade } from './grades';
import type { LearnerTheory } from './learner';
import { mean, PieceStudent } from './pieceStudent';
import { byLine, crowdDays, crowdOf, GAME_GATE, gateTrial, PIECE_TRIAL_RULES, playDays, playNotes, type GateTrial, type LearnGate, type PieceTrialOptions, type PieceTrialRow, type StageJourney } from './pieceTrial';
import { playPiece } from './run';

/** A Pulse run as the gate reads it: the game's own reading (`pulseByLine`), or that of a join for each run the gate reads by the line. */
export function pulseByGate(gate: LearnGate, at: Pick<PulseAt, 'kind' | 'step'>, run: PulseRun): PulseRun {
  if (gate === GAME_GATE) return pulseByLine(at, run);
  return byLine(gate, at) ? pulseByLine({ kind: 'step', step: { ...at.step, kind: 'join' } }, run) : run;
}

/** The Pulse stage of `piece` from day `fromDay` (`PulseSession`'s moves), after Notes left `learn`. */
export function playPulse(piece: Chart, student: PieceStudent, learn: Pick<LearnProgress, 'bpm'>, gate: LearnGate, fromDay: number, days: number): StageJourney & { readonly progress: PulseProgress } {
  const plan: readonly LearnStep[] = pulsePlan(piece);
  let progress: PulseProgress = START_PULSE;
  const journey = playDays(plan.length, fromDay, days, student.options, {
    sitDown: (today) => (progress = pulseSitDown(plan, progress, today)),
    won: () => pulseWon(plan, progress),
    run: (at, today) => {
      const now = currentPulseRun(plan, progress);
      const step = now.kind === 'step' ? progress.step : null;
      const section = student.sectionOf(now.step);
      const { events, reached } = student.play(section, { first: now.firstBar, last: now.lastBar }, at, new LearnRunJudge(undefined, { playOn: true }));
      const run = pulseRun(section.chart, events, pulseStartBpm(progress, learn.bpm ?? []));
      progress = afterPulseRun(plan, progress, run, today, { helped: pulseHelpDue(progress, true), read: (step, played) => pulseByGate(gate, step, played) });
      return { reached, step, passed: step !== null && progress.step > step };
    },
  });
  return { ...journey, progress };
}

/** The Tempo stage from day `fromDay`: the director's runs (`autotrainJourney`), the learner taking each as fast as it is asked. */
export function playTempo(piece: Chart, student: PieceStudent, bpm: number | null, fromDay: number, days: number): Journey {
  const who: JourneyStudent = {
    bpm,
    play: ({ chart, written, percent, timed, at }) => {
      const section = student.sectionPlayed(chart, written);
      const day = fromDay + at;
      const playerAt = student.playerAt(section, day);
      return timed
        ? playPiece(chart, abilityGrade(4), { seed: student.seed(), mode: 'tempo', tempoPercent: percent, judge: (c) => new WaitMode(c), playerAt })
        : playPiece(chart, abilityGrade(4), { seed: student.seed(), mode: 'wait', tempoPercent: Math.min(percent, student.ownPercent(section, day)), playerAt });
    },
    played: ({ chart, written, at }, steps) => student.practise(student.sectionPlayed(chart, written), steps, fromDay + at),
  };
  return autotrainJourney(piece, who, { seed: 1, sessions: days, stepsADay: PIECE_TRIAL_RULES.stepsADay });
}

/** A learner who has the notes of `piece`, by the gentlest gate, or did not get them in `days` days and goes on all the same: no stage is locked. */
function afterNotes(piece: Chart, theory: LearnerTheory, seed: number, options: PieceTrialOptions) {
  const student = new PieceStudent(piece, { ...options, theory, seed, firstSight: options.firstSight ?? PIECE_TRIAL_RULES.firstSight });
  const { progress, lastDay, wonOn } = playNotes(piece, student, 'every', options.days);
  return { student, learn: progress, fromDay: lastDay + 1, ready: wonOn !== null };
}

/** A crowd through the Pulse stage of `piece` by one gate; what is kept is the share of the piece right and with no stop to think. */
export function trialPulse(piece: Chart, gate: LearnGate, options: PieceTrialOptions): GateTrial {
  return gateTrial(pulsePlan(piece), options.days, crowdOf(options, (theory, seed) => {
    const { student, learn, fromDay, ready } = afterNotes(piece, theory, seed, options);
    const { wonOn, runs, runsAt, lastDay } = playPulse(piece, student, learn, gate, fromDay, options.days);
    return { ready, wonOn, runs, runsAt, nextDay: student.inTimeOn(lastDay + 1), weekLater: student.inTimeOn(lastDay + 7) };
  }));
}

/** A crowd through the Tempo stage: its days, the tempo it began and ended at (percent of the written, the mean), and the share of the judged bars that failed, by reason. */
export interface TempoTrialRow extends Pick<PieceTrialRow, 'days' | 'slowDays' | 'gaveUp' | 'unready'> {
  readonly start: number;
  readonly end: number;
  readonly missed: Readonly<Record<TempoMiss, number>>;
}
export const TEMPO_MISSES = ['wrong', 'uneven', 'stop', 'rush', 'slow'] as const;
export type TempoMiss = (typeof TEMPO_MISSES)[number];

/** A crowd through the Tempo stage of `piece` as built, after Pulse by the gentlest gate. */
export function trialTempo(piece: Chart, theory: LearnerTheory, options: PieceTrialOptions): TempoTrialRow {
  const all = Array.from({ length: options.learners }, (_, i) => {
    const { student, learn, fromDay } = afterNotes(piece, theory, options.seed + i, options);
    const pulse = playPulse(piece, student, learn, 'every', fromDay, options.days);
    // as the game: Pulse's pace, else the one the notes were learned at
    const tempo = playTempo(piece, student, pulse.progress.bpm ?? baselineBpm(learn.bpm ?? []), pulse.lastDay + 1, options.days);
    return { ...tempo, ready: pulse.wonOn !== null };
  });
  const judged = all.reduce((sum, j) => sum + Object.values(j.verdicts).reduce((a, b) => a + b, 0) - j.verdicts.none, 0);
  return {
    ...crowdDays(all.map((j) => j.wonIn), options.days), unready: mean(all.map((j) => (j.ready ? 0 : 1))),
    start: mean(all.map((j) => j.start)), end: mean(all.map((j) => j.end)),
    missed: Object.fromEntries(TEMPO_MISSES.map((v) => [v, all.reduce((sum, j) => sum + j.verdicts[v], 0) / Math.max(1, judged)])) as Record<TempoMiss, number>,
  };
}
