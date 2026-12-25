// Covers ft_Y_06.AC1, ft_Y_06.AC2, ft_Y_06.AC3, ft_Y_06.AC5, ft_Y_06.AC10, ft_Y_06.AC14, ft_Y_06.AC4: the key-light hint, its two settings and its cost.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, addPlayer, clickAndRedraw, profileButton, sceneTexts, clickButton, clickToolbar, expectNoErrors, goToMainMenu, leaveRoom, openGame, openPiece, openSettings, pickProfile, playWithVirtualPiano, playerName, sceneButton, toScoreScreen, waitForScene } from './helpers';

/** The settings screen's buttons in the order it makes them: the key lights are the fifth row of the first page. */
const KEY_LIGHTS = 8;
const AFTER_MISSES = 9;

const keyLights = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.keyLights as { enabled: boolean; afterWrong: number });
/** The keys lit on the on-screen piano now, by MIDI number. */
const litKeys = (page: Page) => page.evaluate(() => [...document.querySelectorAll('[data-lit="true"]')].map((el) => Number(el.getAttribute('data-midi'))));
const press = (page: Page, midi: number) => playWithVirtualPiano(page, [midi]);
/** The light messages sent to the virtual EZ-220 so far: note-ons and note-offs on channel 0, the light channel. */
const lightsSent = (page: Page) => page.evaluate(() => (window as unknown as { __virtualDevice: { output: { sent: { data: number[] }[] } } }).__virtualDevice.output.sent.map((m) => m.data).filter((d) => d[0] === 0x90 || d[0] === 0x80));

/** The key-light switch as it stands on practice's settings bar (lit, and whether it is the bar's first), or null while it is not there. */
const barLight = (page: Page) => page.evaluate(() => {
  const cells = (window.__game.scene.getScene('practice') as unknown as { settingCells: { item: { label: string; active?: boolean } }[] }).settingCells;
  const at = cells.findIndex((c) => c.item.label === 'Light the next key');
  return at < 0 ? null : { lit: cells[at]!.item.active === true, first: at === 0 };
});
const pressBarLight = async (page: Page) => clickButton(page, 'practice', await sceneButton(page, 'practice', 'Light the next key'));
const shoot = async (page: Page, name: string) => {
  const dir = process.env.PREVIEW_DIR;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
};

/** Turn the key lights on with `afterWrong` for the active player, show the on-screen piano, and open Little Steps. */
async function practiseWithLights(page: Page, afterWrong: number): Promise<void> {
  await page.evaluate((n) => window.__game.registry.get('context').profiles.updateKeyLights({ enabled: true, afterWrong: n }), afterWrong);
  await page.evaluate(() => window.__game.registry.get('context').keyboardSwitch.toggle());
  await openPiece(page, 'Little Steps');
}

test.describe('key-light hints (ft_Y_06)', () => {
  test('ft_Y_06.AC3 the two settings are pictures, step through their choices, survive a reload and belong to each player', async ({ page }) => {
    test.slow(); // the game loads twice
    await openGame(page);
    expect(await keyLights(page)).toEqual({ enabled: false, afterWrong: 2 });
    await openSettings(page);
    await clickAndRedraw(page, 'settings', KEY_LIGHTS);
    await expect.poll(() => keyLights(page)).toEqual({ enabled: true, afterWrong: 2 });
    await clickAndRedraw(page, 'settings', AFTER_MISSES);
    await expect.poll(() => keyLights(page)).toEqual({ enabled: true, afterWrong: 3 });
    await clickAndRedraw(page, 'settings', AFTER_MISSES); // after 3 comes 0, at once
    await expect.poll(() => keyLights(page)).toEqual({ enabled: true, afterWrong: 0 });
    const pictures = await page.evaluate(({ a, b }) => {
      const buttons = window.__game.scene.getScene('settings').buttons as { options: { iconOnly?: boolean } }[];
      return [a, b].map((i) => buttons[i]!.options.iconOnly === true);
    }, { a: KEY_LIGHTS, b: AFTER_MISSES });
    expect(pictures).toEqual([true, true]);

    const errors = await openGame(page);
    expect(await keyLights(page)).toEqual({ enabled: true, afterWrong: 0 });
    await goToMainMenu(page);
    await addPlayer(page, 'KAI');
    await expect.poll(() => playerName(page)).toBe('KAI');
    expect(await keyLights(page)).toEqual({ enabled: false, afterWrong: 2 });
    // through the room's settings and back, as a player does, then out of the room
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Settings'));
    await waitForScene(page, 'settings');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profile');
    await leaveRoom(page);
    await pickProfile(page, 'TUVI');
    await expect.poll(() => playerName(page)).toBe('TUVI');
    expect(await keyLights(page)).toEqual({ enabled: true, afterWrong: 0 });
    expectNoErrors(errors);
  });

  test('ft_Y_06.AC1 with the option off no key is lit, even at N = 0 and after misses', async ({ page }) => {
    const errors = await openGame(page);
    await page.evaluate(() => window.__game.registry.get('context').profiles.updateKeyLights({ enabled: false, afterWrong: 0 }));
    await page.evaluate(() => window.__game.registry.get('context').keyboardSwitch.toggle());
    await openPiece(page, 'Little Steps');
    await press(page, 61);
    await press(page, 61);
    expect(await litKeys(page)).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_Y_06.AC1 with it on and N = 0 the awaited key is lit at once and moves on with the piece', async ({ page }) => {
    const errors = await openGame(page);
    await practiseWithLights(page, 0);
    await expect.poll(() => litKeys(page)).toEqual([LITTLE_STEPS[0]]);
    await press(page, LITTLE_STEPS[0]!);
    await expect.poll(() => litKeys(page)).toEqual([LITTLE_STEPS[1]]);
    expectNoErrors(errors);
  });

  test('ft_Y_06.AC4 the EZ-220 lights the awaited key silently on channel 0 while the on-screen piano is hidden, and darkens it when it is played', async ({ page }) => {
    const errors = await openGame(page);
    await page.evaluate(() => window.__game.registry.get('context').profiles.updateKeyLights({ enabled: true, afterWrong: 0 }));
    await openPiece(page, 'Little Steps');
    await expect.poll(() => lightsSent(page)).toEqual([[0x90, LITTLE_STEPS[0], 1]]);
    await press(page, LITTLE_STEPS[0]!);
    await expect.poll(() => lightsSent(page)).toEqual([[0x90, LITTLE_STEPS[0], 1], [0x80, LITTLE_STEPS[0], 0], [0x90, LITTLE_STEPS[1], 1]]);
    expectNoErrors(errors);
  });

  test('ft_Y_06.AC4 Listen lights the keys of the notes as the game plays them, with the hint switched off', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    expect(await lightsSent(page)).toEqual([]);
    await clickButton(page, 'practice', await sceneButton(page, 'practice', 'Listen'));
    await expect.poll(() => lightsSent(page), { timeout: 10_000 }).toContainEqual([0x90, LITTLE_STEPS[0], 1]);
    expectNoErrors(errors);
  });

  test('ft_Y_06.AC2 ft_Y_06.AC5 with N = 2 the key lights after the second miss on the note, the count starts again on the next, and the pass costs half', async ({ page }) => {
    const errors = await openGame(page);
    await practiseWithLights(page, 2);
    expect(await litKeys(page)).toEqual([]);
    await press(page, 61);
    expect(await litKeys(page)).toEqual([]);
    await press(page, 61);
    await expect.poll(() => litKeys(page)).toEqual([LITTLE_STEPS[0]]);
    await press(page, LITTLE_STEPS[0]!);
    await expect.poll(() => litKeys(page)).toEqual([]);
    await press(page, 61); // one miss on the next note is not enough
    expect(await litKeys(page)).toEqual([]);

    await playWithVirtualPiano(page, LITTLE_STEPS.slice(1));
    await toScoreScreen(page);
    const last = await page.evaluate(() => {
      const attempts = window.__game.registry.get('context').profiles.profile.attempts as { helps: string[]; litKeyLate?: boolean }[];
      return attempts.at(-1)!;
    });
    expect(last).toMatchObject({ helps: ['litKey'], litKeyLate: true });
    await expect.poll(() => litKeys(page)).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_Y_06.AC10 with an acoustic piano chosen the settings have no key-light rows and no key is lit, whatever the player switched on', async ({ page }) => {
    const errors = await openGame(page);
    const buttonCount = async () => page.evaluate(() => (window.__game.scene.getScene('settings').buttons as unknown[]).length);
    await openSettings(page);
    const withLights = await buttonCount();
    await page.evaluate(() => { window.__game.registry.get('context').adminSettings = { ...window.__game.registry.get('context').adminSettings, keyboard: 'acoustic' }; });
    await page.evaluate(() => { (window.__game.scene.getScene('settings') as unknown as { scene: { restart(): void } }).scene.restart(); });
    await expect.poll(buttonCount).toBe(withLights - 2);
    // the switch is the player's own, and stays on; the device still lights nothing
    await openGame(page);
    await page.evaluate(() => { window.__game.registry.get('context').adminSettings = { ...window.__game.registry.get('context').adminSettings, keyboard: 'acoustic' }; });
    await practiseWithLights(page, 0);
    await press(page, 61);
    expect(await litKeys(page)).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_Y_06.AC7 ft_Y_06.AC8 a learning run lights no key until the teacher offers it, and a standalone run always does', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?learn=1');
    await page.evaluate(() => window.__game.registry.get('context').profiles.updateKeyLights({ enabled: true, afterWrong: 0 }));
    await page.evaluate(() => window.__game.registry.get('context').keyboardSwitch.toggle());
    const learning = () => page.evaluate(() => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start('practice', { chartId: 'little-steps', learn: true }); });
    await learning();
    await waitForScene(page, 'practice');
    await page.waitForTimeout(600);
    expect(await litKeys(page)).toEqual([]); // no policy: not offered
    await page.evaluate(async () => {
      const profiles = window.__game.registry.get('context').profiles;
      const curriculum = await profiles.curriculumOf(profiles.profile.id);
      await profiles.saveCurriculum(profiles.profile.id, { ...(curriculum ?? { base: 85, pieces: [], calendar: [] }), keyLights: { allow: true } });
    });
    await learning();
    await expect.poll(() => litKeys(page)).toEqual([LITTLE_STEPS[0]]);
    expectNoErrors(errors);
  });

  test('ft_Y_06.AC9 the sanctuary offers the light after the wrong presses in the bar, carried across the run a wrong key ends', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?learn=1&device=virtual');
    await page.evaluate(() => window.__game.registry.get('context').profiles.updateKeyLights({ enabled: true, afterWrong: 0 }));
    await page.evaluate(() => window.__game.registry.get('context').keyboardSwitch.toggle());
    await page.evaluate(async () => {
      const profiles = window.__game.registry.get('context').profiles;
      const curriculum = await profiles.curriculumOf(profiles.profile.id);
      await profiles.saveCurriculum(profiles.profile.id, { ...(curriculum ?? { base: 85, pieces: [], calendar: [] }), keyLights: { sanctuary: { after: 2, unit: 'bar' } } });
    });
    await page.evaluate(() => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start('practice', { chartId: 'little-steps', learn: true }); });
    await waitForScene(page, 'practice');
    await page.waitForTimeout(600);
    expect(await litKeys(page)).toEqual([]);
    await press(page, 61);
    // a wrong key stops a learning run, which starts again with the count carried
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: { sanctuary?: { wrong: number } } }).startData.sanctuary?.wrong)).toBe(1);
    expect(await litKeys(page)).toEqual([]);
    await press(page, 61);
    await expect.poll(() => litKeys(page)).toEqual([LITTLE_STEPS[0]]);
    expectNoErrors(errors);
  });

  test('ft_Y_06.AC13 one press on the settings bar turns the hint off and on in the middle of a piece, on the screen and on the EZ-220, and an acoustic piano has no switch', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await practiseWithLights(page, 0);
    await expect.poll(() => barLight(page)).toEqual({ lit: true, first: true });
    await shoot(page, '1-light-on');
    await press(page, LITTLE_STEPS[0]!);
    await expect.poll(() => litKeys(page)).toEqual([LITTLE_STEPS[1]]);
    await pressBarLight(page);
    await expect.poll(() => litKeys(page)).toEqual([]);
    expect((await lightsSent(page)).at(-1)).toEqual([0x80, LITTLE_STEPS[1], 0]);
    expect(await barLight(page)).toEqual({ lit: false, first: true });
    expect((await keyLights(page)).enabled).toBe(false);
    await shoot(page, '2-light-off');
    // the piece went on where it was, dark
    await press(page, LITTLE_STEPS[1]!);
    expect(await litKeys(page)).toEqual([]);
    await pressBarLight(page);
    await expect.poll(() => litKeys(page)).toEqual([LITTLE_STEPS[2]]);
    expect((await lightsSent(page)).at(-1)).toEqual([0x90, LITTLE_STEPS[2], 1]);
    expect(await barLight(page)).toEqual({ lit: true, first: true });
    // it is on the bar alone, no longer among the hints
    await clickButton(page, 'practice', await sceneButton(page, 'practice', 'Hints'));
    await shoot(page, '3-hints-open');
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice').buttons as { options: { label: string } }[]).filter((b) => b.options.label === 'Light the next key').length)).toBe(1);
    await page.keyboard.press('Escape');
    // with an acoustic piano chosen the switch goes
    await page.evaluate(() => { window.__game.registry.get('context').adminSettings = { ...window.__game.registry.get('context').adminSettings, keyboard: 'acoustic' }; });
    await expect.poll(() => barLight(page)).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_Y_06.AC13 the switch comes to the bar of a learning run once the teacher offers it, first, so no other button moves', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?learn=1&device=virtual');
    const learning = async () => {
      await page.evaluate(() => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start('practice', { chartId: 'little-steps', learn: true }); });
      await waitForScene(page, 'practice');
    };
    const hintsAt = () => page.evaluate(() => (window.__game.scene.getScene('practice').buttons as { options: { label: string }; rect: { x: number } }[]).find((b) => b.options.label === 'Hints')!.rect.x);
    await learning();
    await page.waitForTimeout(600);
    expect(await barLight(page)).toBeNull();
    const before = await hintsAt();
    await page.evaluate(async () => {
      const profiles = window.__game.registry.get('context').profiles;
      const curriculum = await profiles.curriculumOf(profiles.profile.id);
      await profiles.saveCurriculum(profiles.profile.id, { ...(curriculum ?? { base: 85, pieces: [], calendar: [] }), keyLights: { sanctuary: { after: 1, unit: 'piece' } } });
    });
    await learning();
    await page.waitForTimeout(600);
    expect(await barLight(page)).toBeNull();
    await press(page, 61);
    await expect.poll(() => barLight(page)).toEqual({ lit: false, first: true });
    expect(await hintsAt()).toBe(before);
    await shoot(page, '4-learning-offered');
    await pressBarLight(page);
    await expect.poll(async () => (await barLight(page))?.lit).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_Y_06.AC13 the switch comes by itself when the teacher\'s policy is read after the screen was drawn', async ({ page }) => {
    const errors = await openGame(page, '?learn=1&device=virtual');
    await page.evaluate(async () => {
      const profiles = window.__game.registry.get('context').profiles;
      const curriculum = { base: 85, pieces: [], calendar: [], keyLights: { allow: true } };
      // every reader of it waits, whoever else on the screen asks
      const waiting: (() => void)[] = [];
      profiles.curriculumOf = () => new Promise((done) => { waiting.push(() => done(curriculum)); });
      (window as unknown as { __readPolicy: () => void }).__readPolicy = () => { for (const read of waiting.splice(0)) read(); };
    });
    await page.evaluate(() => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start('practice', { chartId: 'little-steps', learn: true }); });
    await waitForScene(page, 'practice');
    expect(await barLight(page)).toBeNull();
    await page.evaluate(() => (window as unknown as { __readPolicy: () => void }).__readPolicy());
    await expect.poll(() => barLight(page)).toEqual({ lit: false, first: true });
    expectNoErrors(errors);
  });
});

/** The teacher's screen for the active player, behind her password (pianor by default). */
async function openTeacher(page: Page): Promise<void> {
  await goToMainMenu(page);
  await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
}

test.describe("the teacher's key-light page (ft_Y_06 slice 4)", () => {
  test('ft_Y_06.AC14 the teacher offers the light, narrows it, sets the sanctuary and marks a piece: every press shows, Save keeps it', async ({ page }) => {
    const errors = await openGame(page);
    // two pieces on the player's curriculum, for the pieces' list
    const ids = await page.evaluate(async () => {
      const { profiles, pieces } = window.__game.registry.get('context');
      const two = (pieces.list() as { chart: { id: string } }[]).slice(0, 2).map((p) => p.chart.id);
      await profiles.saveCurriculum(profiles.profile.id, { base: 85, pieces: two.map((piece: string) => ({ piece, deadline: '2999-01-01', priority: 5 })), calendar: [] });
      return two;
    });
    await openTeacher(page);
    await expect.poll(() => sceneButton(page, 'teacher', 'Key lights')).toBeGreaterThan(-1);
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Key lights'));
    await waitForScene(page, 'teacherKeyLights');
    // nothing set: not offered, every character, any level, no sanctuary, no piece marked
    await expect.poll(() => sceneTexts(page, 'teacherKeyLights')).toEqual(expect.arrayContaining(['Offered', 'no', 'all', 'any, now 1', 'off', 'none set']));
    const saved = () => page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      return ((await profiles.curriculumOf(profiles.profile.id)) as { keyLights?: unknown }).keyLights;
    });
    const press = async (label: string) => clickButton(page, 'teacherKeyLights', await sceneButton(page, 'teacherKeyLights', label));
    await press('Yes');
    // every other character is taken off, whoever has joined them
    const labels = await page.evaluate(() => (window.__game.scene.getScene('teacherKeyLights').buttons as { options: { label: string } }[]).map((b) => b.options.label));
    const others = labels.slice(labels.indexOf('No') + 1, labels.indexOf('-1')).filter((name) => name !== 'Oak spirit');
    expect(others).toContain('Fisherman');
    // every name is whole on its box, none cut short
    expect(await sceneTexts(page, 'teacherKeyLights')).toEqual(expect.arrayContaining(others));
    for (const name of others) await press(name);
    await press('-1');
    await expect.poll(() => sceneTexts(page, 'teacherKeyLights')).toEqual(expect.arrayContaining(['yes', 'Oak spirit', '1, now 1', 'Not saved yet']));
    expect(await saved()).toBeUndefined();
    // the sanctuary's -1 is the second on the page: the level's comes first
    const sanctuaryUp = await page.evaluate(() => (window.__game.scene.getScene('teacherKeyLights').buttons as { options: { label: string } }[])
      .flatMap((b, i) => (b.options.label === '+1' ? [i] : []))[1]!);
    await clickButton(page, 'teacherKeyLights', sanctuaryUp);
    await clickButton(page, 'teacherKeyLights', sanctuaryUp);
    await press('Piece');
    await expect.poll(() => sceneTexts(page, 'teacherKeyLights')).toContain('2 ✗ a piece');
    await page.screenshot({ path: 'test-results/teacher-key-lights.png' });
    // the pieces: the first allowed
    await press('Choose');
    await expect.poll(() => sceneTexts(page, 'teacherKeyLights')).toContain('Key lights per piece');
    await press('✓');
    // the first piece's mark: a ✓ written as its value as well as on its button
    await expect.poll(async () => (await sceneTexts(page, 'teacherKeyLights')).filter((text) => text === '✓').length).toBe(3);
    await page.screenshot({ path: 'test-results/teacher-key-lights-pieces.png' });
    await clickToolbar(page, 'back');
    await expect.poll(() => sceneTexts(page, 'teacherKeyLights')).toContain('1 ✓ 0 ✗');
    await press('Save');
    await expect.poll(saved).toEqual({ allow: true, characters: ['puuvaim'], maxLevel: 1, pieces: { [ids[0]!]: 'allow' }, sanctuary: { after: 2, unit: 'piece' } });
    // Back with something not saved says so first, and leaves without saving on a second press
    await press('No');
    await clickToolbar(page, 'back');
    await expect.poll(() => sceneTexts(page, 'teacherKeyLights')).toContain('Not saved. Back again leaves without saving.');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'teacher');
    expect(await saved()).toMatchObject({ allow: true });
    expectNoErrors(errors);
  });

  test('ft_Y_06.AC10 with an acoustic piano chosen the teacher has no key-light button and the page cannot open', async ({ page }) => {
    const errors = await openGame(page);
    await page.evaluate(() => { window.__game.registry.get('context').adminSettings = { ...window.__game.registry.get('context').adminSettings, keyboard: 'acoustic' }; });
    await openTeacher(page);
    await expect.poll(() => sceneButton(page, 'teacher', 'Characters')).toBeGreaterThan(-1);
    expect(await sceneButton(page, 'teacher', 'Key lights')).toBe(-1);
    await page.evaluate(() => { (window.__game.scene.getScene('teacher') as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start('teacherKeyLights', { player: window.__game.registry.get('context').profiles.profile.id }); });
    await waitForScene(page, 'teacher');
    expectNoErrors(errors);
  });
});
