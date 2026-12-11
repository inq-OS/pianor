/**
 * The labelled set a command line names: `<manifest.json>` (our neutral manifest), `--books <pieces folder>` (the old
 * teaching books in content, by their number), `--cipi <index.json>` (CIPI's own
 * index) or `--mikrokosmos <folder>` (the private graded collection's own folder, `mikrokosmos.ts`). Shared by
 * `train-cli.ts`, `fit-grades-cli.ts` and `bench-cli.ts`; paths in the set are relative to the folder of that file.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { cipiManifest } from './cipi';
import { mikrokosmosManifest } from './mikrokosmos';
import { booksManifest } from './pairFit';
import { readManifest, type Manifest } from './labelledSet';

export type SetArgs = { ok: true; manifest: Manifest; baseDir: string; skipped: { id: string; reason: string }[] } | { ok: false; error: string };

export function setFromArgs(args: readonly string[]): SetArgs {
  if (args[0] === '--books') {
    // the old teaching books in a folder (content/corpus, content/pieces): the pieces whose meta names a book, by their number
    const dir = args[1] ?? '';
    if (!dir || !existsSync(dir)) return { ok: false, error: dir ? `no such folder: ${dir}` : 'no set named' };
    // a piece's folder holds its meta; a book's folder (the corpus, content/corpus/<book>) holds piece folders
    const pieceIn = (path: string) => existsSync(join(dir, path, 'piece.meta.json'));
    const paths = readdirSync(dir).flatMap((f) => {
      if (pieceIn(f)) return [f];
      return statSync(join(dir, f)).isDirectory() ? readdirSync(join(dir, f)).map((g) => `${f}/${g}`).filter(pieceIn) : [];
    });
    // a typed piece is read as its folder, an open score file kept in the corpus (core_08 rule 20) as that file
    const scoreOf = (path: string) => (existsSync(join(dir, path, 'piece.abc')) || !existsSync(join(dir, path, 'score.chart.json')) ? path : `${path}/score.chart.json`);
    const metas = paths.map((path) => ({ ...(JSON.parse(readFileSync(join(dir, path, 'piece.meta.json'), 'utf-8')) as { id: string; generator: { params?: Record<string, unknown> } }), path: scoreOf(path) }));
    return { ok: true, manifest: booksManifest(metas), baseDir: dir, skipped: [] };
  }
  if (args[0] === '--mikrokosmos') {
    const dir = args[1] ?? '';
    const order = join(dir, 'metadata', 'bartok_mikrokosmos.json');
    if (!dir || !existsSync(order)) return { ok: false, error: dir ? `no such file: ${order}` : 'no set named' };
    const scores = existsSync(join(dir, 'musicxml')) ? readdirSync(join(dir, 'musicxml')) : [];
    const fromFolder = mikrokosmosManifest(JSON.parse(readFileSync(order, 'utf-8')) as Record<string, number>, scores);
    return { ok: true, manifest: fromFolder.manifest, baseDir: dir, skipped: fromFolder.skipped };
  }
  const cipi = args[0] === '--cipi';
  const path = (cipi ? args[1] : args[0]) ?? '';
  if (!path || !existsSync(path)) return { ok: false, error: path ? `no such file: ${path}` : 'no set named' };
  if (!cipi) return { ok: true, manifest: readManifest(path), baseDir: dirname(path), skipped: [] };
  const fromIndex = cipiManifest(JSON.parse(readFileSync(path, 'utf-8')));
  return { ok: true, manifest: fromIndex.manifest, baseDir: dirname(path), skipped: fromIndex.skipped };
}
