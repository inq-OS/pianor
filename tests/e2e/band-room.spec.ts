// Covers ft_1_83.AC5 and slice 2: the student's band in their room, from the menu to playing with it and back.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, lastButton, menuButton, openFromStand, openGame, sceneButton, waitForScene } from './helpers';

const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

const STAND = 'Your band: who plays what';
/** A picture every player has on the stand. */
const EAR = 'Ear training';
const page_ = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('band') as unknown as { page: { tune: string; seats: Record<string, string | null>; full: boolean; playing: boolean } }).page);
const kept = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id))?.band?.room ?? null;
});
/** The fisherman joined on an earlier day, his part the second voice. */
const joined = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
  await profiles.saveWorld(id, { ...(await profiles.worldOf(id))!, flags: ['met-fisherman', 'known-fisherman'], band: { musicians: { fisherman: { rounds: 3, provenOn: '1998-11-20', joinedOn: '1998-11-21', job: 'second' } } } });
});
const toRoom = async (page: Page) => {
  await clickButton(page, 'menu', await menuButton(page, 'Back'));
  await waitForScene(page, 'profile');
};
const press = async (page: Page, label: string) => {
  await expect.poll(() => sceneButton(page, 'band', label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'band', await sceneButton(page, 'band', label));
};

test.describe("the student's band in their room (ft_1_83, slice 2)", () => {
  test('ft_1_83.AC5 from the stand: the jobs are given, the band is heard, played with on the practice screen, and left as it was set', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&learn=1');
    await joined(page);
    await toRoom(page);
    await openFromStand(page, STAND);
    await waitForScene(page, 'band');
    await expect.poll(async () => (await page_(page)).seats).toEqual({ tune: 'student', second: 'fisherman' });
    await shot(page, 'band-1-page');

    // the student takes his job: he goes to theirs, which his harmonica can do
    await press(page, 'Fisherman');
    await shot(page, 'band-2-who');
    await clickButton(page, 'band', await lastButton(page, 'band', 'you'));
    await expect.poll(async () => (await page_(page)).seats).toEqual({ tune: 'fisherman', second: 'student' });
    await expect.poll(() => kept(page)).toMatchObject({ seats: { tune: 'fisherman', second: 'student' } });

    // sent to rest he stands under the lines, and is called back from there
    await press(page, 'Fisherman');
    await clickButton(page, 'band', await lastButton(page, 'band', 'nobody'));
    await expect.poll(async () => (await page_(page)).seats).toEqual({ second: 'student' });
    await press(page, 'The fuller part');
    await expect.poll(async () => (await page_(page)).full).toBe(true);
    await shot(page, 'band-2b-rests');
    await press(page, 'The fuller part');
    await press(page, 'Fisherman');
    await clickButton(page, 'band', await lastButton(page, 'band', 'the tune'));
    await expect.poll(async () => (await page_(page)).seats).toEqual({ tune: 'fisherman', second: 'student' });

    // heard once, the space bar stops it
    await page.keyboard.press('Space');
    await expect.poll(async () => (await page_(page)).playing).toBe(true);
    await page.waitForTimeout(4000);
    await shot(page, 'band-3-heard');
    await page.keyboard.press('Space');
    await expect.poll(async () => (await page_(page)).playing).toBe(false);

    // played with him under it, and back
    await press(page, 'Play with the band');
    await waitForScene(page, 'practice');
    await shot(page, 'band-4-practice');
    const { tune } = await kept(page) as { tune: string };
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: { chartId: string } }).startData.chartId)).toBe(`${tune}-second`);
    // every breath handed to a musician's instrument from here on
    await page.evaluate(() => {
      const { musicians } = (window.__game.registry.get('context') as unknown as { audio: { musicians: { play(instrument: string, notes: readonly object[], atMs: number): void } } }).audio, heard: string[] = [], play = musicians.play.bind(musicians);
      musicians.play = (instrument, notes, atMs) => { heard.push(instrument); play(instrument, notes, atMs); };
      (window as unknown as { __heard: string[] }).__heard = heard;
    });
    await page.keyboard.press('Space');
    await expect.poll(() => page.evaluate(() => (window as unknown as { __heard: string[] }).__heard[0]), { timeout: 15_000 }).toBe('harmonica');
    await page.waitForTimeout(3000);
    await shot(page, 'band-5-playing');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'band');
    await expect.poll(async () => (await page_(page)).seats).toEqual({ tune: 'fisherman', second: 'student' });
    expectNoErrors(errors);
  });

  test('ft_1_83.AC5 with nobody won the stand has no band', async ({ page }) => {
    const errors = await openGame(page);
    await toRoom(page);
    await expect(async () => {
      if ((await sceneButton(page, 'profile', EAR)) < 0) await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Exercises'));
      await expect.poll(() => sceneButton(page, 'profile', EAR), { timeout: 2_000 }).toBeGreaterThanOrEqual(0);
    }).toPass();
    expect(await sceneButton(page, 'profile', STAND)).toBe(-1);
    expectNoErrors(errors);
  });
});
