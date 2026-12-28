// Covers ft_1_90.AC16: the piece maker from the piano's own keys, where every other key writes a note.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { call, choose, key, LOW, nav, shot } from './pianoKeys';
import { expectNoErrors, letGameRun, openGame, waitForScene } from './helpers';

const names = async (page: Page) => Object.values((await nav(page, 'editor')).on);
const editor = (page: Page) => page.evaluate(() => {
  const s = window.__game.scene.getScene('editor') as unknown as { piece: { notes: { hand: string; bar: number; start: number; step: string; octave: number; alter: number; length: string }[] }; pianoBar: number | null; keyCursor: { bar: number; start: number; hand: string } | null };
  return { notes: s.piece.notes.map((n) => `${n.step}${n.octave} ${n.bar}:${n.start} ${n.alter}`), pianoBar: s.pianoBar, cursor: s.keyCursor ? `${s.keyCursor.hand} ${s.keyCursor.bar}:${s.keyCursor.start}` : null };
});

async function openMaker(page: Page): Promise<void> {
  await page.evaluate(() => { window.__game.registry.get('context').flags.newPieceCard = true; window.__game.scene.stop('menu'); window.__game.scene.start('editor', {}); });
  await waitForScene(page, 'editor');
  await letGameRun(page, 5, 50);
}

test('ft_1_90.AC16 a tune is written, one of its notes chosen by bar and note and made sharp, and writing goes on at a chosen place', async ({ page }) => {
  test.slow();
  const errors = await openGame(page);
  await openMaker(page);
  const panel = () => page.evaluate(() => { const s = window.__game.scene.getScene('editor') as unknown as { panel: string | null; piece: { beats: number; bpm?: number; fifths: number } }; return { panel: s.panel, beats: s.piece.beats, fifths: s.piece.fifths }; });
  // the card of a new piece: its time a step on, to A (the first bar written sets it), then the tick
  expect((await panel()).panel).toBe('time');
  await call(page, 'editor');
  await letGameRun(page, 3, 50);
  await shot(page, '39-maker-card');
  expect(await names(page)).toContain('Start writing');
  await choose(page, 'editor', /^4\/4$/);
  await expect.poll(async () => Object.values((await nav(page, 'editor')).on)).toContain('3/4');
  await choose(page, 'editor', /^A$/);
  await expect.poll(async () => (await nav(page, 'editor')).open).toBe(true);
  await letGameRun(page, 3, 50);
  await choose(page, 'editor', /^Start writing$/);
  await expect.poll(async () => (await panel()).panel).toBeNull();
  await letGameRun(page, 5, 50);
  for (const midi of [60, 64]) {
    await key(page, midi);
    await page.waitForTimeout(300);
  }
  await expect.poll(async () => (await editor(page)).notes.length).toBe(2);
  const written = (await editor(page)).notes;
  await call(page, 'editor');
  await letGameRun(page, 3, 50);
  await shot(page, '40-maker');
  // neither the call nor a choice is written
  expect((await editor(page)).notes).toEqual(written);
  await choose(page, 'editor', /^1$/);
  await expect.poll(async () => (await editor(page)).pianoBar).toBe(0);
  await letGameRun(page, 3, 50);
  await shot(page, '42-maker-notes');
  await choose(page, 'editor', /E4$/);
  await expect.poll(() => names(page)).toContain('Delete');
  await choose(page, 'editor', /^=$/);
  // the marks of how it is played stand beside the signs (core_09.AC112)
  await expect.poll(() => names(page)).toEqual(expect.arrayContaining(['#', 'b', '=', 'Staccato', 'Accent']));
  await letGameRun(page, 3, 50);
  await shot(page, '44-maker-acc');
  // the lowest key goes back to the options, and again to the staff
  await key(page, LOW);
  await expect.poll(() => names(page)).toContain('Delete');
  await choose(page, 'editor', /^=$/);
  await expect.poll(() => names(page)).toContain('#');
  await choose(page, 'editor', /^#$/);
  await expect.poll(async () => (await editor(page)).notes.filter((n) => n.startsWith('E4'))).toEqual([expect.stringMatching(/ 1$/)]);
  while ((await nav(page, 'editor')).open) {
    await key(page, LOW);
    await letGameRun(page, 3, 50);
  }
  // leaving the first bar asks for the piece's time, and that is answered by a note too
  const secondBar = async () => {
    await call(page, 'editor');
    await choose(page, 'editor', /^2$/);
    await expect.poll(async () => (await editor(page)).pianoBar).toBe(1);
    await letGameRun(page, 3, 50);
    await choose(page, 'editor', /^RH 0$/);
  };
  await secondBar();
  await expect.poll(() => names(page)).toContain('This time');
  await letGameRun(page, 3, 50);
  await shot(page, '45-maker-time');
  await choose(page, 'editor', /^4\/4$/);
  await expect.poll(async () => (await nav(page, 'editor')).open).toBe(false);
  // writing goes on at a free place of the second bar
  await secondBar();
  await expect.poll(async () => (await editor(page)).cursor).toBe('RH 1:0');
  await expect.poll(async () => (await nav(page, 'editor')).open).toBe(false);
  await letGameRun(page, 3, 50);
  await key(page, 67);
  await expect.poll(async () => (await editor(page)).notes).toEqual(expect.arrayContaining([expect.stringMatching(/^G4 1:0/)]));
  // the repeat starts on the cursor's bar, the second, and asks for its last one
  await call(page, 'editor');
  await choose(page, 'editor', /^more$/i);
  await expect.poll(() => names(page)).toContain('|: :|');
  await choose(page, 'editor', /^\|: :\|$/);
  await expect.poll(() => names(page)).toEqual(expect.arrayContaining(['1', '2', '3']));
  await choose(page, 'editor', /^3$/);
  const repeats = () => page.evaluate(() => JSON.stringify((window.__game.scene.getScene('editor') as unknown as { piece: { repeats?: unknown } }).piece.repeats ?? null));
  await expect.poll(repeats).toMatch(/"startBar":1.*"endBar":2/);
  expectNoErrors(errors);
});
