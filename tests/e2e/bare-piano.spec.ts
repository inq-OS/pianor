// Covers ft_1_07.AC11.
// The keyboard on the main menu opens a piano with nobody playing: every key is written on the grand staff, nothing is saved.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { call, choose, nav, shot } from './pianoKeys';
import { activeScenes, clickButton, clickToolbar, expectNoErrors, openGame, playWithVirtualPiano, profileButton, totalXp, waitForScene } from './helpers';

const SCENE = 'barePiano';
/** The names on the staff as drawn, a column a string, from the left. */
const written = (page: Page) => page.evaluate((key) => {
  const { staff } = window.__game.scene.getScene(key) as unknown as { staff: { layout: { notes: { column: number; label: string; staff: number }[] } } };
  const columns = new Map<number, string[]>();
  for (const n of [...staff.layout.notes].sort((a, b) => b.staff - a.staff)) if (n.label !== '') columns.set(Math.round(n.column), [...(columns.get(Math.round(n.column)) ?? []), n.label]);
  return [...columns].sort(([a], [b]) => a - b).map(([, names]) => names.join('|'));
}, SCENE);
/** Each step's keys together, the steps far enough apart to stand in columns of their own. */
const playSteps = async (page: Page, steps: number[][]) => {
  for (const step of steps) {
    await page.waitForTimeout(150);
    await playWithVirtualPiano(page, step);
  }
};
const saved = (page: Page) => page.evaluate(() => JSON.stringify(window.__game.registry.get('context').profiles.profile));

const openPiano = async (page: Page, query = '?device=virtual', lang: 'en' | 'et' = 'en') => {
  const errors = await openGame(page, query, lang, 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, lang === 'en' ? 'Piano' : 'Klaver'));
  await waitForScene(page, SCENE);
  return errors;
};

test.describe('the bare piano (ft_1_07.AC11)', () => {
  test('ft_1_07.AC11 each key played is written on the grand staff, a chord in one column, and nothing is saved', async ({ page }) => {
    const errors = await openPiano(page);
    const [xp, player] = [await totalXp(page), await saved(page)];
    expect(await written(page)).toEqual([]);
    await shot(page, 'bare-piano-empty');
    await playSteps(page, [[60], [62], [66], [65], [43], [48, 64, 67]]);
    await expect.poll(() => written(page)).toHaveLength(6);
    expect((await written(page)).slice(0, 5)).toEqual(['C', 'D', 'F#', 'F', 'G']);
    await shot(page, 'bare-piano-played');
    // a full staff is cleared by the next key
    await playSteps(page, [[96], [36], [69]]);
    await expect.poll(() => written(page)).toEqual(['A']);
    // chords of both hands, each name in its own column's room
    await playSteps(page, [[48, 52, 55, 58, 60, 64, 67, 70], [50, 54, 57, 60], [61, 65, 68, 72], [43, 47, 50, 53, 62, 65, 67, 71]]);
    await expect.poll(() => written(page)).toHaveLength(5);
    await shot(page, 'bare-piano-chords');
    expect(await totalXp(page)).toBe(xp);
    expect(await saved(page)).toBe(player);
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profiles');
    // opened again it is empty
    await clickButton(page, 'profiles', await profileButton(page, 'Piano'));
    await waitForScene(page, SCENE);
    expect(await written(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'profiles');
    expectNoErrors(errors);
  });

  test('ft_1_07.AC11 the main menu offers it with the piece editor off, and it is left by the piano\'s own keys', async ({ page }) => {
    const errors = await openPiano(page, '?device=virtual&editor=0');
    await call(page, SCENE);
    await shot(page, 'bare-piano-notes-up');
    expect(await written(page)).toEqual([]);
    // the way out takes its note twice, as on every screen that plays (ft_1_90 rule 11)
    await choose(page, SCENE, /^back/i);
    expect((await nav(page, SCENE)).open).toBe(true);
    await choose(page, SCENE, /^back/i);
    await expect.poll(async () => (await activeScenes(page)).includes(SCENE)).toBe(false);
    await waitForScene(page, 'profiles');
    expectNoErrors(errors);
  });
});
