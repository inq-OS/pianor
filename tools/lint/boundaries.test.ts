import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

/* The lint boundary of src/core, run through ESLint itself on made-up files at real paths (eslint.config.js). */
const eslint = new ESLint({ cwd: process.cwd() });
const rules = async (filePath: string, code: string): Promise<string[]> => {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).map((m) => m.ruleId ?? 'parse');
};

describe('the lint boundary of src/core', () => {
  it('ft_0_00.AC3 fails a forbidden import in src/core, and lets the same import through in src/game', async () => {
    const code = "import Phaser from 'phaser';\nexport const scene = Phaser;\n";
    expect(await rules('src/core/judge/boundaryProbe.ts', code)).toContain('no-restricted-imports');
    expect(await rules('src/game/boundaryProbe.ts', code)).not.toContain('no-restricted-imports');
  }, 60_000);

  it('keeps the painters free of Phaser, the DOM and io: the build runs them in Node', async () => {
    for (const folder of ['src/game/ui/pixel/paint', 'src/game/ui/pixel/keri', 'src/game/ui/pixel/keri/kit', 'src/core/layout']) {
      expect(await rules(`${folder}/boundaryProbe.ts`, "import Phaser from 'phaser';\nexport const scene = Phaser;\n"), folder).toContain('no-restricted-imports');
      expect(await rules(`${folder}/boundaryProbe.ts`, 'export const w = document.title;\n'), folder).toContain('no-restricted-globals');
    }
    expect(await rules('src/game/ui/pixel/keri/boundaryProbe.ts', "import { x } from '../paint/painter';\nexport const y = x;\n")).toEqual([]);
  }, 60_000);

  it('ft_0_02.AC1 keeps the chart model free of the DOM', async () => {
    expect(await rules('src/core/chart/boundaryProbe.ts', 'export const w = document.title;\n')).toContain('no-restricted-globals');
  }, 60_000);

  it('ft_0_08.AC3 keeps the judge free of UI and io code', async () => {
    expect(await rules('src/core/judge/boundaryProbe.ts', "import { x } from '../../io/keyboard';\nexport const y = x;\n")).toContain('no-restricted-imports');
    expect(await rules('src/core/judge/boundaryProbe.ts', "import { x } from '../../game/scenes';\nexport const y = x;\n")).toContain('no-restricted-imports');
  }, 60_000);

  it('core_22.AC3 lets src/core/concepts import neither difficulty nor templates, difficulty not templates, and the rest of core reach each only by its door', async () => {
    const probe = (from: string) => `import { x } from '${from}';\nexport const y = x;\n`;
    expect(await rules('src/core/concepts/boundaryProbe.ts', probe('../difficulty'))).toContain('no-restricted-imports');
    expect(await rules('src/core/concepts/boundaryProbe.ts', probe('../templates/index'))).toContain('no-restricted-imports');
    expect(await rules('src/core/progression/boundaryProbe.ts', probe('../difficulty/estimator'))).toContain('no-restricted-imports');
    expect(await rules('src/core/progression/boundaryProbe.ts', probe('../difficulty'))).not.toContain('no-restricted-imports');
    expect(await rules('src/core/concepts/boundaryProbe.ts', probe('../chart/pitch'))).not.toContain('no-restricted-imports');
    expect(await rules('src/core/concepts/boundaryProbe.ts', probe('phaser'))).toContain('no-restricted-imports');
    expect(await rules('src/core/difficulty/boundaryProbe.ts', probe('../concepts/ladder'))).toContain('no-restricted-imports');
    expect(await rules('src/core/difficulty/boundaryProbe.ts', probe('../concepts'))).not.toContain('no-restricted-imports');
    expect(await rules('src/core/difficulty/boundaryProbe.ts', probe('../concepts/index'))).not.toContain('no-restricted-imports');
    expect(await rules('src/core/difficulty/boundaryProbe.ts', probe('../templates'))).toContain('no-restricted-imports');
    expect(await rules('src/core/difficulty/boundaryProbe.ts', probe('phaser'))).toContain('no-restricted-imports');
  }, 60_000);

  it('core_21.AC5 lets the rest of core reach src/core/templates only by its door', async () => {
    const probe = (from: string) => `import { x } from '${from}';\nexport const y = x;\n`;
    expect(await rules('src/core/sight/boundaryProbe.ts', probe('../templates/shape'))).toContain('no-restricted-imports');
    expect(await rules('src/core/sight/boundaryProbe.ts', probe('../templates'))).not.toContain('no-restricted-imports');
    expect(await rules('src/core/templates/boundaryProbe.ts', probe('../concepts'))).not.toContain('no-restricted-imports');
  }, 60_000);

  it('core_19.AC1 lets the rest of core reach src/core/variation only by its door, and keeps concepts, difficulty and templates below it', async () => {
    const probe = (from: string) => `import { x } from '${from}';\nexport const y = x;\n`;
    expect(await rules('src/core/learn/boundaryProbe.ts', probe('../variation/contract'))).toContain('no-restricted-imports');
    expect(await rules('src/core/learn/boundaryProbe.ts', probe('../variation'))).not.toContain('no-restricted-imports');
    for (const below of ['concepts', 'difficulty', 'templates']) {
      expect(await rules(`src/core/${below}/boundaryProbe.ts`, probe('../variation'))).toContain('no-restricted-imports');
    }
    expect(await rules('src/core/variation/boundaryProbe.ts', probe('../templates/instantiate'))).toContain('no-restricted-imports');
    expect(await rules('src/core/variation/boundaryProbe.ts', probe('../templates'))).not.toContain('no-restricted-imports');
  }, 60_000);
});

describe('the lint rule for changing screens', () => {
  it('a screen is started and started over only through scenes.ts, never by a call of its own', async () => {
    for (const call of ["scene.scene.start('settings')", 'scene.scene.restart({})']) {
      const code = `export const move = (scene: { scene: { start(k: string): void; restart(d: object): void } }) => ${call};\n`;
      expect(await rules('src/game/screenProbe.ts', code), call).toEqual(['no-restricted-syntax']);
      expect(await rules('tests/e2e/screenProbe.ts', code), call).toEqual([]);
    }
  }, 60_000);
});

describe('the lint rule for page functions of the browser tests', () => {
  it('one that opens a screen is in braces, so the whole game is not copied out of the page with its answer', async () => {
    const probe = (body: string) => `export const open = (page: { evaluate(f: () => unknown): unknown }, game: { scene: { start(k: string): unknown } }) => page.evaluate(() => ${body});\n`;
    expect(await rules('tests/e2e/screenProbe.ts', probe("game.scene.start('menu')"))).toEqual(['no-restricted-syntax']);
    expect(await rules('tests/e2e/screenProbe.ts', probe("{ game.scene.start('menu'); }"))).toEqual([]);
  }, 60_000);
});
