/**
 * `npm run voices:build [-- --check]`: builds every voice pack of content/voices from its tunebook (ft_1_70 rule 3). `--check` writes nothing and fails on a stale pack.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { loadRepository } from '../analysis/madePairSheet';
import { buildVoices } from './build';
import { voiceIds, voiceTunes, VOICES_DIR } from './files';

let stale = false;
for (const pack of buildVoices(new Map(voiceIds().map((id) => [id, voiceTunes(id)])), loadRepository('content/templates'))) {
  const { id } = pack;
  const text = `${JSON.stringify(pack)}\n`;
  const path = `${VOICES_DIR}/${id}.json`;
  if (!process.argv.includes('--check')) writeFileSync(path, text);
  else if (!existsSync(path) || readFileSync(path, 'utf8') !== text) {
    console.error(`${path} is not what its tunes give: run npm run voices:build`);
    stale = true;
  }
  const colours = Object.entries(pack.colours).map(([c, n]) => `${c} ${n}`).join(', ');
  console.log(`${id}: ${pack.set.length} tunes, ${pack.cells.length} rhythm cells, ${pack.figures.length} figures, ${pack.beatFigures.length} beat figures, ${pack.forms.length} forms, ${pack.cadences.length} cadences; ${colours}`);
}
if (stale) process.exit(1);
