import { resolveConfig } from 'vite';
import { expect, it } from 'vitest';
import { DENIED_FILES } from './viteDeny.ts';

it('the dev server denies every file Vite denies by default, and the private folder', async () => {
  const defaults = (await resolveConfig({ configFile: false }, 'serve')).server.fs.deny;
  expect(DENIED_FILES).toEqual(expect.arrayContaining([...defaults, '**/private/**']));
});

it('both dev servers, the game and the audio import, use that list', async () => {
  for (const configFile of ['vite.config.ts', 'tools/audio-import/vite.config.ts']) {
    expect((await resolveConfig({ configFile }, 'serve')).server.fs.deny, configFile).toEqual(DENIED_FILES);
  }
});
