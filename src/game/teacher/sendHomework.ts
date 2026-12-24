import { canSendHelper, helperAsked, helpersOf, sendHelper, sendHelperAgain, type Helper, type HelperAsk } from '../../core/plans/helper';
import type { Curriculum } from '../../core/curriculum/curriculum';

/** What keeps the player's curriculum (`ProfileService`), as the sending needs it. */
export interface CurriculumKeeper {
  curriculumOf(player: string): Promise<Curriculum | null>;
  saveCurriculum(player: string, curriculum: Curriculum): Promise<boolean>;
}

/** What sending did; `same` when an open helper asks for one of these bars with the same hand already, `full` while no place is free. */
export type Sending = 'sent' | 'same' | 'full' | 'failed';

/** Writes the helper `ask` into the player's curriculum (ft_1_55 rule 6), unless it may not be sent or is not saved. */
export async function sendHomework(keeper: CurriculumKeeper, player: string, ask: HelperAsk, barCount: number, today: string): Promise<Sending> {
  return written(keeper, player, today, () => ask, (curriculum) => sendHelper(curriculum, player, ask, barCount, today));
}

/** Sends the helper `id`, gone home, once more: a new due day, the plays made kept (ft_1_55.AC4); refused as a new one is, as from the phone. */
export async function sendAgain(keeper: CurriculumKeeper, player: string, id: string, today: string): Promise<Sending> {
  return written(keeper, player, today, (curriculum) => helpersOf(curriculum, player).find((h) => h.id === id), (curriculum) => sendHelperAgain(curriculum, player, id, today));
}

/** Writes the curriculum `sent` makes, read anew, unless the ask `askOf` finds in it may not be sent now. */
async function written(keeper: CurriculumKeeper, player: string, today: string, askOf: (curriculum: Curriculum) => HelperAsk | undefined, sent: (curriculum: Curriculum) => Curriculum): Promise<Sending> {
  try {
    const curriculum = await keeper.curriculumOf(player);
    if (curriculum === null) return 'failed';
    const ask = askOf(curriculum);
    const refused = ask && refusal(curriculum, player, ask, today);
    if (refused) return refused;
    const next = sent(curriculum);
    // nothing changed: the helper to send once more is not there any more
    return next !== curriculum && (await keeper.saveCurriculum(player, next)) ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

/** Why `ask` may not be sent to the player now, or null. */
function refusal(curriculum: Curriculum, player: string, ask: HelperAsk, today: string): 'same' | 'full' | null {
  if (helperAsked(curriculum, player, ask, today)) return 'same';
  return canSendHelper(curriculum, player, today) ? null : 'full';
}

/** The helper `ask` would make, sent today (its due day is told before it is sent), or why it may not be sent. */
export function homeworkPreview(curriculum: Curriculum, player: string, ask: HelperAsk, barCount: number, today: string): Helper | 'same' | 'full' {
  return refusal(curriculum, player, ask, today) ?? helpersOf(sendHelper(curriculum, player, ask, barCount, today), player).at(-1) ?? 'full';
}
