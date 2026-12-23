/**
 * `npm run voices:build [-- --check]`: builds every voice pack of content/voices (ft_1_70 rule 3) and the lines its character hums (ft_1_82) from its tunebook. `--check` writes nothing and fails on a stale file.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { loadRepository } from '../analysis/madePairSheet';
import { buildSayings, buildVoices } from './build';
import { voiceIds, voiceTunes, VOICES_DIR } from './files';

let stale = false;
function put(path: string, content: unknown): void {
  const text = `${JSON.stringify(content)}\n`;
  if (!process.argv.includes('--check')) writeFileSync(path, text);
  else if (!existsSync(path) || readFileSync(path, 'utf8') !== text) {
    console.error(`${path} is not what its tunes give: run npm run voices:build`);
    stale = true;
  }
}

const sets = new Map(voiceIds().map((id) => [id, voiceTunes(id)]));
for (const pack of buildVoices(sets, loadRepository('content/templates'))) {
  const { id } = pack;
  const sayings = buildSayings(id, sets.get(id)!);
  put(`${VOICES_DIR}/${id}.json`, pack);
  put(`${VOICES_DIR}/${id}/sayings.json`, sayings);
  const colours = Object.entries(pack.colours).map(([c, n]) => `${c} ${n}`).join(', ');
  console.log(`${id}: ${pack.set.length} tunes, ${pack.cells.length} rhythm cells, ${pack.figures.length} figures, ${pack.beatFigures.length} beat figures, ${pack.forms.length} forms, ${pack.cadences.length} cadences, ${sayings.lines.length} lines; ${colours}`);
}
if (stale) process.exit(1);
