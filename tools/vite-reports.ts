/**
 * The bug reports made in the game, as files (ft_1_16): the page posts each one to the game's own server (the dev server and
 * `start:local`), which keeps it in `logs/reports/<id>/` of the folder it runs from (gitignored): `report.md` to read,
 * `report.json`, `picture.png`, `marked.png` and `log.txt`. Nothing leaves the computer. Loopback only. None is ever pruned: a
 * report is somebody's note.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { localHost } from './vite-logs.ts';

export const REPORT_API = '/__pianor/report';
/** Two pictures of a full screen are a few MB. */
const REPORT_MAX_BYTES = 40 * 1024 * 1024;
/** As `reportId` makes it (`src/core/report/playReport.ts`): a day, a time and a screen, so no path. */
const REPORT_ID = /^\d{4}-\d{2}-\d{2}-\d{6}-[\w-]{1,60}$/;
const PNG = 'data:image/png;base64,';

/** The files of a posted report, or null when it is none. */
export function reportFiles(posted: unknown): { id: string; files: Record<string, string | Buffer> } | null {
  if (typeof posted !== 'object' || posted === null) return null;
  const { report, page, log, picture, marked } = posted as Record<string, unknown>;
  const id = typeof report === 'object' && report !== null ? (report as Record<string, unknown>)['id'] : undefined;
  if (typeof id !== 'string' || !REPORT_ID.test(id) || typeof page !== 'string') return null;
  const files: Record<string, string | Buffer> = { 'report.json': JSON.stringify(report, null, 2), 'report.md': page };
  if (typeof log === 'string') files['log.txt'] = log;
  for (const [name, data] of [['picture.png', picture], ['marked.png', marked]] as const) {
    if (typeof data === 'string' && data.startsWith(PNG)) files[name] = Buffer.from(data.slice(PNG.length), 'base64');
  }
  return { id, files };
}

/** `dir` holds a folder for each report. */
export function reportHandler(dir: string) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname !== REPORT_API) return next();
    const answer = (code: number, type?: string, body?: string | Buffer) => {
      res.statusCode = code;
      if (type) res.setHeader('content-type', type);
      res.setHeader('cache-control', 'no-store');
      res.end(body);
    };
    // only the game's own page on this computer: no other site a browser has open may write, read or delete one
    const site = req.headers['sec-fetch-site'];
    if (!localHost(req.headers.host) || (site !== undefined && site !== 'same-origin')) return answer(403);
    const id = url.searchParams.get('id');
    if (id !== null && !REPORT_ID.test(id)) return answer(400);
    try {
      if (req.method === 'GET' && id === null) {
        const all = existsSync(dir) ? readdirSync(dir).filter((name) => REPORT_ID.test(name)).sort().reverse() : [];
        return answer(200, 'application/json', JSON.stringify(all));
      }
      if (req.method === 'GET') {
        const picture = url.searchParams.has('picture'), file = join(dir, id!, picture ? 'picture.png' : 'report.json');
        return existsSync(file) ? answer(200, picture ? 'image/png' : 'application/json', readFileSync(file)) : answer(404);
      }
      if (req.method === 'DELETE' && id !== null) {
        rmSync(join(dir, id), { recursive: true, force: true });
        return answer(204);
      }
    } catch {
      return answer(500);
    }
    if (req.method !== 'POST') return answer(405);
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > REPORT_MAX_BYTES) { answer(413); req.destroy(); } else chunks.push(c);
    });
    req.on('end', () => {
      if (res.writableEnded) return;
      try {
        const read = reportFiles(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        if (!read) return answer(400);
        mkdirSync(join(dir, read.id), { recursive: true });
        for (const [name, content] of Object.entries(read.files)) writeFileSync(join(dir, read.id, name), content);
        answer(204);
      } catch (error) {
        answer(error instanceof SyntaxError ? 400 : 500);
      }
    });
  };
}

/** `PIANOR_REPORTS` names another folder: a browser test's reports never stand among a person's. */
export function reportsPlugin(dir = process.env['PIANOR_REPORTS'] ?? join('logs', 'reports')): Plugin {
  return {
    name: 'pianor-reports',
    configureServer: (dev) => void dev.middlewares.use(reportHandler(dir)),
    configurePreviewServer: (preview) => void preview.middlewares.use(reportHandler(dir)),
  };
}
