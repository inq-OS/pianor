/**
 * Whether the levels a student is held at stay true when played cold (program-difficulty 4.2, core_22 rule 20): for each level
 * of a ladder, the first answers of a day on the items it adds, on the last days. Practice of the same day helps none of
 * them, so they say what the student keeps: a level rule is right when the levels it passed are right cold too. Pure.
 */
import { median } from '../median.ts';
import type { PracticeRecord } from '../trainer/noteBook.ts';
import { recordItemsOf, type Ladder } from './ladder.ts';
import { LEVEL_RISE, seldomAsked } from './studentLevel.ts';

/** AX-3 provisional: how many cold answers say anything, and how many days back are read. */
export const COLD_RULES = {
  /** Fewer cold answers on a level's items than this say nothing. */
  minAsked: 7,
  /** The days read: long enough for seven, short enough to be the student of today. */
  days: 30,
} as const;

/** Whether what a rule passed stays right cold: `few` answers say nothing, else as many right as a level's rise asks. */
export type ColdVerdict = 'holds' | 'slips' | 'few';

export const coldVerdict = (asked: number, right: number): ColdVerdict =>
  asked < COLD_RULES.minAsked ? 'few' : right >= LEVEL_RISE.newFirstTry * asked ? 'holds' : 'slips';

export interface ColdRow {
  readonly level: number;
  /** The student is held at this level or above it, and the level has the answers to be judged by: one passed over for want of them (core_22 rule 14) counts once it has them, and its slips then do say it was passed too early. */
  readonly held: boolean;
  /** Cold answers on the items the level adds, and those right at the first try. */
  readonly asked: number;
  readonly right: number;
  /** The usual time (ms) of the right ones where it was measured; null with none. */
  readonly ms: number | null;
  readonly verdict: ColdVerdict;
}

/** A ladder's levels against the cold answers from `since` on (a day, included); a level whose items the record never keeps is left out. */
export function coldRows(ladder: Ladder, record: PracticeRecord, held: number, since: string): ColdRow[] {
  return ladder.levels.flatMap(({ level, rule }) => {
    const items = recordItemsOf(rule);
    if (items.length === 0) return [];
    const coldOf = (item: string) => Object.entries(record.items[item]?.cold ?? {}).filter(([day]) => day >= since).map(([, answer]) => answer);
    const answers = items.flatMap(coldOf);
    const right = answers.filter(([ok]) => ok === 1).length;
    // a key found in a piece keeps its time under its own kind (ft_1_61 rule 3)
    const times = items.flatMap((item) => (item.startsWith('note:') ? coldOf(item.replace('note:', 'reach:')) : coldOf(item))).flatMap(([, ms]) => (ms === null ? [] : [ms]));
    const verdict = coldVerdict(answers.length, right);
    return [{ level, held: level <= held && !seldomAsked(ladder, record, level), asked: answers.length, right, ms: median(times), verdict }];
  });
}
