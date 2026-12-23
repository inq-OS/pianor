import { canSendHelper, helpersOf, openHelpers, sendHelper, type Helper, type HelperAsk } from '../../core/plans/helper';
import type { Curriculum } from '../../core/curriculum/curriculum';

/** What keeps the player's curriculum (`ProfileService`), as the sending needs it. */
export interface CurriculumKeeper {
  curriculumOf(player: string): Promise<Curriculum | null>;
  saveCurriculum(player: string, curriculum: Curriculum): Promise<boolean>;
}

/** Writes the helper `ask` into the player's curriculum (ft_1_55 rule 6): sent, no place free, or not saved. */
export async function sendHomework(keeper: CurriculumKeeper, player: string, ask: HelperAsk, barCount: number, today: string): Promise<'sent' | 'full' | 'failed'> {
  try {
    const curriculum = await keeper.curriculumOf(player);
    if (curriculum === null) return 'failed';
    if (!canSendHelper(curriculum, player, today)) return 'full';
    return (await keeper.saveCurriculum(player, sendHelper(curriculum, player, ask, barCount, today))) ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

/** The helper `ask` would make, sent today (its due day is told before it is sent); `same` when an open one asks for these bars already, `full` while no place is free. */
export function homeworkPreview(curriculum: Curriculum, player: string, ask: HelperAsk, barCount: number, today: string): Helper | 'same' | 'full' {
  const open = openHelpers(curriculum, player, today);
  if (open.some((h) => h.piece === ask.piece && h.from === ask.from && h.to === ask.to && h.hand === ask.hand)) return 'same';
  if (!canSendHelper(curriculum, player, today)) return 'full';
  return helpersOf(sendHelper(curriculum, player, ask, barCount, today), player).at(-1) ?? 'full';
}
