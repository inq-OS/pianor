import { EventEmitter } from 'node:events';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HEARTBEAT_MS, LOG_MAX, MAX_ERRORS, ServerLog, note, useLog, watchProcess, type ProcessLike } from './serverLog';

const fresh = () => join(mkdtempSync(join(tmpdir(), 'pianor-serverlog-')), 'server.log');
const lines = (file: string) => readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Record<string, unknown>);

/** A process that can be shaken: events are emitted by the test, `exit` is recorded. */
function fakeProcess() {
  const events = new EventEmitter();
  const exits: (number | undefined)[] = [];
  const proc: ProcessLike = {
    on: (event, listener) => events.on(event, listener),
    exit: ((code?: number) => { exits.push(code); return undefined as never; }),
    memoryUsage: () => ({ rss: 200 * 1048576, heapUsed: 50 * 1048576 }),
    uptime: () => 12.4,
  };
  return { proc, events, exits };
}

describe('the server log of npm run start:local', () => {
  afterEach(() => vi.restoreAllMocks());

  it('writes one JSON line an event, and a log that cannot be written never throws', () => {
    const file = fresh();
    const log = new ServerLog(file, () => Date.UTC(2000, 0, 1));
    log.write('start', { pid: 7 });
    log.write('quit', 'the door');
    expect(lines(file)).toEqual([{ t: '2000-01-01T00:00:00.000Z', event: 'start', pid: 7 }, { t: '2000-01-01T00:00:00.000Z', event: 'quit', detail: 'the door' }]);
    expect(() => new ServerLog(join(file, 'inside-a-file', 'x.log')).write('start')).not.toThrow();
  });

  it('keeps a file past its limit as .old and begins a new one', () => {
    const file = fresh();
    writeFileSync(file, 'x'.repeat(LOG_MAX + 1));
    const log = new ServerLog(file);
    log.rotate();
    log.write('start');
    expect(readFileSync(`${file}.old`, 'utf8')).toHaveLength(LOG_MAX + 1);
    expect(lines(file)).toHaveLength(1);
    expect(() => new ServerLog(join(fresh(), 'none.log')).rotate()).not.toThrow();
  });

  it('tells how the run before ended: with an exit line and its reason, or killed at its last sign of life', () => {
    const file = fresh();
    const log = new ServerLog(file, () => Date.UTC(2000, 0, 1));
    expect(log.lastRun()).toBeNull();
    log.write('start');
    log.write('alive');
    expect(log.lastRun()).toEqual({ clean: false, lastSign: '2000-01-01T00:00:00.000Z' });
    log.write('quit', 'the door');
    log.write('exit', { code: 0 });
    expect(log.lastRun()).toEqual({ clean: true, code: 0, reason: 'quit' });
    log.write('start');
    log.write('signal', { signal: 'SIGHUP' });
    log.write('exit', { code: 129 });
    expect(log.lastRun()).toEqual({ clean: true, code: 129, reason: 'signal SIGHUP' });
    writeFileSync(file, 'not json\n');
    expect(log.lastRun()).toBeNull();
  });

  it('logs an error nobody caught and the server goes on; too many stop it', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const file = fresh();
    const { proc, events, exits } = fakeProcess();
    const watch = watchProcess(new ServerLog(file), proc);
    events.emit('uncaughtException', new Error('boom'));
    events.emit('unhandledRejection', 'a plain reason');
    expect(lines(file).map((l) => [l['event'], l['message']])).toEqual([['uncaught-exception', 'boom'], ['unhandled-rejection', 'a plain reason']]);
    expect(String(lines(file)[0]!['stack'])).toContain('boom');
    expect(exits).toEqual([]);
    for (let i = 0; i < MAX_ERRORS; i++) events.emit('unhandledRejection', new Error('again'));
    expect(exits[0]).toBe(1);
    expect(lines(file).some((l) => l['event'] === 'too-many-errors')).toBe(true);
    watch.stop();
  });

  it('logs the signal that ends the program (Ctrl+C, the console closed, a stop) and the exit with its code', () => {
    const file = fresh();
    const { proc, events, exits } = fakeProcess();
    const watch = watchProcess(new ServerLog(file), proc);
    events.emit('SIGINT');
    events.emit('SIGHUP');
    events.emit('exit', 130);
    expect(exits).toEqual([130, 129]);
    expect(lines(file).map((l) => [l['event'], l['signal'] ?? l['code']])).toEqual([['signal', 'SIGINT'], ['signal', 'SIGHUP'], ['exit', 130]]);
    watch.stop();
  });

  it('writes a sign of life with the memory in use, and says when a long pause passed (a sleeping laptop)', () => {
    const file = fresh();
    let clock = 0;
    const { proc } = fakeProcess();
    const watch = watchProcess(new ServerLog(file), proc, () => clock);
    clock += HEARTBEAT_MS;
    watch.beat();
    clock += HEARTBEAT_MS * 30;
    watch.beat();
    expect(lines(file).map((l) => l['event'])).toEqual(['alive', 'pause', 'alive']);
    expect(lines(file)[0]).toMatchObject({ rssMb: 200, heapMb: 50, upSeconds: 12 });
    expect(lines(file)[1]).toMatchObject({ seconds: 1800 });
    watch.stop();
  });

  it('notes an event of the part with no log of its own, only while a log is in use', () => {
    const file = fresh();
    note('quit');
    useLog(new ServerLog(file));
    note('quit', 'the door');
    expect(lines(file)).toMatchObject([{ event: 'quit', detail: 'the door' }]);
  });
});
