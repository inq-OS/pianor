import { z } from 'zod';
import { MARK } from '../text/marks';
import { clampTempoPercent, TEMPO_PERCENT } from './practiceSpeed';

/**
 * The laps of a section in a row (core_03 rule 11): the clean ones counted towards a goal, and after some missed ones a slower
 * tempo offered, never set. A lap is clean by the ramp's rule (`cleanLap`). It earns no XP and takes nothing away. Pure.
 */

/** AX-3 provisional: tunables of the System config page (ft_1_63); a teacher sets them for one player (`lapRulesFor`). */
export const LAP_RULES = {
  /** Clean laps in a row that turn the count gold. */
  inRow: 3,
  /** Missed laps in a row after which the slower tempo is offered. */
  slowerAfter: 3,
};
export type LapNumber = keyof typeof LAP_RULES;

/** The range of each number, for a teacher and on the System config page. */
export const LAP_BOUNDS: Readonly<Record<LapNumber, { readonly min: number; readonly max: number }>> = { inRow: { min: 2, max: 10 }, slowerAfter: { min: 1, max: 10 } };

const lapNumber = (key: LapNumber) => z.int().min(LAP_BOUNDS[key].min).max(LAP_BOUNDS[key].max).optional();
/** What a teacher set for one player (`LearnSettings.laps`): an aid switched off, a number over the System config value; absent reads as on, and as configured. */
export const lapSettingsSchema = z.object({ count: z.boolean().optional(), slower: z.boolean().optional(), inRow: lapNumber('inRow'), slowerAfter: lapNumber('slowerAfter') });
export type LapSettings = z.infer<typeof lapSettingsSchema>;

/** The rules for one player now: whether the laps in a row are counted, whether a slower tempo is offered, and after how many. */
export interface LapRules extends Readonly<Record<LapNumber, number>> {
  readonly count: boolean;
  readonly slower: boolean;
}

/** The teacher's choices over the live System config values (read at each call, never copied). */
export function lapRulesFor(settings: { readonly laps?: LapSettings | undefined }): LapRules {
  const own = settings.laps;
  return { count: own?.count !== false, slower: own?.slower !== false, inRow: own?.inRow ?? LAP_RULES.inRow, slowerAfter: own?.slowerAfter ?? LAP_RULES.slowerAfter };
}

/** Laps in a row up to now: clean ones or missed ones, so one of the two is always 0. */
export interface LapStreak {
  readonly clean: number;
  readonly missed: number;
}

/** No lap played yet at these bars, hand, mode and tempo. */
export const NO_LAPS: LapStreak = { clean: 0, missed: 0 };

export function streakAfterLap(streak: LapStreak, clean: boolean): LapStreak {
  return clean ? { clean: streak.clean + 1, missed: 0 } : { clean: 0, missed: streak.missed + 1 };
}

/** A lap started over before its end: a missed one when something in it was wrong, so starting over never saves a count. */
export function lapsAfterBreak(streak: LapStreak, wrong: boolean): LapStreak {
  return wrong ? streakAfterLap(streak, false) : streak;
}

/** The count in symbols (d312): "✓2/3" on the way to the goal, "✓3", "✓4" and on once it is `reached` (drawn in gold). */
export function streakMark(streak: LapStreak, inRow: number): { text: string; reached: boolean } {
  const reached = streak.clean >= inRow;
  return { text: reached ? `${MARK.right}${streak.clean}` : `${MARK.right}${streak.clean}/${inRow}`, reached };
}

/** The tempo percent one press of the slower button gives. */
export function slowerPercent(percent: number): number {
  return clampTempoPercent(percent - TEMPO_PERCENT.step);
}

/** The tempo percent offered after missed laps in a row, one step slower; null while there is nothing to offer. */
export function slowerOffered(streak: LapStreak, percent: number, slowerAfter: number): number | null {
  if (streak.missed < slowerAfter) return null;
  const slower = slowerPercent(percent);
  return slower < percent ? slower : null;
}
