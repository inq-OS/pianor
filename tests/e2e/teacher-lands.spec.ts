// Covers ft_1_27.AC1, ft_1_27.AC2, ft_1_27.AC4, ft_1_25.AC4.
// The teacher's boat on the map, her landing on her day, and Kiur's offer of the piano from the shoulder in a scene.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, clickButton, expectNoErrors, letGameRun, openGame, sceneButton, waitForScene, type PageErrors } from './helpers';

const NOW = '1998-11-20T12:00:00';

const shot = async (page: Page, name: string) => {
  if (process.env.PREVIEW_DIR) await page.screenshot({ path: `${process.env.PREVIEW_DIR}/${name}.png` });
};

/** The first player with Little Steps due on `deadline`, today the 20th; then the room, or what the room opens first. */
async function open(page: Page, deadline: string, query = '', { now = NOW, testTime }: { now?: string; testTime?: string } = {}): Promise<PageErrors> {
  const errors = await openGame(page, `?device=virtual&now=${now}${query}`, 'en', 'profiles');
  await page.evaluate(async ({ due, testTime }) => {
    const { profiles } = window.__game.registry.get('context');
    const ok = await profiles.saveCurriculum(profiles.profiles[0].id, { base: 85, pieces: [{ piece: 'little-steps', deadline: due, priority: 5 }], calendar: [], testWeekdays: [], ...(testTime ? { testTime } : {}) });
    if (!ok) throw new Error('the curriculum was not saved');
  }, { due: deadline, testTime });
  return errors;
}

/** Whole plays of Little Steps on four days before today, each with most of its notes missed: far under the goal. */
async function playedBadly(page: Page): Promise<void> {
  await page.evaluate(() => {
    const { profiles, pieces } = window.__game.registry.get('context');
    const count = pieces.find('little-steps').chart.bars.length as number;
    const bars = ['1998-11-14', '1998-11-15', '1998-11-16', '1998-11-17'].flatMap((day) => Array.from({ length: count }, (_, bar) => ({
      at: `${day}T12:00:${String(bar).padStart(2, '0')}`, pieceId: 'little-steps', bar, mode: 'wait', tempoPercent: 100, timing: null, notes: 4, firstTry: 1, section: null, misses: [],
    })));
    profiles.practiceLogOf = () => Promise.resolve({ bars });
  });
}

const leaveRoomFor = (page: Page, scene: string) => page.evaluate((key) => { window.__game.scene.stop('profile'); window.__game.scene.start(key); }, scene);

type Boat = { progress: number; days: number; landing: boolean } | null;
const boat = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('keriMap') as unknown as { boatState: Boat }).boatState);
const offered = (page: Page, scene: string) => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { offered: { piece: string; landed: boolean } | null }).offered, scene);
const speaker = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { talkState: { who: string } | null }).talkState?.who ?? null);

test.describe('the teacher comes to Keri (ft_1_27)', () => {
  test("ft_1_25.AC4 the teacher's boat is on the map days before the deadline and says how many are left", async ({ page }) => {
    const errors = await open(page, '1998-11-23');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await leaveRoomFor(page, 'keriMap');
    await waitForScene(page, 'keriMap');
    await expect.poll(() => boat(page)).toMatchObject({ days: 3, landing: false });
    const button = await sceneButton(page, 'keriMap', "The teacher's boat: 3 days");
    expect(button).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'keriMap', button);
    await letGameRun(page, 5, 300);
    await shot(page, 'boat-3-days');
    expectNoErrors(errors);
  });

  test('ft_1_27.AC2 on her day the boat lands on the map and she walks to the house, once; then she stands in the doorway', async ({ page }) => {
    test.slow(); // the boat sails and she walks for some seconds
    const errors = await open(page, '1998-11-20', '&landing=1');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'keriMap');
    expect(await boat(page)).toMatchObject({ landing: true });
    await letGameRun(page, 5, 1500);
    await shot(page, 'landing-1-sails');
    await letGameRun(page, 5, 4500);
    await shot(page, 'landing-2-walks');
    // it ends by itself in the room
    await waitForScene(page, 'profile');
    await expect.poll(() => speaker(page)).toBe('kiur');
    for (let i = 0; i < 6 && (await speaker(page)) !== 'teacher'; i++) await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { pressTalk(): void }).pressTalk());
    expect(await speaker(page)).toBe('teacher');
    await letGameRun(page, 5, 400);
    await shot(page, 'landing-3-room');
    // the room again the same day: she is there at once
    await leaveRoomFor(page, 'profile');
    await expect.poll(() => speaker(page)).not.toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_27.AC2 she comes while the student is in the room: her boat does not sail in after that', async ({ page }) => {
    const errors = await open(page, '1998-11-20', '&landing=1', { now: '1998-11-20T11:59:50', testTime: '12:00' });
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    const here = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { teacherHere: boolean }).teacherHere);
    // Kiur's line on opening is left: she comes in when nobody speaks
    await expect.poll(() => speaker(page)).toBe('kiur');
    await page.keyboard.press('Escape');
    await expect.poll(here, { timeout: 30_000 }).toBe(true);
    // the room again some minutes later (the set clock starts over with each visit)
    await page.evaluate((now) => {
      (window.__game.registry.get('context') as unknown as { flags: { sky: { now: number } } }).flags.sky.now = now;
      window.__game.scene.stop('profile');
      window.__game.scene.start('profile');
    }, new Date('1998-11-20T12:05:00').getTime());
    await letGameRun(page, 5, 1500);
    expect(await activeScenes(page)).toEqual(['profile']);
    expect(await here()).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_27.AC2 a key on the piano ends the landing at once', async ({ page }) => {
    const errors = await open(page, '1998-11-20', '&landing=1');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'keriMap');
    // past the moment in which a press is still the double tap that opened the room
    await letGameRun(page, 5, 700);
    await page.evaluate(() => { window.__virtualDevice!.press(60, 80); window.__virtualDevice!.release(60); });
    await waitForScene(page, 'profile');
    await expect.poll(() => speaker(page)).not.toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_27.AC4 with a piece out of reach Kiur flies to the shoulder in a scene and one press opens the piano with it; Back returns, and he offers once a day', async ({ page }) => {
    const errors = await open(page, '1998-11-26');
    await playedBadly(page);
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await leaveRoomFor(page, 'crossroads');
    await waitForScene(page, 'crossroads');
    await expect.poll(() => offered(page, 'crossroads')).toMatchObject({ piece: 'little-steps' });
    await shot(page, 'offer-1-flies');
    await expect.poll(() => offered(page, 'crossroads')).toEqual({ piece: 'little-steps', landed: true });
    // past the moment in which a press is still the double tap of another
    await letGameRun(page, 5, 700);
    await shot(page, 'offer-2-asks');
    await clickButton(page, 'crossroads', await sceneButton(page, 'crossroads', 'Play it'));
    await waitForScene(page, 'practice');
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { fullChart: { id: string } }).fullChart.id)).toBe('little-steps');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'crossroads');
    await letGameRun(page, 5, 1500);
    expect(await offered(page, 'crossroads')).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_27.AC4 Esc is Not now: Kiur is off and the scene stays', async ({ page }) => {
    const errors = await open(page, '1998-11-26');
    await playedBadly(page);
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await leaveRoomFor(page, 'knoll');
    await waitForScene(page, 'knoll');
    await expect.poll(() => offered(page, 'knoll')).toEqual({ piece: 'little-steps', landed: true });
    // the arrow keys and Enter reach the board's own choices alone, never somebody behind it
    expect(await page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { focusables(): { labelText: string }[] }).focusables().map((b) => b.labelText))).toEqual(['Play it', 'Not now']);
    await page.keyboard.press('Escape');
    await expect.poll(() => offered(page, 'knoll')).toBeNull();
    expect(await activeScenes(page)).toContain('knoll');
    expectNoErrors(errors);
  });
});
