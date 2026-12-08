import type Phaser from 'phaser';
import type { JudgeEvent } from '../../core/judge/types';
import { noteAnswerItem, PieceNoteTally } from '../../core/trainer/noteDrill';
import { contextOf } from '../context';

/**
 * For a run judged outside `PlaySession` (a character's phrases, the teaching run): the judge's events in, the notes the
 * student read kept in the active player's note record when the phrase is played through (ft_1_51 rule 1). A phrase left
 * halfway keeps nothing.
 */
export function notesReadInto(scene: Phaser.Scene): (events: readonly JudgeEvent[]) => void {
  const tally = new PieceNoteTally();
  return (events) => {
    for (const event of events) tally.judged(event);
    if (!events.some((e) => e.type === 'PieceCompleted')) return;
    const answers = tally.take();
    const context = (scene.registry as Phaser.Data.DataManager | undefined) ? contextOf(scene) : undefined;
    if (answers.length > 0) void context?.profiles.keepAnswers(answers.map(noteAnswerItem), false);
  };
}
