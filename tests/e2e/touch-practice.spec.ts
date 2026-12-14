// Covers ft_1_60.AC10, ft_1_60.AC12, ft_1_60.AC13.
// Touch over a whole piece (ft_1_60 slice 2): the mode cell's drop-down asks one touch of every note; a bar over each note shows its
// band from the start and how long its key was held once judged; the pass's score comes with the count of notes in the band.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, clickButton, expectNoErrors, openGame, openPiece, pickChoice, sceneButton } from './helpers';

type View = { playSession: { touch: string | null; staffView: { touchMarksShown: { held: number | null; verdict: string | null }[] } | null; message: string } };
const view = <T>(page: Page, read: (v: View) => T) => page.evaluate(([fn]) => (0, eval)(fn)(window.__game.scene.getScene('practice')), [read.toString()] as const) as Promise<T>;

test.describe('touch over a piece (ft_1_60)', () => {
  test('ft_1_60.AC10 the mode cell\'s drop-down asks portato of every note; the bars show the band, then each hold; the pass ends with the count', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    expect(await view(page, (v) => v.playSession.touch)).toBeNull();
    expect(await view(page, (v) => v.playSession.staffView?.touchMarksShown.length)).toBe(0);
    // the mode cell's drop-down holds the touches on its last row (ft_1_60.AC13)
    await pickChoice(page, 'practice', 'Wait', 'Portato');
    await expect.poll(() => view(page, (v) => v.playSession.touch)).toBe('portato');
    // before a key, every note has its empty bar
    const empty = await view(page, (v) => v.playSession.staffView!.touchMarksShown.map((m) => m.held));
    expect(empty.length).toBe(LITTLE_STEPS.length);
    expect(empty.every((h) => h === null)).toBe(true);
    // a press every half second, each key let go after about seven tenths of it: portato
    await page.evaluate(async (keys) => {
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
      for (const midi of keys) {
        window.__virtualDevice!.press(midi, 64);
        await wait(330);
        window.__virtualDevice!.release(midi);
        await wait(170);
      }
    }, LITTLE_STEPS);
    // the pass's score shows with the count beside the touch's sign
    await expect.poll(() => view(page, (v) => v.playSession.message)).toMatch(/^\D*\d+\/\d+$/);
    const marks = await view(page, (v) => v.playSession.staffView!.touchMarksShown);
    expect(marks.filter((m) => m.verdict === 'right').length).toBeGreaterThanOrEqual(8);
    expectNoErrors(errors);
  });
  test('ft_1_60.AC12 a piece that marks notes portato asks it of them from the start: bars over the marked notes only', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    expect(await view(page, (v) => v.playSession.touch)).toBeNull();
    // the same piece with its first four notes written portato (dots under one slur), opened as practice opens a piece
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice') as unknown as { playSession: { written: { notes: { tick: number; track: string; voice: number; articulations?: string[] }[] } }; scene: { restart(data: unknown): void } };
      const chart = structuredClone(scene.playSession.written);
      const first = chart.notes.slice(0, 4);
      chart.notes = chart.notes.map((n, i) => (i < 4 ? { ...n, articulations: ['staccato'] } : n));
      Object.assign(chart, { slurs: [{ track: first[0]!.track, voice: first[0]!.voice, startTick: first[0]!.tick, endTick: first[3]!.tick }] });
      scene.scene.restart({ chart });
    });
    await expect.poll(() => view(page, (v) => v.playSession.touch)).toBe('written');
    await expect.poll(() => view(page, (v) => v.playSession.staffView?.touchMarksShown.length)).toBe(4);
    // the switch offers the marks first, then off
    await pickChoice(page, 'practice', 'Wait', 'Off');
    await expect.poll(() => view(page, (v) => v.playSession.touch)).toBeNull();
    expect(await view(page, (v) => v.playSession.staffView?.touchMarksShown.length)).toBe(0);
    expectNoErrors(errors);
  });

  test('ft_1_60.AC13 with portato asked from the mode cell, Listen plays every note portato', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await pickChoice(page, 'practice', 'Wait', 'Portato');
    await expect.poll(() => view(page, (v) => v.playSession.touch)).toBe('portato');
    await clickButton(page, 'practice', await sceneButton(page, 'practice', 'Listen'));
    // the first two notes are quarters: the first sounds three quarters of the time to the second
    const share = () => page.evaluate(() => {
      const notes = (window.__game.scene.getScene('practice') as unknown as { listenAlong: { notes: { startMs: number; endMs: number }[] } | null }).listenAlong?.notes ?? [];
      return notes.length < 2 ? null : (notes[0]!.endMs - notes[0]!.startMs) / (notes[1]!.startMs - notes[0]!.startMs);
    });
    await expect.poll(share).not.toBeNull();
    expect(await share()).toBeCloseTo(0.75, 2);
    expectNoErrors(errors);
  });
});
