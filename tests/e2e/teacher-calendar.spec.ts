import { writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, sceneButton, sceneTexts, waitForScene } from './helpers';

/** The teacher's calendar of a player (ft_1_26.AC4): the months, the chosen day, and her lessons and notes. */

type Entry = { day: string; kind: string; text?: string };
type Shown = { shown: { day: string; curriculum: { calendar: Entry[] } | null } };
const shown = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('teacherCalendar') as unknown as Shown).shown);
/** The entries as the player's save holds them. */
const saved = (page: Page): Promise<Entry[]> => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.curriculumOf(profiles.profile.id)).calendar;
});
const starting = (page: Page, key: string, text: string) =>
  page.evaluate(({ k, label }) => (window.__game.scene.getScene(k).buttons as { options: { label: string } }[]).findIndex((b) => b.options.label.startsWith(label)), { k: key, label: text });

const shoot = async (page: Page, name: string) => {
  if (!process.env.PREVIEW_DIR) return;
  // drawn by the game itself: the browser's own picture lags behind under a set clock
  const url = await page.evaluate(() => new Promise<string>((done) => { 
    const { renderer } = window.__game as unknown as { renderer: { snapshot(done: (image: HTMLImageElement) => void): void } };
    renderer.snapshot((image) => done(image.src));
  }));
  writeFileSync(`${process.env.PREVIEW_DIR}/${name}.png`, Buffer.from(url.split(',')[1]!, 'base64'));
};

/** This week of a player who practised yesterday and has a piece due today; the clock starts at noon on a Wednesday. */
async function week(page: Page) {
  await page.evaluate(async () => {
    const { profiles, teacher } = window.__game.registry.get('context');
    const now = Date.now();
    await profiles.recordBarPlays([1, 2, 5].flatMap((ago) => [0, 1, 2, 3].map((bar) => ({
      at: new Date(now - ago * 86_400_000 + bar * 30_000).toISOString(), pieceId: 'little-steps', bar, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [],
    }))));
    await profiles.saveCurriculum(profiles.profile.id, { base: 85, calendar: [], pieces: [{ piece: 'little-steps', deadline: '1999-12-15', priority: 5 }], assignments: [{ plan: 'lesson-book', players: [profiles.profile.id], due: '1999-12-22', priority: 5, grading: 'medal' }] });
    await teacher.lock.check('pianor');
    const scenes = window.__game.scene;
    for (const scene of scenes.getScenes(true)) scenes.stop(scene.scene.key);
    scenes.start('teacher', { player: profiles.profile.id, view: 'week' });
  });
  await waitForScene(page, 'teacher');
  // the lines of the week move the buttons' numbers when they come
  await page.waitForFunction(() => (window.__game.scene.getScene('teacher') as unknown as { curriculum: unknown }).curriculum !== null);
}

test.describe("the teacher's calendar (ft_1_26.AC4)", () => {
  test.beforeEach(async ({ page }) => { await page.clock.install({ time: new Date(1999, 11, 15, 12, 0, 0) }); });

  test('ft_1_26.AC4 she writes, changes and takes off lessons and notes on a day, and the last lesson stands on This week', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await week(page);
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Calendar'));
    await waitForScene(page, 'teacherCalendar');
    await expect.poll(() => sceneTexts(page, 'teacherCalendar')).toEqual(expect.arrayContaining(['Dec 1999', 'We 15 Dec', 'Due: Little Steps', 'Test day']));
    // a lesson on today, in her words
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', '+ Lesson'));
    await page.keyboard.type('Left hand alone, bars 1 to 4; next time both hands slowly');
    await page.keyboard.press('Enter');
    await expect.poll(() => saved(page)).toEqual([{ day: '1999-12-15', kind: 'lesson', text: 'Left hand alone, bars 1 to 4; next time both hands slowly' }]);
    // a note on another day
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', '22 Dec'));
    await expect.poll(() => sceneTexts(page, 'teacherCalendar')).toContain('Due: Theory book');
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', '+ Note'));
    await page.keyboard.type('No lesson');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await saved(page)).length).toBe(2);
    await clickButton(page, 'teacherCalendar', await starting(page, 'teacherCalendar', 'Note: No lesson'));
    await page.locator('#text-field').selectText();
    await page.keyboard.type('Holiday');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await saved(page))[1]).toEqual({ day: '1999-12-22', kind: 'note', text: 'Holiday' });
    // taken off, and brought back
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', '×'));
    await expect.poll(async () => (await saved(page)).length).toBe(1);
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', 'Undo'));
    await expect.poll(async () => (await saved(page)).length).toBe(2);
    // Esc in the field keeps nothing and stays on the page
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', '+ Lesson'));
    await page.keyboard.type('not this');
    await page.keyboard.press('Escape');
    expect(await saved(page)).toHaveLength(2);
    // a press elsewhere keeps the words, and the one pressed is still the one taken off
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', '+ Note'));
    await page.keyboard.type('Bring the book');
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', '+ Note'));
    await page.keyboard.type('Third');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await saved(page)).slice(1).map((e) => e.text)).toEqual(['Holiday', 'Bring the book', 'Third']);
    await clickButton(page, 'teacherCalendar', await starting(page, 'teacherCalendar', 'Note: Bring the book'));
    await page.keyboard.type(' and the pencil');
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', '×'));
    await expect.poll(async () => (await saved(page)).slice(1).map((e) => e.text)).toEqual(['Bring the book and the pencil', 'Third']);
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', 'Today'));
    // leaving the page with the field open keeps them too
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', '+ Note'));
    await page.keyboard.type('Kept on leaving');
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', 'Back'));
    await waitForScene(page, 'teacher');
    expect((await saved(page)).map((e) => e.text)).toContain('Kept on leaving');
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Calendar'));
    await waitForScene(page, 'teacherCalendar');
    await expect.poll(() => starting(page, 'teacherCalendar', 'Note: Kept on leaving')).toBeGreaterThan(-1);
    await shoot(page, 'calendar-1');
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', '>'));
    await expect.poll(async () => (await shown(page)).day).toBe('2000-01-01');
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', '<'));
    await expect.poll(async () => (await shown(page)).day).toBe('1999-12-15');
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', 'Back'));
    await waitForScene(page, 'teacher');
    await expect.poll(() => starting(page, 'teacher', 'Lesson 15 Dec: Left hand alone')).toBeGreaterThan(-1);
    await shoot(page, 'calendar-2-week');
    await clickButton(page, 'teacher', await starting(page, 'teacher', 'Lesson 15 Dec'));
    await waitForScene(page, 'teacherCalendar');
    expect((await shown(page)).day).toBe('1999-12-15');
    expectNoErrors(errors);
  });

  test('ft_1_26.AC4 reads in Estonian', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'et', 'profiles');
    await week(page);
    await expect.poll(() => sceneButton(page, 'teacher', 'Kalender')).toBeGreaterThan(-1);
    await shoot(page, 'calendar-3-week-et');
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Kalender'));
    await waitForScene(page, 'teacherCalendar');
    await expect.poll(() => sceneTexts(page, 'teacherCalendar')).toContain('Kontrollipäev');
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', '+ Tund'));
    await shoot(page, 'calendar-4-et');
    expectNoErrors(errors);
  });

  test('ft_1_26.AC4 when nothing can be saved, a cross and Undo leave the entry standing once, and Back stays once with the message', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await week(page);
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Calendar'));
    await waitForScene(page, 'teacherCalendar');
    await expect.poll(async () => (await shown(page)).curriculum).not.toBeNull();
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', '+ Note'));
    await page.keyboard.type('Only one');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await saved(page)).length).toBe(1);
    await page.evaluate(() => { window.__game.registry.get('context').profiles.saveCurriculum = () => Promise.resolve(false); });
    const texts = async () => (await shown(page)).curriculum!.calendar.map((e) => e.text);
    const undo = () => page.evaluate(() => (window.__game.scene.getScene('teacherCalendar').buttons as { options: { label: string } }[]).some((b) => b.options.label === 'Undo'));
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', '×'));
    await expect.poll(async () => (await sceneTexts(page, 'teacherCalendar')).join(' ')).toContain('Something went wrong');
    expect(await texts()).toEqual(['Only one']);
    expect(await undo()).toBe(false);
    await shoot(page, 'calendar-5-failed');
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', '+ Lesson'));
    await page.keyboard.type('Not kept');
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', 'Back'));
    await expect.poll(texts).toEqual(['Only one']);
    await clickButton(page, 'teacherCalendar', await sceneButton(page, 'teacherCalendar', 'Back'));
    await waitForScene(page, 'teacher');
    expectNoErrors(errors);
  });
});
