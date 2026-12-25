/** Main's list of red tests and what the pull request changes, read with git (the rules are in `redOnMain.ts`). */
import { execFileSync } from 'node:child_process';
import { STATE_BRANCH, readState, type MainState } from './redOnMain.ts';

const git = (...a: string[]): string => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 20_000 });
const orNull = <T>(read: () => T): T | null => {
  try {
    return read();
  } catch {
    return null;
  }
};

/** Without knowing what changed no failure is excused, so then there is no list either. */
export function mainKnows(base: string): { state: MainState | null; changed: string[] } {
  const state = readState(orNull(() => (git('fetch', '-q', '--depth=1', 'origin', STATE_BRANCH), git('show', 'FETCH_HEAD:state.json'))));
  const changed = orNull(() => git('diff', '--name-only', '--no-renames', `${base}...HEAD`).split('\n').filter(Boolean));
  return changed === null ? { state: null, changed: [] } : { state, changed };
}
