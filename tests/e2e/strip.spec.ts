import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScene, buttonPoint, clickButton, clickToolbar, expectNoErrors, misplacedWriting, openBubbleFromMore, openGame, sceneButton, waitForScene } from './helpers';

/**
 * The frame of every screen but the teacher's (ft_1_20, d282): a slim strip of pinned actions at the foot only where a screen
 * pins some, with no text on it; the rest in the bubble. Back (the door) and Settings (the gear) stay in the top corners where
 * the toolbar had them, each a solid boxed button on its own plate. The player is in the room: the name on the shield, the shield
 * opens the player's card.
 */
const SCREENS = [
  // not the main menu: it paints every row itself, with its own board of plates in the band's wood (ft_1_07)
  ['profile', {}],
  ['menu', {}],
  ['settings', {}],
  ['practice', { chartId: 'little-steps' }],
  ['editor', {}],
  ['noteTrainer', {}],
] as const;

type Box = { x: number; y: number; width: number; height: number };

const startScene = (page: Page, key: string, data: object = {}) =>
  page.evaluate(({ k, d }) => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start(k, d); }, { k: key, d: data });

/** The frame as the scene drew it: the main area, Back and Settings, the strip's cells and every button, and the texts drawn on the strip. */
const frame = (page: Page) =>
  page.evaluate(() => {
    const scene = window.__game.scene.getScenes(true)[0] as unknown as {
      px: { width: number; height: number };
      mainRows: number;
      buttons: { rect: Box; press(): void; objects: unknown[] }[];
      toolbarButtons: { back: { rect: Box } | null; settings: { rect: Box } | null; items: { rect: Box }[] };
      root: { list: { pixelText?: boolean; text: string; y: number; visible: boolean }[] };
    };
    return {
      px: scene.px,
      rows: scene.mainRows,
      back: scene.toolbarButtons.back?.rect ?? null,
      settings: scene.toolbarButtons.settings?.rect ?? null,
      items: scene.toolbarButtons.items.map((b) => b.rect),
      all: scene.buttons.map((b) => b.rect),
      bandTexts: scene.root.list.filter((o) => o.pixelText === true && o.visible && o.text !== '' && o.y >= scene.mainRows && !scene.buttons.some((btn) => btn.objects.includes(o))).map((o) => o.text),
    };
  });

const gearAlpha = (page: Page) =>
  page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { toolbarButtons: { settings: { objects: { alpha: number }[] } } }).toolbarButtons.settings.objects[0]!.alpha);

test.describe('the strip and the corners (ft_1_20, d282)', () => {
  test('ft_1_20.AC10 ft_1_20.AC2 ft_1_20.AC21 a screen with pinned actions has the strip at its foot, one without has none; Back and Settings in the same top corners and nothing above the main area', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    let first: Awaited<ReturnType<typeof frame>> | null = null;
    for (const [key, data] of SCREENS) {
      await startScene(page, key, data);
      await waitForScene(page, key);
      const f = await frame(page);
      // the main area is every row above the strip: 163 of 180 with one, all 180 without
      expect(f.rows, key).toBe(f.items.length > 0 ? 163 : 180);
      for (const r of f.all) expect(r.y, key).toBeGreaterThanOrEqual(0);
      // no text on the strip: only the words on its buttons, which are not loose texts
      expect(f.bandTexts, key).toEqual([]);
      for (const r of f.items) expect(r.y, key).toBeGreaterThanOrEqual(f.rows);
      // the door and the gear where the toolbar had them: the top corners
      for (const r of [f.back, f.settings].filter((b): b is Box => b !== null)) expect(r.y + r.height, key).toBeLessThanOrEqual(20);
      if (f.back) expect(f.back.x, key).toBe(4);
      if (f.settings) expect(f.settings.x + f.settings.width, key).toBe(f.px.width - 4);
      if (key !== 'settings') expect(f.settings, key).not.toBeNull();
      first ??= f;
      if (f.settings && first.settings) expect(f.settings, key).toEqual(first.settings);
      if (f.back && first.back) expect(f.back, key).toEqual(first.back);
      if (f.back && f.settings) {
        expect(f.back.y, key).toBe(f.settings.y);
      }
    }
    expectNoErrors(errors);
  });

  test('ft_1_20.AC6 the door and the gear stand solid on their own plate over every screen, the door the same as on the teacher\'s toolbar, and each names itself in a bubble', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    type Corner = { alpha: number; icon: number[]; iconOnly: boolean; picture: boolean; look: string };
    type Drawn = { objects: { alpha: number }[]; options: { icon?: { pixels: ArrayLike<number> }; iconOnly?: boolean; picture?: unknown; look?: string } } | null;
    const corners = (key: string) =>
      page.evaluate((k) => {
        const scene = window.__game.scene.getScene(k) as unknown as { toolbarButtons: { back: Drawn; settings: Drawn } };
        const one = (b: Drawn): Corner | null => b && {
          alpha: Math.min(...b.objects.map((o) => o.alpha)), icon: Array.from(b.options.icon?.pixels ?? []), iconOnly: b.options.iconOnly === true,
          picture: b.options.picture !== undefined, look: b.options.look ?? 'button',
        };
        return { back: one(scene.toolbarButtons.back), settings: one(scene.toolbarButtons.settings) };
      }, key);
    await page.evaluate(() => window.__game.registry.get('context').teacher.lock.check('pianor'));
    await startScene(page, 'teacher', {});
    await waitForScene(page, 'teacher');
    const toolbarDoor = (await corners('teacher')).back!;
    for (const [key, data] of [['menu', {}], ['songs', {}], ['pieces', {}], ['settings', {}], ['results', { chartId: 'little-steps' }], ['beat-lanes', { chartId: 'little-steps' }]] as const) {
      await startScene(page, key, data);
      await waitForScene(page, key);
      const c = await corners(key);
      for (const b of [c.back, c.settings].filter((x): x is Corner => x !== null)) {
        // solid with the pointer elsewhere: a boxed button on its plate, not a bare faded picture over the book
        expect(b.alpha, key).toBe(1);
        expect(b.picture, key).toBe(false);
        expect(b.iconOnly, key).toBe(true);
      }
      // one look for Back on every screen: the toolbar's boxed door
      expect(c.back, key).toEqual(toolbarDoor);
    }
    await startScene(page, 'menu');
    await waitForScene(page, 'menu');
    const index = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('menu') as unknown as { buttons: unknown[]; toolbarButtons: { settings: unknown } };
      return scene.buttons.indexOf(scene.toolbarButtons.settings);
    });
    const point = await buttonPoint(page, 'menu', index);
    await page.mouse.move(point.x, point.y);
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { toolbarButtons: { settings: { tooltipShown: string | null } } }).toolbarButtons.settings.tooltipShown)).toBe('Settings');
    const canvas = (await page.locator('canvas').boundingBox())!;
    await page.mouse.move(canvas.x + 5, canvas.y + 300);
    expect(await gearAlpha(page)).toBe(1);
    expectNoErrors(errors);
  });

  test('ft_1_20.AC13 in the room the name is on the shield, and the shield opens the player\'s card, which Esc closes', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'profile');
    await waitForScene(page, 'profile');
    const texts = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { root: { list: { pixelText?: boolean; sharpText?: boolean; text: string }[] } }).root.list.filter((o) => o.pixelText === true || o.sharpText === true).map((o) => o.text));
    // the name is written into the shield (part of the shield, not a separate bubble): a picture on its grid, no loose text
    expect(await texts()).not.toContain('TUVI');
    expect(await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { root: { list: { name: string }[] } }).root.list.some((o) => o.name === 'shieldName'))).toBe(true);
    const shield = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('profile') as unknown as { buttons: { label?: unknown; labelFit(): { label: string } }[] };
      return scene.buttons.findIndex((b) => b.labelFit().label === 'Your card');
    });
    expect(shield).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'profile', shield);
    await expect.poll(async () => (await texts()).includes('Reading')).toBe(true);
    expect(await texts()).toEqual(expect.arrayContaining(['Rank 1', '0 XP', '0 / 100 to rank 2']));
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await texts()).includes('Reading')).toBe(false);
    expect(await activeScene(page)).toBe('profile');
    expectNoErrors(errors);
  });

  test('ft_1_20.AC13 in the room the backpack opened over the player\'s card closes the card, and the empty bag says so in its tooltip with no words on it', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'profile');
    await waitForScene(page, 'profile');
    const labelled = (label: string) => page.evaluate((l) => (window.__game.scene.getScene('profile') as unknown as { buttons: { labelFit(): { label: string } }[] }).buttons.findIndex((b) => b.labelFit().label === l), label);
    const state = () => page.evaluate(() => {
      const s = window.__game.scene.getScene('profile') as unknown as { cardOpen: boolean; menuOpen: boolean; menu: { buttons: { options: { tooltip?: string; iconOnly?: boolean } }[] } | null };
      return { card: s.cardOpen, menu: s.menuOpen, inside: (s.menu?.buttons ?? []).map((b) => ({ tooltip: b.options.tooltip, iconOnly: b.options.iconOnly })) };
    });
    await clickButton(page, 'profile', await labelled('Your card'));
    await expect.poll(async () => (await state()).card).toBe(true);
    await clickButton(page, 'profile', await labelled('Backpack'));
    await expect.poll(async () => (await state()).menu).toBe(true);
    const open = await state();
    expect(open.card).toBe(false);
    expect(open.inside).toEqual([{ tooltip: 'Nothing in the backpack yet', iconOnly: true }]);
    expectNoErrors(errors);
  });

  test('ft_1_20.AC14 in the room a contour lights round the shield under the pointer and goes when it leaves; an object wakes instead and gets none (ft_1_20.AC15)', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'profile');
    await waitForScene(page, 'profile');
    const lit = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { root: { list: { name: string; visible: boolean }[] } }).root.list.filter((o) => o.name.startsWith('hover:') && o.visible).map((o) => o.name));
    const index = (label: string) => page.evaluate((l) => (window.__game.scene.getScene('profile') as unknown as { buttons: { labelFit(): { label: string } }[] }).buttons.findIndex((b) => b.labelFit().label === l), label);
    expect(await lit()).toEqual([]);
    for (const [label, contours] of [['Your card', ['hover:shield']], ['Piano', []]] as const) {
      const at = await index(label);
      expect(at, label).toBeGreaterThanOrEqual(0);
      const point = await buttonPoint(page, 'profile', at);
      // the room draws itself once more when it has read who is out today, which drops the hover until the pointer moves again
      await expect.poll(async () => {
        await page.mouse.move(point.x, point.y);
        return lit();
      }, label).toEqual(contours);
    }
    const shield = await buttonPoint(page, 'profile', await index('Your card'));
    await page.mouse.move(shield.x, shield.y);
    await expect.poll(lit).toEqual(['hover:shield']);
    const canvas = (await page.locator('canvas').boundingBox())!;
    await page.mouse.move(canvas.x + 2, canvas.y + canvas.height - 2);
    await expect.poll(lit).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_1_20.AC2 the Settings cell opens the settings screen and its Back cell returns to the screen it came from', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'noteTrainer');
    await waitForScene(page, 'noteTrainer');
    await clickToolbar(page, 'settings');
    await waitForScene(page, 'settings');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'noteTrainer');
    expectNoErrors(errors);
  });

  test('ft_1_20.AC10 the strip needs no switch, and the teacher screen keeps the toolbar and draws no strip', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'menu');
    await waitForScene(page, 'menu');
    // the piece book pins nothing (d350): its tools are a bookmark, and the main area runs to the screen's foot
    expect((await frame(page)).rows).toBe(180);
    await page.evaluate(() => window.__game.registry.get('context').teacher.lock.check('pianor')); // her password (ft_1_26.AC1)
    await startScene(page, 'teacher', {});
    await waitForScene(page, 'teacher');
    const f = await frame(page);
    // the toolbar's Back above the main area (her screen has no Settings), and the main area runs to the screen's foot
    expect(f.back!.y + f.back!.height).toBeLessThanOrEqual(0);
    expect(f.rows).toBeGreaterThan(150);
    expect(await page.evaluate(() => (window.__game.scene.getScene('teacher') as unknown as { bandShown: boolean }).bandShown)).toBe(false);
    expectNoErrors(errors);
  });
});

/** The index of the button whose label (its word, also when it shows only its picture) is `label` on scene `key`, or -1. */
const labelled = (page: Page, key: string, label: string) =>
  page.evaluate(({ k, l }) => (window.__game.scene.getScene(k) as unknown as { buttons: { labelFit(): { label: string } }[] }).buttons.findIndex((b) => b.labelFit().label === l), { k: key, l: label });

/** Click the button labelled `label` with the real mouse; one not on the screen is looked for in the bubble, opened from More. */
async function press(page: Page, key: string, label: string): Promise<void> {
  if ((await labelled(page, key, label)) < 0) await openBubbleFromMore(page, key);
  await expect.poll(() => labelled(page, key, label), label).toBeGreaterThanOrEqual(0);
  await clickButton(page, key, await labelled(page, key, label));
}

/** Where the staff is drawn and every button that is not in the strip or a top corner (a button over the staff's top strip is allowed). */
const staffAndStrays = (page: Page, key: string) =>
  page.evaluate((k) => {
    const scene = window.__game.scene.getScene(k) as unknown as {
      px: { height: number; scale: number };
      mainRows: number;
      cornerStrip: { rows: number };
      buttons: { rect: Box; labelFit(): { label: string }; options: { tooltip?: string } }[];
      staffTop?: number;
      staffHeight?: number;
      playSession?: { staffView: { top?: number } | null };
    };
    const strip = scene.cornerStrip.rows;
    return {
      strip,
      rows: scene.mainRows,
      strays: scene.buttons.filter((b) => b.rect.y < scene.mainRows && b.rect.y + b.rect.height > strip).map((b) => b.labelFit().label),
      editorStaffRows: scene.staffHeight === undefined ? null : scene.staffHeight / scene.px.scale,
    };
  }, key);

test.describe('the screens\' buttons in the strip and the bubble (ft_1_20.AC8)', () => {
  test('ft_1_20.AC8 practice has no bars: its tools are strip cells, settings and bubble options, and the staff gets the rest', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps' });
    await waitForScene(page, 'practice');
    const f = await staffAndStrays(page, 'practice');
    // nothing but the staff between the corners' strip and the strip at the foot
    expect(f.strays).toEqual([]);
    expect(f.rows - f.strip).toBeGreaterThanOrEqual(100);
    const state = () => page.evaluate(() => {
      const s = window.__game.scene.getScene('practice') as unknown as { percent: number; listening: boolean; hints: { noteNames: boolean }; clickOn: boolean };
      return { percent: s.percent, listening: s.listening, names: s.hints.noteNames, click: s.clickOn };
    });
    // the tempo cells: slower, the percent (a press puts it back to 100), faster
    await press(page, 'practice', '-');
    await expect.poll(async () => (await state()).percent).toBe(90);
    await press(page, 'practice', '90%');
    await expect.poll(async () => (await state()).percent).toBe(100);
    // the preferences are on the settings bar (ft_1_20.AC31): each opens above its button and stays open
    await clickButton(page, 'practice', await sceneButton(page, 'practice', 'Note names'));
    await expect.poll(async () => (await state()).names).toBe(true);
    await clickButton(page, 'practice', await sceneButton(page, 'practice', 'Click'));
    await expect.poll(async () => (await state()).click).toBe(true);
    await page.keyboard.press('Escape');
    await press(page, 'practice', 'Listen');
    await expect.poll(async () => (await state()).listening).toBe(true);
    await press(page, 'practice', 'Stop');
    await expect.poll(async () => (await state()).listening).toBe(false);
    expectNoErrors(errors);
  });

  test('ft_1_20.AC5 a section\'s tempo ramp is an option of the bubble: its panel opens over the staff\'s foot and Esc closes it', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'practice', { chartId: 'little-steps', section: { first: 0, last: 1 } });
    await waitForScene(page, 'practice');
    const open = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { rampOpen: boolean }).rampOpen);
    expect(await labelled(page, 'practice', 'Clean')).toBe(-1);
    await press(page, 'practice', 'Tempo ramp');
    await expect.poll(open).toBe(true);
    expect(await labelled(page, 'practice', 'Clean')).toBeGreaterThanOrEqual(0);
    await page.keyboard.press('Escape');
    await expect.poll(open).toBe(false);
    expect(await activeScene(page)).toBe('practice');
    expectNoErrors(errors);
  });

  test('ft_1_20.AC8 the piece maker has no rows: the writer opens every length, the wheel still cycles and steps its choices (ft_1_20.AC16), the bubble\'s finger menu sets the selected note\'s finger, the title is in the top strip', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'editor', {});
    await waitForScene(page, 'editor');
    const f = await staffAndStrays(page, 'editor');
    expect(f.strays).toEqual([]);
    expect(f.editorStaffRows).toBeGreaterThanOrEqual(100);
    const length = () => page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { length: string }).length);
    expect(await length()).toBe('quarter');
    // the writer (Notes): pressed, it opens the lengths; a pick sets the length and closes it
    const menuOpen = () => page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { menuOpen: boolean }).menuOpen);
    const lengthCells = () =>
      page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { buttons: { labelFit(): { label: string } }[] }).buttons.map((b) => b.labelFit().label).filter((l) => ['1', '3/4', '1/2', '1/4', '1/8'].includes(l)));
    expect(await lengthCells()).toEqual([]);
    await press(page, 'editor', 'Notes');
    await expect.poll(menuOpen).toBe(true);
    expect(await lengthCells()).toEqual(['1', '3/4', '1/2', '1/4', '1/8']);
    await press(page, 'editor', '1/8');
    await expect.poll(length).toBe('eighth');
    expect(await menuOpen()).toBe(false);
    await press(page, 'editor', 'Notes');
    await press(page, 'editor', '1/2');
    await expect.poll(length).toBe('half');
    // the wheel over the writer steps through its choices as its menu lists them: up is the one before (half to dotted half, ft_1_20.AC16)
    const item = await buttonPoint(page, 'editor', await labelled(page, 'editor', 'Notes'));
    await page.mouse.move(item.x, item.y);
    await page.mouse.wheel(0, -100);
    await expect.poll(length).toBe('dottedHalf');
    await page.mouse.wheel(0, 100);
    await expect.poll(length).toBe('half');
    // away from a note on the staff the wheel still cycles the length: up is longer (half to whole; it skips the dotted lengths, ft_1_02d.AC3)
    const staff = await page.evaluate(() => {
      const s = window.__game.scene.getScene('editor') as unknown as { staffTop: number; staffHeight: number };
      const canvas = document.querySelector('canvas')!;
      const rect = canvas.getBoundingClientRect();
      // the middle of the staff area, a little left of its right end: free time of the empty piece, no note
      return { x: rect.left + rect.width * 0.9, y: rect.top + ((s.staffTop + s.staffHeight / 2) / canvas.height) * rect.height };
    });
    await page.mouse.move(staff.x, staff.y);
    await page.mouse.wheel(0, -100);
    await expect.poll(length).toBe('whole');
    // a note to work on: written by the virtual piano, then selected
    await page.evaluate(() => {
      const d = window.__virtualDevice!;
      d.press(60, 80);
      d.release(60);
    });
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { history: { present: { notes: unknown[] } } }).history.present.notes.length)).toBe(1);
    await page.evaluate(() => {
      const s = window.__game.scene.getScene('editor') as unknown as { history: { present: { notes: object[] } }; select(ref: object): void };
      s.select(s.history.present.notes[0]!);
    });
    // the fingers are an option of the bubble on the selected note
    await press(page, 'editor', 'Fingers');
    await press(page, 'editor', '3');
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { history: { present: { notes: { finger?: number }[] } } }).history.present.notes[0]!.finger)).toBe(3);
    // no Piece item: the title field is always in the top strip
    expect(await labelled(page, 'editor', 'Piece')).toBe(-1);
    await expect(page.locator('#editor-title')).toBeVisible();
    expect(await activeScene(page)).toBe('editor');
    expectNoErrors(errors);
  });

  test('ft_1_20.AC8 the piece maker\'s writer cell keeps its small sign and its purple ground after its length changes by the wheel or its menu', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'editor', {});
    await waitForScene(page, 'editor');
    // the writer cell's picture as drawn: the sign alone, no bigger than the strip's sign room (22 fine pixels), and still armed
    const writer = () =>
      page.evaluate(() => {
        const b = (window.__game.scene.getScene('editor') as unknown as { lengthItem: { iconArt: { width: number; height: number }; armed: boolean } }).lengthItem;
        return { size: Math.max(b.iconArt.width, b.iconArt.height), armed: b.armed };
      });
    expect(await writer()).toEqual({ size: expect.any(Number), armed: true });
    expect((await writer()).size).toBeLessThanOrEqual(22);
    const length = () => page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { length: string }).length);
    const item = await buttonPoint(page, 'editor', await labelled(page, 'editor', 'Notes'));
    await page.mouse.move(item.x, item.y);
    await page.mouse.wheel(0, 100);
    await expect.poll(length).not.toBe('quarter');
    expect((await writer()).armed).toBe(true);
    expect((await writer()).size).toBeLessThanOrEqual(22);
    await press(page, 'editor', 'Notes');
    await press(page, 'editor', '1/8');
    await expect.poll(length).toBe('eighth');
    expect((await writer()).armed).toBe(true);
    expect((await writer()).size).toBeLessThanOrEqual(22);
    // the rests key (0) turns the writer to rests: still armed, its sign a rest's, its word Rests
    await page.mouse.move(5, 5);
    await page.keyboard.press('Digit0');
    await expect.poll(() => labelled(page, 'editor', 'Rests')).toBeGreaterThanOrEqual(0);
    expect((await writer()).armed).toBe(true);
    expect((await writer()).size).toBeLessThanOrEqual(22);
    expectNoErrors(errors);
  });

  test('ft_1_20.AC9 the score screen\'s two buttons are the strip\'s actions', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await startScene(page, 'results', { chartId: 'little-steps' });
    await waitForScene(page, 'results');
    const f = await frame(page);
    expect(f.items.length).toBe(2);
    for (const r of f.items) expect(r.y).toBeGreaterThanOrEqual(f.rows);
    await press(page, 'results', 'Play');
    await waitForScene(page, 'practice');
    expectNoErrors(errors);
  });
});

/** Every screen written in the open book, and those with a title near the corners. */
const WRITTEN: readonly [string, (page: Page) => Promise<object>][] = [
  ['menu', async () => ({})],
  ['settings', async () => ({ page: 0 })],
  ['settings', async () => ({ page: 1 })],
  ['settings', async () => ({ page: 2 })],
  ['beat-lanes', async () => ({})],
  ['songs', async () => ({})],
  ['song', async () => ({ chartId: 'pebble-hop' })],
  ['earTrainer', async () => ({})],
  ['results', async () => ({ chartId: 'little-steps' })],
  ['teacherGate', async () => ({})],
  ['teacher', async () => ({ view: 'week' })],
  ['teacher', async () => ({ view: 'homework' })],
  ['teacher', async () => ({ view: 'setup' })],
  ['teacherPiece', async (page) => ({ player: await page.evaluate(() => window.__game.registry.get('context').profiles.profile.id as string) })],
];

test.describe('writing in its place (ft_1_20 rule 3)', () => {
  for (const lang of ['en', 'et'] as const) {
    for (const [key, data] of WRITTEN) {
      test(`ft_1_20.AC2 no text lies under the corner boxes or off the open book's pages: ${key} ${data.toString().includes('page: 1') ? '(learning) ' : data.toString().includes('page: 2') ? '(sound) ' : /view: \W(\w+)/.exec(data.toString())?.[1] ?? ''} in ${lang}`, async ({ page }) => {
        const errors = await openGame(page, '?device=virtual', lang);
        // the teacher's screens are behind her password, pianor by default: the gate opens them
        if (key.startsWith('teacher') && key !== 'teacherGate') {
          await startScene(page, 'teacherGate');
          await waitForScene(page, 'teacherGate');
          await page.keyboard.type('pianor');
          await page.keyboard.press('Enter');
          await waitForScene(page, 'teacher');
        }
        await startScene(page, key, await data(page));
        await waitForScene(page, key);
        expect(await misplacedWriting(page, key)).toEqual([]);
        expectNoErrors(errors);
      });
    }
  }
});
