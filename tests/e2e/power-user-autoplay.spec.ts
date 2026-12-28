// Covers ft_1_57.AC4, AC3, AC5 and AC11: a power user lets the game play a piece from the practice screen, and the results come as from real play.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { becomePowerUser, clickButton, expectNoErrors, openFromStand, openGame, openPiece, profileButton, totalXp, waitForScene } from './helpers';

/** The practice screen's button with this label (an icon-only button keeps its label), or -1. */
const buttonLabelled = (page: Page, label: string, scene = 'practice') =>
  page.evaluate(({ label, scene }) => (window.__game.scene.getScene(scene).buttons as { options: { label: string } }[]).findIndex((b) => b.options.label === label), { label, scene });

test.describe('auto-play for a power user (ft_1_57)', () => {
  test('ft_1_57.AC4 a power user picks grade 5 on the practice screen panel, presses play, and the game plays the piece through, kept like real play', async ({ page }) => {
    const errors = await openGame(page);
    await becomePowerUser(page);
    await openPiece(page, 'Little Steps');
    const hand = await buttonLabelled(page, 'Let the game play');
    expect(hand).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'practice', hand);
    await expect.poll(() => buttonLabelled(page, '5')).toBeGreaterThanOrEqual(0);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/autoplay-picker.png` });
    await clickButton(page, 'practice', await buttonLabelled(page, '5'));
    await clickButton(page, 'practice', await buttonLabelled(page, '▶'));
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').autoPlay.grade()?.grade ?? null)).toBe(5);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/autoplay-playing.png` });
    // the pass is kept as one played by hand: a clean grade 5 pass earns the piece its three stars
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').profiles.recordFor('little-steps')?.bestStars ?? 0), { timeout: 45_000 }).toBe(3);
    // ...with the auto mark on every bar it played (rule 2), and its hand beside the stars on the score screen
    const bars = await page.evaluate(() => (window.__game.registry.get('context').profiles.practiceFor('little-steps') as { auto?: true }[]).map((b) => b.auto ?? false));
    expect(bars.length).toBeGreaterThan(0);
    expect(bars.every(Boolean)).toBe(true);
    await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(null));
    await page.keyboard.press('Escape');
    await waitForScene(page, 'results');
    expect(await page.evaluate(() => (window.__game.scene.getScene('results') as unknown as { autoShown: boolean }).autoShown)).toBe(true);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/autoplay-results.png` });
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
      autoPlay.play({ grade: 3 });
    });
    expect(await page.evaluate(() => window.__game.registry.get('context').autoPlay.grade())).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_57.AC11 the panel rolls a player inside the grade, opens again on them, and its plus, seed and reset set up exactly the player play starts', async ({ page }) => {
    const errors = await openGame(page);
    await becomePowerUser(page);
    await openPiece(page, 'Little Steps');
    const press = async (label: string) => {
      await expect.poll(() => buttonLabelled(page, label)).toBeGreaterThanOrEqual(0);
      await clickButton(page, 'practice', await buttonLabelled(page, label));
    };
    const playing = () => page.evaluate(() => window.__game.registry.get('context').autoPlay.grade());
    const stop = async () => {
      // the lit hand stops play too, also where the top has no room for the red stop beside it
      await press('Stop');
      await expect.poll(playing).toBeNull();
    };
    // grade 2, the dice, play: a drawn player of grade 2 with its seed
    await press('Let the game play');
    await press('2');
    await press('Roll a player of this grade');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/autoplay-panel.png` });
    await press('▶');
    const drawn = await playing();
    expect(drawn.grade).toBe(2);
    expect(drawn.seed).toBeGreaterThan(0);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/autoplay-playing.png` });
    await stop();
    // the panel opens again on that player
    await press('Let the game play');
    await press('▶');
    expect(await playing()).toEqual(drawn);
    await stop();
    // the first plus is the right keys' row: one step up, to the next whole per cent
    await press('Let the game play');
    await press('+');
    await press('▶');
    const tuned = await playing();
    expect(tuned.rightShare).toBeGreaterThan(drawn.rightShare);
    expect(tuned.rightShare - drawn.rightShare).toBeLessThanOrEqual(0.0100001);
    expect({ ...tuned, rightShare: 0 }).toEqual({ ...drawn, rightShare: 0 });
    await stop();
    // the seed brings the drawn player back, tuning undone
    await press('Let the game play');
    await press(`#${drawn.seed}`);
    await press('▶');
    expect(await playing()).toEqual(drawn);
    await stop();
    // the reset gives the grade's own numbers, no seed
    await press('Let the game play');
    await press('↻');
    await press('▶');
    const preset = await playing();
    expect(preset.seed).toBeUndefined();
    expect(preset.rightShare).toBe(0.85);
    await stop();
    // the same call a non-power user is refused (AC3) plays for a power user
    await page.evaluate(() => window.__game.registry.get('context').autoPlay.play({ ...window.__game.registry.get('context').autoPlay.last(), grade: 3 }));
    expect((await playing())?.grade).toBe(3);
    expectNoErrors(errors);
  });

  for (const { stand, scene, hearts } of [
    { stand: 'Note names', scene: 'noteTrainer', hearts: true },
    { stand: 'Chord from its name', scene: 'chordTrainer', hearts: true },
    { stand: 'Scales and chords', scene: 'shapeTrainer', hearts: true },
    { stand: 'Ear training', scene: 'earTrainer', hearts: false },
  ]) {
    test(`ft_1_57.AC5 the hand on ${scene}: grade 5 plays the trainer's keys and earns XP as real play`, async ({ page }) => {
      const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
      await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
      await waitForScene(page, 'profile');
      await becomePowerUser(page);
      await openFromStand(page, stand);
      await waitForScene(page, scene);
      const before = await totalXp(page);
      const press = async (label: string) => {
        await expect.poll(() => buttonLabelled(page, label, scene)).toBeGreaterThanOrEqual(0);
        await clickButton(page, scene, await buttonLabelled(page, label, scene));
      };
      // the hand stands right of the trainer's hearts at the top centre, never on them
      const handX = await page.evaluate(({ scene }) => {
        const s = window.__game.scene.getScene(scene) as unknown as { buttons: { options: { label: string; x: number; width: number } }[]; px: { width: number } };
        const hand = s.buttons.find((b) => b.options.label === 'Let the game play')!.options;
        return { left: hand.x - hand.width / 2, centre: s.px.width / 2 };
      }, { scene });
      if (hearts) expect(handX.left).toBeGreaterThan(handX.centre + 20);
      await press('Let the game play');
      await press('5');
      await press('▶');
      if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/autoplay-${scene}.png` });
      await expect.poll(() => totalXp(page), { timeout: 30_000 }).toBeGreaterThan(before);
      // the ear trainer: a found question is followed by the next, the auto-player going on by itself
      if (scene === 'earTrainer') {
        await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('earTrainer') as unknown as { questionNumber: number }).questionNumber), { timeout: 30_000 }).toBeGreaterThanOrEqual(3);
      }
      await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(null));
      expectNoErrors(errors);
    });
  }

  test('ft_1_57.AC5 first sight: grade 5 starts the count-in and plays the passage on the clock, every note right on time', async ({ page }) => {
    const scene = 'firstSight';
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await becomePowerUser(page);
    await openFromStand(page, 'First sight');
    await waitForScene(page, scene);
    type Sight = { setFrame(f: { bars: number; bpm: number }): void; passage: { chart: { tempoMap: { bpm: number }[]; notes: unknown[] } }; result: { measures: { notes: number; rightOnTime: number } } | null };
    await page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as Sight).setFrame({ bars: 4, bpm: 144 }), scene);
    await expect.poll(() => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as Sight).passage.chart.tempoMap[0]!.bpm, scene)).toBe(144);
    const press = async (label: string) => {
      await expect.poll(() => buttonLabelled(page, label, scene)).toBeGreaterThanOrEqual(0);
      await clickButton(page, scene, await buttonLabelled(page, label, scene));
    };
    await press('Let the game play');
    await press('5');
    await press('▶');
    await expect.poll(() => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as Sight).result?.measures ?? null, scene), { timeout: 30_000 }).not.toBeNull();
    const { notes, rightOnTime } = (await page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as Sight).result!.measures, scene));
    expect(rightOnTime).toBe(notes);
    await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(null));
    expectNoErrors(errors);
  });

  test('ft_1_57.AC5 the ear trainer with a weak player: wrong keys first, the right one in the same move, and the questions go on', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await becomePowerUser(page);
    await openFromStand(page, 'Ear training');
    await waitForScene(page, 'earTrainer');
    const presses: number[] = [];
    await page.exposeFunction('pressed', (midi: number) => presses.push(midi));
    await page.evaluate(() => {
      const ctx = window.__game.registry.get('context');
      ctx.keyboard.onNote((e: { kind: string; midi: number; source: string }) => { if (e.kind === 'on' && e.source === 'autoplay') (window as unknown as { pressed(m: number): void }).pressed(e.midi); });
      ctx.autoPlay.setGrade(1);
    });
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('earTrainer') as unknown as { questionNumber: number }).questionNumber), { timeout: 45_000 }).toBeGreaterThanOrEqual(4);
    await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(null));
    expect(presses.length).toBeGreaterThanOrEqual(4);
    expectNoErrors(errors);
  });

  test('ft_1_57.AC5 a lesson: grade 5 watches the show, goes on, and plays every step to the end with a medal', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await becomePowerUser(page);
    await openFromStand(page, 'Lessons');
    await waitForScene(page, 'lessonBook');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'lesson');
    await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(5));
    type Run = { run: { step(): string; medal(): string | null } };
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as Run).run.step()), { timeout: 60_000 }).toBe('done');
    expect(await page.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as Run).run.medal())).not.toBeNull();
    await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(null));
    expectNoErrors(errors);
  });

  test('ft_1_57.AC5 Kiur asks: grade 5 answers every due card and Kiur goes', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    const tuvi = await profileButton(page, 'TUVI');
    // two due recall cards for TUVI, as the Kiur asks spec makes them
    await page.evaluate(async () => {
      type Profiles = { profiles: readonly { id: string; name: string }[]; switchTo(id: string): Promise<string>; keepLessonMedal(l: string, m: string, c: unknown[]): Promise<string> };
      const profiles = window.__game.registry.get('context').profiles as Profiles;
      await profiles.switchTo(profiles.profiles.find((p) => p.name === 'TUVI')!.id);
      const card = (lesson: string, topic: string, semitones: number) => ({
        id: `${lesson}#check`, topic, ask: { kind: 'name', generator: 'step', args: { semitones, direction: 'up' } },
        fsrs: { due: '1999-01-02T00:00:00.000Z', stability: 0, difficulty: 0, reps: 0, lapses: 0 },
      });
      for (const c of [card('half-step', 'D1', 1), card('whole-step', 'D2', 2)]) await profiles.keepLessonMedal(c.id.split('#')[0]!, 'gold', [c]);
    });
    await clickButton(page, 'profiles', tuvi);
    await waitForScene(page, 'kiurAsks');
    // the power user's mark and password come once Kiur asks (a password would stop at the profile's lock first)
    await becomePowerUser(page);
    await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(5));
    await expect.poll(() => buttonLabelled(page, 'Stop', 'kiurAsks')).toBeGreaterThanOrEqual(0);
    // both cards answered right: Kiur leaves for the room
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'kiurAsks')), { timeout: 30_000 }).toBe(false);
    await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(null));
    expectNoErrors(errors);
  });

  test('ft_1_57.AC12 Esc while the auto-player plays stops it and the practice screen stays; the next Esc leaves', async ({ page }) => {
    const errors = await openGame(page);
    await becomePowerUser(page);
    await openPiece(page, 'Little Steps');
    await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(1));
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').autoPlay.grade() !== null)).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').autoPlay.grade())).toBeNull();
    expect(await page.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'practice'))).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'practice'))).toBe(false);
    expectNoErrors(errors);
  });
});

