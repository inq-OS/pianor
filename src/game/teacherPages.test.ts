import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** The code of each of the teacher's pages, its comments and imports left out. */
const PAGES = readdirSync(__dirname).filter((name) => /^Teacher\w*\.ts$/.test(name) && !name.endsWith('.test.ts')).map((name) => ({
  name,
  code: readFileSync(join(__dirname, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^import [\s\S]*?;$/gm, '').replace(/(^|\s)\/\/.*$/gm, ''),
}));

/** Words a person would read: a capitalised word, or two words with a space between (never an id such as `teacher.save`). */
const WORDS = /(?<![\w.])\p{Lu}\p{Ll}+(?![\w.])|\p{Ll}{2,} \p{Ll}{2,}/u;
const spoken = (code: string) => [...code.matchAll(/'([^'\n]*)'/g)].map((m) => m[1]!).filter((text) => WORDS.test(text));

describe("the teacher's pages (ft_1_26)", () => {
  it('ft_1_26.AC7 write every word through a string key', () => {
    expect(spoken("this.label(0, 0, 'Not saved'); t('teacher.save'); go('teacherStats')")).toEqual(['Not saved']);
    expect(PAGES.length).toBeGreaterThan(20);
    expect(PAGES.flatMap(({ name, code }) => spoken(code).map((text) => `${name}: ${text}`))).toEqual([]);
  });

  it('ft_1_26.AC7 have no strip actions, no settings on it and no bubble', () => {
    expect(PAGES.filter(({ code }) => /\b(openBubble|bubbleOptions|settingsItems|stripActions)\b/.test(code)).map(({ name }) => name)).toEqual([]);
  });
});
