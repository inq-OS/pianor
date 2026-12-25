import { availableParallelism } from 'node:os';
import { E2E_GPU } from './targetView.ts';

/**
 * How many browsers play the tests side by side, and which server each one plays from (docs/testing.md section 10).
 * `PW_WORKERS` sets the number for one run.
 */
export const BROWSERS = Number(process.env.PW_WORKERS) || (process.env.CI ? 3 : E2E_GPU ? 2 : Math.min(4, Math.max(2, availableParallelism() - 1)));

/**
 * Not the usual dev port, so a running `npm run dev` never gets mixed up with the test server. Set PW_PORT to run on another
 * port (e.g. when another worktree holds 5180): this one and the next ones, one for each browser.
 */
export const PORT = Number(process.env.PW_PORT) || 5180;

/** The game's own server keeps things on disk (the home book of the errands), so each browser has one to itself, except where one server was started for all. */
export const SERVERS = process.env.PW_DEV_SERVER === '1' || process.env.PW_REUSE_SERVER === '1' ? 1 : BROWSERS;

/** Of the servers from `first` on, the one for the browser with this place among those side by side (Playwright's `parallelIndex`); `--workers` above `SERVERS` shares them. */
export function serverUrl(first: string, place: number): string {
  const url = new URL(first);
  url.port = String(Number(url.port) + (place % SERVERS));
  return url.origin;
}
