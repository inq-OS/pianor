import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONFIG_API, CONFIG_KEEP, MARKS_API, LOG_KEEP, dayName, localHost, logHandler, logPath, namePart, nodeLogIo, type LogIo } from './vite-logs';

function fakeIo() {
  const files = new Map<string, string>();
  const folderOf = (f: string) => f.slice(0, f.lastIndexOf(f.includes('/') ? '/' : '\\'));
  const io: LogIo = {
    write: (f, t) => void files.set(f, t),
    append: (f, t) => void files.set(f, (files.get(f) ?? '') + t),
    list: (folder) => [...files.keys()].filter((f) => folderOf(f) === folder).map((f) => f.slice(folder.length + 1)).sort(),
    days: () => [...new Set([...files.keys()].map((f) => folderOf(f).slice('playlogs'.length + 1)))].sort(),
    remove: (f) => void files.delete(f),
  };
  return { files, io };
}

function call(io: LogIo, method: string, url: string, host: string, body: string) {
  const handler = logHandler(io);
  const listeners: Record<string, (c?: Buffer) => void> = {};
  const req = { method, url, headers: { host }, on: (e: string, f: (c?: Buffer) => void) => void (listeners[e] = f), destroy: () => undefined };
  const out = { code: 0, ended: false };
  const res = { get writableEnded() { return out.ended; }, set statusCode(c: number) { out.code = c; }, end: () => void (out.ended = true) };
  let nexted = false;
  handler(req as never, res as never, () => (nexted = true));
  listeners['data']?.(Buffer.from(body));
  listeners['end']?.();
  return { ...out, nexted };
}

describe('the play logs written to a folder', () => {
  it('ft_Y_27 name parts stay inside the folder, and a day is a date', () => {
    expect(namePart('../../etc/passwd')).toBe('etc-passwd');
    expect(namePart('Tere Õhtust 2')).toBe('Tere-Õhtust-2');
    expect(dayName('1999-12-13')).toBe('1999-12-13');
    expect(dayName('../x', new Date('1999-01-02T00:00:00Z'))).toBe('1999-01-02');
  });

  it('ft_Y_27 a file is playlogs/<day>/<index of that day\'s play>-<piece>-<profile>-<mode>-<time>.csv', () => {
    const p = new URLSearchParams({ day: '1999-12-13', time: '104015', piece: 'own-tere', mode: 'wait', profile: 'TUVI' });
    expect(logPath(p, 0)).toBe(join('playlogs', '1999-12-13', '001-own-tere-TUVI-wait-104015.csv'));
    expect(logPath(p, 11)).toBe(join('playlogs', '1999-12-13', '012-own-tere-TUVI-wait-104015.csv'));
  });

  it('ft_Y_27 only a page on this computer may write', () => {
    expect(localHost('127.0.0.1:4173')).toBe(true);
    expect(localHost('evil.example:4173')).toBe(false);
    expect(localHost(undefined)).toBe(false);
  });

  it('ft_Y_27 a posted session is written and numbered; a foreign host or a GET is refused; other paths pass on', () => {
    const { files, io } = fakeIo();
    const q = '?day=1999-12-13&piece=a&profile=P&mode=wait&time=1';
    expect(call(io, 'POST', `/__pianor/log${q}`, '127.0.0.1:4173', 'x,y').code).toBe(204);
    expect(call(io, 'POST', `/__pianor/log${q}`, '127.0.0.1:4173', 'z').code).toBe(204);
    expect([...files.keys()].map((f) => f.slice(f.lastIndexOf('0')))).toHaveLength(2);
    expect(call(io, 'POST', `/__pianor/log${q}`, 'evil.example', 'x').code).toBe(403);
    expect(call(io, 'GET', '/__pianor/log', '127.0.0.1:4173', '').code).toBe(405);
    expect(call(io, 'GET', '/other', '127.0.0.1:4173', '').nexted).toBe(true);
    expect(files.size).toBe(2);
  });

  it('ft_Y_27 keeps the newest days only', () => {
    const { files, io } = fakeIo();
    for (let i = 0; i < LOG_KEEP + 5; i++) call(io, 'POST', `/__pianor/log?day=1999-12-${String(1 + Math.floor(i / 50)).padStart(2, '0')}&piece=p`, '127.0.0.1:1', 'x');
    expect(files.size).toBeLessThanOrEqual(LOG_KEEP);
  });

  it('ft_1_63.AC9 keeps each posted System config record as a file, the newest 50, and refuses one that is not JSON', () => {
    const { files, io } = fakeIo();
    let clock = Date.UTC(2000, 0, 1);
    const post = (body: string) => {
      const handler = logHandler(io, () => new Date(clock++ * 1));
      const listeners: Record<string, (c?: Buffer) => void> = {};
      const out = { code: 0, ended: false };
      handler({ method: 'POST', url: CONFIG_API, headers: { host: '127.0.0.1:5173' }, on: (e: string, f: (c?: Buffer) => void) => void (listeners[e] = f), destroy: () => undefined } as never,
        { get writableEnded() { return out.ended; }, set statusCode(c: number) { out.code = c; }, end: () => void (out.ended = true) } as never, () => undefined);
      listeners['data']?.(Buffer.from(body));
      listeners['end']?.();
      return out.code;
    };
    expect(post('{"schemaVersion":1}')).toBe(204);
    expect([...files.keys()][0]).toMatch(/^system-config[/\\]2000-01-01T00-00-00-000Z\.json$/);
    expect(post('{')).toBe(400);
    for (let i = 0; i < CONFIG_KEEP + 3; i++) post(`{"n":${i}}`);
    expect(io.list('system-config')).toHaveLength(CONFIG_KEEP);
    expect(call(io, 'POST', CONFIG_API, 'evil.example', '{}').code).toBe(403);
  });
});

describe('the generator workbench\'s marks (ft_1_69 rule 6)', () => {
  it('ft_1_69.AC3 a posted mark is one line appended to the day\'s file; a broken line or a foreign host is refused', () => {
    const { files, io } = fakeIo();
    const handler = (body: string, host = '127.0.0.1:5173') => call(io, 'POST', MARKS_API, host, body).code;
    expect(handler('{"pairId":"made-a","mark":"fine"}')).toBe(204);
    expect(handler('{"pairId":"made-b","mark":"refuse"}')).toBe(204);
    expect(handler('[1]')).toBe(400);
    expect(handler('{')).toBe(400);
    expect(handler('{}', 'evil.example')).toBe(403);
    const [file, text] = [...files.entries()][0]!;
    expect(file).toMatch(/^generator-marks[\\/]\d{4}-\d{2}-\d{2}\.jsonl$/);
    expect(text.trim().split('\n').map((l) => (JSON.parse(l) as { pairId: string }).pairId)).toEqual(['made-a', 'made-b']);
  });
});

describe('the logs folder on disk', () => {
  it('writes a log into a day folder that does not exist yet, making it first', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pianor-logs-'));
    try {
      const io = nodeLogIo(join(dir, 'logs'));
      io.write(join('playlogs', '2000-01-02', 'a.csv'), 'x');
      expect(readFileSync(join(dir, 'logs', 'playlogs', '2000-01-02', 'a.csv'), 'utf8')).toBe('x');
      expect(io.list(join('playlogs', '2000-01-02'))).toEqual(['a.csv']);
      io.append(join('generator-marks', '2000-01-02.jsonl'), 'a\n');
      io.append(join('generator-marks', '2000-01-02.jsonl'), 'b\n');
      expect(readFileSync(join(dir, 'logs', 'generator-marks', '2000-01-02.jsonl'), 'utf8')).toBe('a\nb\n');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
