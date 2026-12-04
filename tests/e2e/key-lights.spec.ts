// Covers ft_Y_06.AC1, ft_Y_06.AC2, ft_Y_06.AC3, ft_Y_06.AC5, ft_Y_06.AC10: the key-light hint, its two settings and its cost.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, addPlayer, clickAndRedraw, clickButton, clickToolbar, expectNoErrors, goToMainMenu, leaveRoom, openGame, openPiece, openSettings, pickProfile, playWithVirtualPiano, playerName, sceneButton, toScoreScreen, waitForScene } from './helpers';

/** The settings screen's buttons in the order it makes them: the key lights are the fifth row of the first page. */
const KEY_LIGHTS = 8;
const AFTER_MISSES = 9;

const keyLights = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.keyLights as { enabled: boolean; afterWrong: number });
/** The keys lit on the on-screen piano now, by MIDI number. */
const litKeys = (page: Page) => page.evaluate(() => [...document.querySelectorAll('[data-lit="true"]')].map((el) => Number(el.getAttribute('data-midi'))));
const press = (page: Page, midi: number) => playWithVirtualPiano(page, [midi]);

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
    await page.evaluate(() => (window.__game.scene.getScene('settings') as unknown as { scene: { restart(): void } }).scene.restart());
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
    const learning = () => page.evaluate(() => (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start('practice', { chartId: 'little-steps', learn: true }));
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
    await page.evaluate(() => (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start('practice', { chartId: 'little-steps', learn: true }));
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

  test('ft_Y_06.AC13 the practice bubble carries a key-light switch that turns the hint off and on, and none with an acoustic piano', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await practiseWithLights(page, 0);
    const item = () => page.evaluate(() => {
      const options = (window.__game.scene.getScene('practice') as unknown as { bubbleOptions(): ({ label: string; active?: boolean; menu?: { items(): { label: string }[] } } | null)[] }).bubbleOptions();
      const hit = options.flatMap((o) => (o?.menu ? o.menu.items() : [o])).find((o) => o?.label === 'Light the next key') ?? null;
      return hit === null ? null : { active: (hit as { active?: boolean }).active === true };
    });
    const press = () => page.evaluate(() => {
      const options = (window.__game.scene.getScene('practice') as unknown as { bubbleOptions(): ({ label: string; onClick?: () => void; onPick?: () => void; menu?: { items(): { label: string; onPick?: () => void }[] } } | null)[] }).bubbleOptions();
      const hit = options.flatMap((o) => (o?.menu ? o.menu.items() : [o])).find((o) => o?.label === 'Light the next key');
      const fire = hit as { onPick?: () => void; onClick?: () => void } | undefined;
      (fire?.onPick ?? fire?.onClick)?.();
    });
    await expect.poll(() => litKeys(page)).toEqual([LITTLE_STEPS[0]]);
    expect(await item()).toEqual({ active: true });
    await press();
    await expect.poll(() => litKeys(page)).toEqual([]);
    expect(await item()).toEqual({ active: false });
    await press();
    await expect.poll(() => litKeys(page)).toEqual([LITTLE_STEPS[0]]);
    expect(await item()).toEqual({ active: true });
    // with an acoustic piano chosen the switch is not there
    await page.evaluate(() => { window.__game.registry.get('context').adminSettings = { ...window.__game.registry.get('context').adminSettings, keyboard: 'acoustic' }; });
    expect(await item()).toBeNull();
    expectNoErrors(errors);
  });
});
