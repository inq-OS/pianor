import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, answerInRoom, buttonPoint, clickButton, clickToolbar, expectNoErrors, letGameRun, openGame, playWithVirtualPiano, sceneButton, sceneTexts, trainerState, waitForScene } from './helpers';

type Shown = { call: string | null; saying: string | null; asking: boolean; sheet: boolean };
type Errand = { id: string; picture: string; words: string; line?: string; state: string; lineOwed: boolean };
type List = { id: string; player: string; state: string; errands: Errand[] };
type Book = { players: { id: string; name: string }[]; lists: List[]; schedules?: { player: string }[] };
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
        // a reminder on an errand not ticked, with a ready line the parent picked (ft_Y_17.AC13)
        if (change === 'remind-e2') return { ...l, errands: l.errands.map((e) => (e.id === 'e2' ? { ...e, lineOwed: true, ready: 'today' } : e)) };
        // every errand confirmed: the list is complete
        return { ...l, state: 'complete', errands: l.errands.map((e) => ({ ...e, state: 'confirmed' })) };
      });
      if (change !== 'send') return { ok: true, book: { ...book, lists } };
      // the book is the local server's file, kept between runs and shared by tests running side by side: the last few
      // players stay, so its 16 never fill up
      const players = [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }];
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

/**
 * A press on the desk where the telephone does not stand: the telephone on the round table stands in front of the desk's
 * left part and takes the presses there.
 */
async function clickDesk(page: Page, label = 'Your desk'): Promise<void> {
  const point = await page.evaluate((label) => {
    const scene = window.__game.scene.getScene('profile') as unknown as { buttons: { options: { label: string; width: number }; screenCenter(): { x: number; y: number } }[] };
    const desk = scene.buttons.find((b) => b.options.label === label)!;
    const centre = desk.screenCenter();
    const canvas = document.querySelector('canvas')!;
    const rect = canvas.getBoundingClientRect();
    const cell = canvas.width / 320;
    return { x: rect.left + ((centre.x + (desk.options.width / 2 - 4) * cell) / canvas.width) * rect.width, y: rect.top + (centre.y / canvas.height) * rect.height };
  }, label);
  const frame = await page.evaluate(() => window.__game.loop.frame);
  await page.mouse.click(point.x, point.y);
  await page.waitForFunction((f) => window.__game.loop.frame >= f + 2, frame);
}

const errandState = (page: Page, list: string) => page.evaluate(async (list) => {
  const read = await window.__game.registry.get('context').teacher.home.readBook();
  return read.ok ? (read.book as Book).lists.find((l) => l.id === list)?.errands.map((e) => e.state) : null;
}, list);

const errandListState = (page: Page, list: string) => page.evaluate(async (list) => {
  const read = await window.__game.registry.get('context').teacher.home.readBook();
  return read.ok ? (read.book as Book).lists.find((l) => l.id === list)?.state : null;
}, list);

test.describe('errands from home in the room (ft_Y_17)', () => {
  // both tests write the one book of the local server: one at a time, or a write meets the other's and is answered 409
  test.describe.configure({ mode: 'serial' });
  test('ft_Y_17.AC3 ft_Y_17.AC4 ft_Y_17.AC5 ft_Y_17.AC13 a list brings its carrier to the doorway; a play hands it over; ticks, a send-back\'s line and the prize', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    // this test plays the door's way: the ice cream seller counts as painted for the doorway (none is yet: they call, AC19)
    await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { doorCarriersForTest(door: string[]): void }).doorCarriersForTest(['ice-cream-seller']));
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
    // ft_Y_17.AC13: reminded of an errand not ticked yet, the carrier comes once with the ready line the parent picked
    await parent(page, 'remind-e2', list);
    await expect.poll(async () => (await room(page)).call, { timeout: 15_000 }).toBe('line');
    await press(page);
    expect((await room(page)).saying).toBe('Please do this one today.');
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

  test('ft_Y_17.AC6 errand coins and a token are cashed in from the backpack, wait dim, and leave it when the parent pays', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    // two finished lists, as the parent's page leaves them: four errand coins granted, and an ice cream given; the book is
    // the local server's file, kept between runs, so the ids are new each run
    const stamp = Date.now().toString(16);
    await page.evaluate(async (stamp) => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const done = await teacher.home.change((book: Book & { history: { player: string }[]; cashIns: { player: string }[] }) => {
        const finished = (id: string, prize: unknown) => ({
          id, player, carrier: { kind: 'kiur' }, prize, state: 'prized',
          errands: [{ id: 'e1', picture: 'bed', words: 'Make the bed', state: 'confirmed', lineOwed: false }],
        });
        return { ok: true, book: {
          ...book, players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }],
          // this player's earlier runs are cleared, so the coins and asks are this run's only
          cashIns: book.cashIns.filter((c) => c.player !== player),
          lists: [...book.lists.filter((l) => l.player !== player), finished(`c-${stamp}`, { kind: 'errand-coins', count: 4 }), finished(`t-${stamp}`, { kind: 'token', token: 'ice-cream' })],
          history: [...book.history.filter((h) => h.player !== player), { kind: 'granted', player, ref: `c-${stamp}`, coins: 4, balance: 4 }],
        } };
      });
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, stamp);
    const cashIns = () => page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const read = await teacher.home.readBook();
      const mine = (read.ok ? (read.book as { cashIns: { player: string; item: unknown; state: string }[] }).cashIns : []).filter((c) => c.player === profiles.profile.id);
      return mine.map((c) => ({ item: c.item, state: c.state }));
    });
    const scene = 'profile';
    const openItem = async (name: string) => {
      await clickButton(page, scene, await sceneButton(page, scene, 'Backpack'));
      await expect.poll(() => sceneButton(page, scene, name), { timeout: 15_000 }).toBeGreaterThanOrEqual(0);
      await clickButton(page, scene, await sceneButton(page, scene, name));
    };
    const shown = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { cashInShown: string | null }).cashInShown);
    const kept = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { backpackItems(): { label: string; disabled?: boolean }[] }).backpackItems()
      .filter((i) => /errand coin|Ice cream/.test(i.label)).map((i) => ({ label: i.label, waiting: i.disabled === true })));
    // the room reads the book every few seconds
    await expect.poll(kept, { timeout: 15_000 }).toEqual([{ label: '4 errand coins', waiting: false }, { label: 'Ice cream', waiting: false }]);
    await openItem('4 errand coins');
    expect(await shown()).toBe('Cash in 4 errand coins at home?');
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-cash-in.png' });
    // Not now asks nothing
    await letGameRun(page, 4, 800);
    await clickButton(page, scene, await sceneButton(page, scene, 'Not now'));
    expect(await shown()).toBeNull();
    expect(await cashIns()).toEqual([]);
    await openItem('4 errand coins');
    // a press within a double tap of the opening press is not taken
    await letGameRun(page, 4, 800);
    await clickButton(page, scene, await sceneButton(page, scene, 'Ask at home'));
    await expect.poll(cashIns).toEqual([{ item: { kind: 'errand-coins', count: 4 }, state: 'asked' }]);
    // the room has read the ask back (and drawn itself again) before the next press
    await expect.poll(kept).toEqual([{ label: '4 errand coins: waiting at home', waiting: true }, { label: 'Ice cream', waiting: false }]);
    await openItem('Ice cream');
    expect(await shown()).toBe('Cash in at home: Ice cream?');
    // a press within a double tap of the opening press is not taken
    await letGameRun(page, 4, 800);
    await clickButton(page, scene, await sceneButton(page, scene, 'Ask at home'));
    await expect.poll(async () => (await cashIns())?.length).toBe(2);
    // asked, both stay in the backpack, dim, waiting at home
    await expect.poll(kept).toEqual([{ label: '4 errand coins: waiting at home', waiting: true }, { label: 'Ice cream: waiting at home', waiting: true }]);
    // the parent pays and gives the treat on the page: both leave the backpack
    await page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      await teacher.home.change((book: { cashIns: { id: string; player: string; item: { kind: string; count?: number }; state: string }[]; history: { player: string; balance: number }[] } & Record<string, unknown>) => {
        const coins = book.cashIns.find((c) => c.player === player && c.state === 'asked' && c.item.kind === 'errand-coins')!;
        const balance = book.history.filter((h) => h.player === player).at(-1)!.balance;
        return { ok: true, book: {
          ...book, cashIns: book.cashIns.map((c) => (c.player === player ? { ...c, state: 'paid' } : c)),
          history: [...book.history, { kind: 'paid', player: coins.player, ref: coins.id, coins: coins.item.count, balance: balance - coins.item.count! }],
        } };
      });
    });
    await expect.poll(kept, { timeout: 15_000 }).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_Y_17.AC12 ft_Y_17.AC7 ft_Y_18.AC6 the room writes its week; the desk is the student\'s board from the first list on: at work while a list is open, a close-up in pictures and numbers', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    type Desk = { busy: boolean; board: boolean; closeUp: { open: { state: string }[] | null; marks: unknown[] } | null };
    const desk = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { deskShown: Desk }).deskShown);
    const deskButton = () => page.evaluate(() => (window.__game.scene.getScene('profile').buttons as { options: { label: string } }[]).some((b) => b.options.label === 'Your desk'));
    // the book is the local server's file, kept between runs: this player's lists, asks and coins are cleared first
    const write = (stamp: string | null) => page.evaluate(async (stamp) => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const done = await teacher.home.change((book: Book & { history: { player: string }[]; cashIns: { player: string }[] }) => {
        const list = (id: string, state: string, prize: unknown, errands: unknown[]) => ({ id, player, carrier: { kind: 'kiur' }, prize, state, errands });
        const bed = (state: string) => ({ id: 'e1', picture: 'bed', words: 'Make the bed', state, lineOwed: false });
        const mine = stamp === null ? [] : [
          list(`f-${stamp}`, 'prized', { kind: 'errand-coins', count: 2 }, [bed('confirmed')]),
          list(`o-${stamp}`, 'delivered', { kind: 'none' }, [bed('ticked'), { id: 'e2', picture: 'dishes', words: 'Dishes', state: 'open', lineOwed: false }]),
        ];
        return { ok: true, book: {
          ...book, players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }],
          cashIns: book.cashIns.filter((c) => c.player !== player),
          lists: [...book.lists.filter((l) => l.player !== player), ...mine],
          schedules: (book.schedules ?? []).filter((r) => r.player !== player),
          history: [...book.history.filter((h) => h.player !== player), ...(stamp === null ? [] : [{ kind: 'granted', player, ref: `f-${stamp}`, coins: 2, balance: 2 }])],
        } };
      });
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, stamp);
    // ft_Y_18.AC6: the room writes its player's week into the book once a visit, for the parent's phone page
    const written = () => page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const read = await teacher.home.readBook();
      const weeks = read.ok ? (read.book as { weeks?: { player: string; written: number; minutes: number[] }[] }).weeks : undefined;
      return weeks?.find((w) => w.player === profiles.profile.id)?.written ?? null;
    });
    const opened = await page.evaluate(() => (window.__game.registry.get('context').flags.sky.now as number | null) ?? Date.now());
    // ft_Y_17.AC7: before the first list the desk is only a desk; the book now lists the player, so the room writes its week
    await write(null);
    await expect.poll(desk, { timeout: 15_000 }).toMatchObject({ busy: false, board: false });
    expect(await deskButton()).toBe(false);
    await expect.poll(written, { timeout: 15_000 }).toBeGreaterThanOrEqual(opened - 60_000);
    const first = await written();
    // a finished list and an open one: the desk is at work, and a board to press
    await write(Date.now().toString(16));
    await expect.poll(desk, { timeout: 15_000 }).toMatchObject({ busy: true, board: true, closeUp: null });
    // the book read again on the same visit writes no second week
    expect(await written()).toBe(first);
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-desk-busy.png' });
    await clickDesk(page);
    // the coins are in the backpack, not on the desk; with no list repeating, the clock has no dots
    await expect.poll(async () => (await desk()).closeUp).toMatchObject({ open: [{ state: 'ticked' }, { state: 'open' }], marks: [] });
    expect(await desk()).not.toHaveProperty('closeUp.errandCoins');
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-desk-close-up.png' });
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await desk()).closeUp).toBeNull();
    // the room's corner door closes it too, and asks nothing else
    await clickDesk(page);
    await expect.poll(async () => (await desk()).closeUp).not.toBeNull();
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Change player'));
    await expect.poll(async () => (await desk()).closeUp).toBeNull();
    expect(await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { leaveOpen: boolean }).leaveOpen)).toBe(false);
    await write(null);
    expectNoErrors(errors);
  });

  test("ft_Y_17.AC37 the desk's list of tasks: names, a box ticked by a second press, a task of steps opened with its box grey until its steps are done", async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    // the local server's book outlives a test, and a list is found by its id: a new id each run
    const id = `desk-${Date.now().toString(36)}`;
    await page.evaluate(async (id) => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const done = await teacher.home.change((book: Book) => ({ ok: true, book: {
        ...book, players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }],
        lists: [...book.lists.filter((l) => l.player !== player), { id, player, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, state: 'delivered', errands: [
          { id: 'e1', picture: 'bed', words: 'Make the bed', state: 'open', lineOwed: false },
          { id: 'e2', words: 'Tidy up', state: 'open', lineOwed: false, steps: [{ id: 'p1', words: 'Toys', state: 'open' }, { id: 'p2', words: 'Books', state: 'open' }] },
        ] }],
      } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, id);
    const desk = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { deskShown: { board: boolean; closeUp: unknown } }).deskShown);
    await expect.poll(async () => (await desk()).board, { timeout: 15_000 }).toBe(true);
    await clickDesk(page);
    await expect.poll(async () => (await desk()).closeUp).not.toBeNull();
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-desk-task-table-closed.png' });
    const names = () => page.evaluate(() => (window.__game.scene.getScene('profile').root.list as { name: string }[]).map((o) => o.name).filter((n) => n.startsWith('desk:name:') || n.startsWith('desk:box:')));
    const states = () => page.evaluate(async (id) => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      const list = read.ok ? (read.book as { lists: { id: string; errands: { state: string; steps?: { state: string }[] }[] }[] }).lists.find((l) => l.id === id) : undefined;
      return list?.errands.map((e) => [e.state, ...(e.steps ?? []).map((p) => p.state)].join(','));
    }, id);
    const marks = () => page.evaluate(() => (window.__game.scene.getScene('profile').root.list as { name: string }[]).map((o) => o.name).filter((n) => /^desk:(fold|steps|stepLine):/.test(n)));
    // each task by its name; the task of steps closed with a dot a step, its box grey
    await expect.poll(names).toEqual(expect.arrayContaining(['desk:name:0:e1', 'desk:name:1:e2', 'desk:box:1:open:grey']));
    expect((await sceneTexts(page, 'profile')).join(' ')).toContain('Make the bed');
    expect((await sceneTexts(page, 'profile')).join(' ')).toContain('Tidy up');
    await expect.poll(marks).toEqual(['desk:fold:1:closed', 'desk:steps:1:0/2']);
    // one press asks (the box ringed) and alone ticks nothing: the ring goes out again
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Tick Make the bed'));
    await expect.poll(names).toContain('desk:box:0:open:asking');
    await expect.poll(names, { timeout: 30_000 }).not.toContain('desk:box:0:open:asking');
    expect(await states()).toEqual(['open', 'open,open,open']);
    // the second press within the ring's time ticks: made at once where the box stands, as a slow machine takes seconds to look for it
    const pressTwice = async (label: string, row: number) => {
      const box = await buttonPoint(page, 'profile', await sceneButton(page, 'profile', label));
      const frame = await page.evaluate(() => window.__game.loop.frame);
      await page.mouse.click(box.x, box.y);
      await expect.poll(names, { intervals: [50] }).toContain(`desk:box:${row}:open:asking`);
      // the box drawn again takes a press from the next frame on
      await page.waitForFunction((f) => window.__game.loop.frame >= f + 2, frame);
      await page.mouse.click(box.x, box.y);
    };
    await pressTwice('Tick Make the bed', 0);
    await expect.poll(states).toEqual(['ticked', 'open,open,open']);
    // the task of steps opens: its steps under it, each ticked from its own box
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Open Tidy up'));
    await expect.poll(async () => (await sceneTexts(page, 'profile')).join(' ')).toContain('Books');
    await expect.poll(marks).toEqual(['desk:fold:1:open', 'desk:steps:1:0/2', 'desk:stepLine:2', 'desk:stepLine:3']);
    for (const [step, row, after] of [['Toys', 2, 'open,ticked,open'], ['Books', 3, 'ticked,ticked,ticked']] as const) {
      await pressTwice(`Tick ${step}`, row);
      await expect.poll(states).toEqual(['ticked', after]);
    }
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-desk-task-table.png' });
    await expect.poll(states).toEqual(['ticked', 'ticked,ticked,ticked']);
    // every step done: the task's box is no longer grey
    await expect.poll(names).toContain('desk:box:1:ticked');
    expectNoErrors(errors);
  });

  test('ft_Y_17.AC38 the game blocked: the words over the screen and the button; a press waits for the parent, whose confirmation lifts it; with no button only the parent lifts it or its time', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    const send = (id: string, button: string | null, endsIn?: number) => page.evaluate(async ({ id, button, endsIn }) => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const done = await teacher.home.change((book: Book) => ({ ok: true, book: {
        ...book, players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }],
        lists: [...book.lists.filter((l) => l.player !== player), {
          id, player, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, state: 'sent', takeover: true, block: button === null ? {} : { button },
          ...(endsIn === undefined ? {} : { clock: { start: Date.now() + endsIn - 60_000, minutes: 1, autoReject: true } }),
          errands: [{ id: 'e1', words: 'Time to brush your teeth', state: 'open', lineOwed: false, ...(button === null ? { tick: 'locked' } : {}) }],
        }],
      } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, { id, button, endsIn });
    const change = (id: string, to: 'confirm' | 'take-back') => page.evaluate(async ({ id, to }) => {
      const done = await window.__game.registry.get('context').teacher.home.change((book: Book) => ({ ok: true, book: { ...book, lists: book.lists.map((l) => (l.id !== id ? l
        : to === 'confirm' ? { ...l, state: 'complete', errands: l.errands.map((e) => ({ ...e, state: 'confirmed' })) } : { ...l, state: 'withdrawn' })) } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, { id, to });
    const words = async () => (await sceneTexts(page, 'profile')).join(' ');
    const stamp = Date.now().toString(36);
    // the block comes at once: the words over the screen and the button with the parent's words
    await send(`block-${stamp}`, 'Done');
    await expect.poll(() => room(page), { timeout: 20_000 }).toMatchObject({ sheet: true });
    await expect.poll(words).toContain('Time to brush');
    expect(await sceneButton(page, 'profile', 'Done')).toBeGreaterThanOrEqual(0);
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-block-game.png' });
    // pressed, it waits for the parent: still blocked, the button marked ?
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Done'));
    await expect.poll(() => errandState(page, `block-${stamp}`)).toEqual(['ticked']);
    await expect.poll(words).toContain('Done ?');
    await letGameRun(page, 10, 6000);
    expect((await room(page)).sheet).toBe(true);
    // the parent confirms: the block lifts
    await change(`block-${stamp}`, 'confirm');
    await expect.poll(() => room(page), { timeout: 20_000 }).toMatchObject({ sheet: false });
    // no button: nothing to press; the parent takes it back and it lifts
    await send(`sleep-${stamp}`, null);
    await expect.poll(() => room(page), { timeout: 20_000 }).toMatchObject({ sheet: true });
    await expect.poll(words).toContain('Time to brush');
    expect(await page.evaluate(() => (window.__game.scene.getScene('profile').buttons as { options: { label: string } }[]).some((b) => b.options.label === 'Done'))).toBe(false);
    await change(`sleep-${stamp}`, 'take-back');
    await expect.poll(() => room(page), { timeout: 20_000 }).toMatchObject({ sheet: false });
    // a timed block lifts by itself when its time is up, with nothing else written to the book
    await send(`timed-${stamp}`, null, 8000);
    await expect.poll(() => room(page), { timeout: 20_000 }).toMatchObject({ sheet: true });
    await expect.poll(() => room(page), { timeout: 30_000 }).toMatchObject({ sheet: false });
    await expect.poll(() => errandListState(page, `timed-${stamp}`), { timeout: 20_000 }).toBe('withdrawn');
    expectNoErrors(errors);
  });

  test('ft_Y_20.AC7 ft_1_50.AC10 ft_1_21.AC32 a power user\'s desk always opens the errand manager with no second password, its Characters the dashboard, its Exchange the readout, and Back returns to the room', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    const labels = () => page.evaluate(() => (window.__game.scene.getScene('profile').buttons as { options: { label: string } }[]).map((b) => b.options.label));
    // this player's lists from earlier runs are cleared: they never got a list, so a student's desk is only a desk
    await page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const done = await teacher.home.change((book: Book) => ({ ok: true, book: { ...book, lists: book.lists.filter((l) => l.player !== player) } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    });
    await expect.poll(async () => (await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { deskShown: { board: boolean } }).deskShown)).board, { timeout: 15_000 }).toBe(false);
    expect(await labels()).not.toContain('Your desk');
    expect(await labels()).not.toContain('Errands');
    // their own password and the admin's mark make them a power user (d317); the room started again
    await page.evaluate(async () => {
      const ctx = window.__game.registry.get('context');
      const id = ctx.profiles.profile.id as string;
      await ctx.profileLocks.setPassword(id, '', 'kodu', 'kodu');
      await ctx.powerUsers.setMarked(id, true);
      window.__game.scene.start('profile');
    });
    // the restart comes on the next frame: wait for the desk's button drawn in the new room
    await expect.poll(labels, { timeout: 15_000 }).toContain('Errands');
    expect(await labels()).not.toContain('Your desk');
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-desk-power-user.png' });
    // they gave their password to play as themselves: the desk asks none again
    await clickDesk(page, 'Errands');
    await waitForScene(page, 'teacherHome');
    await letGameRun(page, 5, 200);
    expect(await page.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.sys.settings.key))).not.toContain('powerUserGate');
    // the character dashboard for every player (ft_1_50.AC10), with no password again; Back returns to the errand manager
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Characters'));
    await waitForScene(page, 'adminCast');
    await expect.poll(() => sceneTexts(page, 'adminCast')).toEqual(expect.arrayContaining(['Oak spirit', 'When', 'How often']));
    expect(await page.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.sys.settings.key))).not.toContain('powerUserGate');
    await page.screenshot({ path: 'test-results/power-user-characters.png' });
    await clickToolbar(page, 'back');
    await waitForScene(page, 'teacherHome');
    // the exchange readout (ft_1_21.AC32): a line per player, the book's pairs and what the exchange still needs; Done closes it
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Exchange'));
    await expect.poll(async () => await sceneTexts(page, 'teacherHome'), { timeout: 15_000 }).toEqual(expect.arrayContaining(['Book', 'Ask', 'Today', '0+0', '0', '✗ +3']));
    await page.screenshot({ path: 'test-results/power-user-exchange-readout.png' });
    // Trial turns to the home trial (ft_1_21.AC36): a line per player, none played yet; Pairs turns back
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Trial'));
    await expect.poll(async () => (await sceneTexts(page, 'teacherHome')).some((text) => text.includes('no exchange yet'))).toBe(true);
    expect(await sceneTexts(page, 'teacherHome')).toEqual(expect.arrayContaining(['Last', 'Echo', 'Early', 'Days', '✓ won', '✗ lost']));
    await page.screenshot({ path: 'test-results/power-user-exchange-trial.png' });
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Pairs'));
    await expect.poll(async () => await sceneTexts(page, 'teacherHome')).toEqual(expect.arrayContaining(['Book', 'Ask', 'Today']));
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Done'));
    await expect.poll(async () => (await sceneTexts(page, 'teacherHome')).includes('Today')).toBe(false);
    // Back leads back to the room, and the main menu's gear still asks the password (ft_Y_20.AC6)
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profile');
    expect(await page.evaluate(() => window.__game.registry.get('context').powerLock.unlockedFor())).toBe(0);
    expectNoErrors(errors);
  });

  test('ft_Y_17.AC19 ft_Y_17.AC4 the phone, the desk and the list: the parent\'s words shown with a capital, a row ticks on the desk, presses beside keep it, the corner door closes the sheet and then the desk', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    type Desk = { open: { state: string }[] } | null;
    const desk = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { deskShown: { closeUp: Desk } }).deskShown.closeUp);
    const ringing = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { errandRinging: boolean }).errandRinging);
    const leaveOpen = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { leaveOpen: boolean }).leaveOpen);
    // a list typed in lowercase on the phone, Kiur carrying it with no prize (Kiur has no doorway figure: it calls)
    const list = `p-${Date.now().toString(16)}`;
    await page.evaluate(async (list) => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const done = await teacher.home.change((book: Book) => ({ ok: true, book: {
        ...book,
        players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }],
        lists: [...book.lists.filter((l) => l.player !== player), {
          id: list, player, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, state: 'sent',
          errands: [
            { id: 'e1', picture: 'bed', words: 'make the bed', state: 'open', lineOwed: false },
            { id: 'e2', picture: 'dishes', words: 'wash the dishes', state: 'open', lineOwed: false },
          ],
        }],
      } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, list);
    await expect.poll(ringing, { timeout: 15_000 }).toBe(true);
    const talking = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { talkState: unknown }).talkState !== null);
    for (let i = 0; i < 10 && (await talking()); i++) await page.keyboard.press('Space');
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'The telephone rings: a call from home'));
    // answered: the desk opens with the list lying open on it, the parent's words starting with a capital
    await expect.poll(desk).toMatchObject({ open: [{ state: 'open' }, { state: 'open' }] });
    await expect.poll(async () => (await room(page)).sheet).toBe(true);
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-phone-desk-list.png' });
    const row = await sceneButton(page, 'profile', 'Make the bed');
    expect(row).toBeGreaterThanOrEqual(0);
    expect(await sceneButton(page, 'profile', 'Wash the dishes')).toBeGreaterThanOrEqual(0);
    // the stored words stay as typed
    const words = await page.evaluate(async (list) => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      return read.ok ? (read.book as Book).lists.find((l) => l.id === list)?.errands.map((e) => e.words) : null;
    }, list);
    expect(words).toEqual(['make the bed', 'wash the dishes']);
    // a press on the row ticks it: the book and the desk's box under the sheet both show it
    await clickButton(page, 'profile', row);
    await expect.poll(() => errandState(page, list)).toEqual(['ticked', 'open']);
    await expect.poll(desk).toMatchObject({ open: [{ state: 'ticked' }, { state: 'open' }] });
    // the corner door closes the sheet: the desk stays, its ticked box seen
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Change player'));
    await expect.poll(async () => (await room(page)).sheet).toBe(false);
    expect(await desk()).not.toBeNull();
    expect(await leaveOpen()).toBe(false);
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-desk-ticked.png' });
    // a press on the desk away from its papers keeps it open
    const frame = await page.evaluate(() => window.__game.loop.frame);
    const canvas = await page.locator('canvas').boundingBox();
    await page.mouse.click(canvas!.x + canvas!.width * 0.97, canvas!.y + canvas!.height * 0.6);
    await page.waitForFunction((f) => window.__game.loop.frame >= f + 2, frame);
    expect(await desk()).not.toBeNull();
    // a task's name on the desk opens the sheet again, the corner door closes it and then the desk, asking nothing
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Open Make the bed'));
    await expect.poll(async () => (await room(page)).sheet).toBe(true);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Change player'));
    await expect.poll(async () => (await room(page)).sheet).toBe(false);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Change player'));
    await expect.poll(desk).toBeNull();
    expect(await leaveOpen()).toBe(false);
    // back in the room the corner door asks before the player list, as always
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Change player'));
    await expect.poll(leaveOpen).toBe(true);
    expectNoErrors(errors);
  });

  test("ft_Y_17.AC30 ft_Y_17.AC31 a list set to repeat comes by telephone once its time has come, and the desk's clock marks it sent in the colour of the square behind its errand's picture", async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    const ringing = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { errandRinging: boolean }).errandRinging);
    const desk = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { deskShown: { board: boolean; closeUp: { marks: { minute: number; done: boolean }[] } | null } }).deskShown);
    // the parent's page sets a list for this player every day, its time half an hour ago (or midnight): due at once
    const set = (on: boolean) => page.evaluate(async (on) => {
      const { teacher, profiles, flags } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const now = new Date((flags.sky.now as number | null) ?? Date.now());
      const at = Math.max(0, now.getHours() * 60 + now.getMinutes() - 30);
      const done = await teacher.home.change((book: Book) => ({ ok: true, book: {
        ...book, players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }],
        lists: book.lists.filter((l) => l.player !== player),
        schedules: [...(book.schedules ?? []).filter((r) => r.player !== player), ...(on ? [{ id: `s-${Date.now().toString(16)}`, player, errands: [{ picture: 'bed', words: 'Make the bed' }], carrier: { kind: 'kiur' }, prize: { kind: 'none' }, at, days: [0, 1, 2, 3, 4, 5, 6], colour: 2 }] : [])],
      } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
      return at;
    }, on);
    const lists = () => page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const read = await teacher.home.readBook();
      return read.ok ? (read.book as Book).lists.filter((l) => l.player === profiles.profile.id).map((l) => l.state) : null;
    });
    await set(false);
    const at = await set(true);
    // the room sends it once and the telephone rings for it
    await expect.poll(ringing, { timeout: 15_000 }).toBe(true);
    expect(await lists()).toEqual(['sent']);
    const talking = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { talkState: unknown }).talkState !== null);
    for (let i = 0; i < 10 && (await talking()); i++) await page.keyboard.press('Space');
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'The telephone rings: a call from home'));
    // answered, the desk opens with the clock: today's list, sent, is a green dot at its time
    await expect.poll(async () => (await desk()).closeUp?.marks).toEqual([{ minute: at, done: true, colour: 2 }]);
    // the errand it brought has its picture on a square of the list's colour on the sheet and the desk, as the clock's mark has
    const named = (name: string) => page.evaluate((name) => (window.__game.scene.getScene('profile') as unknown as { root: { getByName(n: string): unknown } }).root.getByName(name) !== null, name);
    await expect.poll(() => named('errandColour:e1:2')).toBe(true);
    expect(await named('desk:colour:0:2')).toBe(true);
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-sheet-colour.png' });
    await page.keyboard.press('Escape');
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-desk-clock.png' });
    // read again and again, it is not sent twice the same day
    await letGameRun(page, 40, 200);
    expect(await lists()).toEqual(['delivered']);
    await set(false);
    expectNoErrors(errors);
  });

  test('ft_Y_17.AC18 ft_Y_17.AC19 a list from home calls on the telephone until answered; answered, it is in the backpack and the desk opens; a line comes by phone; the errand manager sets the ring', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    const ringing = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { errandRinging: boolean }).errandRinging);
    const desk = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { deskShown: { closeUp: unknown } }).deskShown.closeUp);
    const clear = () => page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const done = await teacher.home.change((book: Book) => ({ ok: true, book: { ...book, lists: book.lists.filter((l) => l.player !== player) } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    });
    await clear();
    await letGameRun(page, 5, 200);
    expect(await ringing()).toBe(false);
    // a list sent from home: no carrier is painted for the doorway, so it calls; the telephone rings until answered
    const list = `r-${Date.now().toString(16)}`;
    await parent(page, 'send', list);
    await expect.poll(ringing, { timeout: 15_000 }).toBe(true);
    expect((await room(page)).call).toBe('deliver');
    expect(await page.evaluate(() => window.__game.scene.getScene('profile').children.getByName('carrier'))).toBeNull();
    await letGameRun(page, 40, 200);
    expect(await ringing()).toBe(true);
    await page.screenshot({ path: 'test-results/errands-phone-rings.png' });
    // what Kiur says on the visit is read first; pressed, the telephone stops at once and opens the desk
    const talking = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { talkState: unknown }).talkState !== null);
    for (let i = 0; i < 10 && (await talking()); i++) await page.keyboard.press('Space');
    expect(await ringing()).toBe(true);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'The telephone rings: a call from home'));
    expect(await ringing()).toBe(false);
    // no play asked: the list is in the backpack and on the desk, open as its sheet
    await expect.poll(desk).toMatchObject({ open: [{ state: 'open' }, { state: 'open' }] });
    expect((await room(page)).call).toBeNull();
    await expect.poll(async () => (await room(page)).sheet).toBe(true);
    // Esc closes the sheet, then the desk
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await room(page)).sheet).toBe(false);
    expect(await desk()).not.toBeNull();
    await page.keyboard.press('Escape');
    await expect.poll(desk).toBeNull();
    // a send-back's line comes by phone too, said from the telephone
    await parent(page, 'send-back-e1', list);
    await expect.poll(ringing, { timeout: 15_000 }).toBe(true);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'The telephone rings: a call from home'));
    await expect.poll(async () => (await room(page)).saying).toBe('The pillow too, please.');
    expect(await ringing()).toBe(false);
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-phone-line.png' });
    // an errand added to the list rings again; one short ring in a pattern of one stops by itself
    await page.evaluate(() => {
      const ctx = window.__game.registry.get('context');
      ctx.adminSettings = { ...ctx.adminSettings, phoneRing: { ringSeconds: 3, pauseSeconds: 1, rings: 1 } };
    });
    await page.evaluate(async (list) => {
      const { teacher } = window.__game.registry.get('context');
      const done = await teacher.home.change((book: Book) => ({ ok: true, book: { ...book, lists: book.lists.map((l) => (l.id !== list ? l : {
        ...l, errands: [...l.errands, { id: 'e3', picture: 'trash', words: 'Trash', state: 'open', lineOwed: false }],
      })) } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, list);
    // looked at often: a poll that waits longer and longer misses a short ring on a slow machine
    await expect.poll(ringing, { timeout: 15_000, intervals: [200] }).toBe(true);
    await expect.poll(ringing, { timeout: 10_000 }).toBe(false);
    await clear();
    // the power user sets the ring on the errand manager, from the room's desk
    await page.evaluate(async () => {
      const ctx = window.__game.registry.get('context');
      const id = ctx.profiles.profile.id as string;
      await ctx.profileLocks.setPassword(id, '', 'kodu', 'kodu');
      await ctx.powerUsers.setMarked(id, true);
      window.__game.scene.start('profile');
    });
    const labels = () => page.evaluate(() => (window.__game.scene.getScene('profile').buttons as { options: { label: string } }[]).map((b) => b.options.label));
    await expect.poll(labels, { timeout: 15_000 }).toContain('Errands');
    await clickDesk(page, 'Errands');
    await waitForScene(page, 'teacherHome');
    const homeLabels = () => page.evaluate(() => (window.__game.scene.getScene('teacherHome').buttons as { options: { label: string } }[]).map((b) => b.options.label));
    await expect.poll(homeLabels, { timeout: 15_000 }).toContain('Phone ring');
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Phone ring'));
    await expect.poll(homeLabels).toContain('Ring 3 s');
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-manager-ring-open.png' });
    expect(await homeLabels()).toEqual(expect.arrayContaining(['Pause 1 s', '1 ring', 'Try']));
    // the count goes round to ringing until answered and on
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-manager-ring.png' });
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Ring 3 s'));
    await expect.poll(homeLabels).toContain('Ring 4 s');
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', '1 ring'));
    await expect.poll(homeLabels).toContain('2 rings');
    // ft_Y_17.AC40: an open task on the whiteboard rings 3 times by default before it shows by itself; the count steps on
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Open task: 3 rings'));
    await expect.poll(homeLabels).toContain('Open task: 4 rings');
    expect(await page.evaluate(async () => (await window.__game.registry.get('context').admin.settings()).phoneRing)).toEqual({ ringSeconds: 4, pauseSeconds: 1, rings: 2, boardRings: 4 });
    await page.evaluate(() => {
      const ctx = window.__game.registry.get('context');
      ctx.adminSettings = { ...ctx.adminSettings, phoneRing: { ringSeconds: 2, pauseSeconds: 3, rings: 10 } };
      (window.__game.scene.getScene('teacherHome') as unknown as { redraw(): void }).redraw();
    });
    await expect.poll(homeLabels, { timeout: 15_000 }).toContain('10 rings');
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', '10 rings'));
    await expect.poll(homeLabels).toContain('Until answered');
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Try'));
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Done'));
    await expect.poll(homeLabels).toContain('Phone ring');
    expect(await homeLabels()).not.toContain('Try');
    expectNoErrors(errors);
  });
  test('ft_Y_17.AC21 ft_Y_17.AC22 ft_Y_17.AC23 on the sheet: an errand with no picture, its steps under it ticked one by one, a locked one that cannot be ticked, a free one done at once', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    const list = `s-${Date.now().toString(16)}`;
    await page.evaluate(async (list) => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const done = await teacher.home.change((book: Book) => ({ ok: true, book: {
        ...book,
        players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }],
        lists: [...book.lists.filter((l) => l.player !== player), {
          id: list, player, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, state: 'delivered',
          errands: [
            { id: 'e1', words: 'tidy up', state: 'open', lineOwed: false, steps: [
              { id: 'p1', words: 'toys', state: 'open' }, { id: 'p2', words: 'books', state: 'open', tick: 'locked' },
            ] },
            { id: 'e2', picture: 'pet', words: 'feed the cat', state: 'open', lineOwed: false, tick: 'free' },
          ],
        }],
      } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, list);
    const steps = () => page.evaluate(async (list) => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      const l = read.ok ? (read.book as unknown as { lists: { id: string; errands: { state: string; steps?: { state: string }[] }[] }[] }).lists.find((x) => x.id === list) : null;
      return l ? l.errands.map((e) => [e.state, ...(e.steps ?? []).map((st) => st.state)]) : null;
    }, list);
    const talking = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { talkState: unknown }).talkState !== null);
    for (let i = 0; i < 10 && (await talking()); i++) await page.keyboard.press('Space');
    await expect.poll(async () => page.evaluate((list) => ((window.__game.scene.getScene('profile') as unknown as { errandBook: Book | null }).errandBook?.lists ?? []).some((l) => l.id === list), list), { timeout: 15_000 }).toBe(true);
    await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as Room).openErrandSheet());
    await expect.poll(async () => (await room(page)).sheet).toBe(true);
    // the errand with no picture leaves its cell empty; its own box follows its steps and is no press
    expect(await page.evaluate(() => {
      type Node = { name: string; list?: Node[] };
      const names = (n: Node): string[] => [n.name, ...(n.list ?? []).flatMap(names)];
      return names({ name: '', list: window.__game.scene.getScene('profile').children.list }).filter((n) => n.startsWith('errandPicture:'));
    })).toEqual(['errandPicture:pet']);
    expect(await sceneButton(page, 'profile', 'Tidy up')).toBe(-1);
    // a step ticks: it waits for the parent as a question; the locked step cannot be ticked
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Toys'));
    await expect.poll(steps).toEqual([['open', 'ticked', 'open'], ['open']]);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Books'));
    await letGameRun(page, 5, 200);
    expect(await steps()).toEqual([['open', 'ticked', 'open'], ['open']]);
    // a free errand is done at the tick
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Feed the cat'));
    await expect.poll(steps).toEqual([['open', 'ticked', 'open'], ['confirmed']]);
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-sheet-steps.png' });
    // the cross at the sheet's corner closes it
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Close the list'));
    await expect.poll(async () => (await room(page)).sheet).toBe(false);
    expectNoErrors(errors);
  });
  test('ft_Y_17.AC25 ft_Y_17.AC26 the quiet telephone opens the deliverers offered as a bubble; one called puts its errands in the backpack on a clock', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    const player = await page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const done = await teacher.home.change((book: Book & { offers?: { player: string }[] }) => ({ ok: true, book: {
        ...book,
        players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }],
        lists: book.lists.filter((l) => l.player !== player),
        offers: [...(book.offers ?? []).filter((o) => o.player !== player), { player, deliverer: 'pizza-courier', errands: [{ words: 'hoover the hall' }, { words: 'feed the cat', tick: 'free' }], minutes: 30, grace: { count: 2, minutes: 10 } }],
      } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
      return player;
    });
    const talking = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { talkState: unknown }).talkState !== null);
    for (let i = 0; i < 10 && (await talking()); i++) await page.keyboard.press('Space');
    await expect.poll(async () => page.evaluate((player) => (((window.__game.scene.getScene('profile') as unknown as { errandBook: { offers?: { player: string }[] } | null }).errandBook?.offers) ?? []).some((o) => o.player === player), player), { timeout: 15_000 }).toBe(true);
    // the telephone does not ring: a press opens the bubble of deliverers, no words from Kiur
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Telephone'));
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { bubbleIsOpen: boolean }).bubbleIsOpen)).toBe(true);
    expect(await talking()).toBe(false);
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-phone-deliverers.png' });
    const courier = await page.evaluate(() => (window.__game.scene.getScene('profile').buttons as { options: { label: string } }[]).map((b) => b.options.label).lastIndexOf('Pizza courier'));
    expect(courier).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'profile', courier);
    // called: the list is in the backpack, priced in the errands, its prize the pizza, on its clock; the offer is used
    const book = () => page.evaluate(async (player) => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      const b = read.ok ? read.book as unknown as { lists: { player: string; state: string; carrier: unknown; prize: unknown; clock?: { minutes: number } }[]; offers?: { player: string }[] } : null;
      const l = b?.lists.find((x) => x.player === player && x.state === 'delivered');
      return b && l ? { carrier: l.carrier, prize: l.prize, minutes: l.clock?.minutes, offers: (b.offers ?? []).filter((o) => o.player === player).length } : null;
    }, player);
    await expect.poll(book).toEqual({ carrier: { kind: 'visitor', id: 'pizza-courier' }, prize: { kind: 'token', token: 'pizza' }, minutes: 30, offers: 0 });
    // the price is said from the telephone first, the sheet still closed; read, the desk opens with the list on it
    // (the book is written a moment before the room says it)
    await expect.poll(() => room(page)).toMatchObject({ saying: 'Pizza costs these errands. The list is in your backpack.', sheet: false });
    await letGameRun(page, 3, 200);
    await page.screenshot({ path: 'test-results/errands-phone-price.png' });
    await expect.poll(async () => (await room(page)).sheet, { timeout: 15_000 }).toBe(true);
    expect((await room(page)).saying).toBeNull();
    await expect.poll(() => page.evaluate(() => {
      type Node = { name: string; list?: Node[] };
      const names = (n: Node): string[] => [n.name, ...(n.list ?? []).flatMap(names)];
      return names({ name: '', list: window.__game.scene.getScene('profile').children.list }).some((n) => n === 'errandClock:0');
    })).toBe(true);
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-sheet-clock.png' });
    expectNoErrors(errors);
  });

  test('ft_Y_17.AC25 a deliverer called while a list is still open says why and opens that list, never a press that does nothing', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    // the book is written before the room is entered, so the older list is there at the room's first read and does not ring
    const player = await page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = (profiles.profiles[0] as { id: string }).id;
      const done = await teacher.home.change((book: Book & { offers?: { player: string }[] }) => ({ ok: true, book: {
        ...book,
        players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }],
        lists: [...book.lists.filter((l) => l.player !== player), { id: 'l-older', player, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, state: 'delivered', errands: [{ id: 'e1', words: 'older errand', state: 'open', lineOwed: false }] }],
        offers: [...(book.offers ?? []).filter((o) => o.player !== player), { player, deliverer: 'cinema-operator', errands: [{ words: 'hoover the hall' }] }],
      } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
      return player;
    });
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.profile.id as string)).toBe(player);
    const scene = () => page.evaluate(() => {
      const s = window.__game.scene.getScene('profile') as unknown as { bubbleIsOpen: boolean; sheetOpen: boolean; errandBook: { offers?: { player: string }[]; lists: { player: string; state: string }[] } | null };
      return { bubble: s.bubbleIsOpen, sheet: s.sheetOpen, book: s.errandBook };
    });
    const talking = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { talkState: unknown }).talkState !== null);
    for (let i = 0; i < 10 && (await talking()); i++) await page.keyboard.press('Space');
    await expect.poll(async () => (await scene()).book?.lists.some((l) => l.player === player && l.state === 'delivered') ?? false, { timeout: 15_000 }).toBe(true);
    // the quiet telephone offers the cinema operator; a press on it is taken while the older list is open
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Telephone'));
    await expect.poll(async () => (await scene()).bubble).toBe(true);
    const operator = await page.evaluate(() => (window.__game.scene.getScene('profile').buttons as { options: { label: string } }[]).map((b) => b.options.label).lastIndexOf('Cinema operator'));
    expect(operator).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'profile', operator);
    // it says why from the telephone, the offer is kept, and the older list opens on the desk
    await expect.poll(async () => (await room(page)).saying).toBe('Finish your list first, then call me again.');
    expect((await scene()).bubble).toBe(false);
    await letGameRun(page, 3, 200);
    await page.screenshot({ path: 'test-results/errands-phone-deliverer-waits.png' });
    await expect.poll(async () => (await room(page)).sheet, { timeout: 15_000 }).toBe(true);
    expect((await scene()).book?.offers?.filter((o) => o.player === player)).toHaveLength(1);
    expectNoErrors(errors);
  });

  test('ft_Y_17.AC35 a list that takes over, sent during an exchange with Kiur, is handed over once it is over', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    const player = await page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const done = await teacher.home.change((book: Book) => ({ ok: true, book: { ...book, players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }], lists: book.lists.filter((l) => l.player !== player) } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
      return player;
    });
    const talking = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { talkState: unknown }).talkState !== null);
    for (let i = 0; i < 10 && (await talking()); i++) await page.keyboard.press('Space');
    await page.evaluate(() => {
      const piece = window.__game.registry.get('context').pieces.find('au-clair-de-la-lune').chart.id as string;
      (window.__game.scene.getScene('profile') as unknown as { kiurQuestions: (head: { x: number; y: number }, piece: string) => void }).kiurQuestions({ x: 100, y: 40 }, piece);
    });
    const asking = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { trainer: unknown }).trainer !== null);
    expect(await asking()).toBe(true);
    const id = `take-turns-${Date.now().toString(36)}`;
    await page.evaluate(async ({ player, id }) => {
      const done = await window.__game.registry.get('context').teacher.home.change((book: Book) => ({ ok: true, book: { ...book, lists: [...book.lists, {
        id, player, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, state: 'sent', takeover: true,
        errands: [{ id: 'e1', words: 'Make the bed', state: 'open', lineOwed: false }],
      }] } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, { player, id });
    const state = () => page.evaluate(async (id) => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      return read.ok ? (read.book as Book).lists.find((l) => l.id === id)?.state : null;
    }, id);
    // the exchange goes on: the list waits, sent
    await letGameRun(page, 10, 6000);
    expect(await state()).toBe('sent');
    expect(await asking()).toBe(true);
    // the exchange is left, and the book has not changed since: the list is handed over and holds the room
    await page.keyboard.press('Escape');
    await expect.poll(state, { timeout: 20_000 }).toBe('delivered');
    await expect.poll(() => room(page), { timeout: 20_000 }).toMatchObject({ sheet: true });
    expectNoErrors(errors);
  });

  test('ft_Y_17.AC29 an errand that comes during an exchange with Kiur waits, and the telephone rings once it is over', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    const player = await page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const done = await teacher.home.change((book: Book & { ringOverPlay?: string[] }) => {
        const rest = { ...book, players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }], lists: book.lists.filter((l) => l.player !== player) };
        delete rest.ringOverPlay;
        return { ok: true, book: rest };
      });
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
      return player;
    });
    const talking = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { talkState: unknown }).talkState !== null);
    for (let i = 0; i < 10 && (await talking()); i++) await page.keyboard.press('Space');
    // an exchange with Kiur over the room
    await page.evaluate(() => {
      const piece = window.__game.registry.get('context').pieces.find('au-clair-de-la-lune').chart.id as string;
      (window.__game.scene.getScene('profile') as unknown as { kiurQuestions: (head: { x: number; y: number }, piece: string) => void }).kiurQuestions({ x: 100, y: 40 }, piece);
    });
    const room = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('profile') as unknown as { errandRinging: boolean; errandRingHeld: boolean; trainer: unknown };
      return { ringing: scene.errandRinging, held: scene.errandRingHeld, asking: scene.trainer !== null };
    });
    expect((await room()).asking).toBe(true);
    // a list comes while it is on: no ring, it waits
    await page.evaluate(async (player) => {
      const done = await window.__game.registry.get('context').teacher.home.change((book: Book) => ({ ok: true, book: { ...book, lists: [...book.lists, {
        id: `l-play-${Date.now().toString(16)}`, player, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, state: 'sent',
        errands: [{ id: 'e1', words: 'Make the bed', state: 'open', lineOwed: false }],
      }] } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, player);
    await expect.poll(room, { timeout: 15_000 }).toEqual({ ringing: false, held: true, asking: true });
    // lost and asked again at once: it waits on through the next one
    for (let asked = 0; asked < 2; asked++) await answerInRoom(page, asked, 2);
    await expect.poll(async () => (await trainerState(page))?.done).toBe('lost');
    await expect.poll(async () => { await page.keyboard.press('Space'); return (await trainerState(page))?.done; }, { intervals: [500] }).toBeUndefined();
    expect(await room()).toEqual({ ringing: false, held: true, asking: true });
    // the exchange is left: the telephone rings now
    await page.keyboard.press('Escape');
    await expect.poll(room, { timeout: 15_000 }).toMatchObject({ ringing: true, held: false, asking: false });
    expectNoErrors(errors);
  });

  test('ft_Y_17.AC35 ft_Y_17.AC36 a list that takes over comes at once from any screen, holds the room, and lets its own piece be practised', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    // the student goes to another screen, away from the room's telephone
    await page.evaluate(() => { window.__game.scene.stop('profile'); window.__game.scene.start('circle'); });
    await waitForScene(page, 'circle');
    const sent = await page.evaluate(async () => {
      const { teacher, profiles, pieces } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const chart = (pieces.list() as { chart: { id: string; bars: unknown[]; tempoMap: { bpm: number }[] } }[]).find((p) => p.chart.bars.length >= 4)!.chart;
      // the local server's book outlives a test, and a list's id is found first by id: a new one each run
      const list = `take-${Date.now().toString(36)}`;
      const goal = Math.round(chart.tempoMap[0]!.bpm);
      const snippet = { piece: chart.id, from: 1, to: 2, startBpm: Math.max(20, goal - 20), stepBpm: 5, goalBpm: goal, goalLaps: 3 };
      const done = await teacher.home.change((book: Book) => ({ ok: true, book: {
        ...book,
        players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }],
        lists: [...book.lists.filter((l) => l.player !== player), {
          id: list, player, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, state: 'sent', takeover: true,
          errands: [
            { id: 'e1', picture: 'bed', words: 'Make the bed', state: 'open', lineOwed: false },
            { id: 'e2', picture: 'snippet', words: 'Piece', state: 'open', lineOwed: false, snippet, progress: { bpm: snippet.startBpm, streak: 0 } },
          ],
        }],
      } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
      return { snippet, list };
    });
    // AC35: no telephone to answer: the room comes back with the list handed over and its sheet open
    await waitForScene(page, 'profile');
    await expect.poll(() => room(page), { timeout: 20_000 }).toMatchObject({ sheet: true });
    await expect.poll(async () => (await page.evaluate(async (id) => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      return read.ok ? (read.book as Book).lists.find((l) => l.id === id)?.state : null;
    }, sent.list))).toBe('delivered');
    // AC36: the list's own piece opens its practice, which the list lets stay
    const row = await page.evaluate(() => (window.__game.scene.getScene('profile').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label.startsWith('Piece 1-2')));
    expect(row).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'profile', row);
    await waitForScene(page, 'practice');
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice').sys.settings.data as { snippet?: { list: string } }).snippet?.list)).toBe(sent.list);
    await letGameRun(page, 25, 300);
    expect(await page.evaluate(() => window.__game.scene.getScenes(true).some((x) => x.scene.key === 'practice'))).toBe(true);
    // any other screen is left for the room again while the list is not done
    await page.evaluate(() => { window.__game.scene.stop('practice'); window.__game.scene.start('circle'); });
    await waitForScene(page, 'profile');
    await expect.poll(() => room(page), { timeout: 20_000 }).toMatchObject({ sheet: true });
    expectNoErrors(errors);
  });
  test('ft_Y_17.AC40 an open task on the whiteboard rings, shows in the telephone\'s bubble by itself, and the first press takes it', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    const talking = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { talkState: unknown }).talkState !== null);
    for (let i = 0; i < 10 && (await talking()); i++) await page.keyboard.press('Space');
    // one short ring, so the task shows soon by itself
    const player = await page.evaluate(async () => {
      const context = window.__game.registry.get('context');
      context.adminSettings = { ...context.adminSettings, phoneRing: { ringSeconds: 1, pauseSeconds: 1, rings: 0, boardRings: 1 } };
      const player = context.profiles.profile.id as string;
      const done = await context.teacher.home.change((book: Book & { board?: unknown[] }) => ({ ok: true, book: {
        ...book,
        players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }],
        lists: book.lists.filter((l) => l.player !== player),
        board: [{ id: 'board-e2e', errands: [{ picture: 'plants', words: 'Water the plants' }], carrier: { kind: 'kiur' }, prize: { kind: 'game-coins', count: 2 } }],
      } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
      return player;
    });
    const scene = () => page.evaluate(() => {
      const s = window.__game.scene.getScene('profile') as unknown as { errandRinging: boolean; bubbleIsOpen: boolean };
      return { ringing: s.errandRinging, bubble: s.bubbleIsOpen };
    });
    // looked for at every frame: the ring lasts a second, and a poll once a second can miss it
    await page.waitForFunction(() => (window.__game.scene.getScene('profile') as unknown as { errandRinging: boolean }).errandRinging, undefined, { timeout: 15_000 });
    await expect.poll(scene, { timeout: 10_000 }).toEqual({ ringing: false, bubble: true });
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-board-bubble.png' });
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Water the plants'));
    // taken: the list is this player's, in the backpack on the board's colour, and the board is empty
    const book = () => page.evaluate(async (player) => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      const b = read.ok ? read.book as unknown as { board: unknown[]; lists: { player: string; state: string; board?: string; errands: { colour?: number }[] }[] } : null;
      const l = b?.lists.find((x) => x.player === player && x.state === 'delivered');
      return b && l ? { board: b.board.length, from: l.board, colour: l.errands[0]?.colour } : null;
    }, player);
    await expect.poll(book).toEqual({ board: 0, from: 'board-e2e', colour: 6 });
    // the book is written first, the room says it after
    await expect.poll(async () => (await room(page)).saying).toBe('It is yours now. The list is in your backpack.');
    for (let i = 0; i < 10 && (await talking()); i++) await page.keyboard.press('Space');
    await expect.poll(async () => (await room(page)).sheet, { timeout: 15_000 }).toBe(true);
    await letGameRun(page, 5, 200);
    await page.screenshot({ path: 'test-results/errands-board-sheet.png' });
    expectNoErrors(errors);
  });
});
