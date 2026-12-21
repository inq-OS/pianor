import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MADE_DRAFT_ID } from '../../src/core/templates/bench';
import { DRAFT_ID, MADE_DRAFT_API, madeDraftHandler, writeMadeDraft } from './madeDraftApi';

const ABC = 'X:1\nT:made-a-1-00000000\nM:4/4\nL:1/4\nQ:1/4=72\nK:C\nC D E F | G F E D | C2 D2 | C4 |]\n';
const meta = (patch: Record<string, unknown> = {}) => JSON.stringify({
  id: 'made-a-1-00000000', title: 'made-a-1-00000000', level: 1, status: 'draft', hands: ['RH'], styles: ['exercise'], tags: [],
  phrases: [{ name: 'question', bars: [1, 2] }, { name: 'answer', bars: [3, 4] }],
  source: 'made by the Pianor phrase generator (seed a); original', license: 'CC0-1.0', generator: { kind: 'phrase-pair', seed: 'a' }, ...patch,
});

function call(dir: string | null, method: string, host: string, body: string, url = MADE_DRAFT_API) {
  const listeners: Record<string, (c?: Buffer) => void> = {};
  const req = { method, url, headers: { host }, on: (e: string, f: (c?: Buffer) => void) => void (listeners[e] = f) };
  const out = { code: 0, body: '', nexted: false };
  const res = { set statusCode(c: number) { out.code = c; }, setHeader: () => undefined, end: (b: string) => void (out.body = b) };
  madeDraftHandler(dir)(req as never, res as never, () => void (out.nexted = true));
  listeners['data']?.(Buffer.from(body));
  listeners['end']?.();
  return out;
}

describe("the workbench's drafts in the private pieces folder (ft_1_69 rule 7)", () => {
  it('ft_1_69.AC5 writes a compiling CC0 draft once, and refuses anything else', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pianor-made-'));
    try {
      const body = { id: 'made-a-1-00000000', abc: ABC, meta: meta() };
      expect(writeMadeDraft(dir, body)).toEqual({ code: 200, answer: { ok: true, id: body.id, added: true } });
      expect(readFileSync(join(dir, body.id, 'piece.abc'), 'utf8')).toBe(ABC);
      expect(JSON.parse(readFileSync(join(dir, body.id, 'piece.meta.json'), 'utf8'))).toMatchObject({ status: 'draft' });
      expect(writeMadeDraft(dir, body).answer).toEqual({ ok: true, id: body.id, added: false });
      expect(writeMadeDraft(dir, { ...body, id: '../escape' }).code).toBe(400);
      expect(writeMadeDraft(dir, { ...body, id: 'made-b-1', meta: meta({ id: 'made-b-1' }) , abc: ABC }).code).toBe(200);
      expect(writeMadeDraft(dir, { ...body, id: 'made-c-1', meta: meta({ id: 'made-c-1', status: 'approved' }) }).code).toBe(422);
      expect(writeMadeDraft(dir, { ...body, id: 'made-d-1', meta: meta({ id: 'made-d-1', license: 'NaN' }) }).code).toBe(422);
      expect(writeMadeDraft(dir, { ...body, id: 'made-e-1', meta: meta({ id: 'made-e-1' }), abc: 'not abc' }).code).toBe(422);
      expect(writeMadeDraft(dir, { ...body, meta: '{' }).code).toBe(400);
      expect(writeMadeDraft(dir, null).code).toBe(400);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('holds the same ids as the workbench writes', () => {
    expect(DRAFT_ID.source).toBe(MADE_DRAFT_ID.source);
  });

  it('answers only a POST from this computer, and passes other paths on', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pianor-made-'));
    try {
      const body = JSON.stringify({ id: 'made-a-1-00000000', abc: ABC, meta: meta() });
      expect(JSON.parse(call(dir, 'POST', '127.0.0.1:5173', body).body)).toMatchObject({ ok: true, added: true });
      expect(call(dir, 'POST', 'evil.example', body).code).toBe(403);
      expect(call(dir, 'GET', '127.0.0.1:5173', '').code).toBe(405);
      // a refusal from this computer is answered 200 with its reason, so the game's page logs no error
      for (const [d, b] of [[dir, '{'], [dir, 'x'.repeat(70 * 1024)], [null, body], [dir, '{"id":"../x"}']] as const) {
        const out = call(d, 'POST', '127.0.0.1:5173', b);
        expect(out.code).toBe(200);
        expect(JSON.parse(out.body)).toMatchObject({ ok: false });
      }
      expect(call(dir, 'POST', '127.0.0.1:5173', body, '/other').nexted).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
