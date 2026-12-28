import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..');

/**
 * Folders and files whose code makes sounds or presses keys itself (the backing's band too, ft_1_81, and its strokes under a tune on the island, ft_1_94, and friends who play together, ft_1_82, and a character playing its phrase, ft_1_82, and the notes a piano's setup sends it, ft_1_89), or draws the velocity the game plays at (the touch picture of
 * the System config page): they write or show a velocity, they never judge one.
 */
const MAKERS = ['src/core/sound', 'src/core/autoplay', 'src/core/velocity', 'src/core/backing', 'src/core/band/styleTune.ts', 'src/core/band/jam.ts', 'src/core/voices/playing.ts', 'src/game/preview', 'src/game/backing', 'src/game/band', 'src/game/PianoSetupScene.ts', 'src/core/system/touchPicture.ts'];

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
      if (MAKERS.some((maker) => file === maker || file.startsWith(`${maker}/`))) continue;
      readFileSync(path, 'utf8').split('\n').forEach((line, i) => {
        for (const match of line.matchAll(/\.velocity\b(?!\s*(===|!==|>|<=)\s*0\b)/g)) misuse.push(`${file}:${i + 1}: ${match.input.trim()}`);
      });
    }
    expect(misuse).toEqual([]);
  });
});
