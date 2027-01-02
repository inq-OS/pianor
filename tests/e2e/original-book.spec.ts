// Covers ft_1_59.AC19, ft_1_59.AC17, ft_1_59.AC18, ft_1_59.AC14, ft_1_59.AC15, ft_1_59.AC9, ft_1_59.AC10, ft_1_59.AC11, ft_1_59.AC12, ft_1_59.AC13.
// The old teaching book (ft_1_59) with real presses: from the stack in the room to its title page, a chapter, a number, and
// back to the page it stands on; its three dots; its remark behind the asterisk; the next number once some are learned.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, clickButton, codeForMidi, expectNoErrors, openGame, pressButton, sceneTexts, toScoreScreen, waitForScene } from './helpers';

const NUMBER_1 = 'czerny-op599-01';

/** The room, as the menu's way back leads to it. */
async function toRoom(page: Page): Promise<void> {
  await page.evaluate(() => { (window.__game.scene.getScene('menu') as unknown as { scene: { start(k: string): void } }).scene.start('profile'); });
  await waitForScene(page, 'profile');
}

/** From a page of an old book, by way of its title page, to another book's. */
async function toBookFromPage(page: Page, name: string, id: string): Promise<void> {
  await page.keyboard.press('Home');
  await expect.poll(async () => (await book(page)).open).toBe(0);
  await toBook(page, name, id);
}

/** From an old book's title page to another one's, through the list of the stack's books, turned to its `pages` there. */
async function toBook(page: Page, name: string, id: string, pages?: number): Promise<void> {
  await press(page, 'Other old books');
  if (pages !== undefined) {
    const at = () => page.evaluate(() => (window.__game.scene.getScene('originalBook') as unknown as { stackAt: number }).stackAt);
    for (let now = await at(); now !== pages; now = await at()) {
      const to = now + Math.sign(pages - now);
      await page.keyboard.press(pages > now ? 'ArrowRight' : 'ArrowLeft');
      await expect.poll(at).toBe(to);
    }
  }
  await press(page, name);
  await expect.poll(async () => { const at = await book(page); return [at.shownBook, at.stack]; }).toEqual([id, false]);
}

/** From the room to Czerny's book, which lies in the middle of the stack. */
async function toCzerny(page: Page): Promise<void> {
  await press(page, 'Old piano books', 'profile');
  await waitForScene(page, 'originalBook');
  await toBook(page, 'Carl Czerny, Op. 599', 'czerny-op599');
}

const press = async (page: Page, label: string, scene = 'originalBook') => pressButton(page, scene, label);

type Book = { book: { id: string }; stack: boolean; open: number; standing: { next: number | null; learned: Set<number> }; numberButtons: Map<number, unknown>; moreButtons: Map<number, { screenCenter(): { x: number; y: number } }>; remarkButtons: Map<number, { screenCenter(): { x: number; y: number } }>; partButtons: Map<number, { screenCenter(): { x: number; y: number } }>; slipButtons: unknown[] };
const book = (page: Page) => page.evaluate(() => {
  const { book: { id }, stack, open, standing, numberButtons, slipButtons } = window.__game.scene.getScene('originalBook') as unknown as Book;
  return { shownBook: id, stack, open, next: standing.next, learned: [...standing.learned], numbers: [...numberButtons.keys()], slip: slipButtons.length };
});

/** Presses a number's three dots or its asterisk with the real mouse. */
async function pressAt(page: Page, map: 'moreButtons' | 'remarkButtons' | 'partButtons', number: number): Promise<void> {
  const point = await page.evaluate(({ m, n }) => {
    const c = (window.__game.scene.getScene('originalBook') as unknown as Book)[m].get(n)!.screenCenter(), canvas = document.querySelector('canvas')!, r = canvas.getBoundingClientRect();
    return { x: r.left + (c.x / canvas.width) * r.width, y: r.top + (c.y / canvas.height) * r.height };
  }, { m: map, n: number });
  await page.mouse.click(point.x, point.y);
}

test('ft_1_59.AC9 ft_1_59.AC11 the stack in the room opens the book, a chapter its numbers, a number its practice, and Back its page', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await toRoom(page);
  await toCzerny(page);
  expect(await book(page)).toMatchObject({ open: 0, next: 1, learned: [] });

  await press(page, 'First lessons');
  await expect.poll(async () => (await book(page)).open).toBe(1);
  expect((await book(page)).numbers).toContain(1);

  // Up and Down show the focus ring on the page's presses, Enter presses what it stands on
  await page.keyboard.press('ArrowDown');
  await page.evaluate(() => { const s = window.__game.scene.getScene('originalBook') as unknown as Book & { focusOn(b: unknown): void }; s.focusOn(s.numberButtons.get(1)); });
  await page.keyboard.press('Enter');
  await waitForScene(page, 'practice');
  expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: object }).startData)).toMatchObject({ chartId: NUMBER_1, learn: true });
  await expect(async () => {
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'originalBook'), null, { timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  expect((await book(page)).open).toBe(1);

  // the keyboard turns the pages, and Back leaves to the room
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await book(page)).open).toBe(0);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'profile');
  expectNoErrors(errors);
});

test('ft_1_59.AC12 a number\'s dots put it into a workset and its asterisk says the book\'s remark', async ({ page }) => {
  const errors = await openGame(page);
  await toRoom(page);
  await toCzerny(page);
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await book(page)).open).toBe(1);

  await pressAt(page, 'moreButtons', 1);
  await expect.poll(async () => (await book(page)).slip).toBe(9);
  const three = await page.evaluate(() => {
    const c = (window.__game.scene.getScene('originalBook') as unknown as { slipButtons: { screenCenter(): { x: number; y: number } }[] }).slipButtons[6]!.screenCenter(), canvas = document.querySelector('canvas')!, r = canvas.getBoundingClientRect();
    return { x: r.left + (c.x / canvas.width) * r.width, y: r.top + (c.y / canvas.height) * r.height };
  });
  await page.mouse.click(three.x, three.y);
  await expect.poll(() => page.evaluate(() => [...(window.__game.registry.get('context') as { profiles: { worksetIds(n: number): string[] } }).profiles.worksetIds(3)])).toEqual([NUMBER_1]);
  // the pin beside them, on and off again
  const pins = () => page.evaluate(() => [...(window.__game.registry.get('context') as unknown as { profiles: { pinnedPieceIds: string[] } }).profiles.pinnedPieceIds]);
  for (const held of [[NUMBER_1], []]) {
    await page.evaluate(() => { const s = window.__game.scene.getScene('originalBook') as unknown as { slipButtons: unknown[]; focusOn(b: unknown): void }; s.focusOn(s.slipButtons[3]); });
    await page.keyboard.press('Enter');
    await expect.poll(pins).toEqual(held);
    await expect.poll(async () => (await book(page)).slip).toBe(9);
  }
  // the computer keys walk the choices alone: Left from the first shown one stays among them
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  expect(await page.evaluate(() => { const s = window.__game.scene.getScene('originalBook') as unknown as { focusedButton: unknown; slipButtons: unknown[] }; return s.slipButtons.includes(s.focusedButton); })).toBe(true);
  // Esc closes the choices and stays in the book
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await book(page)).slip).toBe(0);
  expect(await activeScenes(page)).toContain('originalBook');

  // number 1's asterisk opens what it asks for (ft_1_59.AC19); one that asks for no other key says its line
  const said = await page.evaluate(() => [...(window.__game.scene.getScene('originalBook') as unknown as { book: { remarks: { number: number; moves?: number[] }[] } }).book.remarks].find((r) => !r.moves)!.number);
  await page.evaluate((number) => { (window.__game.scene.getScene('originalBook') as unknown as { scene: { restart(d: object): void } }).scene.restart({ book: 'czerny-op599', number }); }, said);
  await expect.poll(() => page.evaluate((n) => (window.__game.scene.getScene('originalBook') as unknown as { remarkButtons: Map<number, unknown> }).remarkButtons.has(n), said)).toBe(true);
  await pressAt(page, 'remarkButtons', said);
  await expect.poll(() => page.evaluate(() => JSON.stringify((window.__game.scene.getScene('originalBook') as unknown as { children: { list: unknown[] } }).children.list.map(function words(o: unknown): unknown {
    const { text, list } = o as { text?: string; list?: unknown[] };
    return [text ?? '', ...(list ?? []).map(words)];
  })))).toContain('Left hand: hold the first note');

  await page.evaluate(() => { (window.__game.scene.getScene('originalBook') as unknown as { scene: { start(k: string): void } }).scene.start('menu'); });
  await waitForScene(page, 'menu');
  const shown = (workset: number | null) => page.evaluate((n) => {
    const menu = window.__game.scene.getScene('menu') as unknown as { workset: number | null; bookPieces(): { chart: { id: string } }[] };
    menu.workset = n;
    return menu.bookPieces().map((p) => p.chart.id);
  }, workset);
  expect(await shown(3)).toContain(NUMBER_1);
  expect(await shown(null)).not.toContain(NUMBER_1);
  expectNoErrors(errors);
});

test('ft_1_59.AC10 the book opens at the next number once some are learned', async ({ page }) => {
  const errors = await openGame(page);
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context') as unknown as { profiles: { saveLearnProgress(id: string, progress: object): Promise<void> } };
    for (let n = 1; n <= 9; n++) await profiles.saveLearnProgress(`czerny-op599-0${n}`, { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], clef: 'gold', lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z' });
  });
  await toRoom(page);
  await press(page, 'Old piano books', 'profile');
  await waitForScene(page, 'originalBook');
  const now = await book(page);
  expect(now.learned).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  expect(now.next).toBe(10);
  expect(now.numbers).toContain(10);
  // from another page Enter turns to the next number first, and opens it from there
  await page.keyboard.press('Home');
  await expect.poll(async () => (await book(page)).open).toBe(0);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await book(page)).open).toBe(now.open);
  await page.keyboard.press('Enter');
  await waitForScene(page, 'practice');
  expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: { chartId: string } }).startData.chartId)).toBe('czerny-op599-10');
  expectNoErrors(errors);
});

test('ft_1_59.AC11 a learned number opens to be played, and its details, its results and the end of learning lead back to its page', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await page.evaluate(async (id) => {
    const { profiles } = window.__game.registry.get('context') as unknown as { profiles: { saveLearnProgress(id: string, progress: object): Promise<void> } };
    await profiles.saveLearnProgress(id, { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], clef: 'gold', lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z' });
  }, NUMBER_1);
  await toRoom(page);
  await press(page, 'Old piano books', 'profile');
  await waitForScene(page, 'originalBook');

  await press(page, 'Number 1');
  await waitForScene(page, 'practice');
  const started = await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: { chartId: string; learn?: boolean } }).startData);
  expect(started.chartId).toBe(NUMBER_1);
  expect(started.learn).toBeUndefined();
  // where a number just learned goes on
  await page.evaluate(() => { (window.__game.scene.getScene('practice') as unknown as { afterLearned(): void }).afterLearned(); });
  await waitForScene(page, 'originalBook');
  expect((await book(page)).open).toBe(1);

  // learned as the piece in hand it goes back where it was opened from, the map or the room (ft_1_62 rule 7)
  for (const from of ['pieceMap', 'profile'] as const) {
    await page.evaluate(({ id, learnFrom }) => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(k: string, d: object): void } }).scene.start('practice', { chartId: id, learn: true, learnFrom }); }, { id: NUMBER_1, learnFrom: from });
    await waitForScene(page, 'practice');
    await page.evaluate(() => { (window.__game.scene.getScene('practice') as unknown as { afterLearned(): void }).afterLearned(); });
    await waitForScene(page, from);
  }
  await press(page, 'Old piano books', 'profile');
  await waitForScene(page, 'originalBook');

  // the details behind the dots
  await pressAt(page, 'moreButtons', 1);
  await expect.poll(async () => (await book(page)).slip).toBe(9);
  await page.evaluate(() => { const s = window.__game.scene.getScene('originalBook') as unknown as { slipButtons: unknown[]; focusOn(b: unknown): void }; s.focusOn(s.slipButtons[0]); });
  await page.keyboard.press('Enter');
  await waitForScene(page, 'results');
  await page.keyboard.press('Escape');
  await waitForScene(page, 'originalBook');
  expect((await book(page)).open).toBe(1);

  // the score of a play
  await press(page, 'Number 1');
  await waitForScene(page, 'practice');
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as { startData: { fromSong: object }; scene: { start(k: string, d: object): void } };
    scene.scene.start('results', { chartId: 'czerny-op599-01', fromSong: scene.startData.fromSong });
  });
  await waitForScene(page, 'results');
  await press(page, 'Back to the book', 'results');
  await waitForScene(page, 'originalBook');
  expect((await book(page)).open).toBe(1);
  expectNoErrors(errors);
});

test('ft_1_59.AC13 a save from before the studies moved: each is found in its book with its medal, and in the piece book only where the player or the teacher put it', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  const id = (n: number) => `czerny-op599-0${n}`;
  await page.evaluate(async (ids) => {
    type Profiles = { profile: { id: string }; saveLearnProgress(id: string, p: object): Promise<void>; setInWorkset(n: number, id: string, on: boolean): Promise<unknown>; setPiecePinned(id: string, on: boolean): Promise<unknown>; saveCurriculum(id: string, c: object): Promise<unknown> };
    const { profiles } = window.__game.registry.get('context') as unknown as { profiles: Profiles };
    const start = { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [] };
    await profiles.saveLearnProgress(ids[0]!, { ...start, clef: 'gold', lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z' });
    await profiles.saveLearnProgress(ids[1]!, { ...start, step: 2, lastDay: '1998-11-18' });
    await profiles.setInWorkset(2, ids[2]!, true);
    await profiles.setPiecePinned(ids[3]!, true);
    await profiles.saveCurriculum(profiles.profile.id, { base: 85, calendar: [], pieces: [{ piece: ids[4]!, deadline: '2100-01-01', priority: 5 }] });
  }, [1, 2, 3, 4, 5].map(id));
  await toRoom(page);
  await clickButton(page, 'profile', 0);
  await waitForScene(page, 'menu');
  const listed = (at: 'all' | 'curriculum' | 2) => page.evaluate((where) => {
    const menu = window.__game.scene.getScene('menu') as unknown as { workset: number | null; bookmark: string; redraw(): void; shown: { chart: { id: string } }[] };
    menu.workset = typeof where === 'number' ? where : null;
    if (typeof where === 'string') menu.bookmark = where;
    menu.redraw();
    return menu.shown.map((p) => p.chart.id).filter((piece) => piece.startsWith('czerny-op599'));
  }, at);
  // the pinned one first of all, the homework one at its place; the others are in the old book
  await expect.poll(async () => (await listed('all')).sort()).toEqual([id(4), id(5)]);
  expect(await listed('curriculum')).toEqual([id(5)]);
  expect(await listed(2)).toEqual([id(3)]);

  await toRoom(page);
  await press(page, 'Old piano books', 'profile');
  await waitForScene(page, 'originalBook');
  expect(await book(page)).toMatchObject({ learned: [1], next: 2 });
  expect((await book(page)).numbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  expect(await page.evaluate((piece) => (window.__game.registry.get('context') as unknown as { profiles: { learnProgressOf(id: string): { step: number } } }).profiles.learnProgressOf(piece).step, id(2))).toBe(2);
  expectNoErrors(errors);
});

test('ft_1_59.AC14 ft_1_59.AC18 the title page leads to the list of the other books, the stack opens the one read last, and a number in parts opens them one after the other', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await toRoom(page);
  await press(page, 'Old piano books', 'profile');
  await waitForScene(page, 'originalBook');
  // the easiest one lies on top; Back on the list closes the list alone, and the keyboard picks as the mouse does
  expect((await book(page)).shownBook).toBe('beyer-op101');
  await press(page, 'Other old books');
  await expect.poll(async () => (await book(page)).stack).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await book(page)).stack).toBe(false);
  expect(await activeScenes(page)).toContain('originalBook');
  await toBook(page, 'Cornelius Gurlitt, Op. 82', 'gurlitt-op82');
  expect(await book(page)).toMatchObject({ open: 0, next: 1 });
  // Back from a book only looked at shows the list it was picked from, Back again the room; the student's own book stays on top
  const lookedAt = async () => {
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await book(page)).stack).toBe(true);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'profile');
    await press(page, 'Old piano books', 'profile');
    await waitForScene(page, 'originalBook');
  };
  await lookedAt();
  expect((await book(page)).shownBook).toBe('beyer-op101');
  // once a page of it is turned, Back goes to the room
  await toBook(page, 'Cornelius Gurlitt, Op. 82', 'gurlitt-op82');
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await book(page)).open).toBe(1);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'profile');
  await press(page, 'Old piano books', 'profile');
  await waitForScene(page, 'originalBook');
  expect((await book(page)).shownBook).toBe('beyer-op101');
  // a number played makes its book the one read last, from its details too, though the details alone do not
  await toBook(page, 'Cornelius Gurlitt, Op. 82', 'gurlitt-op82');
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await book(page)).open).toBe(1);
  await pressAt(page, 'moreButtons', 1);
  await expect.poll(async () => (await book(page)).slip).not.toBeNull();
  await page.evaluate(() => { const s = window.__game.scene.getScene('originalBook') as unknown as { slipButtons: unknown[]; focusOn(b: unknown): void }; s.focusOn(s.slipButtons[0]); });
  await page.keyboard.press('Enter');
  await waitForScene(page, 'results');
  await page.evaluate(() => { (window.__game.scene.getScene('results') as unknown as { play(): void }).play(); });
  await waitForScene(page, 'practice');
  await page.evaluate(() => { (window.__game.scene.getScene('practice') as unknown as { scene: { start(k: string, d: object): void } }).scene.start('originalBook', { book: 'gurlitt-op82', number: 1 }); });
  await waitForScene(page, 'originalBook');
  await toBookFromPage(page, 'Ferdinand Beyer, Op. 101', 'beyer-op101');
  await lookedAt();
  expect((await book(page)).shownBook).toBe('gurlitt-op82');

  const opens = () => page.evaluate(() => (window.__game.scene.getScene('originalBook') as unknown as { standing: { held: Map<number, { chart: { id: string } }> } }).standing.held.get(25)!.chart.id);
  const first = await opens();
  await page.evaluate(async (id) => {
    const { profiles } = window.__game.registry.get('context') as unknown as { profiles: { saveLearnProgress(id: string, progress: object): Promise<void> } };
    await profiles.saveLearnProgress(id, { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], clef: 'gold', lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z' });
  }, first);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'profile');
  await press(page, 'Old piano books', 'profile');
  await waitForScene(page, 'originalBook');
  expect(await opens()).toBe('gurlitt-op82-25-part2');
  expect((await book(page)).learned).toEqual([]);
  // a press on the pips under the number shows the next part, round to the learned first one, and opens nothing
  await page.evaluate(() => { (window.__game.scene.getScene('originalBook') as unknown as { turnTo(p: number): void }).turnTo(3); });
  const shows = () => page.evaluate(() => (window.__game.scene.getScene('originalBook') as unknown as { shown(n: number): { chart: { id: string } } }).shown(25).chart.id);
  for (const part of ['gurlitt-op82-25-part3', 'gurlitt-op82-25-part4', first]) {
    await pressAt(page, 'partButtons', 25);
    await expect.poll(shows).toBe(part);
  }
  expect(await activeScenes(page)).toContain('originalBook');
  // the learned part is played, not learned anew, though the number has parts left
  await press(page, 'Number 25');
  await waitForScene(page, 'practice');
  const opened = await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: { chartId: string; learn?: boolean } }).startData);
  expect(opened.chartId).toBe(first);
  expect(opened.learn).toBeUndefined();
  await page.evaluate(() => { (window.__game.scene.getScene('practice') as unknown as { scene: { start(k: string, d: object): void } }).scene.start('originalBook', { book: 'gurlitt-op82', number: 25 }); });
  await waitForScene(page, 'originalBook');
  // from a book with something learned the other one opens at its title page, where the way back is
  await page.evaluate(() => { (window.__game.scene.getScene('originalBook') as unknown as { turnTo(p: number): void }).turnTo(0); });
  await toBook(page, 'Carl Czerny, Op. 599', 'czerny-op599');
  await toBook(page, 'Cornelius Gurlitt, Op. 82', 'gurlitt-op82');
  expect((await book(page)).open).toBe(0);
  expectNoErrors(errors);
});

test('ft_1_59.AC18 ft_1_59.AC13 Beyer\'s studies left the piece book for his own, whose print names no chapters: it goes by tens', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  const listed = await page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { bookPieces(): { chart: { id: string } }[] }).bookPieces().map((p) => p.chart.id));
  expect(listed.filter((id) => id.startsWith('beyer-op101'))).toEqual([]);
  await toRoom(page);
  await press(page, 'Old piano books', 'profile');
  await waitForScene(page, 'originalBook');
  await press(page, 'Numbers 1 to 10');
  await expect.poll(async () => (await book(page)).numbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  await press(page, 'Number 3');
  await waitForScene(page, 'practice');
  expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: object }).startData)).toMatchObject({ chartId: 'beyer-op101-03', learn: true });
  expectNoErrors(errors);
});

test('ft_1_59.AC18 the list of the old books goes on over the page: turned by its corner and by the keys, open at the pages of the open book', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await toRoom(page);
  await press(page, 'Old piano books', 'profile');
  await waitForScene(page, 'originalBook');
  const at = () => page.evaluate(() => (window.__game.scene.getScene('originalBook') as unknown as { stackAt: number }).stackAt);
  await press(page, 'Other old books');
  expect(await at()).toBe(0);
  await page.keyboard.press('ArrowRight');
  await expect.poll(at).toBe(1);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(at).toBe(0);
  await press(page, 'Next');
  await expect.poll(at).toBe(1);
  await press(page, 'Robert Schumann, Op. 68');
  await expect.poll(async () => { const now = await book(page); return [now.shownBook, now.stack, now.open]; }).toEqual(['schumann-op68', false, 0]);
  await press(page, 'Other old books');
  expect(await at()).toBe(1);
  // the last pages hold the last book of the stack, in sections or tens as its print has them
  await page.keyboard.press('Escape');
  await toBook(page, 'Carl Czerny, Op. 840', 'czerny-op840', 4);
  await expect.poll(async () => { const now = await book(page); return [now.shownBook, now.stack, now.open]; }).toEqual(['czerny-op840', false, 0]);
  await press(page, 'Numbers 41 to 50');
  await expect.poll(async () => (await book(page)).numbers).toContain(50);
  await page.keyboard.press('Home');
  await toBook(page, 'Robert Schumann, Op. 68', 'schumann-op68', 1);
  await press(page, 'Other old books');
  expect(await at()).toBe(1);
  await page.keyboard.press('Escape');
  await press(page, 'For the older');
  await expect.poll(async () => (await book(page)).numbers).toContain(19);
  await press(page, 'Number 20');
  await waitForScene(page, 'practice');
  expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: object }).startData)).toMatchObject({ chartId: 'schumann-op68-20', learn: true });
  expectNoErrors(errors);
});

/** The prizes in front of the numbers on the page the old book is open at. */
const prizes = (page: Page) => page.evaluate(() => {
  const { root } = window.__game.scene.getScene('originalBook') as unknown as { root: { list: { name: string }[] } };
  return root.list.map((o) => o.name).filter((n) => n.startsWith('prize:'));
});

test('ft_1_59.AC18 ft_1_59.AC12 Bartók\'s two books are in the stack, and the second says which two numbers are one piece', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await toRoom(page);
  await press(page, 'Old piano books', 'profile');
  await waitForScene(page, 'originalBook');
  await toBook(page, 'Béla Bartók, Sz. 42 I', 'bartok-for-children-1');
  await toBook(page, 'Béla Bartók, Sz. 42 II', 'bartok-for-children-2');
  await press(page, 'Numbers 31 to 40');
  await expect.poll(async () => (await book(page)).numbers).toEqual([31, 32, 35, 36, 37, 38, 39, 40]);
  await pressAt(page, 'remarkButtons', 40);
  await expect.poll(async () => sceneTexts(page, 'originalBook')).toContain('Numbers 40 and 41 are one piece in the book');
  // a number joined to the one before says so too, not that the game lacks it
  await page.keyboard.press('ArrowRight');
  await press(page, 'Number 41');
  await expect.poll(async () => sceneTexts(page, 'originalBook')).toContain('Numbers 40 and 41 are one piece in the book');
  expect(await sceneTexts(page, 'originalBook')).not.toContain('Not in the game yet');
  expectNoErrors(errors);
});

test('ft_1_59.AC15 a number played from the old book has one prize in front of it, one never played none', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await toRoom(page);
  await toCzerny(page);
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await book(page)).open).toBe(1);
  expect(await prizes(page)).toEqual([]);

  // learned, and with more won than its clef
  await page.evaluate(async (id) => {
    const { profiles } = window.__game.registry.get('context') as unknown as { profiles: { saveLearnProgress(id: string, progress: object): Promise<void> } };
    await profiles.saveLearnProgress(id, {
      step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], clef: 'silver', lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z',
      pulse: { step: 0, streak: 0, streakMedals: [], recall: false, uneven: 0, lastDay: null, units: [], chunks: [], bpm: 100, signature: 'gold' },
      quests: { firstSight: '1998-11-18' },
    });
  }, NUMBER_1);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'profile');
  await press(page, 'Old piano books', 'profile');
  await waitForScene(page, 'originalBook');
  // and played to its end with the keys, from its row
  await press(page, 'Number 1');
  await waitForScene(page, 'practice');
  const steps = await page.evaluate((id) => {
    const { chart } = (window.__game.registry.get('context') as unknown as { pieces: { find(id: string): { chart: { notes: { tick: number; midi: number }[] } } } }).pieces.find(id);
    const at = new Map<number, number[]>();
    for (const { tick, midi } of chart.notes) at.set(tick, [...(at.get(tick) ?? []), midi]);
    return [...at].sort(([a], [b]) => a - b).map(([, midis]) => midis);
  }, NUMBER_1);
  for (const step of steps) {
    for (const midi of step) await page.keyboard.down(codeForMidi(midi));
    for (const midi of step) await page.keyboard.up(codeForMidi(midi));
  }
  await toScoreScreen(page);
  await press(page, 'Back to the book', 'results');
  await waitForScene(page, 'originalBook');
  expect((await book(page)).open).toBe(1);
  expect(await prizes(page)).toEqual(['prize:silver']);

  // a number played but not learned has the outline, unless it is the next one
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context') as unknown as { profiles: { learnProgressOf(id: string): object; saveLearnProgress(id: string, progress: object): Promise<void> } };
    for (const id of ['czerny-op599-02', 'czerny-op599-03']) await profiles.saveLearnProgress(id, { ...profiles.learnProgressOf(id), step: 1, medals: ['gold'], lastDay: '1998-11-18' });
    (window.__game.scene.getScene('originalBook') as unknown as { redraw(): void }).redraw();
  });
  await expect.poll(() => prizes(page)).toEqual(['prize:silver', 'prize:empty']);
  expectNoErrors(errors);
});

type LessonBook = { slipOf: number | string | null; slipButtons: { labelText: string }[] };
/** What the open slip offers, by the names of its presses. */
const slipNames = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('originalBook') as unknown as LessonBook).slipButtons.map((b) => b.labelText));

test('ft_1_59.AC17 a number\'s dots and the sign by the heading open its lessons, a lesson leads back to the page, and its end to a number that practises it', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await toRoom(page);
  await toCzerny(page);
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await book(page)).open).toBe(1);

  // the lessons of both pages behind the one sign; Esc closes the slip and stays on the page
  await press(page, 'Lessons for these pages');
  await expect.poll(() => slipNames(page)).toContain('Hands together');
  expect(await slipNames(page)).toContain('Note values');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await book(page)).slip).toBe(0);
  expect((await book(page)).open).toBe(1);

  // number 2's own lessons under its choices, pressed from the keyboard
  await pressAt(page, 'moreButtons', 2);
  await expect.poll(async () => (await slipNames(page)).slice(7)).toEqual(['Ledger lines', 'Hands together']);
  await page.evaluate(() => { const s = window.__game.scene.getScene('originalBook') as unknown as LessonBook & { focusOn(b: unknown): void }; s.focusOn(s.slipButtons[7]); });
  await page.keyboard.press('Enter');
  await waitForScene(page, 'lesson');
  await page.keyboard.press('Escape');
  await waitForScene(page, 'originalBook');
  expect((await book(page)).open).toBe(1);

  // at the end of the lesson opened from number 2, number 2
  await page.evaluate(() => { (window.__game.scene.getScene('originalBook') as unknown as { scene: { start(k: string, d: object): void } }).scene.start('lesson', { id: 'ledger-lines', from: { original: 'czerny-op599', number: 2 } }); });
  await waitForScene(page, 'lesson');
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('lesson') as unknown as { run: { step(): string }; redraw(): void };
    scene.run.step = () => 'done';
    scene.redraw();
  });
  await press(page, 'Practice it: Carl Czerny, Op. 599, number 2', 'lesson');
  await waitForScene(page, 'practice');
  expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: object }).startData)).toMatchObject({ chartId: 'czerny-op599-02', learn: true, fromSong: { original: 'czerny-op599', number: 2 } });
  expectNoErrors(errors);
});

test('ft_1_59.AC19 the asterisk of a number the book asks for a semitone away opens its choices, and one plays it there', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await toRoom(page);
  await toCzerny(page);
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await book(page)).open).toBe(1);
  await pressAt(page, 'remarkButtons', 1);
  await expect.poll(() => slipNames(page)).toContain('A semitone higher');
  // the first one it asks for is chosen already
  expect(await page.evaluate(() => (window.__game.scene.getScene('originalBook') as unknown as { focusedButton: { options: { label: string } } }).focusedButton.options.label)).toBe('A semitone higher');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'practice');
  const played = await page.evaluate((id) => {
    const { fullChart } = window.__game.scene.getScene('practice') as unknown as { fullChart: { title: string; keyMap: { fifths: number }[]; notes: { midi: number }[] } };
    const { chart } = (window.__game.registry.get('context') as unknown as { pieces: { find(id: string): { chart: { notes: { midi: number }[] } } } }).pieces.find(id);
    return { key: fullChart.keyMap[0]!.fifths, title: fullChart.title, away: [...new Set(fullChart.notes.map((n, i) => n.midi - chart.notes[i]!.midi))] };
  }, NUMBER_1);
  expect(played).toEqual({ key: -5, title: '▲½ Op. 599 No. 1', away: [1] });

  const title = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { fullChart: { title: string } }).fullChart.title);
  // opened only, its notes are not met; one key played, the number as written is no first sight any more
  const unseen = () => page.evaluate((id) => (window.__game.registry.get('context') as unknown as { profiles: { isUnseen(id: string): boolean } }).profiles.isUnseen(id), NUMBER_1);
  expect(await unseen()).toBe(true);
  await page.keyboard.press(codeForMidi(73));
  await expect.poll(unseen).toBe(false);

  // Analyze and back: still there
  await page.evaluate(() => { (window.__game.scene.getScene('practice') as unknown as { openAnalysis(): void }).openAnalysis(); });
  await waitForScene(page, 'analyze');
  await page.keyboard.press('Escape');
  await waitForScene(page, 'practice');
  expect(await title()).toBe('▲½ Op. 599 No. 1');

  // played to its end: a play of the number, but nothing about its bars, its topics or its first sight
  const steps = await page.evaluate(() => {
    const { fullChart } = window.__game.scene.getScene('practice') as unknown as { fullChart: { notes: { tick: number; midi: number }[] } };
    const at = new Map<number, number[]>();
    for (const { tick, midi } of fullChart.notes) at.set(tick, [...(at.get(tick) ?? []), midi]);
    return [...at].sort(([a], [b]) => a - b).map(([, midis]) => midis);
  });
  for (const step of steps) {
    for (const midi of step) await page.keyboard.down(codeForMidi(midi));
    for (const midi of step) await page.keyboard.up(codeForMidi(midi));
  }
  await toScoreScreen(page);
  const kept = await page.evaluate((id) => {
    const { profiles } = window.__game.registry.get('context') as unknown as { profiles: { recordFor(id: string): object | undefined; practiceFor(id: string): unknown[]; isUnseen(id: string): boolean; learnProgressOf(id: string): { lastDay: string | null }; profile: { sight?: { pieces?: unknown[] } } } };
    return { played: profiles.recordFor(id) !== undefined, bars: profiles.practiceFor(id).length, unseen: profiles.isUnseen(id), sights: profiles.profile.sight?.pieces?.length ?? 0, learned: profiles.learnProgressOf(id).lastDay };
  }, NUMBER_1);
  expect(kept).toEqual({ played: true, bars: 0, unseen: false, sights: 0, learned: null });
  await press(page, 'Play again', 'results');
  await waitForScene(page, 'practice');
  expect(await title()).toBe('▲½ Op. 599 No. 1');
  await page.keyboard.press('Escape');
  await waitForScene(page, 'originalBook');
  expect((await book(page)).open).toBe(1);
  expectNoErrors(errors);
});
