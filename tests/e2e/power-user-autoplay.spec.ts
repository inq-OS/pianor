// Covers ft_1_57.AC4: a power user lets the game play a piece from the practice screen, and the results come as from real play.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, openPiece } from './helpers';

/** The practice screen's button with this label (an icon-only button keeps its label), or -1. */
const buttonLabelled = (page: Page, label: string) =>
  page.evaluate((label) => (window.__game.scene.getScene('practice').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label === label), label);

async function becomePowerUser(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const ctx = window.__game.registry.get('context');
    const id = ctx.profiles.profile.id as string;
    await ctx.profileLocks.setPassword(id, '', 'kodu', 'kodu');
    await ctx.powerUsers.setMarked(id, true);
    await ctx.powerUsers.refresh(id);
  });
}

test.describe('auto-play for a power user (ft_1_57)', () => {
  test('ft_1_57.AC4 a power user picks grade 5 on the practice screen and the game plays the piece through, kept like real play', async ({ page }) => {
    const errors = await openGame(page);
    await becomePowerUser(page);
    await openPiece(page, 'Little Steps');
    const hand = await buttonLabelled(page, 'Let the game play');
    expect(hand).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'practice', hand);
    await expect.poll(() => buttonLabelled(page, '5')).toBeGreaterThanOrEqual(0);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/autoplay-picker.png` });
    await clickButton(page, 'practice', await buttonLabelled(page, '5'));
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').autoPlay.grade()?.grade ?? null)).toBe(5);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/autoplay-playing.png` });
    // the pass is kept as one played by hand: a clean grade 5 pass earns the piece its three stars
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').profiles.recordFor('little-steps')?.bestStars ?? 0), { timeout: 45_000 }).toBe(3);
    expectNoErrors(errors);
  });

  test('ft_1_57.AC3 a player who is not a power user has no hand and cannot start the auto-player', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    expect(await buttonLabelled(page, 'Let the game play')).toBe(-1);
    await page.evaluate(() => {
      const autoPlay = window.__game.registry.get('context').autoPlay;
      autoPlay.setGrade(3);
      autoPlay.roll(2, 7);
    });
    expect(await page.evaluate(() => window.__game.registry.get('context').autoPlay.grade())).toBeNull();
    expectNoErrors(errors);
  });
});
