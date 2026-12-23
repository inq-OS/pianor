import { HELPER_RULES, canSendHelper, helpersOf, openHelpers, sendHelper, type Helper, type HelperAsk } from '../../core/plans/helper';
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

/** The helper `ask` would make, sent today (its due day is told before it is sent), or null while no place is free. */
export function homeworkPreview(curriculum: Curriculum, player: string, ask: HelperAsk, barCount: number, today: string): Helper | null {
  if (openHelpers(curriculum, player, today).length >= HELPER_RULES.maxOpen) return null;
  return helpersOf(sendHelper(curriculum, player, ask, barCount, today), player).at(-1) ?? null;
}
