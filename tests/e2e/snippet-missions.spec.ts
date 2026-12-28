import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, goToMainMenu, openGame, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';

type Errand = { picture: string; words: string; snippet?: { from: number; to: number; startBpm: number; stepBpm: number; goalBpm: number; goalLaps: number }; progress?: { bpm: number; streak: number } };
type List = { id: string; player: string; state: string; errands: Errand[] };

/** Taps bar `bar` (0-based) of the staff the snippet page shows, as a press on it would. */
async function tapBar(page: Page, bar: number): Promise<void> {
  await page.evaluate((bar) => {
    const scene = window.__game.scene.getScene('teacherSnippet') as unknown as {
      staff: { layout: { bars: { index: number; x: number; width: number; system: number }[]; systems: { topLineY: number; bottomLineY: number }[] }; top: number };
      onTap(pointer: { x: number; y: number }): void;
    };
    const { layout, top } = scene.staff;
    const b = layout.bars[bar]!;
    const system = layout.systems[b.system]!;
    scene.onTap({ x: b.x + b.width / 2, y: top + (system.topLineY + system.bottomLineY) / 2 });
  }, bar);
}

/** Presses the piece whose name starts with `name`, on whichever page of the list it stands: the list grows with the book. */
async function pickPiece(page: Page, name: string): Promise<void> {
  const find = (start: string) => page.evaluate((start) => (window.__game.scene.getScene('teacherSnippet').buttons as { options: { label: string }; disabled: boolean }[]).findIndex((b) => b.options.label.startsWith(start) && !b.disabled), start);
  for (let turn = 1; (await find(name)) < 0; turn++) {
    const next = await find('Next');
    expect(next, `"${name}" is on a page of the list`).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'teacherSnippet', next);
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('teacherSnippet') as unknown as { start: { page?: number } }).start.page)).toBe(turn);
  }
  await clickButton(page, 'teacherSnippet', await find(name));
}

const openLists = (page: Page) => page.evaluate(async () => {
  const { teacher, profiles } = window.__game.registry.get('context');
  const read = await teacher.home.readBook();
  const player = profiles.profile.id as string;
  return read.ok ? (read.book as { lists: List[] }).lists.filter((l) => l.player === player && l.state !== 'prized' && l.state !== 'withdrawn') : null;
});

test.describe('snippet missions: the teacher writes and sends one (ft_Y_21, d318)', () => {
  test('ft_Y_21.AC1 ft_Y_21.AC2 the teacher picks a piece, marks two bars on its staff, sets the goal, previews and sends it as a list', async ({ page }) => {
    const errors = await openGame(page);
    await goToMainMenu(page);
    await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Mission'));
    await waitForScene(page, 'teacherSnippet');
    await expect.poll(() => sceneTexts(page, 'teacherSnippet')).toContain('Mission: pick a piece');
    await pickPiece(page, 'Au Clair');
    await expect.poll(async () => (await sceneTexts(page, 'teacherSnippet')).join(' ')).toContain('Tap the first bar, then the last');
    // nothing can go on before both bars are marked (no silent step, d286)
    const next = await sceneButton(page, 'teacherSnippet', 'Next');
    expect(await page.evaluate((i) => (window.__game.scene.getScene('teacherSnippet').buttons as { options: { disabled?: boolean } }[])[i]!.options.disabled, next)).toBe(true);
    await tapBar(page, 3);
    await tapBar(page, 2);
    await page.screenshot({ path: 'test-results/snippet-1-bars.png' });
    await clickButton(page, 'teacherSnippet', await sceneButton(page, 'teacherSnippet', 'Next'));
    await expect.poll(() => sceneTexts(page, 'teacherSnippet')).toContain('3-4');
    // the step stays at most +5: one more press changes nothing
    const plus = await page.evaluate(() => (window.__game.scene.getScene('teacherSnippet').buttons as { options: { label: string } }[]).flatMap((b, i) => (b.options.label === '+1' ? [i] : [])));
    await clickButton(page, 'teacherSnippet', plus[1]!);
    await expect.poll(() => sceneTexts(page, 'teacherSnippet')).toContain('+5');
    await page.screenshot({ path: 'test-results/snippet-2-form.png' });
    await clickButton(page, 'teacherSnippet', await sceneButton(page, 'teacherSnippet', 'Preview'));
    await expect.poll(async () => (await sceneTexts(page, 'teacherSnippet')).join(' ')).toContain('Bars 3-4');
    await page.screenshot({ path: 'test-results/snippet-3-preview.png' });
    // the shared book of the local server: a list this player left open from an earlier run is taken back first
    await page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      await teacher.home.change((book: { lists: List[] }) => ({ ok: true, book: { ...book, lists: book.lists.map((l) => (l.player === player && ['sent', 'delivered'].includes(l.state) ? { ...l, state: 'withdrawn' } : l)) } }));
    });
    await clickButton(page, 'teacherSnippet', await sceneButton(page, 'teacherSnippet', 'Send'));
    await expect.poll(async () => (await sceneTexts(page, 'teacherSnippet')).join(' ')).toContain('Sent:');
    const lists = await openLists(page);
    expect(lists).toHaveLength(1);
    expect(lists![0]!.state).toBe('sent');
    expect(lists![0]!.errands).toEqual([expect.objectContaining({ picture: 'snippet', snippet: expect.objectContaining({ from: 3, to: 4, stepBpm: 5, goalLaps: 8 }), progress: expect.objectContaining({ streak: 0 }) })]);
    await page.screenshot({ path: 'test-results/snippet-4-sent.png' });
    // tidy: the list is taken back, so the shared book holds no open list for later tests
    await page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      await teacher.home.change((book: { lists: List[] }) => ({ ok: true, book: { ...book, lists: book.lists.map((l) => (l.player === player && ['sent', 'delivered'].includes(l.state) ? { ...l, state: 'withdrawn' } : l)) } }));
    });
    expectNoErrors(errors);
  });
});
test.describe('snippet missions: the student practises one (ft_Y_21)', () => {
  // both tests write this player's lists in the shared book: one at a time
  test.describe.configure({ mode: 'serial' });
  test('ft_Y_21.AC5 ft_Y_21.AC6 a snippet on the list opens its bars in Tempo mode at its tempo with the goal on A; a clean lap steps it up in the book; Back is the room, and it opens again where it was left', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    const list = `l-snip-${Date.now().toString(36)}`;
    // the teacher's snippet, delivered: what the Snippet page sends once the carrier has handed it over
    await page.evaluate(async (list) => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const done = await teacher.home.change((book: { players: { id: string; name: string }[]; lists: List[] }) => {
        const players = [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }];
        const lists = book.lists.map((l) => (l.player === player && ['sent', 'delivered', 'complete'].includes(l.state) ? { ...l, state: 'withdrawn' } : l));
        const snippet = { piece: 'au-clair-de-la-lune', from: 3, to: 4, startBpm: 53, stepBpm: 5, goalBpm: 66, goalLaps: 2 };
        const sent = {
          id: list, player, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, state: 'delivered',
          errands: [{ id: 'e1', picture: 'snippet', words: 'Au Clair de la Lune', state: 'open', lineOwed: false, snippet, progress: { bpm: 53, streak: 0 } }],
        };
        return { ok: true, book: { ...book, players, lists: [...lists, sent] } };
      });
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, list);
    // the room reads the book while it is open; then the list in the backpack opens its sheet
    await expect.poll(() => page.evaluate(() => {
      const room = window.__game.scene.getScene('profile') as unknown as { errandBook: { lists: List[] } | null; openErrandSheet(): void; errandsShown: { sheet: boolean } };
      if (room.errandBook?.lists.some((l) => l.errands.some((e) => e.picture === 'snippet') && l.state === 'delivered')) room.openErrandSheet();
      return room.errandsShown.sheet;
    }), { timeout: 15_000 }).toBe(true);
    const row = await page.evaluate(() => (window.__game.scene.getScene('profile').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label.startsWith('Au Clair de la Lune 3-4')));
    expect(row).toBeGreaterThan(-1);
    await clickButton(page, 'profile', row);
    await waitForScene(page, 'practice');
    const shown = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice') as unknown as { chart: { id: string }; percent: number; transport: unknown; playSession: { staffView: { sectionMarksShown: string[] } } };
      return { chart: scene.chart.id, percent: Math.round(scene.percent), tempo: scene.transport !== null, marks: scene.playSession.staffView.sectionMarksShown };
    });
    await expect.poll(async () => (await shown()).chart).toBe('au-clair-de-la-lune#bars-3-4');
    const first = await shown();
    expect(first.percent).toBe(80); // 53 of 66 BPM
    expect(first.tempo).toBe(true);
    expect(first.marks[0]).toMatch(/^A ♩53 ↻1 →♩66 ✓2$/u);
    // a clean lap, as the judge reports one at its end: the tempo steps up by 5 and the book's errand follows
    await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { onCompleted(r: unknown): void }).onCompleted({ accuracy: 1, mistakes: 0, timing: { score: 100 } }));
    await expect.poll(async () => (await shown()).marks[0] ?? '').toMatch(/^A ♩58▲ ↻2 →♩66 ✓2$/u);
    await expect.poll(() => page.evaluate(async (list) => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      return read.ok ? (read.book as { lists: List[] }).lists.find((l) => l.id === list)?.errands[0]?.progress : null;
    }, list)).toEqual({ bpm: 58, streak: 0 });
    await page.keyboard.press('Escape');
    await waitForScene(page, 'profile');
    // AC6: opened again, the snippet goes on at the tempo the book kept, its count with it
    await expect.poll(() => page.evaluate(() => {
      const room = window.__game.scene.getScene('profile') as unknown as { openErrandSheet(): void; errandsShown: { sheet: boolean } };
      if (!room.errandsShown.sheet) room.openErrandSheet();
      return room.errandsShown.sheet;
    }), { timeout: 15_000 }).toBe(true);
    const again = await page.evaluate(() => (window.__game.scene.getScene('profile').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label.startsWith('Au Clair de la Lune 3-4 →♩66')));
    expect(again).toBeGreaterThan(-1);
    await clickButton(page, 'profile', again);
    await waitForScene(page, 'practice');
    await expect.poll(async () => (await shown()).marks[0] ?? '').toMatch(/^A ♩58 ↻1 →♩66 ✓2$/u);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'profile');
    // tidy: the list is taken back, so the shared book holds no open list for later tests
    await page.evaluate(async (list) => {
      await window.__game.registry.get('context').teacher.home.change((book: { lists: List[] }) => ({ ok: true, book: { ...book, lists: book.lists.map((l) => (l.id === list ? { ...l, state: 'withdrawn' } : l)) } }));
    }, list);
    expectNoErrors(errors);
  });

  test('ft_Y_21.AC5 a snippet at its goal writes the count after A on its own, in gold, and the list sheet\'s goal slab turns gold', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    const list = `l-gold-${Date.now().toString(36)}`;
    await page.evaluate(async (list) => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const done = await teacher.home.change((book: { players: { id: string; name: string }[]; lists: List[] }) => {
        const players = [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }];
        const lists = book.lists.map((l) => (l.player === player && ['sent', 'delivered', 'complete'].includes(l.state) ? { ...l, state: 'withdrawn' } : l));
        const snippet = { piece: 'au-clair-de-la-lune', from: 3, to: 4, startBpm: 53, stepBpm: 5, goalBpm: 66, goalLaps: 2 };
        const sent = {
          id: list, player, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, state: 'delivered',
          errands: [{ id: 'e1', picture: 'snippet', words: 'Au Clair de la Lune', state: 'ticked', lineOwed: false, snippet, progress: { bpm: 66, streak: 2 } }],
        };
        return { ok: true, book: { ...book, players, lists: [...lists, sent] } };
      });
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, list);
    await expect.poll(() => page.evaluate(() => {
      const room = window.__game.scene.getScene('profile') as unknown as { errandBook: { lists: List[] } | null; openErrandSheet(): void; errandsShown: { sheet: boolean } };
      if (room.errandBook?.lists.some((l) => l.errands.some((e) => e.picture === 'snippet') && l.state === 'delivered')) room.openErrandSheet();
      return room.errandsShown.sheet;
    }), { timeout: 15_000 }).toBe(true);
    // the goal's slab is gold, with the count written in a cell of its own
    const names = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { root: { list: { name: string }[] } }).root.list.map((o) => o.name));
    await expect.poll(names).toEqual(expect.arrayContaining(['snippetGoal:reached', 'snippetGoalText:✓2/2']));
    const row = await page.evaluate(() => (window.__game.scene.getScene('profile').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label.startsWith('Au Clair de la Lune 3-4')));
    await clickButton(page, 'profile', row);
    await waitForScene(page, 'practice');
    const marks = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playSession: { staffView: { sectionMarksShown: string[] } } }).playSession.staffView.sectionMarksShown);
    await expect.poll(async () => (await marks())[0] ?? '').toMatch(/^A ♩66 ↻1 ✓2\/2$/u);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'profile');
    await page.evaluate(async (list) => {
      await window.__game.registry.get('context').teacher.home.change((book: { lists: List[] }) => ({ ok: true, book: { ...book, lists: book.lists.map((l) => (l.id === list ? { ...l, state: 'withdrawn' } : l)) } }));
    }, list);
    expectNoErrors(errors);
  });

  test('ft_Y_21.AC1 a snippet whose bars the piece no longer has stands on the list and cannot be opened', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    // the piece was made shorter after the errand was sent: its bars are past the end
    const list = await page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const errand = (id: string, from: number, to: number) => ({
        id, picture: 'snippet', words: 'Au Clair de la Lune', state: 'open', lineOwed: false,
        snippet: { piece: 'au-clair-de-la-lune', from, to, startBpm: 53, stepBpm: 5, goalBpm: 66, goalLaps: 2 }, progress: { bpm: 53, streak: 0 },
      });
      const list = `l-short-${Date.now().toString(36)}`;
      const done = await teacher.home.change((book: { players: { id: string; name: string }[]; lists: List[] }) => ({
        ok: true,
        book: {
          ...book, players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }],
          lists: [...book.lists.map((l) => (l.player === player && ['sent', 'delivered', 'complete'].includes(l.state) ? { ...l, state: 'withdrawn' } : l)),
            { id: list, player, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, state: 'delivered', errands: [errand('e1', 3, 4), errand('e2', 90, 91)] }],
        },
      }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
      return list;
    });
    const states = () => page.evaluate((list) => {
      const room = window.__game.scene.getScene('profile') as unknown as {
        errandBook: { lists: List[] } | null; openErrandSheet(): void; errandsShown: { sheet: boolean }; buttons: { options: { label: string; disabled?: boolean } }[];
      };
      if (!room.errandsShown.sheet && room.errandBook?.lists.some((l) => l.id === list && l.state === 'delivered')) room.openErrandSheet();
      return room.buttons.filter((b) => b.options.label.startsWith('Au Clair de la Lune')).map((b) => b.options.disabled === true);
    }, list);
    await expect.poll(states, { timeout: 15_000 }).toEqual([false, true]);
    await page.evaluate(async (list) => {
      await window.__game.registry.get('context').teacher.home.change((book: { lists: List[] }) => ({ ok: true, book: { ...book, lists: book.lists.map((l) => (l.id === list ? { ...l, state: 'withdrawn' } : l)) } }));
    }, list);
    expectNoErrors(errors);
  });

  test('ft_Y_21.AC5 a snippet for the right hand awaits the right hand only, the left hand resting grey on its staff', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    const list = `l-hand-${Date.now().toString(36)}`;
    await page.evaluate(async (list) => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string;
      const done = await teacher.home.change((book: { players: { id: string; name: string }[]; lists: List[] }) => {
        const players = [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'A' }];
        const lists = book.lists.map((l) => (l.player === player && ['sent', 'delivered', 'complete'].includes(l.state) ? { ...l, state: 'withdrawn' } : l));
        const snippet = { piece: 'both-hands', from: 1, to: 2, startBpm: 48, stepBpm: 5, goalBpm: 60, goalLaps: 2, hand: 'right' };
        const sent = {
          id: list, player, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, state: 'delivered',
          errands: [{ id: 'e1', picture: 'snippet', words: 'Both Hands', state: 'open', lineOwed: false, snippet, progress: { bpm: 48, streak: 0 } }],
        };
        return { ok: true, book: { ...book, players, lists: [...lists, sent] } };
      });
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, list);
    await expect.poll(() => page.evaluate(() => {
      const room = window.__game.scene.getScene('profile') as unknown as { errandBook: { lists: List[] } | null; openErrandSheet(): void; errandsShown: { sheet: boolean } };
      if (room.errandBook?.lists.some((l) => l.errands.some((e) => e.words === 'Both Hands') && l.state === 'delivered')) room.openErrandSheet();
      return room.errandsShown.sheet;
    }), { timeout: 15_000 }).toBe(true);
    const row = await page.evaluate(() => (window.__game.scene.getScene('profile').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label.startsWith('Both Hands 1-2')));
    expect(row).toBeGreaterThan(-1);
    await clickButton(page, 'profile', row);
    await waitForScene(page, 'practice');
    const hands = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice') as unknown as {
        chart: { tracks: { id: string; role: string; hand?: string }[] }; playSession: { options: { restingTracks?: string[] } };
      };
      const played = scene.chart.tracks.filter((t) => t.role === 'play').map((t) => t.hand);
      const resting = scene.chart.tracks.filter((t) => (scene.playSession.options.restingTracks ?? []).includes(t.id)).map((t) => t.hand);
      return { played, resting };
    });
    await expect.poll(hands).toEqual({ played: ['RH'], resting: ['LH'] });
    await page.keyboard.press('Escape');
    await waitForScene(page, 'profile');
    await page.evaluate(async (list) => {
      await window.__game.registry.get('context').teacher.home.change((book: { lists: List[] }) => ({ ok: true, book: { ...book, lists: book.lists.map((l) => (l.id === list ? { ...l, state: 'withdrawn' } : l)) } }));
    }, list);
    expectNoErrors(errors);
  });
});
