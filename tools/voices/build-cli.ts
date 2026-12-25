/**
 * `npm run voices:build [-- --check]`: builds the lines every tunebook of content/voices gives its character to hum (ft_1_82), its ballads to play alone, and the voice pack of each voice a character asks in (ft_1_70 rule 3). `--check` writes nothing and fails on a stale file.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { loadRepository } from '../analysis/madePairSheet';
import { buildBallads, buildSayings, buildVoices } from './build';
import { askingIds, voiceIds, voiceTunes, VOICES_DIR } from './files';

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
for (const [id, tunes] of sets) {
  const sayings = buildSayings(id, tunes);
  put(`${VOICES_DIR}/${id}/sayings.json`, sayings);
  const ballads = buildBallads(id, tunes);
  if (ballads) put(`${VOICES_DIR}/${id}/ballads.json`, ballads);
  console.log(`${id}: ${tunes.length} tunes, ${sayings.lines.length} lines`);
}
for (const pack of buildVoices(new Map(askingIds().map((id) => [id, sets.get(id)!])), loadRepository('content/templates'))) {
  put(`${VOICES_DIR}/${pack.id}.json`, pack);
  const colours = Object.entries(pack.colours).map(([c, n]) => `${c} ${n}`).join(', ');
  console.log(`${pack.id} asks: ${pack.cells.length} rhythm cells, ${pack.figures.length} figures, ${pack.beatFigures.length} beat figures, ${pack.forms.length} forms, ${pack.cadences.length} cadences; ${colours}`);
}
if (stale) process.exit(1);
