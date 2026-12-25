import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';
import { TARGET_VIEW } from './targetView';

// Covers ft_1_64.AC15: where a student is stuck in Learn, on the teacher's list of pieces and on the piece's page.

/** Where the pictures go, when asked for (`STUCK_SHOTS=<folder>`). */
const SHOTS = process.env.STUCK_SHOTS;

/** The tested screen (d105, 320x180 art pixels), too low for these lines under More, and one with room for them (400x225): the room goes by real pixels. */
const SCREENS = { full: TARGET_VIEW, roomy: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.25 } } as const;

/** The player is stuck in the Notes of one piece and in the Pulse of another, and long past a hard step of a third; two of them are set. */
async function stuck(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context');
    const now = Date.now(), day = '2000-01-05';
    const bar = (pieceId: string, n: number) => ({ at: new Date(now - 60_000 + n * 1000).toISOString(), pieceId, bar: n, notes: 4, firstTry: 3, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [] });
    await profiles.recordBarPlays(['little-steps', 'au-clair-de-la-lune', 'czerny-op599-02'].flatMap((id) => [0, 1, 2].map((n) => bar(id, n))));
    const start = { step: 2, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: ['gold', 'gold'], medalDays: [day, day], lastDay: day };
    const row = (first: number, last: number, most: number, open: number) => ({ kind: 'grow', first, last, most, now: open, day });
    const pulse = (runs: number) => ({
      step: 0, streak: 0, streakMedals: [], recall: false, uneven: runs, lastDay: day, units: [], chunks: [],
      tests: Array.from({ length: runs }, () => ({ day, step: 0, kind: 'confirm', firstBar: 0, bpm: 80, spread: 20, drift: 0, stops: 0, counts: false, bars: [30, 30, 0, 0] })),
    });
    await profiles.saveLearnProgress('au-clair-de-la-lune', { ...start, rows: [row(0, 1, 15, 0), row(0, 2, 12, 12)], pulse: pulse(4) });
    await profiles.saveLearnProgress('czerny-op599-02', { ...start, rows: [row(0, 1, 2, 0)], pulse: pulse(11) });
    await profiles.saveLearnProgress('little-steps', { ...start, rows: [row(0, 0, 20, 0)] });
    await profiles.saveCurriculum(profiles.profile.id, { base: 85, calendar: [], pieces: [{ piece: 'little-steps', deadline: '2000-01-06', priority: 5 }, { piece: 'au-clair-de-la-lune', deadline: '2000-01-09', priority: 5 }] });
  });
}

async function toTeacher(page: Page): Promise<void> {
  await clickButton(page, 'profiles', await page.evaluate(() => (window.__game.scene.getScene('profiles').buttons as { options: { label: string } }[]).findIndex((b) => /Teacher|Õpetaja/.test(b.options.label))));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
}

/** How many names of the list stand with the mark (the key's own mark left out). */
const marks = (page: Page) => page.evaluate(() => {
  const list = (window.__game.scene.getScene('teacher') as unknown as { root: { list: { name: string }[] } }).root.list;
  return Math.max(0, list.filter((o) => o.name === 'stuck').length - 1);
});
const shoot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const VIEWS = { en: ['Homework', 'stuck now', 'More', ['Missed in a row', 'now 1-3 ×12, before 1-2 ×15', 'now 1-4 ×4']], et: ['Kodutöö', 'praegu kinni', 'Veel', ['Järjest ebaõnnestunud', 'praegu 1-3 ×12, varem 1-2 ×15', 'praegu 1-4 ×4']] } as const;

for (const screen of ['full', 'roomy'] as const) test.describe(`${screen} screen`, () => {
  test.use(SCREENS[screen]);
  for (const language of ['en', 'et'] as const) {
    test(`ft_1_64.AC15 the teacher finds the pieces a student is stuck in, and on the piece's page the steps, ${language}, ${screen} screen`, async ({ page }) => {
      const [homework, key, more, said] = VIEWS[language];
      const errors = await openGame(page, '?device=virtual', language, 'profiles');
      await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
      await waitForScene(page, 'profile');
      await stuck(page);
      await page.evaluate(() => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string): void } }).scene.start('profiles'); });
      await waitForScene(page, 'profiles');
      await toTeacher(page);
      // this week: Notes in one piece, Pulse in another; a hard step left behind is no mark
      await expect.poll(() => marks(page)).toBe(2);
      expect(await sceneTexts(page, 'teacher')).toContain(key);
      await shoot(page, `week-${language}-${screen}`);
      await clickButton(page, 'teacher', await sceneButton(page, 'teacher', homework));
      await expect.poll(() => marks(page)).toBe(1);
      expect(await sceneTexts(page, 'teacher')).toContain(key);
      await shoot(page, `homework-${language}-${screen}`);
      await clickButton(page, 'teacher', await page.evaluate(() => (window.__game.scene.getScene('teacher').buttons as { options: { label: string } }[]).findIndex((b) => /^(Au Clair|Selge)/.test(b.options.label))));
      await waitForScene(page, 'teacherPiece');
      await expect.poll(() => sceneTexts(page, 'teacherPiece')).toEqual(expect.arrayContaining([...said]));
      await shoot(page, `piece-${language}-${screen}`);
      await clickButton(page, 'teacherPiece', await sceneButton(page, 'teacherPiece', more));
      // under More they give way where the page has no room, so none runs off its foot
      await expect
        .poll(async () => {
          if ((await sceneButton(page, 'teacherPiece', more)) >= 0) return 'still closed';
          const texts = await sceneTexts(page, 'teacherPiece');
          return said.filter((line) => texts.includes(line));
        })
        .toEqual(screen === 'roomy' ? [...said] : []);
      await shoot(page, `piece-more-${language}-${screen}`);
      expectNoErrors(errors);
    });
  }
});
