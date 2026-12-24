import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, sceneButton, sceneTexts, waitForScene } from './helpers';

/** The teacher's requests to the developer (ft_1_26.AC6): an issue filled in on GitHub, or a letter; nothing is opened for real here. */

const press = async (page: Page, label: string) => clickButton(page, 'teacherRequest', await sceneButton(page, 'teacherRequest', label));
const opened = (page: Page) => page.evaluate(() => (window as unknown as { opened: string[] }).opened);

async function requests(page: Page) {
  await page.evaluate(async () => {
    const list: string[] = [];
    Object.assign(window, { opened: list });
    window.open = (url) => { list.push(String(url)); return null; };
    document.addEventListener('click', (e) => {
      if (e.target instanceof HTMLAnchorElement) { e.preventDefault(); list.push(e.target.href); }
    });
    const { profiles, teacher } = window.__game.registry.get('context');
    await teacher.lock.check('pianor');
    const scenes = window.__game.scene;
    for (const scene of scenes.getScenes(true)) scenes.stop(scene.scene.key);
    scenes.start('teacher', { player: profiles.profile.id, view: 'setup' });
  });
  await waitForScene(page, 'teacher');
}

const shoot = async (page: Page, name: string) => { if (process.env.PREVIEW_DIR) await page.screenshot({ path: `${process.env.PREVIEW_DIR}/${name}.png` }); };

test.describe("the teacher's requests (ft_1_26.AC6)", () => {
  test('ft_1_26.AC6 a bug opens the new-issue page filled in, a letter the mail program to the address kept on the device', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await requests(page);
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Requests'));
    await waitForScene(page, 'teacherRequest');
    await shoot(page, 'request-1-empty');
    // nothing written yet: the tool opens the title instead
    await press(page, 'Open on GitHub');
    await page.keyboard.type('The click is too quiet');
    // Enter goes on to the words
    await page.keyboard.press('Enter');
    await page.keyboard.type('At 60 it is hard to hear.');
    await page.keyboard.press('Enter');
    await page.keyboard.type('It should be as loud as the piano.');
    await shoot(page, 'request-2-field');
    await press(page, 'Open on GitHub');
    const issue = new URL((await opened(page))[0]!);
    expect(issue.pathname).toMatch(/\/issues\/new$/);
    expect(issue.searchParams.get('title')).toBe('Bug: The click is too quiet');
    expect(issue.searchParams.get('body')).toContain('At 60 it is hard to hear.\nIt should be as loud as the piano.');
    await shoot(page, 'request-3-bug');
    // a letter asks for the address first, and refuses what is none
    await press(page, 'Letter');
    await press(page, 'Open the letter');
    await page.keyboard.type('nobody');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await sceneTexts(page, 'teacherRequest')).join(' ')).toContain('This is not a mail address.');
    await press(page, 'Open the letter');
    await page.locator('#text-field').fill('dev@example.org');
    await press(page, 'Open the letter');
    expect((await opened(page))[1]).toMatch(/^mailto:dev@example\.org\?subject=The%20click%20is%20too%20quiet&body=At%2060/);
    await shoot(page, 'request-4-letter');
    // back and in again: the words and the address stand
    await press(page, 'Back');
    await waitForScene(page, 'teacher');
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Requests'));
    await waitForScene(page, 'teacherRequest');
    await expect.poll(() => sceneTexts(page, 'teacherRequest')).toEqual(expect.arrayContaining(['dev@example.org', 'The click is too quiet']));
    expect(await page.evaluate(() => window.__game.registry.get('context').teacher.contact())).toBe('dev@example.org');
    await press(page, 'New request');
    await expect.poll(async () => sceneTexts(page, 'teacherRequest')).not.toContain('The click is too quiet');
    expectNoErrors(errors);
  });

  test('ft_1_26.AC6 reads in Estonian', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'et', 'profiles');
    await requests(page);
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Soovid'));
    await waitForScene(page, 'teacherRequest');
    await expect.poll(() => sceneTexts(page, 'teacherRequest')).toEqual(expect.arrayContaining(['Pealkiri']));
    await shoot(page, 'request-5-et');
    expectNoErrors(errors);
  });
});
