import type { Chart } from '../core/chart';
import type { StepRow } from '../core/learn/rowQuest';
import { nextSlowRound, SLOW_RULES, SLOW_STEPS, slowRun, settlingFrom, type ChosenSlow, type SlowStep, type SlowStepId } from '../core/slow';
import type { SteadyRun } from '../core/steady';
import { t } from '../core/text/strings';
import type { RoundFor, TransposeTune } from '../core/transpose';
import { contextOf } from './context';
import { STAFF_TOP } from './quests/FourBarsScene';
import { PacedTuneScene } from './quests/PacedTuneScene';
import type { TrainerKind } from './quests/TuneRoundsScene';
import { C, css } from './ui/pixel/palette';
import { STAFF_FONT } from './ui/staff/staffFont';

/**
 * A slow pace (ft_1_96): four bars of a tune the student knows begin slowly and run away; the student reads and plays them at the
 * pace of their first bar to the end. Each note's dot on the beat lane tells whether it came in its place, and in the first steps
 * the wave over the lane keeps the pace. The rules are in `core/slow/`, the clock is Pulse's, fixed.
 */
export class SlowScene extends PacedTuneScene<SlowStepId, SlowStep, ChosenSlow> {
  protected readonly kind: TrainerKind<SlowStep> = { pay: 'slow', steps: SLOW_STEPS, row: () => SLOW_RULES.row, asked: 'slow.listen', whole: 'slow.whole' };

  constructor() {
    super('slow');
  }

  protected get progress(): StepRow<SlowStepId> {
    return contextOf(this).profiles.slowProgress;
  }

  protected keep(progress: StepRow<SlowStepId>): Promise<boolean> {
    return contextOf(this).profiles.saveSlow(progress);
  }

  protected makeRound(tunes: readonly TransposeTune[], who: RoundFor, step: SlowStep, seed: string): ChosenSlow | null {
    return nextSlowRound(tunes, who, step, seed);
  }

  protected runNow(): SteadyRun {
    return slowRun(this.round, this.judged, this.step);
  }

  /** The wave keeps the pace asked, in the steps that have one. */
  protected get waves(): boolean {
    return this.step.wave;
  }

  /** The tune ran away: its first pace is seen once more before the student begins, in every step. */
  protected override get leadMs(): number {
    return 60_000 / this.round.tune.tempoMap[0]!.bpm;
  }

  /** The pace of its first bar is what the student is to keep. */
  protected override get ownTempo(): boolean {
    return true;
  }

  protected chartOf(sounds: 'asked' | 'whole'): Chart {
    return sounds === 'asked' ? this.round.running : this.round.tune;
  }

  /** Where the tune settles stands the word a score has for it. */
  protected override drawUnder(layer: Phaser.GameObjects.Container): void {
    this.colourOff();
    if (!this.step.settles) return;
    const { layout } = this.session!, { tune } = this.round, { scale } = this.px, from = settlingFrom(tune);
    const first = layout!.notes.filter((n) => tune.notes[n.index]!.tick >= from).sort((a, b) => a.x - b.x)[0]!;
    layer.add(this.add.text(first.x / scale, STAFF_TOP + this.tickFoot() / scale, t('slow.settle'), { fontFamily: STAFF_FONT, fontStyle: 'bold italic', fontSize: `${Math.round(layout!.staffSpace * 1.6)}px`, color: css(C.ink) })
      .setOrigin(0.5, 1).setScale(1 / scale).setName('settle'));
  }
}
