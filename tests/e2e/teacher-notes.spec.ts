import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, sceneButton, sceneTexts, waitForScene } from './helpers';

/** The Notes page says where a note is missed (ft_1_26.AC14): its pieces and bars, each opening the piece at that bar. */

const shoot = async (page: Page, name: string) => {
  if (process.env.PREVIEW_DIR) await page.screenshot({ path: `${process.env.PREVIEW_DIR}/${name}.png` });
};

/** The active player missed F4 in two pieces (one of them also ten days ago), G4 in one, and C4 only in the trainer. */
async function missedNotes(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const context = window.__game.registry.get('context');
    await context.teacher.lock.check('pianor');
    const { profiles } = context;
    const now = Date.now(), day = 86_400_000;
    const bar = (pieceId: string, n: number, ago: number, ...missed: number[]) => ({
      at: new Date(now - ago + n * 1000).toISOString(), pieceId, bar: n, notes: 4, firstTry: 4 - missed.length, timing: null, mode: 'wait', tempoPercent: 100, section: null,
      misses: missed.map((midi, i) => ({ tick: i * 480, track: 'melody', midi })),
    });
    await profiles.recordBarPlays([
      bar('little-steps', 1, 10 * day, 65),
      bar('czerny-op599-02', 5, 90_000, 65, 65), bar('czerny-op599-02', 2, 80_000, 65),
      bar('little-steps', 0, 60_000, 65), bar('little-steps', 3, 50_000, 67),
    ]);
    const asked = (midi: number, right: number, missed: number) => [
      ...Array.from({ length: right }, () => ({ item: `note:${midi}`, firstTry: true, latencyMs: 900 })),
      ...Array.from({ length: missed }, () => ({ item: `note:${midi}`, firstTry: false })),
    ];
    await profiles.keepAnswers([...asked(65, 4, 5), ...asked(67, 6, 1), ...asked(60, 8, 1)], false);
    return profiles.profile.id as string;
  });
}

const buttons = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('teacherNotes').buttons as { options: { label: string } }[]).map((b) => b.options.label));

async function openNotes(page: Page, lang: 'en' | 'et' = 'en') {
  const errors = await openGame(page, '?device=virtual', lang);
  const player = await missedNotes(page);
  await page.evaluate((id) => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: object): void } }).scene.start('teacherNotes', { player: id }); }, player);
  await waitForScene(page, 'teacherNotes');
  await expect.poll(async () => (await sceneTexts(page, 'teacherNotes')).includes('F4')).toBe(true);
  return errors;
}

test.describe('where a note is missed, on the teacher\'s Notes page (ft_1_26.AC14)', () => {
  test('ft_1_26.AC14 a press on a note lists its pieces and bars, the most missed first, for the days read, and a second press the cards again', async ({ page }) => {
    const errors = await openNotes(page);
    await shoot(page, 'notes-1-cards');
    // a note missed only in the trainer has no place to open
    expect((await buttons(page)).filter((label) => label.startsWith('Where'))).toEqual(['Where F4 is missed', 'Where G4 is missed']);
    await clickButton(page, 'teacherNotes', await sceneButton(page, 'teacherNotes', 'Where F4 is missed'));
    const texts = await sceneTexts(page, 'teacherNotes');
    expect(texts).toEqual(expect.arrayContaining(['F4 is missed in', '6, 3', '1, 2']));
    expect(texts.indexOf('6, 3')).toBeLessThan(texts.indexOf('1, 2'));
    await shoot(page, 'notes-2-places');
    await clickButton(page, 'teacherNotes', await sceneButton(page, 'teacherNotes', '7 days'));
    expect(await sceneTexts(page, 'teacherNotes')).toEqual(expect.arrayContaining(['6, 3', '1']));
    await clickButton(page, 'teacherNotes', await sceneButton(page, 'teacherNotes', 'Where F4 is missed'));
    expect(await buttons(page)).toContain('Empty');
    expectNoErrors(errors);
  });

  test('ft_1_26.AC14 a place opens the piece, and Back comes back to the note on the days it was read', async ({ page }) => {
    const errors = await openNotes(page);
    await clickButton(page, 'teacherNotes', await sceneButton(page, 'teacherNotes', '7 days'));
    await clickButton(page, 'teacherNotes', await sceneButton(page, 'teacherNotes', 'Where F4 is missed'));
    const piece = (await buttons(page)).indexOf('Little Steps');
    expect(piece).toBeGreaterThan(0);
    await clickButton(page, 'teacherNotes', piece);
    await waitForScene(page, 'analyze');
    await expect.poll(async () => (await sceneTexts(page, 'analyze')).some((text) => text.endsWith('Little Steps'))).toBe(true);
    await shoot(page, 'notes-3-analyze');
    await clickButton(page, 'analyze', await sceneButton(page, 'analyze', 'Back'));
    await waitForScene(page, 'teacherNotes');
    await expect.poll(() => sceneTexts(page, 'teacherNotes')).toEqual(expect.arrayContaining(['F4 is missed in', '6, 3', '1']));
    expectNoErrors(errors);
  });

  test('ft_1_26.AC14 a place in a long piece opens at the page and the graph of its bar, away from the piece\'s weakest bars', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en');
    await page.evaluate(async () => {
      const context = window.__game.registry.get('context');
      await context.teacher.lock.check('pianor');
      const { profiles, pieces } = context;
      const last = (pieces.find('echo-giant').chart.bars.length as number) - 1;
      const bar = (n: number, firstTry: number, ...missed: number[]) => ({
        at: new Date(Date.now() - 60_000 + n * 1000).toISOString(), pieceId: 'echo-giant', bar: n, notes: 10, firstTry, timing: null, mode: 'wait', tempoPercent: 100, section: null,
        misses: missed.map((midi) => ({ tick: 0, track: 'melody', midi })),
      });
      // the first bar went worst; F4 was missed once in the last, too seldom for a weak section
      await profiles.recordBarPlays([bar(0, 1, 60), bar(last, 9, 65)]);
      await profiles.keepAnswers(Array.from({ length: 4 }, () => ({ item: 'note:65', firstTry: false })), false);
      (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: object): void } }).scene.start('teacherNotes', { player: profiles.profile.id });
    });
    await waitForScene(page, 'teacherNotes');
    await expect.poll(() => buttons(page)).toContain('Where F4 is missed');
    await clickButton(page, 'teacherNotes', await sceneButton(page, 'teacherNotes', 'Where F4 is missed'));
    await clickButton(page, 'teacherNotes', (await buttons(page)).findIndex((label) => label.startsWith('Echo')));
    await waitForScene(page, 'analyze');
    const lastBar = await page.evaluate(() => window.__game.registry.get('context').pieces.find('echo-giant').chart.bars.length as number);
    await expect.poll(() => sceneTexts(page, 'analyze')).toContain(`Bar ${lastBar}: % right first time`);
    await shoot(page, 'notes-5-long');
    const pageCount = (await sceneTexts(page, 'analyze')).find((text) => /^\d+\/\d+$/u.test(text))!;
    expect(Number(pageCount.split('/')[1])).toBeGreaterThan(1);
    expect(pageCount.split('/')[0]).toBe(pageCount.split('/')[1]);
    // a section chosen then turns to its own page and graph
    await clickButton(page, 'analyze', await sceneButton(page, 'analyze', 'Bar 1'));
    await expect.poll(() => sceneTexts(page, 'analyze')).toContain('Bar 1: % right first time');
    expect((await sceneTexts(page, 'analyze')).some((text) => text.startsWith('1/'))).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_26.AC14 the places read in Estonian', async ({ page }) => {
    const errors = await openNotes(page, 'et');
    await clickButton(page, 'teacherNotes', await sceneButton(page, 'teacherNotes', 'Kus F4 läheb valesti'));
    expect(await sceneTexts(page, 'teacherNotes')).toContain('F4 läheb valesti:');
    await shoot(page, 'notes-4-et');
    expectNoErrors(errors);
  });
});
