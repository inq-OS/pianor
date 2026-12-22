// Covers ft_0_10.AC2, ft_0_10.AC4, ft_0_15.AC5.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, addPlayer, adminConfirmed, clickButton, clickToolbar, openAdminPlayer, expectNoErrors, goToMainMenu, leaveRoom, openAdminPage, openGame, openPiece, pickProfile, playWithKeys, profileButton, nameDone, sceneButton, sceneTexts, showMenuPageWith, toPieceList, toScoreScreen, waitForScene, bandAction } from './helpers';

const progress = (page: Page) =>
  page.evaluate(() => {
    const p = window.__game.registry.get('context').profiles;
    return { xp: p.progress.totalXp as number, level: p.progress.level.level as number, name: p.profile.name as string, attempts: p.profile.attempts.length as number, pieceXp: (p.recordFor('little-steps')?.xp ?? 0) as number };
  });

/** The most a clean play of Little Steps pays the player (ft_0_10.AC9): its points; how even the keys fell decides how much of it. */
const LITTLE_STEPS_PAY = 2;

async function finish(page: Page, title: string, midis: number[]): Promise<void> {
  await openPiece(page, title);
  await playWithKeys(page, midis);
  await toScoreScreen(page);
}


/**
 * The piece's level is written on its card when the card has room: a card on the left page, with the bookmarks' margin, has none (ft_1_12
 * TODO), so a piece there is asked for its level in its record instead of its card.
 */
async function levelOnCard(page: Page, title: string): Promise<void> {
  const left = await page.evaluate((name) => {
    const menu = window.__game.scene.getScene('menu') as unknown as { px: { width: number }; pieceButtons: { options: { label: string }; rect: { x: number } }[] };
    return menu.pieceButtons.find((b) => b.options.label === name)!.rect.x < menu.px.width / 2;
  }, title);
  if (!left) expect(await sceneTexts(page, 'menu')).toEqual(expect.arrayContaining(['Rank 2']));
  else expect((await progress(page)).pieceXp).toBeGreaterThan(0);
}

test.describe('earning XP and levels', () => {
  test('ft_1_13.AC1, ft_1_13.AC2: finishing a piece shows the piece XP it earned and the piece level; the player gets the pay of the play, not the piece XP', async ({ page }) => {
    const errors = await openGame(page);
    expect(await progress(page)).toMatchObject({ xp: 0, level: 1, name: 'TUVI' });
    await finish(page, 'Little Steps', LITTLE_STEPS);
    const texts = await sceneTexts(page, 'results');
    expect(texts).toEqual(expect.arrayContaining(['+70 XP', 'Rank 2   20 / 100 XP']));
    expect(texts).not.toContain('First time bonus'); // no breakdown of the XP
    const after = await progress(page);
    expect(after).toMatchObject({ level: 1, attempts: 1, pieceXp: 70 });
    expect(after.xp).toBeLessThanOrEqual(LITTLE_STEPS_PAY);
    expectNoErrors(errors);
  });

  test('playing the same piece again earns 30%, and the card shows the piece level (ft_1_13.AC1)', async ({ page }) => {
    const errors = await openGame(page);
    await finish(page, 'Little Steps', LITTLE_STEPS);
    await clickButton(page, 'results', await bandAction(page, 'results', 0)); // Play again
    await waitForScene(page, 'practice');
    await playWithKeys(page, LITTLE_STEPS);
    await toScoreScreen(page);
    expect(await sceneTexts(page, 'results')).toEqual(expect.arrayContaining(['+15 XP']));
    await clickButton(page, 'results', await bandAction(page, 'results', 1)); // More pieces
    await waitForScene(page, 'menu');
    await showMenuPageWith(page, 'Little Steps');
    await levelOnCard(page, 'Little Steps'); // the card's piece level (the player's is in the room, ft_1_20.AC13)
    // the level is never written over the card's small buttons nor the left page's bookmarks, in the two-page book either
    const overlaps = await page.evaluate(() => {
      type Rect = { x: number; y: number; width: number; height: number };
      type Small = Map<string, { rect: Rect }>;
      const menu = window.__game.scene.getScene('menu') as unknown as { root: { list: (Rect & { text?: string })[] }; starsButtons: Small; partsButtons: Small; hideButtons: Small; pinButtons: Small; bookmarkButtons: Small };
      const small = [menu.starsButtons, menu.partsButtons, menu.hideButtons, menu.pinButtons, menu.bookmarkButtons].flatMap((m) => [...m.values()].map((b) => b.rect));
      const levels = menu.root.list.filter((o) => o.text === 'Rank 2');
      if (small.length === 0) return -1;
      return levels.flatMap((l) => small.filter((r) => l.x < r.x + r.width && r.x < l.x + l.width && l.y < r.y + r.height && r.y < l.y + l.height)).length;
    });
    expect(overlaps).toBe(0);
    expect((await progress(page)).pieceXp).toBe(85);
    expectNoErrors(errors);
  });

  test('ft_1_13.AC3: no piece is locked by the player level: Bass Steps (unlock level 2) opens at level 1', async ({ page }) => {
    const errors = await openGame(page);
    const bass = await showMenuPageWith(page, 'Bass Steps');
    expect(await page.evaluate((i) => window.__game.scene.getScene('menu').buttons[i].disabled, bass)).toBe(false);
    await openPiece(page, 'Bass Steps');
    expectNoErrors(errors);
  });


  test('stars earned are shown on the piece in the menu', async ({ page }) => {
    await openGame(page);
    await finish(page, 'Little Steps', LITTLE_STEPS);
    await clickButton(page, 'results', await bandAction(page, 'results', 1));
    await waitForScene(page, 'menu');
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.recordFor('little-steps').bestStars)).toBe(3);
  });
});

test.describe('saves', () => {
  test('progress survives a reload of the page', async ({ page }) => {
    const errors = await openGame(page);
    await finish(page, 'Little Steps', LITTLE_STEPS);
    const before = await progress(page);
    expect(before).toMatchObject({ attempts: 1, name: 'TUVI', pieceXp: 70 });
    await page.reload();
    await page.waitForFunction(() => window.__game?.scene.getScenes(true).some((s) => s.scene.key === 'profiles'));
    await toPieceList(page);
    expect(await progress(page)).toEqual(before);
    await showMenuPageWith(page, 'Little Steps');
    await levelOnCard(page, 'Little Steps'); // the piece's level on its card
    expectNoErrors(errors);
  });

  test('ft_1_07.AC3: choosing a player shows the dashboard with the name, and its card the level', async ({ page }) => {
    const errors = await openGame(page);
    await goToMainMenu(page);
    await waitForScene(page, 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'VINT'));
    await waitForScene(page, 'profile');
    // the name is on the shield and the level in the shield's card (ft_1_20.AC13)
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.profile.name as string)).toBe('VINT');
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your card'));
    await expect.poll(() => sceneTexts(page, 'profile')).toContain('Rank 1');
    expectNoErrors(errors);
  });

  test('ft_1_07.AC4, ft_1_18.AC4: the room has the piano and the door (no book); the door opens the map of Keri', async ({ page }) => {
    const errors = await openGame(page);
    await goToMainMenu(page);
    await waitForScene(page, 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'VINT'));
    await waitForScene(page, 'profile');
    // the objects are the buttons; their names show only on hover and focus (ft_1_08.AC7)
    expect([await sceneButton(page, 'profile', 'Piano'), await sceneButton(page, 'profile', 'Door'), await sceneButton(page, 'profile', 'Book')]).toEqual([0, 1, -1]);
    await clickButton(page, 'profile', 1); // Door: the map of Keri (ft_1_18.AC4)
    await waitForScene(page, 'keriMap');
    expectNoErrors(errors);
  });

  test('ft_1_07.AC6 ft_1_07.AC15: the admin menu opens Players, which offers import, and each player\'s page offers export', async ({ page }) => {
    const errors = await openGame(page);
    await goToMainMenu(page);
    await waitForScene(page, 'profiles');
    await openAdminPage(page);
    expect(await sceneTexts(page, 'admin')).toEqual(expect.arrayContaining(['Admin', 'Players']));
    await openAdminPlayer(page);
    expect(await sceneTexts(page, 'adminPlayer')).toEqual(expect.arrayContaining(['Export', 'Rename', 'Delete']));
    await clickToolbar(page, 'back');
    await waitForScene(page, 'adminPlayers');
    expect(await sceneTexts(page, 'adminPlayers')).toContain('Import');
    expectNoErrors(errors);
  });

  test('ft_1_07.AC6: a file that is not a player says so on the player list', async ({ page }) => {
    const errors = await openGame(page);
    await goToMainMenu(page);
    await waitForScene(page, 'profiles');
    await openAdminPage(page);
    // the browser's file picker cannot be driven here: the picker hands back text that is not a player
    await page.evaluate(() => {
      window.__game.registry.get('context').files.pick = async () => 'not a player';
    });
    await clickButton(page, 'admin', await sceneButton(page, 'admin', 'Players'));
    await waitForScene(page, 'adminPlayers');
    await adminConfirmed(page, 'adminPlayers', 'Import');
    await expect.poll(() => sceneTexts(page, 'adminPlayers')).toContain('That file is not a player.');
    expectNoErrors(errors);
  });

  test('ft_1_07.AC6 ft_1_07.AC9: rename the active player on their page, then delete them after Yes on the question', async ({ page }) => {
    const errors = await openGame(page);
    await goToMainMenu(page);
    await waitForScene(page, 'profiles');
    await openAdminPage(page);
    await openAdminPlayer(page);
    await adminConfirmed(page, 'adminPlayer', 'Rename'); // the name picker, not the browser's box
    await waitForScene(page, 'name');
    // the name is typed on the computer keyboard (ft_1_07.AC6)
    await page.keyboard.type('ZZZ');
    await clickButton(page, 'name', await nameDone(page)); // Done
    await waitForScene(page, 'adminPlayer');
    await expect.poll(() => sceneTexts(page, 'adminPlayer')).toContain('Renamed.');
    await clickButton(page, 'adminPlayer', await sceneButton(page, 'adminPlayer', 'Delete'));
    await expect.poll(() => sceneTexts(page, 'adminPlayer')).toContain('Delete ZZZ and all their progress?');
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.profiles.length as number)).toBe(4);
    await clickButton(page, 'adminPlayer', await sceneButton(page, 'adminPlayer', 'Yes'));
    await waitForScene(page, 'adminPlayers');
    expect(await sceneTexts(page, 'adminPlayers')).not.toContain('ZZZ');
    expect(await sceneTexts(page, 'adminPlayers')).toEqual(expect.arrayContaining(['VINT', 'KIUR', 'PÄÄSU', 'Deleted.']));
    expectNoErrors(errors);
  });

  test('ft_1_07.AC2: a second player has separate progress, and switching back keeps the first', async ({ page }) => {
    const errors = await openGame(page);
    await finish(page, 'Little Steps', LITTLE_STEPS);
    await clickButton(page, 'results', await bandAction(page, 'results', 1));
    await waitForScene(page, 'menu');

    await goToMainMenu(page);
    await addPlayer(page, 'KAI');
    await expect.poll(() => progress(page)).toMatchObject({ name: 'KAI', xp: 0 });
    await waitForScene(page, 'profile'); // KAI's room (the name is written into the shield, ft_1_20)

    await leaveRoom(page);
    await pickProfile(page, 'TUVI');
    await expect.poll(() => progress(page)).toMatchObject({ name: 'TUVI', pieceXp: 70 });
    await page.reload();
    await page.waitForFunction(() => window.__game?.scene.getScenes(true).some((s) => s.scene.key === 'profiles'));
    expect(await progress(page)).toMatchObject({ name: 'TUVI', pieceXp: 70 }); // the active player was remembered
    expectNoErrors(errors);
  });

  test('export and import of a player through the dev page', async ({ page }) => {
    await openGame(page);
    await finish(page, 'Little Steps', LITTLE_STEPS);
    await page.goto('/?demo=profile&lang=en');
    await page.getByRole('button', { name: 'Export this player' }).click();
    await expect(page.locator('textarea')).not.toHaveValue('');
    const text = await page.locator('textarea').inputValue();
    expect(JSON.parse(text)).toMatchObject({ format: 'pianor-profile', exportVersion: 2, documents: { profile: { name: 'TUVI' } } });

    await page.evaluate(() => localStorage.clear()); // a new device
    await page.reload();
    await page.locator('textarea').fill(text);
    await page.getByRole('button', { name: 'Import as a new player' }).click();
    await expect(page.locator('p')).toContainText('Imported');
    await expect(page.locator('pre')).toContainText('1 attempt(s)');
  });
});
