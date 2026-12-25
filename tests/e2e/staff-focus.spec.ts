import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, bubbleOpen, buttonPoint, expectNoErrors, openBubble, openGame, sceneButton, waitForScene } from './helpers';

/**
 * The staff alone on the screen (ft_0_09 rule 1): the Focus cell or K lays the staff out again over the whole screen with
 * nothing around it but a faint sign of the way back; a click anywhere brings the rest back and does nothing else (not the
 * second click of a double click that entered it), Esc does so before its usual meaning, and the piano keys go on playing.
 */

/** Presses this soon after entering are ignored (`FOCUS_DEAF_MS`): a test waits a little longer before its click. */
const PAST_DEAF_MS = 400;

/** The focus's corner sign: whether it is drawn, how faint, and whether it takes presses (it must not). */
const focusSign = (page: Page) =>
  page.evaluate(() => {
    type Node = { name: string; alpha: number; input?: unknown; list?: Node[] };
    const find = (nodes: Node[]): Node | undefined => nodes.reduce<Node | undefined>((hit, o) => hit ?? (o.name === 'focusSign' ? o : find(o.list ?? [])), undefined);
    const sign = find((window.__game.scene.getScene('practice') as unknown as { children: { list: Node[] } }).children.list);
    return sign ? { alpha: sign.alpha, pressable: sign.input !== undefined && sign.input !== null } : null;
  });
const startScene = (page: Page, key: string, data: object = {}) =>
  page.evaluate(({ k, d }) => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start(k, d); }, { k: key, d: data });

/** What the practice screen shows now: the focus, the staff's room and size, its buttons, the bar it was started from. */
const practice = (page: Page) =>
  page.evaluate(() => {
    const s = window.__game.scene.getScene('practice') as unknown as {
      staffFocus: boolean; mainRows: number; buttons: unknown[]; startData: { section?: { first: number } }; atDoor: boolean;
      playSession: { layout: { staffSpace: number }; staffView: { origin: { y: number } }; controller: { getState(): { stepIndex: number } } };
    };
    return {
      focus: s.staffFocus, rows: s.mainRows, buttons: s.buttons.length, staffSpace: s.playSession.layout.staffSpace, top: s.playSession.staffView.origin.y,
      section: s.startData.section ?? null, atDoor: s.atDoor, step: s.playSession.controller.getState().stepIndex,
    };
  });

/** The page point of a screen pixel of the canvas. */
const pagePoint = (page: Page, x: number, y: number) =>
  page.evaluate(({ cx, cy }) => {
    const canvas = document.querySelector('canvas')!;
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + (cx / canvas.width) * rect.width, y: rect.top + (cy / canvas.height) * rect.height };
  }, { cx: x, cy: y });

/** The page point of the middle of bar `bar` (0-based) as the staff draws it now. */
const barPoint = (page: Page, bar: number) =>
  page.evaluate((index) => {
    const s = window.__game.scene.getScene('practice') as unknown as { playSession: { layout: { bars: { x: number; width: number; system: number }[]; systems: { topLineY: number; bottomLineY: number }[] }; staffView: { origin: { y: number } } } };
    const b = s.playSession.layout.bars[index]!;
    const system = s.playSession.layout.systems[b.system]!;
    return { x: b.x + b.width / 2, y: s.playSession.staffView.origin.y + (system.topLineY + system.bottomLineY) / 2 };
  }, bar).then((p) => pagePoint(page, p.x, p.y));

test.describe('the staff alone on the screen (ft_0_09 rule 1)', () => {
  test('ft_0_09.AC5 Focus gives the staff the whole screen, and a click anywhere brings the rest back without pressing what is under it', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    const before = await practice(page);
    expect(before.focus).toBe(false);
    expect(await focusSign(page)).toBeNull();
    // the cell names its key; a double click on it enters the focus and stays there (its second press is ignored)
    const cell = await sceneButton(page, 'practice', 'Focus');
    const tooltip = await page.evaluate((i) => (window.__game.scene.getScene('practice').buttons as { options: { tooltip?: string } }[])[i]!.options.tooltip ?? '', cell);
    expect(tooltip).toMatch(/\[K\]$/);
    const at = await buttonPoint(page, 'practice', cell);
    await page.mouse.dblclick(at.x, at.y);
    await expect.poll(async () => (await practice(page)).focus).toBe(true);
    await page.waitForTimeout(PAST_DEAF_MS);
    const focused = await practice(page);
    expect(focused.focus).toBe(true);
    // a faint sign of the way back that is no button
    expect(await focusSign(page)).toEqual({ alpha: 0.4, pressable: false });
    // nothing but the staff: no strip, no corners, no buttons; it starts at the top and has more rows, its lines no smaller
    expect(focused.buttons).toBe(0);
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { reportButton: unknown }).reportButton)).toBeNull();
    expect(focused.top).toBe(0);
    expect(focused.rows).toBeGreaterThan(before.rows);
    expect(focused.staffSpace).toBeGreaterThanOrEqual(before.staffSpace);
    // a click on a bar only brings the rest back: the play is not started from that bar
    const bar = await barPoint(page, 1);
    await page.mouse.click(bar.x, bar.y);
    await expect.poll(async () => (await practice(page)).focus).toBe(false);
    const frame = await page.evaluate(() => window.__game.loop.frame);
    await page.waitForFunction((f) => window.__game.loop.frame >= f + 3, frame);
    expect((await practice(page)).section).toBeNull();
    expect(await activeScenes(page)).toEqual(['practice']);
    // a click where the door stands (top left) only brings the rest back: the screen is not left
    await page.keyboard.press('k');
    await expect.poll(async () => (await practice(page)).focus).toBe(true);
    await page.waitForTimeout(PAST_DEAF_MS);
    const door = await pagePoint(page, 8, 8);
    await page.mouse.click(door.x, door.y);
    await expect.poll(async () => (await practice(page)).focus).toBe(false);
    const after = await practice(page);
    expect(after.atDoor).toBe(false);
    expect(await activeScenes(page)).toEqual(['practice']);
    expect(after.rows).toBe(before.rows);
    expect(await focusSign(page)).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_0_09.AC6 Esc leaves the focus before it means anything else, and the piano keys play on in the focus', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    await page.keyboard.press('k');
    await expect.poll(async () => (await practice(page)).focus).toBe(true);
    // a piano key is played and judged, and the focus stays
    const at = (await practice(page)).step;
    await page.evaluate(() => {
      window.__virtualDevice!.press(60, 80);
      window.__virtualDevice!.release(60);
    });
    await expect.poll(async () => (await practice(page)).step).toBeGreaterThan(at);
    expect((await practice(page)).focus).toBe(true);
    // the space bar starts over and the focus stays for the rest of the visit
    await page.keyboard.press('Space');
    await waitForScene(page, 'practice');
    await expect.poll(async () => (await practice(page)).step).toBe(0);
    expect((await practice(page)).focus).toBe(true);
    // Esc brings the rest back and does not go to the door
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await practice(page)).focus).toBe(false);
    const after = await practice(page);
    expect(after.atDoor).toBe(false);
    expect(after.buttons).toBeGreaterThan(0);
    expect(await activeScenes(page)).toEqual(['practice']);
    expectNoErrors(errors);
  });

  test('ft_0_09.AC5 K with the bubble open closes it and enters the focus with no menu over the staff', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    await openBubble(page, 'practice');
    await page.keyboard.press('k');
    await expect.poll(async () => (await practice(page)).focus).toBe(true);
    expect(await bubbleOpen(page, 'practice')).toBe(false);
    expectNoErrors(errors);
  });
});
