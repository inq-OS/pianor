/**
 * The labelled set a command line names: `<manifest.json>` (our neutral manifest), `--cipi <index.json>` (CIPI's own
 * index) or `--mikrokosmos <folder>` (the private graded collection's own folder, `mikrokosmos.ts`). Shared by
 * `train-cli.ts`, `fit-grades-cli.ts` and `bench-cli.ts`; paths in the set are relative to the folder of that file.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { cipiManifest } from './cipi';
import { mikrokosmosManifest } from './mikrokosmos';
import { readManifest, type Manifest } from './labelledSet';

export type SetArgs = { ok: true; manifest: Manifest; baseDir: string; skipped: { id: string; reason: string }[] } | { ok: false; error: string };

export function setFromArgs(args: readonly string[]): SetArgs {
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
