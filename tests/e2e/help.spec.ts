// Covers ft_1_97.AC1, AC3 to AC8: the help of a screen by F1, the "?" and the piano, its tour, and the intro again from the room.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { knoll, openExchange } from './exchanges';
import { activeScenes, clickButton, expectNoErrors, letGameRun, openGame, openPiece, playWithVirtualPiano, sceneButton, sceneTexts, waitForScene } from './helpers';
import { call, choose, shot } from './pianoKeys';

interface Showing { topic: string; part: string | null; parts: string[] }
const showing = (page: Page) => page.evaluate(() => (window.__game.scene.getScenes(true).find((s) => s.scene.key === 'help') as unknown as { showing: Showing | null } | undefined)?.showing ?? null);
const topic = async (page: Page) => (await showing(page))?.topic ?? null;
const part = async (page: Page) => (await showing(page))?.part ?? null;

/** Opens the help by F1 and leaves it by Esc; what it was about. */
async function helpOf(page: Page): Promise<Showing> {
  await page.keyboard.press('F1');
  await expect.poll(() => showing(page)).not.toBeNull();
  const now = (await showing(page))!;
  await page.keyboard.press('Escape');
  await expect.poll(() => activeScenes(page)).not.toContain('help');
  return now;
}

/** Where the "?" of a screen is on the page; null while it has none. */
const sign = (page: Page, scene: string) => page.evaluate((key) => {
  const { helpButton } = window.__game.scene.getScene(key) as unknown as { helpButton: { screenCenter(): { x: number; y: number } } | null };
  if (!helpButton) return null;
  const at = helpButton.screenCenter(), canvas = document.querySelector('canvas')!, r = canvas.getBoundingClientRect();
  return { x: r.left + (at.x / canvas.width) * r.width, y: r.top + (at.y / canvas.height) * r.height };
}, scene);

const played = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playSession: { judge: { currentGroup: number } } }).playSession.judge.currentGroup);

async function toRoom(page: Page, query = '?device=virtual', lang: 'en' | 'et' = 'en') {
  const errors = await openGame(page, query, lang, 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  return errors;
}

test.describe('the help on every screen (ft_1_97)', () => {
  test('ft_1_97.AC1 AC3 AC5 F1 in the room: the card, the things in the room one after another, and the intro from its start', async ({ page }) => {
    const errors = await toRoom(page);
    await page.keyboard.press('F1');
    await expect.poll(() => topic(page)).toBe('room');
    expect(await sceneTexts(page, 'help')).toEqual(expect.arrayContaining(['Your room', 'What it is', 'What to do', 'How it ends']));
    const { parts } = (await showing(page))!;
    expect(parts.length).toBeGreaterThan(3);
    for (const thing of parts) {
      await page.keyboard.press('Enter');
      expect(await part(page)).toBe(thing);
    }
    await page.keyboard.press('ArrowLeft');
    expect(await part(page)).toBe(parts.at(-2));
    // after the last thing the room is the player's again
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect.poll(() => activeScenes(page)).toEqual(['profile']);

    await page.keyboard.press('F1');
    await expect.poll(() => topic(page)).toBe('room');
    await clickButton(page, 'help', await sceneButton(page, 'help', 'Intro again'));
    await waitForScene(page, 'intro');
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { introStage: string | null }).introStage)).toBe('tour');
    expectNoErrors(errors);
  });

  test('ft_1_97.AC1 the "?" beside the gear opens it, in Estonian too, and it closes by a second F1', async ({ page }) => {
    const errors = await toRoom(page, '?device=virtual', 'et');
    const at = (await sign(page, 'profile'))!;
    await page.mouse.click(at.x, at.y);
    await expect.poll(() => topic(page)).toBe('room');
    expect(await sceneTexts(page, 'help')).toEqual(expect.arrayContaining(['Mis see on', 'Mida teha', 'Kuidas see lõpeb']));
    await page.keyboard.press('F1');
    await expect.poll(() => activeScenes(page)).toEqual(['profile']);
    expectNoErrors(errors);
  });

  test('ft_1_97.AC4 AC7 a piece stands still under the help and goes on where it was', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await playWithVirtualPiano(page, [60, 62]);
    await expect.poll(() => played(page)).toBe(2);
    await page.keyboard.press('F1');
    await expect.poll(() => topic(page)).toBe('practiceWait');
    await playWithVirtualPiano(page, [64, 65]);
    await letGameRun(page, 3);
    expect(await played(page)).toBe(2);
    await page.keyboard.press('Escape');
    await expect.poll(() => activeScenes(page)).toEqual(['practice']);
    await playWithVirtualPiano(page, [64]);
    await expect.poll(() => played(page)).toBe(3);
    expectNoErrors(errors);
  });

  test('ft_1_97.AC6 from the piano: the "?" has a note, and so have the buttons of the help', async ({ page }) => {
    const errors = await toRoom(page);
    await call(page, 'profile');
    await choose(page, 'profile', /Help/);
    await expect.poll(() => topic(page)).toBe('room');
    await choose(page, 'help', /Show me/);
    await expect.poll(() => part(page)).not.toBeNull();
    await shot(page, 'help-by-piano');
    await choose(page, 'help', /Close/);
    await expect.poll(() => activeScenes(page)).toEqual(['profile']);
    expectNoErrors(errors);
  });

  test('ft_1_97.AC7 an exchange over a place has its own help, and the place shows who is there', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openExchange(page);
    expect((await helpOf(page)).topic).toBe('exchange');
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { exchangeState: unknown }).exchangeState, knoll)).toBeNull();
    const place = await helpOf(page);
    expect(place.topic).toBe('place');
    expect(place.parts).toContain('who');
    expectNoErrors(errors);
  });

  test('ft_1_97.AC8 switched off in the system config the "?" is gone and F1 still opens the help', async ({ page }) => {
    await page.goto('/system.html?device=virtual');
    await expect(page.locator('.status')).toContainText('changed values saved');
    await page.locator('details[data-group="input"] > summary').click();
    await page.locator('input[data-tunable="input.help.sign"]').fill('0');
    await page.getByRole('button', { name: 'Try', exact: true }).click({ delay: 80 });
    await expect(page.locator('#trial')).toBeVisible();
    const errors = await toRoom(page);
    expect(await sign(page, 'profile')).toBeNull();
    expect((await helpOf(page)).topic).toBe('room');
    expectNoErrors(errors);
  });
});
