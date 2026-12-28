// Covers ft_1_59.AC5, ft_1_02c.AC1, ft_1_02c.AC5, ft_1_02c.AC7, ft_1_02c.AC9, ft_1_65.AC4, core_06.AC4, core_06.AC8, ft_1_36.AC13, ft_1_02b.AC9.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { emptyPiece, placeNote, type EditorPiece } from '../../src/core/editor/model';
import { allMenuTitles, addPlayer, bookTool, clickButton, expectNoErrors, goToMainMenu, letteredTexts, menuButton, openCardChoices, openGame, pickProfile, sceneButton, sceneTexts, showMenuPageWith, waitForScene, playerName } from './helpers';

const PIECE = 'Cave Rumble';

/** The index of the button with this label in the scene shown now, or -1. */
const buttonIndex = (page: Page, scene: string, label: string) =>
  page.evaluate(
    ([key, text]) => (window.__game.scene.getScene(key!).buttons as { objects: { text?: string }[] }[]).findIndex((b) => b.objects.some((o) => o.text === text)),
    [scene, label],
  );

const hidden = (page: Page) => page.evaluate(() => [...window.__game.registry.get('context').profiles.hiddenPieces] as string[]);

/** Turns the cabinet to the page with the drawer `label`. */
async function turnToDrawer(page: Page, label: string): Promise<void> {
  // the drawer may stand on a page before this one: turn back to the first page, then on
  for (const way of ['Previous', 'Next']) {
    for (let turn = 0; turn < 200 && (await buttonIndex(page, 'pieces', label)) < 0; turn++) {
      const button = await buttonIndex(page, 'pieces', way);
      // on the first page Previous is drawn but pressing it does nothing, and so is Next on the last
      if (button < 0 || (await page.evaluate((i) => (window.__game.scene.getScene('pieces').buttons[i] as { disabled: boolean }).disabled, button))) break;
      await clickButton(page, 'pieces', button);
    }
  }
}

/**
 * Open the catalogue's drawer that holds this piece (ft_1_02c.AC7): turn the cabinet's pages to it, click its front, and
 * return the button index of the piece's index card in the open drawer.
 */
async function openDrawerWith(page: Page, title: string): Promise<number> {
  const drawer = await page.evaluate((t) => (window.__game.scene.getScene('pieces') as unknown as { drawerOf(title: string): { label: string; index: number } | null }).drawerOf(t), title);
  expect(drawer, `"${title}" is in a drawer of the catalogue`).not.toBeNull();
  await turnToDrawer(page, drawer!.label);
  await clickButton(page, 'pieces', await buttonIndex(page, 'pieces', drawer!.label));
  await expect.poll(() => buttonIndex(page, 'pieces', title)).toBeGreaterThanOrEqual(0);
  return buttonIndex(page, 'pieces', title);
}

async function openPieces(page: Page): Promise<void> {
  await clickButton(page, 'menu', await menuButton(page, 'Settings'));
  await waitForScene(page, 'settings');
  await clickButton(page, 'settings', await buttonIndex(page, 'settings', 'Choose pieces'));
  await waitForScene(page, 'pieces');
}

async function leavePieces(page: Page): Promise<void> {
  await page.keyboard.press('Escape'); // closes the open drawer: the cabinet is shown again
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('pieces') as unknown as { open: number | null }).open)).toBeNull();
  await clickButton(page, 'pieces', await buttonIndex(page, 'pieces', 'Back'));
  await waitForScene(page, 'settings');
  await clickButton(page, 'settings', await buttonIndex(page, 'settings', 'Back'));
  await waitForScene(page, 'menu');
}

test.describe('turning pieces on and off', () => {
  test('a piece turned off leaves the menu, survives a reload, belongs to one player and comes back when turned on', async ({ page }) => {
    test.slow(); // the game loads twice
    const errors = await openGame(page);
    const all = await allMenuTitles(page);
    expect(all).toContain(PIECE);

    await openPieces(page);
    expect(await sceneTexts(page, 'pieces')).toEqual(expect.arrayContaining(['Pieces']));
    // the drawers' labels are sharp text (d338), not display lettering
    expect((await sceneTexts(page, 'pieces')).filter((text) => /^A[a-z]{0,2}(-A[a-z]{0,2})?$/.test(text))).not.toEqual([]); // A, or Al, or Al-An as the book grows
    expect(await letteredTexts(page, 'pieces')).toEqual([]);
    const card = await openDrawerWith(page, PIECE);
    // and the piece's title on its index card, sharp too
    expect(await sceneTexts(page, 'pieces')).toContain(PIECE);
    expect(await letteredTexts(page, 'pieces')).toEqual([]);
    expect(await sceneTexts(page, 'pieces')).toContain('On');
    await clickButton(page, 'pieces', card);
    await expect.poll(async () => (await hidden(page)).length).toBe(1);
    await leavePieces(page);

    expect(await allMenuTitles(page)).toEqual(all.filter((title) => title !== PIECE));

    // a reload keeps it off
    await openGame(page);
    expect(await hidden(page)).toHaveLength(1);
    expect(await allMenuTitles(page)).toEqual(all.filter((title) => title !== PIECE));

    // another player still has every piece, and the first player's choice is still there when switching back
    await goToMainMenu(page);
    await addPlayer(page, 'KAI');
    await expect.poll(() => playerName(page)).toBe('KAI');
    await clickButton(page, 'profile', 0); // the piano: the piece list
    await waitForScene(page, 'menu');
    expect(await hidden(page)).toEqual([]);
    expect(await allMenuTitles(page)).toEqual(all);
    await goToMainMenu(page);
    await pickProfile(page, 'TUVI');
    await expect.poll(() => playerName(page)).toBe('TUVI');
    await waitForScene(page, 'menu');
    // the player's name changes before the menu has redrawn, so the list is polled; turning through all its pages once can
    // take longer than the usual wait on a slow machine
    await expect.poll(() => allMenuTitles(page), { timeout: 60_000 }).toEqual(all.filter((title) => title !== PIECE));

    // the list still shows the piece (as off), and turning it on puts it back in the menu
    await openPieces(page);
    const again = await openDrawerWith(page, PIECE);
    expect(await sceneTexts(page, 'pieces')).toContain('Off');
    await clickButton(page, 'pieces', again);
    await expect.poll(() => hidden(page)).toEqual([]);
    await leavePieces(page);
    expect(await allMenuTitles(page)).toEqual(all);
    expectNoErrors(errors);
  });
});

test.describe('taking a piece out of the book (ft_1_02c.AC9) and the card\'s buttons (ft_1_65.AC4)', () => {
  test('ft_1_02c.AC9 a piece taken out of the book shows as off in All pieces, which the book opens; a tap puts it back and Back returns to the book', async ({ page }) => {
    const errors = await openGame(page);
    const all = await allMenuTitles(page);
    // taken out of the whole book (the drawers' switch; the book's own button only works the worksets, ft_1_65)
    await page.evaluate(async () => {
      await (window.__game.registry.get('context') as { profiles: { setPieceOn(id: string, on: boolean): Promise<unknown> } }).profiles.setPieceOn('cave-rumble', false);
      (window.__game.scene.getScene('menu') as unknown as { redraw(): void }).redraw();
    });
    await expect.poll(() => hidden(page)).toEqual(['cave-rumble']);
    expect(await allMenuTitles(page)).toEqual(all.filter((title) => title !== PIECE));

    // the book's strip opens every piece; the hidden one is put back, and Back goes to the book
    await clickButton(page, 'menu', await bookTool(page, 'All pieces'));
    await waitForScene(page, 'pieces');
    const card = await openDrawerWith(page, PIECE);
    expect(await sceneTexts(page, 'pieces')).toContain('Off');
    await clickButton(page, 'pieces', card);
    await expect.poll(() => hidden(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await clickButton(page, 'pieces', await buttonIndex(page, 'pieces', 'Back'));
    await waitForScene(page, 'menu');
    expect(await allMenuTitles(page)).toEqual(all);
    expectNoErrors(errors);
  });

  test("ft_1_65.AC4 ft_1_12.AC18 a card has one small button; it opens P, the pin and 1, 2, 3 in that order on both pages, and Esc closes them", async ({ page }) => {
    const errors = await openGame(page);
    type Small = Map<unknown, { rect: { x: number; width: number } }>;
    const seen = () => page.evaluate(() => {
      const menu = window.__game.scene.getScene('menu') as unknown as Record<'partsButtons' | 'pinButtons' | 'hideButtons' | 'worksetChoices', Small> & { px: { width: number } };
      const box = (kind: string, map: Small) => [...map].map(([key, b]) => ({ kind: kind === 'set' ? String(key) : kind, x: b.rect.x, end: b.rect.x + b.rect.width }));
      return {
        width: menu.px.width, dots: [...menu.hideButtons].map(([id, b]) => ({ id: String(id), x: b.rect.x, end: b.rect.x + b.rect.width })),
        choices: [...box('P', menu.partsButtons), ...box('pin', menu.pinButtons), ...box('set', menu.worksetChoices)].sort((a, b) => a.x - b.x),
      };
    });
    const rest = await seen();
    expect(rest.choices).toEqual([]);
    const left = rest.dots.filter((d) => d.x < rest.width / 2), right = rest.dots.filter((d) => d.x > rest.width / 2);
    // the first card of each page that has parts
    const withParts = await page.evaluate(() => {
      const menu = window.__game.scene.getScene('menu') as unknown as { slots: { id: string }[]; shown: { chart: { id: string } }[]; hasParts(piece: unknown): boolean };
      return menu.slots.map((s) => s.id).filter((id) => menu.hasParts(menu.shown.find((p) => p.chart.id === id)));
    });
    for (const dots of [left, right].map((on) => on.find((d) => withParts.includes(d.id))!)) {
      await openCardChoices(page, dots.id);
      const { choices } = await seen();
      expect(choices.map((c) => c.kind)).toEqual(['P', 'pin', '1', '2', '3']);
      // beside the three dots, toward the spine, on their own page
      if (dots.x < rest.width / 2) {
        expect(choices[0]!.x).toBeGreaterThan(dots.end);
        expect(choices.at(-1)!.end).toBeLessThan(rest.width / 2);
      } else {
        expect(choices.at(-1)!.end).toBeLessThan(dots.x);
        expect(choices[0]!.x).toBeGreaterThan(rest.width / 2);
      }
      await page.keyboard.press('Escape');
      await expect.poll(async () => (await seen()).choices).toEqual([]);
    }
    // a page turned closes them too, and so does the pin, whose piece goes to the first page
    const openFor = () => page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { setsOpenFor: string | null }).setsOpenFor);
    await openCardChoices(page, left[0]!.id);
    await page.keyboard.press('PageDown'); // the first press takes the focus to a piece
    await page.keyboard.press('PageDown');
    await expect.poll(openFor).toBeNull();
    const { dots } = await seen();
    await openCardChoices(page, dots[0]!.id);
    await page.evaluate((id) => (window.__game.scene.getScene('menu') as unknown as { pinButtons: Map<string, { options: { onClick(): void } }> }).pinButtons.get(id)!.options.onClick(), dots[0]!.id);
    await expect.poll(() => page.evaluate(() => (window.__game.registry.get('context') as { profiles: { pinnedPieceIds: string[] } }).profiles.pinnedPieceIds)).toEqual([dots[0]!.id]);
    expect(await openFor()).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_02c a long title is cut at the small buttons\' outer edge on both pages, never running on to the page\'s edge', async ({ page }) => {
    const errors = await openGame(page);
    // each card's title as drawn, and the outer edge of its hide button, the card's outermost small button
    const cards = await page.evaluate(() => {
      type Box = { x: number; y: number; width: number; height: number };
      type Button = { rect: Box; objects: { x: number; width: number; visible: boolean; text?: string }[]; options: { look?: string; label: string } };
      const menu = window.__game.scene.getScene('menu') as unknown as { hideButtons: Map<string, Button>; buttons: Button[]; px: { width: number } };
      return [...menu.hideButtons.values()].map((hide) => {
        const left = hide.rect.x < menu.px.width / 2;
        // the title stands on the line above the small buttons, on the same page
        const title = menu.buttons.find((b) => b.options.look === 'ink' && b.rect.y < hide.rect.y && hide.rect.y - b.rect.y < 30 && (b.rect.x < menu.px.width / 2) === left)!;
        const text = title.objects.find((o) => o.text !== undefined && o.visible)!;
        return { left, label: title.options.label, textLeft: text.x, textRight: text.x + text.width, hideLeft: hide.rect.x, hideRight: hide.rect.x + hide.rect.width };
      });
    });
    expect(cards.length).toBeGreaterThan(0);
    for (const c of cards) {
      if (c.left) expect(c.textLeft, c.label).toBeGreaterThanOrEqual(c.hideLeft);
      else expect(c.textRight, c.label).toBeLessThanOrEqual(c.hideRight);
    }
    expectNoErrors(errors);
  });
});

test.describe('the parts of a piece from the song list (core_06)', () => {
  /** Click a card's parts button ("P") with the real mouse, at its on-screen position; null when the card has none. */
  const partsButtonPoint = (page: Page, chartId: string) => page.evaluate((id) => {
    const button = window.__game.scene.getScene('menu').partsButtons.get(id) as { screenCenter(): { x: number; y: number } } | undefined;
    if (!button) return null;
    const c = button.screenCenter();
    const canvas = document.querySelector('canvas')!;
    const r = canvas.getBoundingClientRect();
    return { x: r.left + (c.x / canvas.width) * r.width, y: r.top + (c.y / canvas.height) * r.height };
  }, chartId);
  const practising = (page: Page) => page.evaluate(() => window.__game.scene.getScene('practice').chart.id as string);

  test('core_06.AC4 core_06.AC8 ft_1_36.AC13 a tap on a piece plays it at once; the P button of a piece with parts opens the song page with the whole piece first and then its parts, and a part\'s play button practises its bars', async ({ page }) => {
    const errors = await openGame(page);
    // a piece with parts: its card plays the whole piece at once (AX-3 provisional in MenuScene: the parts are behind P)
    await clickButton(page, 'menu', await showMenuPageWith(page, 'Au Clair de la Lune'));
    await waitForScene(page, 'practice');
    expect(await practising(page)).toBe('au-clair-de-la-lune');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'menu');
    // its P button opens the song page with the piece at its root: the whole piece first, then one row per part with its bars
    await showMenuPageWith(page, 'Au Clair de la Lune');
    await openCardChoices(page, 'au-clair-de-la-lune');
    const point = await partsButtonPoint(page, 'au-clair-de-la-lune');
    expect(point, 'a piece with parts has a P button').not.toBeNull();
    await page.mouse.click(point!.x, point!.y);
    await waitForScene(page, 'song');
    const parts = await page.evaluate(() => (window.__game.registry.get('context').pieces.find('au-clair-de-la-lune').chart.phrases as { name: string; startBar: number; endBar: number }[]).map((p) => ({ ...p })));
    expect(parts.length).toBeGreaterThan(0);
    const rows = await page.evaluate(() => (window.__game.scene.getScene('song').buttons as { options: { label: string; align?: string } }[]).filter((b) => b.options.align === 'left').map((b) => b.options.label));
    expect(rows[0]).toBe('Au Clair de la Lune');
    expect(rows.length).toBe(parts.length + 1);
    expect(rows[1]).toBe(`1 ${parts[0]!.name}`);
    expect(await sceneTexts(page, 'song')).toContain(`${parts[0]!.startBar + 1}-${parts[0]!.endBar + 1}`);
    // a part never played has no gold star; after a full play of its bars, all right first time, it has five (core_06.AC8)
    const goldStars = (at: number) => page.evaluate((at) => {
      const scene = window.__game.scene.getScene('song') as unknown as { rowRects: Map<string, { top: number; depth?: number }>; root: { list: { name: string; y: number }[] } };
      const { top } = [...scene.rowRects.values()][at]!;
      return scene.root.list.filter((o) => o.name === 'partStar:full' && o.y > top && o.y < top + 40).length;
    }, at);
    expect(await goldStars(1)).toBe(0);
    await page.evaluate(async ({ first, last }) => {
      const bars = Array.from({ length: last - first + 1 }, (_, i) => ({
        at: '2000-01-01T10:00:00.000Z', pieceId: 'au-clair-de-la-lune', bar: first + i, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: { first, last }, misses: [],
      }));
      await window.__game.registry.get('context').profiles.recordBarPlays(bars);
      (window.__game.scene.getScene('song') as unknown as { redraw(): void }).redraw();
    }, { first: parts[0]!.startBar, last: parts[0]!.endBar });
    expect(await goldStars(1)).toBe(5);
    await page.screenshot({ path: 'test-results/part-stars.png' });
    // a part's row, chosen, has a play button that practises that part's bars as a section
    await page.evaluate((i) => (window.__game.scene.getScene('song') as unknown as { items: ({ row: { id: string } } | null)[]; pressRow(id: string): void }).pressRow((window.__game.scene.getScene('song') as unknown as { items: ({ row: { id: string } } | null)[] }).items[i]!.row.id), 1);
    await expect.poll(() => sceneButton(page, 'song', `Play ${parts[0]!.name}`)).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'song', await sceneButton(page, 'song', `Play ${parts[0]!.name}`));
    await waitForScene(page, 'practice');
    expect(await practising(page)).toBe(`au-clair-de-la-lune#bars-${parts[0]!.startBar + 1}-${parts[0]!.endBar + 1}`);
    expectNoErrors(errors);
  });
});

test.describe('deleting an own piece (ft_1_02b.AC9)', () => {
  const TITLE = 'Zebra Walk';
  function ownPiece(): EditorPiece {
    let piece = emptyPiece({ title: TITLE, hands: 'RH', beats: 4, bars: 2 });
    for (const [bar, start, step] of [[0, 0, 'C'], [0, 480, 'D'], [1, 0, 'E']] as const) {
      const edit = placeNote(piece, { hand: 'RH', bar, start, length: 'quarter', step, octave: 4 });
      if (!edit.ok) throw new Error(edit.reason);
      piece = edit.piece;
    }
    return piece;
  }
  const saveOwn = (page: Page) => page.evaluate((piece) => window.__game.registry.get('context').ownPieces.save(piece, { author: 'TEST' }), ownPiece());
  const isOwn = (page: Page) => page.evaluate(() => window.__game.registry.get('context').ownPieces.list().some((r: { piece: { title: string } }) => r.piece.title === 'Zebra Walk'));

  test('only a superuser sees the bin; bin, tick deletes, Undo brings the piece back', async ({ page }) => {
    const errors = await openGame(page);
    await saveOwn(page);
    await openPieces(page);
    // the numbers of a teaching book are whole on their drawers' small plates (ft_1_02c.AC7)
    const books = await page.evaluate(() => {
      const labels = (window.__game.scene.getScene('pieces') as unknown as { drawers(): { label: string }[] }).drawers().map((d) => d.label);
      return ['Be ', 'Cz '].map((book) => labels.filter((l) => l.startsWith(book)).sort((x, y) => y.length - x.length)[0]!);
    });
    for (const label of books) {
      await turnToDrawer(page, label);
      expect(await sceneTexts(page, 'pieces')).toContain(label);
    }
    await openDrawerWith(page, TITLE);
    // an ordinary player has no bin: the card's tap only turns the piece on or off
    expect(await buttonIndex(page, 'pieces', 'Delete')).toBe(-1);
    await page.evaluate(async () => {
      const ctx = window.__game.registry.get('context');
      const id = ctx.profiles.profile.id;
      await ctx.profileLocks.setPassword(id, '', 'kodu', 'kodu');
      await ctx.powerUsers.setMarked(id, true);
      await ctx.powerUsers.refresh(id);
    });
    await page.evaluate(() => { (window.__game.scene.getScene('pieces') as unknown as { scene: { restart(): void } }).scene.restart(); });
    await waitForScene(page, 'pieces');
    await openDrawerWith(page, TITLE);
    await expect.poll(() => buttonIndex(page, 'pieces', 'Delete')).toBeGreaterThanOrEqual(0);
    // the bin only asks; No leaves the piece
    await clickButton(page, 'pieces', await buttonIndex(page, 'pieces', 'Delete'));
    await expect.poll(() => buttonIndex(page, 'pieces', 'Yes')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'pieces', await buttonIndex(page, 'pieces', 'No'));
    expect(await isOwn(page)).toBe(true);
    // Yes deletes it, and the notice offers Undo
    await clickButton(page, 'pieces', await buttonIndex(page, 'pieces', 'Delete'));
    await expect.poll(() => buttonIndex(page, 'pieces', 'Yes')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'pieces', await buttonIndex(page, 'pieces', 'Yes'));
    await expect.poll(() => isOwn(page)).toBe(false);
    await expect.poll(() => buttonIndex(page, 'pieces', 'Undo')).toBeGreaterThanOrEqual(0);
    // Undo stays until the screen is left, even after another tap changes the notice line
    await openDrawerWith(page, PIECE);
    await expect.poll(() => buttonIndex(page, 'pieces', 'Undo')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'pieces', await buttonIndex(page, 'pieces', 'Undo'));
    await expect.poll(() => isOwn(page)).toBe(true);
    expectNoErrors(errors);
  });
});

test('ft_1_59.AC5 a study of an old teaching book, pinned, stands in the piece book with its sign, and opens to be played', async ({ page }) => {
  const errors = await openGame(page);
  const studies = async () => (await allMenuTitles(page)).filter((title) => /^(Beyer|Czerny), Op\./.test(title));
  // a book on the shelf has its own studies (ft_1_59.AC13)
  expect(await studies()).toEqual([]);
  await page.evaluate(async () => {
    await (window.__game.registry.get('context') as unknown as { profiles: { setPiecePinned(id: string, on: boolean): Promise<unknown> } }).profiles.setPiecePinned('beyer-op101-03', true);
    (window.__game.scene.getScene('menu') as unknown as { redraw(): void }).redraw();
  });
  await expect.poll(studies).toEqual(['Beyer, Op. 101 No. 3']);

  const index = await showMenuPageWith(page, 'Beyer, Op. 101 No. 3');
  const signs = () => page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { root: { getAll(key: string, value: string): unknown[] } }).root.getAll('name', 'studySign').length);
  expect(await signs()).toBeGreaterThan(0);
  await clickButton(page, 'menu', index);
  await waitForScene(page, 'practice');
  expectNoErrors(errors);
});
