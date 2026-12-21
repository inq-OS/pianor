/**
 * The generator workbench's "add to the book" (ft_1_69 rule 7): `POST /__pianor/made-draft` with a made pair's files
 * (`madeDraft`) writes them as a piece folder in the machine's own `private/pieces/`, which the game reads as a draft for the
 * book's Drafts bookmark. Only a page on this computer, of the same host, may write; only a draft under a CC0 licence that
 * compiles, under a `made-` id, is written, and an existing folder is never overwritten. The dev server shows it after the
 * page next loads, `start:local` after its next start (the pieces are read when the game is built).
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { compilePiece } from '../../src/core/piece/compile.ts';

export const MADE_DRAFT_API = '/__pianor/made-draft';
const MAX_BODY = 64 * 1024;
/** `MADE_DRAFT_ID` of the workbench (src/core/templates/bench.ts), kept here so the Vite config never loads the generator. */
export const DRAFT_ID = /^made-[a-z0-9-]{1,100}$/;

export type MadeDraftAnswer = { ok: true; id: string; added: boolean } | { ok: false; message: string };

/** Writes the draft's folder, or says why not; `added` false when the folder was there already. */
export function writeMadeDraft(privateDir: string, body: unknown): { code: number; answer: MadeDraftAnswer } {
  const refuse = (code: number, message: string) => ({ code, answer: { ok: false as const, message } });
  if (typeof body !== 'object' || body === null) return refuse(400, 'send { id, abc, meta }');
  const { id, abc, meta } = body as Record<string, unknown>;
  if (typeof id !== 'string' || !DRAFT_ID.test(id) || typeof abc !== 'string' || typeof meta !== 'string') return refuse(400, 'send { id, abc, meta }');
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(meta) as Record<string, unknown>;
  } catch {
    return refuse(400, 'the meta is not JSON');
  }
  if (parsed['id'] !== id || parsed['status'] !== 'draft' || parsed['license'] !== 'CC0-1.0') return refuse(422, 'only a draft of the generator, licence CC0, under its own id');
  const compiled = compilePiece({ abc, meta });
  if (!compiled.chart) return refuse(422, compiled.diagnostics.map((d) => d.message).join('; ') || 'it does not compile');
  const folder = join(privateDir, id);
  if (existsSync(folder)) return { code: 200, answer: { ok: true, id, added: false } };
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'piece.abc'), abc);
  writeFileSync(join(folder, 'piece.meta.json'), meta);
  return { code: 200, answer: { ok: true, id, added: true } };
}

/** The handler, mounted beside the preview tool's on the dev server and `start:local`'s; none when the machine has no private folder. */
export function madeDraftHandler(privateDir: string | null): (req: IncomingMessage, res: ServerResponse, next: () => void) => void {
  return (req, res, next) => {
    if ((req.url ?? '').split('?')[0] !== MADE_DRAFT_API) return next();
    const send = (code: number, answer: MadeDraftAnswer) => {
      res.statusCode = code;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(answer));
    };
    if (req.method !== 'POST') return send(405, { ok: false, message: 'use POST' });
    if (!/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(req.headers.host ?? '')) return send(403, { ok: false, message: 'only this computer' });
    const origin = req.headers.origin;
    if (origin !== undefined) {
      let same: boolean;
      try { same = new URL(origin).host === req.headers.host; } catch { same = false; }
      if (!same) return send(403, { ok: false, message: 'this request comes from another site' });
    }
    // from here on every answer is 200 with its result, as the game's approval is (previewApi.ts): a refusal is no page error
    if (privateDir === null) return send(200, { ok: false, message: 'this game has no private pieces folder' });
    let body = '';
    let tooLong = false;
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString('utf-8');
      if (body.length > MAX_BODY) tooLong = true;
    });
    req.on('end', () => {
      if (tooLong) return send(200, { ok: false, message: 'the request is too long' });
      let parsed: unknown;
      try { parsed = JSON.parse(body); } catch { return send(200, { ok: false, message: 'the body is not valid JSON' }); }
      send(200, writeMadeDraft(privateDir, parsed).answer);
    });
  };
}
