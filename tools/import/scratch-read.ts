// scratch only, never merged: read every scratch-*.png picture with Audiveris and keep the MusicXML
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { recognise } from './audiveris.ts';
const [dir, out] = process.argv.slice(2);
for (const f of readdirSync(dir!).filter((x) => x.startsWith('scratch-') && x.endsWith('.png'))) {
  const run = await recognise(join(dir!, f), join(out!, f.replace('.png', '')), () => undefined, () => undefined);
  console.log(f, run.ok ? (run.scores ?? [run.score]).join(' ') : run.reason);
}
