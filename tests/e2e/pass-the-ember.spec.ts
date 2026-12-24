// Covers ft_1_87.AC4 to AC7: the ember passed round the fire on the knoll, reached from the menu by a press on the fire, played
// to its end with a wrong key on the way, its round kept and paid; left early; and gone round without the student. AC8: the later rounds for the left hand.
import { type Page } from '@playwright/test';
import { EMBER_RULES } from '../../src/core/ember/game';
import { FASTER } from '../../src/core/turns';
import { expect, test } from './fixtures';
import { handsAsked, KNOLL, playOnTime, readsBothStaves, rounds, talkState, talkToGame, toEndOfRound, turnsState as state, walkToKnoll, type Turns, type TurnsPlace } from './turns';
import { clickButton, expectNoErrors, openGame, sceneButton } from './helpers';

/** The student's own way to the knoll; then the fire pressed and the ember taken. */
async function openEmber(page: Page, done: readonly string[] = []): Promise<void> {
  await walkToKnoll(page, done.map((step) => ({ kind: 'pass-the-ember', step, of: 7, right: 7, wrong: 0, counted: true })));
  await expect.poll(() => sceneButton(page, KNOLL, 'Fire place')).toBeGreaterThanOrEqual(0);
  await page.waitForTimeout(500);
  await clickButton(page, KNOLL, await sceneButton(page, KNOLL, 'Fire place'));
  await expect.poll(async () => (await talkState(page))?.node).toBe('ask');
  await talkToGame(page, 'ember');
  await expect.poll(() => state(page)).toMatchObject({ phase: 'ready' });
}

test.describe('pass the ember (ft_1_87)', () => {
  test('ft_1_87.AC4 ft_1_87.AC5 from the menu to the fire, the ember passed round to the end: a wrong key costs its round the coin, clean rounds go faster, the game is kept and pays, and its page is there once more', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openEmber(page);
    expect(await state(page)).toMatchObject({ step: 'whole', bpm: EMBER_RULES.pace, glow: EMBER_RULES.glow.first });
    const played = await playOnTime(page, 1e9, 2);
    await expect.poll(async () => (await state(page))?.fact ?? null).toBe('6/7');
    expect(await state(page)).toMatchObject({ clean: [false, true, true, true, true, true, true], glow: EMBER_RULES.glow.most });
    expect((await state(page))!.bpm).toBeCloseTo(EMBER_RULES.pace * FASTER ** 5, 3);
    // the page is there once more; a key still played just then begins nothing
    const after = await page.evaluate((k) => new Promise<Turns | null>((done) => {
      const place = window.__game.scene.getScene(k) as unknown as TurnsPlace;
      const look = () => {
        if (place.turnsState?.phase !== 'ready') return void setTimeout(look, 20);
        window.__virtualDevice!.press(60, 80);
        window.__virtualDevice!.release(60);
        done(place.turnsState);
      };
      look();
    }), KNOLL);
    expect(after).toMatchObject({ phase: 'ready', clean: [], fact: null, bpm: EMBER_RULES.pace });
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'pass-the-ember', step: 'whole', of: 7, right: 6, wrong: 1, counted: true, xp: played - 1 });
    // once more, by a key and with no talk, and left
    expect(await playOnTime(page, 2)).toBe(2);
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'pass-the-ember', left: true, counted: false, xp: 2 });
    expectNoErrors(errors);
  });

  test('ft_1_87.AC6 left with Esc the notes played are paid, nothing counts, and Kiur at the door begins the round again', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openEmber(page);
    expect(await playOnTime(page, 3)).toBe(3);
    await page.evaluate((k) => {
      const game = (window.__game.scene.getScene(k) as unknown as TurnsPlace).exchange!;
      game.hold();
      window.__virtualDevice!.press(60, 80);
      window.__virtualDevice!.release(60);
      game.goOn();
    }, KNOLL);
    expect(await state(page)).toMatchObject({ phase: 'round', round: 0, bar: 0, clean: [] });
    // begun again, one note played and the round gone by: the three before the visit are what is paid
    expect(await playOnTime(page, 1)).toBe(1);
    await toEndOfRound(page);
    await expect.poll(async () => (await state(page))!.round, { timeout: 10_000 }).toBe(1);
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'pass-the-ember', of: 1, right: 0, counted: false, left: true, xp: 3 });
    expectNoErrors(errors);
  });

  test('ft_1_87.AC7 the clock waits for nobody: with no key pressed the ember dims and the next round comes on time', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openEmber(page, ['whole', 'own']);
    expect((await state(page))!.step).toBe('by-ear');
    await page.evaluate(() => { window.__virtualDevice!.press(40, 80); window.__virtualDevice!.release(40); });
    await expect.poll(async () => (await state(page))?.phase).toBe('round');
    // not in the bar counted in, then near the round's end
    await expect.poll(async () => (await state(page))!.glow, { timeout: 20_000 }).toBe(EMBER_RULES.glow.least);
    await toEndOfRound(page);
    await expect.poll(async () => (await state(page))!.round, { timeout: 10_000 }).toBe(1);
    expect(await state(page)).toMatchObject({ clean: [false], bpm: EMBER_RULES.pace, fact: null });
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ step: 'by-ear', of: 1, right: 0, counted: false, left: true });
    expectNoErrors(errors);
  });

  test('ft_1_87.AC8 who reads the bass staff has the later rounds and the end in the left hand, from the second step on', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await readsBothStaves(page);
    await openEmber(page, ['whole']);
    expect(await state(page)).toMatchObject({ step: 'own' });
    await handsAsked(page);
    await playOnTime(page);
    await expect.poll(async () => (await state(page))?.fact ?? null).toBe('7/7');
    expect(await handsAsked(page)).toEqual(['RH', 'RH', 'RH', 'LH', 'LH', 'LH', 'LH']);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'pass-the-ember', step: 'own', right: 7, counted: true });
    expectNoErrors(errors);
  });
});
