/** Tells a pull request of its failed browser tests, one after the other, while the run goes on (`tellNow.ts` has the words). */
import { firstWords, isOf, withMore, type RunPlace } from './tellNow.ts';
import type { TestRecord } from './runLog.ts';

/** A call to GitHub's REST interface; `path` begins behind the repository. */
export type Ask = (method: 'GET' | 'POST' | 'PATCH', path: string, body?: { body: string }) => Promise<unknown>;

export interface TellerOptions {
  ask: Ask;
  /** The pull request's number. */
  pull: string;
  at: RunPlace;
  /** Which part of the run this is, `3/10`. */
  part: string;
  /** A failure nobody has to hear of (red on main). When it cannot be asked, the failure is told. */
  skip: (test: TestRecord) => boolean;
  /** Where a call that failed is noted. */
  say?: (line: string) => void;
}

/** Comments this old are of another run: a run and its tries end well within a day. */
const LOOK_BACK_MS = 24 * 3_600_000;

export interface Teller {
  tell(test: TestRecord): void;
  /** Settled once everything is told or given up; never rejects. */
  done(): Promise<void>;
}

export function teller({ ask, pull, at, part, skip, say = console.log }: TellerOptions): Teller {
  let last = Promise.resolve();
  const tellOne = async (test: TestRecord): Promise<void> => {
    const since = new Date(Date.now() - LOOK_BACK_MS).toISOString();
    const comments = (await ask('GET', `issues/${pull}/comments?per_page=100&since=${since}`)) as { id: number; body: string }[];
    const mine = comments.find((c) => isOf(c.body, at));
    if (mine === undefined) await ask('POST', `issues/${pull}/comments`, { body: firstWords(at, test, part) });
    else await ask('PATCH', `issues/comments/${mine.id}`, { body: withMore(mine.body, test, part) });
  };
  const known = (test: TestRecord): boolean => {
    try {
      return skip(test);
    } catch {
      return false;
    }
  };
  return {
    tell(test) {
      last = last.then(() => (known(test) ? undefined : tellOne(test))).catch((e: unknown) => say(`the pull request was not told of ${test.title}: ${String(e)}`));
    },
    done: () => last,
  };
}
