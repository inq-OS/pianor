import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..');

/** Folders whose code makes sounds or presses keys itself: they write a velocity, they never judge one. */
const MAKERS = ['src/core/sound', 'src/core/autoplay', 'src/core/velocity', 'src/game/preview'];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return name.endsWith('.ts') && !name.endsWith('.test.ts') ? [path] : [];
  });
}

describe('rules read loudness, never the raw velocity (core_23, d367)', () => {
  it('core_23.AC5 every rule and screen reads the velocity of a key only to tell a press from a release', () => {
    const misuse: string[] = [];
    for (const path of [...files(join(ROOT, 'src/core')), ...files(join(ROOT, 'src/game'))]) {
      const file = relative(ROOT, path).replaceAll('\\', '/');
      if (MAKERS.some((dir) => file.startsWith(`${dir}/`))) continue;
      readFileSync(path, 'utf8').split('\n').forEach((line, i) => {
        for (const match of line.matchAll(/\.velocity\b(?!\s*(===|!==|>|<=)\s*0\b)/g)) misuse.push(`${file}:${i + 1}: ${match.input.trim()}`);
      });
    }
    expect(misuse).toEqual([]);
  });
});
