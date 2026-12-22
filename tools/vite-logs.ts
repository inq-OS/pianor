/**
 * The game's play logs as files (ft_Y_27 rule 9): the page posts each saved MIDI timing session as CSV to the game's own server
 * (the dev server and `start:local`), which writes it to `logs/playlogs/<day>/` in the folder it runs from (gitignored), so nobody has to
 * open the timing page and export. Loopback only. The release zip has no such server: the post fails and is forgotten.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { appendFileSync, mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';

export const LOG_API = '/__pianor/log';
/** One session is a few hundred KB at most. */
export const LOG_MAX_BYTES = 20 * 1024 * 1024;
/** Files kept: the oldest days go first. */
export const LOG_KEEP = 300;

/** Where the System config page posts each saved record (ft_1_63 rule 8), kept as `system-config/<time>.json`. */
export const CONFIG_API = '/__pianor/config-backup';
/** Copies of the System config record kept on disk: the oldest go first. */
export const CONFIG_KEEP = 50;
/** One record is a few KB. */
const CONFIG_MAX_BYTES = 1024 * 1024;

/**
 * Where the generator workbench posts each mark (ft_1_69 rule 6): one JSON line appended to `generator-marks/<day>.jsonl`,
 * which the engine work reads (the latest line of a pair is its mark). Never pruned: a mark is the maintainer's ear.
 */
export const MARKS_API = '/__pianor/generator-marks';
/** One mark's line holds a pair's notes and how it was made: a few KB. */
const MARK_MAX_BYTES = 256 * 1024;

/** One part of a file or folder name: letters, digits, dot, dash and underscore only, never a leading dot or dash, at most 60 long. */
export function namePart(part: string): string {
  return part.replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^[.-]+/, '').slice(0, 60);
}

/** A day folder name, `YYYY-MM-DD`, or today's when the page sent anything else. */
export function dayName(day: string, today: Date = new Date()): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : today.toISOString().slice(0, 10);
}

/**
 * Where a session goes: `playlogs/<day>/<n>-<piece>-<profile>-<mode>-<time>.csv`, n the index of that day's play (001 first,
 * one more than the files already in the day's folder).
 */
export function logPath(params: URLSearchParams, taken: number): string {
  const parts = [String(taken + 1).padStart(3, '0'), ...['piece', 'profile', 'mode', 'time'].map((k) => namePart(params.get(k) ?? '')).filter(Boolean)];
  return join('playlogs', dayName(params.get('day') ?? ''), `${parts.join('-')}.csv`);
}

/** Only a page on this computer may write (a name another site gives to 127.0.0.1 is refused, as against DNS rebinding). */
export function localHost(host: string | undefined): boolean {
  return /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host ?? '');
}

export interface LogIo {
  write(file: string, text: string): void;
  /** Adds `text` to the end of `file`, making it (and its folder) when it is not there. */
  append(file: string, text: string): void;
  /** The .csv and .json files in a folder under the logs folder (`playlogs/<day>`, `system-config`), by name. */
  list(folder: string): string[];
  /** Every day folder under `playlogs`. */
  days(): string[];
  remove(file: string): void;
}

export function nodeLogIo(dir: string): LogIo {
  return {
    write: (file, text) => {
      // the day's folder (or `system-config`) is made with the first file written into it
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(dir, file), text);
    },
    append: (file, text) => {
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      appendFileSync(join(dir, file), text);
    },
    list: (folder) => {
      try { return readdirSync(join(dir, folder)).filter((f) => /\.(csv|json)$/.test(f)).sort(); } catch { return []; }
    },
    days: () => {
      try { return readdirSync(join(dir, 'playlogs')).sort(); } catch { return []; }
    },
    remove: (file) => unlinkSync(join(dir, file)),
  };
}

/** A System config record posted by the page: kept as `system-config/<time>.json`, the newest `CONFIG_KEEP` only. */
function keepConfig(io: LogIo, text: string, now: Date): void {
  JSON.parse(text);
  io.write(join('system-config', `${now.toISOString().replace(/[:.]/g, '-')}.json`), text);
  const files = io.list('system-config');
  for (const f of files.slice(0, Math.max(0, files.length - CONFIG_KEEP))) io.remove(join('system-config', f));
}

/** A workbench mark posted by the page: one JSON object, written on one line of the day's file. */
function keepMark(io: LogIo, text: string, now: Date): void {
  const line: unknown = JSON.parse(text);
  if (typeof line !== 'object' || line === null || Array.isArray(line)) throw new Error('a mark is one object');
  io.append(join('generator-marks', `${now.toISOString().slice(0, 10)}.jsonl`), `${JSON.stringify(line)}\n`);
}

export function logHandler(io: LogIo, now: () => Date = () => new Date()) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname !== LOG_API && url.pathname !== CONFIG_API && url.pathname !== MARKS_API) return next();
    const config = url.pathname === CONFIG_API;
    const mark = url.pathname === MARKS_API;
    const refuse = (code: number) => { res.statusCode = code; res.end(); };
    if (req.method !== 'POST') return refuse(405);
    if (!localHost(req.headers.host)) return refuse(403);
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > (mark ? MARK_MAX_BYTES : config ? CONFIG_MAX_BYTES : LOG_MAX_BYTES)) { refuse(413); req.destroy(); } else chunks.push(c);
    });
    req.on('end', () => {
      if (res.writableEnded) return;
      if (config || mark) {
        try {
          (mark ? keepMark : keepConfig)(io, Buffer.concat(chunks).toString('utf8'), now());
          refuse(204);
        } catch {
          refuse(400);
        }
        return;
      }
      try {
        const day = join('playlogs', dayName(url.searchParams.get('day') ?? ''));
        io.write(logPath(url.searchParams, io.list(day).length), Buffer.concat(chunks).toString('utf8'));
        // the oldest days go first
        const days = io.days();
        let left = days.reduce((n, d) => n + io.list(join('playlogs', d)).length, 0);
        for (const d of days) {
          if (left <= LOG_KEEP) break;
          for (const f of io.list(join('playlogs', d))) { io.remove(join('playlogs', d, f)); left--; }
        }
        refuse(204);
      } catch {
        refuse(500);
      }
    });
  };
}

export function logsPlugin(io: LogIo = nodeLogIo('logs')): Plugin {
  return {
    name: 'pianor-logs',
    configureServer: (dev) => void dev.middlewares.use(logHandler(io)),
    configurePreviewServer: (preview) => void preview.middlewares.use(logHandler(io)),
  };
}
