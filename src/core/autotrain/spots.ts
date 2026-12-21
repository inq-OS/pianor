import type { Chart } from '../chart';
import { unrollRepeats } from '../chart/repeats';
import { sliceChart } from '../chart/section';
import { buildSteps } from '../judge/steps';
import type { PulseRun } from '../learn/pulse';
import type { RunStage, Spot, StepOutcome } from '../learn/spots';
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
  const outcomes: StepOutcome[] = [];
  if (pulse) {
    const section = tempoRunChart(piece, run);
    const play = unrollRepeats(section);
    const offset = piece.bars[run.firstBar]!.startTick;
    const wrong = new Set(pulse.wrongSteps.map((w) => w.step));
    const byStep = new Map(pulse.notes.map((n) => [n.step, n]));
    buildSteps(play.chart).forEach((step, j) => {
      const bar = bars[step.bar];
      if (!bar) return;
      const at = (): Omit<StepOutcome, 'slip'> => {
        const note = section.notes[play.writtenNote[step.noteIndices[0]!]!]!;
        return { bar: (play.writtenBar[step.bar] ?? step.bar) + run.firstBar, tick: note.tick + offset };
      };
      if (wrong.has(j)) return void outcomes.push({ ...at(), slip: 'notes' });
      const note = byStep.get(j);
      if (!note) return;
      if (!run.timed) return void outcomes.push({ ...at(), slip: null });
      // a bar not at tempo has every step off the beat (`playedBars`' count)
      const slowBar = bar.notes > 0 && bar.offNotes === bar.notes;
      // a step not judged for time (the run's first, no gap before it): no Pulse mistake, but played right in a bar at tempo it
      // clears its spot, so a Tempo spot on the piece's first step can clear
      if (note.band === null) {
        if (!slowBar) outcomes.push({ ...at(), slip: null });
        return;
      }
      const off = slowBar || note.band === 'out' || note.band === 'stop';
      if (off) outcomes.push({ ...at(), slip: 'pulse' });
      else if (note.band === 'gold' || note.band === 'silver' || note.band === 'bronze') outcomes.push({ ...at(), slip: null });
    });
  }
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
