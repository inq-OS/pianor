import { logCsv } from '../../core/timing/logFile';
import type { LogSession } from '../../core/timing/midiLog';

/** The game's own server takes a saved session as a file in `logs/` (`tools/vite-logs.ts`, ft_Y_27 rule 9). */
export const LOG_API = '/__pianor/log';

/** Where a session goes, as the server reads it: the local day and time, the piece, the mode and the player. */
export function logParams(session: LogSession, profile: string): URLSearchParams {
  const at = new Date(session.startedAt);
  const pad = (n: number) => String(n).padStart(2, '0');
  return new URLSearchParams({
    day: `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`,
    time: `${pad(at.getHours())}${pad(at.getMinutes())}${pad(at.getSeconds())}`,
    piece: session.context['piece'] ?? session.label,
    mode: session.context['mode'] ?? '',
    profile,
  });
}

/**
 * Post a saved session as CSV to the server that serves the page, which writes it to `logs/playlogs/<day>/` (the player's name
 * stays in the file name, never in the file). Never rejects: it answers whether the file was written (the release zip has no such server, and a refused or failed
 * post only means no file).
 */
export function postLogFile(session: LogSession, profile: string, send: typeof fetch = fetch): Promise<boolean> {
  try {
    return send(`${LOG_API}?${logParams(session, profile)}`, { method: 'POST', body: logCsv([session]) }).then((r) => r.ok).catch(() => false);
  } catch {
    // no server to take it
    return Promise.resolve(false);
  }
}
