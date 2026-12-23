// Covers ft_1_80.AC1, ft_1_80.AC3, ft_1_80.AC4, ft_1_80.AC5, ft_1_80.AC6.
// One song, one card (ft_1_80): three made-up versions of one song are one entry of the book, and the button beside the title
// in practice switches between them.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { E2E_FIXED_TIME, expectNoErrors, openGame, openPiece, openRoomPiano, waitForScene } from './helpers';

type Button = { options: { label: string }; screenCenter(): { x: number; y: number } };
type Files = { meta: { id: string; title: string; status: string }; chart: { id: string; title: string }; difficulty?: number }[];

const VERSIONS = ['river-song-beginner', 'river-song-eighths', 'river-song-full'] as const;

/** Three versions of "River Song", their notes three of the game's own pieces', put into the running game's catalogue: no piece of the repository has versions yet. */
async function addVersions(page: Page): Promise<void> {
  await page.evaluate((ids) => {
    const { pieces } = window.__game.registry.get('context') as { pieces: { sources: { files: Files }; refresh(): void } };
    const files = pieces.sources.files;
    ['mary-had-a-little-lamb', 'au-clair-de-la-lune', 'bach-prelude-in-c-bwv846'].forEach((from, i) => {
      const file = files.find((f) => f.meta.id === from)!;
      const chart = { ...file.chart, id: ids[i]!, title: 'River Song' };
      delete (chart as { titles?: unknown }).titles;
      files.push({ meta: { ...file.meta, id: ids[i]!, title: 'River Song', status: 'approved', composer: 'Test Composer' } as Files[number]['meta'], chart, difficulty: [4, 12, 45][i]! });
    });
    pieces.refresh();
    window.__game.scene.start('menu', {});
  }, VERSIONS);
  await waitForScene(page, 'menu');
}

const cards = (page: Page) => page.evaluate(() => {
  const menu = window.__game.scene.getScene('menu') as unknown as { shown: { chart: { id: string; title: string } }[] };
  return menu.shown.filter((p) => p.chart.title === 'River Song').map((p) => p.chart.id);
});
const playing = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { fullChart: { id: string } }).fullChart.id);

async function press(page: Page, at: { x: number; y: number }): Promise<void> {
  const point = await page.evaluate((c) => {
    const canvas = document.querySelector('canvas')!;
    const r = canvas.getBoundingClientRect();
    return { x: r.left + (c.x / canvas.width) * r.width, y: r.top + (c.y / canvas.height) * r.height };
  }, at);
  await page.mouse.click(point.x, point.y);
}

/** Opens the button beside the title and gives where each choice stands, top to bottom. */
async function openVersions(page: Page): Promise<{ label: string; active: boolean; x: number; y: number }[]> {
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { versionsButton: Button | null }).versionsButton !== null)).toBe(true);
  await press(page, await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { versionsButton: Button }).versionsButton.screenCenter()));
  const read = () => page.evaluate(() => ((window.__game.scene.getScene('practice') as unknown as { menu: { buttons: (Button & { active: boolean })[] } | null }).menu?.buttons ?? []).map((b) => ({ label: b.options.label, active: b.active, ...b.screenCenter() })));
  await expect.poll(async () => (await read()).length).toBe(3);
  return read();
}

async function shot(page: Page, name: string): Promise<void> {
  if (process.env.VERSION_SHOTS) await page.screenshot({ path: `test-logs/versions/${name}.png` });
}

test('ft_1_80.AC1 ft_1_80.AC4 ft_1_80.AC5 three versions are one card, and the button beside the title switches between them', async ({ page }) => {
  await page.clock.setFixedTime(E2E_FIXED_TIME).catch(() => undefined);
  const errors = await openGame(page);
  await addVersions(page);
  expect(await cards(page)).toEqual([VERSIONS[0]]);
  await openPiece(page, 'River Song');
  await waitForScene(page, 'practice');
  expect(await playing(page)).toBe(VERSIONS[0]);
  await shot(page, '2-practice');

  const choices = await openVersions(page);
  expect(choices.map((c) => c.active)).toEqual([true, false, false]);
  expect(choices[2]!.label).toContain('35 bars');
  await shot(page, '3-choice');
  // a piano key closes the choice, so the staff is never covered while notes are judged
  await page.evaluate(() => { window.__virtualDevice!.press(60); window.__virtualDevice!.release(60); });
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { menu: unknown }).menu)).toBeNull();
  await press(page, (await openVersions(page))[2]!);
  await expect.poll(() => playing(page)).toBe(VERSIONS[2]);
  await waitForScene(page, 'practice');
  await shot(page, '4-full-version');

  // back in the book the song is still one card, now at the version picked
  await page.keyboard.press('Escape');
  await waitForScene(page, 'menu');
  expect(await cards(page)).toEqual([VERSIONS[2]]);
  await shot(page, '1-book');
  expectNoErrors(errors);
});

test('ft_1_80.AC6 a workset and a pin hold the song, whichever version was put in', async ({ page }) => {
  const errors = await openGame(page);
  await addVersions(page);
  await page.evaluate(async (ids) => {
    const { profiles } = window.__game.registry.get('context') as { profiles: { setInWorkset(n: number, id: string, inside: boolean): Promise<boolean>; setPiecePinned(id: string, on: boolean): Promise<boolean>; chooseVersion(id: string, versions: readonly string[]): Promise<boolean>; setWorksetOpened(n: number): Promise<boolean> } };
    await profiles.setInWorkset(2, ids[0], true);
    await profiles.setInWorkset(2, ids[1], true);
    await profiles.setPiecePinned(ids[0], true);
    await profiles.setPiecePinned(ids[1], true);
    await profiles.chooseVersion(ids[2], ids);
    await profiles.setWorksetOpened(2);
  }, VERSIONS);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'profile');
  await openRoomPiano(page);
  expect(await cards(page)).toEqual([VERSIONS[2]]);
  // the score screen after another version does not offer to put the song in again
  expect(await page.evaluate((id) => {
    const results = window.__game.scene.getScene('results') as unknown as { chartId: string; heldAsSong(): boolean };
    results.chartId = id;
    return results.heldAsSong();
  }, VERSIONS[2])).toBe(true);
  // one press lets go of both pins
  await press(page, await page.evaluate((id) => (window.__game.scene.getScene('menu') as unknown as { pinButtons: Map<string, Button> }).pinButtons.get(id)!.screenCenter(), VERSIONS[2]));
  await expect.poll(() => page.evaluate(() => (window.__game.registry.get('context') as { profiles: { pinnedPieceIds: string[] } }).profiles.pinnedPieceIds.length)).toBe(0);
  // its button takes the song out of the workset whole
  await press(page, await page.evaluate((id) => (window.__game.scene.getScene('menu') as unknown as { hideButtons: Map<string, Button> }).hideButtons.get(id)!.screenCenter(), VERSIONS[2]));
  await expect.poll(() => page.evaluate(() => (window.__game.registry.get('context') as { profiles: { worksetIds(n: number): string[] } }).profiles.worksetIds(2).length)).toBe(0);
  expectNoErrors(errors);
});
