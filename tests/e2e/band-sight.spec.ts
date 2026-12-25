// Covers ft_1_83.AC1: the Tartu student asks for three new pages read at sight before offering a part.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, playOnTheClock, playWithVirtualPiano, sceneButton, waitForScene } from './helpers';

const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

const SCENE = 'firstSight';
type Sight = { passage: { seed: string; chart: { notes: { tick: number; midi: number }[]; bars: unknown[] } }; result: { counted: unknown; measures: { notes: number; rightOnTime: number } } | null; ask: { helped: number } | null; frame: { bars: number; bpm: number }; session: { transport?: { started: boolean } } | null; playCover: string };
const sight = (page: Page) => page.evaluate((key) => {
  const { passage, result, ask, frame, session, playCover } = window.__game.scene.getScene(key) as unknown as Sight;
  return { seed: passage.seed, notes: passage.chart.notes.map(({ tick, midi }) => ({ tick, midi })), measures: result?.measures ?? null, counted: Boolean(result?.counted), read: ask?.helped ?? null, bars: frame.bars, bpm: frame.bpm, started: session?.transport?.started ?? false, cover: playCover };
}, SCENE);
const talk = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { talkState: { node: string; showing: string } | null }).talkState);
const musician = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id))!.band?.musicians.scholar ?? null;
});

async function meet(page: Page): Promise<void> {
  const label = async () => Math.max(await sceneButton(page, 'knoll', 'Tartu student'), await sceneButton(page, 'knoll', '???'));
  await expect.poll(label).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'knoll', await label());
  await expect.poll(() => talk(page)).not.toBeNull();
}

/** Press Space until the talk shows its choices, pick one, and press on until the talk is over. */
async function choose(page: Page, choice: number): Promise<void> {
  for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
  await page.keyboard.press(String(choice));
}
async function sayOn(page: Page): Promise<void> {
  for (let i = 0; i < 12 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
}

/** The first key starts the count-in; then the page is read, or let go by. */
async function read(page: Page, played: boolean): Promise<void> {
  const { notes } = await sight(page);
  await playWithVirtualPiano(page, [60]);
  if (played) await playOnTheClock(page, SCENE, notes);
  await expect.poll(async () => (await sight(page)).measures, { timeout: 40_000 }).not.toBeNull();
}
/** The result stays a moment before a key goes on from it, and the page it brings a moment before a key starts it. */
async function goOn(page: Page): Promise<void> {
  await page.waitForTimeout(2100);
  await playWithVirtualPiano(page, [60]);
  await playWithVirtualPiano(page, [60]);
  await page.waitForTimeout(1100);
}

test.describe('The Tartu student (ft_1_83)', () => {
  test('ft_1_83.AC1 with their song taught they ask for three new pages: one let go by does not count, the same one again neither, those read are kept when the student leaves, and the third brings the offer of a part', { tag: '@alone' }, async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&actors=1&learn=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile, world = (await profiles.worldOf(id))!;
      // the shortest, fastest frame keeps the test short, and tells that the pages are at the student's own
      await profiles.saveSight({ ...profiles.sightLog, frame: { level: 1, bars: 4, bpm: 144, climb: 0 } });
      await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], sight: { focus: { kind: 'rhythm' }, perDay: 3 }, cast: { characters: { scholar: { chance: 1 }, puuvaim: { on: false }, sailor: { on: false }, fisherman: { on: false } } } });
      // made well today, so its ailment is not what it talks of
      await profiles.saveWorld(id, { ...world, helped: { scholar: { rounds: 0, wellOn: new Date().toLocaleDateString('sv') } }, flags: [...world.flags, 'met-scholar', 'scholar-taught-said', 'known-scholar'], met: { ...world.met, scholar: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: ['scholar-1'], tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
      window.__game.scene.stop('menu');
      window.__game.scene.start('knoll', {});
    });
    await waitForScene(page, 'knoll');
    await meet(page);
    expect(await talk(page)).toMatchObject({ node: 'band-sight' });
    await shot(page, 'sight-1-asks');
    await choose(page, 1);
    await sayOn(page);
    await waitForScene(page, SCENE);
    expect(await sight(page)).toMatchObject({ read: 0, bars: 4, bpm: 144 });
    await shot(page, 'sight-2-page');
    // the cover last used in the trainer stays there
    await page.evaluate((key) => { (window.__game.scene.getScene(key) as unknown as { cover: string }).cover = 'bar'; }, SCENE);

    // nothing of it played: the page ends all the same, is a counted first sight, and no page of theirs
    await read(page, false);
    expect(await sight(page)).toMatchObject({ read: 0, counted: true, cover: 'none' });
    // the same page again is practice
    const { seed } = await sight(page);
    await clickButton(page, SCENE, await sceneButton(page, SCENE, 'Same passage again: not counted'));
    await expect.poll(async () => (await sight(page)).measures).toBeNull();
    await read(page, true);
    expect(await sight(page)).toMatchObject({ read: 0, counted: false, seed });

    await goOn(page);
    await expect.poll(async () => (await sight(page)).seed).not.toBe(seed);
    // a second tap on the key that brought the page does not start it
    expect(await sight(page)).toMatchObject({ started: false });
    await read(page, true);
    expect(await sight(page)).toMatchObject({ read: 1, counted: true });
    await shot(page, 'sight-3-one-read');
    await expect.poll(() => musician(page)).toEqual({ rounds: 1 });
    // left between two pages nobody says anything, and the next visit goes on
    await page.keyboard.press('Escape');
    await waitForScene(page, 'knoll');
    expect(await talk(page)).toBeNull();
    await meet(page);
    expect(await talk(page)).toMatchObject({ node: 'band-sight' });
    await choose(page, 1);
    await sayOn(page);
    await waitForScene(page, SCENE);
    for (const n of [2, 3]) {
      await read(page, true);
      expect(await sight(page)).toMatchObject({ read: n });
      if (n === 3) await shot(page, 'sight-4-all-read');
      await goOn(page);
      if (n === 2) await expect.poll(async () => (await sight(page)).measures).toBeNull();
    }
    await waitForScene(page, 'knoll');
    await expect.poll(async () => (await talk(page))?.node ?? null).toBe('band-part');
    expect(await musician(page)).toMatchObject({ rounds: 3 });
    expect((await musician(page))?.provenOn).toBeDefined();
    await shot(page, 'sight-5-part');
    // five passages were played for the first time or let go by: each is in the reading log, the one played again once
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.sightLog.passages.map((p: { focus: string }) => p.focus))).toEqual(['any', 'any', 'any', 'any']);
    expectNoErrors(errors);
  });
});
