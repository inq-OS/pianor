/**
 * What is red on main: the browser tests that failed in the last full run there, kept on the branch `main-browser-tests`
 * (`state.json`) by `.github/workflows/main-browser.yml` and read by every pull request's browser run, so that a test that is
 * red anyway holds nobody (docs/testing.md section 10). Pure: no file access, no packages.
 */
import type { RunRecord, TestRecord } from './runLog.ts';

export const STATE_VERSION = 1;
export const STATE_BRANCH = 'main-browser-tests';

export interface Merge {
  sha: string;
  subject: string;
}

export interface RedTest {
  area: string;
  file: string;
  title: string;
  /** The first line of its error. */
  error: string;
  /** Fails every time, or only now and then, when played several times more on the same commit; or it was not played again. */
  kind: 'always' | 'sometimes' | 'not asked';
  /** The merge that turned it red, when the search found it. */
  since?: Merge | undefined;
  /** Not found: the merges it is one of. */
  among?: Merge[] | undefined;
}

export interface MainState {
  schemaVersion: typeof STATE_VERSION;
  /** The commit of main the last full run tested, and when it ended. */
  checked: string;
  checkedAt: string;
  red: RedTest[];
}

/** A list this old says nothing about main any more (the run stopped working): then every failure counts again. */
export const STATE_HOURS = 24;

export const testKey = (t: Pick<TestRecord, 'area' | 'file' | 'title'>): string => `${t.area} › ${t.file} › ${t.title}`;

/** The state in a file's text; null for none, for another version and for anything unreadable. */
export function readState(text: string | null): MainState | null {
  if (text === null) return null;
  try {
    const state = JSON.parse(text) as Partial<MainState> | null;
    if (state?.schemaVersion !== STATE_VERSION || !Array.isArray(state.red) || typeof state.checked !== 'string' || typeof state.checkedAt !== 'string') return null;
    return state as MainState;
  } catch {
    return null;
  }
}

export interface Verdict {
  /** No failure is the change's own. */
  excused: boolean;
  own: TestRecord[];
  known: TestRecord[];
}

/**
 * Whether a failed run of a pull request failed only on tests that are red on main too. A test counts as the change's own
 * when the change edits its spec file or one of its kept screenshots (it may be the mending), when main's list is too old, and when the run did not come to
 * its end or had an error outside any test (then nobody knows what else would have failed).
 */
export function judgeRun(run: RunRecord | null, state: MainState | null, changed: readonly string[], now: Date): Verdict {
  const failed = run?.tests.filter((t) => t.status === 'failed') ?? [];
  const fresh = state !== null && now.getTime() - Date.parse(state.checkedAt) < STATE_HOURS * 3_600_000;
  const red = new Set(fresh ? state.red.map(testKey) : []);
  const edited = (t: TestRecord): boolean => changed.some((f) => f === t.file || f.startsWith(`${t.file}-snapshots/`));
  const known = failed.filter((t) => red.has(testKey(t)) && !edited(t));
  const own = failed.filter((t) => !known.includes(t));
  return { excused: run?.status === 'failed' && !run.errors?.length && failed.length > 0 && own.length === 0, own, known };
}
