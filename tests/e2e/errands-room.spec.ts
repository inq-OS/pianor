import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, clickButton, expectNoErrors, letGameRun, openGame, playWithVirtualPiano, sceneButton, waitForScene } from './helpers';

type Shown = { call: string | null; saying: string | null; asking: boolean; sheet: boolean };
type Errand = { id: string; picture: string; words: string; line?: string; state: string; lineOwed: boolean };
type List = { id: string; player: string; state: string; errands: Errand[] };
type Book = { players: { id: string; name: string }[]; lists: List[] };
type Room = { errandsShown: Shown; pressCarrierNow(): Promise<void>; openErrandSheet(): void };

const room = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as Room).errandsShown);
const press = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as Room).pressCarrierNow());

/** What the parent's page does, written straight into the book through the game's own calls. */
async function parent(page: Page, change: string, list: string): Promise<void> {
  await page.evaluate(async ({ change, list }) => {
    const { teacher, profiles } = window.__game.registry.get('context');
    const player = profiles.profile.id as string;
    const done = await teacher.home.change((book: Book) => {
      const lists = book.lists.map((l) => {
        if (l.id !== list) return l;
        if (change === 'send-back-e1') return { ...l, errands: l.errands.map((e) => (e.id === 'e1' ? { ...e, state: 'sent-back', lineOwed: true } : e)) };
        // every errand confirmed: the list is complete
        return { ...l, state: 'complete', errands: l.errands.map((e) => ({ ...e, state: 'confirmed' })) };
      });
      if (change !== 'send') return { ok: true, book: { ...book, lists } };
      const players = [...book.players.filter((p) => p.id !== player), { id: player, name: 'A' }];
      const sent = {
        id: list, player, carrier: { kind: 'visitor', id: 'ice-cream-seller' }, prize: { kind: 'game-coins', count: 3 }, state: 'sent',
        errands: [
          { id: 'e1', picture: 'bed', words: 'Make the bed', line: 'The pillow too, please.', state: 'open', lineOwed: false },
          { id: 'e2', picture: 'dishes', words: 'Dishes', state: 'open', lineOwed: false },
        ],
      };
      return { ok: true, book: { ...book, players, lists: [...book.lists, sent] } };
    });
    if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
  }, { change, list });
}

const errandState = (page: Page, list: string) => page.evaluate(async (list) => {
  const read = await window.__game.registry.get('context').teacher.home.readBook();
  return read.ok ? (read.book as Book).lists.find((l) => l.id === list)?.errands.map((e) => e.state) : null;
}, list);

test.describe('errands from home in the room (ft_Y_17)', () => {
  test('ft_Y_17.AC3 ft_Y_17.AC4 ft_Y_17.AC5 a list brings its carrier to the doorway; a play hands it over; ticks, a send-back\'s line and the prize', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    // ft_Y_17.AC7: no list yet, nothing in the doorway
    await letGameRun(page, 5, 200);
    expect((await room(page)).call).toBeNull();
    await page.evaluate(() => window.__game.registry.get('context').profiles.saveLearnProgress('little-steps', {
      step: 999, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-21', stepBars: 1, handsApart: true,
    }));
    const list = `l-${Date.now().toString(16)}`;
    await parent(page, 'send', list);
    // the room reads the book every few seconds
    await expect.poll(async () => (await room(page)).call, { timeout: 15_000 }).toBe('deliver');
    await press(page);
    expect(await room(page)).toMatchObject({ asking: true, saying: 'A list from home for you! Would you play me Little Steps first?' });
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-carrier-asks.png' });
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Play it'));
    await waitForScene(page, 'practice');
    await letGameRun(page, 5, 200);
    await playWithVirtualPiano(page, LITTLE_STEPS);
    await waitForScene(page, 'profile');
    await expect.poll(async () => (await room(page)).saying ?? '', { timeout: 15_000 }).toMatch(/^\d+ of \d+ notes right the first time\. Here is your list: it is in your backpack\.$/);
    expect((await room(page)).call).toBeNull();
    // the list sheet, opened from the backpack: a press on a tick box ticks it, and the page sees it
    await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as Room).openErrandSheet());
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-sheet.png' });
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Make the bed'));
    await expect.poll(() => errandState(page, list)).toEqual(['ticked', 'open']);
    // sent back on the page: the carrier comes once with the parent's line
    await parent(page, 'send-back-e1', list);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await room(page)).call, { timeout: 15_000 }).toBe('line');
    await press(page);
    expect((await room(page)).saying).toBe('The pillow too, please.');
    await expect.poll(async () => (await room(page)).call).toBeNull();
    // every errand confirmed: the carrier brings the prize, three game coins into the backpack
    await parent(page, 'confirm-all', list);
    await expect.poll(async () => (await room(page)).call, { timeout: 15_000 }).toBe('prize');
    await press(page);
    expect((await room(page)).saying).toBe('Every errand is done. Here is your prize: 3 game coins.');
    const items = await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      return ((await profiles.worldOf(profiles.profile.id)) as { items: string[] }).items;
    });
    expect(items.filter((i) => i === 'copper-coin')).toHaveLength(3);
    expectNoErrors(errors);
  });
});
