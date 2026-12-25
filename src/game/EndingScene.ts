import { ENDING_RULES, ENDING_STEPS, nextEndingRound, type ChosenEnding, type EndingStep, type EndingStepId } from '../core/ending';
import type { StepRow } from '../core/learn/rowQuest';
import type { RoundFor, TransposeTune } from '../core/transpose';
import { contextOf } from './context';
import { OwnNotesScene } from './quests/OwnNotesScene';
import type { TrainerKind } from './quests/TuneRoundsScene';

/** Endings (ft_1_75): four bars of a tune the student knows sound and stop before their end; the student plays the missing notes and brings the tune home. */
export class EndingScene extends OwnNotesScene<EndingStepId, EndingStep> {
  protected readonly kind: TrainerKind<EndingStep> = { pay: 'ending', steps: ENDING_STEPS, row: () => ENDING_RULES.row, asked: 'ending.listen', whole: 'ending.whole' };

  constructor() {
    super('ending');
  }

  protected get progress(): StepRow<EndingStepId> {
    return contextOf(this).profiles.endingProgress;
  }

  protected keep(progress: StepRow<EndingStepId>): Promise<boolean> {
    return contextOf(this).profiles.saveEnding(progress);
  }

  protected makeRound(tunes: readonly TransposeTune[], who: RoundFor, step: EndingStep, seed: string): ChosenEnding | null {
    return nextEndingRound(tunes, who, step, seed);
  }
}
