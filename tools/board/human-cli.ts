/**
 * `npm run human:board [-- --out <file.html>] [-- --clips <folder>]`: write the board of what waits on the maintainer
 * (`humanBoard.ts`) to `test-logs/board/human.html`, the page published as a private Artifact, and say what no longer
 * holds in the two docs behind its first pages. With `--clips`, the folder of the project's files, the sounds it plays
 * are copied beside it under the names they are published by.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { strings } from '../../src/core/text/strings';
import { stringsEt } from '../../src/core/text/strings.et';
import { clipName, collectItems, GROUPS, renderHumanBoard } from './humanBoard';
import { lineGroupsOf, linesToRead, sittingOf, staleIn, type Line } from './sitting';

const args = process.argv.slice(2);
const option = (name: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const out = option('--out') ?? 'test-logs/board/human.html';
const clips = option('--clips');

const titles = (file: string): Line[] => (JSON.parse(readFileSync(file, 'utf-8')) as { songs: { id: string; title: string; titles: { et: string } }[] }).songs
  .map((s) => ({ key: `title.${s.id}`, en: s.title, et: s.titles.et }));
const items = collectItems('.');
const parts = sittingOf(readFileSync('docs/hardware-test-checklist.md', 'utf-8'));
const groups = linesToRead(lineGroupsOf(readFileSync('docs/estonian-to-read.md', 'utf-8')), strings, stringsEt, titles);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, renderHumanBoard(items, 'https://github.com/inq-OS/pianor', { parts, groups }));
if (clips) {
  mkdirSync(join(dirname(out), 'audio'), { recursive: true });
  for (const { file } of parts.flatMap((p) => p.steps).flatMap((s) => s.sounds)) copyFileSync(join(clips, file), join(dirname(out), clipName(file)));
}
for (const p of parts) console.log(`${String(p.steps.length).padStart(4)}  ${p.title}`);
console.log(`${String(groups.reduce((n, g) => n + g.lines.length, 0)).padStart(4)}  Estonian lines`);
for (const g of GROUPS) {
  const n = items.filter((it) => it.group === g.id).length;
  if (n > 0) console.log(`${String(n).padStart(4)}  ${g.title} (tags)`);
}
console.log(`wrote ${out}: ${items.length} tag(s)`);
for (const s of staleIn(parts, groups, items)) console.log(`  stale: ${s}`);
