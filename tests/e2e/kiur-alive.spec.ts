import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, sceneButton, waitForScene } from './helpers';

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
