import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { artChanged, codeChanged, musicChanged } from './codeChanged.ts';
import { artInputs, musicInputs } from './jobInputs.ts';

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
    expect(musicChanged(['src/core/judge/classify.ts'])).toBe(true);
    expect(musicChanged(['content/pieces/x/piece.meta.json'])).toBe(true);
    expect(musicChanged(['content\\corpus\\beyer-op101-01\\piece.abc'])).toBe(true);
    expect(musicChanged(['content/band/x/tune.abc'])).toBe(true);
    expect(musicChanged(['tools/analysis/autoplay-sweep-cli.ts'])).toBe(true);
    expect(musicChanged(['package-lock.json'])).toBe(true);
    expect(musicChanged(['tsconfig.json'])).toBe(true);
    expect(musicChanged(null)).toBe(true);
  });

  it('a core or content file the sweep never reads does not, nor the game\'s words', () => {
    expect(musicChanged(['src/core/errands/index.ts', 'src/core/text/strings.ts', 'src/core/text/strings.et.ts', 'content/story/trial.story', 'content/scenes/docks.json'])).toBe(false);
  });

  it('every import the sweep follows leads to a file', () => {
    const { files, content, lost } = musicInputs();
    expect(lost).toEqual([]);
    for (const file of ['src/core/judge/classify.ts', 'src/core/autoplay/index.ts', 'src/core/piece/compile.ts', 'tools/analysis/autoplayInputs.ts']) expect(files).toContain(file);
    for (const name of ['content/pieces', 'content/corpus', 'content/band', 'content/ladders']) expect(content).toContain(name);
  });

  it('workflows, docs, screens and pictures do not', () => {
    expect(musicChanged(['.github/workflows/update-prs.yml', 'docs/commands.md', 'src/game/ui/pixel/toolArt.ts'])).toBe(false);
  });
});

describe('which pull requests run the art rules', () => {
  it('only a change to a painter, what it paints from, world content or art tools does', () => {
    expect(artChanged(['src/game/ui/pixel/paint/noise.ts'])).toBe(true);
    expect(artChanged(['content/world/keri.json'])).toBe(true);
    expect(artChanged(['src/core/sky/skyPhase.ts'])).toBe(true);
    expect(artChanged(['tools/art/pictures.ts'])).toBe(true);
    for (const settings of ['vite.config.ts', 'tsconfig.json', 'src/core/text/language.ts']) expect(artChanged([settings])).toBe(true);
    expect(artChanged(null)).toBe(true);
  });

  it('every import the painters\' tests follow leads to a file, and each painted picture is among them', () => {
    const { files, lost } = artInputs();
    expect(lost).toEqual([]);
    for (const file of ['tools/art/pictureRules.test.ts', 'tools/keri-painters.ts', 'src/game/ui/pixel/palette.ts']) expect(files).toContain(file);
    expect([...files].filter((file) => file.endsWith('Picture.test.ts')).length).toBeGreaterThan(3);
  });

  it('workflows, docs and the judge do not', () => {
    expect(artChanged(['.github/workflows/ci.yml', 'docs/commands.md', 'src/core/judge/judge.ts', 'src/game/PracticeScene.ts', 'src/game/ui/sharp/x.ts', 'src/game/ui/pixel/PixelScene.ts', 'src/core/layout/bubble.ts'])).toBe(false);
  });
});

describe('the files the decision is made from', () => {
  it('a moved file counts under its old name too, so a piece taken out of a folder a job reads runs it', () => {
    expect(readFileSync('tools/ci/code-changed-cli.ts', 'utf8')).toContain("'--no-renames'");
  });
});
