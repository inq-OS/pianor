// Covers ft_1_07.AC6, ft_1_07.AC9, ft_1_07.AC10 (the name box, the main menu's names, deleting a player), ft_Y_13.AC1 (the room's arrows).
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, addPlayer, adminConfirmed, clickButton, expectNoErrors, leaveRoom, openAdminPage, openAdminPlayer, openGame, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';

const players = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.profiles.length as number);

/** The name box's caret, as drawn now: its alpha and whether it shows. */
const caret = (page: Page) =>
  page.evaluate(() => {
    const found = (window.__game.scene.getScene('name') as unknown as { root: { list: { name: string; alpha: number; visible: boolean }[] } }).root.list.find((o) => o.name === 'caret');
    return found ? { alpha: found.alpha, visible: found.visible } : null;
  });

test.describe('the page before the game', () => {
  test('while the game\'s scripts load the page shows its splash, not an empty window, and the game\'s first picture takes it away', async ({ page }) => {
    let open = (): void => undefined;
    const held = new Promise<void>((resolve) => (open = resolve));
    await page.route(/assets\/phaser-.*\.js/u, async (route) => {
      await held;
      await route.continue();
    });
    const opening = openGame(page, '?device=virtual', 'en', 'profiles');
    await expect(page.locator('#splash img')).toBeVisible();
    if (process.env.SPLASH_SHOTS) await page.screenshot({ path: `${process.env.SPLASH_SHOTS}/splash.png` });
    open();
    const errors = await opening;
    await waitForScene(page, 'profiles');
    await expect(page.locator('#splash')).toHaveCount(0);
    expectNoErrors(errors);
  });
});

test.describe('a start that fails', () => {
  test.use({ allowPageErrors: true });

  test('when a script of the game does not load, the splash goes, so the page never seems to load for ever', async ({ page }) => {
    await page.route(/assets\/phaser-.*\.js/u, (route) => route.abort());
    await page.goto('/?device=virtual');
    await expect(page.locator('#splash')).toHaveCount(0);
  });
});

test.describe('the name box and the names', () => {
  test('ft_1_07.AC10 the new player\'s name box asks for the name over its plate, and its caret never vanishes while it blinks', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await waitForScene(page, 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'New player'));
    await waitForScene(page, 'name');
    expect(await sceneTexts(page, 'name')).toContain('Your name?');
    await expect(page.locator('#name-field')).toHaveAttribute('aria-label', 'Your name?');
    // over two blinks the caret is shown each time it is looked at, full or faint
    for (let i = 0; i < 4; i++) {
      const now = await caret(page);
      expect(now?.visible).toBe(true);
      expect(now!.alpha).toBeGreaterThanOrEqual(0.5);
      await page.waitForTimeout(300);
    }
    expectNoErrors(errors);
  });

  test('ft_1_07.AC6 when the name field has no focus (a page in a frame), a press anywhere on the screen gives it, and the letters typed then are taken', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await waitForScene(page, 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'New player'));
    await waitForScene(page, 'name');
    await page.evaluate(() => (document.getElementById('name-field') as HTMLInputElement).blur());
    expect(await page.evaluate(() => document.activeElement?.id)).not.toBe('name-field');
    // a press on the bare cover, well away from the box and the buttons
    const canvas = (await page.locator('canvas').boundingBox())!;
    await page.mouse.click(canvas.x + canvas.width * 0.5, canvas.y + canvas.height * 0.8);
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('name-field');
    await page.keyboard.type('MARI');
    await expect.poll(() => sceneTexts(page, 'name')).toContain('MARI');
    expectNoErrors(errors);
  });

  test('ft_1_07.AC10 a name of twelve letters, the most the box takes, is written whole on the main menu', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await waitForScene(page, 'profiles');
    await addPlayer(page, 'ABCDEFGHIJKL');
    // in the room it is too long for the shield's band: it hangs whole on a ribbon over the shield's point
    await expect.poll(() => page.evaluate(() => {
      const list = (window.__game.scene.getScene('profile') as unknown as { root: { list: { name: string; width: number }[] } }).root.list;
      return list.some((o) => o.name === 'shieldRibbon');
    })).toBe(true);
    expect(await page.evaluate(() => ((window.__game.scene.getScene('profile') as unknown as { root: { list: { name: string; width: number }[] } }).root.list.find((o) => o.name === 'shieldName')?.width ?? 0))).toBeGreaterThan(60); // all twelve letters, far wider than the shield's 36
    await leaveRoom(page);
    expect(await sceneTexts(page, 'profiles')).toContain('ABCDEFGHIJKL');
    expectNoErrors(errors);
  });

  test('ft_1_07.AC9 ft_1_07.AC15 a player is deleted from their own page only after Yes on the question; No keeps them; the last player cannot be deleted', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await waitForScene(page, 'profiles');
    await openAdminPage(page);
    const first = () => page.evaluate(() => window.__game.registry.get('context').profiles.profiles[0].name as string);
    // No on the question deletes nobody
    const before = await players(page);
    await openAdminPlayer(page, await first());
    await clickButton(page, 'adminPlayer', await sceneButton(page, 'adminPlayer', 'Delete'));
    await expect.poll(() => sceneTexts(page, 'adminPlayer')).toContain(`Delete ${await first()} and all their progress?`);
    await clickButton(page, 'adminPlayer', await sceneButton(page, 'adminPlayer', 'No'));
    await expect.poll(() => sceneButton(page, 'adminPlayer', 'Delete')).toBeGreaterThanOrEqual(0);
    expect(await players(page)).toBe(before);
    // the others go, each from their own page, asked about and deleted with Yes; the list comes back saying so
    while ((await players(page)) > 1) {
      const count = await players(page);
      if (!(await activeScenes(page)).includes('adminPlayer')) {
        await clickButton(page, 'adminPlayers', await sceneButton(page, 'adminPlayers', await first()));
        await waitForScene(page, 'adminPlayer');
      }
      await adminConfirmed(page, 'adminPlayer', 'Delete');
      await waitForScene(page, 'adminPlayers');
      expect(await players(page)).toBe(count - 1);
      expect(await sceneTexts(page, 'adminPlayers')).toContain('Deleted.');
    }
    // the last player's Delete is locked: it asks nothing and does nothing
    await clickButton(page, 'adminPlayers', await sceneButton(page, 'adminPlayers', await first()));
    await waitForScene(page, 'adminPlayer');
    await clickButton(page, 'adminPlayer', await sceneButton(page, 'adminPlayer', 'Delete'));
    expect((await sceneTexts(page, 'adminPlayer')).some((t) => /^Delete .+\?$/.test(t))).toBe(false);
    expect(await players(page)).toBe(1);
    expectNoErrors(errors);
  });

  test('ft_Y_13.AC1 in the room Right goes through the things in their order across the screen, and Left goes back from the door to the telephone on the round table', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await waitForScene(page, 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    const focusedLabel = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('profile') as unknown as { focusables(): { focused: boolean; options: { label: string } }[] };
      return scene.focusables().find((b) => b.focused)?.options.label ?? null;
    });
    const walk = async (key: string, steps: number) => {
      const seen: (string | null)[] = [];
      for (let i = 0; i < steps; i++) {
        await page.keyboard.press(key);
        seen.push(await focusedLabel());
      }
      return seen;
    };
    await page.keyboard.press('ArrowRight'); // the first key only shows the ring
    // walk Right until Kiur, then on: the things in the room, left to right
    for (let i = 0; i < 12 && (await focusedLabel()) !== 'Kiur'; i++) await page.keyboard.press('ArrowRight');
    expect(await focusedLabel()).toBe('Kiur');
    expect(await walk('ArrowRight', 5)).toEqual(['Telephone', 'Piano', 'Your card', 'Exercises', 'Door']);
    expect(await walk('ArrowLeft', 5)).toEqual(['Backpack', 'Exercises', 'Your card', 'Piano', 'Telephone']);
    expectNoErrors(errors);
  });

  for (const lang of ['en', 'et'] as const) {
    test(`the page says the language it is in (${lang})`, async ({ page }) => {
      const errors = await openGame(page, '?device=virtual', lang, 'profiles');
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(lang);
      expectNoErrors(errors);
    });
  }
});
