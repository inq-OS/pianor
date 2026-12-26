// Covers core_26.AC1, core_26.AC2, core_26.AC4, core_26.AC6, core_26.AC7, core_26.AC8, core_26.AC9, core_26.AC10: the piece suggested to play next, from the menu to the keys.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScene, buttonPoint, clickButton, clickToolbar, expectNoErrors, openGame, playWithVirtualPiano, sceneButton, sceneTexts, waitForScene } from './helpers';

/** From the start screen into the room of the first player, who has played nothing. */
async function toRoom(page: Page, query = '?device=virtual&learn=1') {
  const errors = await openGame(page, query, 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  return errors;
}
/** The room opened again, so it reads the save. */
async function roomAgain(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.__game.scene.stop('profile');
    window.__game.scene.start('profile');
  });
  await waitForScene(page, 'profile');
}
async function press(page: Page, key: string, label: string): Promise<void> {
  await expect.poll(() => sceneButton(page, key, label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, key, await sceneButton(page, key, label));
}
/** `piece` in hand since long ago and not practised (as a save from before the day was kept). */
const leftForDays = (page: Page, piece: string) => page.evaluate(async (id) => {
  const profiles = window.__game.registry.get('context').profiles;
  await profiles.holdPiece(id);
  delete profiles.active.inHandOn;
}, piece);
/** Plays the first note the practice screen waits for. */
async function playFirstNote(page: Page): Promise<void> {
  const midi = await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { chart: { notes: { midi: number }[] } }).chart.notes[0]!.midi);
  await playWithVirtualPiano(page, [midi]);
}
const inHand = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.chosenInHand as string | undefined);
const suggestions = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.suggestions as { piece: string; taken?: boolean }[]);
const playing = (page: Page) => page.evaluate(() => {
  const scene = window.__game.scene.getScene('practice') as unknown as { fullChart: { id: string }; learn: unknown };
  return { piece: scene.fullChart.id, learning: scene.learn !== null };
});
/** What the room's buttons that lead to a next piece are called. */
const nextLabels = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('profile').buttons as { options: { label: string } }[]).map((b) => b.options.label).filter((l) => l.startsWith('Next')));
const shot = async (page: Page, name: string) => {
  if (process.env.SHOT_DIR) await page.waitForTimeout(1500).then(() => page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` }));
};

test('core_26.AC1 a new student\'s map holds a piece to begin with, one press from the keys, and it becomes the piece in hand', async ({ page }) => {
  const errors = await toRoom(page);
  await expect.poll(async () => (await suggestions(page)).length).toBe(1);
  const { piece } = (await suggestions(page))[0]!;
  expect(await inHand(page)).toBeUndefined();
  const title = await page.evaluate((id) => window.__game.registry.get('context').pieces.find(id).chart.title as string, piece);
  await expect.poll(() => sceneTexts(page, 'profile')).toContain(title);
  await shot(page, 'room-new-student');
  await press(page, 'profile', 'Notes');
  await waitForScene(page, 'practice');
  expect(await playing(page)).toEqual({ piece, learning: true });
  // only looked at so far: its first note takes it in hand
  expect(await inHand(page)).toBeUndefined();
  await playFirstNote(page);
  await expect.poll(() => inHand(page)).toBe(piece);
  expect(await suggestions(page)).toEqual([expect.objectContaining({ piece, taken: true })]);
  await clickToolbar(page, 'back');
  await waitForScene(page, 'profile');
  expectNoErrors(errors);
});

test('core_26.AC4 a suggested piece the game plays to the student first is only looked at until they play a note of it', async ({ page }) => {
  const errors = await toRoom(page, '?device=virtual&learn=1&hear=1');
  await press(page, 'profile', 'Notes');
  await waitForScene(page, 'practice');
  const hearing = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { hearing: boolean }).hearing);
  await expect.poll(hearing).toBe(true);
  await page.waitForTimeout(2500);
  expect(await inHand(page)).toBeUndefined();
  await clickToolbar(page, 'back');
  await waitForScene(page, 'profile');
  expect(await suggestions(page)).toEqual([expect.not.objectContaining({ taken: true })]);
  expectNoErrors(errors);
});

test('core_26.AC4 beside a piece left alone a pointer opens the next one; beside a piece being worked on it opens an exercise, done once a day', async ({ page }) => {
  const errors = await toRoom(page);
  await leftForDays(page, 'both-hands');
  await roomAgain(page);
  await expect.poll(async () => (await nextLabels(page)).length).toBe(1);
  expect(await sceneTexts(page, 'profile')).toContain('Both Hands');
  await shot(page, 'room-next-beside');
  await press(page, 'profile', (await nextLabels(page))[0]!);
  await waitForScene(page, 'practice');
  const { piece, learning } = await playing(page);
  expect([piece === 'both-hands', learning]).toEqual([false, true]);
  // a look and Back: the piece in hand is still there, and the pointer beside it names the same piece
  await clickToolbar(page, 'back');
  await waitForScene(page, 'profile');
  await expect.poll(() => sceneTexts(page, 'profile')).toContain('Both Hands');
  expect(await inHand(page)).toBe('both-hands');
  await expect.poll(async () => (await nextLabels(page)).length).toBe(1);
  await press(page, 'profile', (await nextLabels(page))[0]!);
  await waitForScene(page, 'practice');
  expect((await playing(page)).piece).toBe(piece);
  await playFirstNote(page);
  await expect.poll(() => inHand(page)).toBe(piece);
  // just taken in hand, it is being worked on: beside it stands the trainer of its notes, which the student does not read yet
  await clickToolbar(page, 'back');
  await waitForScene(page, 'profile');
  await expect.poll(() => nextLabels(page)).toEqual(['Next: Note names']);
  // its own card, not the pointer that leads to a piece
  const named = (name: string) => page.evaluate((n) => (window.__game.scene.getScene('profile') as unknown as { root: { getByName(name: string): unknown } }).root.getByName(n) !== null, name);
  expect([await named('exerciseNext'), await named('roadNext')]).toEqual([true, false]);
  await shot(page, 'room-exercise-beside');
  await press(page, 'profile', 'Next: Note names');
  await waitForScene(page, 'noteTrainer');
  const found = () => page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { round: { found: number; target: number } }).round);
  for (let n = 0; n < 6; n++) {
    await page.waitForTimeout(60); // keys pressed almost together are one press (ft_0_17.AC8)
    await playWithVirtualPiano(page, [(await found()).target]);
    await expect.poll(async () => (await found()).found).toBe(n + 1);
  }
  await page.keyboard.press('Escape');
  await waitForScene(page, 'trainerSummary');
  await page.waitForTimeout(700);
  await page.keyboard.press('Space');
  await waitForScene(page, 'profile');
  // done for today: the piece is alone again, still in hand
  await expect.poll(() => sceneButton(page, 'profile', 'The piece\'s map')).toBeGreaterThanOrEqual(0);
  await page.waitForTimeout(1500);
  expect(await nextLabels(page)).toEqual([]);
  expect(await inHand(page)).toBe(piece);
  expectNoErrors(errors);
});

test('core_26.AC2 core_26.AC6 a teacher\'s piece is shown instead, and the teacher\'s switch leaves the sheet empty', async ({ page }) => {
  const errors = await toRoom(page);
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context');
    await profiles.saveCurriculum(profiles.profile.id, { base: 85, calendar: [], pieces: [{ piece: 'both-hands', deadline: '1990-01-01', priority: 5 }] });
  });
  await roomAgain(page);
  await expect.poll(() => sceneTexts(page, 'profile')).toContain('Both Hands');
  await expect.poll(() => nextLabels(page)).toEqual(['Next on your road']);
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context');
    await profiles.saveCurriculum(profiles.profile.id, { base: 85, calendar: [], pieces: [] });
    await profiles.updateLearnSettings({ suggest: false });
  });
  await roomAgain(page);
  await expect.poll(() => sceneButton(page, 'profile', 'Pick a piece to learn')).toBeGreaterThanOrEqual(0);
  expect(await nextLabels(page)).toEqual([]);
  expectNoErrors(errors);
});

/** `piece` in hand since today, held by a student who reads every note and whose ear has every level: only the piece itself asks for more. */
const readerWith = (page: Page, piece: string) => page.evaluate(async (id) => {
  const profiles = window.__game.registry.get('context').profiles;
  const reading = ['c4', 'c3', 'g4', 'c5', 'g2', 'c2', 'c6', 'across'].map((branch) => [`reading-${branch}`, 99]);
  profiles.active = { ...profiles.active, ladderLevels: { ...Object.fromEntries(reading), ear: 99 } };
  await profiles.holdPiece(id);
}, piece);

test('core_26.AC9 beside a piece that asks a whole scale the card opens the trainer at that scale, and beside one with chords at a step that asks them', async ({ page }) => {
  const errors = await toRoom(page);
  await readerWith(page, 'yankee-doodle');
  await roomAgain(page);
  await expect.poll(() => nextLabels(page)).toEqual(['Next: Scale of F major']);
  await shot(page, 'room-scale-beside');
  await press(page, 'profile', 'Next: Scale of F major');
  await waitForScene(page, 'shapeTrainer');
  // the piece is in F
  const shape = () => page.evaluate(() => { const scene = window.__game.scene.getScene('shapeTrainer') as unknown as { choice: object; round: { chart: { notes: { midi: number }[] } } }; return { choice: scene.choice, keys: scene.round.chart.notes.map((n) => n.midi) }; });
  expect((await shape()).choice).toEqual({ fifths: -1, mode: 'major', shape: 'scale', hand: 'RH' });
  await shot(page, 'scale-of-the-piece');
  await playWithVirtualPiano(page, (await shape()).keys);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'trainerSummary');
  await page.waitForTimeout(700);
  await page.keyboard.press('Space');
  await waitForScene(page, 'profile');
  await page.waitForTimeout(1500);
  expect(await nextLabels(page)).toEqual([]);
  // another day, and a piece of chords
  await page.evaluate(() => { const { profiles } = window.__game.registry.get('context'); profiles.active = { ...profiles.active, suggestedExercises: [], trainerSessions: [] }; });
  await readerWith(page, 'czerny-op599-09');
  await roomAgain(page);
  await expect.poll(() => nextLabels(page)).toEqual(['Next: Chord from its name']);
  await shot(page, 'room-chord-beside');
  await press(page, 'profile', 'Next: Chord from its name');
  await waitForScene(page, 'chordTrainer');
  // its first step, C major first: the chord in the most bars of the piece, or its G
  const chord = await page.evaluate(() => { const scene = window.__game.scene.getScene('chordTrainer') as unknown as { stepIndex: number; wanted: string[]; round: { target(): { name: string } } }; return { step: scene.stepIndex, wanted: scene.wanted, first: scene.round.target().name }; });
  expect(chord).toMatchObject({ step: 0, wanted: expect.arrayContaining(['chord:C-major', 'chord:G-major']) });
  expect(['C', 'G']).toContain(chord.first);
  expectNoErrors(errors);
});

test('core_26.AC10 with every step of a plan done the map opens the piece\'s own stages and its swap, and the finished road from there', async ({ page }) => {
  const errors = await toRoom(page);
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context');
    await profiles.saveCurriculum(profiles.profile.id, { base: 85, calendar: [], pieces: [], plans: [{ plan: 'own-steps', own: { schemaVersion: 1, id: 'own-steps', nodes: [{ id: 'half-step', kind: 'lesson', ref: 'half-step' }], links: [] } }] });
  });
  await roomAgain(page);
  await expect.poll(() => sceneButton(page, 'profile', 'Your road')).toBeGreaterThanOrEqual(0);
  await page.evaluate(() => window.__game.registry.get('context').profiles.keepLessonMedal('half-step', 'gold'));
  await roomAgain(page);
  await press(page, 'profile', 'The piece\'s map');
  await waitForScene(page, 'pieceMap');
  await expect.poll(() => sceneButton(page, 'pieceMap', 'Another piece')).toBeGreaterThanOrEqual(0);
  await shot(page, 'map-with-finished-road');
  await press(page, 'pieceMap', 'Your road');
  await waitForScene(page, 'road');
  // Back returns to the map it was opened from
  await clickToolbar(page, 'back');
  await waitForScene(page, 'pieceMap');
  expectNoErrors(errors);
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true });

  test('core_26.AC4 a first tap on it while Kiur speaks closes his line and names the piece', async ({ page }) => {
    // a stormy evening: on coming back to the room Kiur tells of the ballads in the docks' hut
    const errors = await toRoom(page, '?device=virtual&learn=1&sky=dusk&now=1998-11-26T18:00:00&wind=3');
    await leftForDays(page, 'both-hands');
    await roomAgain(page);
    const speaks = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { talkState: object | null }).talkState !== null);
    await expect.poll(speaks).toBe(true);
    await expect.poll(async () => (await nextLabels(page)).length).toBe(1);
    const label = (await nextLabels(page))[0]!;
    const at = await buttonPoint(page, 'profile', await sceneButton(page, 'profile', label));
    await page.touchscreen.tap(at.x, at.y);
    await expect.poll(() => page.evaluate((l) => (window.__game.scene.getScene('profile').buttons as { options: { label: string }; tooltipShown: string | null }[]).find((b) => b.options.label === l)?.tooltipShown, label)).toBe(label);
    expect(await speaks()).toBe(false);
    expectNoErrors(errors);
  });

  test('core_26.AC4 the pointer\'s first tap names the suggested piece, the next opens it', async ({ page }) => {
    const errors = await toRoom(page);
    await leftForDays(page, 'both-hands');
    await roomAgain(page);
    await expect.poll(async () => (await nextLabels(page)).length).toBe(1);
    const label = (await nextLabels(page))[0]!;
    const at = await buttonPoint(page, 'profile', await sceneButton(page, 'profile', label));
    await page.touchscreen.tap(at.x, at.y);
    await expect.poll(() => page.evaluate((l) => (window.__game.scene.getScene('profile').buttons as { options: { label: string }; tooltipShown: string | null }[]).find((b) => b.options.label === l)?.tooltipShown, label)).toBe(label);
    await page.waitForTimeout(500);
    await shot(page, 'room-next-named');
    expect(await activeScene(page)).toBe('profile');
    await page.touchscreen.tap(at.x, at.y);
    await waitForScene(page, 'practice');
    expectNoErrors(errors);
  });
});
