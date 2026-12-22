import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { DENIED_FILES } from '../viteDeny.ts';

/**
 * The audio import utility (ft_Y_23, experimental) is a program of its own beside the game: `npm run audio-import` serves one
 * page that reads a recording to an own piece file, which the piece maker's Import then opens. The game's code and bundle hold
 * none of it (the reading engine alone is 15 MB, d068: never hosted, so nothing here is built for release). Its own port, so a
 * running `npm run dev` is never mixed up with it.
 */
export const AUDIO_IMPORT_PORT = 5191;
const here = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: here,
  // the page imports the pure core and the model from src/, and the runtime from node_modules
  server: { port: AUDIO_IMPORT_PORT, strictPort: true, fs: { allow: [resolve(here, '../..')], deny: DENIED_FILES } },
});
