/**
 * Leaving the game through the main menu's door. The game runs from a small local server in a browser window of its own
 * (`npm run start:local`, the Windows zip: Edge or Chrome in app mode), so leaving means two things: the server is told to
 * stop (`/home-api/quit`, which the dev server and a hosted copy refuse or do not have), and the window closes itself.
 * A browser may refuse to close a window a script did not open; then nothing is left running behind it, and the caller
 * shows the goodbye picture, which says the window can be closed by hand.
 */

export interface Leaving {
  fetch(url: string, init: RequestInit): Promise<unknown>;
  /** `window.close`: a window of its own (app mode) closes; a tab the player opened by hand may stay. */
  close(): void;
  wait(ms: number): Promise<void>;
}

/** How long the window gets to go before the page decides it stayed. */
export const CLOSE_WAIT_MS = 600;

/** 'stayed' if this code still runs after the close: the window could not be closed from here. */
export async function leaveGame(env: Leaving): Promise<'stayed'> {
  try {
    // the server answers, then stops itself a moment later; a server that has no such door answers 404, which is fine
    await env.fetch('/home-api/quit', { method: 'POST', headers: { 'X-Pianor-Home': '1' } });
  } catch {
    // nothing answered: nothing to stop
  }
  env.close();
  await env.wait(CLOSE_WAIT_MS);
  return 'stayed';
}

/** The browser's own parts. */
export function browserLeaving(): Leaving {
  return {
    fetch: (url, init) => window.fetch(url, init),
    close: () => window.close(),
    wait: (ms) => new Promise((r) => setTimeout(r, ms)),
  };
}
