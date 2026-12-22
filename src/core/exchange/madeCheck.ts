import type { MadeAt } from './answer';

/**
 * How the questions made for a student went, by the ladder and level they were made at (core_22 rule 22, program-difficulty
 * 4.2): each is new to the student and read at sight, so its share right says whether the level is as hard as it is meant to be. Pure.
 */
export interface MadeSum extends MadeAt {
  /** Questions answered, and those answered with no wrong key. */
  readonly asked: number;
  readonly clean: number;
  /** Notes of the answers, and those right at the first key. */
  readonly notes: number;
  readonly firstTry: number;
}

/** What is read of a kept exchange (`ExchangeRecord`, as saved). */
interface KeptExchange {
  readonly at: string;
  readonly turns: readonly { readonly wrong: number; readonly notes: number; readonly firstTry: number; readonly made?: MadeAt | undefined }[];
}

/** The made questions of the exchanges ended from `since` on (an ISO time or day), by ladder, then level. */
export function madeSums(records: readonly KeptExchange[], since = ''): MadeSum[] {
  const sums = new Map<string, MadeSum>();
  for (const turn of records.filter((record) => record.at >= since).flatMap((record) => record.turns)) {
    if (!turn.made) continue;
    const { ladder, level } = turn.made;
    const key = `${ladder}|${level}`;
    const sum = sums.get(key) ?? { ladder, level, asked: 0, clean: 0, notes: 0, firstTry: 0 };
    sums.set(key, { ...sum, asked: sum.asked + 1, clean: sum.clean + (turn.wrong === 0 ? 1 : 0), notes: sum.notes + turn.notes, firstTry: sum.firstTry + turn.firstTry });
  }
  return [...sums.values()].sort((a, b) => a.ladder.localeCompare(b.ladder) || a.level - b.level);
}
