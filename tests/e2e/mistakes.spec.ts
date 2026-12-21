// Covers ft_1_67.AC6 (the pins with each stage's counted mistakes on the room's strip and the piece's map).
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, sceneButton, sceneTexts, waitForScene } from './helpers';

const PIECE = 'lantern-waltz';
const SHOTS = process.env.SHOT_DIR;
// the maintainer's screenshots are taken at twice the pixels; the run in CI keeps the usual page
if (SHOTS) test.use({ deviceScaleFactor: 2 });

const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

/** From the main menu into the first player's room, the piece in hand with mistakes counted at its spots. */
async function toRoom(page: Page) {
  const errors = await openGame(page, '?device=virtual&learn=1', 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  await page.evaluate((id) => {
    const profiles = window.__game.registry.get('context').profiles;
    profiles.holdPiece(id);
    // Lantern Waltz is in three-four: bar b, beat k (from 0) is tick (3b + k) * 480
    const spot = (bar: number, beat: number, stage: string, count: number) => ({ bar, tick: (3 * bar + beat) * 480, stage, count });
    const spots = [spot(2, 1, 'notes', 3), spot(6, 1, 'notes', 1), spot(4, 0, 'pulse', 2), spot(5, 2, 'tempo', 12)];
    return profiles.saveLearnProgress(id, { ...profiles.learnProgressOf(id), spots });
  }, PIECE);
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('profile');
  });
  await waitForScene(page, 'profile');
  return errors;
}

async function press(page: Page, key: string, label: string): Promise<void> {
  await expect.poll(() => sceneButton(page, key, label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, key, await sceneButton(page, key, label));
}

/** The names of what a scene drew that begin with `prefix`. */
const named = (page: Page, key: string, prefix: string) => page.evaluate(([key, prefix]) => {
  const { root } = window.__game.scene.getScene(key!) as unknown as { root: { list: { name: string }[] } };
  return root.list.map((o) => o.name).filter((name) => name.startsWith(prefix!)).sort();
}, [key, prefix]);

test('ft_1_67.AC6 the strip and the map carry a pin at each stage with counted mistakes, the map with the count beside it', async ({ page }) => {
  const errors = await toRoom(page);
  await expect.poll(() => named(page, 'profile', 'pin:')).toEqual(['pin:notes', 'pin:pulse', 'pin:tempo']);
  await shot(page, 'pins-1-strip');
  await press(page, 'profile', 'The piece\'s map');
  await waitForScene(page, 'pieceMap');
  await expect.poll(() => named(page, 'pieceMap', 'pin:')).toEqual(['pin:notes', 'pin:pulse', 'pin:tempo']);
  expect(await named(page, 'pieceMap', 'pinCount:')).toHaveLength(3);
  await expect.poll(() => sceneTexts(page, 'pieceMap')).toEqual(expect.arrayContaining(['×4', '×2', '×12']));
  // the map has swung open
  await page.waitForTimeout(800);
  await shot(page, 'pins-2-map');
  expectNoErrors(errors);
});
