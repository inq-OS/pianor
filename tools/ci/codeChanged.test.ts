import { describe, expect, it } from 'vitest';
import { artChanged, codeChanged, musicChanged } from './codeChanged.ts';

describe('which CI steps a change needs (d090: the static checks and unit tests jobs)', () => {
  it('a run with no pull request (the daily check of main, a manual run) checks the code', () => {
    expect(codeChanged(null)).toBe(true);
  });

  it('a pull request that changes only docs and Markdown skips the code steps', () => {
    expect(codeChanged(['docs/testing.md', 'projects/10x-dev/README.md', 'CLAUDE.md'])).toBe(false);
    expect(codeChanged(['docs/art/sheet.png'])).toBe(false);
    expect(codeChanged([])).toBe(false);
  });

  it('any other file is code, Windows paths included', () => {
    expect(codeChanged(['docs/testing.md', 'src/core/clock.ts'])).toBe(true);
    expect(codeChanged(['.github/workflows/ci.yml'])).toBe(true);
    expect(codeChanged(['content\\pieces\\x\\piece.meta.json'])).toBe(true);
  });
});

describe('which pull requests run the auto-player check', () => {
  it('only a change to the playing and judging rules, pieces or the sweep does', () => {
    expect(musicChanged(['src/core/judge/judge.ts'])).toBe(true);
    expect(musicChanged(['content/pieces/x/piece.meta.json'])).toBe(true);
    expect(musicChanged(null)).toBe(true);
  });

  it('workflows, docs, screens and pictures do not', () => {
    expect(musicChanged(['.github/workflows/update-prs.yml', 'docs/commands.md', 'src/game/ui/pixel/toolArt.ts'])).toBe(false);
  });
});

describe('which pull requests run the art rules', () => {
  it('only a change to painters, layout, world content or art tools does', () => {
    expect(artChanged(['src/game/ui/pixel/paint/book.ts'])).toBe(true);
    expect(artChanged(['content/world/keri.json'])).toBe(true);
    expect(artChanged(null)).toBe(true);
  });

  it('workflows, docs and the judge do not', () => {
    expect(artChanged(['.github/workflows/ci.yml', 'docs/commands.md', 'src/core/judge/judge.ts', 'src/game/PracticeScene.ts', 'src/game/ui/sharp/x.ts'])).toBe(false);
  });
});
