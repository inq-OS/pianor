import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScene, bubbleOpen, buttonPoint, clickButton, expectNoErrors, lastButton, letGameRun, openBubble, openGame, pressInBubble, sceneButton, waitForScene } from './helpers';

/**
 * The bubble and the strip in place of the band (ft_1_20, d282) on practice and the piece maker: the strip holds the most
 * used actions and More, the bubble the rest; a right click, More or Shift + F10 opens it, and closing it hits nothing under it.
 */
const startScene = (page: Page, key: string, data: object = {}) =>
  page.evaluate(({ k, d }) => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start(k, d); }, { k: key, d: data });

/** The canvas point of art cell (x, y) of scene `key`'s main area. */
const artPoint = (page: Page, key: string, x: number, y: number) =>
  page.evaluate(({ k, ax, ay }) => {
    const s = window.__game.scene.getScene(k) as unknown as { root: { x: number; y: number }; px: { scale: number } };
    const canvas = document.querySelector('canvas')!;
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + ((s.root.x + ax * s.px.scale) / canvas.width) * rect.width, y: rect.top + ((s.root.y + ay * s.px.scale) / canvas.height) * rect.height };
  }, { k: key, ax: x, ay: y });

const practice = (page: Page) =>
  page.evaluate(() => {
    const s = window.__game.scene.getScene('practice') as unknown as { hints: { noteNames: boolean; fingers: boolean }; mainRows: number; px: { width: number }; playSession: { staffView: { origin: { y: number } } }; buttons: unknown[]; startedFrom?: number };
    return { names: s.hints.noteNames, fingers: s.hints.fingers, rows: s.mainRows };
  });

/** Whether practice is waiting for the first bar of a section (the bubble's Section picked). */
const picking = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { picking: string | null }).picking);

const stripLabels = (page: Page, key: string) =>
  page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { toolbarButtons: { items: { options: { label: string } }[] } }).toolbarButtons.items.map((b) => b.options.label), key);

test.describe('the bubble and the strip (ft_1_20, d282)', () => {
  test('ft_1_20.AC22 practice draws no band: the strip holds Listen to faster, Focus and More, the staff every row above it, and the bubble what is done with the piece', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    // the strip is 17 rows: 163 of the 180 rows are the screen's
    expect((await practice(page)).rows).toBe(163);
    expect(await stripLabels(page, 'practice')).toEqual(['Listen', 'Teacher plays', 'Start again', 'Wait', '-', '100%', '+', 'Focus']);
    expect(await lastButton(page, 'practice', 'Note names')).toBe(-1);
    // a right click on the staff opens the bubble round the pointer
    const staff = await artPoint(page, 'practice', 160, 80);
    await page.mouse.click(staff.x, staff.y, { button: 'right' });
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(true);
    // it holds what is done with the piece; the hints are on the settings bar (ft_1_20.AC31)
    expect(await lastButton(page, 'practice', 'Section [Shift+R]')).toBeGreaterThanOrEqual(0);
    expect(await lastButton(page, 'practice', 'Note names')).toBe(-1);
    // Esc closes it
    await page.keyboard.press('Escape');
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(false);
    expect(await activeScene(page)).toBe('practice');
    expect(await stripLabels(page, 'practice')).toEqual(['Listen', 'Teacher plays', 'Start again', 'Wait', '-', '100%', '+', 'Focus']);
    expectNoErrors(errors);
  });

  test('ft_1_20.AC22 More opens the bubble, the press that closes it hits nothing under it, and a piano key closes it and still counts', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    const from = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { markers: Map<number, number> }).markers.size);
    const before = await from();
    await openBubble(page, 'practice');
    // a press on the staff only closes the bubble: no bar is tapped to start from
    const staff = await artPoint(page, 'practice', 200, 60);
    await page.mouse.click(staff.x, staff.y);
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(false);
    expect(await from()).toBe(before);
    // a piano key closes it and is played: the judge hears the first note (C4 in Little Steps)
    await openBubble(page, 'practice');
    const judged = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playSession: { controller: { getState(): { stepIndex: number } } } }).playSession.controller.getState().stepIndex);
    const at = await judged();
    await page.evaluate(() => {
      const d = window.__virtualDevice!;
      d.press(60, 80);
      d.release(60);
    });
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(false);
    await expect.poll(judged).toBeGreaterThan(at);
    expectNoErrors(errors);
  });

  test('ft_1_20.AC22 Shift + F10 opens the bubble at the focus, the arrows walk its slots and Enter picks', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    await page.keyboard.press('Shift+F10');
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(true);
    const focused = () => page.evaluate(() => {
      const s = window.__game.scene.getScene('practice') as unknown as { focusedButton?: { options: { label: string } } };
      return s.focusedButton?.options.label ?? null;
    });
    // the first slot is the section; clockwise from it the circle of fifths, then the tools
    expect(await focused()).toBe('Section');
    await page.keyboard.press('ArrowRight');
    expect(await focused()).toBe('Circle of fifths');
    await page.keyboard.press('ArrowRight');
    expect(await focused()).toBe('Tools');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    expect(await focused()).toBe('Section');
    await page.keyboard.press('Enter');
    await expect.poll(() => picking(page)).toBe('first');
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(false);
    expect(await activeScene(page)).toBe('practice');
    expectNoErrors(errors);
  });

  test('ft_1_20.AC22 the piece maker draws no band: the strip holds Listen to the writer and More, and a right click on a note selects it and opens what can be done with it', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'editor', {});
    await waitForScene(page, 'editor');
    expect(await stripLabels(page, 'editor')).toEqual(['Listen', 'Try it', 'Undo', 'Redo', 'Notes']);
    const notes = () => page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { history: { present: { notes: { finger?: number }[] } } }).history.present.notes);
    await page.evaluate(() => {
      const d = window.__virtualDevice!;
      d.press(60, 80);
      d.release(60);
    });
    await expect.poll(async () => (await notes()).length).toBe(1);
    // the note's head on the screen
    const head = await page.evaluate(() => {
      const s = window.__game.scene.getScene('editor') as unknown as { layout: { notes: { x: number; y: number }[] }; staffLeft: number; staffTop: number };
      const n = s.layout.notes[0]!;
      const canvas = document.querySelector('canvas')!;
      const rect = canvas.getBoundingClientRect();
      return { x: rect.left + ((s.staffLeft + n.x) / canvas.width) * rect.width, y: rect.top + ((s.staffTop + n.y) / canvas.height) * rect.height };
    });
    await page.mouse.click(head.x, head.y, { button: 'right' });
    await expect.poll(() => bubbleOpen(page, 'editor')).toBe(true);
    // its crosshair lies on the note's head, so the note itself shows in it (ft_1_20.AC29, ft_1_02d.AC52)
    const centre = await page.evaluate(() => {
      const s = window.__game.scene.getScene('editor') as unknown as { menu: { aim: { x: number; y: number } }; root: { x: number; y: number }; px: { scale: number } };
      const canvas = document.querySelector('canvas')!;
      const rect = canvas.getBoundingClientRect();
      return { x: rect.left + ((s.root.x + s.menu.aim.x * s.px.scale) / canvas.width) * rect.width, y: rect.top + ((s.root.y + s.menu.aim.y * s.px.scale) / canvas.height) * rect.height };
    });
    const cell = await page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { px: { scale: number } }).px.scale * (document.querySelector('canvas')!.getBoundingClientRect().width / document.querySelector('canvas')!.width));
    expect(Math.abs(centre.x - head.x)).toBeLessThanOrEqual(cell);
    expect(Math.abs(centre.y - head.y)).toBeLessThanOrEqual(cell);
    // the right click removes nothing itself and selects the note
    expect((await notes()).length).toBe(1);
    expect(await page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { selected: object | null }).selected !== null)).toBe(true);
    // fingers: its choices open on the outer ring, a pick sets the finger and closes the bubble
    await clickButton(page, 'editor', await sceneButton(page, 'editor', 'Fingers'));
    await expect.poll(() => sceneButton(page, 'editor', '3')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'editor', await sceneButton(page, 'editor', '3'));
    await expect.poll(async () => (await notes())[0]!.finger).toBe(3);
    expect(await bubbleOpen(page, 'editor')).toBe(false);
    // delete is in the bubble now, and Undo in the strip brings the note back
    await pressInBubble(page, 'editor', 'Delete');
    await expect.poll(async () => (await notes()).length).toBe(0);
    await clickButton(page, 'editor', await sceneButton(page, 'editor', 'Undo'));
    await expect.poll(async () => (await notes()).length).toBe(1);
    expect(await activeScene(page)).toBe('editor');
    expectNoErrors(errors);
  });

  test('ft_1_20.AC19 the release of the right click that opened the bubble on a note leaves it open, wherever the bubble stands beside the note', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'editor', {});
    await waitForScene(page, 'editor');
    const notes = () => page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { history: { present: { notes: object[] } } }).history.present.notes.length);
    // a line of notes, low to high, so the bubble opens beside each at another height and side
    for (const midi of [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79]) {
      await page.evaluate((m) => {
        const d = window.__virtualDevice!;
        d.press(m, 80);
        d.release(m);
      }, midi);
    }
    await expect.poll(notes).toBe(12);
    const heads = await page.evaluate(() => {
      const s = window.__game.scene.getScene('editor') as unknown as { layout: { notes: { x: number; y: number; system: number }[]; systems: { page: number }[] }; staffLeft: number; staffTop: number; page: number };
      const canvas = document.querySelector('canvas')!;
      const rect = canvas.getBoundingClientRect();
      return s.layout.notes.filter((n) => s.layout.systems[n.system]?.page === s.page).map((n) => ({ x: rect.left + ((s.staffLeft + n.x) / canvas.width) * rect.width, y: rect.top + ((s.staffTop + n.y) / canvas.height) * rect.height }));
    });
    for (const [i, head] of heads.entries()) {
      await page.mouse.move(head.x, head.y);
      await page.mouse.down({ button: 'right' });
      await page.waitForTimeout(120);
      await page.mouse.up({ button: 'right' });
      await page.waitForTimeout(120);
      expect(await bubbleOpen(page, 'editor'), `note ${i}`).toBe(true);
      // the release picked nothing either: no pick waits and the notes are as they were
      expect(await page.evaluate(() => { const s = window.__game.scene.getScene('editor') as unknown as { arcFrom: unknown; graceFor: unknown; repeatPick: unknown }; return s.arcFrom === null && s.graceFor === null && s.repeatPick === null; }), `note ${i}`).toBe(true);
      expect(await notes()).toBe(12);
      await page.keyboard.press('Escape');
      await expect.poll(() => bubbleOpen(page, 'editor')).toBe(false);
    }
    expectNoErrors(errors);
  });

  /** Whether practice was started over (the space-bar reset), and the label of the focused button. */
  const restarted = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: { reset?: boolean } }).startData.reset === true);
  const focusedLabel = (page: Page, key = 'practice') => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { focusedButton?: { options: { label: string } } }).focusedButton?.options.label ?? null, key);

  test('ft_1_20.AC19 a right click on a button opens the bubble and never presses the button under it', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    const listening = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { listening: boolean }).listening);
    for (const label of ['Back', 'Listen']) {
      const point = await buttonPoint(page, 'practice', await sceneButton(page, 'practice', label));
      await page.mouse.click(point.x, point.y, { button: 'right' });
      await page.waitForTimeout(200);
      expect(await activeScene(page), label).toBe('practice');
      expect(await listening(), label).toBe(false);
      if (await bubbleOpen(page, 'practice')) await page.keyboard.press('Escape');
      await page.mouse.click(point.x, point.y, { button: 'middle' });
      await page.waitForTimeout(200);
      expect(await activeScene(page), label).toBe('practice');
      expect(await listening(), label).toBe(false);
    }
    expectNoErrors(errors);
  });

  test('ft_1_20.AC19 a right click or a middle click on an option of the open bubble picks nothing', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    await openBubble(page, 'practice');
    const point = await buttonPoint(page, 'practice', await lastButton(page, 'practice', 'Section'));
    await page.mouse.click(point.x, point.y, { button: 'right' });
    await page.mouse.click(point.x, point.y, { button: 'middle' });
    await page.waitForTimeout(200);
    expect(await picking(page)).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_20.AC22 a press that slides off one option of the bubble onto another picks neither', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    await openBubble(page, 'practice');
    const from = await buttonPoint(page, 'practice', await lastButton(page, 'practice', 'Section'));
    const to = await buttonPoint(page, 'practice', await lastButton(page, 'practice', 'Circle of fifths'));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    expect(await picking(page)).toBeNull();
    expect(await activeScene(page)).toBe('practice');
    expectNoErrors(errors);
  });

  test('ft_1_20.AC22 Space on a focused option of the bubble picks it and does not start the piece over', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    await page.keyboard.press('Shift+F10');
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(true);
    expect(await focusedLabel(page)).toBe('Section');
    await page.keyboard.press('Space');
    await expect.poll(() => picking(page)).toBe('first');
    expect(await restarted(page)).toBe(false);
    expectNoErrors(errors);
  });

  test('ft_Y_13 closing a bubble opened from the keyboard gives the focus back to what had it, or to nothing', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    // nothing had the focus: none after Esc
    await page.keyboard.press('Shift+F10');
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(false);
    expect(await focusedLabel(page)).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_20.AC19 the open bubble stays open when the window changes size, still whole on the screen', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    const staff = await artPoint(page, 'practice', 300, 80);
    await page.mouse.click(staff.x, staff.y, { button: 'right' });
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(true);
    const size = page.viewportSize()!;
    await page.setViewportSize({ width: size.width - 200, height: size.height - 100 });
    await page.waitForTimeout(300);
    expect(await bubbleOpen(page, 'practice')).toBe(true);
    const inside = await page.evaluate(() => {
      const s = window.__game.scene.getScene('practice') as unknown as { menu: { buttons: { rect: { x: number; y: number; width: number; height: number } }[] }; px: { width: number }; mainRows: number };
      return s.menu.buttons.every((b) => b.rect.x >= 0 && b.rect.y >= 0 && b.rect.x + b.rect.width <= s.px.width && b.rect.y + b.rect.height <= s.mainRows + 17);
    });
    expect(inside).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(false);
    expectNoErrors(errors);
  });

  /** Whether any button of `key` shows its pressed look. */
  const anyDown = (page: Page, key = 'practice') => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { buttons: { down: boolean; options: { label: string } }[] }).buttons.filter((b) => b.down).map((b) => b.options.label), key);
  const isDown = (page: Page, label: string) => page.evaluate((l) => (window.__game.scene.getScene('practice') as unknown as { buttons: { down: boolean; options: { label: string } }[] }).buttons.find((b) => b.options.label === l)?.down ?? null, label);

  test('ft_1_20.AC22 a press that slides off a button loses its pressed look, gets it back on coming back, and a release off it fires nothing', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    const listen = await buttonPoint(page, 'practice', await sceneButton(page, 'practice', 'Listen'));
    const staff = await artPoint(page, 'practice', 200, 60);
    await page.mouse.move(listen.x, listen.y);
    await page.mouse.down();
    await expect.poll(() => isDown(page, 'Listen')).toBe(true);
    await page.mouse.move(staff.x, staff.y, { steps: 4 });
    await expect.poll(() => isDown(page, 'Listen')).toBe(false);
    await page.mouse.move(listen.x, listen.y, { steps: 4 });
    await expect.poll(() => isDown(page, 'Listen')).toBe(true);
    await page.mouse.move(staff.x, staff.y, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { listening: boolean }).listening)).toBe(false);
    expect(await anyDown(page)).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_1_20.AC19 a right click on the strip, a strip cell or the door opens the bubble whole on the screen, and never the browser\'s own menu', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    await page.evaluate(() => {
      const w = window as unknown as { browserMenus: number };
      w.browserMenus = 0;
      window.addEventListener('contextmenu', (e) => { if (!e.defaultPrevented) w.browserMenus += 1; });
    });
    const rows = (await practice(page)).rows;
    const places = [
      { name: 'the strip between its cells', at: await artPoint(page, 'practice', 300, rows + 8) },
      { name: 'a strip cell', at: await buttonPoint(page, 'practice', await sceneButton(page, 'practice', 'Listen')) },
      { name: 'the door', at: await buttonPoint(page, 'practice', await sceneButton(page, 'practice', 'Back')) },
    ];
    for (const { name, at } of places) {
      await page.mouse.click(at.x, at.y, { button: 'right' });
      await expect.poll(() => bubbleOpen(page, 'practice'), name).toBe(true);
      const inside = await page.evaluate(() => {
        const s = window.__game.scene.getScene('practice') as unknown as { menu: { buttons: { rect: { x: number; y: number; width: number; height: number } }[] }; px: { width: number }; mainRows: number };
        return s.menu.buttons.every((b) => b.rect.x >= 0 && b.rect.y >= 0 && b.rect.x + b.rect.width <= s.px.width && b.rect.y + b.rect.height <= s.mainRows + 17);
      });
      expect(inside, name).toBe(true);
      expect(await activeScene(page), name).toBe('practice');
      await page.keyboard.press('Escape');
      await expect.poll(() => bubbleOpen(page, 'practice'), name).toBe(false);
    }
    expect(await page.evaluate(() => (window as unknown as { browserMenus: number }).browserMenus)).toBe(0);
    expectNoErrors(errors);
  });

  test('ft_1_20.AC19 the bubble stays whole on the screen when opened near a corner', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    const corner = await artPoint(page, 'practice', 2, 160);
    await page.mouse.click(corner.x, corner.y, { button: 'right' });
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(true);
    const inside = await page.evaluate(() => {
      const s = window.__game.scene.getScene('practice') as unknown as { menu: { buttons: { rect: { x: number; y: number; width: number; height: number } }[] }; px: { width: number }; mainRows: number };
      return s.menu.buttons.every((b) => b.rect.x >= 0 && b.rect.y >= 0 && b.rect.x + b.rect.width <= s.px.width && b.rect.y + b.rect.height <= s.mainRows + 17);
    });
    expect(inside).toBe(true);
    // a press on the centre closes it, as a press outside does (ft_1_20.AC29)
    const middle = await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { menu: { centre: { x: number; y: number } } }).menu.centre);
    const point = await artPoint(page, 'practice', middle.x, middle.y);
    await page.mouse.click(point.x, point.y);
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(false);
    expectNoErrors(errors);
  });
});

test.describe('the two-finger tap on a touch screen (ft_1_20.AC25)', () => {
  test.use({ hasTouch: true });

  /** Two fingers land on the page 30 ms apart (the second reaches the page `lateMs` later still, on a busy machine) and, unless `slide`, lift where they landed. */
  async function twoFingers(page: Page, a: { x: number; y: number }, b: { x: number; y: number }, options: { slide?: number; slideOne?: boolean; lateMs?: number } = {}): Promise<void> {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', points: { x: number; y: number; id: number }[], at?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points, ...(at === undefined ? {} : { timestamp: at }) });
    // the times the fingers landed, in seconds, so a slow machine's own delays between the two calls are not part of the gesture
    const landed = Date.now() / 1000;
    await touch('touchStart', [{ ...a, id: 0 }], landed);
    if (options.lateMs) await letGameRun(page, 1, options.lateMs);
    await touch('touchStart', [{ ...a, id: 0 }, { ...b, id: 1 }], landed + 0.03);
    // the game reads touches once a frame: on a slow machine 100 ms can be less than a frame, so each step waits for frames too
    await letGameRun(page, 2, 100);
    if (options.slide) {
      await touch('touchMove', [{ x: options.slideOne ? a.x : a.x - options.slide, y: a.y, id: 0 }, { x: b.x + options.slide, y: b.y, id: 1 }]);
      await letGameRun(page, 2, 100);
    }
    await touch('touchEnd', []);
    await letGameRun(page, 2, 100);
  }

  test('ft_1_20.AC25 two fingers tapped together on the staff open the bubble at once, midway between them, and their lift picks nothing', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    const hints = () => practice(page).then((p) => ({ names: p.names, fingers: p.fingers }));
    const before = await hints();
    await twoFingers(page, await artPoint(page, 'practice', 140, 80), await artPoint(page, 'practice', 180, 80));
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(true);
    // the bubble's centre is midway between the fingers (clamped only to stay whole on the screen)
    const centre = await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { menu: { centre: { x: number; y: number } } }).menu.centre);
    expect(Math.abs(centre.x - 160)).toBeLessThanOrEqual(1);
    expect(Math.abs(centre.y - 80)).toBeLessThanOrEqual(1);
    expect(await hints()).toEqual(before);
    expectNoErrors(errors);
  });

  test('ft_1_20.AC25 two fingers that land together open the bubble also when the game draws slowly and hears of the second one late', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    await twoFingers(page, await artPoint(page, 'practice', 140, 80), await artPoint(page, 'practice', 180, 80), { lateMs: 280 });
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_20.AC25 when the game stands still between the two fingers, the first one\'s long press gives way: the bubble is midway between them, and a pinch closes it', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    const [a, b] = [await artPoint(page, 'practice', 140, 80), await artPoint(page, 'practice', 180, 80)];
    await twoFingers(page, a, b, { lateMs: 700 });
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(true);
    const centre = await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { menu: { centre: { x: number; y: number } } }).menu.centre);
    expect(Math.abs(centre.x - 160)).toBeLessThanOrEqual(1);
    await page.keyboard.press('Escape');
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(false);
    await twoFingers(page, a, b, { lateMs: 700, slide: 60 });
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(false);
    expectNoErrors(errors);
  });

  /** Where practice starts the play from: a tap on a bar restarts it with a section from that bar. */
  const section = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: { section?: { first: number } } }).startData.section?.first ?? null);

  test('ft_1_20.AC25 a finger tap outside the bubble only closes it: it never starts the play from the bar under it', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    await twoFingers(page, await artPoint(page, 'practice', 100, 80), await artPoint(page, 'practice', 120, 80));
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(true);
    const away = await artPoint(page, 'practice', 250, 80);
    await page.touchscreen.tap(away.x, away.y);
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(false);
    await page.waitForTimeout(300);
    expect(await section(page)).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_20.AC25 a pinch of one finger closes the bubble, and the lift of the other finger starts nothing', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    await twoFingers(page, await artPoint(page, 'practice', 200, 80), await artPoint(page, 'practice', 240, 80), { slide: 60, slideOne: true });
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(false);
    await page.waitForTimeout(300);
    expect(await section(page)).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_20.AC22 a long press on a bar opens the bubble, and the lift of that finger picks nothing nor starts from the bar', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    const bar = await artPoint(page, 'practice', 230, 60);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...bar, id: 0 }] });
    await page.waitForTimeout(800);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(300);
    expect(await bubbleOpen(page, 'practice')).toBe(true);
    expect(await section(page)).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_20.AC22 after a long press opened the bubble and the finger lifted, the next tap picks an option and no button stays pressed', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    const bar = await artPoint(page, 'practice', 230, 60);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...bar, id: 0 }] });
    await page.waitForTimeout(800);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(true);
    const pressed = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { buttons: { down: boolean; options: { label: string } }[] }).buttons.filter((b) => b.down).map((b) => b.options.label));
    expect(await pressed()).toEqual([]);
    const option = await buttonPoint(page, 'practice', await lastButton(page, 'practice', 'Section'));
    await page.touchscreen.tap(option.x, option.y);
    await expect.poll(() => picking(page)).toBe('first');
    await page.waitForTimeout(200);
    expect(await pressed()).toEqual([]);
    expect(await section(page)).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_20.AC25 two fingers that slide apart are a pinch: the bubble closes again', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    await twoFingers(page, await artPoint(page, 'practice', 140, 80), await artPoint(page, 'practice', 180, 80), { slide: 60 });
    await expect.poll(() => bubbleOpen(page, 'practice')).toBe(false);
    expect(await activeScene(page)).toBe('practice');
    expectNoErrors(errors);
  });
});

test.describe('the bubble\'s pages (ft_1_20 rule 2)', () => {
  test('ft_1_20.AC27 a bubble closed on its second page opens again on its first, from a right click as from More', async ({ page }) => {
    const errors = await openGame(page);
    await startScene(page, 'beat-lanes', {});
    await waitForScene(page, 'beat-lanes');
    // the beat dots' page: a lane's bubble has two pages (its place first, the wave's width on the second)
    const lane = await page.evaluate(() => {
      const s = window.__game.scene.getScene('beat-lanes') as unknown as { laneYs(): number[] };
      const canvas = document.querySelector('canvas')!;
      const rect = canvas.getBoundingClientRect();
      const y = s.laneYs()[0];
      return y === undefined ? null : { x: rect.left + rect.width / 2, y: rect.top + (y / canvas.height) * rect.height };
    });
    expect(lane).not.toBeNull();
    const rightClick = async () => {
      await page.mouse.click(lane!.x, lane!.y, { button: 'right' });
      await expect.poll(() => bubbleOpen(page, 'beat-lanes')).toBe(true);
    };
    await rightClick();
    await expect.poll(() => lastButton(page, 'beat-lanes', 'Where the row runs')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'beat-lanes', await lastButton(page, 'beat-lanes', 'More'));
    await expect.poll(() => lastButton(page, 'beat-lanes', 'How wide the wave is')).toBeGreaterThanOrEqual(0);
    await page.keyboard.press('Escape');
    await expect.poll(() => bubbleOpen(page, 'beat-lanes')).toBe(false);
    // opened anew, the first option is in its slot again
    await rightClick();
    await expect.poll(() => lastButton(page, 'beat-lanes', 'Where the row runs')).toBeGreaterThanOrEqual(0);
    expect(await lastButton(page, 'beat-lanes', 'How wide the wave is')).toBe(-1);
    await clickButton(page, 'beat-lanes', await lastButton(page, 'beat-lanes', 'More'));
    await expect.poll(() => lastButton(page, 'beat-lanes', 'How wide the wave is')).toBeGreaterThanOrEqual(0);
    await page.keyboard.press('Escape');
    await expect.poll(() => bubbleOpen(page, 'beat-lanes')).toBe(false);
    await openBubble(page, 'beat-lanes');
    await expect.poll(() => lastButton(page, 'beat-lanes', 'The dotted line')).toBeGreaterThanOrEqual(0);
    expect(await lastButton(page, 'beat-lanes', 'How wide the wave is')).toBe(-1);
    expectNoErrors(errors);
  });
});

test.describe('an option\'s choices from the keyboard (ft_1_20.AC22)', () => {
  test('ft_1_20.AC22 the focus starts on the choice in use, the arrows walk the choices and Esc goes back to the option', async ({ page }) => {
    const errors = await openGame(page);
    await startScene(page, 'beat-lanes', {});
    await waitForScene(page, 'beat-lanes');
    const focused = () => page.evaluate(() => (window.__game.scene.getScene('beat-lanes') as unknown as { focusedButton?: { labelText: string } }).focusedButton?.labelText ?? null);
    await page.keyboard.press('Shift+F10');
    await expect.poll(focused).toBe('Where the row runs');
    await page.keyboard.press('Enter');
    const inUse = await page.evaluate(() => (window.__game.scene.getScene('beat-lanes') as unknown as { lanes: { place: string }[] }).lanes[0]!.place);
    await expect.poll(focused).toBe(inUse === 'above' ? 'The row of dots above the staff' : 'The row of dots between the staves');
    const names: (string | null)[] = [];
    for (let i = 0; i < 3; i++) {
      names.push(await focused());
      await page.keyboard.press('ArrowRight');
    }
    // round the three choices and back to the first, never an option of the ring
    expect(new Set(names).size).toBe(3);
    expect(names).not.toContain('Where the row runs');
    expect(await focused()).toBe(names[0]);
    await page.keyboard.press('Escape');
    expect(await bubbleOpen(page, 'beat-lanes')).toBe(true);
    expect(await focused()).toBe('Where the row runs');
    await page.keyboard.press('Escape');
    expect(await bubbleOpen(page, 'beat-lanes')).toBe(false);
    expectNoErrors(errors);
  });
});

test.describe('the bubble on a phone (ft_1_20.AC22)', () => {
  // a phone held sideways: a small screen with touch only, as the browser reports a mobile device
  test.use({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });

  test('ft_1_20.AC22 on a phone a long press opens the bubble and it stays open after the finger lifts, so the next tap picks an option', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    const bar = await artPoint(page, 'practice', 230, 60);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...bar, id: 0 }] });
    await page.waitForTimeout(800);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(400);
    expect(await bubbleOpen(page, 'practice')).toBe(true);
    const option = await buttonPoint(page, 'practice', await lastButton(page, 'practice', 'Section'));
    await page.touchscreen.tap(option.x, option.y);
    await expect.poll(() => picking(page)).toBe('first');
    expectNoErrors(errors);
  });

  test('ft_1_20.AC22 on a phone a tap on More opens the bubble and it stays open after the finger lifts', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    const more = await buttonPoint(page, 'practice', await lastButton(page, 'practice', 'More'));
    await page.touchscreen.tap(more.x, more.y);
    await page.waitForTimeout(400);
    expect(await bubbleOpen(page, 'practice')).toBe(true);
    expectNoErrors(errors);
  });
});
