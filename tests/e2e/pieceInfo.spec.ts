// Covers core_05.AC3, core_05.AC5, ft_1_12.AC16.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, expectNoErrors, openDetails, openGame, sceneTexts, showMenuPageWith } from './helpers';

/**
 * Click on the details screen with the real mouse: the info card's Close button, or a point near the left edge halfway down
 * (outside the info card, which takes almost the whole height of the main area).
 */
async function click(page: Page, target: 'close' | 'outside'): Promise<void> {
  const point = await page.evaluate((what) => {
    const scene = window.__game.scene.getScene('results') as unknown as {
      px: { height: number };
      root: { getWorldTransformMatrix(): { tx: number; ty: number; scaleX: number; scaleY: number } };
      infoClose: { screenCenter(): { x: number; y: number } } | null;
    };
    const m = scene.root.getWorldTransformMatrix();
    const c = what === 'close' ? scene.infoClose?.screenCenter() : { x: m.tx + 6 * m.scaleX, y: m.ty + (scene.px.height / 2) * m.scaleY };
    if (!c) throw new Error('the info card is not open');
    const canvas = document.querySelector('canvas')!;
    const r = canvas.getBoundingClientRect();
    return { x: r.left + (c.x / canvas.width) * r.width, y: r.top + (c.y / canvas.height) * r.height };
  }, target);
  await page.mouse.click(point.x, point.y);
}

const tab = (page: Page): Promise<string> => page.evaluate(() => (window.__game.scene.getScene('results') as unknown as { tab: string }).tab);

test.describe('the info tab of a piece', () => {
  test('the stars open it: it shows the grade, the style and what the chart says, and Close turns to the stats tab', async ({ page }) => {
    const errors = await openGame(page);
    await showMenuPageWith(page, 'Au Clair de la Lune');
    await openDetails(page, 'au-clair-de-la-lune');
    expect(await sceneTexts(page, 'results')).toEqual(
      expect.arrayContaining(['How hard: Beginner', 'Style: Folk song', 'In this piece:', '- Fastest: quarter notes', 'Close']),
    );
    expect((await sceneTexts(page, 'results')).join('|')).not.toMatch(/c position|stepwise/);

    await click(page, 'close');
    await expect.poll(() => tab(page)).toBe('stats');
    expect(await sceneTexts(page, 'results')).not.toContain('How hard: Beginner');
    expect(await activeScenes(page)).toEqual(['results']);
    expectNoErrors(errors);
  });

  test('a piece with two hands, rests or black keys lists them', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await showMenuPageWith(page, 'Echo Giant');
    await openDetails(page, 'echo-giant');
    expect(await sceneTexts(page, 'results')).toEqual(expect.arrayContaining(['- Both hands play', '- Hands far apart', '- Rests: quiet beats']));
    expectNoErrors(errors);
  });

  test('a tap outside the card turns to the stats tab and does not press what is behind it', async ({ page }) => {
    const errors = await openGame(page);
    await showMenuPageWith(page, 'Au Clair de la Lune');
    await openDetails(page, 'au-clair-de-la-lune');
    await click(page, 'outside');
    await expect.poll(() => tab(page)).toBe('stats');
    expect(await sceneTexts(page, 'results')).not.toContain('How hard: Beginner');
    expect(await activeScenes(page)).toEqual(['results']);
    expectNoErrors(errors);
  });
});
