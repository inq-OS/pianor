// Covers ft_1_60.AC10.
// Touch over a whole piece (ft_1_60 slice 2): practice's bubble asks one touch of every note; a bar over each note shows its
// band from the start and how long its key was held once judged; the pass's score comes with the count of notes in the band.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, expectNoErrors, openGame, openPiece, pressInBubble } from './helpers';

type View = { playSession: { touch: string | null; staffView: { touchMarksShown: { held: number | null; verdict: string | null }[] } | null; message: string } };
const view = <T>(page: Page, read: (v: View) => T) => page.evaluate(([fn]) => (0, eval)(fn)(window.__game.scene.getScene('practice')), [read.toString()] as const) as Promise<T>;

test.describe('touch over a piece (ft_1_60)', () => {
  test('ft_1_60.AC10 the bubble asks portato of every note; the bars show the band, then each hold; the pass ends with the count', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    expect(await view(page, (v) => v.playSession.touch)).toBeNull();
    expect(await view(page, (v) => v.playSession.staffView?.touchMarksShown.length)).toBe(0);
    await pressInBubble(page, 'practice', 'Touch');
    await expect.poll(() => view(page, (v) => v.playSession.touch)).toBe('portato');
    // before a key, every note has its empty bar
    const empty = await view(page, (v) => v.playSession.staffView!.touchMarksShown.map((m) => m.held));
    expect(empty.length).toBe(LITTLE_STEPS.length);
    expect(empty.every((h) => h === null)).toBe(true);
    await page.keyboard.press('Escape');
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
});
