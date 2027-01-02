import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, firstPieceOffered, goToMainMenu, openGame, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';
import { TARGET_VIEW } from './targetView';

// Covers ft_1_35.AC8: the teacher's Tempo settings for a player, reached from the menu (slice 5).

/** Where the pictures for the maintainer go, when asked for (`TEMPO_SHOTS=<folder>`). */
const SHOTS = process.env.TEMPO_SHOTS;
test.use({ viewport: TARGET_VIEW.viewport, deviceScaleFactor: 2 });

async function press(page: Page, key: string, label: string, nth = 0): Promise<void> {
  if (nth === 0) {
    await expect.poll(() => sceneButton(page, key, label)).toBeGreaterThanOrEqual(0);
    await clickButton(page, key, await sceneButton(page, key, label));
    return;
  }
  const all = await page.evaluate(({ k, text }) => (window.__game.scene.getScene(k).buttons as { options: { label: string } }[]).flatMap((b, i) => (b.options.label === text ? [i] : [])), { k: key, text: label });
  await clickButton(page, key, all[nth]!);
}

async function toTeacher(page: Page): Promise<void> {
  await goToMainMenu(page);
  await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
}

test('ft_1_35.AC8 the teacher turns a Tempo aid off and sets a Tempo number for a player on the Learn help page, and Save keeps them', async ({ page }) => {
  const errors = await openGame(page);
  await toTeacher(page);
  await press(page, 'teacher', 'Learn help');
  await waitForScene(page, 'teacherLearnHelp');
  await expect.poll(() => sceneTexts(page, 'teacherLearnHelp')).toEqual(expect.arrayContaining(['Learn help', 'New piece: hear it once', 'Notes: loop a missed note']));
  // every line of a page has its note
  const book = async () => (await sceneTexts(page, 'teacherLearnHelp')).join(' ').replace(/\s+/g, ' ');
  for (const note of ['played whole', 'repeats until right']) expect(await book()).toContain(note);
  await press(page, 'teacherLearnHelp', 'Next');
  for (const note of ['Pulse: help click', 'uneven runs']) await expect.poll(book).toContain(note);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/teacher-learn-help.png` });
  await press(page, 'teacherLearnHelp', 'Next');
  for (const note of ['Performance: counts from', 'student chooses']) await expect.poll(book).toContain(note);
  // the book's and the room's on the next
  await press(page, 'teacherLearnHelp', 'Next');
  for (const note of ['Book: tidy card', 'offers to tidy', 'the student picks']) await expect.poll(book).toContain(note);
  // the tunes the game makes: the characters', and their slurs and swells (core_21.AC48)
  await press(page, 'teacherLearnHelp', 'Next');
  for (const note of ['Tunes the game makes', 'phrase book only', 'louder and softer']) await expect.poll(book).toContain(note);
  // the stand's exercises
  await press(page, 'teacherLearnHelp', 'Next');
  for (const note of ['Exercises on the board', 'Transpose', 'in another key']) await expect.poll(book).toContain(note);
  // the laps of marked bars (core_03 rule 11), past the stand's other pages, then the Tempo layer's aids
  while (!(await book()).includes('Marked bars')) await press(page, 'teacherLearnHelp', 'Next');
  while (!(await book()).includes('Tempo aids')) await press(page, 'teacherLearnHelp', 'Next');
  await expect.poll(() => sceneTexts(page, 'teacherLearnHelp')).toEqual(expect.arrayContaining(['Tempo aids', 'Click in passes', 'Final pass without click']));
  await press(page, 'teacherLearnHelp', 'No', 2);
  const draft = () => page.evaluate(() => (window.__game.scene.getScene('teacherLearnHelp') as unknown as { learnHelp: { autotrain?: unknown } | null }).learnHelp?.autotrain);
  await expect.poll(draft).toEqual({ aids: { walk: false } });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/teacher-tempo-aids.png` });
  // the numbers on the pages after it: blank shows the System config value; a step sets the player's own
  await press(page, 'teacherLearnHelp', 'Next');
  await expect.poll(() => sceneTexts(page, 'teacherLearnHelp')).toEqual(expect.arrayContaining(['Tempo numbers 1 of 2', 'At tempo: slower by at most', '5%']));
  await press(page, 'teacherLearnHelp', '+');
  await expect.poll(draft).toEqual({ aids: { walk: false }, numbers: { slowBy: 0.06 } });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/teacher-tempo-numbers.png` });
  await press(page, 'teacherLearnHelp', 'Save');
  const player = await page.evaluate(() => (window.__game.scene.getScene('teacherLearnHelp') as unknown as { player: string }).player);
  await expect.poll(() => page.evaluate((id) => window.__game.registry.get('context').profiles.learnSettingsOf(id).then((s: { autotrain?: unknown } | null) => s?.autotrain), player))
    .toEqual({ aids: { walk: false }, numbers: { slowBy: 0.06 } });
  expectNoErrors(errors);
});

test('ft_1_35.AC8 the teacher sets a player\'s Tempo target for a piece and sees its sore bars', async ({ page }) => {
  const errors = await openGame(page);
  await toTeacher(page);
  const player = await page.evaluate(() => (window.__game.scene.getScene('teacher') as unknown as { player: string }).player);
  await press(page, 'teacher', 'Add a piece');
  await waitForScene(page, 'teacherPiece');
  const first = await firstPieceOffered(page);
  await clickButton(page, 'teacherPiece', first);
  await expect.poll(() => sceneTexts(page, 'teacherPiece')).toEqual(expect.arrayContaining(['Tempo target', '100%', 'Bars missed most']));
  const piece: string = await page.evaluate(() => (window.__game.scene.getScene('teacherPiece') as unknown as { draft: { piece: string } }).draft.piece);
  const target = () => page.evaluate(() => (window.__game.scene.getScene('teacherPiece') as unknown as { tempoTarget: number | null }).tempoTarget);
  await press(page, 'teacherPiece', '-5');
  await press(page, 'teacherPiece', '-5');
  await expect.poll(target).toBe(90);
  await press(page, 'teacherPiece', 'Save');
  await waitForScene(page, 'teacher');
  const saved = () => page.evaluate(({ id, p }) => window.__game.registry.get('context').profiles.learnProgressFor(id, p).then((l: { tempo?: { target?: number } } | null) => l?.tempo?.target), { id: player, p: piece });
  await expect.poll(saved).toBe(90);
  // bars with a Tempo mistake in the shared record (a plateau's) show on the piece's page by their printed numbers
  await page.evaluate(async ({ id, p }) => {
    const { profiles } = window.__game.registry.get('context');
    const progress = await profiles.learnProgressFor(id, p);
    const spots = [{ bar: 1, tick: 1920, stage: 'tempo', count: 1 }, { bar: 3, tick: 5760, stage: 'tempo', count: 1 }];
    await profiles.keeper.changeOther(id, (base: { learning?: object }) => ({ ...base, learning: { ...base.learning, [p]: { ...progress, spots } } }));
    window.__game.scene.stop('teacher');
    window.__game.scene.start('teacherPiece', { player: id, piece: p });
  }, { id: player, p: piece });
  await waitForScene(page, 'teacherPiece');
  await expect.poll(() => sceneTexts(page, 'teacherPiece')).toEqual(expect.arrayContaining(['Tempo target', '90%', 'Bars missed most', '2, 4', expect.stringMatching(/^(Mo|Tu|We|Th|Fr|Sa|Su) \d{4}-\d\d-\d\d$/)]));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/teacher-tempo-target.png` });
  expectNoErrors(errors);
});
