/**
 * What is red on main: the browser tests that failed in the last full run there, kept on the branch `main-browser-tests`
 * (`state.json`) by `.github/workflows/main-browser.yml` (docs/testing.md section 10). Pure: no file access, no packages.
 */
import type { TestRecord } from './runLog.ts';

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
  /** Fails every time, or only now and then, when asked several times on the same commit; or too many were red to ask each. */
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
