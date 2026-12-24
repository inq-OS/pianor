// Covers ft_1_83.AC1: from the menu to the first musician of the student's band. The fisherman asks for a beat, shows his part,
// and once it is played clean on a later day he joins.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, expectNoErrors, menuButton, openGame, playAtPace, playWithVirtualPiano, sceneButton, waitForScene, type PageErrors } from './helpers';

const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

const PART = 'up-she-rises-second';
type Talk = { node: string; showing: string } | null;
const talk = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { talkState: Talk }).talkState);
const band = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id))?.band?.musicians.fisherman ?? null;
});

/** A student who has learned the fisherman's song, on the way from the menu to the knoll: the room, its door, the map. */
async function walkToKnoll(page: Page, lang: 'en' | 'et' = 'en'): Promise<PageErrors> {
  const errors = await openGame(page, '?device=virtual&actors=1&learn=1', lang);
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
    const world = await profiles.worldOf(id);
    // nobody is unwell, so his talk is of nothing else
    await profiles.updateLearnSettings({ modes: false, transpose: false, ending: false });
    await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters: { traveller: { on: false } } } });
    await profiles.saveWorld(id, { ...world!, flags: ['met-fisherman', 'known-fisherman', 'fisherman-taught-said'], met: { fisherman: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: ['fisherman-1'], tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
  });
  if (lang === 'et') {
    await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('knoll'); });
  } else {
    await clickButton(page, 'menu', await menuButton(page, 'Back'));
    await waitForScene(page, 'profile');
    await expect.poll(() => sceneButton(page, 'profile', 'Door')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
    await waitForScene(page, 'keriMap');
    await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', 'Grassy knoll'));
  }
  await waitForScene(page, 'knoll');
  return errors;
}

/** Opens his talk by a press on him, once he stands there. */
async function meet(page: Page, name = 'Fisherman'): Promise<void> {
  await expect.poll(() => sceneButton(page, 'knoll', name)).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'knoll', await sceneButton(page, 'knoll', name));
  await expect.poll(() => talk(page)).not.toBeNull();
}

/** Press Space until the talk shows its choices, pick one, and press on until it opens `scene`. */
async function choose(page: Page, choice: number, scene: string): Promise<void> {
  for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
  await page.keyboard.press(String(choice));
  for (let i = 0; i < 12 && (await talk(page).catch(() => null)) !== null; i++) await page.keyboard.press('Space');
  await waitForScene(page, scene);
}

const haul = (page: Page) => page.evaluate(() => {
  const { phase, ask, round } = window.__game.scene.getScene('steady') as unknown as { phase: string; ask: { rounds: number; well: boolean }; round: { piece: string; tune: { notes: { midi: number; tick: number }[] } } };
  return { phase, rounds: ask.rounds, well: ask.well, piece: round.piece, tune: round.tune.notes.map(({ midi, tick }) => ({ midi, tick })) };
});

/** The notes of the piece on the practice screen, in their order. */
const pieceKeys = (page: Page) => page.evaluate((id) => window.__game.registry.get('context').pieces.find(id)!.chart.notes.map((n: { midi: number }) => n.midi), PART);
const learnedLongAgo = (page: Page) => page.evaluate((id) => window.__game.registry.get('context').profiles.saveLearnProgress(id, { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-20', learnedAt: '1998-11-20T10:00:00.000Z' }), PART);

test.describe('The first musician of the band (ft_1_83)', () => {
  test('ft_1_83.AC1 the fisherman asks for his beat, offers his part once it holds, and leaving Learn comes back to him', async ({ page }) => {
    const errors = await walkToKnoll(page);
    expect(await band(page)).toBeNull();
    await meet(page);
    expect(await talk(page)).toMatchObject({ node: 'band-beat' });
    await shot(page, 'band-1-asks-beat');
    await choose(page, 1, 'steady');
    for (const done of [1, 2, 3]) {
      await expect.poll(() => haul(page)).toMatchObject({ phase: 'play', rounds: done - 1, piece: 'up-she-rises-bass' });
      if (done !== 2) await shot(page, `band-2-haul-${done}`);
      await playAtPace(page, (await haul(page)).tune, 400);
      await expect.poll(() => haul(page)).toMatchObject({ phase: 'over', rounds: done, well: done === 3 });
      if (done === 3) await shot(page, 'band-3-hauled');
      await clickButton(page, 'steady', await sceneButton(page, 'steady', 'Next round (or any key)'));
    }
    // back by itself, and he goes on at once
    await waitForScene(page, 'knoll');
    await expect.poll(async () => (await talk(page))?.node).toBe('band-part');
    expect(await band(page)).toMatchObject({ rounds: 3, provenOn: expect.any(String) });
    await shot(page, 'band-4-offers-part');
    await choose(page, 1, 'practice');
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { fullChart: { id: string } }).fullChart.id)).toBe(PART);
    await shot(page, 'band-5-learns');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'knoll');
    expect(await band(page)).not.toHaveProperty('joinedOn');
    expectNoErrors(errors);
  });

  test('ft_1_83.AC1 he hears the part he taught on another day: with a wrong key he asks again, clean he joins and stays', async ({ page }) => {
    const errors = await walkToKnoll(page);
    await learnedLongAgo(page);
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
      await profiles.saveWorld(id, { ...(await profiles.worldOf(id))!, band: { musicians: { fisherman: { rounds: 3, provenOn: '1998-11-20' } } } });
      window.__game.scene.stop('knoll');
      window.__game.scene.start('knoll');
    });
    await waitForScene(page, 'knoll');
    await meet(page);
    expect(await talk(page)).toMatchObject({ node: 'band-play' });
    await shot(page, 'band-6-wants-to-hear');
    await choose(page, 1, 'practice');
    const keys = await pieceKeys(page);
    await shot(page, 'band-7-plays');
    await playWithVirtualPiano(page, [keys[0]! + 1, ...keys]);
    await waitForScene(page, 'knoll');
    await expect.poll(async () => (await talk(page))?.node).toBe('band-again');
    await shot(page, 'band-8-again');
    await choose(page, 1, 'practice');
    await playWithVirtualPiano(page, keys);
    await waitForScene(page, 'knoll');
    await expect.poll(async () => (await talk(page))?.node).toBe('band-joins');
    await shot(page, 'band-9-joins');
    await expect.poll(() => band(page)).toMatchObject({ job: 'second', joinedOn: expect.any(String) });
    // he says it once, and is of the band from then on
    for (let i = 0; i < 12 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
    await meet(page);
    expect((await talk(page))?.node).toBe('menu');
    expectNoErrors(errors);
  });
});
