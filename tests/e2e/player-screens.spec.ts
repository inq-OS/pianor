// Covers ft_1_07.AC1, ft_1_07.AC2, ft_1_07.AC3, ft_1_07.AC4, ft_1_07.AC6, ft_1_07.AC8, ft_1_07.AC10, ft_1_32.AC25, ft_1_62.AC13.
// The main menu (who is playing, and free play), the player's room (the profile screen, with Settings and Quit), the book
// (song list) and the admin page with its name picker. progress.spec.ts covers the first checks; these tests add the
// buttons and the paths it did not reach.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScene, addPlayer, adminConfirmed, openAdminPlayer, allMenuTitles, firstMenuTitles, showMenuPageWith, bookTool, buttonPoint, clickButton, clickToolbar, expectNoErrors, firstPieceOffered, lastButton, lookDone, goToMainMenu, letGameRun, letteredTexts, letteringPainted, menuButton, nameDone, openAdminPage, openCardChoices, openGame, openPiece, pickUnderGear, playerName, profileButton, sceneButton, sceneTexts, typeName, waitForScene, leaveRoom } from './helpers';

/** The main menu: from the piece list, the room's Quit goes there (`goToMainMenu`). */
const openProfiles = async (page: Page) => {
  await goToMainMenu(page);
};

/** Open a player's room (the profile screen) from the main menu. */
const openDashboard = async (page: Page, name: string) => {
  await openProfiles(page);
  await clickButton(page, 'profiles', await profileButton(page, name));
  await waitForScene(page, 'profile');
};

/** Open the admin page for the active player (its button sits on the main menu). */
const openAdmin = async (page: Page) => {
  await openProfiles(page);
  await openAdminPage(page);
};

/**
 * The most drawing the main menu of eight players may take, new names among them, in milliseconds: their lettering is
 * painted one a frame after it (painting all at once took most of a second).
 */
const LETTERED_MENU_BUDGET_MS = 250;

const profileCount = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.profiles.length as number);

const buttonActive = (page: Page, key: string) =>
  page.evaluate((k) => (window.__game.scene.getScene(k).buttons as { active: boolean }[]).map((b) => b.active), key);

test.describe('a new install (ft_1_07.AC1)', () => {
  test('ft_1_07.AC1 makes no player: it opens on the name box with no Back, and the typed name is the only player', async ({ page }) => {
    // no `?players=test`: what a family's first start sees
    await page.goto('/?device=virtual&lang=en&intro=0&loop=timer');
    await page.waitForFunction(() => window.__game !== undefined);
    await waitForScene(page, 'name');
    const toolbarBack = () => page.evaluate(() => Boolean((window.__game.scene.getScene('name') as unknown as { toolbarButtons: { back?: unknown } }).toolbarButtons.back));
    expect(await toolbarBack()).toBe(false);
    expect(await profileCount(page)).toBe(0);
    await typeName(page, 'ANNA');
    await lookDone(page);
    expect(await playerName(page)).toBe('ANNA');
    expect(await page.evaluate(() => (window.__game.registry.get('context').profiles.profiles as { name: string }[]).map((p) => p.name))).toEqual(['ANNA']);
    // the next start asks nothing: the main menu with that one player
    await page.reload();
    await page.waitForFunction(() => window.__game !== undefined);
    await waitForScene(page, 'profiles');
    expect(await sceneTexts(page, 'profiles')).toContain('ANNA');
    expect(await profileCount(page)).toBe(1);
  });
});

test.describe('main menu (ft_1_07.AC2)', () => {
  test('one written line per player, the active one marked, then the outlined "+" for a new player, the keyboard, the academic hat and the gear with Credits and Admin under it; no heading and no Free play (ft_1_12.AC1)', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    const texts = await sceneTexts(page, 'profiles');
    expect(texts).toEqual(expect.arrayContaining(['TUVI', 'VINT', 'KIUR', 'PÄÄSU']));
    // no name board (the title goes to the sky later), no "Who is playing?" (the choice is implied), and the "+", the piano and the gear are pictures
    for (const gone of ['Pianor', 'Who is playing?', 'New player', 'Credits', 'Admin', 'Piece maker', 'Credits and admin']) expect(texts).not.toContain(gone);
    // the four players come first, in order; TUVI is the active player of a new game and so the only marked line
    const active = await buttonActive(page, 'profiles');
    expect(active.slice(0, 4)).toEqual([true, false, false, false]);
    expect(await profileButton(page, 'New player')).toBe(4);
    expect(await profileButton(page, 'Piece maker')).toBe(5);
    // the academic hat between the piano and the gear opens the teacher's screen (ft_1_26.AC1, d145)
    expect(await profileButton(page, 'Teacher')).toBe(6);
    expect(await profileButton(page, 'Credits and admin')).toBe(7);
    expect(await profileButton(page, 'Free play')).toBe(-1);
    // Credits and Admin are under the gear, and nothing else
    expect(await profileButton(page, 'Credits')).toBe(-1);
    await clickButton(page, 'profiles', 7);
    expect(await profileButton(page, 'Credits')).toBe(9);
    expect(await profileButton(page, 'Admin')).toBe(10);
    expect(await profileButton(page, 'Teacher')).toBe(6);
    expectNoErrors(errors);
  });

  test('ft_1_07.AC16 the door in the top left corner leaves the game: the window is told to close, and a goodbye shows where it stays open', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { closeCalls: number }).closeCalls = 0;
      window.close = () => void ((window as unknown as { closeCalls: number }).closeCalls += 1);
    });
    // the test server would really stop on this call: answer it here
    let quitCalls = 0;
    await page.route('**/home-api/quit', (route) => {
      quitCalls += 1;
      return route.fulfill({ status: 200, body: '{}' });
    });
    const errors = await openGame(page);
    await openProfiles(page);
    const door = await profileButton(page, 'Leave the game');
    expect(door).toBe(8);
    await clickButton(page, 'profiles', door);
    await waitForScene(page, 'goodbye');
    expect(quitCalls).toBe(1);
    expect(await page.evaluate(() => (window as unknown as { closeCalls: number }).closeCalls)).toBe(1);
    expect(await sceneTexts(page, 'goodbye')).toEqual(['You can close this window.']);
    expectNoErrors(errors);
  });

  test('ft_1_07.AC10 New player asks for a name, then adds the player and opens its room', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    const before = await profileCount(page);
    await addPlayer(page, 'KAI');
    expect(await profileCount(page)).toBe(before + 1);
    expect(await playerName(page)).toBe('KAI');
    await waitForScene(page, 'profile'); // the room: the name on the shield, the level in its card (ft_1_20.AC13)
    expectNoErrors(errors);
  });

  test('ft_1_07.AC10 a name another player has is refused on the name box, and Back adds nobody', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    const before = await profileCount(page);
    await clickButton(page, 'profiles', await profileButton(page, 'New player'));
    await typeName(page, 'VINT');
    await expect.poll(() => sceneTexts(page, 'name')).toContain('Another player has this name.');
    expect(await profileCount(page)).toBe(before);
    await clickToolbar(page, 'back'); // the door (ft_1_20)
    await waitForScene(page, 'profiles');
    expect(await profileCount(page)).toBe(before);
    expectNoErrors(errors);
  });

  test('a name of twelve of the widest letters is written whole on its line of the main menu', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await page.evaluate(async () => {
      const profiles = window.__game.registry.get('context').profiles;
      for (const name of ['WWWWWWWWWWWW', 'MMMMMMMMMMMM']) await profiles.createPlayer(name);
    });
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI')); // redraw the menu by leaving and coming back
    await waitForScene(page, 'profile');
    await leaveRoom(page);
    const texts = await sceneTexts(page, 'profiles');
    expect(texts).toEqual(expect.arrayContaining(['WWWWWWWWWWWW', 'MMMMMMMMMMMM']));
    expectNoErrors(errors);
  });

  test('the players are written on the scroll in the display lettering, Estonian letters too, each inside its slanted line; a name it cannot write is sharp', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await page.evaluate(async () => {
      const profiles = window.__game.registry.get('context').profiles;
      for (const name of ['ÕIE-LIIS', 'ŽANNA ÜLLE', 'WÕÄÖÜMMWWMMW', 'ZOË']) await profiles.createPlayer(name);
    });
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI')); // redraw the menu by leaving and coming back
    await waitForScene(page, 'profile');
    await leaveRoom(page);
    await letteringPainted(page, 'profiles');
    const drawn = await page.evaluate(() => {
      type Box = { left: number; top: number; right: number; bottom: number };
      type Text = { lettering?: boolean; sharpText?: boolean; visible: boolean; text: string; x: number; y: number; letterBox: Box };
      type Button = { objects: unknown[]; rect: { x: number; y: number; width: number; height: number } };
      const scene = window.__game.scene.getScene('profiles') as unknown as { root: { list: Text[] }; buttons: Button[] };
      // the sheet's lines are the only buttons 80 cells wide; each slants up to the right by 8 degrees, as its letters do
      const lines = scene.buttons.filter((b) => b.rect.width === 80), rise = 80 * Math.tan((8 * Math.PI) / 180);
      const foot = Math.max(...lines.map((b) => b.rect.y + b.rect.height));
      return scene.root.list.filter((o) => o.sharpText === true && o.visible).map((o) => {
        const line = lines.find((b) => b.objects.includes(o));
        const ink = { left: o.x + o.letterBox.left, top: o.y + o.letterBox.top, right: o.x + o.letterBox.right, bottom: o.y + o.letterBox.bottom };
        const inside = line !== undefined && ink.left >= line.rect.x && ink.right <= line.rect.x + line.rect.width && ink.top >= line.rect.y - rise && ink.bottom <= foot + 2;
        return { text: o.text, lettered: o.lettering === true, inside };
      });
    });
    for (const name of ['TUVI', 'PÄÄSU', 'ÕIE-LIIS', 'ŽANNA ÜLLE', 'WÕÄÖÜMMWWMMW']) expect(drawn, name).toContainEqual({ text: name, lettered: true, inside: true });
    // the lettering has no Ë: that name is written in the sharp text
    expect(drawn.find((d) => d.text === 'ZOË')?.lettered).toBe(false);
    expectNoErrors(errors);
  });

  test('eight new names on the main menu show at once in the sharp text and are lettered one a frame, so the screen never stalls; leaving it frees their pictures', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    type Scene = { redraw(): void; letteringPending: number; events: { on(e: string, f: () => void): void; off(e: string, f: () => void): void } };
    const drawn = await page.evaluate(async () => {
      const profiles = window.__game.registry.get('context').profiles;
      for (const name of ['ÕNNE', 'ÄÄRE-ÜLO', 'ŠÖÖR', 'ŽÜRII']) await profiles.createPlayer(name);
      const scene = window.__game.scene.getScene('profiles') as unknown as Scene;
      const started = performance.now();
      scene.redraw();
      const took = performance.now() - started;
      const queued = scene.letteringPending;
      // what is still to paint after each frame: one fewer a frame at most
      const left = await new Promise<number[]>((done) => {
        const seen: number[] = [];
        const look = () => {
          seen.push(scene.letteringPending);
          if (scene.letteringPending > 0) return;
          scene.events.off('postupdate', look);
          done(seen);
        };
        scene.events.on('postupdate', look);
      });
      return { took, queued, left, players: profiles.profiles.length };
    });
    expect(drawn.players).toBe(8);
    // the four names never written before wait for their pictures; the sheet is drawn without painting them
    expect(drawn.queued).toBeGreaterThanOrEqual(4);
    expect(drawn.took, 'drawing the main menu of eight players').toBeLessThan(LETTERED_MENU_BUDGET_MS);
    [drawn.queued, ...drawn.left].forEach((n, i, all) => { if (i > 0) expect(all[i - 1]! - n).toBeLessThanOrEqual(1); });
    expect(await letteredTexts(page, 'profiles')).toEqual(expect.arrayContaining(['ÕNNE', 'ÄÄRE-ÜLO', 'ŠÖÖR', 'ŽÜRII']));
    // a screen left removes the pictures its lettering made
    const lettering = () => page.evaluate(() => window.__game.textures.getTextureKeys().filter((k) => k.startsWith('lettering:')));
    const menu = await lettering();
    expect(menu.length).toBeGreaterThan(0);
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    // the room letters the title on its map itself (core_26)
    expect((await lettering()).filter((k) => menu.includes(k))).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_1_07.AC10 New player is gone once there are eight players', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    await page.evaluate(async () => {
      const profiles = window.__game.registry.get('context').profiles;
      for (let i = profiles.profiles.length; i < 8; i += 1) await profiles.createPlayer(`P${i}`);
    });
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI')); // redraw the menu by leaving and coming back
    await waitForScene(page, 'profile');
    await leaveRoom(page);
    expect(await profileCount(page)).toBe(8);
    expect(await profileButton(page, 'New player')).toBe(-1);
    expectNoErrors(errors);
  });
});

test.describe('saves that cannot be kept', () => {
  test('with no IndexedDB and no localStorage the main menu says progress cannot be saved, where a player is picked', async ({ page }) => {
    await page.addInitScript(() => {
      indexedDB.open = () => { throw new Error('blocked by the test'); };
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked by the test'); } });
    });
    await openGame(page, '?device=virtual', 'en', 'profiles');
    expect(await sceneTexts(page, 'profiles')).toContain('Progress cannot be saved on this device.');
  });

  test('a player whose save cannot be read stays on the main menu, greyed, and says why; a broken practice log costs only the bar history', async ({ page }) => {
    await openGame(page, '?device=virtual', 'en', 'profiles');
    // damage VINT's profile document and TUVI's practice log, as a failing disk or a hand edit would
    await page.evaluate(async () => {
      const profiles = window.__game.registry.get('context').profiles as { profiles: { id: string; name: string }[]; options: { repository: { store: { set(k: string, v: string): Promise<void> } } } };
      const id = (name: string) => profiles.profiles.find((p) => p.name === name)!.id;
      await profiles.options.repository.store.set(`pianor/v1/player/${id('VINT')}/profile`, '{"name":"VINT","settings":"x"}');
      await profiles.options.repository.store.set(`pianor/v1/player/${id('TUVI')}/practiceLog`, 'xx{');
    });
    await page.reload();
    await page.waitForFunction(() => window.__game?.scene.getScenes(true).some((s) => s.scene.key === 'profiles' && (s as unknown as { loading?: boolean }).loading !== true));
    const lines = await page.evaluate(() => (window.__game.scene.getScene('profiles').buttons as { options: { label: string; tooltip?: string }; disabled: boolean }[])
      .filter((b) => ['TUVI', 'VINT', 'KIUR', 'PÄÄSU'].includes(b.options.label)).map((b) => [b.options.label, b.disabled, b.options.tooltip ?? '']));
    expect(lines).toEqual([['TUVI', false, ''], ['KIUR', false, ''], ['PÄÄSU', false, ''], ['VINT', true, "This player's save cannot be read. A copy is kept."]]);
  });

  test('a player open in one window does not open in a second, so the two cannot write over each other; another player still opens (d159)', async ({ page, context }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    const second = await context.newPage();
    const secondErrors = await openGame(second, '?device=virtual', 'en', 'profiles');
    await clickButton(second, 'profiles', await profileButton(second, 'TUVI'));
    await expect.poll(() => sceneTexts(second, 'profiles')).toContain('This player is open in another window.');
    expect(await second.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key))).not.toContain('profile');
    await clickButton(second, 'profiles', await profileButton(second, 'KIUR'));
    await waitForScene(second, 'profile');
    expectNoErrors(errors);
    expectNoErrors(secondErrors);
  });

  test('with saves working the main menu has no such line', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    expect(await sceneTexts(page, 'profiles')).not.toContain('Progress cannot be saved on this device.');
    expectNoErrors(errors);
  });
});

test.describe('the room (ft_1_07.AC3, ft_1_07.AC4)', () => {
  test('Back on the room asks Change player? and Yes goes back to the main menu', async ({ page }) => {
    const errors = await openGame(page);
    await openDashboard(page, 'VINT');
    await leaveRoom(page);
    expectNoErrors(errors);
  });

  test('Settings from the room opens the settings for that player, and Back returns to the room', async ({ page }) => {
    const errors = await openGame(page);
    await openDashboard(page, 'VINT');
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Settings'));
    await waitForScene(page, 'settings');
    expect(await playerName(page)).toBe('VINT');
    await clickButton(page, 'settings', await sceneButton(page, 'settings', 'Back'));
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });

  test('the piano opens the piece list for practice, and its Back returns to the room', async ({ page }) => {
    const errors = await openGame(page);
    await openDashboard(page, 'VINT');
    await clickButton(page, 'profile', 0); // the piano
    await waitForScene(page, 'menu');
    await clickButton(page, 'menu', await menuButton(page, 'Back'));
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });

  test('the room has no book: the piano alone opens the piece list (ft_1_12.AC1)', async ({ page }) => {
    const errors = await openGame(page);
    await openDashboard(page, 'VINT');
    expect(await sceneButton(page, 'profile', 'Book')).toBe(-1);
    await clickButton(page, 'profile', 0); // the piano
    await waitForScene(page, 'menu');
    await openPiece(page, 'Little Steps');
    expectNoErrors(errors);
  });
});

test.describe('admin page (ft_1_07.AC6, AC15)', () => {
  test('export saves the active player as a file named for them', async ({ page }) => {
    const errors = await openGame(page);
    await openAdmin(page);
    await page.evaluate(() => {
      const files = window.__game.registry.get('context').files;
      files.download = (name: string, text: string) => ((window as unknown as { __exported: unknown }).__exported = { name, text });
    });
    await openAdminPlayer(page);
    await clickButton(page, 'adminPlayer', await sceneButton(page, 'adminPlayer', 'Export')); // no question: export changes nothing
    await expect.poll(() => sceneTexts(page, 'adminPlayer')).toContain('Saved to a file.');
    const exported = await page.evaluate(() => (window as unknown as { __exported: { name: string; text: string } }).__exported);
    expect(exported.name).toBe('pianor-TUVI.json');
    expect(JSON.parse(exported.text)).toMatchObject({ format: 'pianor-profile', exportVersion: 2, documents: { profile: { name: 'TUVI' } } });
    expectNoErrors(errors);
  });

  test('import of a saved file adds a new player and opens its dashboard', async ({ page }) => {
    const errors = await openGame(page);
    await openAdmin(page);
    const exported = await page.evaluate(() => window.__game.registry.get('context').profiles.exportActive() as Promise<string>);
    await page.evaluate((text) => {
      window.__game.registry.get('context').files.pick = async () => text;
    }, exported);
    const before = await profileCount(page);
    await clickButton(page, 'admin', await sceneButton(page, 'admin', 'Players'));
    await waitForScene(page, 'adminPlayers');
    await adminConfirmed(page, 'adminPlayers', 'Import');
    await waitForScene(page, 'profile');
    expect(await profileCount(page)).toBe(before + 1);
    expectNoErrors(errors);
  });

  test('Back from the name picker returns to the admin page and renames nothing', async ({ page }) => {
    const errors = await openGame(page);
    await openAdmin(page);
    await openAdminPlayer(page);
    await adminConfirmed(page, 'adminPlayer', 'Rename');
    await waitForScene(page, 'name');
    // the ask, written over the plate, names the player renamed; it is the name field's accessible name too
    await expect(page.locator('#name-field')).toHaveAttribute('aria-label', 'New name for TUVI');
    expect(await sceneTexts(page, 'name')).toContain('New name for TUVI');
    // no instructions on the name box
    expect(await sceneTexts(page, 'name')).not.toContain('Tap the letters');
    await clickToolbar(page, 'back'); // the door (ft_1_20)
    await waitForScene(page, 'adminPlayer');
    expect(await sceneTexts(page, 'adminPlayer')).not.toContain('Renamed.');
    expect(await playerName(page)).toBe('TUVI');
    expectNoErrors(errors);
  });

  test('ft_1_07.AC6 the name box has no letter buttons: the name is typed on the computer keyboard and shown in its box', async ({ page }) => {
    const errors = await openGame(page);
    await openAdmin(page);
    await openAdminPlayer(page);
    await adminConfirmed(page, 'adminPlayer', 'Rename');
    await waitForScene(page, 'name');
    const labels = () => page.evaluate(() => (window.__game.scene.getScene('name').buttons as { options: { label: string } }[]).map((b) => b.options.label));
    expect((await labels()).filter((l) => /^\p{Lu}$/u.test(l))).toEqual([]);
    await page.keyboard.type('MA1');
    // a key that is not a name letter is not taken
    await expect.poll(() => sceneTexts(page, 'name')).toContain('MA');
    await page.keyboard.press('Backspace');
    await page.keyboard.type('ARI');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'adminPlayer');
    expect(await playerName(page)).toBe('MARI');
    expectNoErrors(errors);
  });

  test('ft_1_07.AC6 a tablet types into the see-through field over the name box: it is focused, keeps only name letters and its caret stays at the end', async ({ page }) => {
    const errors = await openGame(page);
    await openAdmin(page);
    await openAdminPlayer(page);
    await adminConfirmed(page, 'adminPlayer', 'Rename');
    await waitForScene(page, 'name');
    const field = page.locator('#name-field');
    await expect(field).toBeFocused();
    // the field lies over the canvas, so a tap on the box lands on it and brings up a tablet's keyboard
    const box = (await field.boundingBox())!;
    const canvas = (await page.locator('canvas').boundingBox())!;
    expect(box.width).toBeGreaterThan(50);
    expect(box.x).toBeGreaterThanOrEqual(canvas.x);
    expect(box.x + box.width).toBeLessThanOrEqual(canvas.x + canvas.width);
    // a tablet's keyboard writes text, not keys: what is no name letter goes, the rest in capitals
    await field.fill('mõ1ri');
    await expect.poll(() => sceneTexts(page, 'name')).toContain('MÕRI');
    expect(await field.inputValue()).toBe('MÕRI');
    // a tap anywhere on the box puts the field's own caret back at the end, where the game draws its red one
    await field.click({ position: { x: 2, y: box.height / 2 } });
    expect(await field.evaluate((f: HTMLInputElement) => [f.selectionStart, f.selectionEnd])).toEqual([4, 4]);
    await page.keyboard.press('Enter');
    await waitForScene(page, 'adminPlayer');
    expect(await playerName(page)).toBe('MÕRI');
    expectNoErrors(errors);
  });

  test('ft_1_07.AC6 a name takes Q, W and one space or hyphen between letters, and drops one left at its end', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    await clickButton(page, 'profiles', await profileButton(page, 'New player'));
    await waitForScene(page, 'name');
    // the plate asks what goes on it
    expect(await sceneTexts(page, 'name')).toContain('Your name?');
    await page.keyboard.type('mari--liis');
    await expect.poll(() => sceneTexts(page, 'name')).toContain('MARI-LIIS');
    await page.keyboard.press('Enter');
    await lookDone(page);
    expect(await playerName(page)).toBe('MARI-LIIS');
    await leaveRoom(page);
    await clickButton(page, 'profiles', await profileButton(page, 'New player'));
    await waitForScene(page, 'name');
    await page.keyboard.type(' william ');
    await expect.poll(() => sceneTexts(page, 'name')).toContain('WILLIAM ');
    await page.keyboard.press('Enter');
    await lookDone(page);
    expect(await playerName(page)).toBe('WILLIAM');
    expectNoErrors(errors);
  });

  test('the admin screens\' titles stand clear of the Back door in the top left corner', async ({ page }) => {
    const errors = await openGame(page);
    await openAdmin(page);
    for (const key of ['admin', 'adminPlayers', 'adminPassword', 'adminGate']) {
      await page.evaluate((k) => {
        for (const s of window.__game.scene.getScenes(true)) window.__game.scene.stop(s.scene.key);
        window.__game.scene.start(k);
      }, key);
      await waitForScene(page, key);
      const clash = await page.evaluate((k) => {
        type Box = { left: number; top: number; right: number; bottom: number };
        type Text = { pixelText?: boolean; sharpText?: boolean; visible: boolean; text: string; x: number; y: number; scaleX: number; scaleY: number; letterBox: Box };
        const scene = window.__game.scene.getScene(k) as unknown as { root: { list: Text[] }; toolbarButtons: { back: { box: { x: number; y: number; width: number; height: number } } | null } };
        const back = scene.toolbarButtons.back!.box;
        return scene.root.list
          .filter((o) => (o.pixelText === true || o.sharpText === true) && o.visible && o.text.trim() !== '')
          .filter((o) => o.x + o.letterBox.left * o.scaleX < back.x + back.width && back.x < o.x + o.letterBox.right * o.scaleX && o.y + o.letterBox.top * o.scaleY < back.y + back.height && back.y < o.y + o.letterBox.bottom * o.scaleY)
          .map((o) => o.text);
      }, key);
      expect([key, clash]).toEqual([key, []]);
    }
    expectNoErrors(errors);
  });

  test('the admin gate draws the box the password is typed into, as the teacher\'s gate does', async ({ page }) => {
    const errors = await openGame(page);
    for (const key of ['adminGate', 'teacherGate']) {
      await page.evaluate((k) => {
        for (const s of window.__game.scene.getScenes(true)) window.__game.scene.stop(s.scene.key);
        window.__game.scene.start(k);
      }, key);
      await waitForScene(page, key);
      const field = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { root: { list: { name: string }[] } }).root.list.some((o) => o.name === 'passwordField'), key);
      expect([key, await field()]).toEqual([key, true]);
    }
    expectNoErrors(errors);
  });

  test('ft_1_07.AC15 the admin menu\'s buttons write their words on one baseline', async ({ page }) => {
    const errors = await openGame(page);
    await openAdmin(page);
    const baselines = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('admin') as unknown as { buttons: { box: { x: number; y: number; height: number }; label: { y: number; height: number; text: string } | null }[] };
      // where the capitals stand on their baseline, from the button's top
      return scene.buttons.filter((b) => b.box.height === 14 && b.label).map((b) => b.label!.y + b.label!.height - b.box.y);
    });
    expect(baselines.length).toBeGreaterThan(4);
    expect(new Set(baselines).size).toBe(1);
    expectNoErrors(errors);
  });

  test('Enter on a blank name is refused on the picker as Done is', async ({ page }) => {
    const errors = await openGame(page);
    await openAdmin(page);
    await openAdminPlayer(page);
    await adminConfirmed(page, 'adminPlayer', 'Rename');
    await waitForScene(page, 'name');
    await page.keyboard.press('Enter');
    await expect.poll(() => sceneTexts(page, 'name')).toContain('The name cannot be empty.');
    expect(await activeScene(page)).toBe('name');
    expect(await playerName(page)).toBe('TUVI');
    expectNoErrors(errors);
  });

  for (const lang of ['en', 'et'] as const) {
    test(`why a name was refused is written inside the name plate's rule, in ${lang}`, async ({ page }) => {
      const errors = await openGame(page, '?device=virtual', lang, 'profiles');
      await clickButton(page, 'profiles', await profileButton(page, lang === 'en' ? 'New player' : 'Uus mängija'));
      await waitForScene(page, 'name');
      await page.keyboard.type('tuvi');
      await page.keyboard.press('Enter');
      await expect.poll(async () => (await sceneTexts(page, 'name')).length).toBeGreaterThan(1);
      const placed = await page.evaluate(() => {
        type Text = { pixelText?: boolean; sharpText?: boolean; visible: boolean; text: string; x: number; y: number; scaleX: number; scaleY: number; letterBox: { left: number; top: number; right: number; bottom: number } };
        const scene = window.__game.scene.getScene('name') as unknown as { root: { list: Text[] }; plateBox: { x: number; y: number; w: number; h: number; rule: number } };
        const p = scene.plateBox;
        const inside = { left: p.x + p.rule, top: p.y + p.rule, right: p.x + p.w - p.rule, bottom: p.y + p.h - p.rule };
        return scene.root.list
          // the ask stands above the plate (ft_1_07): only the writing on the plate counts here
          .filter((o) => (o.pixelText === true || o.sharpText === true) && o.visible && o.text.trim() !== '' && o.text !== 'TUVI' && o.y >= p.y)
          .map((o) => {
            const box = { left: o.x + o.letterBox.left * o.scaleX, top: o.y + o.letterBox.top * o.scaleY, right: o.x + o.letterBox.right * o.scaleX, bottom: o.y + o.letterBox.bottom * o.scaleY };
            return { text: o.text, inside: box.left >= inside.left && box.top >= inside.top && box.right <= inside.right && box.bottom <= inside.bottom };
          });
      });
      expect(placed.length).toBe(1);
      if (lang === 'en') expect(placed[0]!.text.replace(/\n/g, ' ')).toBe('Another player has this name.');
      expect(placed).toEqual([{ text: placed[0]!.text, inside: true }]);
      expectNoErrors(errors);
    });
  }

  test('a blank name is refused on the picker and the player keeps the old name', async ({ page }) => {
    const errors = await openGame(page);
    await openAdmin(page);
    await openAdminPlayer(page);
    await adminConfirmed(page, 'adminPlayer', 'Rename');
    await waitForScene(page, 'name');
    await clickButton(page, 'name', await nameDone(page)); // Done, with nothing typed: the box stays open and says why
    await expect.poll(() => sceneTexts(page, 'name')).toContain('The name cannot be empty.');
    expect(await playerName(page)).toBe('TUVI');
    expectNoErrors(errors);
  });
});

/** The index of a button on a screen, by its label (the pixel buttons keep their text). */
const buttonIndex = (page: Page, sceneKey: string, label: string) =>
  page.evaluate(
    ({ key, text }) => (window.__game.scene.getScene(key).buttons as { objects: { text?: string }[] }[]).findIndex((b) => b.objects.some((o) => o.text === text)),
    { key: sceneKey, text: label },
  );

test.describe('admin gate, pages and password', () => {
  test('a wrong password stays on the gate and the right one opens the admin page', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    await pickUnderGear(page, 'Admin');
    await waitForScene(page, 'adminGate');
    // the letters typed are the password's: the computer-keyboard piano (Z X C ... are its keys) plays none of them
    await page.evaluate(() => {
      const w = window as unknown as { typedNotes: number[] };
      w.typedNotes = [];
      (window.__game.registry.get('context') as { keyboard: { onNote(listener: (e: { midi: number }) => void): void } }).keyboard.onNote((e) => w.typedNotes.push(e.midi));
    });
    await page.keyboard.type('zxc');
    for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace');
    await page.keyboard.type('nope');
    await page.keyboard.press('Enter');
    await expect.poll(() => sceneTexts(page, 'adminGate')).toContain('Wrong password. Try again.');
    expect(await page.evaluate(() => (window as unknown as { typedNotes: number[] }).typedNotes)).toEqual([]);
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'admin');
    expectNoErrors(errors);
  });

  test('the admin gate lays a password field over its box, so a tablet\'s own keyboard can type the password', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    await pickUnderGear(page, 'Admin');
    await waitForScene(page, 'adminGate');
    const field = page.locator('#password-field');
    await expect(field).toHaveAttribute('type', 'password');
    // a page in a frame cannot take the focus at once: a press on the screen gives it to the field
    await page.evaluate(() => (document.getElementById('password-field') as HTMLInputElement).blur());
    const canvas = (await page.locator('canvas').boundingBox())!;
    await page.mouse.click(canvas.x + canvas.width * 0.5, canvas.y + canvas.height * 0.8);
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('password-field');
    // a soft keyboard writes into the field with no key names: the text arrives as input
    await field.fill('pianor');
    await expect.poll(() => sceneTexts(page, 'adminGate')).toContain('******');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'admin');
    await expect(field).toHaveCount(0);
    expectNoErrors(errors);
  });

  test('ft_1_07.AC15 the admin screen offers the hardware test and the password, with no Pages button and no draft switch in a dev server', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    await openAdminPage(page);
    const texts = await sceneTexts(page, 'admin');
    expect(texts).toEqual(expect.arrayContaining(['Hardware test', 'Change password']));
    expect(texts).not.toContain('Pages');
    expect(texts.some((t) => t.startsWith('Drafts:'))).toBe(false);
    expectNoErrors(errors);
  });

  test('ft_0_07.AC3 the piano switch on the admin screen turns the light piano on and off while the game runs, and is kept on this device', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    await openAdminPage(page);
    const sound = () => page.evaluate(() => (window.__game.registry.get('context') as { audio: { piano: { sound: string } } }).audio.piano.sound);
    expect(await sound()).toBe('auto');
    await clickButton(page, 'admin', await buttonIndex(page, 'admin', 'Piano: automatic'));
    await expect.poll(() => sceneTexts(page, 'admin')).toContain('Piano: keyboard');
    await clickButton(page, 'admin', await buttonIndex(page, 'admin', 'Piano: keyboard'));
    await expect.poll(() => sceneTexts(page, 'admin')).toContain('Piano: full');
    expect(await sound()).toBe('full');
    await clickButton(page, 'admin', await buttonIndex(page, 'admin', 'Piano: full'));
    await expect.poll(() => sceneTexts(page, 'admin')).toContain('Piano: light');
    expect(await sound()).toBe('light');
    // kept: a reload starts with the light piano
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(window.__game?.registry.get('context'))), { timeout: 20_000 }).toBe(true);
    await expect.poll(sound).toBe('light');
    expectNoErrors(errors);
  });

  test('a choice whose save ends after the student left the screen does not bring that screen back over the one shown', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    await openAdminPage(page);
    // the save waits until it is let go, as a slow disk or home server makes it wait
    await page.evaluate(() => {
      const { admin } = window.__game.registry.get('context') as { admin: { setPianoSound(to: string): Promise<void> } };
      const save = admin.setPianoSound.bind(admin);
      const free = new Promise<void>((done) => { (window as unknown as { letGo: () => void }).letGo = done; });
      admin.setPianoSound = (to) => free.then(() => save(to));
    });
    await clickButton(page, 'admin', await buttonIndex(page, 'admin', 'Piano: automatic'));
    await page.keyboard.press('Escape');
    const shown = () => page.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key));
    await expect.poll(shown).toEqual(['profiles']);
    await page.evaluate(() => (window as unknown as { letGo: () => void }).letGo());
    await letGameRun(page, 5);
    expect(await shown()).toEqual(['profiles']);
    expectNoErrors(errors);
  });

  test('ft_1_07.AC15 a slow export that ends on another player\'s admin page leaves that page as it is', async ({ page }) => {
    const errors = await openGame(page);
    await openAdmin(page);
    await page.evaluate(() => {
      const { profiles, files } = window.__game.registry.get('context');
      const free = new Promise<void>((done) => { (window as unknown as { letGo: () => void }).letGo = done; });
      const save = profiles.exportPlayer.bind(profiles);
      profiles.exportPlayer = (id: string) => free.then(() => save(id));
      files.download = () => undefined;
    });
    await openAdminPlayer(page);
    const [first, other] = await page.evaluate(() => window.__game.registry.get('context').profiles.profiles.slice(0, 2).map((p: { id: string }) => p.id) as string[]);
    await clickButton(page, 'adminPlayer', await sceneButton(page, 'adminPlayer', 'Export'));
    const shown = () => page.evaluate(() => (window.__game.scene.getScene('adminPlayer') as unknown as { id: string }).id);
    expect(await shown()).toBe(first);
    await page.evaluate((id) => { (window.__game.scene.getScene('adminPlayer') as unknown as { scene: { start(key: string, data: object): void } }).scene.start('adminPlayer', { id }); }, other!);
    await expect.poll(shown).toBe(other);
    await page.evaluate(() => (window as unknown as { letGo: () => void }).letGo());
    await letGameRun(page, 5);
    expect(await shown()).toBe(other);
    expect(await sceneTexts(page, 'adminPlayer')).not.toContain('Saved to a file.');
    expectNoErrors(errors);
  });

  test('ft_0_07.AC4 the piano switch on EZ-220 plays the notes of the game on the attached keyboard, on channel 1 (0-based)', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    await openAdminPage(page);
    await clickButton(page, 'admin', await buttonIndex(page, 'admin', 'Piano: automatic'));
    await expect.poll(() => sceneTexts(page, 'admin')).toContain('Piano: keyboard');
    // the virtual EZ-220 is attached: a note the game plays goes to it on channel 1 (0x91), and none on the light channel 0
    const sent = await page.evaluate(() => {
      const w = window as unknown as { __virtualDevice: { output: { sent: { data: number[] }[] } }; __game: { registry: { get(k: string): { audio: { piano: { noteOn(m: number, v: number): void; noteOff(m: number): void; playsOnKeyboard: boolean } } } } } };
      const piano = w.__game.registry.get('context').audio.piano;
      const before = w.__virtualDevice.output.sent.length;
      piano.noteOn(67, 80);
      piano.noteOff(67);
      return { onKeyboard: piano.playsOnKeyboard, data: w.__virtualDevice.output.sent.slice(before).map((m) => m.data) };
    });
    expect(sent).toEqual({ onKeyboard: true, data: [[0x91, 67, 80], [0x81, 67, 0]] });
    await clickButton(page, 'admin', await buttonIndex(page, 'admin', 'Piano: keyboard'));
    await expect.poll(() => sceneTexts(page, 'admin')).toContain('Piano: full');
    expectNoErrors(errors);
  });

  test('changing the password refuses a wrong old one, then the new one opens the admin page', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    await openAdminPage(page);
    await clickButton(page, 'admin', await buttonIndex(page, 'admin', 'Change password'));
    await waitForScene(page, 'adminPassword');
    // a wrong old password: refused, nothing changed
    await page.keyboard.type('vale');
    await page.keyboard.press('Tab');
    await page.keyboard.type('uus');
    await page.keyboard.press('Tab');
    await page.keyboard.type('uus');
    await page.keyboard.press('Enter');
    await expect.poll(() => sceneTexts(page, 'adminPassword')).toContain('The old password is wrong.');
    // the right old password, a new one, and its repeat
    await page.keyboard.type('pianor');
    await page.keyboard.press('Tab');
    await page.keyboard.type('uus');
    await page.keyboard.press('Tab');
    await page.keyboard.type('uus');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'admin');
    // a few frames for the screen just started (a click in its first frame was sometimes lost under load)
    const frame = await page.evaluate(() => window.__game.loop.frame);
    await page.waitForFunction((f) => window.__game.loop.frame >= f + 5, frame);
    // lock, then back to the gate: the old password is refused, the new one opens the admin page
    await clickButton(page, 'admin', await buttonIndex(page, 'admin', 'Lock'));
    await waitForScene(page, 'profiles');
    await pickUnderGear(page, 'Admin');
    await waitForScene(page, 'adminGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await expect.poll(() => sceneTexts(page, 'adminGate')).toContain('Wrong password. Try again.');
    await page.keyboard.type('uus');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'admin');
    expectNoErrors(errors);
  });
});

test.describe('the admin unlock window (ft_1_07.AC8)', () => {
  test('ft_1_07.AC8 after the password, Admin opens without it until the lock is pressed', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    await openAdminPage(page);
    await clickButton(page, 'admin', await buttonIndex(page, 'admin', 'Back'));
    await waitForScene(page, 'profiles');
    await pickUnderGear(page, 'Admin');
    await waitForScene(page, 'admin'); // still open: no gate
    await clickButton(page, 'admin', await buttonIndex(page, 'admin', 'Lock'));
    await waitForScene(page, 'profiles');
    await pickUnderGear(page, 'Admin');
    await waitForScene(page, 'adminGate');
    expectNoErrors(errors);
  });

  test('ft_1_07.AC8 an admin screen goes to the gate once the admin features lock', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    await openAdminPage(page);
    // the 30 minutes run out: lock behind the screen's back and start it again, as its timer would
    await page.evaluate(() => {
      window.__game.registry.get('context').admin.lock();
      window.__game.scene.start('admin');
    });
    await waitForScene(page, 'adminGate');
    expectNoErrors(errors);
  });
});

/** The indices of every button of a scene labelled `label`, in drawing order (the step buttons repeat on each line). */
const sceneButtonsLabelled = (page: Page, key: string, label: string) => page.evaluate(
  ({ k, text }) => (window.__game.scene.getScene(k).buttons as { options: { label: string } }[]).flatMap((b, i) => (b.options.label === text ? [i] : [])),
  { k: key, text: label },
);

test.describe("the teacher's screen behind the academic hat (ft_1_26)", () => {
  test("ft_1_26.AC1 her own password opens it, pianor by default, and the gate says it is a child lock", async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
    await waitForScene(page, 'teacherGate');
    expect((await sceneTexts(page, 'teacherGate')).join(' ')).toContain('child lock');
    await page.screenshot({ path: 'test-results/teacher-gate.png' });
    await page.keyboard.type('teacher');
    await page.keyboard.press('Enter');
    // written on the register's page, line by line: the sentence may wrap
    await expect.poll(async () => (await sceneTexts(page, 'teacherGate')).join(' ')).toContain('Wrong password. Try again.');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    await expect.poll(() => sceneTexts(page, 'teacher')).toEqual(expect.arrayContaining(['This week', 'Nothing played in the last 7 days.']));
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Homework'));
    await expect.poll(() => sceneTexts(page, 'teacher')).toEqual(expect.arrayContaining(['No curriculum pieces yet.', 'Start with Add a piece.']));
    await page.screenshot({ path: 'test-results/teacher-empty.png' });
    expectNoErrors(errors);
  });

  test("ft_1_26.AC2 the player's curriculum pieces show most urgent first, with colour, level and expected level", async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    await page.evaluate(async () => {
      const context = window.__game.registry.get('context');
      const id: string = context.profiles.profile.id;
      await context.profiles.saveCurriculum(id, {
        base: 85, calendar: [],
        pieces: [
          { piece: 'au-clair-de-la-lune', deadline: '1998-12-20', priority: 2 },
          { piece: 'zz-nope', deadline: '1998-12-01', priority: 9 },
        ],
      });
      window.__game.scene.start('teacher', { player: id, view: 'homework' });
    });
    await waitForScene(page, 'teacher');
    await expect.poll(async () => (await sceneTexts(page, 'teacher')).includes('zz-nope')).toBe(true);
    const texts = await sceneTexts(page, 'teacher');
    const first = texts.indexOf('zz-nope');
    expect(first).toBeGreaterThan(-1);
    // the more urgent (here: higher priority) piece first, then the other, each with its deadline, priority and expected level
    expect(texts.slice(first, first + 7)).toEqual(['zz-nope', '1 Dec', '9', '-', '94', '-', '-']);
    expect(texts.slice(first + 7, first + 14)).toEqual([expect.stringMatching(/^Au Clair/), '20 Dec', '2', '-', '87', '-', '-']);
    expect(texts).toEqual(expect.arrayContaining(['due', 'prio', 'level', 'goal', 'trend', 'gap']));
    // the key of the dots under the list
    expect(texts).toEqual(expect.arrayContaining(['few plays', 'learning', 'learned']));
    await page.screenshot({ path: 'test-results/teacher-list.png' });
    expectNoErrors(errors);
  });

  test('ft_1_26.AC3 she adds a piece, sets its priority and the base under More, and takes it off again', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Add a piece'));
    await waitForScene(page, 'teacherPiece');
    const first = await firstPieceOffered(page);
    await clickButton(page, 'teacherPiece', first);
    await expect.poll(() => sceneTexts(page, 'teacherPiece')).toContain('Priority (1 to 10)');
    const piece: string = await page.evaluate(() => (window.__game.scene.getScene('teacherPiece') as unknown as { draft: { piece: string } }).draft.piece);
    const title: string = await page.evaluate((id) => window.__game.registry.get('context').pieces.find(id).chart.title, piece);
    // priority 5 by default; one step up
    await clickButton(page, 'teacherPiece', (await sceneButtonsLabelled(page, 'teacherPiece', '+1'))[1]!);
    await clickButton(page, 'teacherPiece', await sceneButton(page, 'teacherPiece', 'More'));
    await expect.poll(() => sceneTexts(page, 'teacherPiece')).toContain('Base expectation');
    await clickButton(page, 'teacherPiece', (await sceneButtonsLabelled(page, 'teacherPiece', '-5'))[0]!);
    await clickButton(page, 'teacherPiece', await sceneButton(page, 'teacherPiece', 'Save'));
    await waitForScene(page, 'teacher');
    const curriculum = () => page.evaluate(async () => {
      const context = window.__game.registry.get('context');
      return (await context.profiles.curriculumOf(context.profiles.profile.id)).pieces;
    });
    expect(await curriculum()).toEqual([expect.objectContaining({ piece, priority: 6, overrides: { base: 80 } })]);
    // kept in the player's curriculum document over a reload of the page
    await page.reload();
    await page.waitForFunction(() => Boolean(window.__game?.registry?.get('context')?.profiles));
    expect(await curriculum()).toEqual([expect.objectContaining({ piece, priority: 6, overrides: { base: 80 } })]);
    await page.evaluate(async () => {
      const context = window.__game.registry.get('context');
      await context.teacher.lock.check('pianor');
      for (const scene of window.__game.scene.getScenes(true)) window.__game.scene.stop(scene.scene.key);
      window.__game.scene.start('teacher', { view: 'homework' });
    });
    await waitForScene(page, 'teacher');
    // the list shows it with its expected level, base 80 + priority 6
    await expect.poll(() => sceneTexts(page, 'teacher')).toContain('86');
    await clickButton(page, 'teacher', await page.evaluate((text) => (window.__game.scene.getScene('teacher').buttons as { options: { label: string } }[]).findIndex((b) => text.startsWith(b.options.label.replace(/\.$/, ''))), title));
    await waitForScene(page, 'teacherPiece');
    await clickButton(page, 'teacherPiece', await sceneButton(page, 'teacherPiece', 'Remove'));
    await waitForScene(page, 'teacher');
    expect(await curriculum()).toEqual([]);
    expectNoErrors(errors);
  });

  test("ft_1_32.AC25 Learning on her piece page shows that player's learning stats of the piece, read from their save, and Back returns to the page", async ({ page }) => {
    const errors = await openGame(page);
    const first: string = await page.evaluate(async () => {
      const context = window.__game.registry.get('context');
      const id: string = context.profiles.profile.id;
      await context.profiles.saveLearnProgress('au-clair-de-la-lune', {
        step: 1, wholeStreak: 0, recall: false, confirm: false, misses: 0, unsteady: 0, medals: [], lastDay: '1998-10-05', bpm: [90], stepBars: 1,
      });
      // another player is active: the records come from the first one's save
      await context.profiles.createPlayer('Second');
      await context.teacher.lock.check('pianor');
      for (const scene of window.__game.scene.getScenes(true)) window.__game.scene.stop(scene.scene.key);
      window.__game.scene.start('teacherPiece', { player: id, piece: 'au-clair-de-la-lune' });
      return id;
    });
    await waitForScene(page, 'teacherPiece');
    await expect.poll(() => sceneTexts(page, 'teacherPiece')).toContain('Priority (1 to 10)');
    // a change not saved yet survives the look at the stats
    await clickButton(page, 'teacherPiece', (await sceneButtonsLabelled(page, 'teacherPiece', '+1'))[1]!);
    const priority = () => page.evaluate(() => (window.__game.scene.getScene('teacherPiece') as unknown as { draft: { priority: number } | null }).draft?.priority);
    await expect.poll(priority).toBe(6);
    await clickButton(page, 'teacherPiece', await sceneButton(page, 'teacherPiece', 'Learning'));
    await waitForScene(page, 'learn-stats');
    await expect.poll(async () => (await sceneTexts(page, 'learn-stats')).some((text) => /^Au Clair.*: own tempo 90$/.test(text))).toBe(true);
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.profile.id)).not.toBe(first);
    await clickToolbar(page, 'back');
    await waitForScene(page, 'teacherPiece');
    await expect.poll(priority).toBe(6);
    expectNoErrors(errors);
  });

  test("ft_1_62.AC13 Map on her piece page shows that player's piece map, with nothing on it to press, and Back returns to the page with its unsaved change", async ({ page }) => {
    const errors = await openGame(page);
    const first: string = await page.evaluate(async () => {
      const context = window.__game.registry.get('context');
      const { id, name } = context.profiles.profile as { id: string; name: string };
      await context.profiles.saveLearnProgress('au-clair-de-la-lune', {
        step: 9, wholeStreak: 0, recall: false, confirm: false, misses: 0, unsteady: 0, medals: ['gold', 'silver', 'gold', 'gold'], lastDay: '1998-10-05', bpm: [90], stepBars: 1,
      });
      // another player is active: the map comes from the first one's save
      await context.profiles.createPlayer('Second');
      await context.teacher.lock.check('pianor');
      for (const scene of window.__game.scene.getScenes(true)) window.__game.scene.stop(scene.scene.key);
      window.__game.scene.start('teacherPiece', { player: id, piece: 'au-clair-de-la-lune' });
      return name;
    });
    await waitForScene(page, 'teacherPiece');
    await expect.poll(() => sceneTexts(page, 'teacherPiece')).toContain('Priority (1 to 10)');
    await clickButton(page, 'teacherPiece', (await sceneButtonsLabelled(page, 'teacherPiece', '+1'))[1]!);
    const priority = () => page.evaluate(() => (window.__game.scene.getScene('teacherPiece') as unknown as { draft: { priority: number } | null }).draft?.priority);
    await expect.poll(priority).toBe(6);
    // her Tempo target and More left open survive the look too
    const target = () => page.evaluate(() => (window.__game.scene.getScene('teacherPiece') as unknown as { tempoTarget: number | null }).tempoTarget);
    await expect.poll(target).toBe(100);
    await clickButton(page, 'teacherPiece', (await sceneButtonsLabelled(page, 'teacherPiece', '-5'))[0]!);
    await expect.poll(target).toBe(95);
    await clickButton(page, 'teacherPiece', await sceneButton(page, 'teacherPiece', 'More'));
    await expect.poll(() => sceneButton(page, 'teacherPiece', 'Less')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'teacherPiece', await sceneButton(page, 'teacherPiece', 'Map'));
    await waitForScene(page, 'pieceMapRead');
    // the player's own tempo stands under the learned Notes; no stage, quest, legend row or name is a button
    await expect.poll(async () => (await sceneTexts(page, 'pieceMapRead')).some((text) => /90$/.test(text))).toBe(true);
    expect(await sceneTexts(page, 'pieceMapRead')).toEqual(expect.arrayContaining(['Notes', first]));
    expect(await page.evaluate(() => (window.__game.scene.getScene('pieceMapRead') as unknown as { buttons: { options: { label?: string } }[] }).buttons.map((b) => b.options.label))).toEqual(['Back']);
    await clickToolbar(page, 'back');
    await waitForScene(page, 'teacherPiece');
    await expect.poll(priority).toBe(6);
    await expect.poll(target).toBe(95);
    expect(await sceneButton(page, 'teacherPiece', 'Less')).toBeGreaterThanOrEqual(0);
    expectNoErrors(errors);
  });

  test('ft_1_26.AC9 she sets the test days and the time and orders a test for later, each saved in the curriculum at once', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    await expect.poll(() => sceneButton(page, 'teacher', 'Tests')).toBeGreaterThan(-1);
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Tests'));
    await waitForScene(page, 'teacherTests');
    // the defaults: Sunday and Wednesday, from the start of the day, an order for an hour from now
    await expect.poll(() => sceneTexts(page, 'teacherTests')).toEqual(expect.arrayContaining(['Test days', 'We Su', 'From', '00:00', 'Test in', '1 h 0 min']));
    const saved = () => page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      return (await profiles.curriculumOf(profiles.profile.id)) as { testWeekdays?: number[]; testTime?: string; calendar: { kind: string; time?: string }[] };
    });
    await clickButton(page, 'teacherTests', await sceneButton(page, 'teacherTests', 'Mo'));
    await expect.poll(async () => (await saved()).testWeekdays).toEqual([0, 1, 3]);
    await clickButton(page, 'teacherTests', await sceneButton(page, 'teacherTests', 'We'));
    await expect.poll(async () => (await saved()).testWeekdays).toEqual([0, 1]);
    await clickButton(page, 'teacherTests', await sceneButton(page, 'teacherTests', '+1 h'));
    await expect.poll(async () => (await saved()).testTime).toBe('01:00');
    await clickButton(page, 'teacherTests', await sceneButton(page, 'teacherTests', 'Order test'));
    await expect.poll(async () => (await saved()).calendar.filter((c) => c.kind === 'test' && c.time !== undefined)).toHaveLength(1);
    await expect.poll(() => sceneTexts(page, 'teacherTests')).toContain('Ordered tests');
    expectNoErrors(errors);
  });

  test("ft_1_50.AC1 ft_1_50.AC2 ft_1_50.AC4 the admin's character dashboard: a table of the cast, a character's settings, Save keeps them for every player under the teacher's", async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await waitForScene(page, 'profiles');
    await openAdminPage(page);
    await clickButton(page, 'admin', await sceneButton(page, 'admin', 'Characters'));
    await waitForScene(page, 'adminCast');
    const texts = () => sceneTexts(page, 'adminCast');
    const press = async (label: string) => clickButton(page, 'adminCast', await sceneButton(page, 'adminCast', label));
    const stored = () => page.evaluate(async () => ((await window.__game.registry.get('context').castDefaults.read()) as { cast: unknown }).cast);
    // the table: a row each, with what it is set to for every player
    await expect.poll(texts).toEqual(expect.arrayContaining(['Character', 'When', 'How often', 'Piece', 'How hard', 'Neediness', 'Oak spirit', 'every day', '100%', '3: ✗2', 'when sent']));
    await page.screenshot({ path: 'test-results/admin-cast-table.png' });
    // a name opens its settings, where it stands and its own pieces over them
    await press('Oak spirit');
    await expect.poll(texts).toEqual(expect.arrayContaining(['Where', 'Grassy knoll', 'Level 1', 'Comes', 'yes', 'How hard']));
    await press('Off');
    await press('+1');
    await press('Harder');
    await expect.poll(texts).toEqual(expect.arrayContaining(['no', '4: ✗1', 'Not saved yet']));
    // the week's grid (ft_1_50.AC8, AC9): a drag over Monday's first eight hours turns them off, + steps the variance
    await press('Hours');
    await expect.poll(texts).toEqual(expect.arrayContaining(['When Oak spirit comes', 'How often', '±0 min']));
    await page.screenshot({ path: 'test-results/admin-cast-hours.png' });
    await dragHours(page, 'adminCast', 0, 0, 7);
    await press('+');
    await expect.poll(texts).toContain('±15 min');
    await clickToolbar(page, 'back');
    await expect.poll(texts).toEqual(expect.arrayContaining(['Where', 'days 7/7, 100%, ±15 min']));
    // shown on the page, nothing kept until Save (d286)
    expect(await stored()).toEqual({});
    await press('Save');
    await expect.poll(stored).toEqual({ characters: { puuvaim: expect.objectContaining({ on: false, neediness: 4, piece: expect.any(String), hours: { 1: [[8, 24]] }, jitter: 15 }) } });
    await page.screenshot({ path: 'test-results/admin-cast-form.png' });
    // Back returns to the table, which shows the change
    await clickToolbar(page, 'back');
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('adminCast') as unknown as { showsTable: boolean }).showsTable)).toBe(true);
    await expect.poll(texts).toEqual(expect.arrayContaining(['off', '4: ✗1']));
    // something not saved: Back from the table says so first, then leaves without saving
    await press('Oak spirit');
    await press('-1');
    await clickToolbar(page, 'back');
    await clickToolbar(page, 'back');
    // written on the right of the heading, in as many lines as it takes
    await expect.poll(async () => (await texts()).join(' ')).toContain('Back again leaves without saving.');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'admin');
    expect(await stored()).toEqual({ characters: { puuvaim: expect.objectContaining({ neediness: 4 }) } });
    // the teacher's page shows the admin's values where she set nothing for the player
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    await expect.poll(() => sceneButton(page, 'teacher', 'Characters')).toBeGreaterThan(-1);
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Characters'));
    await waitForScene(page, 'teacherCast');
    await expect.poll(() => sceneButton(page, 'teacherCast', 'Oak spirit')).toBeGreaterThan(-1);
    await clickButton(page, 'teacherCast', await sceneButton(page, 'teacherCast', 'Oak spirit'));
    await expect.poll(() => sceneTexts(page, 'teacherCast')).toEqual(expect.arrayContaining(['no', '4: ✗1']));
    expectNoErrors(errors);
  });

  test("ft_1_82.AC14 the admin turns a character's dials: each change is heard before it is saved, a scene plays by them after", async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await waitForScene(page, 'profiles');
    await openAdminPage(page);
    await clickButton(page, 'admin', await sceneButton(page, 'admin', 'Characters'));
    await waitForScene(page, 'adminCast');
    const texts = () => sceneTexts(page, 'adminCast');
    const press = async (label: string, nth = 0) => {
      await expect.poll(() => sceneButton(page, 'adminCast', label)).toBeGreaterThan(-1);
      await clickButton(page, 'adminCast', (await sceneButton(page, 'adminCast', label)) + nth);
    };
    const nature = () => page.evaluate(() => {
      const cast = window.__game.scene.getScene('adminCast') as unknown as { cast: { cast: { characters?: Record<string, { nature?: unknown }> } }; heard: string | null };
      return { draft: cast.cast.cast.characters?.['fisherman']?.nature ?? null, heard: cast.heard };
    });
    const stored = () => page.evaluate(async () => ((await window.__game.registry.get('context').castDefaults.read()) as { cast: unknown }).cast);
    await press('Fisherman');
    await expect.poll(texts).toEqual(expect.arrayContaining(['How it plays', 'as usual']));
    await page.screenshot({ path: 'test-results/admin-cast-nature-line.png' });
    await press('Dials');
    await expect.poll(texts).toEqual(expect.arrayContaining(['Fisherman: how it plays', 'slow', 'quick', 'old tunes', 'new ideas']));
    expect(await nature()).toEqual({ draft: null, heard: null });
    await page.screenshot({ path: 'test-results/admin-cast-dials.png' });
    // a step is shown and heard at once, and nothing is kept
    await press('+');
    await expect.poll(nature).toEqual({ draft: { pace: expect.any(Number) }, heard: 'now' });
    const { pace } = (await nature()).draft as { pace: number };
    await expect.poll(texts).toContain('Not saved yet');
    expect(await stored()).toEqual({});
    // a drag along the last track: heard once it is let go
    const track = await boxOf(page, 'adminCast', 'dial.wander');
    await page.mouse.move(track.x + track.w * 0.2, track.y + track.h / 2);
    await page.mouse.down();
    await page.mouse.move(track.x + track.w * 0.6, track.y + track.h / 2, { steps: 4 });
    expect((await nature()).draft).toEqual({ pace });
    await page.mouse.move(track.x + track.w - 1, track.y + track.h / 2, { steps: 4 });
    await page.mouse.up();
    await expect.poll(nature).toEqual({ draft: { pace, wander: 1 }, heard: 'now' });
    await page.screenshot({ path: 'test-results/admin-cast-dials-turned.png' });
    // beside it as it is saved, then stopped
    await press('As saved');
    await expect.poll(async () => (await nature()).heard).toBe('saved');
    await press('As saved');
    await expect.poll(async () => (await nature()).heard).toBe(null);
    await press('Save');
    await expect.poll(stored).toEqual({ characters: { fisherman: { nature: { pace, wander: 1 } } } });
    // Usual puts every dial at the character's own, Undo back as saved
    await press('Usual');
    await expect.poll(nature).toEqual({ draft: null, heard: 'now' });
    // a step that changes no note in the phrases heard is said to, and the next change takes the word away
    let alike = false;
    for (let i = 0; i < 8 && !alike; i++) {
      await press('+', 8);
      alike = (await texts()).some((said) => said.startsWith('= The same notes'));
    }
    expect(alike).toBe(true);
    await press('Undo');
    expect((await texts()).some((said) => said.startsWith('= The same notes'))).toBe(false);
    await expect.poll(nature).toEqual({ draft: { pace, wander: 1 }, heard: 'now' });
    await press('Usual');
    await expect.poll(nature).toEqual({ draft: null, heard: 'now' });
    // Back ends the sound
    await clickToolbar(page, 'back');
    await expect.poll(texts).toEqual(expect.arrayContaining(['as usual']));
    expect((await nature()).heard).toBe(null);
    expectNoErrors(errors);
  });

  test('ft_1_37.AC10 the teacher sets a character and sends a wanderer: every press shows on the page, Save keeps them', async ({ page }) => {
    const errors = await openGame(page);
    await openProfiles(page);
    await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    await expect.poll(() => sceneButton(page, 'teacher', 'Characters')).toBeGreaterThan(-1);
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Characters'));
    await waitForScene(page, 'teacherCast');
    // the defaults: on, every day, 100 per cent, its own piece, neediness 3 with the wrong keys that lose a question
    await expect.poll(() => sceneTexts(page, 'teacherCast')).toEqual(expect.arrayContaining(['Comes', 'yes', 'days 7/7, 100%, ±0 min', 'its own', '3: ✗2']));
    const saved = () => page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      return ((await profiles.curriculumOf(profiles.profile.id)) as { cast?: unknown }).cast;
    });
    const press = async (label: string) => clickButton(page, 'teacherCast', await sceneButton(page, 'teacherCast', label));
    await press('Off');
    // the days and how often are on the week's grid, Back returns to the form
    await press('Hours');
    await press('Su');
    await press('-10%');
    await clickToolbar(page, 'back');
    await press('+1');
    // shown on the page, and nothing kept until Save (d286)
    await expect.poll(() => sceneTexts(page, 'teacherCast')).toEqual(expect.arrayContaining(['no', 'days 6/7, 90%, ±0 min', '4: ✗1', 'Not saved yet']));
    expect(await saved()).toBeUndefined();
    await press('Save');
    await page.screenshot({ path: 'test-results/teacher-cast-character.png' });
    const first = await page.evaluate(() => (window.__game.scene.getScene('teacherCast') as unknown as { chosen: string }).chosen);
    await expect.poll(saved).toEqual({ characters: { [first]: { on: false, weekdays: [1, 2, 3, 4, 5, 6], chance: 0.9, neediness: 4 } } });
    // the wanderer: sent for today
    await press('Sailor');
    await expect.poll(() => sceneTexts(page, 'teacherCast')).toEqual(expect.arrayContaining(['a learned piece', '3: 80%', 'not sent']));
    await press('Send');
    await expect.poll(() => sceneTexts(page, 'teacherCast')).toContain('sent');
    await press('Save');
    await expect.poll(async () => ((await saved()) as { sent?: { wanderer: string }[] }).sent?.map((s) => s.wanderer)).toEqual(['sailor']);
    await page.screenshot({ path: 'test-results/teacher-cast.png' });
    // Back with something not saved says so first, and leaves without saving on a second press
    await press('+1');
    await clickToolbar(page, 'back');
    await expect.poll(() => sceneTexts(page, 'teacherCast')).toContain('Not saved. Back again leaves without saving.');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'teacher');
    expect(await saved()).not.toHaveProperty('characters.sailor');
    expectNoErrors(errors);
  });

  test("ft_1_26.AC8 a curriculum piece has the teacher's hat on its card's second line in the piece book; the others have none", async ({ page }) => {
    const errors = await openGame(page);
    const title: string = await page.evaluate(async () => {
      const context = window.__game.registry.get('context');
      const piece = context.pieces.list()[0];
      await context.profiles.saveCurriculum(context.profiles.profile.id, { base: 85, calendar: [], pieces: [{ piece: piece.chart.id, deadline: '1998-12-20', priority: 5 }] });
      (window.__game.scene.getScene('menu') as unknown as { scene: { restart(): void } }).scene.restart();
      return piece.chart.title as string;
    });
    await waitForScene(page, 'menu');
    const hats = () => page.evaluate((label) => {
      const scene = window.__game.scene.getScene('menu') as unknown as { root: { list: { name: string; x: number; y: number }[] }; buttons: { options: { label: string }; rect: { x: number; y: number; width: number; height: number } }[] };
      const card = scene.buttons.find((b) => b.options.label === label)!.rect;
      return scene.root.list.filter((o) => o.name === 'curriculumHat').map((o) => o.y >= card.y + card.height - 1 && o.y < card.y + 2 * card.height);
    }, title);
    // one hat, under the curriculum piece's title line, with the days left to its deadline beside it (nothing played yet)
    await expect.poll(hats).toEqual([true]);
    const days = await page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { root: { list: { name: string; text?: string }[] } }).root.list.filter((o) => o.name === 'curriculumDays').length);
    expect(days).toBe(1);
    expectNoErrors(errors);
  });

  test("ft_1_26.AC8 a long Estonian title is as whole on a curriculum piece's card as on any other", async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'et');
    const pieces = ['chord-steps', 'maple-dance', 'both-hands'];
    await page.evaluate(async (ids) => {
      const { profiles } = window.__game.registry.get('context');
      await profiles.saveCurriculum(profiles.profile.id, { base: 85, calendar: [], pieces: ids.map((piece) => ({ piece, deadline: '1998-12-20', priority: 5 })) });
      const menu = window.__game.scene.getScene('menu') as unknown as { bookmark: string; scene: { restart(): void } };
      menu.bookmark = 'curriculum';
      menu.scene.restart();
    }, pieces);
    await waitForScene(page, 'menu');
    const hats = () => page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { root: { list: { name: string }[] } }).root.list.filter((o) => o.name === 'curriculumHat').length);
    await expect.poll(hats).toBe(pieces.length);
    const titles = await page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { pieceButtons: { options: { fitted: { lines: string[] } } }[] }).pieceButtons.map((b) => b.options.fitted.lines.join(' ')));
    expect(titles.sort()).toEqual(['Akordiastmed', 'Mõlemad käed', 'Vahtratants']);
    expectNoErrors(errors);
  });

  test('ft_1_12.AC10 every title in the book is lined up to the spine: right-aligned on the left page, left-aligned on the right', async ({ page }) => {
    const errors = await openGame(page);
    await waitForScene(page, 'menu');
    const sides = await page.evaluate(() => {
      const menu = window.__game.scene.getScene('menu') as unknown as { pieceButtons: { rect: { x: number; width: number }; textLines(): { x: number; width: number }[] }[] };
      const rects = menu.pieceButtons.map((b) => b.rect);
      const middle = (Math.min(...rects.map((r) => r.x)) + Math.max(...rects.map((r) => r.x + r.width))) / 2;
      return menu.pieceButtons.flatMap((b) => b.textLines().slice(0, 1).map((line) => ({
        left: b.rect.x + b.rect.width / 2 < middle,
        gapLeft: line.x - b.rect.x,
        gapRight: b.rect.x + b.rect.width - (line.x + line.width),
      })));
    });
    expect(sides.some((s) => s.left)).toBe(true);
    expect(sides.some((s) => !s.left)).toBe(true);
    for (const s of sides) {
      // the title starts at the button's edge by the spine
      expect(s.left ? s.gapRight : s.gapLeft).toBeLessThanOrEqual(7);
    }
    expectNoErrors(errors);
  });

  test("ft_1_12.AC14 a title too long for its line is written smaller on two lines inside its card, with the composer in faded ink under it", async ({ page }) => {
    const errors = await openGame(page);
    await waitForScene(page, 'menu');
    // the first piece of the book gets a long title and a composer (synthetic: the first pages hold our own pieces, which have none)
    const long = 'Two-part Invention No. 8 in F major, BWV 779';
    await page.evaluate((title) => {
      const context = window.__game.registry.get('context');
      const menu = window.__game.scene.getScene('menu') as unknown as { slots: { id: string }[]; scene: { restart(): void } };
      const piece = context.pieces.list().find((p: { chart: { id: string } }) => p.chart.id === menu.slots[0]!.id);
      piece.chart.title = title;
      piece.chart.titles = undefined;
      piece.composer = 'J. S. Bach';
      menu.scene.restart();
    }, long);
    // the restart comes a frame later: until then the old book, without the title, still counts as the running screen
    await page.waitForFunction((title) => (window.__game.scene.getScene('menu') as unknown as { pieceButtons: { labelText: string }[] }).pieceButtons.some((b) => b.labelText === title), long);
    await waitForScene(page, 'menu');
    const card = await page.evaluate((title) => {
      const menu = window.__game.scene.getScene('menu') as unknown as {
        pieceButtons: { labelText: string; rect: { x: number; y: number; width: number; height: number }; textLines(): { x: number; y: number; width: number; height: number }[] }[];
        root: { list: { name: string; text?: string; y: number }[] };
      };
      const button = menu.pieceButtons.find((b) => b.labelText === title)!;
      const composer = menu.root.list.find((o) => o.name === 'composer' && o.text === 'J. S. Bach');
      return { lines: button.textLines(), rect: button.rect, composerY: composer?.y ?? null };
    }, long);
    expect(card.lines).toHaveLength(2);
    for (const line of card.lines) {
      // smaller than a full line's letters, and inside the title's field
      expect(line.height).toBeLessThan(9);
      expect(line.x).toBeGreaterThanOrEqual(card.rect.x);
      expect(line.x + line.width).toBeLessThanOrEqual(card.rect.x + card.rect.width + 0.5);
    }
    // the composer stands under the title's last line
    expect(card.composerY).not.toBeNull();
    expect(card.composerY!).toBeGreaterThanOrEqual(card.lines[1]!.y + card.lines[1]!.height - 1);
    expectNoErrors(errors);
  });

  test('ft_1_12.AC13 the pin puts a piece first in the book, the latest pin before an earlier one, and a second press lets it go', async ({ page }) => {
    const errors = await openGame(page);
    const before = await firstMenuTitles(page);
    const press = async (title: string) => {
      await showMenuPageWith(page, title);
      await openCardChoices(page, await page.evaluate((t) => window.__game.registry.get('context').pieces.list().find((p: { chart: { title: string } }) => p.chart.title === t).chart.id as string, title));
      const point = await page.evaluate((t) => {
        const menu = window.__game.scene.getScene('menu') as unknown as { pinButtons: Map<string, { screenCenter(): { x: number; y: number } }> };
        const piece = window.__game.registry.get('context').pieces.list().find((p: { chart: { title: string } }) => p.chart.title === t);
        const c = menu.pinButtons.get(piece.chart.id)!.screenCenter();
        const canvas = document.querySelector('canvas')!;
        const r = canvas.getBoundingClientRect();
        return { x: r.left + (c.x / canvas.width) * r.width, y: r.top + (c.y / canvas.height) * r.height };
      }, title);
      await page.mouse.click(point.x, point.y);
    };
    // two pieces on the first page that are not first, pinned one after the other
    const [one, two] = before.slice(1, 3);
    await press(one!);
    await expect.poll(async () => (await firstMenuTitles(page))[0]).toBe(one);
    await press(two!);
    await expect.poll(async () => (await firstMenuTitles(page)).slice(0, 2)).toEqual([two, one]);
    await press(two!); // a second press lets it go back to its place
    await expect.poll(async () => (await firstMenuTitles(page)).slice(0, 2)).toEqual([one, before[0] === one ? before[1] : before[0]]);
    expectNoErrors(errors);
  });

  test("ft_1_12.AC10 ft_1_12.AC11 the teacher's bookmark shows only the teacher's pieces; the order button puts the nearest deadline first", async ({ page }) => {
    const errors = await openGame(page);
    // the last piece of the book, so that ordering by deadline visibly moves it to the front (a song's part is in no book page);
    // one whose title fits its card whole, as a long one is cut with an ellipsis and cut shorter still beside the teacher's hat
    const before = await allMenuTitles(page);
    // the sharp letters are wider and the hat and days take room too: take a piece whose title still stands whole
    // beside the hat with its deadline set, found in the very state the test then asserts on
    let title = '';
    let all: string[] = [];
    // the shortest titles first: one that is not first in the book moves to the front, and a short one fits beside the hat at once
    for (const candidate of before.filter((t, i) => !t.endsWith('…') && i > 0).sort((x, y) => x.length - y.length)) {
      await page.evaluate(async (last) => {
        const context = window.__game.registry.get('context');
        const piece = context.pieces.list().find((p: { chart: { title: string } }) => p.chart.title === last);
        await context.profiles.saveCurriculum(context.profiles.profile.id, { base: 85, calendar: [], pieces: [{ piece: piece.chart.id, deadline: '1998-12-20', priority: 5 }] });
        (window.__game.scene.getScene('menu') as unknown as { scene: { restart(): void } }).scene.restart();
      }, candidate);
      await waitForScene(page, 'menu');
      all = await allMenuTitles(page);
      if (all.includes(candidate)) {
        title = candidate;
        break;
      }
    }
    expect(title).not.toBe('');
    expect(all).toContain(title);
    expect(all[0]).not.toBe(title);
    /** Press a bookmark with the real mouse. */
    const pressBookmark = async (mark: string) => {
      const point = await page.evaluate((m) => {
        const c = (window.__game.scene.getScene('menu').bookmarkButtons.get(m) as { screenCenter(): { x: number; y: number } }).screenCenter();
        const canvas = document.querySelector('canvas')!;
        const r = canvas.getBoundingClientRect();
        return { x: r.left + (c.x / canvas.width) * r.width, y: r.top + (c.y / canvas.height) * r.height };
      }, mark);
      await page.mouse.click(point.x, point.y);
      await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('menu').bookmark as string)).toBe(mark);
    };
    await pressBookmark('curriculum');
    await expect.poll(() => allMenuTitles(page)).toEqual([title]);
    await pressBookmark('character');
    expect(await allMenuTitles(page)).not.toContain(title);
    await pressBookmark('all');
    await expect.poll(() => allMenuTitles(page)).toEqual(all);
    // the order button opens its choices as pictures; the nearest deadline first brings the teacher's piece to the front
    await showMenuPageWith(page, all[0]!);
    await clickButton(page, 'menu', await bookTool(page, 'Order'));
    // under the pointer a choice shows the titles it would put on the page, faintly, before it is picked (d286)
    const choice = await lastButton(page, 'menu', 'Nearest deadline first');
    const point = await buttonPoint(page, 'menu', choice);
    await page.mouse.move(point.x, point.y);
    const previewed = () => page.evaluate(() => (window.__game.scene.getScene('menu').children.list as unknown as { list?: { name: string; text?: string }[] }[])
      .flatMap((o) => o.list ?? []).filter((o) => o.name === 'orderPreview').map((o) => o.text));
    await expect.poll(async () => (await previewed())[0]).toBe(title);
    expect(await page.evaluate(() => window.__game.scene.getScene('menu').order as string)).toBe('book');
    await clickButton(page, 'menu', choice);
    await expect.poll(async () => (await firstMenuTitles(page))[0]).toBe(title);
    expectNoErrors(errors);
  });

  test('ft_1_12.AC11 the tools bookmark stays drawn out when the book is drawn again under the pointer, so a press on its way is never a press on the card beneath', async ({ page }) => {
    const errors = await openGame(page);
    const songs = await bookTool(page, 'Songs');
    await page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { redraw(): void }).redraw());
    await clickButton(page, 'menu', songs);
    await waitForScene(page, 'songs');
    expectNoErrors(errors);
  });

  test('ft_1_12.AC11 the press after the pointer drew the tools bookmark out leaves it out also when the page was drawn anew in between', async ({ page }) => {
    const errors = await openGame(page);
    const out = () => page.evaluate(() => window.__game.scene.getScene('menu').toolsOut as boolean);
    const pressHere = async () => { await page.mouse.down(); await page.mouse.up(); };
    await bookTool(page, 'Songs');
    await page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { redraw(): void }).redraw());
    await letGameRun(page, 2);
    await pressHere();
    await letGameRun(page, 5, 300);
    expect(await out()).toBe(true);
    await pressHere();
    await expect.poll(out).toBe(false);
    expectNoErrors(errors);
  });

  test('ft_1_12.AC11 a press on the tools bookmark that the pointer has just drawn out leaves it out; the next press shuts it', async ({ page }) => {
    const errors = await openGame(page);
    const out = () => page.evaluate(() => window.__game.scene.getScene('menu').toolsOut as boolean);
    const pressHere = async () => { await page.mouse.down(); await page.mouse.up(); };
    await bookTool(page, 'Songs'); // the pointer comes over the handle and draws the ribbon out
    await pressHere();
    await letGameRun(page, 5, 300);
    expect(await out()).toBe(true);
    await pressHere();
    await expect.poll(out).toBe(false);
    expectNoErrors(errors);
  });

  test('ft_1_12.AC15 the composer button in the tools bookmark filters the book to one composer, named on a chip at the top of the page; every composer, or a press on the chip, brings all back', async ({ page }) => {
    const errors = await openGame(page);
    await waitForScene(page, 'menu');
    const shown = () => page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { shown: { composer?: string }[] }).shown.map((p) => p.composer ?? null));
    const everyPiece = await shown();
    expect(everyPiece.filter((c) => c === 'Carl Czerny').length).toBeGreaterThan(0);
    await clickButton(page, 'menu', await bookTool(page, 'Composer'));
    // every choice is on the screen, however many composers there are
    const cut = await page.evaluate(() => {
      const menu = window.__game.scene.getScene('menu') as unknown as { composers: string[]; buttons: { labelText: string; rect: { x: number; y: number; width: number; height: number } }[]; px: { width: number; height: number } };
      const names = new Set(menu.composers.flatMap((c) => [c, c.split(' ').at(-1)!, c.split(' ').slice(-2).join(' ')]));
      const choices = menu.buttons.filter((b) => names.has(b.labelText));
      return { all: choices.length >= menu.composers.length, off: choices.filter(({ rect: r }) => r.x < 0 || r.x + r.width > menu.px.width || r.y + r.height > menu.px.height).map((b) => b.labelText) };
    });
    expect(cut).toEqual({ all: true, off: [] });
    await page.screenshot({ path: test.info().outputPath('composers.png') });
    // the choices: every composer (a picture), then the composers by surname, the whole name in the tooltip
    await clickButton(page, 'menu', await lastButton(page, 'menu', 'Czerny'));
    await expect.poll(async () => [...new Set(await shown())]).toEqual(['Carl Czerny']);
    expect(await page.evaluate(() => window.__game.scene.getScene('menu').composer as string | null)).toBe('Carl Czerny');
    await clickButton(page, 'menu', await bookTool(page, 'Composer'));
    await clickButton(page, 'menu', await lastButton(page, 'menu', 'All composers'));
    await expect.poll(() => shown()).toEqual(everyPiece);
    // the chip at the top of the left page names the composer; a press on it shows every piece again
    await clickButton(page, 'menu', await bookTool(page, 'Composer'));
    await clickButton(page, 'menu', await lastButton(page, 'menu', 'Czerny'));
    await expect.poll(async () => [...new Set(await shown())]).toEqual(['Carl Czerny']);
    const chip = await page.evaluate(() => {
      const b = (window.__game.scene.getScene('menu') as unknown as { composerChipButton: { labelText: string; screenCenter(): { x: number; y: number } } | null }).composerChipButton;
      if (!b) return null;
      const c = b.screenCenter();
      const canvas = document.querySelector('canvas')!;
      const r = canvas.getBoundingClientRect();
      return { label: b.labelText, x: r.left + (c.x / canvas.width) * r.width, y: r.top + (c.y / canvas.height) * r.height };
    });
    expect(chip?.label).toBe('Czerny');
    await page.mouse.click(chip!.x, chip!.y);
    await expect.poll(() => shown()).toEqual(everyPiece);
    expectNoErrors(errors);
  });

  test('core_05.AC6 the style button in the tools bookmark filters the book to one style, beside the composer, each with its chip', async ({ page }) => {
    const errors = await openGame(page);
    await waitForScene(page, 'menu');
    const shown = () => page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { shown: { composer?: string; styles?: string[] }[] }).shown.map((p) => ({ composer: p.composer ?? null, styles: p.styles ?? [] })));
    const every = await shown();
    await clickButton(page, 'menu', await bookTool(page, 'Style'));
    await page.screenshot({ path: test.info().outputPath('style-choices.png') });
    await clickButton(page, 'menu', await lastButton(page, 'menu', 'Classical'));
    const classical = every.filter((p) => p.styles.includes('classical'));
    expect(classical.length).toBeGreaterThan(0);
    await expect.poll(shown).toEqual(classical);
    // with a composer too: only the pieces of both, and the two chips one under the other inside the left page
    await clickButton(page, 'menu', await bookTool(page, 'Composer'));
    await clickButton(page, 'menu', await lastButton(page, 'menu', 'Czerny'));
    const both = classical.filter((p) => p.composer === 'Carl Czerny');
    await expect.poll(shown).toEqual(both);
    await page.screenshot({ path: test.info().outputPath('style-and-composer.png') });
    type Chip = { labelText: string; rect: { x: number; y: number; width: number }; screenCenter(): { x: number; y: number } };
    const chips = await page.evaluate(() => {
      const menu = window.__game.scene.getScene('menu') as unknown as { composerChipButton: Chip; styleChipButton: Chip; px: { width: number } };
      const canvas = document.querySelector('canvas')!;
      const r = canvas.getBoundingClientRect();
      const at = (b: Chip) => { const c = b.screenCenter(); return { label: b.labelText, right: b.rect.x + b.rect.width, y: r.top + (c.y / canvas.height) * r.height, x: r.left + (c.x / canvas.width) * r.width }; };
      return { composer: at(menu.composerChipButton), style: at(menu.styleChipButton), middle: menu.px.width / 2 };
    });
    expect([chips.composer.label, chips.style.label]).toEqual(['Czerny', 'Classical']);
    expect(chips.style.y).toBeGreaterThan(chips.composer.y);
    expect(Math.max(chips.style.right, chips.composer.right)).toBeLessThan(chips.middle);
    // a press on the style's chip takes the style away and keeps the composer
    await page.mouse.click(chips.style.x, chips.style.y);
    await expect.poll(shown).toEqual(every.filter((p) => p.composer === 'Carl Czerny'));
    expectNoErrors(errors);
  });

});

/** Where the thing named `name` of a scene is on the page, in the browser's pixels. */
async function boxOf(page: Page, sceneKey: string, name: string): Promise<{ x: number; y: number; w: number; h: number }> {
  return page.evaluate(([key, named]) => {
    const scene = window.__game.scene.getScene(key!) as unknown as { root: { getByName: (n: string) => { getBounds: () => { x: number; y: number; width: number; height: number } } } };
    const b = scene.root.getByName(named!).getBounds();
    const canvas = document.querySelector('canvas')!;
    const rect = canvas.getBoundingClientRect();
    const sx = rect.width / canvas.width, sy = rect.height / canvas.height;
    return { x: rect.left + b.x * sx, y: rect.top + b.y * sy, w: b.width * sx, h: b.height * sy };
  }, [sceneKey, name]);
}

/** Drags over the cast page's week grid along weekday row `row` (Monday 0) from hour `from` to hour `to`, a cell at a time. */
async function dragHours(page: Page, sceneKey: string, row: number, from: number, to: number): Promise<void> {
  const grid = await boxOf(page, sceneKey, 'castHours');
  const at = (hour: number) => [grid.x + ((hour + 0.5) * grid.w) / 24, grid.y + ((row + 0.5) * grid.h) / 7] as const;
  await page.mouse.move(...at(from));
  await page.mouse.down();
  for (let hour = from + 1; hour <= to; hour++) await page.mouse.move(...at(hour), { steps: 2 });
  await page.mouse.up();
}
