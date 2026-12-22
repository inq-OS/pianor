/**
 * Learn's stages after the notes, played by a simulated learner (ft_1_71 rule 9): Pulse (ft_1_64) by the gate as built and by
 * the accuracy lines, Tempo (ft_1_35) by its director as built. What comes before a stage is passed by the gentlest gate, so
 * every crowd meets the stage alike and its days are the stage's own. Pure and seeded.
 *
 * What the model leaves out: a click makes nobody steadier (Pulse's help click changes no run), and a learner never quite stops
 * hesitating (`thinkShareKnown`), as it never stops slipping.
 */
import type { Chart } from '../chart';
import { passAccuracy } from '../autotrain/medal';
import { WaitMode } from '../judge/wait';
import type { LearnStep } from '../learn/plan';
import type { LearnProgress } from '../learn/progress';
import { afterPulseRun, currentPulseRun, pulseHelpDue, pulsePlan, PULSE_RULES, pulseRun, pulseSitDown, pulseStartBpm, pulseWon, START_PULSE, type PulseAt, type PulseProgress, type PulseRun } from '../learn/pulse';
import { LearnRunJudge } from '../learn/run';
import { autotrainJourney, type Journey, type JourneyStudent } from './autotrain';
import { abilityGrade } from './grades';
import type { PieceStudent } from './pieceStudent';
import { byLine, PIECE_TRIAL_RULES, playDays, type LearnGate, type StageJourney } from './pieceTrial';
import { playPiece } from './run';

/**
 * A Pulse run as the gate reads it: the run itself as built; by the line a run also counts with its wrong keys and its keys off
 * the beat each within the silver line (`passAccuracy`, as the Tempo layer counts a pass), the pace as steady over the run as before.
 */
export function pulseByGate(gate: LearnGate, at: Pick<PulseAt, 'kind' | 'step'>, run: PulseRun): PulseRun {
  if (run.counts || !run.complete || !byLine(gate, at) || Math.abs(run.drift) >= PULSE_RULES.driftMax) return run;
  const off = run.notes.filter((n) => n.band === 'out' || n.band === 'stop').length;
  const medal = passAccuracy(run.notes.length, run.wrongSteps.length, off);
  return medal === null || medal === 'bronze' ? run : { ...run, counts: true, medal };
}

/** The Pulse stage of `piece` from day `fromDay` (`PulseSession`'s moves), after Notes left `learn`. */
export function playPulse(piece: Chart, student: PieceStudent, learn: Pick<LearnProgress, 'bpm'>, gate: LearnGate, fromDay: number, days: number): StageJourney & { readonly progress: PulseProgress } {
  const plan: readonly LearnStep[] = pulsePlan(piece);
  let progress: PulseProgress = START_PULSE;
  const journey = playDays(plan.length, fromDay, days, {
    sitDown: (today) => (progress = pulseSitDown(plan, progress, today)),
    won: () => pulseWon(plan, progress),
    run: (at, today) => {
      const now = currentPulseRun(plan, progress);
      const step = now.kind === 'step' ? progress.step : null;
      const section = student.sectionOf(now.step);
      const played = student.play(section, { first: now.firstBar, last: now.lastBar }, at, new LearnRunJudge(undefined, { playOn: true }));
      const run = pulseRun(section.chart, played.events, pulseStartBpm(progress, learn.bpm ?? []));
      progress = afterPulseRun(plan, progress, pulseByGate(gate, now, run), today, { helped: pulseHelpDue(progress, true) });
      return { reached: played.reached, step };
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
