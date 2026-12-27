import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { strings } from '../../src/core/text/strings.ts';
import { unusedStrings } from './unusedStrings.ts';

describe('unusedStrings', () => {
  it('reports a key nothing names, not one named in full or built from its start', () => {
    const code = ["t('menu.play')", 't(`mood.${mood}`)', "t('mode.' + id)"];
    expect(unusedStrings(['menu.play', 'menu.old', 'mood.calm', 'mode.wait'], code)).toEqual(['menu.old']);
  });

  it('a longer key does not keep a shorter one', () => {
    expect(unusedStrings(['home.list'], ["t('home.list.add')"])).toEqual(['home.list']);
  });

  it('every UI text is asked for somewhere in the game, the tools or the content', () => {
    const files = globSync(['src/**/*.{ts,html}', 'tools/**/*.ts', 'content/**/*.json', '*.html'], { cwd: process.cwd() })
      .filter((file) => !/\.test\.ts$/.test(file) && !/core[\\/]text[\\/]strings/.test(file));
    expect(unusedStrings(Object.keys(strings), files.map((file) => readFileSync(file, 'utf8'))), 'delete these from strings.ts and strings.et.ts, or use them').toEqual([]);
  });
});
