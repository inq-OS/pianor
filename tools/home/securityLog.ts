import { appendFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * The home port's security log (SEC-15 in `docs/home-network-security.md`): one JSON line for each refused call, pause,
 * pairing and switch of the helper, beside the home file. It never holds a key, a header or a body; the path is cut to 200
 * printable characters. Past `LOG_MAX` the older half is dropped. `pianor.ps1` writes the same lines.
 */

export const LOG_MAX = 1024 * 1024;

export type SecurityEvent =
  | 'not-private' | 'bad-host' | 'cross-origin' | 'refused-local' | 'wrong-key' | 'stale-call' | 'replayed-call' | 'paused' | 'too-big' | 'refused-upload'
  | 'paired' | 'helper-on' | 'helper-off' | 'broken-file' | 'public-network' | 'looked';

/** The refused calls: what a device trying keys, or a page of another site, leaves in the log. */
export const REFUSED: readonly SecurityEvent[] = ['not-private', 'bad-host', 'cross-origin', 'refused-local', 'wrong-key', 'stale-call', 'replayed-call', 'paused', 'too-big', 'refused-upload'];

/** What the log holds since the errand manager last looked (SEC-15): refused calls, and new codes made. */
export interface LogCounts { readonly refused: number; readonly paired: number }

/** The counts after the last `looked` line of the log's text (all of it with none). */
export function countSinceLook(text: string): LogCounts {
  const events = text.split('\n').flatMap((line) => {
    try {
      return [String((JSON.parse(line) as { event?: unknown }).event)];
    } catch {
      return [];
    }
  });
  const after = events.slice(events.lastIndexOf('looked') + 1);
  return { refused: after.filter((e) => (REFUSED as readonly string[]).includes(e)).length, paired: after.filter((e) => e === 'paired').length };
}

/** The log's file: `home-security.log` beside the home file. */
export function logPath(homeFile: string): string {
  return join(dirname(homeFile), 'home-security.log');
}

function printable(text: string): string {
  return text.replace(/[^\x20-\x7e]/gu, '?').slice(0, 200);
}

export class SecurityLog {
  constructor(private readonly file: string, private readonly now: () => number = Date.now) {}

  /** The counts since the last look, and a look written after them (SEC-15). */
  look(): LogCounts {
    let text: string;
    try {
      text = readFileSync(this.file, 'utf8');
    } catch {
      text = '';
    }
    const counts = countSinceLook(text);
    this.write('looked', {});
    return counts;
  }

  write(event: SecurityEvent, at: { readonly address?: string; readonly path?: string }): void {
    const entry: Record<string, string> = { t: new Date(this.now()).toISOString(), event };
    if (at.address !== undefined) entry['address'] = printable(at.address);
    if (at.path !== undefined) entry['path'] = printable(at.path);
    try {
      mkdirSync(dirname(this.file), { recursive: true });
      appendFileSync(this.file, `${JSON.stringify(entry)}\n`);
      if (statSync(this.file).size > LOG_MAX) {
        const lines = readFileSync(this.file, 'utf8').split('\n').filter((l) => l !== '');
        writeFileSync(this.file, `${lines.slice(Math.ceil(lines.length / 2)).join('\n')}\n`);
      }
    } catch {
      // a log that cannot be written never stops the port
    }
  }
}
