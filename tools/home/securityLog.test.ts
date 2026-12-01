import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOG_MAX, SecurityLog, countSinceLook, logPath } from './securityLog';

const fresh = () => join(mkdtempSync(join(tmpdir(), 'pianor-seclog-')), 'home-security.log');

describe('the home port\'s security log (SEC-15)', () => {
  it('writes one JSON line an event, with the time, the address and the path only', () => {
    const file = fresh();
    const log = new SecurityLog(file, () => Date.UTC(2000, 0, 1));
    log.write('wrong-key', { address: '192.168.1.5', path: '/api/book' });
    const lines = readFileSync(file, 'utf8').trim().split('\n');
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]!)).toEqual({ t: '2000-01-01T00:00:00.000Z', event: 'wrong-key', address: '192.168.1.5', path: '/api/book' });
  });

  it('counts the refused calls and new codes since the last look, and a look starts the count again', () => {
    const file = fresh();
    const log = new SecurityLog(file);
    log.write('wrong-key', { address: '192.168.1.5', path: '/api/book' });
    log.write('paired', {});
    log.write('helper-on', {});
    expect(log.look()).toEqual({ refused: 1, paired: 1 });
    log.write('cross-origin', { path: '/' });
    expect(log.look()).toEqual({ refused: 1, paired: 0 });
    expect(log.look()).toEqual({ refused: 0, paired: 0 });
    expect(countSinceLook('not json\n')).toEqual({ refused: 0, paired: 0 });
  });

  it('cuts a long or odd path to 200 printable characters', () => {
    const file = fresh();
    new SecurityLog(file).write('bad-host', { path: `/a\u0000\n${'x'.repeat(300)}` });
    const entry = JSON.parse(readFileSync(file, 'utf8')) as { path: string };
    expect(entry.path).toHaveLength(200);
    expect(entry.path.startsWith('/a??')).toBe(true);
  });

  it('drops the older half once the file passes its limit', () => {
    const file = fresh();
    writeFileSync(file, `${JSON.stringify({ event: 'old', pad: 'x'.repeat(100) })}\n`.repeat(Math.ceil(LOG_MAX / 120)));
    new SecurityLog(file).write('paired', {});
    const text = readFileSync(file, 'utf8');
    expect(text.length).toBeLessThan(LOG_MAX * 0.6);
    expect(text.trim().split('\n').at(-1)).toContain('"paired"');
  });

  it('never stops the server: a log that cannot be written is skipped', () => {
    expect(() => new SecurityLog(join('/nonexistent-dir-for-pianor', 'x', 'log')).write('paused', {})).not.toThrow();
  });

  it('lives beside the home file', () => {
    expect(logPath(join('data', 'home.json'))).toBe(join('data', 'home-security.log'));
  });
});
