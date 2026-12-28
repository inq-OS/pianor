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
  /** A failure nobody has to hear of (red on main). When it cannot be asked, the failure is told. */
  skip: (test: TestRecord) => boolean;
  /** Where a call that failed is noted. */
  say?: (line: string) => void;
}

/** Comments this old are of another run: a run and its tries end well within a day. */
const LOOK_BACK_MS = 24 * 3_600_000;

/** So long the end of a run waits for a GitHub that does not answer. */
const GIVE_UP_MS = 30_000;

export interface Teller {
  tell(test: TestRecord): void;
  /** Settled once everything is told or given up, after `GIVE_UP_MS` at the latest; never rejects. */
  done(): Promise<void>;
}

export function teller({ ask, pull, at, skip, say = console.log }: TellerOptions): Teller {
  let last = Promise.resolve();
  const tellOne = async (test: TestRecord): Promise<void> => {
    const since = new Date(Date.now() - LOOK_BACK_MS).toISOString();
    const comments = (await ask('GET', `issues/${pull}/comments?per_page=100&since=${since}`)) as { id: number; body: string }[];
    const mine = comments.find((c) => isOf(c.body, at));
    if (mine === undefined) await ask('POST', `issues/${pull}/comments`, { body: firstWords(at, test) });
    else await ask('PATCH', `issues/comments/${mine.id}`, { body: withMore(mine.body, test) });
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
    done: async () => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const enough = new Promise<void>((resolve) => {
        timer = setTimeout(() => (say('GitHub does not answer: the pull request was not told of everything'), resolve()), GIVE_UP_MS);
      });
      await Promise.race([last, enough]);
      clearTimeout(timer);
    },
  };
}
