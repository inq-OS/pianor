/**
 * `tsx tools/e2e/grow-cli.ts`: adds 24 pieces and 2 characters nobody knows to `content/` of this checkout, so that a run of the
 * browser tests shows which of them count on who and what is there today (docs/testing.md section 10). For a throwaway
 * checkout only: `git clean -fd content` takes them out again. The rules are in `grow.ts`.
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { grownCharacters, grownPieces, type Json } from './grow.ts';

const read = (path: string): Json => JSON.parse(readFileSync(path, 'utf8')) as Json;
const write = (path: string, data: Json): void => writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);

const pieces = 'content/pieces';
const metas = readdirSync(pieces, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('grown-')).map((d) => read(join(pieces, d.name, 'piece.meta.json')));
for (const { from, meta } of grownPieces(metas, 24)) {
  const dir = join(pieces, String(meta['id']));
  mkdirSync(dir, { recursive: true });
  copyFileSync(join(pieces, from, 'piece.abc'), join(dir, 'piece.abc'));
  write(join(dir, 'piece.meta.json'), meta);
}
for (const character of grownCharacters(read('content/characters/accordionist.json'))) write(`content/characters/${String(character['id'])}.json`, character);
console.log('24 pieces and 2 characters added to content/ (take them out: git clean -fd content)');
