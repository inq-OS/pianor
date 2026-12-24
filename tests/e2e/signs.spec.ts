// Covers core_09.AC84.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { expectNoErrors, openGame, openPiece, playWithVirtualPiano, results, toScoreScreen } from './helpers';

/** `tests/fixtures/e2e/pieces/sign-sampler`: one bar for each group of signs (synthetic, made for these tests). */
const PIECE = 'Sign Sampler';

const touchSigns = (page: Page) =>
  page.evaluate(() => {
    const view = window.__game.scene.getScene('practice').playSession.staffView;
    const plain = (m: { note: number; kind: string }) => `${m.note} ${m.kind}`;
    return {
      layout: (view.layout.articulations as { note: number; kind: string; system: number }[]).filter((m) => view.onPage(m.system)).map(plain),
      drawn: (view.articulationsShown as { note: number; kind: string }[]).map(plain),
    };
  });

test.describe('signs on the staff (core_09)', () => {
  test('(core_09.AC84) a tenuto, a wedge and a marcato are drawn where the layout put them, and the piece plays to its end', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, PIECE);
    const marks = await touchSigns(page);
    expect(marks.drawn).toEqual(marks.layout);
    expect(new Set(marks.drawn.map((m) => m.split(' ')[1]))).toEqual(new Set(['tenuto', 'staccatissimo', 'staccato', 'marcato', 'accent', 'fermata']));
    await playWithVirtualPiano(page, [64, 65, 67, 69, 72, 74, 71, 76, 64, 67, 65, 74, 67, 72, 64, 72]);
    await toScoreScreen(page);
    expect(await results(page)).toMatchObject({ notes: 16, mistakes: 0 });
    expectNoErrors(errors);
  });
});
