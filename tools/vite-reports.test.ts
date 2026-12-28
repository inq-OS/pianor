import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { REPORT_API as PAGE_API } from '../src/io/report/reportDesk';
import { REPORT_API, reportHandler } from './vite-reports';

const ID = '1999-12-13-104015-practice';
const PNG = `data:image/png;base64,${Buffer.from('picture').toString('base64')}`;
let dir = '';
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'reports-')); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function call(method: string, query = '', body: unknown = '', headers: Record<string, string> = {}) {
  const listeners: Record<string, (c?: Buffer) => void> = {};
  const req = { method, url: `${REPORT_API}${query}`, headers: { host: '127.0.0.1:4173', ...headers }, on: (e: string, f: (c?: Buffer) => void) => void (listeners[e] = f), destroy: () => undefined };
  const out = { code: 0, ended: false, body: '' };
  const res = { get writableEnded() { return out.ended; }, set statusCode(c: number) { out.code = c; }, setHeader: () => undefined, end: (b?: string | Buffer) => { out.ended = true; out.body = String(b ?? ''); } };
  reportHandler(dir)(req as never, res as never, () => undefined);
  listeners['data']?.(Buffer.from(typeof body === 'string' ? body : JSON.stringify(body)));
  listeners['end']?.();
  return out;
}

describe('the bug reports the game\'s server keeps', () => {
  it('ft_1_16.AC5 a report is a folder to read: its page, its facts, the log and the pictures; a later save keeps what it does not bring', () => {
    expect(PAGE_API).toBe(REPORT_API);
    expect(call('POST', '', { report: { id: ID, text: '' }, page: 'one', log: 'l', picture: PNG }).code).toBe(204);
    expect(call('POST', '', { report: { id: ID, text: 'two' }, page: 'two', marked: PNG }).code).toBe(204);
    expect(readdirSync(join(dir, ID)).sort()).toEqual(['log.txt', 'marked.png', 'picture.png', 'report.json', 'report.md']);
    expect(readFileSync(join(dir, ID, 'report.md'), 'utf8')).toBe('two');
    expect(readFileSync(join(dir, ID, 'picture.png'), 'utf8')).toBe('picture');
  });

  it('ft_1_16.AC9 lists them, the newest first, reads one with its picture, and deletes one', () => {
    expect(call('GET').body).toBe('[]');
    for (const id of [ID, '1999-12-14-080000-menu']) call('POST', '', { report: { id }, page: '', picture: PNG });
    expect(JSON.parse(call('GET').body)).toEqual(['1999-12-14-080000-menu', ID]);
    expect(JSON.parse(call('GET', `?id=${ID}`).body)).toEqual({ id: ID });
    expect(call('GET', `?id=${ID}&picture=1`).body).toBe('picture');
    expect(call('DELETE', `?id=${ID}`).code).toBe(204);
    expect(existsSync(join(dir, ID))).toBe(false);
    expect(call('GET', `?id=${ID}`).code).toBe(404);
  });

  it('ft_1_16.AC2 answers only the game\'s own page on this computer, and no name of a folder leads out of its own', () => {
    const post = { report: { id: ID }, page: '' };
    expect(call('POST', '', post, { host: 'evil.example' }).code).toBe(403);
    expect(call('POST', '', post, { 'sec-fetch-site': 'cross-site' }).code).toBe(403);
    expect(call('POST', '', post, { 'sec-fetch-site': 'same-origin' }).code).toBe(204);
    expect(call('POST', '', { report: { id: `../${ID}` }, page: '' }).code).toBe(400);
    expect(call('DELETE', '?id=..').code).toBe(400);
    expect(call('POST', '', '{').code).toBe(400);
    expect(call('PUT').code).toBe(405);
  });
});
