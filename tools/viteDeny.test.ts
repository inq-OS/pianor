import { resolveConfig } from 'vite';
import { expect, it } from 'vitest';
import { DENIED_FILES } from './viteDeny.ts';

it('the dev server denies every file Vite denies by default, and the private folder', async () => {
  const defaults = (await resolveConfig({ configFile: false }, 'serve')).server.fs.deny;
  expect(DENIED_FILES).toEqual(expect.arrayContaining([...defaults, '**/private/**']));
});
