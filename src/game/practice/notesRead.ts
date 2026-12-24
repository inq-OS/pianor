import type Phaser from 'phaser';
import type { Chart } from '../../core/chart';
import type { JudgeEvent } from '../../core/judge/types';
import { noteAnswerItem, PieceNoteTally } from '../../core/trainer/noteDrill';
import { PieceLadderTally } from '../../core/trainer/ladderTally';
import { contextOf } from '../context';

/**
 * For a run judged outside `PlaySession` (a character's phrases, the teaching run): the judge's events in, the notes the
 * student read kept in the active player's note record when the phrase is played through (ft_1_51 rule 1). A phrase left
 * halfway keeps nothing. With `chart`, the phrase as judged, its note values and steps are kept too and raise those ladders
 * (core_22 rule 16), as a played piece's do. `lit`: the keys
 * awaited were lit, so what was played was not read (ft_1_61 rule 20).
 */
export function notesReadInto(scene: Phaser.Scene, chart?: Chart): (events: readonly JudgeEvent[], lit?: boolean) => void {
  const tally = new PieceNoteTally();
  const ladders = chart ? new PieceLadderTally(chart) : null;
  return (events, lit = false) => {
    for (const event of events) {
      tally.judged(event, lit);
      ladders?.judged(event);
    }
    if (!events.some((e) => e.type === 'PieceCompleted')) return;
    const answers = [...tally.take().map(noteAnswerItem), ...(ladders?.take() ?? [])];
    const context = (scene.registry as Phaser.Data.DataManager | undefined) ? contextOf(scene) : undefined;
    if (answers.length > 0) void context?.profiles.keepAnswers(answers, false);
  };
}
