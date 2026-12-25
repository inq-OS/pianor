import type { Chart } from '../chart';
import { sliceChart } from '../chart/section';
import { buildSteps } from '../judge/steps';
import type { PulseRun } from '../learn/pulse';
import { measuredOutcomes, type BarRead, type RunStage, type Spot, type StepOutcome } from '../learn/spots';
import type { TempoRun, TempoStop } from './director';
import type { TempoProgress } from './progress';
import { lapSection, type PlayedBar } from './verdict';

/**
 * The Tempo layer's part of the shared mistake record (ft_1_35 rules 10 and 17, ft_1_67 rule 9): a finished run of the layer
 * and the director's move after it, as the step outcomes `afterStageRun` takes. Pure.
 */

/** The chart a run of the layer plays, as written: the whole piece, a section, or a lap's section with its landing note. */
export function tempoRunChart(piece: Chart, run: Pick<TempoRun, 'firstBar' | 'lastBar' | 'landing'>): Chart {
  if (run.landing) return lapSection(piece, run.firstBar, run.lastBar);
  return sliceChart(piece, run.firstBar, run.lastBar);
}

/** How `measuredOutcomes` reads each played bar of a run at the click's tempo: a bar not at tempo has every step off the beat (`playedBars`' count), a bar the director did not read none. */
export function barReader(bars: readonly PlayedBar[]): (playedBar: number) => BarRead | null {
  return (i) => {
    const bar = bars[i];
    return bar ? { slow: bar.notes > 0 && bar.offNotes === bar.notes, ...(bar.back ? { back: bar.back } : {}) } : null;
  };
}

/**
 * The outcomes of a finished run of the layer at the piece's written spots (repeats mapped to the bar as written), and the stage
 * the run clears as (`afterStageRun`'s): `pulse` the run measured on the chart played (`tempoRunChart`, repeats unrolled),
 * `bars` the played bars the director read (a stopped pass's up to its stop), `before` and `after` the progress around the
 * director's move. Per judged step: a wrong key is a Notes slip; a step off the beat (out of Pulse's bands, a stop, or any step
 * of a bar not at tempo, as the error rate counts it) a Pulse slip; a right step on the beat clears its spot. A fix's Wait lap
 * is not judged for time: only its keys count, and it clears as a Notes run. At a plateau each bar missed since the last
 * counted pass is a Tempo slip at its first step (rule 10), none on a won piece.
 */
export function tempoRunOutcomes(
  piece: Chart, run: TempoRun, pulse: PulseRun | null, bars: readonly PlayedBar[], before: TempoProgress, after: TempoProgress,
): { stage: RunStage; outcomes: StepOutcome[] } {
  const stage: RunStage = run.timed ? 'tempo' : 'notes';
  const outcomes: StepOutcome[] = pulse ? measuredOutcomes(piece, tempoRunChart(piece, run), run.firstBar, pulse, { timed: run.timed, barOf: barReader(bars) }) : [];
  if (after.state === 'plateau' && before.state !== 'plateau' && after.wonAt === undefined) {
    const missed = new Set([...(after.missed ?? []), ...bars.filter((b) => b.verdict !== null && b.verdict !== 'clean').map((b) => b.bar)]);
    const written = buildSteps(piece);
    for (const bar of [...missed].sort((a, b) => a - b)) {
      const first = written.find((s) => s.bar === bar);
      if (first) outcomes.push({ bar, tick: first.tick, slip: 'tempo' });
    }
  }
  return { stage, outcomes };
}

/**
 * The bars of a pass the director stopped that feed the mistake record: those up to its stop, but on a rush stop not the rushed
 * bar, whose playing the director keeps nowhere (rules 4 and 17).
 */
export function stoppedBarsRead(bars: readonly PlayedBar[], stop: TempoStop): PlayedBar[] {
  return bars.slice(0, stop.kind === 'rush' ? stop.at : stop.at + 1);
}

/** The piece's sore bars (rule 10): the written bars with a mistake counted under Tempo in the shared record, in order. */
export function soreBars(spots: readonly Spot[] | undefined): number[] {
  return [...new Set((spots ?? []).filter((s) => s.stage === 'tempo').map((s) => s.bar))].sort((a, b) => a - b);
}
