import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { buttonPoint, clickButton, expectNoErrors, openGame, sceneButton, waitForScene } from './helpers';

/** Where Kiur is drawn awake in scene `key`: his picture's corner in layout cells, null while he sleeps. */
const kiur = (page: Page, key = 'profile') => page.evaluate((scene) => {
  const { root } = window.__game.scene.getScene(scene) as unknown as { root: { getByName(name: string): { visible: boolean; x: number; y: number } | null } };
  const bird = root.getByName('kiur');
  return bird?.visible ? { x: bird.x, y: bird.y } : null;
}, key);

async function toRoom(page: Page, query: string) {
  const errors = await openGame(page, query, 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  return errors;
}

test('ft_1_66.AC10 ft_1_66.AC8 by day Kiur is awake about the room, and pressed where he is he asks what to do', async ({ page }) => {
  const errors = await toRoom(page, '?device=virtual&kiur=free&sky=day');
  await expect.poll(() => kiur(page)).not.toBeNull();
  // a press on the bird himself: his button lies over him, wherever he is
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Kiur'));
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { kiurOpen: boolean }).kiurOpen)).toBe(true);
  // he stays while he is asked, and is still drawn
  const asked = await kiur(page);
  expect(asked).not.toBeNull();
  await page.screenshot({ path: 'test-results/kiur-alive.png' });
  expectNoErrors(errors);
});

test('ft_1_66.AC11 Kiur goes on where he is as the piece\'s map opens over the room, with no jump', async ({ page }) => {
  const errors = await toRoom(page, '?device=virtual&kiur=free&sky=day');
  await page.evaluate(() => window.__game.registry.get('context').profiles.holdPiece('little-steps'));
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('profile');
  });
  await waitForScene(page, 'profile');
  await expect.poll(() => kiur(page)).not.toBeNull();
  // his place at every frame drawn, whichever of the two screens draws him
  await page.evaluate(() => {
    const seen: { time: number; x: number; y: number; scene: string }[] = [];
    (window as unknown as { __seen: typeof seen }).__seen = seen;
    window.__game.events.on('postrender', () => {
      for (const key of ['pieceMap', 'profile']) {
        const scene = window.__game.scene.getScene(key) as unknown as { sys: { isActive(): boolean }; root?: { getByName(name: string): { visible: boolean; x: number; y: number } | null } };
        const bird = scene.sys.isActive() ? scene.root?.getByName('kiur') : null;
        if (bird?.visible) { seen.push({ time: performance.now(), x: bird.x, y: bird.y, scene: key }); return; }
      }
    });
  });
  await expect.poll(() => sceneButton(page, 'profile', 'The piece\'s map')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'The piece\'s map'));
  await waitForScene(page, 'pieceMap');
  await expect.poll(() => kiur(page, 'pieceMap')).not.toBeNull();
  await page.waitForTimeout(1500);
  const seen = await page.evaluate(() => (window as unknown as { __seen: { time: number; x: number; y: number; scene: string }[] }).__seen);
  expect(new Set(seen.map((s) => s.scene))).toEqual(new Set(['profile', 'pieceMap']));
  for (let i = 1; i < seen.length; i++) {
    const a = seen[i - 1]!, b = seen[i]!;
    // the fastest he flies, in cells a second, and a little for the pixel grid
    expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.scene} to ${b.scene}`).toBeLessThan(4 + 0.33 * (b.time - a.time + 40));
  }
  expectNoErrors(errors);
});

test('ft_1_66.AC8 a press begun on Kiur counts though he moves on before its release, and gone from under a resting pointer he is let go', async ({ page }) => {
  const errors = await toRoom(page, '?device=virtual&sky=day');
  const index = await sceneButton(page, 'profile', 'Kiur');
  /** Lays his button `by` cells further right, as his flight does, and tells where it is then and whether it thinks the pointer is on it. */
  const flyOn = (by: number) => page.evaluate(({ index: i, by: dx }) => {
    type Moving = { box: { x: number; y: number; width: number; height: number }; pointerIn: boolean; setArea(r: { x: number; y: number; w: number; h: number }): void };
    const button = (window.__game.scene.getScene('profile').buttons as unknown as Moving[])[i]!;
    const { x, y, width: w, height: h } = button.box;
    button.setArea({ x: x + dx, y, w, h });
    return { moved: button.box.x - x, pointerIn: button.pointerIn };
  }, { index, by });
  const point = await buttonPoint(page, 'profile', index);
  await page.mouse.move(point.x, point.y);
  await expect.poll(() => flyOn(0)).toEqual({ moved: 0, pointerIn: true });
  expect(await flyOn(60)).toEqual({ moved: 60, pointerIn: false });
  await page.waitForTimeout(300);
  await page.mouse.move(point.x + 2, point.y);
  await page.mouse.down();
  expect((await flyOn(60)).moved).toBe(0);
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { kiurOpen: boolean }).kiurOpen)).toBe(true);
  expectNoErrors(errors);
});
