import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Turns on one machine: browser tests play side by side, and one that measures milliseconds (tagged `@alone`) plays when no
 * other does. A lock for many readers and one writer, in files, since each browser's tests run in a process of their own:
 * `plays-<pid>` while a test plays, `alone` (with the pid inside) from when a test asks for the machine. Each side writes its
 * own file first and looks for the other's after, so two can never both miss each other. The file of a process that is gone does not count.
 */
export interface TurnOptions {
  pid?: number;
  alive?: (pid: number) => boolean;
  everyMs?: number;
}

const running = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/** Waits for the turn; the answer ends it. */
export async function takeTurn(dir: string, alone: boolean, { pid = process.pid, alive = running, everyMs = 100 }: TurnOptions = {}): Promise<() => void> {
  mkdirSync(dir, { recursive: true });
  const asks = join(dir, 'alone'), plays = join(dir, `plays-${pid}`);
  const wait = () => new Promise<void>((done) => setTimeout(done, everyMs));
  /** Somebody else asked for the machine. */
  const asked = (): boolean => {
    let by: number;
    try {
      by = Number(readFileSync(asks, 'utf8'));
    } catch {
      return false;
    }
    // an empty file is being written just now
    if (by === 0 || alive(by)) return true;
    rmSync(asks, { force: true });
    return false;
  };
  const playing = (): boolean => readdirSync(dir).some((name) => {
    const other = /^plays-(\d+)$/.exec(name)?.[1];
    if (other === undefined) return false;
    if (alive(Number(other))) return true;
    rmSync(join(dir, name), { force: true });
    return false;
  });
  if (!alone) {
    for (;;) {
      while (asked()) await wait();
      writeFileSync(plays, '');
      if (!asked()) return () => rmSync(plays, { force: true });
      rmSync(plays, { force: true });
    }
  }
  for (;;) {
    while (asked()) await wait();
    try {
      writeFileSync(asks, String(pid), { flag: 'wx' });
      break;
    } catch {
      // another one was quicker
    }
  }
  while (playing()) await wait();
  return () => rmSync(asks, { force: true });
}
