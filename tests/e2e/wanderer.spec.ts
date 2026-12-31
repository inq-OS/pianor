import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, activeScenes, clickButton, expectNoErrors, letGameRun, openGame, playWithVirtualPiano, sceneButton, waitForScene } from './helpers';

type Here = { ids: string[]; saying: string | null; asking: boolean };
const here = (page: Page, key = 'knoll') => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { wanderersHere: Here }).wanderersHere, key);
const press = (page: Page, key = 'knoll') => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { pressWanderer(id: string): boolean }).pressWanderer('sailor'), key);
/** Waits until the board of an ask takes presses: for 600 ms of the scene's own clock it takes none, as a double tap never answers. */
const boardTakesPresses = (page: Page, key: string) => page.waitForFunction((k) => {
  const { time, wandererAskedAt } = window.__game.scene.getScene(k) as unknown as { time: { now: number }; wandererAskedAt: number };
  return time.now - wandererAskedAt >= 600;
}, key);
const world = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id)) as { items: string[]; wandererGifts?: unknown[] };
});

test.describe('a wanderer the teacher sends (ft_1_37)', () => {
  test('ft_1_37.AC6 ft_1_37.AC7 ft_1_37.AC9 ft_1_25.AC10 ft_1_41.AC6 ft_1_22.AC16 stands in an open scene the day it is sent, asks for its piece, hears one pass and gives one keepsake', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const d = new Date();
      const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const ok = await profiles.saveCurriculum(profiles.profiles[0].id, { base: 85, pieces: [], calendar: [], cast: { sent: [{ wanderer: 'sailor', day, piece: 'little-steps' }] } });
      if (!ok) throw new Error('the curriculum was not saved');
    });
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    // it stands in one of its open scenes, drawn for the day: look in each until it is found
    let key = '';
    for (const k of ['knoll', 'docks', 'crossroads', 'plaza']) {
      await page.evaluate((s) => { for (const o of ['knoll', 'docks', 'crossroads', 'plaza']) window.__game.scene.stop(o); window.__game.scene.start(s); }, k);
      await waitForScene(page, k);
      await page.waitForFunction((s) => (window.__game.scene.getScene(s) as unknown as { today: unknown }).today !== null, k);
      if ((await here(page, k)).ids.includes('sailor')) { key = k; break; }
    }
    expect(key).not.toBe('');
    expect((await here(page, key)).ids).toEqual(['sailor']);
    // its guitar joins the music of the place, and is silent while it speaks (ft_1_41.AC6, ft_1_41.AC8)
    const heard = () => page.evaluate(() => window.__game.registry.get('context').audio.music.whoIsHere as string[] | null);
    await expect.poll(heard).toContain('sailor');
    expect(await press(page, key)).toBe(true);
    expect(await here(page, key)).toMatchObject({ saying: 'Would you play me Little Steps?', asking: true });
    await expect.poll(heard).toBeNull();
    // a double tap on the wanderer never answers: another press while it asks does nothing
    expect(await press(page, key)).toBe(false);
    await page.screenshot({ path: 'test-results/wanderer-asks.png' });
    // the ask waits for an answer: it is still there after its reading time
    await boardTakesPresses(page, key);
    expect((await here(page, key)).asking).toBe(true);
    // both answers are on the board with their words: Not now closes the ask, and the wanderer stays to be asked again
    await clickButton(page, key, await sceneButton(page, key, 'Not now'));
    await expect.poll(async () => (await here(page, key)).asking).toBe(false);
    expect((await here(page, key)).ids).toEqual(['sailor']);
    expect(await press(page, key)).toBe(true);
    await boardTakesPresses(page, key);
    const words = await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { root: { list: { name: string; visible: boolean; x: number; width: number }[] } }).root.list.filter((o) => o.name.endsWith(':word') && o.visible).map((o) => ({ name: o.name, x: o.x, width: o.width })), key);
    expect(words.map((w) => w.name)).toEqual(['wanderer:play:word', 'wanderer:notNow:word']);
    // the two words stand well apart, so they never read as one phrase
    expect(words[1]!.x - (words[0]!.x + words[0]!.width)).toBeGreaterThanOrEqual(20);
    // the answer is the board's picture, Play it in its bubble
    await clickButton(page, key, await sceneButton(page, key, 'Play it'));
    await waitForScene(page, 'practice');
    await letGameRun(page, 5, 200);
    await playWithVirtualPiano(page, LITTLE_STEPS);
    await waitForScene(page, key);
    await expect.poll(async () => (await here(page, key)).saying ?? '').toMatch(/^\d+ of \d+ notes right the first time\. Here, take this: /);
    await page.screenshot({ path: 'test-results/wanderer-keepsake.png' });
    const after = await world(page);
    expect(after.items).toHaveLength(1);
    expect(after.wandererGifts).toHaveLength(1);
    // one keepsake a day: a press asks nothing more, it hears first what the sailor waits for (ft_1_25.AC10), then that
    // but first, once, which tune it was playing (ft_1_82.AC13)
    await page.evaluate(() => { window.__game.registry.get('context').audio.music.tuneOf = () => 'auld-lang-syne'; });
    expect(await press(page, key)).toBe(true);
    expect(await here(page, key)).toMatchObject({ saying: 'That was "Auld Lang Syne". It is in your book.', asking: false });
    expect(await press(page, key)).toBe(true);
    expect(await here(page, key)).toMatchObject({ saying: 'Learn 3 more tunes, and I will come to the bonfire place more often.', asking: false });
    // the line covers no button in the top corners, wherever the sailor has walked to
    const under = await page.evaluate((k) => {
      const scene = window.__game.scene.getScene(k) as unknown as { root: { list: { name: string; x: number; y: number; width: number }[] }; cornerStrip: { rows: number; left: number; right: number } };
      const line = scene.root.list.find((o) => o.name === 'wandererLine')!, { rows, left, right } = scene.cornerStrip;
      return line.y < rows && (line.x < left || line.x + line.width > right);
    }, key);
    expect(under).toBe(false);
    await page.screenshot({ path: 'test-results/wanderer-waits.png' });
    await press(page, key);
    expect((await here(page, key)).saying).toBe('I gave you something already today. Come again another day.');
    // on a later day it remembers what was played for it (ft_1_22.AC16)
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
      const kept = await profiles.worldOf(id);
      await profiles.saveWorld(id, { ...kept, wandererGifts: kept.wandererGifts.map((g: object) => ({ ...g, day: '1998-11-18' })) });
    });
    await page.evaluate((k) => { window.__game.scene.stop(k); window.__game.scene.start(k, {}); }, key);
    await waitForScene(page, key);
    await expect.poll(async () => (await press(page, key), (await here(page, key)).saying)).toBe('I remember Little Steps. Would you play it again?');
    await page.screenshot({ path: 'test-results/wanderer-remembers.png' });
    expectNoErrors(errors);
  });

  test('ft_1_37.AC1 a character the teacher switched off does not stand in its scene for an ordinary player; on, with its chance at 100, it does', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    const setCast = (on: boolean) => page.evaluate(async (on) => {
      const { profiles } = window.__game.registry.get('context');
      // an hour of practice, so the oak spirit may be met (its threshold is 30 minutes)
      const start = Date.now() - 2 * 3_600_000;
      const bars = Array.from({ length: 121 }, (_, i) => ({ at: new Date(start + i * 30_000).toISOString(), pieceId: 'little-steps', bar: 0, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [] }));
      if (on === false && !(await profiles.recordBarPlays(bars))) throw new Error('the practice was not kept');
      const ok = await profiles.saveCurriculum(profiles.profile.id, { base: 85, pieces: [], calendar: [], cast: { characters: { puuvaim: on ? { chance: 1 } : { on: false, chance: 1 } } } });
      if (!ok) throw new Error('the curriculum was not saved');
    }, on);
    const actors = () => page.evaluate(() => ((window.__game.scene.getScene('knoll') as unknown as { stanceOf(id: string): unknown }).stanceOf('puuvaim') ? 1 : 0));
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    // each time a new outing from the room, settled with that practice, so that only the switch differs
    const toTheKnoll = async () => {
      await page.evaluate(() => { window.__game.scene.stop('knoll'); window.__game.scene.start('profile'); });
      await waitForScene(page, 'profile');
      await page.evaluate(() => { window.__game.scene.stop('profile'); window.__game.scene.start('knoll'); });
      await waitForScene(page, 'knoll');
    };
    await setCast(false);
    await toTheKnoll();
    await letGameRun(page, 5, 200);
    expect(await actors()).toBe(0);
    await setCast(true);
    await toTheKnoll();
    await expect.poll(actors).toBeGreaterThan(0);
    expectNoErrors(errors);
  });
});

/** Puts the sailor in scene `key` today without the day's draw, once the scene has read who stands there. */
async function standSailorIn(page: Page, key: string): Promise<void> {
  await page.evaluate(() => { window.__game.scene.stop('menu'); });
  await page.evaluate((k) => { window.__game.scene.start(k); }, key);
  await waitForScene(page, key);
  await page.waitForFunction((k) => (window.__game.scene.getScene(k) as unknown as { today: unknown }).today !== null, key);
  await page.evaluate((k) => {
    const scene = window.__game.scene.getScene(k) as unknown as { today: unknown; redraw(): void };
    scene.today = { characters: {}, wanderers: { sailor: { scene: k, piece: 'little-steps' } } };
    scene.redraw();
  }, key);
}

const sailor = (page: Page, key: string) => page.evaluate((k) => {
  const scene = window.__game.scene.getScene(k) as unknown as { buttons: { options: { label: string } }[]; stanceOf(id: string): { scale: number } | null };
  return { pressable: scene.buttons.some((b) => b.options.label === 'Sailor'), scale: scene.stanceOf('sailor')?.scale ?? null };
}, key);

test.describe('a wanderer in any scene', () => {
  test('a wanderer in a scene whose first place is far out on the sea stands on a near place, full size and pressable', async ({ page }) => {
    const errors = await openGame(page);
    await standSailorIn(page, 'docks');
    await expect.poll(async () => (await sailor(page, 'docks')).pressable).toBe(true);
    // the docks' first place is far out on the sea, drawn at 0.4: the sailor stands on the shingle at full size
    expect((await sailor(page, 'docks')).scale).toBe(1);
    expectNoErrors(errors);
  });

  test('Esc while a wanderer asks closes the ask and stays in the scene; Esc again leaves', async ({ page }) => {
    const errors = await openGame(page);
    await standSailorIn(page, 'knoll');
    expect(await press(page)).toBe(true);
    expect((await here(page)).asking).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await here(page)).asking).toBe(false);
    expect(await activeScenes(page)).toContain('knoll');
    await page.keyboard.press('Escape');
    await expect.poll(() => activeScenes(page)).not.toContain('knoll');
    expectNoErrors(errors);
  });

  test('the backpack opened while a line is said stays open when the line runs out', async ({ page }) => {
    const errors = await openGame(page);
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const world = await profiles.worldOf(profiles.profile.id);
      if (!(await profiles.saveWorld(profiles.profile.id, { ...world, items: ['glass-bead'] }))) throw new Error('the world was not saved');
    });
    await page.evaluate(() => { window.__game.scene.stop('menu'); });
    await page.evaluate(() => { window.__game.scene.start('knoll'); });
    await waitForScene(page, 'knoll');
    await expect.poll(() => sceneButton(page, 'knoll', 'Backpack')).toBeGreaterThanOrEqual(0);
    expect(await page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { lookAt(id: string): boolean }).lookAt('fire'))).toBe(true);
    await clickButton(page, 'knoll', await sceneButton(page, 'knoll', 'Backpack'));
    const state = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('knoll') as unknown as { menuOpen: boolean; lookingAt: string | null };
      return { open: scene.menuOpen, looking: scene.lookingAt };
    });
    expect(await state()).toEqual({ open: true, looking: 'fire' });
    await expect.poll(async () => (await state()).looking, { timeout: 20000 }).toBeNull();
    expect((await state()).open).toBe(true);
    expectNoErrors(errors);
  });

  test('keepsakes lie in the open backpack as their pictures, each named in its tooltip, with no words written in the bag', async ({ page }) => {
    const errors = await openGame(page);
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const world = await profiles.worldOf(profiles.profile.id);
      if (!(await profiles.saveWorld(profiles.profile.id, { ...world, items: ['oak-leaf', 'copper-coin', 'copper-coin', 'silver-coin', 'brass-button'] }))) throw new Error('the world was not saved');
    });
    await page.evaluate(() => { window.__game.scene.stop('menu'); });
    await page.evaluate(() => { window.__game.scene.start('knoll'); });
    await waitForScene(page, 'knoll');
    await expect.poll(() => sceneButton(page, 'knoll', 'Backpack')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'knoll', await sceneButton(page, 'knoll', 'Backpack'));
    const lines = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('knoll') as unknown as { menu: { buttons: { options: { tooltip?: string; iconOnly?: boolean; icon?: unknown } }[] } | null };
      return (scene.menu?.buttons ?? []).map((b) => ({ tooltip: b.options.tooltip, iconOnly: b.options.iconOnly, picture: b.options.icon !== undefined }));
    });
    expect(lines.map((l) => l.tooltip)).toEqual(['Oak leaf (1/5)', 'Old copper coin x2', 'Old silver coin', 'Brass button']);
    for (const line of lines) expect(line, line.tooltip).toMatchObject({ iconOnly: true, picture: true });
    expectNoErrors(errors);
  });
});
