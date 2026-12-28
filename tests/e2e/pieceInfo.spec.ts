// Covers core_05.AC3, core_05.AC5, ft_1_12.AC16.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, bookTool, expectNoErrors, letGameRun, openDetails, openGame, sceneTexts, showMenuPageWith, waitForScene } from './helpers';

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
  test('the stars open it: it shows the grade, the style and what the chart says, and Close goes back to the book', async ({ page }) => {
    const errors = await openGame(page);
    await showMenuPageWith(page, 'Au Clair de la Lune');
    await openDetails(page, 'au-clair-de-la-lune');
    expect(await sceneTexts(page, 'results')).toEqual(
      expect.arrayContaining(['How hard: Beginner', 'Style: Folk song', 'In this piece:', '- Fastest: quarter notes', 'Close']),
    );
    expect((await sceneTexts(page, 'results')).join('|')).not.toMatch(/c position|stepwise/);

    if (process.env.WORKSET_SHOTS) await page.screenshot({ path: 'test-logs/worksets/9-details-info.png' });
    await click(page, 'close');
    await waitForScene(page, 'menu');
    expectNoErrors(errors);
  });

  test('turned to from the stats tab, its Close turns back to the stats', async ({ page }) => {
    const errors = await openGame(page);
    await showMenuPageWith(page, 'Au Clair de la Lune');
    await openDetails(page, 'au-clair-de-la-lune', 'stats');
    await page.evaluate(() => (window.__game.scene.getScene('results') as unknown as { tabButtons: Map<string, { press(): void }> }).tabButtons.get('info')!.press());
    await expect.poll(() => tab(page)).toBe('info');
    await click(page, 'close');
    await expect.poll(() => tab(page)).toBe('stats');
    if (process.env.WORKSET_SHOTS) await page.screenshot({ path: 'test-logs/worksets/10-details-stats.png' });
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

  test('a tap outside the card does nothing: the tab stays and nothing behind it is pressed', async ({ page }) => {
    const errors = await openGame(page);
    await showMenuPageWith(page, 'Au Clair de la Lune');
    await openDetails(page, 'au-clair-de-la-lune');
    await click(page, 'outside');
    await letGameRun(page, 10);
    expect(await tab(page)).toBe('info');
    expect(await sceneTexts(page, 'results')).toContain('How hard: Beginner');
    expect(await activeScenes(page)).toEqual(['results']);
    expectNoErrors(errors);
  });

  test('ft_1_12.AC16 the stars have no box, only a line under the pointer; the bookmarks\' and the drawn-out tools\' symbols are sharp', async ({ page }) => {
    const errors = await openGame(page);
    await bookTool(page, 'Order');
    const seen = await page.evaluate(() => {
      type Drawn = { visible: boolean } | null;
      type Book = { icon: Drawn; sharpImage: Drawn; inkShape(): { parts: unknown[] }; hover: boolean };
      const menu = window.__game.scene.getScene('menu') as unknown as Record<'bookmarkButtons' | 'worksetButtons' | 'hideButtons' | 'starsButtons', Map<unknown, Book>> & { toolsObjects: unknown[]; buttons: (Book & { objects: unknown[] })[] };
      const tools = menu.buttons.filter((b) => b.objects.some((o) => menu.toolsObjects.includes(o)));
      const symbols = [...menu.bookmarkButtons.values(), ...menu.worksetButtons.values(), ...menu.hideButtons.values(), ...tools];
      const stars = [...menu.starsButtons.values()][0]!;
      const rest = stars.inkShape().parts.length;
      stars.hover = true;
      const under = stars.inkShape().parts.length;
      stars.hover = false;
      return { tools: tools.length, pixel: symbols.filter((b) => b.icon?.visible !== false || b.sharpImage?.visible !== true).length, rest, under };
    });
    expect(seen).toEqual({ tools: 5, pixel: 0, rest: 0, under: 1 });
    expectNoErrors(errors);
  });
});
