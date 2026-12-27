// Covers ft_1_61.AC1, ft_1_61.AC2, ft_1_61.AC5, ft_1_61.AC6, ft_1_61.AC7, ft_1_61.AC8, ft_1_61.AC9, ft_1_61.AC10, ft_1_61.AC11, ft_1_61.AC12, ft_1_32.AC28 and ft_Y_06.AC15: the teacher marks a player young from her screen, and the awaited key
// then lights after the wait alone, in a piece the player picks and in a learning run.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, endTrainerPhrase, expectNoErrors, goToMainMenu, LITTLE_STEPS, menuButton, openFromStand, openGame, openPiece, playWithVirtualPiano, profileButton, sceneButton, sceneTexts, setShortPiano, trainerKeys, trainerState, waitForScene } from './helpers';

/** The keys lit on the on-screen piano now, by MIDI number. */
const litKeys = (page: Page) => page.evaluate(() => [...document.querySelectorAll('[data-lit="true"]')].map((el) => Number(el.getAttribute('data-midi'))));
const curriculum = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.curriculumOf(profiles.profile.id)) as { young?: { lightAfterS: number } & Record<string, unknown> } | null;
});

/** The teacher's screen for the active player, behind her password (pianor by default). */
async function openTeacher(page: Page): Promise<void> {
  await goToMainMenu(page);
  await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
}

/** Mark the active player young with a wait of `seconds` (and the teacher's other `young` fields), as her page saves it. */
async function makeYoung(page: Page, seconds: number, more: Record<string, unknown> = {}): Promise<void> {
  await page.evaluate(async ([s, extra]) => {
    const { profiles } = window.__game.registry.get('context');
    const now = await profiles.curriculumOf(profiles.profile.id);
    await profiles.saveCurriculum(profiles.profile.id, { ...(now ?? { base: 85, pieces: [], calendar: [] }), young: { lightAfterS: s, ...extra } });
    await profiles.updateKeyLights({ enabled: true });
  }, [seconds, more] as const);
  await page.evaluate(() => window.__game.registry.get('context').keyboardSwitch.toggle());
}

/** Counts the figures the sound effects play from now on (`window.__effects`: the first key of each). */
async function countEffects(page: Page): Promise<void> {
  await page.evaluate(() => {
    const effects = window.__game.registry.get('context').soundEffects!;
    const w = window as unknown as { __effects: number[] };
    w.__effects = [];
    const play = effects.playNotes.bind(effects);
    effects.playNotes = (notes: readonly { midi: number }[], from?: number, over?: boolean) => {
      const played = play(notes, from, over);
      if (played) w.__effects.push(notes[0]!.midi);
      return played;
    };
  });
}
const effectsPlayed = (page: Page) => page.evaluate(() => (window as unknown as { __effects: number[] }).__effects);

/** How much of each note's stripe is painted on the pieces' staff, 0 to 1 (rule 16). */
const stripesPainted = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice').playSession.staffView as unknown as { stripesPainted: readonly number[] }).stripesPainted);

/** The notes counted so far for the growing wait (rule 4), 1 for one that beat the light; null when none was. */
const keptWait = (page: Page) => page.evaluate(() => (window.__game.registry.get('context').profiles.profile as { lightWait?: { recent: string } }).lightWait?.recent ?? null);

test.describe('young player (ft_1_61)', () => {
  test('ft_1_61.AC1 the teacher marks the player young and sets the wait: every press shows, Save keeps it and switches the light on', async ({ page }) => {
    const errors = await openGame(page);
    await openTeacher(page);
    await expect.poll(() => sceneButton(page, 'teacher', 'Young player')).toBeGreaterThan(-1);
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Young player'));
    await waitForScene(page, 'teacherYoung');
    await expect.poll(() => sceneTexts(page, 'teacherYoung')).toEqual(expect.arrayContaining(['Young player', 'For a child who plays before reading notes.']));
    const press = async (label: string) => clickButton(page, 'teacherYoung', await sceneButton(page, 'teacherYoung', label));
    /** The `nth` button with this label from the page's top. */
    const pressNth = async (label: string, nth: number) => {
      const at = () => page.evaluate(([l, n]) => (window.__game.scene.getScene('teacherYoung').buttons as { options: { label: string } }[])
        .flatMap((b, i) => (b.options.label === l ? [i] : []))[n] ?? -1, [label, nth] as const);
      // the page is drawn again after each press: wait for the button to be back
      await expect.poll(at).toBeGreaterThan(-1);
      await clickButton(page, 'teacherYoung', await at());
    };
    const shows = (...lines: string[]) => expect.poll(() => sceneTexts(page, 'teacherYoung')).toEqual(expect.arrayContaining(lines));
    // ft_1_61.AC18 one question until the player is young
    expect(await sceneTexts(page, 'teacherYoung')).not.toContain('Stage');
    await press('Yes');
    // ft_1_61.AC18 the first page: what every grown-up sets, how far the student is and the stickers
    await shows('Stage', 'Colors', 'Letters in notes', 'Key light after', 'Songs on the row', 'none of 11 yet', 'Key stickers');
    // ft_1_61.AC8 the stage, the colour set, the letters, the holds and the colours per tune are each the teacher's
    await press('1 Row');
    await press('Color-blind');
    // the letters' No, under the young line's
    await pressNth('No', 1);
    await press('+');
    await shows('8 s');
    await page.screenshot({ path: 'test-results/teacher-young-main.png' });
    // the songs' helps on the second page
    await press('Next');
    await shows('Songs', 'Two notes at once', 'Star for a steady beat', 'Hold to fill', 'Colors per tune', '3');
    await press('-');
    await shows('2');
    // ft_1_61.AC23 and the hand they are for
    await press('Left');
    await page.screenshot({ path: 'test-results/teacher-young-songs.png' });
    // the notes' on the third
    await press('Next');
    await shows('Notes', 'Colored notes', 'Tinted lines and spaces', 'Lengths as stripes');
    await press('None');
    await page.screenshot({ path: 'test-results/teacher-young-notes.png' });
    // the light's on the last; ft_1_61.AC6 each help is a switch: the ring off, under the growing wait
    await press('Next');
    await shows('Key light', 'Wait grows', 'Ring while waiting', 'Lamps and keepsake');
    await pressNth('No', 1);
    await expect.poll(() => sceneTexts(page, 'teacherYoung')).toContain('Not saved yet');
    expect((await curriculum(page))?.young).toBeUndefined();
    await page.screenshot({ path: 'test-results/teacher-young.png' });
    await press('Save');
    const saved = { lightAfterS: 8, ring: false, stage: 'row', colours: 'blind', tint: false, letters: false, rowColours: 2, hand: 'left' };
    await expect.poll(async () => (await curriculum(page))?.young).toEqual(saved);
    // a save says it is kept, until the next change
    await expect.poll(() => sceneTexts(page, 'teacherYoung')).toContain('✓ Saved');
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.keyLights.enabled)).toBe(true);
    // Back with something not saved says so first
    await pressNth('No', 0);
    await clickToolbar(page, 'back');
    await expect.poll(() => sceneTexts(page, 'teacherYoung')).toContain('Not saved. Back again leaves without saving.');
    expect(await sceneTexts(page, 'teacherYoung')).not.toContain('✓ Saved');
    await page.screenshot({ path: 'test-results/teacher-young-leave.png' });
    await clickToolbar(page, 'back');
    await waitForScene(page, 'teacher');
    expect((await curriculum(page))?.young).toEqual(saved);
    expectNoErrors(errors);
  });

  test('ft_1_61.AC18 ft_1_61.AC19 the teacher sees the songs played and prints the key stickers in the colours chosen', async ({ page }) => {
    const errors = await openGame(page);
    await makeYoung(page, 5, { stage: 'row' });
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      await profiles.keepYoungSong('hot-cross-buns', 'clean');
      await profiles.keepYoungSong('rain-rain', 'played');
      await profiles.keepYoungSong('rain-rain/staff', 'played');
    });
    await openTeacher(page);
    await expect.poll(() => sceneButton(page, 'teacher', 'Young player')).toBeGreaterThan(-1);
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Young player'));
    await waitForScene(page, 'teacherYoung');
    await expect.poll(() => sceneTexts(page, 'teacherYoung')).toEqual(expect.arrayContaining(['Songs on the row', '2 of 11, 1 with no mistakes']));
    // the big staff's songs beside its stage
    await clickButton(page, 'teacherYoung', await sceneButton(page, 'teacherYoung', '2 Big staff'));
    await expect.poll(() => sceneTexts(page, 'teacherYoung')).toEqual(expect.arrayContaining(['Songs on the big staff', '1 of 11, 0 with no mistakes']));
    // ft_1_61.AC23 and the left hand's own, the whole line readable
    const turn = async (label: string) => clickButton(page, 'teacherYoung', await sceneButton(page, 'teacherYoung', label));
    for (const [hand, line, count] of [['Left', 'Left hand, big staff', 'none of 11 yet'], ['Right', 'Songs on the big staff', '1 of 11, 0 with no mistakes']] as const) {
      await turn('Next');
      await expect.poll(() => sceneTexts(page, 'teacherYoung')).toContain('Star for a steady beat');
      await turn(hand);
      await turn('Previous');
      await expect.poll(() => sceneTexts(page, 'teacherYoung')).toEqual(expect.arrayContaining([line, count]));
    }
    await clickButton(page, 'teacherYoung', await sceneButton(page, 'teacherYoung', 'Color-blind'));
    const opened = page.waitForEvent('popup');
    await clickButton(page, 'teacherYoung', await sceneButton(page, 'teacherYoung', 'Print'));
    const sheet = await opened;
    await expect(sheet.getByRole('heading', { name: 'Key stickers' })).toBeVisible();
    await expect(sheet.locator('.sticker')).toHaveCount(36);
    // the colour-blind C, though the choice is not saved yet
    await expect(sheet.locator('.sticker polygon').first()).toHaveAttribute('fill', '#d55e00');
    await sheet.screenshot({ path: 'test-results/key-stickers.png' });
    await sheet.close();
    expectNoErrors(errors);
  });

  test('ft_Y_06.AC15 a young player\'s key lights after the wait, and wrong keys never bring it sooner', async ({ page }) => {
    test.slow();
    const errors = await openGame(page);
    await makeYoung(page, 8);
    await openPiece(page, 'Little Steps');
    await page.waitForTimeout(800);
    expect(await litKeys(page)).toEqual([]);
    // ft_1_61.AC6 the ring by the awaited note fills while the light waits
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice').playSession.staffView as unknown as { ringShown: string }).ringShown)).toMatch(/^0:\d+$/);
    await page.screenshot({ path: 'test-results/young-practice-wait.png' });
    // three wrong keys: today's rule would light it after two
    for (let i = 0; i < 3; i++) await playWithVirtualPiano(page, [LITTLE_STEPS[0]! + 1]);
    expect(await litKeys(page)).toEqual([]);
    await expect.poll(() => litKeys(page), { timeout: 12_000 }).toEqual([LITTLE_STEPS[0]]);
    // the right key: the next note waits again from the start
    await playWithVirtualPiano(page, [LITTLE_STEPS[0]!]);
    await expect.poll(() => litKeys(page)).toEqual([]);
    await expect.poll(() => litKeys(page), { timeout: 12_000 }).toEqual([LITTLE_STEPS[1]]);
    expectNoErrors(errors);
  });

  test('ft_1_61.AC25 ft_1_61.AC26 a young player\'s key lights in the note trainer after the wait; a lit note pays nothing and costs no life, and the notes read count for the wait', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await makeYoung(page, 3);
    await openFromStand(page, 'Note names');
    await waitForScene(page, 'noteTrainer');
    type Trainer = { round: { target: number; lives: number; xp: number; found: number }; staff: { ringShown: string } | null };
    const round = () => page.evaluate(() => { const { target, lives, xp, found } = (window.__game.scene.getScene('noteTrainer') as unknown as Trainer).round; return { target, lives, xp, found }; });
    const first = await round();
    expect(await litKeys(page)).toEqual([]);
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as Trainer).staff?.ringShown)).toMatch(/^0:\d+$/);
    await page.screenshot({ path: 'test-results/young-note-trainer-wait.png' });
    await expect.poll(() => litKeys(page), { timeout: 12_000 }).toEqual([first.target]);
    await page.screenshot({ path: 'test-results/young-note-trainer-lit.png' });
    await playWithVirtualPiano(page, [first.target]);
    await expect.poll(round).toMatchObject({ lives: 3, xp: 0, found: 1 });
    expect(await litKeys(page)).toEqual([]);
    // the next one read at once pays (a press of its own: keys within 40 ms are one), and both counted for the wait once the trainer is left
    await page.waitForTimeout(60);
    await playWithVirtualPiano(page, [(await round()).target]);
    await expect.poll(async () => (await round()).xp).toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    await expect.poll(() => keptWait(page)).toBe('01');
    expect(await litKeys(page)).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_1_61.AC25 a young player\'s keys light in chord from its name and in scales, and for any other player they stay dark', async ({ page }) => {
    test.slow();
    const errors = await openGame(page);
    const start = (key: string) => page.evaluate((k) => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data?: unknown): void } }).scene.start(k); }, key);
    const awaited = (key: string) => page.evaluate((k) => {
      const { round } = window.__game.scene.getScene(k) as unknown as { round: { awaitedKeys?(): number[]; chart?: { notes: { midi: number }[] }; play?(): { awaiting: number[] } } };
      return round.awaitedKeys ? round.awaitedKeys() : round.play!().awaiting.map((i) => round.chart!.notes[i]!.midi);
    }, key);
    await makeYoung(page, 5);
    for (const key of ['chordTrainer', 'shapeTrainer']) {
      await start(key);
      await waitForScene(page, key);
      const keys = await awaited(key);
      expect(await litKeys(page)).toEqual([]);
      await page.waitForTimeout(1000);
      await page.screenshot({ path: `test-results/young-${key}-wait.png` });
      await expect.poll(() => litKeys(page), { timeout: 12_000 }).toEqual(keys);
      await page.screenshot({ path: `test-results/young-${key}-lit.png` });
      await page.evaluate((chord) => { for (const k of chord) window.__virtualDevice!.press(k, 80); for (const k of chord) window.__virtualDevice!.release(k); }, keys);
      await expect.poll(() => litKeys(page)).toEqual([]);
    }
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      await profiles.saveCurriculum(profiles.profile.id, { base: 85, pieces: [], calendar: [] });
    });
    // ft_1_61.AC26 scales and chords use the wait and do not move it
    expect(await keptWait(page)).toBeNull();
    // the light switch is still on: only being young lights the key; well past the 5 s
    expect(await page.evaluate(() => (window.__game.registry.get('context').profiles as { keyLights: { enabled: boolean } }).keyLights.enabled)).toBe(true);
    for (const key of ['noteTrainer', 'chordTrainer', 'shapeTrainer']) {
      await start(key);
      await waitForScene(page, key);
      await page.waitForTimeout(8000);
      expect(await litKeys(page)).toEqual([]);
    }
    expectNoErrors(errors);
  });

  test('ft_1_61.AC27 in an exchange a young player\'s key lights after the wait, and a note played once lit is not counted as read', async ({ page }) => {
    test.slow();
    const errors = await openGame(page);
    await makeYoung(page, 3);
    await page.evaluate(() => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string): void } }).scene.start('profile'); });
    await waitForScene(page, 'profile');
    await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { kiurQuestions(head: { x: number; y: number }, piece: string): void }).kiurQuestions({ x: 60, y: 40 }, 'little-steps'));
    await expect.poll(async () => (await trainerState(page))?.who ?? null).toBe('visitor');
    await endTrainerPhrase(page);
    await expect.poll(async () => (await trainerState(page))?.who, { timeout: 10_000 }).toBe('student');
    const keys = await trainerKeys(page);
    // the arrow stands on the phrase's first note before any key
    expect(await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { trainer: { staff: { view: { cursors: Set<number> } } } }).trainer.staff.view.cursors.size)).toBe(1);
    expect(await litKeys(page)).toEqual([]);
    const ring = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { trainer: { staff: { view: { ringShown: string } } | null } }).trainer.staff?.view.ringShown);
    await expect.poll(ring).toMatch(/^\d+:[1-9]\d*$/);
    const first = await ring();
    await page.screenshot({ path: 'test-results/young-turns-wait.png' });
    await expect.poll(() => litKeys(page), { timeout: 12_000 }).toEqual([keys[0]]);
    await page.screenshot({ path: 'test-results/young-turns-lit.png' });
    await playWithVirtualPiano(page, [keys[0]!, keys[1]!]);
    expect(await litKeys(page)).toEqual([]);
    // the ring goes along to the note awaited now
    await expect.poll(async () => (await ring())?.split(':')[0]).toBe(String(Number(first!.split(':')[0]) + 2));
    await page.screenshot({ path: 'test-results/young-turns-next.png' });
    // ft_1_61.AC26 the note after the light and the one read at once both count for the wait once the exchange is left
    await page.evaluate(() => { (window.__game.scene.getScene('profile') as unknown as { scene: { start(key: string): void } }).scene.start('noteTrainer'); });
    await expect.poll(() => keptWait(page)).toBe('01');
    expectNoErrors(errors);
  });

  test('ft_1_61.AC28 the teacher sees how long each note takes the student, the slowest first', async ({ page }) => {
    const errors = await openGame(page);
    await makeYoung(page, 5);
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      await profiles.keepAnswers([[60, 900], [64, 4200], [67, 1500], [62, 2100], [65, 3300], [69, 1200], [71, 2800]].map(([midi, latencyMs]) => ({ item: `reach:${midi}`, firstTry: true, latencyMs: latencyMs! })), false);
    });
    await openTeacher(page);
    await expect.poll(() => sceneButton(page, 'teacher', 'Young player')).toBeGreaterThan(-1);
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Young player'));
    await waitForScene(page, 'teacherYoung');
    // the page stands once the player's save is read
    await expect.poll(() => sceneButton(page, 'teacherYoung', 'Next')).toBeGreaterThan(-1);
    for (const heading of ['Songs', 'Notes', 'Key light']) {
      await clickButton(page, 'teacherYoung', await sceneButton(page, 'teacherYoung', 'Next'));
      await expect.poll(() => sceneTexts(page, 'teacherYoung')).toContain(heading);
    }
    const times = (await sceneTexts(page, 'teacherYoung')).filter((line) => / \d\.\d s$/.test(line));
    expect(times.slice(0, 3)).toEqual(['E4 4.2 s', 'F4 3.3 s', 'B4 2.8 s']);
    await page.screenshot({ path: 'test-results/teacher-young-times.png' });
    expectNoErrors(errors);
  });

  test('ft_1_61.AC2 a young player\'s learning run offers the light with no policy of the teacher', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?learn=1');
    await makeYoung(page, 3);
    await page.evaluate(() => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start('practice', { chartId: 'little-steps', learn: true }); });
    await waitForScene(page, 'practice');
    // no wrong key and no policy: only the young wait can light it
    await expect.poll(() => litKeys(page), { timeout: 8000 }).toEqual([LITTLE_STEPS[0]]);
    expectNoErrors(errors);
  });

  test('ft_1_32.AC28 the laps of a missed note\'s loop leave a young player\'s light wait as it was, and the step\'s own notes move it on', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&learn=1');
    await makeYoung(page, 8);
    await page.evaluate(() => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start('practice', { chartId: 'little-steps', learn: true }); });
    await waitForScene(page, 'practice');
    const run = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice') as unknown as { afterLearnRun: boolean; leaving: boolean; lightWait?: unknown; learn: { run: { kind: string; loop?: { clean: number } } } };
      return { kind: scene.learn.run.kind, clean: scene.learn.run.loop?.clean ?? null, ready: scene.afterLearnRun && !scene.leaving && scene.lightWait !== undefined };
    });
    const wait = () => page.evaluate(() => (window.__game.registry.get('context').profiles.profile as { lightWait?: { recent: string } }).lightWait?.recent ?? '');
    await playWithVirtualPiano(page, [LITTLE_STEPS[0]! + 1]);
    await expect.poll(run, { timeout: 10_000 }).toEqual({ kind: 'step', clean: null, ready: true });
    await playWithVirtualPiano(page, [LITTLE_STEPS[0]! + 1]);
    await expect.poll(run, { timeout: 10_000 }).toEqual({ kind: 'loop', clean: 0, ready: true });
    const before = await wait();
    await playWithVirtualPiano(page, LITTLE_STEPS.slice(0, 2));
    await expect.poll(run, { timeout: 10_000 }).toEqual({ kind: 'loop', clean: 1, ready: true });
    await playWithVirtualPiano(page, LITTLE_STEPS.slice(0, 2));
    await expect.poll(run, { timeout: 10_000 }).toEqual({ kind: 'step', clean: null, ready: true });
    expect(await wait()).toBe(before);
    await playWithVirtualPiano(page, LITTLE_STEPS.slice(0, 4));
    await expect.poll(async () => (await wait()).length, { timeout: 10_000 }).toBeGreaterThan(before.length);
    expectNoErrors(errors);
  });

  test('ft_1_61.AC5 a young player\'s score screen shows the time to the key, the notes that needed the light and the wait', async ({ page }) => {
    const errors = await openGame(page);
    await makeYoung(page, 8);
    await openPiece(page, 'Little Steps');
    // one wrong key first on the second note: it needed the light; the rest beat it
    await playWithVirtualPiano(page, [LITTLE_STEPS[0]!, LITTLE_STEPS[1]! - 1, ...LITTLE_STEPS.slice(1)]);
    await expect.poll(() => page.evaluate(() => (window.__game.registry.get('context').profiles.profile as { lightWait?: { recent: string } }).lightWait?.recent ?? '')).toBe('10111111111');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'results');
    const texts = await sceneTexts(page, 'results');
    expect(texts).toEqual(expect.arrayContaining(['Needed the light: 1 of 11', 'Light waits: 8 s → 8 s']));
    expect(texts.some((line) => /^Time to the key: \d+\.\d s$/.test(line))).toBe(true);
    // ft_1_61.AC6 the lamps from 8 s to off, the first lit
    expect(await page.evaluate(() => window.__game.scene.getScene('results').lampsShown as number)).toBe(1);
    await page.screenshot({ path: 'test-results/young-results.png' });
    expectNoErrors(errors);
  });

  test('ft_1_61.AC10 a young player reads the colour staff: bubbles with letters on tinted lines, a tick under each note played right, a ring after a wrong key', async ({ page }) => {
    const errors = await openGame(page);
    // the ticks are the teacher's to switch on (rule 11)
    await makeYoung(page, 15, { marks: true });
    await openPiece(page, 'Little Steps');
    type Shown = { bubbles: number; letters: string[]; tints: number; marks: Record<string, number> } | null;
    const shown = () => page.evaluate(() => (window.__game.scene.getScene('practice').playSession.staffView as unknown as { colourShown: Shown }).colourShown);
    await expect.poll(async () => (await shown())?.bubbles ?? 0).toBeGreaterThan(0);
    expect((await shown())!.letters.slice(0, 5)).toEqual(['C', 'D', 'E', 'F', 'G']);
    expect((await shown())!.tints).toBeGreaterThan(0);
    // right, then a wrong key before the second: its colour crossed out, no name under it; then right
    await playWithVirtualPiano(page, [LITTLE_STEPS[0]!, LITTLE_STEPS[1]! + 2]);
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice').playSession.staffView as unknown as { playedShown: string | null }).playedShown)).toBeNull();
    await page.screenshot({ path: 'test-results/colour-staff-wrong.png' });
    await playWithVirtualPiano(page, [LITTLE_STEPS[1]!, LITTLE_STEPS[2]!]);
    await expect.poll(async () => (await shown())?.marks).toEqual({ tick: 2, ring: 1 });
    // the on-screen keys wear the notes' colours: C red, D orange, no sticker on a black key
    const sticker = (midi: number) => page.evaluate((m) => document.querySelector(`[data-midi="${m}"]`)?.getAttribute('data-colour') ?? null, midi);
    expect([await sticker(60), await sticker(62), await sticker(61)]).toEqual(['#e53935', '#fb8c00', '']);
    await page.screenshot({ path: 'test-results/colour-staff.png' });
    // they come off when the practice screen closes
    await page.keyboard.press('Escape');
    await waitForScene(page, 'results');
    expect(await sticker(60)).toBe('');
    expectNoErrors(errors);
  });

  for (const marks of [false, true]) {
    test(`ft_1_61.AC30 in Tempo mode a bubble played early or late shows which side of the beat its key came${marks ? ', in place of the tick' : ''}`, async ({ page }) => {
      test.slow();
      const errors = await openGame(page);
      await makeYoung(page, 15, marks ? { marks } : {});
      await page.evaluate((view) => window.__game.registry.get('context').profiles.updatePlaySettings({ mode: 'tempo', scoreView: view }), marks ? 'number' : 'colour');
      await openPiece(page, 'Little Steps');
      type Shown = { marks: Record<string, number>; glows: Record<string, number> } | null;
      const shown = () => page.evaluate(() => (window.__game.scene.getScene('practice').playSession.staffView as unknown as { colourShown: Shown }).colourShown);
      await expect.poll(async () => (await shown()) !== null).toBe(true);
      // the first key starts the count-in; then on the beat, early, late, and the fourth left out
      await page.evaluate(() => { window.__virtualDevice!.press(60); window.__virtualDevice!.release(60); });
      await page.evaluate((midis) => new Promise<void>((resolve) => {
        const { transport, chart } = window.__game.scene.getScene('practice') as unknown as { transport: { timeOfTick(tick: number): number }; chart: { notes: { tick: number }[] } };
        const clock = window.__game.registry.get('context').audio.clock;
        const off = [0, -300, 300]; // past the on-time band, about 206 ms at this tempo, also where the machine is slow
        let next = 0;
        const timer = setInterval(() => {
          const due = transport.timeOfTick(chart.notes[next]!.tick) + off[next]!;
          if (clock.nowMs() < due) return;
          // stamped with its meant moment: a timer that fires late on a busy machine makes no key late
          window.__virtualDevice!.press(midis[next]!, 80, clock.toDomTime(due));
          window.__virtualDevice!.release(midis[next]!);
          next += 1;
          if (next === off.length) { clearInterval(timer); resolve(); }
        }, 5);
      }), LITTLE_STEPS.slice(0, 3));
      await expect.poll(async () => (await shown())?.marks).toMatchObject({ early: 1, late: 1, ...(marks ? { tick: 1 } : {}) });
      // the run goes on and every note left out adds one: at least the fourth, never an exact count
      await expect.poll(async () => (marks ? (await shown())?.marks['cross'] : (await shown())?.glows['faded']) ?? 0).toBeGreaterThanOrEqual(1);
      if (!marks) expect((await shown())?.glows['shone']).toBe(3);
      // the second note's key came early, the third's late
      expect(await page.evaluate(() => (window.__game.scene.getScene('practice').playSession.staffView as unknown as { colourMarks: (string | null)[] }).colourMarks.slice(1, 3))).toEqual(['early', 'late']);
      await page.screenshot({ path: `test-results/colour-staff-tempo${marks ? '-marks' : ''}.png` });
      expectNoErrors(errors);
    });
  }

  test('ft_1_61.AC11 a young player is answered in light and sound: a note right at first try shines with its shimmer, one after a wrong key lights alone', async ({ page }) => {
    const errors = await openGame(page);
    await makeYoung(page, 15);
    await openPiece(page, 'Little Steps');
    type Shown = { marks: Record<string, number>; glows: Record<string, number> } | null;
    const shown = () => page.evaluate(() => (window.__game.scene.getScene('practice').playSession.staffView as unknown as { colourShown: Shown }).colourShown);
    await expect.poll(async () => (await shown()) !== null).toBe(true);
    await countEffects(page);
    // right, a wrong key before the second (faint, not crossed), the second, then the third
    await playWithVirtualPiano(page, [LITTLE_STEPS[0]!, LITTLE_STEPS[1]! + 2]);
    await page.screenshot({ path: 'test-results/colour-staff-wrong-faint.png' });
    await playWithVirtualPiano(page, [LITTLE_STEPS[1]!, LITTLE_STEPS[2]!]);
    await expect.poll(async () => (await shown())?.glows).toEqual({ shone: 2, lit: 1 });
    expect((await shown())?.marks).toEqual({});
    // the beat lane stays grey: a red or green dot over coloured notes would name a note (rule 10)
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice').playSession.staffView as unknown as { laneShown(): { coloured: number } }).laneShown().coloured)).toBe(0);
    // a shimmer for each note right at first try, none for the one after the wrong key
    await expect.poll(() => effectsPlayed(page)).toHaveLength(2);
    await page.screenshot({ path: 'test-results/colour-staff-shine.png' });
    expectNoErrors(errors);
  });

  test('ft_1_61.AC10 the teacher\'s switches: the colour-blind set with no letters and no tint', async ({ page }) => {
    const errors = await openGame(page);
    await makeYoung(page, 15, { colours: 'blind', letters: false, tint: false });
    await openPiece(page, 'Little Steps');
    type Shown = { bubbles: number; letters: string[]; tints: number } | null;
    const shown = () => page.evaluate(() => (window.__game.scene.getScene('practice').playSession.staffView as unknown as { colourShown: Shown }).colourShown);
    await expect.poll(async () => (await shown())?.bubbles ?? 0).toBeGreaterThan(0);
    expect(await shown()).toMatchObject({ letters: [], tints: 0 });
    await page.screenshot({ path: 'test-results/colour-staff-blind.png' });
    expectNoErrors(errors);
  });

  test('ft_1_61.AC22 a learned note loses its tint, its letter, its bubble and its colour in turn, has them back while it waits long, and the score screen shows what changed', async ({ page }) => {
    const errors = await openGame(page);
    await makeYoung(page, 3, { grows: false });
    await page.evaluate(async () => {
      const at = (step: number, recent = '') => ({ step, recent, day: '2000-01-01' });
      await window.__game.registry.get('context').profiles.keepYoungNotes({ 'treble:C4': at(4), 'treble:D4': at(3), 'treble:E4': at(2, '1111111111'), 'treble:F4': at(1) });
    });
    await openPiece(page, 'Little Steps');
    type Shown = { bubbles: number; heads: number; letters: string[]; tints: number } | null;
    const shown = () => page.evaluate(() => (window.__game.scene.getScene('practice').playSession.staffView as unknown as { colourShown: Shown }).colourShown);
    await expect.poll(async () => (await shown())?.heads ?? 0).toBeGreaterThan(0);
    const first = (await shown())!;
    // C and D are heads; E and F bubbles, E without its letter
    expect(new Set(first.letters)).not.toContain('E');
    expect(first.letters).toContain('F');
    expect(first.letters).not.toContain('C');
    await page.screenshot({ path: 'test-results/colour-staff-fading.png' });
    // the first note left waiting is a bubble with its letter again, when its key lights
    await expect.poll(async () => (await shown())!.letters.length, { timeout: 8000 }).toBe(first.letters.length + 1);
    expect((await shown())!.heads).toBe(first.heads - 1);
    await playWithVirtualPiano(page, LITTLE_STEPS);
    // E was read right and quick once more: its bubble has gone
    await expect.poll(() => page.evaluate(() => (window.__game.registry.get('context').profiles as unknown as { youngNotes: Record<string, { step: number }> }).youngNotes['treble:E4']!.step)).toBe(3);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'results');
    expect(await page.evaluate(() => (window.__game.scene.getScene('results') as unknown as { fadedShown: number }).fadedShown)).toBe(1);
    await page.screenshot({ path: 'test-results/young-results-fading.png' });
    expectNoErrors(errors);
  });

  test('ft_1_61.AC10 with the coloured staff off a young player reads the plain staff', async ({ page }) => {
    const errors = await openGame(page);
    await makeYoung(page, 15, { staffColours: false });
    await openPiece(page, 'Little Steps');
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice').playSession.staffView as unknown as { ringShown: string }).ringShown)).toMatch(/^0:\d+$/);
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice').playSession.staffView as unknown as { colourShown: unknown }).colourShown)).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_61.AC7 the stand opens the colour row: each dot is its colour in any octave, a wrong key is crossed out and waited past, each bubble fills while held', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    // the step after the notes alone: holding, with the ticks and counts the teacher switched on (rule 11)
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const now = await profiles.curriculumOf(profiles.profile.id);
      await profiles.saveCurriculum(profiles.profile.id, { ...(now ?? { base: 85, pieces: [], calendar: [] }), young: { lightAfterS: 5, holds: true, marks: true } });
    });
    await openFromStand(page, 'Colors in a row');
    await openFromShelf(page, 'mix');
    await expect.poll(() => rowView(page, (v) => v.tune?.dots.length ?? 0)).toBeGreaterThanOrEqual(4);
    const tune = (await rowView(page, (v) => v.tune))!;
    expect(new Set(tune.dots.map((d) => d.letter)).size).toBeLessThanOrEqual(3);
    // the letters are in the dots, the arrow under the first
    await expect.poll(() => rowView(page, (v) => v.shown.marks[0])).toBe('await');
    expect(await rowView(page, (v) => v.shown.texts)).toEqual(tune.dots.slice(0, 8).map((d) => d.letter));
    // a key of another letter: crossed out, the dot still awaited
    const wrong = tune.dots[0]!.letter === 'G' ? 69 : 67;
    await playWithVirtualPiano(page, [wrong]);
    await expect.poll(() => rowView(page, (v) => v.wrongShown)).toBe(true);
    expect(await rowView(page, (v) => v.shown.marks[0])).toBe('await');
    // every dot an octave up, each held for its length (750 ms a beat): the bubbles fill
    await page.evaluate(async (dots) => {
      const until = (at: number) => new Promise((r) => setTimeout(r, at - performance.now()));
      let at = performance.now();
      for (const dot of dots) {
        const up = at + dot.beats * 750 + 80;
        window.__virtualDevice!.press(dot.midi + 12, 64, at);
        await until(up);
        window.__virtualDevice!.release(dot.midi + 12, up);
        await until(at = up + 60);
      }
    }, tune.dots);
    const n = tune.dots.length;
    // ft_1_61.AC9 every bubble full; a ring under the dot after the wrong key, a tick under the rest
    await expect.poll(() => rowView(page, (v) => v.shown.texts.filter((x) => x.includes('/')))).toEqual([`${n - 1}/${n}`, `${n}/${n}`]);
    const marks = await rowView(page, (v) => v.shown.marks);
    expect(marks[0]).toBe('ring');
    expect(marks.slice(1).every((m) => m === 'tick')).toBe(true);
    // not clean: a key after a moment plays the same tune again
    await page.waitForTimeout(1100);
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => rowView(page, (v) => v.shown.marks[0])).toBe('await');
    expect(await rowView(page, (v) => v.tune?.id)).toBe(tune.id);
    await page.screenshot({ path: 'test-results/colour-row.png' });
    expectNoErrors(errors);
  });

  test('ft_1_61.AC13 Kiur stands on the awaited bubble and hops on; the settings bar shows the keyboard; with his switch off the arrow is back', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await openFromStand(page, 'Colors in a row');
    await openFromShelf(page, 'mix');
    await expect.poll(() => rowView(page, (v) => v.tune?.dots.length ?? 0)).toBeGreaterThanOrEqual(4);
    const tune = (await rowView(page, (v) => v.tune))!;
    await expect.poll(() => rowView(page, (v) => v.kiurShown?.dot ?? null)).toBe(0);
    expect(await rowView(page, (v) => v.rowView!.look.arrow)).toBe(false);
    // the first dot played: he hops on to the second
    await playWithVirtualPiano(page, [tune.dots[0]!.midi]);
    await expect.poll(() => rowView(page, (v) => v.kiurShown?.dot ?? null)).toBe(1);
    await expect.poll(() => rowView(page, (v) => v.kiurShown?.hopping ?? true)).toBe(false);
    await page.screenshot({ path: 'test-results/colour-row-kiur.png' });
    // Show the keyboard on the settings bar, one press each way
    const keysShown = () => page.evaluate(() => window.__game.registry.get('context').keyboardSwitch.shown() as boolean);
    const before = await keysShown();
    await clickButton(page, 'colourRow', await sceneButton(page, 'colourRow', 'Show the keyboard'));
    await expect.poll(keysShown).toBe(!before);
    await clickButton(page, 'colourRow', await sceneButton(page, 'colourRow', 'Show the keyboard'));
    await expect.poll(keysShown).toBe(before);
    // the teacher switches Kiur off: the arrow is back and he is gone
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const now = await profiles.curriculumOf(profiles.profile.id);
      await profiles.saveCurriculum(profiles.profile.id, { ...(now ?? { base: 85, pieces: [], calendar: [] }), young: { lightAfterS: 5, stage: 'row', kiur: false } });
      (window.__game.scene.getScene('colourRow') as unknown as { scene: { restart(): void } }).scene.restart();
    });
    await expect.poll(() => rowView(page, (v) => v.rowView?.look.arrow ?? null)).toBe(true);
    expect(await rowView(page, (v) => v.kiurShown)).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_61.AC14 the on-screen keys show one octave on the row, and Kiur points at the awaited bubble\'s key while they show', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await openFromStand(page, 'Colors in a row');
    await openFromShelf(page, 'mix');
    await expect.poll(() => rowView(page, (v) => v.tune?.dots.length ?? 0)).toBeGreaterThanOrEqual(4);
    const tune = (await rowView(page, (v) => v.tune))!;
    const keyOf = (midi: number) => 60 + (((midi - 60) % 12) + 12) % 12;
    const keysShown = () => page.evaluate(() => window.__game.registry.get('context').keyboardSwitch.shown() as boolean);
    const keysSeen = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-midi]')].filter((k) => k.style.display !== 'none').length);
    if (!(await keysShown())) await clickButton(page, 'colourRow', await sceneButton(page, 'colourRow', 'Show the keyboard'));
    await expect.poll(keysShown).toBe(true);
    expect(await keysSeen()).toBe(12);
    await expect.poll(() => rowView(page, (v) => v.kiurShown?.pointsAt ?? null)).toBe(keyOf(tune.dots[0]!.midi));
    await playWithVirtualPiano(page, [tune.dots[0]!.midi]);
    await expect.poll(() => rowView(page, (v) => v.kiurShown?.pointsAt ?? null)).toBe(keyOf(tune.dots[1]!.midi));
    // the arrowhead is on the key itself, never on a button of the strip between
    const pointedKeys = () => page.evaluate(() => [...document.querySelectorAll('[data-midi]')].filter((k) => k.getAttribute('data-pointed')).map((k) => Number(k.getAttribute('data-midi'))));
    await expect.poll(pointedKeys).toEqual([keyOf(tune.dots[1]!.midi)]);
    await expect.poll(() => rowView(page, (v) => v.kiurShown?.hopping ?? true)).toBe(false);
    // his wing goes out to the side of the bubble the key lies on
    const side = (midi: number) => page.evaluate((m) => {
      const scene = window.__game.scene.getScene('colourRow') as unknown as { awaitedAt: { x: number }; scale: { width: number }; game: { canvas: HTMLCanvasElement } };
      const canvas = scene.game.canvas.getBoundingClientRect(), key = document.querySelector(`[data-midi="${m}"]`)!.getBoundingClientRect();
      return ((key.left + key.width / 2 - canvas.left) / canvas.width) * scene.scale.width < scene.awaitedAt.x ? 'left' : 'right';
    }, midi);
    expect(await rowView(page, (v) => v.kiurShown?.wing ?? null)).toBe(await side(keyOf(tune.dots[1]!.midi)));
    await page.screenshot({ path: 'test-results/colour-row-kiur-points.png' });
    // the keys hidden: he points at nothing
    await clickButton(page, 'colourRow', await sceneButton(page, 'colourRow', 'Show the keyboard'));
    await expect.poll(keysShown).toBe(false);
    await expect.poll(() => rowView(page, (v) => (v.kiurShown ? v.kiurShown.pointsAt : 'gone'))).toBeNull();
    // off the row and its shelf, the whole keyboard again
    await page.keyboard.press('Escape');
    await waitForScene(page, 'colourShelf');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'profile');
    expect(await keysSeen()).toBe(61);
    expectNoErrors(errors);
  });

  test('ft_1_61.AC9 a young player the teacher starts on the row plays it at the piano; with the letters and the holds off, a clean tune moves on by itself', async ({ page }) => {
    const errors = await openGame(page);
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const now = await profiles.curriculumOf(profiles.profile.id);
      await profiles.saveCurriculum(profiles.profile.id, { ...(now ?? { base: 85, pieces: [], calendar: [] }), young: { lightAfterS: 5, stage: 'row', letters: false, holds: false, colours: 'blind' } });
    });
    await clickButton(page, 'menu', await menuButton(page, 'Back'));
    await waitForScene(page, 'profile');
    // once the room has read the teacher's settings, its piano opens the row
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { curriculum: { young?: { stage?: string } } | null }).curriculum?.young?.stage)).toBe('row');
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Piano'));
    await openFromShelf(page, 'mix');
    await expect.poll(() => rowView(page, (v) => v.tune?.dots.length ?? 0)).toBeGreaterThanOrEqual(4);
    const tune = (await rowView(page, (v) => v.tune))!;
    // no letters in the dots
    expect(await rowView(page, (v) => v.shown.texts)).toEqual([]);
    await countEffects(page);
    await playWithVirtualPiano(page, tune.dots.map((d) => d.midi));
    // ft_1_61.AC11 notes first, no counts: every dot of the page shines, the sparkle each and the clean tune's step up at the end
    await expect.poll(() => effectsPlayed(page)).toHaveLength(tune.dots.length + 1);
    await expect.poll(() => rowView(page, (v) => v.shown.shining.every(Boolean))).toBe(true);
    expect(await rowView(page, (v) => v.shown.texts)).toEqual([]);
    await page.screenshot({ path: 'test-results/colour-row-clean.png' });
    // no key needed: the next tune comes by itself after 5 s
    await expect.poll(() => rowView(page, (v) => v.tune?.id), { timeout: 9000 }).not.toBe(tune.id);
    await page.screenshot({ path: 'test-results/colour-row-blind.png' });
    expectNoErrors(errors);
  });

  test('ft_1_61.AC12 notes first: on a young player\'s row a right key fills its bubble at once and shines, a wrong key shows its colour faintly, uncrossed', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const now = await profiles.curriculumOf(profiles.profile.id);
      await profiles.saveCurriculum(profiles.profile.id, { ...(now ?? { base: 85, pieces: [], calendar: [] }), young: { lightAfterS: 5 } });
    });
    await openFromStand(page, 'Colors in a row');
    await openFromShelf(page, 'mix');
    await expect.poll(() => rowView(page, (v) => v.tune?.dots.length ?? 0)).toBeGreaterThanOrEqual(4);
    const tune = (await rowView(page, (v) => v.tune))!;
    await countEffects(page);
    // a quick tap is enough: the first bubble is full at once and shines
    await playWithVirtualPiano(page, [tune.dots[0]!.midi]);
    await expect.poll(() => rowView(page, (v) => v.shown.fills[0])).toBe(1);
    expect(await rowView(page, (v) => v.shown.shining[0])).toBe(true);
    await expect.poll(() => effectsPlayed(page)).toHaveLength(1);
    // a wrong key: its colour shown, no tick, ring or cross anywhere; no shimmer
    const wrong = tune.dots[1]!.letter === 'G' ? 69 : 67;
    await playWithVirtualPiano(page, [wrong]);
    await expect.poll(() => rowView(page, (v) => v.wrongShown)).toBe(true);
    expect((await rowView(page, (v) => v.shown.marks)).filter((m) => m !== null && m !== 'await')).toEqual([]);
    await page.screenshot({ path: 'test-results/colour-row-wrong-faint.png' });
    // right after it: the bubble fills, but does not shine
    await playWithVirtualPiano(page, [tune.dots[1]!.midi]);
    await expect.poll(() => rowView(page, (v) => v.shown.fills[1])).toBe(1);
    expect(await rowView(page, (v) => v.shown.shining[1])).toBe(false);
    expect(await effectsPlayed(page)).toHaveLength(1);
    expectNoErrors(errors);
  });

  test('ft_1_61.AC23 with the left hand chosen the songs lie an octave lower, on the row and on a big staff with the bass clef, and keep marks of their own', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&keys=1', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await makeYoung(page, 5, { stage: 'steps', hear: false, hand: 'left' });
    await page.evaluate(() => window.__game.registry.get('context').profiles.keepYoungSong('hot-cross-buns/staff', 'clean'));
    await openFromStand(page, 'Colors in a row');
    await waitForScene(page, 'colourShelf');
    await expect.poll(() => shelf(page, (v) => v.shown.cards.map((c) => c.mark))).toEqual([null, null, null, null, null, null]);
    await page.screenshot({ path: 'test-results/left-hand-shelf.png' });
    await openFromShelf(page, 'brother-john');
    await expect.poll(() => rowView(page, (v) => v.turn?.phase)).toBe('play');
    expect(await rowView(page, (v) => (v.rowView!.layout as unknown as { staff: { clef: { kind: string } } }).staff.clef.kind)).toBe('bass');
    await playWithVirtualPiano(page, [48]);
    await expect.poll(() => rowView(page, (v) => v.shown.fills[0])).toBe(1);
    const keysShown = () => page.evaluate(() => window.__game.registry.get('context').keyboardSwitch.shown() as boolean);
    await expect.poll(() => sceneButton(page, 'colourRow', 'Show the keyboard')).toBeGreaterThan(-1);
    if (!(await keysShown())) await clickButton(page, 'colourRow', await sceneButton(page, 'colourRow', 'Show the keyboard'));
    // Kiur points at the D under middle C, and the keys end at the B under it
    await expect.poll(() => rowView(page, (v) => v.kiurShown?.pointsAt ?? null)).toBe(50);
    expect(await page.evaluate(() => document.querySelector<HTMLElement>('[data-midi="60"]')!.style.display)).toBe('none');
    await page.screenshot({ path: 'test-results/left-hand-staff.png' });
    const handShown = () => rowView(page, (v) => (v as unknown as { children: { getByName(name: string): unknown } }).children.getByName('leftHand') !== null);
    expect(await handShown()).toBe(true);
    // the row, its one octave under middle C, a song and the mix alike
    for (const song of ['mary-had-a-little-lamb', undefined]) {
      await page.evaluate(async (id) => {
        const { profiles } = window.__game.registry.get('context');
        const now = await profiles.curriculumOf(profiles.profile.id);
        await profiles.saveCurriculum(profiles.profile.id, { ...now!, young: { lightAfterS: 5, stage: 'row', hear: false, hand: 'left' } });
        (window.__game.scene.getScene('colourRow') as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start('colourRow', { song: id });
      }, song);
      // a song has turns, the mix has none: the screen before is not read by mistake
      await expect.poll(() => rowView(page, (v) => (v.rowView && !('staff' in v.rowView.layout) && v.kiurShown?.pointsAt ? (v.turn ? 'song' : 'mix') : null))).toBe(song ? 'song' : 'mix');
      expect(await rowView(page, (v) => v.kiurShown!.pointsAt!)).toBeGreaterThanOrEqual(48);
      expect(await rowView(page, (v) => v.kiurShown!.pointsAt!)).toBeLessThan(60);
      expect(await handShown()).toBe(true);
    }
    await page.screenshot({ path: 'test-results/left-hand-row.png' });
    expectNoErrors(errors);
  });

  test('ft_1_61.AC17 a student on the big staff learns the shelf\'s songs as bubbles at their height, marked apart from the row\'s', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&keys=1', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await makeYoung(page, 5, { stage: 'steps', hear: false });
    await page.evaluate(() => window.__game.registry.get('context').profiles.keepYoungSong('hot-cross-buns', 'clean'));
    await openFromStand(page, 'Colors in a row');
    await waitForScene(page, 'colourShelf');
    // the row's mark does not count here
    await expect.poll(() => shelf(page, (v) => v.shown.cards.map((c) => c.mark))).toEqual([null, null, null, null, null, null]);
    await openFromShelf(page, 'brother-john');
    // C, D, E, each higher on the staff than the one before
    const [c, d, e] = await rowView(page, (v) => v.rowView!.layout.dots.map((dot) => dot.y));
    expect(e!).toBeLessThan(d!);
    expect(d!).toBeLessThan(c!);
    await expect.poll(() => rowView(page, (v) => v.turn?.phase)).toBe('play');
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => rowView(page, (v) => v.shown.fills[0])).toBe(1);
    await page.screenshot({ path: 'test-results/big-staff-song.png' });
    // the on-screen keys reach down to the song's low G, and Kiur points at the note's own key
    const keysShown = () => page.evaluate(() => window.__game.registry.get('context').keyboardSwitch.shown() as boolean);
    if (!(await keysShown())) await clickButton(page, 'colourRow', await sceneButton(page, 'colourRow', 'Show the keyboard'));
    await expect.poll(keysShown).toBe(true);
    expect(await page.evaluate(() => document.querySelector<HTMLElement>('[data-midi="55"]')!.style.display)).not.toBe('none');
    await expect.poll(() => rowView(page, (v) => v.kiurShown?.pointsAt ?? null)).toBe(62);
    await page.screenshot({ path: 'test-results/big-staff-keys.png' });
    expectNoErrors(errors);
  });

  test('ft_1_89.AC12 on a piano too short for a song the big staff says which notes are played an octave away', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&keys=1', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await makeYoung(page, 5, { stage: 'steps', hear: false });
    const signs = () => rowView(page, (v) => (v as unknown as { rowView: { signsShown: number[] } | null }).rowView?.signsShown);
    await setShortPiano(page, 64, 88);
    await openFromStand(page, 'Colors in a row');
    await waitForScene(page, 'colourShelf');
    await openFromShelf(page, 'brother-john');
    await expect.poll(() => rowView(page, (v) => v.turn?.phase)).toBe('play');
    // C D E C twice: the piano's lowest key is the E
    expect(await signs()).toEqual([1, 1, 1, 1, 1, 1]);
    await page.screenshot({ path: 'test-results/big-staff-short.png' });
    // the key it names plays the note
    await playWithVirtualPiano(page, [72]);
    await expect.poll(() => rowView(page, (v) => v.shown.fills[0])).toBe(1);
    // a song that lies an octave away as a whole says it once, by the clef
    await setShortPiano(page, 72, 96);
    await page.evaluate(() => {
      (window.__game.scene.getScene('colourRow') as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start('colourRow', { song: 'hot-cross-buns' });
    });
    await expect.poll(() => rowView(page, (v) => v.tune?.id ?? '')).toContain('hot-cross-buns');
    await expect.poll(signs).toEqual([1]);
    await page.screenshot({ path: 'test-results/big-staff-short-whole.png' });
    expectNoErrors(errors);
  });

  test('ft_1_61.AC24 with two notes at once switched on a song has pairs of bubbles, played with both keys down together, on the row and on the big staff', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&keys=1', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await makeYoung(page, 15, { stage: 'row', hear: false, pairs: true });
    await page.evaluate(() => window.__game.registry.get('context').profiles.keepYoungSong('hot-cross-buns', 'clean'));
    await openFromStand(page, 'Colors in a row');
    // the song played with single notes is learned anew
    await expect.poll(() => shelf(page, (v) => v.shown.cards.map((c) => c.mark))).toEqual([null, null, null, null, null, null]);
    await openFromShelf(page, 'hot-cross-buns');
    const turn = (phase: string, phrase: number) => expect.poll(() => rowView(page, (v) => (v.turn ? `${v.turn.phase} ${v.turn.phrase}` : '')), { timeout: 20_000 }).toBe(`${phase} ${phrase}`);
    await turn('play', 0);
    expect(await rowView(page, (v) => v.rowView!.layout.dots.map((dot) => dot.under !== undefined))).toEqual([true, false, false, true, false, false]);
    const keysShown = () => page.evaluate(() => window.__game.registry.get('context').keyboardSwitch.shown() as boolean);
    if (!(await keysShown())) await clickButton(page, 'colourRow', await sceneButton(page, 'colourRow', 'Show the keyboard'));
    // Kiur points at both keys; with one down, at the other, and its bubble is full
    await expect.poll(() => rowView(page, (v) => v.kiurShown?.points ?? [])).toEqual([64, 60]);
    await page.screenshot({ path: 'test-results/pairs-row.png' });
    const key = (midi: number, down: boolean) => page.evaluate(([m, on]) => { if (on) window.__virtualDevice!.press(m, 80); else window.__virtualDevice!.release(m); }, [midi, down] as const);
    await key(64, true);
    await expect.poll(() => rowView(page, (v) => [v.shown.half, v.kiurShown?.dot, v.kiurShown?.points.join()])).toEqual(['E', 0, '60']);
    await page.screenshot({ path: 'test-results/pairs-half.png' });
    // let go alone it empties again, and is no mistake
    await key(64, false);
    await expect.poll(() => rowView(page, (v) => v.shown.half)).toBeNull();
    /** The phrase on the screen, a pair's keys down together. */
    const play = async () => {
      const dots = (await rowView(page, (v) => v.tune))!.dots;
      for (const [i, dot] of dots.entries()) {
        await playWithVirtualPiano(page, dot.under ? [dot.under.midi, dot.midi] : [dot.midi]);
        await expect.poll(() => rowView(page, (v) => v.shown.fills)).toEqual(dots.map((_, at) => (at <= i ? 1 : 0)));
      }
    };
    await play();
    await turn('play', 1);
    await play();
    await turn('play', 2);
    await play();
    await waitForScene(page, 'colourShelf');
    await expect.poll(() => page.evaluate(() => Object.keys(window.__game.registry.get('context').profiles.youngSongs))).toContain('hot-cross-buns/pairs');
    // the same on the big staff, each at its own height
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const now = await profiles.curriculumOf(profiles.profile.id);
      await profiles.saveCurriculum(profiles.profile.id, { ...now!, young: { lightAfterS: 15, stage: 'steps', hear: false, pairs: true } });
      (window.__game.scene.getScene('colourShelf') as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start('colourRow', { song: 'rain-rain' });
    });
    await waitForScene(page, 'colourRow');
    await expect.poll(() => rowView(page, (v) => (v.rowView && 'staff' in v.rowView.layout ? v.rowView.layout.dots[0]!.under! - v.rowView.layout.dots[0]!.y : 0))).toBeGreaterThan(20);
    await playWithVirtualPiano(page, [64, 67]);
    await expect.poll(() => rowView(page, (v) => v.shown.fills[0])).toBe(1);
    await page.screenshot({ path: 'test-results/pairs-staff.png' });
    expectNoErrors(errors);
  });

  test('ft_1_61.AC20 ft_1_61.AC21 with the lengths shown a phrase right but uneven earns a gold bead, one in time a star', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await makeYoung(page, 15, { stage: 'row', hear: false, stripes: true });
    await openFromStand(page, 'Colors in a row');
    await openFromShelf(page, 'hot-cross-buns');
    const turn = (phase: string, phrase: number) => expect.poll(() => rowView(page, (v) => (v.turn ? `${v.turn.phase} ${v.turn.phrase}` : '')), { timeout: 20_000 }).toBe(`${phase} ${phrase}`);
    await turn('play', 0);
    // E D C-, E D C-: only the long note drags a stripe
    expect(await rowView(page, (v) => v.rowView!.layout.dots.map((dot) => dot.end !== undefined))).toEqual([false, false, true, false, false, true]);
    const play = async (msABeat: number) => {
      const dots = (await rowView(page, (v) => v.tune))!.dots;
      let due = Date.now();
      for (const dot of dots) {
        await page.waitForTimeout(Math.max(0, due - Date.now()));
        await playWithVirtualPiano(page, [dot.midi]);
        due += dot.beats * msABeat;
      }
    };
    // every note alike, the long one too: right, and out of time
    await play(0);
    await turn('over', 0);
    expect(await rowView(page, (v) => v.turn!.beads)).toEqual(['clean', 'todo', 'todo']);
    await turn('play', 1);
    await play(1000);
    await turn('over', 1);
    expect(await rowView(page, (v) => v.turn!.beads)).toEqual(['clean', 'steady', 'todo']);
    await page.screenshot({ path: 'test-results/colour-song-star.png' });
    expectNoErrors(errors);
  });

  test('ft_1_61.AC21 on a piece each bubble drags its stripe, a note that fills its bar from the bar\'s start', async ({ page }) => {
    const errors = await openGame(page);
    await makeYoung(page, 15, { stripes: true });
    await openPiece(page, 'Little Steps');
    type Staff = { colourShown: { bubbles: number; stripes: number } | null; layout: { notes: { x: number }[] } };
    const staff = () => page.evaluate(() => { const v = window.__game.scene.getScene('practice').playSession.staffView as unknown as Staff; return { shown: v.colourShown, xs: v.layout.notes.map((n) => n.x) }; });
    await expect.poll(async () => (await staff()).shown?.stripes ?? 0).toBeGreaterThan(0);
    const { shown, xs } = await staff();
    expect(shown!.stripes).toBe(shown!.bubbles);
    // the last note is a whole one: under the second bar's first note
    expect(xs.at(-1)!).toBeCloseTo(xs[4]!, 0);
    // pale until played (ft_1_61.AC29), then painted at once, holding off
    expect(await stripesPainted(page)).toEqual(xs.map(() => 0));
    await playWithVirtualPiano(page, [LITTLE_STEPS[0]!]);
    await expect.poll(() => stripesPainted(page)).toEqual(xs.map((_, i) => (i === 0 ? 1 : 0)));
    await page.waitForTimeout(300); // the frame with it
    await page.screenshot({ path: 'test-results/colour-staff-stripes.png' });
    expectNoErrors(errors);
  });

  test('ft_1_61.AC29 with holding on a stripe on a piece is painted while its key is held and stays where the key came up', async ({ page }) => {
    const errors = await openGame(page);
    await makeYoung(page, 15, { stripes: true, holds: true });
    await openPiece(page, 'Little Steps');
    await expect.poll(async () => (await stripesPainted(page)).length).toBeGreaterThan(0);
    const press = (midi: number) => page.evaluate((k) => window.__virtualDevice!.press(k, 80), midi);
    const release = (midi: number) => page.evaluate((k) => window.__virtualDevice!.release(k), midi);
    // let go half way through: the next note comes all the same, the stripe stays as it was
    await page.evaluate((k) => new Promise<void>((done) => {
      const at = performance.now();
      window.__virtualDevice!.press(k, 80, at);
      setTimeout(() => { window.__virtualDevice!.release(k, at + 300); done(); }, 300);
    }), LITTLE_STEPS[0]!);
    await press(LITTLE_STEPS[1]!);
    await expect.poll(async () => (await stripesPainted(page))[1]).toBe(1);
    await release(LITTLE_STEPS[1]!);
    const painted = await stripesPainted(page);
    expect(painted[0]).toBeGreaterThan(0.3);
    expect(painted[0]).toBeLessThan(1);
    expect(painted.slice(2).every((f) => f === 0)).toBe(true);
    await page.screenshot({ path: 'test-results/colour-staff-held.png' });
    await page.waitForTimeout(500);
    expect((await stripesPainted(page))[0]).toBe(painted[0]);
    // the last note's too, while the pass that ended still shows
    for (const midi of LITTLE_STEPS.slice(2, -1)) { await press(midi); await release(midi); }
    await press(LITTLE_STEPS.at(-1)!);
    await expect.poll(async () => (await stripesPainted(page)).at(-1), { intervals: [100] }).toBeGreaterThan(0.1);
    expectNoErrors(errors);
  });

  test('ft_1_61.AC15 and AC16 from the piano alone: a card lifted, opened, a song learned phrase by phrase in turns, heard whole, and its card marked', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await openFromStand(page, 'Colors in a row');
    await waitForScene(page, 'colourShelf');
    await expect.poll(() => shelf(page, (v) => v.shown.cards.map((c) => c.key).join(''))).toBe('CDEFGA');
    expect(await shelf(page, (v) => v.kiurOn)).toBe('C');
    await page.waitForTimeout(1100);
    // one press lifts a card and opens nothing
    await playWithVirtualPiano(page, [64]);
    await expect.poll(() => shelf(page, (v) => v.shown.lifted)).toBe('E');
    await expect.poll(() => shelf(page, (v) => v.kiurOn)).toBe('E');
    await page.screenshot({ path: 'test-results/colour-shelf.png' });
    await openFromShelf(page, 'rain-rain');
    const turn = (phase: string, phrase: number) => expect.poll(() => rowView(page, (v) => (v.turn ? `${v.turn.phase} ${v.turn.phrase}` : '')), { timeout: 20_000 }).toBe(`${phase} ${phrase}`);
    // the game plays the phrase first; nothing is asked of the student
    await turn('listen', 0);
    await page.screenshot({ path: 'test-results/colour-song-listen.png' });
    await turn('play', 0);
    const play = async () => playWithVirtualPiano(page, (await rowView(page, (v) => v.tune))!.dots.map((d) => d.midi));
    // a slip: the same phrase again, the student's turn at once, and a clean one goes on
    await playWithVirtualPiano(page, [71]);
    await play();
    await turn('over', 0);
    await turn('play', 0);
    await play();
    await turn('over', 0);
    // a clean phrase whose keys happened to fall evenly is steady too
    expect(await rowView(page, (v) => v.turn!.beads)).toEqual([expect.stringMatching(/^(clean|steady)$/), 'todo']);
    await turn('listen', 1);
    await turn('play', 1);
    await play();
    await turn('over', 1);
    // its notes are alike in length, so played evenly it may earn the star (AC20)
    expect(await rowView(page, (v) => v.turn!.beads.map((bead) => bead === 'steady' ? 'clean' : bead))).toEqual(['clean', 'clean']);
    // the whole song sounds, then the shelf comes back by itself with the card marked
    await turn('whole', 1);
    await page.screenshot({ path: 'test-results/colour-song-whole.png' });
    await expect.poll(() => activeScene(page, 'colourShelf'), { timeout: 20_000 }).toBe(true);
    await expect.poll(() => shelf(page, (v) => v.shown.cards[0]?.mark)).toBe('clean');
    await expect.poll(() => shelf(page, (v) => v.kiurOn)).toBe('D');
    expectNoErrors(errors);
  });
});

type ShelfView = { shown: { page: number; pages: number; lifted: string | null; cards: { id: string; key: string; mark: string | null }[] }; kiurOn: string | null };
const shelf = <T>(page: Page, read: (v: ShelfView) => T) =>
  page.evaluate(([fn]) => (0, eval)(fn)(window.__game.scene.getScene('colourShelf')), [read.toString()] as const) as Promise<T>;
const activeScene = (page: Page, key: string) => page.evaluate((k) => window.__game.scene.getScenes(true).some((s) => s.scene.key === k), key);

/** Opens a card of the shelf of songs from the piano: the page turned with the B, the card's colour pressed twice. */
async function openFromShelf(page: Page, id: string): Promise<void> {
  await waitForScene(page, 'colourShelf');
  await expect.poll(() => shelf(page, (v) => v.shown.cards.length)).toBeGreaterThan(0);
  await page.waitForTimeout(1100); // keys pick nothing in the shelf's first moment
  const twice = async (midi: number) => {
    await playWithVirtualPiano(page, [midi]);
    await page.waitForTimeout(800); // the same key struck twice at once only lifts the card
    await playWithVirtualPiano(page, [midi]);
    await page.waitForTimeout(250);
  };
  const keyOf = () => shelf(page, (v) => v.shown.cards.map((c) => `${c.id}=${c.key}`));
  for (let turns = 0; turns < 3 && !(await keyOf()).some((c) => c.startsWith(`${id}=`)); turns++) await twice(71);
  const key = (await keyOf()).find((c) => c.startsWith(`${id}=`))!.at(-1)!;
  await twice({ C: 60, D: 62, E: 64, F: 65, G: 67, A: 69 }[key]!);
  await waitForScene(page, 'colourRow');
}

type RowView = {
  tune: { id: string; dots: { letter: string; midi: number; beats: number; under?: { letter: string; midi: number } }[] } | null;
  shown: { marks: (string | null)[]; fills: number[]; texts: string[]; shining: boolean[]; half: string | null };
  wrongShown: boolean;
  kiurShown: { dot: number; hopping: boolean; pointsAt: number | null; points: number[]; wing: string | null } | null;
  rowView: { layout: { dots: { x: number; y: number; end?: number; under?: number }[] }; look: { arrow: boolean } } | null;
  turn: { phase: string; phrase: number; beads: string[] } | null;
};
const rowView = <T>(page: Page, read: (v: RowView) => T) =>
  page.evaluate(([fn]) => (0, eval)(fn)(window.__game.scene.getScene('colourRow')), [read.toString()] as const) as Promise<T>;
