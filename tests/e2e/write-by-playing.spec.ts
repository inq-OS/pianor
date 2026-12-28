// Covers ft_1_02f.AC1, ft_1_02f.AC2, ft_1_02f.AC4, ft_1_02f.AC5, ft_1_02f.AC6, ft_1_02f.AC8, ft_1_02f.AC9, ft_1_02f.AC11, ft_1_02f.AC12, ft_1_02f.AC13, ft_1_02d.AC63.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { expectNoErrors, openGame, waitForScene } from './helpers';

const PREFS = 'pianor-editor/entry-prefs';

/** Opens a new piece in the piece maker, from the piece list or from the piece maker itself, and waits until that one stands. */
async function newPiece(page: Page): Promise<void> {
  await page.evaluate(() => {
    const opened = window as unknown as { __opened: boolean };
    opened.__opened = false;
    window.__game.scene.getScene('editor').events.once('create', () => { opened.__opened = true; });
    (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start('editor', {});
  });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __opened: boolean }).__opened)).toBe(true);
  await waitForScene(page, 'editor');
}

type EditorView = { entryState: { piece: { notes: unknown[] } }; history: { present: { title: string; fifths: number; bpm?: number; notes: { hand: string; bar: number; start: number; step: string; octave: number; length: string }[] }; past: unknown[] }; panel: string | null; take: unknown; takeMarkShare: number | null };
const editor = <T,>(page: Page, read: (scene: EditorView) => T) =>
  page.evaluate((body) => new Function('scene', `return (${body})(scene)`)(window.__game.scene.getScene('editor')) as T, read.toString());

test('ft_1_02f.AC8 a new piece asks its title, time, key and tempo at once, and the pin keeps it from asking', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&newcard=1');
  await newPiece(page);
  await expect.poll(() => editor(page, (s) => s.panel)).toBe('time');
  await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('editor-title');
  await page.keyboard.type('Morning walk');
  await page.keyboard.press('Enter');
  // left and right: time, pick-up, key, tempo; up steps the key a fifth; digits type the tempo
  for (const code of ['ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowRight', 'Digit9', 'Digit6']) await page.keyboard.press(code);
  const piece = await editor(page, (s) => ({ title: s.history.present.title, fifths: s.history.present.fifths, bpm: s.history.present.bpm }));
  expect(piece).toEqual({ title: 'Morning walk', fifths: 1, bpm: 96 });
  await page.keyboard.press('Enter');
  await expect.poll(() => editor(page, (s) => s.panel)).toBeNull();
  // the pin: not asked on the next new piece
  await page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { toggleAskOnNew(): void }).toggleAskOnNew());
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').askOnNew, PREFS)).toBe(false);
  await newPiece(page);
  expect(await editor(page, (s) => s.panel)).toBeNull();
  expectNoErrors(errors);
});

test('ft_1_02f.AC2 ft_1_02f.AC4 ft_1_02f.AC5 ft_1_02f.AC6 keys played in time are written on the grid as one undo step, and two silent bars end the take', async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, shortTapEighth: false, writeMode: 'played', takeGrid: 'quarter' })), PREFS);
  const errors = await openGame(page);
  await newPiece(page);
  // at 80 BPM a quarter is 750 ms: C and C3 together, D, E, then F held a half; times scheduled in the page
  await page.evaluate(() => {
    const beat = 750, from = performance.now();
    const play = (keys: number[], at: number, beats: number) => {
      const down = at * beat, up = (at + beats * 0.9) * beat;
      setTimeout(() => keys.forEach((k) => window.__virtualDevice!.press(k, 80, from + down)), down);
      setTimeout(() => keys.forEach((k) => window.__virtualDevice!.release(k, from + up)), up);
    };
    play([60, 48], 0, 1);
    play([62], 1, 1);
    play([64], 2, 1);
    play([65], 3, 2);
  });
  // the take shows what is played while it runs, with Stop in the strip
  await expect.poll(() => editor(page, (s) => s.take !== null && s.entryState.piece.notes.length >= 3 && s.history.present.notes.length === 0)).toBe(true);
  // a red dot on the write mode's cell while keys sound; in silence it empties before the take ends by itself
  expect(await editor(page, (s) => s.takeMarkShare)).toBe(1);
  await expect.poll(() => editor(page, (s) => s.takeMarkShare !== null && s.takeMarkShare < 0.7), { timeout: 15_000, intervals: [100] }).toBe(true);
  await expect.poll(() => editor(page, (s) => s.take === null), { timeout: 15_000 }).toBe(true);
  expect(await editor(page, (s) => s.takeMarkShare)).toBeNull();
  const notes = await editor(page, (s) => s.history.present.notes.map((n) => `${n.hand} ${n.bar}:${n.start} ${n.step}${n.octave} ${n.length}`));
  expect(notes).toEqual(['RH 0:0 C4 quarter', 'LH 0:0 C3 quarter', 'RH 0:480 D4 quarter', 'RH 0:960 E4 quarter', 'RH 0:1440 F4 quarter', 'RH 1:0 F4 quarter']);
  expect(await editor(page, (s) => s.history.past.length)).toBe(1);
  expectNoErrors(errors);
});

test('ft_1_02f.AC1 ft_1_02f.AC6 sound only writes nothing; editing keys wait while a take runs, and Esc ends it', async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, shortTapEighth: false, writeMode: 'off' })), PREFS);
  const errors = await openGame(page);
  await newPiece(page);
  await page.evaluate(() => {
    window.__virtualDevice!.press(60, 80);
    window.__virtualDevice!.release(60);
  });
  expect(await editor(page, (s) => s.history.present.notes.length)).toBe(0);
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, shortTapEighth: false, writeMode: 'played' })), PREFS);
  await newPiece(page);
  await page.evaluate(() => window.__virtualDevice!.press(60, 80));
  await expect.poll(() => editor(page, (s) => s.take !== null)).toBe(true);
  // an editing key while the take runs is held back: the take goes on and nothing is undone
  await page.keyboard.press('Control+KeyZ');
  await page.keyboard.press('Delete');
  expect(await editor(page, (s) => s.take !== null && s.history.past.length === 0)).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(() => editor(page, (s) => s.take === null)).toBe(true);
  expect(await editor(page, (s) => s.history.present.notes.length)).toBeGreaterThan(0);
  expect(await editor(page, (s) => s.history.past.length)).toBe(1);
  expectNoErrors(errors);
});

test('ft_1_02f.AC9 with the click off a take is silent and still written on the grid', async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, shortTapEighth: false, writeMode: 'played', takeGrid: 'quarter', takeClick: false })), PREFS);
  const errors = await openGame(page);
  await newPiece(page);
  // the click's start is counted, so a take with the click off shows none
  await page.evaluate(() => {
    const metronome = (window.__game.registry.get('context') as { audio: { metronome: { start(...a: unknown[]): void } } }).audio.metronome;
    const start = metronome.start.bind(metronome);
    (window as unknown as { clicks: number }).clicks = 0;
    metronome.start = (...a: unknown[]) => {
      (window as unknown as { clicks: number }).clicks += 1;
      start(...a);
    };
    window.__virtualDevice!.press(60, 80);
    setTimeout(() => window.__virtualDevice!.release(60), 600);
  });
  await expect.poll(() => editor(page, (s) => s.take !== null)).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(() => editor(page, (s) => s.take === null)).toBe(true);
  expect(await editor(page, (s) => s.history.present.notes.map((n) => `${n.hand} ${n.bar}:${n.start} ${n.step}${n.octave}`))).toEqual(['RH 0:0 C4']);
  expect(await page.evaluate(() => (window as unknown as { clicks: number }).clicks)).toBe(0);
  expectNoErrors(errors);
});

test('ft_1_02f.AC11 ft_1_02f.AC12 ft_1_02f.AC13 ft_1_02d.AC63 a selected bar is played again at half the tempo, keys played on past it write nothing, and empty bars go in by the bubble', async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, shortTapEighth: false, writeMode: 'played', takeGrid: 'quarter', takePercent: 50 })), PREFS);
  const errors = await openGame(page);
  await newPiece(page);
  // three bars of a whole C over a whole C3 at a quick 240, so a bar at half the tempo lasts two seconds
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('editor') as unknown as { piece: { notes: unknown[] }; change(piece: unknown): void; barSel: unknown; refreshStaff(): void };
    const notes = [0, 1, 2].flatMap((bar) => [{ hand: 'RH', bar, start: 0, length: 'whole', step: 'C', octave: 4, alter: 0 }, { hand: 'LH', bar, start: 0, length: 'whole', step: 'C', octave: 3, alter: 0 }]);
    scene.change({ ...scene.piece, bpm: 240, notes });
    scene.barSel = { from: 1, to: 1 };
    scene.refreshStaff();
  });
  // the bars show that a key would write them again
  expect(await page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { punchArmed(): boolean }).punchArmed())).toBe(true);
  const before = await editor(page, (s) => s.history.past.length);
  await page.evaluate(() => {
    const beat = 500, from = performance.now();
    [67, 69, 71, 72, 74].forEach((midi, i) => {
      const down = i * beat, up = (i + 0.9) * beat;
      setTimeout(() => window.__virtualDevice!.press(midi, 80, from + down), down);
      setTimeout(() => window.__virtualDevice!.release(midi, from + up), up);
    });
  });
  await expect.poll(() => editor(page, (s) => s.take !== null)).toBe(true);
  await expect.poll(() => editor(page, (s) => s.take === null), { timeout: 15_000 }).toBe(true);
  // the fifth key falls after the bar: it starts no new take
  await page.waitForTimeout(700);
  expect(await editor(page, (s) => s.take)).toBeNull();
  const notes = () => editor(page, (s) => s.history.present.notes.map((n) => `${n.hand} ${n.bar}:${n.start} ${n.step}${n.octave} ${n.length}`));
  expect(await notes()).toEqual([
    'RH 0:0 C4 whole', 'LH 0:0 C3 whole', 'RH 1:0 G4 quarter', 'LH 1:0 C3 whole', 'RH 1:480 A4 quarter', 'RH 1:960 B4 quarter', 'RH 1:1440 C5 quarter', 'RH 2:0 C4 whole', 'LH 2:0 C3 whole',
  ]);
  expect(await editor(page, (s) => s.history.past.length)).toBe(before + 1);
  expect(await editor(page, (s) => s.history.present.bpm)).toBe(240);
  // the bubble of the selected bar puts an empty bar in before it: the first choice of what is done to bars
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('editor') as unknown as { noteOptions(): ({ menu?: { items(): { onPick(): void }[] } } | null)[] };
    scene.noteOptions()[5]!.menu!.items()[0]!.onPick();
  });
  expect((await notes()).filter((n) => n.includes('RH')).map((n) => n.split(':')[0])).toEqual(['RH 0', 'RH 2', 'RH 2', 'RH 2', 'RH 2', 'RH 3']);
  expectNoErrors(errors);
});
