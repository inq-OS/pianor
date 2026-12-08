import type { LearnHands } from '../../core/learn/plan';
import type { StringKey } from '../../core/text/strings';

/** The words of each way the hands come in while a piece is learned (ft_1_32 rule 13), for the tooltips and the settings. */
export const LEARN_HANDS_LABEL: Readonly<Record<LearnHands, StringKey>> = {
  together: 'settings.learnHandsTogether',
  bar: 'settings.learnHandsApart',
  line: 'settings.learnHandsLine',
  piece: 'settings.learnHandsPiece',
  RH: 'settings.learnHandsRight',
  LH: 'settings.learnHandsLeft',
};
