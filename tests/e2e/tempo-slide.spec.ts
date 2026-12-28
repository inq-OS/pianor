import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScene, buttonPoint, clickButton, expectNoErrors, letGameRun, openGame, openPiece, playWithVirtualPiano, sceneButton, stepTempo, tempoButton, waitForScene } from './helpers';

const artPoint = (page: Page, key: string, x: number, y: number) => page.evaluate(([k, ax, ay]) => {
  const scene = window.__game.scene.getScene(k) as unknown as { root: { x: number; y: number }; px: { scale: number } };
  const canvas = document.querySelector('canvas')!, rect = canvas.getBoundingClientRect(), r = rect.width / canvas.width;
  return { x: rect.left + (scene.root.x + (ax) * scene.px.scale) * r, y: rect.top + (scene.root.y + (ay) * scene.px.scale) * r };
}, [key, x, y] as const);
const percent = (page: Page) => page.evaluate(() => window.__game.scene.getScene('practice').percent as number);
const barOpen = (page: Page, key = 'practice') => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { slideIsOpen: boolean }).slideIsOpen, key);
const label = async (page: Page) => page.evaluate((i) => window.__game.scene.getScene('practice').buttons[i].labelText as string, await tempoButton(page));

/** Opens the bar with a press on the tempo button. */
async function openBar(page: Page): Promise<void> {
  await clickButton(page, 'practice', await tempoButton(page));
  await expect.poll(() => barOpen(page)).toBe(true);
}

/** Where the bar's track shows `value` (30 to 150), in the browser's pixels. */
async function trackAt(page: Page, value: number): Promise<{ x: number; y: number }> {
  const at = await page.evaluate((v) => {
    const scene = window.__game.scene.getScene('practice') as unknown as { menu: { slide: { track: { x: number; y: number; w: number } } } };
    const { x, y, w } = scene.menu.slide.track;
    return { x: x + ((v - 30) / 120) * w, y };
  }, value);
  return artPoint(page, 'practice', at.x, at.y);
}

/** A picture kept only with PREVIEW_DIR set. */
async function shot(page: Page, name: string): Promise<void> {
  if (process.env.PREVIEW_DIR) await page.screenshot({ path: `${process.env.PREVIEW_DIR}/tempo-${name}.png` });
}

test('ft_1_20.AC33 a press on the tempo opens its bar: the knob is dragged, the minus and plus step it, and it stays open', async ({ page }) => {
  const errors = await openGame(page);
  await openPiece(page, 'Little Steps');
  await openBar(page);
  await shot(page, 'open');
  const from = await trackAt(page, 100), to = await trackAt(page, 60);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  // shown at once, taken when it is let go of
  await expect.poll(() => label(page)).toBe('60%');
  expect(await percent(page)).toBe(100);
  await page.mouse.up();
  await expect.poll(() => percent(page)).toBe(60);
  await waitForScene(page, 'practice');
  await expect.poll(() => barOpen(page)).toBe(true);
  // a row of quick presses is taken as one change
  await clickButton(page, 'practice', await sceneButton(page, 'practice', '+'));
  await clickButton(page, 'practice', await sceneButton(page, 'practice', '+'));
  await expect.poll(() => percent(page)).toBe(80);
  await expect.poll(() => barOpen(page)).toBe(true);
  // a press on the track goes there; a press beside the bar only closes it
  const there = await trackAt(page, 150);
  await page.mouse.click(there.x, there.y);
  await expect.poll(() => percent(page)).toBe(150);
  await expect.poll(() => barOpen(page)).toBe(true);
  // the screen starts anew with the value first: a press in that moment falls on nothing
  await letGameRun(page, 20, 300);
  const beside = await artPoint(page, 'practice', 40, 60);
  await page.mouse.click(beside.x, beside.y);
  await expect.poll(() => barOpen(page)).toBe(false);
  expect(await percent(page)).toBe(150);
  // at its end the wheel does nothing more
  const at = await buttonPoint(page, 'practice', await tempoButton(page));
  await page.mouse.move(at.x, at.y);
  await page.mouse.wheel(0, -100);
  await letGameRun(page, 30);
  expect(await percent(page)).toBe(150);
  expectNoErrors(errors);
});

test('ft_1_20.AC33 the bar is used from the computer\'s keys alone, and a key of the piano closes it', async ({ page }) => {
  const errors = await openGame(page);
  await openPiece(page, 'Little Steps');
  await page.keyboard.press('Shift+KeyT');
  await expect.poll(() => barOpen(page)).toBe(true);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => percent(page)).toBe(90);
  await expect.poll(() => barOpen(page)).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(() => barOpen(page)).toBe(false);
  await letGameRun(page, 5);
  expect(await activeScene(page)).toBe('practice');
  await page.keyboard.press('Shift+KeyT');
  await expect.poll(() => barOpen(page)).toBe(true);
  await playWithVirtualPiano(page, [60]);
  await expect.poll(() => barOpen(page)).toBe(false);
  expect(await percent(page)).toBe(90);
  expectNoErrors(errors);
});

test('ft_1_20.AC33 a knob held, or a step just made, while the piece starts over is not lost', async ({ page }) => {
  const errors = await openGame(page);
  await openPiece(page, 'Little Steps');
  const startOver = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { resetPlay(): void }).resetPlay());
  await openBar(page);
  const from = await trackAt(page, 100), to = await trackAt(page, 60), on = await trackAt(page, 50);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await startOver();
  await letGameRun(page, 20, 300);
  expect(await percent(page)).toBe(100);
  await page.mouse.move(on.x, on.y, { steps: 3 });
  await page.mouse.up();
  await expect.poll(() => percent(page)).toBe(50);
  await page.keyboard.press('Escape');
  await expect.poll(() => barOpen(page)).toBe(false);
  const at = await buttonPoint(page, 'practice', await tempoButton(page));
  await page.mouse.move(at.x, at.y);
  await page.mouse.wheel(0, -100);
  await startOver();
  await expect.poll(() => percent(page)).toBe(60);
  expectNoErrors(errors);
});

test('ft_1_20.AC33 a step made between a tempo taken and the screen that shows it goes on from the tempo taken', async ({ page }) => {
  const errors = await openGame(page);
  await openPiece(page, 'Little Steps');
  await openBar(page);
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as { menu: { slide: { step(way: number): void } }; settleSlide(): void };
    scene.menu.slide.step(-1);
    scene.settleSlide();
    scene.menu.slide.step(-1);
  });
  await expect.poll(() => percent(page)).toBe(80);
  expectNoErrors(errors);
});

test('ft_1_20.AC33 the wheel over the tempo button turns no page of the staff, with the bar open or not', async ({ page }) => {
  const errors = await openGame(page);
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('practice', { chartId: 'fur-elise' }); });
  await waitForScene(page, 'practice');
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as { turnPage: () => void; turned: number };
    scene.turned = 0;
    scene.turnPage = () => { scene.turned++; };
  });
  const turned = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { turned: number }).turned);
  await stepTempo(page, -1);
  expect(await turned()).toBe(0);
  await openBar(page);
  const over = await trackAt(page, 60);
  await page.mouse.move(over.x, over.y);
  await page.mouse.wheel(0, -100);
  await expect.poll(() => percent(page)).toBe(100);
  // beside the open bar it turns nothing either
  const beside = await artPoint(page, 'practice', 40, 60);
  await page.mouse.move(beside.x, beside.y);
  await page.mouse.wheel(0, 100);
  await letGameRun(page, 5);
  expect(await turned()).toBe(0);
  expectNoErrors(errors);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  test('ft_1_20.AC33 the bar is used by touch', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    const at = await buttonPoint(page, 'practice', await tempoButton(page));
    await page.touchscreen.tap(at.x, at.y);
    await expect.poll(() => barOpen(page)).toBe(true);
    await shot(page, 'phone');
    const slow = await trackAt(page, 50);
    await page.touchscreen.tap(slow.x, slow.y);
    await expect.poll(() => percent(page)).toBe(50);
    await expect.poll(() => barOpen(page)).toBe(true);
    await letGameRun(page, 20, 300);
    const beside = await artPoint(page, 'practice', 40, 60);
    await page.touchscreen.tap(beside.x, beside.y);
    await expect.poll(() => barOpen(page)).toBe(false);
    expectNoErrors(errors);
  });
});
