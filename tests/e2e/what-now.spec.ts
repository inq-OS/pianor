// Covers ft_1_22.AC24: a character's game played to its end is followed by a board that says how it went and what it gave,
// and asks what comes now; from the laptop's keys, the mouse and the piano, and never after a game that was left.
import { type Page } from '@playwright/test';
import { answerKeys, askForExchange, endPhrase, exchange, knoll, LEARNED, openExchange, pickNext, seedStudent, talk, whatNow } from './exchanges';
import { expect, test } from './fixtures';
import { expectNoErrors, openGame, playWithVirtualPiano, waitForScene } from './helpers';
import { choose, nav } from './pianoKeys';

if (process.env.SHOT_DIR) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => { if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` }); };

/** Whether a picture of this name is on the screen. */
const drawn = (page: Page, name: string) => page.evaluate(([k, n]) => {
  type Drawn = { name?: string; list?: Drawn[] };
  const has = (o: Drawn): boolean => o.name === n || (o.list ?? []).some(has);
  return (window.__game.scene.getScene(k!).children.list as Drawn[]).some(has);
}, [knoll, name]);

/** The warm-up, when there is one, and every question answered with no wrong key, until the exchange is won and gone. */
async function win(page: Page): Promise<void> {
  const answered = new Set<string>();
  await expect.poll(async () => {
    const now = await exchange(page);
    if (now === null || now.done) return true;
    const id = `${now.turn}:${now.warmUp}`;
    if (now.who === 'visitor') await endPhrase(page);
    else if (now.who === 'student' && !answered.has(id)) {
      answered.add(id);
      await playWithVirtualPiano(page, await answerKeys(page));
    }
    return false;
  }, { timeout: 60_000, intervals: [150] }).toBe(true);
  await expect.poll(() => exchange(page), { timeout: 15_000 }).toBeNull();
}

test.describe('what comes after a character\'s game (ft_1_22)', () => {
  test('ft_1_22.AC24 a won exchange is followed by its result, what it gave and what can be done now; Enter plays again with no talk, and one left by Esc asks nothing', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openExchange(page);
    await win(page);
    await expect.poll(() => whatNow(page)).toMatchObject({ who: 'puuvaim', result: { right: 3, of: 3 }, gave: { item: 'oak-leaf' }, again: true });
    expect((await whatNow(page))!.gave.xp).toBeGreaterThan(0);
    await page.waitForTimeout(1300);
    await shot(page, 'after-won');
    await page.keyboard.press('Enter');
    await expect.poll(async () => { const now = await exchange(page); return [now?.turn, now?.who]; }).toEqual([0, 'visitor']);
    expect(await talk(page)).toBeNull();
    expect(await whatNow(page)).toBeNull();
    await page.keyboard.press('Escape');
    await expect.poll(() => exchange(page)).toBeNull();
    await page.waitForTimeout(500);
    expect(await whatNow(page)).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_22.AC24 something else opens the same character\'s talk, and leave gives the place back', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openExchange(page);
    await win(page);
    await pickNext(page, 'Something else');
    await expect.poll(() => talk(page)).not.toBeNull();
    expect(await whatNow(page)).toBeNull();
    await page.keyboard.press('Escape');
    await expect.poll(() => talk(page)).toBeNull();
    // the talk was left with nothing played: no board
    expect(await whatNow(page)).toBeNull();
    await askForExchange(page);
    await win(page);
    await pickNext(page, 'Leave');
    expect([await whatNow(page), await exchange(page), await talk(page)]).toEqual([null, null, null]);
    expectNoErrors(errors);
  });

  test('ft_1_22.AC24 ft_1_90.AC1 on the piano the notes stand on the board by themselves: one plays again, and they are gone while the game runs', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openExchange(page);
    // a student who plays on, or taps a key once more, chooses nothing: the notes wait until the piano is quiet
    await page.evaluate((k) => {
      const scene = window.__game.scene.getScene(k) as unknown as { whatNowState: unknown };
      const look = () => {
        if (!scene.whatNowState) return void setTimeout(look, 20);
        for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', code: 'Enter', bubbles: true }));
        for (let i = 0; i < 8; i++) setTimeout(() => { window.__virtualDevice!.press(60 + 2 * (i % 2), 70); window.__virtualDevice!.release(60 + 2 * (i % 2)); }, 250 * i);
        setTimeout(() => { (window as unknown as { played: boolean }).played = true; }, 1800);
      };
      look();
    }, knoll);
    await win(page);
    await page.waitForFunction(() => (window as unknown as { played?: boolean }).played);
    expect([await whatNow(page) === null, await exchange(page), await talk(page)]).toEqual([false, null, null]);
    await expect.poll(async () => { const now = await nav(page, knoll); return now.open ? Object.values(now.on).join() : ''; }).toBe('Play again,Something else,Leave');
    await page.waitForTimeout(1300);
    await shot(page, 'after-won-piano');
    await choose(page, knoll, /Play again/);
    await expect.poll(async () => (await exchange(page))?.turn).toBe(0);
    expect((await nav(page, knoll)).open).toBe(false);
    expectNoErrors(errors);
  });

  for (const first of [true, false]) {
    test(`ft_1_22.AC24 back from ${first ? 'the first tune learned the character speaks of it, and then it' : 'a later tune learned, with no line left to say, it'} is asked what comes now`, async ({ page }) => {
      const errors = await openGame(page, '?device=virtual&actors=1');
      await seedStudent(page, true, LEARNED, null);
      if (first) await page.evaluate(async () => {
        const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile, world = (await profiles.worldOf(id))!;
        await profiles.saveWorld(id, { ...world, flags: world.flags.filter((flag: string) => flag !== 'puuvaim-taught-said'), met: { puuvaim: { ...world.met['puuvaim']!, taught: ['both-hands'] } } });
      });
      await page.evaluate((k) => { window.__game.scene.stop('menu'); window.__game.scene.start(k, { taught: 'puuvaim' }); }, knoll);
      await waitForScene(page, knoll);
      if (first) {
        await expect.poll(async () => (await talk(page))?.showing).toBe('line');
        await page.waitForTimeout(500);
        await shot(page, 'after-learned-line');
        for (let i = 0; i < 12 && (await talk(page))?.showing === 'line'; i++) await page.keyboard.press('Space');
      }
      await expect.poll(() => whatNow(page)).toMatchObject({ who: 'puuvaim', result: null, again: false });
      expect(await talk(page)).toBeNull();
      await shot(page, 'after-learned-heard');
      expectNoErrors(errors);
    });
  }

  test('ft_1_22.AC25 a character that teaches a concept shows it with the student\'s level at hello, and at the end how far they have come', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openExchange(page, true, LEARNED, { intervals: 4, 'reading-c4': 4, 'reading-g4': 2, values: 3 });
    await page.keyboard.press('Escape');
    await expect.poll(() => exchange(page)).toBeNull();
    expect(await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkTo(id: string): Promise<boolean> }).talkTo('puuvaim'), knoll)).toBe(true);
    expect(await drawn(page, 'talkPlate')).toBe(true);
    await shot(page, 'hello');
    for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
    await shot(page, 'hello-choices');
    await page.keyboard.press('Escape');
    await askForExchange(page);
    await shot(page, 'playing');
    await win(page);
    await expect.poll(() => whatNow(page)).toMatchObject({ learned: { sign: 'intervals', level: expect.any(Number) } });
    expect((await whatNow(page))!.learned!.level).toBeGreaterThanOrEqual(4);
    expect(await drawn(page, 'whatNowLearned')).toBe(true);
    await page.waitForTimeout(1300);
    await shot(page, 'after-concept');
    expectNoErrors(errors);
  });
});
