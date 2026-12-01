import { appendFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * The home port's security log (SEC-15 in `docs/home-network-security.md`): one JSON line for each refused call, pause,
 * pairing and switch of the helper, beside the home file. It never holds a key, a header or a body; the path is cut to 200
 * printable characters. Past `LOG_MAX` the older half is dropped. `pianor.ps1` writes the same lines.
 */

export const LOG_MAX = 1024 * 1024;

export type SecurityEvent =
  | 'not-private' | 'bad-host' | 'cross-origin' | 'refused-local' | 'wrong-key' | 'stale-call' | 'replayed-call' | 'paused' | 'too-big'
  | 'paired' | 'helper-on' | 'helper-off' | 'broken-file';

/** The log's file: `home-security.log` beside the home file. */
export function logPath(homeFile: string): string {
  return join(dirname(homeFile), 'home-security.log');
}

function printable(text: string): string {
  return text.replace(/[^\x20-\x7e]/gu, '?').slice(0, 200);
}

export class SecurityLog {
  constructor(private readonly file: string, private readonly now: () => number = Date.now) {}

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
