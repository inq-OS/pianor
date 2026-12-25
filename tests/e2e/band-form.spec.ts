// Covers ft_1_83.AC1 and ft_1_25.AC11: the border guard, who is on the island only once somebody brings him, is won by bars
// traded in which the student keeps the form.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { becomePowerUser, clickButton, expectNoErrors, openGame, pressOf, sceneButton, waitForScene } from './helpers';

const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

const DOCKS = 'docks', GUARD = 'border-guard';
interface Docks {
  castStates: Record<string, string>;
  talkState: { node: string; showing: string } | null;
  tradeState: { phase: 'ready' | 'trade' | 'over'; bar: number; form: string[] | null } | null;
  endTugPhrase(): void;
}
const of = <K extends 'castStates' | 'talkState' | 'tradeState'>(page: Page, what: K) =>
  page.evaluate(([scene, key]) => (window.__game.scene.getScene(scene!) as unknown as Docks)[key as K], [DOCKS, what]);
const world = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id))!;
});
const press = async (page: Page, scene: string, label: string) => {
  await expect.poll(() => sceneButton(page, scene, label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, scene, await sceneButton(page, scene, label));
};
const strike = async (page: Page, midi: number) => {
  await page.evaluate((m) => window.__virtualDevice!.press(m, 80), midi);
  await page.evaluate((m) => window.__virtualDevice!.release(m), midi);
};
const toBar = (page: Page, bar: number) => expect.poll(async () => (await of(page, 'tradeState'))?.bar ?? -1, { timeout: 40_000, intervals: [50] }).toBeGreaterThanOrEqual(bar);

/** Press Space until the talk shows its choices, pick one, and press on until the talk is over. */
async function choose(page: Page, choice: number): Promise<void> {
  for (let i = 0; i < 12 && (await of(page, 'talkState'))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
  await page.keyboard.press(String(choice));
  for (let i = 0; i < 12 && (await of(page, 'talkState')) !== null; i++) await page.keyboard.press('Space');
  await expect.poll(async () => (await of(page, 'tradeState'))?.phase ?? null).toBe('ready');
}

/** To the docks from the room, the song the guard teaches known already. */
async function toDocks(page: Page) {
  const errors = await openGame(page, '?device=virtual&learn=1', 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  await becomePowerUser(page);
  await page.evaluate(async (who) => {
    const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile, world = (await profiles.worldOf(id))!;
    await profiles.saveWorld(id, { ...world, flags: [...world.flags, `met-${who}`, `${who}-taught-said`, `known-${who}`], met: { ...world.met, [who]: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: [`${who}-1`], tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
  }, GUARD);
  await press(page, 'profile', 'Door');
  await waitForScene(page, 'keriMap');
  await press(page, 'keriMap', 'The jetty');
  await waitForScene(page, DOCKS);
  return errors;
}

/** The guard brought to the docks by hand, as a power user may, and spoken to: he asks for the form. */
async function toForm(page: Page) {
  // ready, but on the island for nobody yet
  await expect.poll(async () => (await of(page, 'castStates'))[GUARD]).toBe('free');
  await press(page, DOCKS, 'Who is here');
  await shot(page, 'form-0-cast');
  await press(page, DOCKS, 'Border guard');
  await expect.poll(async () => (await of(page, 'castStates'))[GUARD]).toBe('here');
  await page.keyboard.press('Escape');
  await shot(page, 'form-1-docks');
  await expect.poll(() => pressOf(page, DOCKS, GUARD)).toBeGreaterThanOrEqual(0);
  await clickButton(page, DOCKS, await pressOf(page, DOCKS, GUARD));
  await expect.poll(async () => (await of(page, 'talkState'))?.node ?? null).toBe('band-form');
  await shot(page, 'form-2-asks');
}

test.describe('The border guard (ft_1_83)', () => {
  test('ft_1_83.AC1 brought to the docks by a power user the guard trades bars: a form not kept is asked again, the rings say what was missing, and one left half way counts for nothing', async ({ page }) => {
    test.slow();
    const errors = await toDocks(page);
    await toForm(page);
    await choose(page, 1);
    await shot(page, 'form-3-ready');

    // nothing played in the student's bars
    await strike(page, 67);
    for (let i = 0; i < 16 && (await of(page, 'tradeState'))?.phase !== 'over'; i++) {
      await page.evaluate((s) => (window.__game.scene.getScene(s) as unknown as Docks).endTugPhrase(), DOCKS);
      await page.waitForTimeout(400);
    }
    await expect.poll(async () => (await of(page, 'tradeState'))?.phase, { timeout: 100_000 }).toBe('over');
    await expect.poll(async () => (await of(page, 'tradeState'))?.form).toEqual(['late', 'late', 'late', 'late']);
    await shot(page, 'form-4-lost');
    await page.waitForTimeout(3500);
    await page.keyboard.press('Space');
    await expect.poll(async () => (await of(page, 'talkState'))?.node ?? null).toBe('band-apart');
    expect((await world(page)).band?.musicians ?? {}).not.toHaveProperty(GUARD);

    // left half way, nothing is counted and nobody speaks of it
    await choose(page, 1);
    await strike(page, 67);
    await toBar(page, 0.1);
    await page.keyboard.press('Escape');
    await expect.poll(() => of(page, 'tradeState')).toBeNull();
    expect(await of(page, 'talkState')).toBeNull();
    expect((await world(page)).band?.musicians ?? {}).not.toHaveProperty(GUARD);
    expectNoErrors(errors);
  });

  test('ft_1_83.AC1 the form kept in three answers of four counts, the last one home on the beat after the bars', async ({ page }) => {
    test.slow();
    const errors = await toDocks(page);
    await toForm(page);
    // in on time and home on a note of G; the second answer ends beside it, the last on the beat after the bars
    await choose(page, 1);
    await strike(page, 67);
    for (const [turn, last] of [71, 69, 74, 69].entries()) {
      const from = 4 + turn * 8;
      await toBar(page, from + 0.05);
      await strike(page, 67);
      await toBar(page, from + 1.05);
      await strike(page, 72);
      await toBar(page, from + 3.1);
      await strike(page, last);
      if (turn === 1) {
        await toBar(page, from + 4.6);
        expect((await of(page, 'tradeState'))!.form).toEqual(['kept', 'off', 'open', 'open']);
        await shot(page, 'form-5-off');
      }
    }
    // pressed in the page itself, for the beat is shorter than a slow machine's way there
    const before = await page.evaluate(async (s) => {
      const scene = window.__game.scene.getScene(s) as unknown as Docks;
      while (scene.tradeState?.phase === 'trade') await new Promise((go) => { setTimeout(go, 20); });
      const { form } = scene.tradeState!;
      window.__virtualDevice!.press(67, 80);
      window.__virtualDevice!.release(67);
      return form;
    }, DOCKS);
    expect(before).toEqual(['kept', 'off', 'kept', 'open']);
    await expect.poll(async () => (await of(page, 'tradeState'))?.form).toEqual(['kept', 'off', 'kept', 'kept']);
    await shot(page, 'form-6-held');
    await page.waitForTimeout(3500);
    await page.keyboard.press('Space');
    await expect.poll(async () => (await of(page, 'talkState'))?.node ?? null).toBe('band-more');
    expect((await world(page)).band?.musicians[GUARD]).toMatchObject({ rounds: 1 });
    expectNoErrors(errors);
  });
});
