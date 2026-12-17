// Covers ft_0_11.AC4.
// The book's Drafts bookmark (ft_0_11 rule 5): a superuser alone sees it, plays a draft from it, and approves it or leaves it.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { allMenuTitles, clickButton, expectNoErrors, openGame, showMenuPageWith, waitForScene } from './helpers';

/** Makes the active player a power user (d317): their own password and the admin's mark; the book is drawn again. */
async function makePowerUser(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const ctx = window.__game.registry.get('context') as {
      profiles: { profile: { id: string } };
      profileLocks: { setPassword: (id: string, old: string, next: string, repeat: string) => Promise<string> };
      powerUsers: { setMarked: (id: string, on: boolean) => Promise<void>; refresh: (id: string) => Promise<boolean> };
    };
    const id = ctx.profiles.profile.id;
    await ctx.profileLocks.setPassword(id, '', 'kodu', 'kodu');
    await ctx.powerUsers.setMarked(id, true);
    await ctx.powerUsers.refresh(id);
    (window.__game.scene.getScene('menu') as unknown as { scene: { restart(): void } }).scene.restart();
  });
  await waitForScene(page, 'menu');
}

const marks = (page: Page) => page.evaluate(() => [...(window.__game.scene.getScene('menu').bookmarkButtons as Map<string, unknown>).keys()]);

/** Presses a button of the book (a bookmark, or a card's small button in `map`) with the real mouse. */
async function press(page: Page, map: 'bookmarkButtons' | 'pinButtons' | 'hideButtons', key: string): Promise<void> {
  const point = await page.evaluate(({ m, k }) => {
    const button = (window.__game.scene.getScene('menu')[m] as Map<string, { screenCenter(): { x: number; y: number } }>).get(k)!;
    const c = button.screenCenter();
    const canvas = document.querySelector('canvas')!;
    const r = canvas.getBoundingClientRect();
    return { x: r.left + (c.x / canvas.width) * r.width, y: r.top + (c.y / canvas.height) * r.height };
  }, { m: map, k: key });
  await page.mouse.click(point.x, point.y);
}

const decision = (page: Page, id: string) => page.evaluate((i) => (window.__game.registry.get('context') as { pieceApprovals: { decision(id: string): string | null } }).pieceApprovals.decision(i), id);

test('ft_0_11.AC4 a superuser approves a draft in the book, and leaves another as a draft', async ({ page }) => {
  const errors = await openGame(page);
  expect(await marks(page)).not.toContain('drafts');
  await makePowerUser(page);
  await expect.poll(() => marks(page)).toEqual(['all', 'own', 'curriculum', 'character', 'drafts']);

  await press(page, 'bookmarkButtons', 'drafts');
  await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('menu').bookmark as string)).toBe('drafts');
  const drafts = await allMenuTitles(page);
  expect(drafts).toEqual(expect.arrayContaining(['Grace Steps', 'Skipping Stones']));

  // Not yet: the piece stays a draft, its ✗ lit
  await showMenuPageWith(page, 'Skipping Stones');
  await press(page, 'hideButtons', 'skipping-stones');
  await expect.poll(() => decision(page, 'skipping-stones')).toBe('notYet');
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('menu').hideButtons as Map<string, { active: boolean }>).get('skipping-stones')?.active)).toBe(true);

  // Approve: every player has it at once; it stays here for this visit, its ✓ lit, and ✗ takes it back
  const status = () => page.evaluate(() => (window.__game.registry.get('context') as { pieces: { find(id: string): { status: string } | undefined } }).pieces.find('grace-steps')?.status);
  await showMenuPageWith(page, 'Grace Steps');
  await press(page, 'pinButtons', 'grace-steps');
  await expect.poll(() => decision(page, 'grace-steps')).toBe('approved');
  await expect.poll(status).toBe('approved');
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('menu').pinButtons as Map<string, { active: boolean }>).get('grace-steps')?.active)).toBe(true);
  await press(page, 'hideButtons', 'grace-steps');
  await expect.poll(() => decision(page, 'grace-steps')).toBe('notYet');
  await expect.poll(status).toBe('draft');
  await press(page, 'pinButtons', 'grace-steps');
  await expect.poll(status).toBe('approved');
  // the next visit of the book lists the drafts alone
  await page.evaluate(() => { const m = window.__game.scene.getScene('menu') as unknown as { approvedThisVisit: string[]; scene: { restart(): void } }; m.approvedThisVisit = []; m.scene.restart(); });
  await waitForScene(page, 'menu');
  await expect.poll(() => allMenuTitles(page)).not.toContain('Grace Steps');

  // a draft's card plays it, like any card
  await clickButton(page, 'menu', await showMenuPageWith(page, 'Skipping Stones'));
  await waitForScene(page, 'practice');
  expectNoErrors(errors);
});
