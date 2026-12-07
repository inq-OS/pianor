import { appendFileSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * The server log of `npm run start:local`: `server.log` in Pianor's own folder (beside `home.json`), one JSON line for each
 * event: the start, a sign of life every minute (so a silent death leaves its time), every error nobody caught, every
 * signal that ended the program, the main menu's door and the exit with its code. It holds no key, no body and no player's
 * name. Past `LOG_MAX` the file is kept as `server.log.old` and a new one begins.
 */

export const LOG_MAX = 1024 * 1024;
/** How often the sign of life is written. */
export const HEARTBEAT_MS = 60_000;
/** More uncaught errors than this and the program stops instead of running on in a state nobody can trust. */
export const MAX_ERRORS = 50;

export class ServerLog {
  constructor(readonly file: string, private readonly now: () => number = Date.now) {}

  /** Writes one line; a log that cannot be written never stops the server. */
  write(event: string, detail: Record<string, unknown> | string = {}): void {
    const entry = { t: new Date(this.now()).toISOString(), event, ...(typeof detail === 'string' ? { detail } : detail) };
    try {
      mkdirSync(dirname(this.file), { recursive: true });
      appendFileSync(this.file, `${JSON.stringify(entry)}\n`);
    } catch {
      // nothing to do about it
    }
  }

  /** Keeps a file past its limit as `.old` (the older `.old` goes) and begins a new one. */
  rotate(): void {
    try {
      if (statSync(this.file).size > LOG_MAX) renameSync(this.file, `${this.file}.old`);
    } catch {
      // no file yet, or one that cannot be moved: the next line is appended as it is
    }
  }

  /**
   * How the run before this one ended, from the last `start` line on: `clean` when an `exit` line follows it (with its code
   * and what was noted before it), else the time of the last line, the last sign of life of a program that was killed.
   * Null when the file holds no line.
   */
  lastRun(): { clean: true; code: number; reason: string } | { clean: false; lastSign: string } | null {
    let text: string;
    try {
      text = readFileSync(this.file, 'utf8');
    } catch {
      return null;
    }
    const lines = text.split('\n').flatMap((line) => {
      try {
        return [JSON.parse(line) as { t?: string; event?: string; code?: number; signal?: string }];
      } catch {
        return [];
      }
    });
    const start = lines.map((l) => l.event).lastIndexOf('start');
    // a file that was cut after its start line (past `LOG_MAX` while running) is read whole
    if (lines.length === 0) return null;
    const run = lines.slice(Math.max(start, 0));
    const exit = run.find((l) => l.event === 'exit');
    if (exit) {
      const why = [...run].reverse().find((l) => l.event === 'quit' || l.event === 'signal' || l.event === 'uncaught-exception' || l.event === 'unhandled-rejection');
      return { clean: true, code: exit.code ?? 0, reason: why?.event === 'signal' ? `signal ${why.signal ?? '?'}` : (why?.event ?? 'the program ended by itself') };
    }
    return { clean: false, lastSign: run.at(-1)?.t ?? '?' };
  }
}

/** The log the running program writes to, for the parts that have no log of their own to hand (the home port's door). */
let current: ServerLog | null = null;

/** Notes an event in the running program's log; nothing where there is none (the dev server, the tests). */
export function note(event: string, detail: Record<string, unknown> | string = {}): void {
  current?.write(event, detail);
}

/** What the watch needs of the process: the real one, or a fake in the tests. */
export interface ProcessLike {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the process's own signature: each event has its own arguments
  on(event: string, listener: (...args: any[]) => void): unknown;
  exit(code?: number): never;
  memoryUsage(): { rss: number; heapUsed: number };
  uptime(): number;
}

const SIGNAL_EXIT: Record<string, number> = { SIGINT: 130, SIGTERM: 143, SIGHUP: 129, SIGBREAK: 149 };

function describe(error: unknown): Record<string, unknown> {
  if (error instanceof Error) return { message: error.message, stack: (error.stack ?? '').slice(0, 4000) };
  return { message: String(error).slice(0, 1000) };
}

/**
 * Makes the program leave evidence and stay up: an error nobody caught is logged and the server goes on (a failed photo
 * read must not end the lesson a child is in); a signal (Ctrl+C, the console window closed, a stop from the task manager)
 * is logged and then ends the program as it would have; the exit is logged with its code; a sign of life is written every
 * `HEARTBEAT_MS`, with the time that passed since the last one (a long gap is a sleeping or frozen laptop).
 */
export function watchProcess(log: ServerLog, proc: ProcessLike, now: () => number = Date.now): { beat(): void; stop(): void } {
  let errors = 0;
  const failed = (event: string, error: unknown): void => {
    log.write(event, describe(error));
    console.error(`[pianor] ${event}: ${describe(error)['message'] as string} (more in ${log.file})`);
    if (++errors > MAX_ERRORS) {
      log.write('too-many-errors', { errors });
      proc.exit(1);
    }
  };
  proc.on('uncaughtException', (error: unknown) => failed('uncaught-exception', error));
  proc.on('unhandledRejection', (reason: unknown) => failed('unhandled-rejection', reason));
  for (const [signal, code] of Object.entries(SIGNAL_EXIT)) {
    proc.on(signal, () => {
      log.write('signal', { signal });
      proc.exit(code);
    });
  }
  proc.on('exit', (code: number) => log.write('exit', { code }));
  let last = now();
  const beat = (): void => {
    const at = now();
    if (at - last > HEARTBEAT_MS * 2.5) log.write('pause', { seconds: Math.round((at - last) / 1000) });
    last = at;
    const m = proc.memoryUsage();
    log.write('alive', { rssMb: Math.round(m.rss / 1048576), heapMb: Math.round(m.heapUsed / 1048576), upSeconds: Math.round(proc.uptime()) });
    log.rotate();
  };
  const timer = setInterval(beat, HEARTBEAT_MS);
  timer.unref();
  return { beat, stop: () => clearInterval(timer) };
}

/** Makes `note` write to this log. */
export function useLog(log: ServerLog): void {
  current = log;
}
