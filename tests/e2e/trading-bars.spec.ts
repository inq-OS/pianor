// Covers ft_1_93.AC4 to AC6: bars traded with the Tartu student on the knoll, reached from the menu, answered on the piano
// to the last chord; and left early.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, menuButton, openGame, sceneButton, waitForScene } from './helpers';
import { call, choose, LOW, key, nav } from './pianoKeys';

interface Knoll {
  tradeState: { phase: 'ready' | 'trade' | 'over'; bar: number; turn: 'game' | 'player' | null; answers: boolean[]; hints: number; written: number; chords: string[] } | null;
  talkState: { showing: string; node: string } | null;
  talkTo(id: string): Promise<boolean>;
  chooseTug(o: string): boolean;
  endTugPhrase(): void;
}
const KNOLL = 'knoll';
const state = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).tradeState, KNOLL);
const talk = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).talkState, KNOLL);
const down = (page: Page, midi: number) => page.evaluate((m) => window.__virtualDevice!.press(m, 80), midi);
const up = (page: Page, midi: number) => page.evaluate((m) => window.__virtualDevice!.release(m), midi);
const xp = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.progress.totalXp as number);
/** Until bar `bar` of the trade has begun. */
const toBar = (page: Page, bar: number) => expect.poll(async () => (await state(page))?.bar ?? -1, { timeout: 40_000, intervals: [50] }).toBeGreaterThanOrEqual(bar);

const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };

/** The student's own way: the menu, the room, its door, the map of Keri, the knoll; then the talk to the bars traded. */
async function askTrade(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile, world = (await profiles.worldOf(id))!;
    await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters: { scholar: { chance: 1 }, puuvaim: { on: false }, traveller: { on: false }, fisherman: { on: false } } } });
    // made well today, so its ailment is not what it talks of
    await profiles.saveWorld(id, { ...world, helped: { scholar: { rounds: 0, wellOn: new Date().toLocaleDateString('sv') } }, flags: [...world.flags, 'met-scholar', 'scholar-taught-said', 'known-scholar'], met: { ...world.met, scholar: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: ['scholar-1'], tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
  });
  await clickButton(page, 'menu', await menuButton(page, 'Back'));
  await waitForScene(page, 'profile');
  await expect.poll(() => sceneButton(page, 'profile', 'Door')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
  await waitForScene(page, 'keriMap');
  await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', 'Grassy knoll'));
  await waitForScene(page, KNOLL);
  await expect.poll(() => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).talkTo('scholar'), KNOLL)).toBe(true);
  const choose = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).chooseTug('trade'), KNOLL);
  for (let i = 0; i < 20 && (await talk(page)) !== null; i++) if (!(await choose())) await page.keyboard.press('Space');
  await expect.poll(() => state(page)).toMatchObject({ phase: 'ready' });
}

test.describe('bars traded with a character (ft_1_93)', () => {
  test('ft_1_93.AC4 from the menu to the Tartu student: the chords\' notes stand in the student\'s bars, what is played takes their place, and the last chord ends it with no XP', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await openGame(page, '?device=virtual&actors=1');
    await askTrade(page);
    const before = await xp(page);
    expect(await state(page)).toMatchObject({ hints: expect.any(Number), written: 0, answers: [false, false, false, false] });
    expect((await state(page))!.hints).toBeGreaterThan(11);
    expect((await state(page))!.chords[0]).toBe('C');
    await page.waitForTimeout(400);
    await shot(page, 'trade-1-ready');
    await down(page, 60);
    await up(page, 60);
    await toBar(page, 1.2);
    // the piano and the bass under it are fetched with the trade
    expect(await page.evaluate(() => { const { band } = window.__game.registry.get('context').audio; return [band.piano.playable, band.bass.playable]; })).toEqual([true, true]);
    expect(await state(page)).toMatchObject({ phase: 'trade', turn: 'game', written: 0 });
    await shot(page, 'trade-2-theirs');
    await toBar(page, 3.3);
    await shot(page, 'trade-3-count');
    for (const [bar, midi] of [[4, 72], [4.5, 71], [5, 67], [5.5, 72]] as const) {
      await toBar(page, bar + 0.02);
      await down(page, midi);
      await toBar(page, bar + 0.4);
      await up(page, midi);
    }
    expect(await state(page)).toMatchObject({ turn: 'player', answers: [true, false, false, false] });
    expect((await state(page))!.written).toBeGreaterThanOrEqual(4);
    expect((await state(page))!.hints).toBeGreaterThan(3);
    await shot(page, 'trade-4-mine');
    await toBar(page, 8.5);
    // the answer stays to be read while it is taken up
    expect(await state(page)).toMatchObject({ turn: 'game', hints: 0 });
    await shot(page, 'trade-5-taken-up');
    await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).endTugPhrase(), KNOLL);
    await toBar(page, 11);
    expect((await state(page))!.hints).toBeGreaterThan(11);
    await expect.poll(async () => (await state(page))?.phase, { timeout: 30_000 }).toBe('over');
    // the last chord sounds first, and playing along with it keeps the page
    await down(page, 64);
    await up(page, 64);
    expect(await state(page)).toMatchObject({ phase: 'over' });
    await page.waitForTimeout(4000);
    await shot(page, 'trade-6-over');
    await down(page, 60);
    await up(page, 60);
    await expect.poll(() => state(page)).toBeNull();
    expect(await xp(page)).toBe(before);
    expectNoErrors(errors);
  });

  test('ft_1_93.AC4 the accordionist trades in three beats, and the fisherman of the band in his old mode, each to its own home', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await openGame(page, '?device=virtual&actors=1&learn=1&now=1998-11-25T12:00:00');
    await page.evaluate(async (k) => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile, world = (await profiles.worldOf(id))!;
      const won = (job: string) => ({ rounds: 3, provenOn: '1998-11-20', joinedOn: '1998-11-21', job }), met = (piece: string) => ({ firstDay: '1998-11-19', lastDay: '1998-11-19', taught: [piece], tugs: { won: 0, lost: 0, bestLevel: 0 } });
      await profiles.updateLearnSettings({ modes: false, transpose: false, ending: false });
      await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters: { accordionist: { chance: 1 }, fisherman: { chance: 1 }, puuvaim: { on: false }, traveller: { on: false }, scholar: { on: false } } } });
      await profiles.saveWorld(id, {
        ...world, flags: ['fisherman', 'accordionist'].flatMap((c) => [`met-${c}`, `known-${c}`, `${c}-taught-said`]), met: { fisherman: met('fisherman-1'), accordionist: met('accordionist-1') },
        band: { musicians: { fisherman: won('second'), accordionist: won('chords') }, evenings: { fisherman: { on: '1998-11-22', playedOn: '1998-11-22' } } },
      });
      for (const s of window.__game.scene.getScenes(true)) window.__game.scene.stop(s.scene.key);
      window.__game.scene.start(k, {});
    }, KNOLL);
    await waitForScene(page, KNOLL);
    for (const [who, home] of [['accordionist', 'C'], ['fisherman', 'Dm']] as const) {
      await askAgain(page, who);
      expect((await state(page))!.chords[0]).toBe(home);
      expect((await state(page))!.hints).toBeGreaterThan(11);
      await page.waitForTimeout(400);
      await shot(page, `trade-${who}`);
      await down(page, 60);
      await up(page, 60);
      await toBar(page, 0.1);
      await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).endTugPhrase(), KNOLL);
      await toBar(page, 4.3);
      expect(await state(page)).toMatchObject({ turn: 'player' });
      await expect.poll(async () => (await state(page))?.phase, { timeout: 40_000 }).toBe('over');
      await page.keyboard.press('Escape');
      await expect.poll(() => state(page)).toBeNull();
    }
    expectNoErrors(errors);
  });

  test('ft_1_93.AC6 Escape leaves at any moment, and any way of playing is an answer, never bashing', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await askTrade(page);
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    await askAgain(page);
    await down(page, 60);
    await up(page, 60);
    await toBar(page, 0.1);
    for (let i = 0; i < 40; i++) {
      await down(page, 50 + (i % 25));
      await up(page, 50 + (i % 25));
    }
    expect(await state(page)).toMatchObject({ phase: 'trade' });
    expect(await page.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'kiurDoor'))).toBe(false);
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_90.AC13 the notes come up over bars traded while the band plays on, their keys are no part of the answer, and the way out is chosen by its note', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await openGame(page, '?device=virtual&actors=1');
    await askTrade(page);
    await down(page, 60);
    await up(page, 60);
    await toBar(page, 0.2);
    await call(page, KNOLL);
    const { bar } = (await state(page))!;
    await expect.poll(async () => (await state(page))!.bar).toBeGreaterThan(bar);
    await toBar(page, 4.1);
    await key(page, LOW);
    await expect.poll(async () => (await nav(page, KNOLL)).open).toBe(false);
    expect(await state(page)).toMatchObject({ phase: 'trade', written: 0 });
    await call(page, KNOLL);
    await choose(page, KNOLL, /./);
    await expect.poll(async () => (await nav(page, KNOLL)).open).toBe(true);
    await choose(page, KNOLL, /./);
    await expect.poll(() => state(page)).toBeNull();
    expectNoErrors(errors);
  });
});

/** The scene is as before: the same talk leads there again. */
async function askAgain(page: Page, who = 'scholar'): Promise<void> {
  await expect.poll(() => page.evaluate(([k, id]) => (window.__game.scene.getScene(k!) as unknown as Knoll).talkTo(id!), [KNOLL, who])).toBe(true);
  const choose = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).chooseTug('trade'), KNOLL);
  for (let i = 0; i < 20 && (await talk(page)) !== null; i++) if (!(await choose())) await page.keyboard.press('Space');
  await expect.poll(() => state(page)).toMatchObject({ phase: 'ready' });
}
