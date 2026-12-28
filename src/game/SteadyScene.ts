import type { Chart } from '../core/chart';
import { haulRound, type HaulRound } from '../core/band/haul';
import { partPieceId } from '../core/band/tune';
import type { StepRow } from '../core/learn/rowQuest';
import { nextSteadyRound, STEADY_RULES, STEADY_STEPS, steadyRun, type ChosenSteady, type SteadyRun, type SteadyStep, type SteadyStepId } from '../core/steady';
import type { RoundFor, TransposeTune } from '../core/transpose';
import { contextOf } from './context';
import { PacedTuneScene } from './quests/PacedTuneScene';
import type { TrainerKind } from './quests/TuneRoundsScene';

/**
 * A steady beat (ft_1_77): four bars of a tune the student knows sound with a pace that sways; the student reads and plays them
 * evenly at a pace of their own, each note's dot on the beat lane tells how it met the beat, and at the end the tune sounds
 * even at that pace. A musician of the student's band (ft_1_83) asks for them on the bass of its own tune, which then sounds over
 * the student's beat. The rules are in `core/steady/`, the clock is Pulse's.
 */
export class SteadyScene extends PacedTuneScene<SteadyStepId, SteadyStep, ChosenSteady & Partial<HaulRound>> {
  protected readonly kind: TrainerKind<SteadyStep> = { pay: 'steady', steps: STEADY_STEPS, row: () => STEADY_RULES.row, asked: 'steady.listen', whole: 'steady.whole' };

  constructor() {
    super('steady');
  }

  protected get progress(): StepRow<SteadyStepId> {
    return contextOf(this).profiles.steadyProgress;
  }

  protected keep(progress: StepRow<SteadyStepId>): Promise<boolean> {
    return contextOf(this).profiles.saveSteady(progress);
  }

  protected makeRound(tunes: readonly TransposeTune[], who: RoundFor, step: SteadyStep, seed: string): (ChosenSteady & Partial<HaulRound>) | null {
    const asked = this.askedBand;
    if (asked) {
      const { pieces } = contextOf(this), bass = pieces.find(partPieceId(asked.tune, 'bass'))?.chart, tune = pieces.find(partPieceId(asked.tune, 'tune'))?.chart;
      const round = bass && tune ? haulRound({ bass, tune }, asked.rounds, step, seed) : null;
      return round && { ...round, piece: bass!.id };
    }
    return nextSteadyRound(tunes, who, step, seed);
  }

  protected runNow(): SteadyRun {
    return steadyRun(this.round.tune, this.judged, this.step);
  }

  /** At the student's own pace. */
  protected get waves(): boolean {
    return true;
  }

  protected override drawUnder(): void {
    this.colourOff();
  }

  /** The student's own pace carries the tune at the end. */
  protected override get ownTempo(): boolean {
    return this.phase === 'over' && this.run.bpm !== null;
  }

  protected override get percent(): number {
    const { bpm } = this.run;
    return this.ownTempo && bpm !== null ? (100 * bpm) / this.round.tune.tempoMap[0]!.bpm : super.percent;
  }

  protected chartOf(sounds: 'asked' | 'whole'): Chart {
    return sounds === 'asked' ? this.round.swaying : (this.round.together ?? this.round.tune);
  }

  protected override placeOf(sounds: 'asked' | 'whole', index: number): number {
    return sounds === 'whole' ? (this.round.beatOf?.[index] ?? index) : index;
  }
}
