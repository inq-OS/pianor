import { answerRound } from '../core/band/answerRound';
import type { ChosenEnding } from '../core/ending';
import type { StepRow } from '../core/learn/rowQuest';
import type { VoiceInstrument } from '../core/sound/sceneVoices';
import type { RoundFor, TransposeTune } from '../core/transpose';
import { QUESTIONS } from './adventure/scenesData';
import { askingKind, askingProgress, askingVoice, type AskingStep, type AskingStepId } from './quests/askingRounds';
import { OwnNotesScene } from './quests/OwnNotesScene';
import { MARK } from './quests/FourBarsScene';
import type { AskData } from './quests/TuneRoundsScene';
import type { SharpIcon } from './ui/sharp/shapes';
import { homeMark } from './ui/sharp/transposeShapes';

/**
 * The traveler's questions (ft_1_83 rule 1), opened only when they ask: two bars sound on the guitar and stop in the air; the
 * student makes up the answer in the same rhythm and brings it home, and then both sound together. The rules are
 * `core/band/answerRound.ts`.
 */
export class AnswerScene extends OwnNotesScene<AskingStepId, AskingStep> {
  protected readonly kind = askingKind('answer', 'answer.listen', 'answer.whole');
  /** The question asked last, so another comes next; the rest of where the student stands is the asking's own count. */
  private last: string | undefined;
  private who: VoiceInstrument | null = null;

  constructor() {
    super('answer');
  }

  override init(data?: Partial<AskData>): void {
    super.init(data);
    this.who = askingVoice(data);
  }

  protected override get voice(): VoiceInstrument | null {
    return this.who;
  }

  protected get progress(): StepRow<AskingStepId> {
    return { ...askingProgress(this.askedBand), ...(this.last === undefined ? {} : { last: this.last }) };
  }

  protected keep({ last }: StepRow<AskingStepId>): Promise<boolean> {
    this.last = last;
    return Promise.resolve(true);
  }

  protected override get listensFirst(): boolean {
    return true;
  }

  /** No tick stands at the end of an answer that does not count. */
  protected override get allCame(): boolean {
    return this.counts();
  }

  /** Every note of the answer has to be right at the first key. */
  protected override get tally(): { of: number; right: number; need: number } {
    const { length: of } = this.round.missing;
    return { of, right: of - this.slipped.size, need: of };
  }

  /** The answer ends at home. */
  protected override told(note: number): SharpIcon | null {
    return note === this.lastPlace ? homeMark(MARK) : null;
  }

  protected makeRound(_tunes: readonly TransposeTune[], { last }: RoundFor, _step: AskingStep, seed: string): ChosenEnding | null {
    return answerRound(QUESTIONS, this.askedBand?.rounds ?? 0, seed, last?.split(':')[0]);
  }
}
