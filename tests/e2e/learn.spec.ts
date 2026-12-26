// Covers ft_1_32.AC4, ft_1_32.AC5, ft_1_32.AC6, ft_1_32.AC11, ft_1_32.AC12, ft_1_32.AC13, ft_1_32.AC14, ft_1_32.AC16, ft_1_32.AC17, ft_1_32.AC18, ft_1_32.AC22, ft_1_32.AC23, ft_1_32.AC28, ft_1_32.AC30, ft_1_32.AC32, ft_1_32.AC33.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, answerInRoom, clickButton, clickToolbar, expectNoErrors, isPieceLabel, letGameRun, menuButton, menuLabels, openGame, openPiece, pieceXp, playWithKeys, playWithVirtualPiano, sceneButton, sceneTexts, showMenuPageWith, trainerState, waitForScene, wonPrize } from './helpers';

/** The bars the practice screen shows now (0-based, of the whole piece), and the notes to play in them in order. */
async function shown(page: Page): Promise<{ bars: number; first: number; midis: number[] }> {
  return page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as {
      chart: { bars: unknown[]; notes: { tick: number; midi: number; track: string }[]; tracks: { id: string; role: string }[] };
      learn: { run: { firstBar: number } } | null;
    };
    const play = new Set(scene.chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
    const midis = scene.chart.notes.filter((n) => play.has(n.track)).sort((a, b) => a.tick - b.tick).map((n) => n.midi);
    return { bars: scene.chart.bars.length, first: scene.learn?.run.firstBar ?? -1, midis };
  });
}

/** Why the run on the staff is asked again, as its sign shows it (ft_1_32 rule 22). */
const againOf = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playSession: { staffView: { againShown: string | null } | null } }).playSession.staffView?.againShown ?? null);
const progress = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.learnProgressOf('little-steps') as { step: number; misses: number; unsteady?: number; wholeStreak: number });
/** The next learning run has started (the scene restarted after a run that ended), with nothing said between them. */
const nextRunStarted = (page: Page) => page.evaluate(() => {
  const scene = window.__game.scene.getScene('practice') as unknown as { afterLearnRun: boolean; leaving: boolean };
  return scene.afterLearnRun && !scene.leaving;
});
/** The run on the staff: a step or a lap of a missed note's loop, its clean laps so far and its mark over the staff. */
const loopOf = (page: Page) => page.evaluate(() => {
  const scene = window.__game.scene.getScene('practice') as unknown as { learn: { run: { kind: string; loop?: { clean: number } } }; playSession: { staffView: { sectionMarksShown: string[] } | null } };
  const run = scene.learn.run;
  return { kind: run.kind, clean: run.loop?.clean ?? null, marks: scene.playSession.staffView?.sectionMarksShown ?? [] };
});
/** A folder for pictures of the loop, to look at (never compared). */
const LOOP_SHOTS = process.env.LOOP_SHOTS;
const kiurSays = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startMessage: string }).startMessage);

/** From the piece book to the room: Kiur on the bed pressed, and his question open. */
async function askKiur(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.__game.scene.stop('menu');
    window.__game.scene.start('profile');
  });
  await waitForScene(page, 'profile');
  await expect.poll(() => sceneButton(page, 'profile', 'Kiur')).toBeGreaterThanOrEqual(0);
  // he may fly to another perch, or begin to speak, between the look and the press: then he is pressed again, as a student would
  await expect(async () => {
    if ((await sceneButton(page, 'profile', 'Learn')) < 0) await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Kiur'));
    await expect.poll(() => sceneButton(page, 'profile', 'Learn'), { timeout: 2_000 }).toBeGreaterThanOrEqual(0);
  }).toPass({ timeout: 20_000 });
}

/** A piece opened to be learned bar by bar: Kiur pressed in the room, Learn, and the piece picked in the book (ft_1_32 rule 14). */
async function learnPiece(page: Page, title: string): Promise<void> {
  await askKiur(page);
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Learn'));
  await waitForScene(page, 'menu');
  await openPiece(page, title);
}

/** A half-learned piece opened through Kiur's Learn: the practice screen pauses under the go-on-or-start-over question (ft_1_32.AC16). */
async function learnPieceAsked(page: Page, title: string): Promise<void> {
  await askKiur(page);
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Learn'));
  await waitForScene(page, 'menu');
  await clickButton(page, 'menu', await showMenuPageWith(page, title));
  await waitForScene(page, 'learnResume');
}

test('ft_1_32.AC13 the piano is a sandbox: a piece picked there plays in full with no learning', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await openPiece(page, 'Little Steps');
  const whole = await page.evaluate(() => (window.__game.registry.get('context').pieces.find('little-steps').chart.bars as unknown[]).length);
  expect(await shown(page)).toMatchObject({ bars: whole, first: -1 });
  expectNoErrors(errors);
});

test('the piece book opened by Kiur\'s Learn or Take turns says over it which one it is for, and the piano\'s book does not', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  expect(await sceneTexts(page, 'menu')).not.toEqual(expect.arrayContaining([expect.stringMatching(/Kiur/)]));
  await askKiur(page);
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Learn'));
  await waitForScene(page, 'menu');
  expect(await sceneTexts(page, 'menu')).toContain('Learn with Kiur');
  await askKiur(page);
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Take turns'));
  await waitForScene(page, 'menu');
  expect(await sceneTexts(page, 'menu')).toContain('Take turns with Kiur');
  expectNoErrors(errors);
});

test('ft_1_32.AC14 ft_1_21.AC14 Kiur\'s Take turns lists only the learned pieces, and he asks about the one picked, two answers winning', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  const askBook = async () => {
    await askKiur(page);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Take turns'));
    await waitForScene(page, 'menu');
    return (await menuLabels(page)).filter(isPieceLabel);
  };
  // nothing learned yet: the book lists no piece, and Kiur's Learn picture opens his Learn book from there
  expect(await askBook()).toEqual([]);
  await clickButton(page, 'menu', await sceneButton(page, 'menu', 'Learn'));
  await expect.poll(async () => (await menuLabels(page)).filter(isPieceLabel)).toContain('Little Steps');
  expect(await page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { forKiur: string | null }).forKiur)).toBe('learn');
  // Little Steps learned to its last step
  await page.evaluate(() => window.__game.registry.get('context').profiles.saveLearnProgress('little-steps', {
    step: 999, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-21', stepBars: 1, handsApart: true,
  }));
  expect(await askBook()).toEqual(['Little Steps']);
  await clickButton(page, 'menu', await showMenuPageWith(page, 'Little Steps'));
  await waitForScene(page, 'profile');
  for (let asked = 0; asked < 2; asked++) await answerInRoom(page, asked);
  await expect.poll(async () => (await trainerState(page))?.done).toBe('won');
  await letGameRun(page, 3, 50);
  await page.screenshot({ path: 'test-results/kiur-turns-won.png' });
  await expect.poll(async () => { await page.keyboard.press('Space'); return trainerState(page); }, { intervals: [1000] }).toBeNull();
  // a game about one piece is practice: its bars are kept as played, and nothing is won
  const kept = () => page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context');
    const world = (await profiles.worldOf(profiles.profile.id)) as { items: string[] };
    return { exchanges: (profiles.profile.exchanges ?? []) as unknown[], items: world.items, played: (profiles.profile.practice.bars as { pieceId: string }[]).some((b) => b.pieceId === 'little-steps') };
  });
  await expect.poll(kept).toEqual({ exchanges: [], items: [], played: true });
  // the teacher asks once (ft_1_31): lost to her, it ends by itself with no press, so the intro goes on
  await page.evaluate(() => {
    const scene = window.__game.scene.getScene('profile') as unknown as { openTrainer(ask: object, over: () => void): boolean };
    scene.openTrainer({ who: 'teacher', chart: window.__game.registry.get('context').pieces.find('little-steps').chart, head: { x: 100, y: 40 } }, () => undefined);
  });
  for (let asked = 0; asked < 2; asked++) await answerInRoom(page, asked, 2);
  await expect.poll(() => trainerState(page), { timeout: 15_000 }).toBeNull();
  expectNoErrors(errors);
});

test('ft_1_32.AC23 ft_1_32.AC28 a new piece is learned bar by bar with nothing said: one bar shown, a wrong key repeats it, a note missed twice is looped, a perfect run adds the next bar', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await learnPiece(page, 'Little Steps');
  const first = await shown(page);
  expect(first).toMatchObject({ bars: 1, first: 0 });
  expect(await kiurSays(page)).toBe(''); // Kiur says nothing while learning: the staff shows the bar

  // a wrong key ends the run at once: it stays on the staff, the same bar starts again, and progress keeps its miss
  const wrong = first.midis[0]! + 1;
  await playWithKeys(page, [wrong]);
  expect(await shown(page)).toMatchObject({ bars: 1, first: 0 });
  await expect.poll(() => nextRunStarted(page), { timeout: 10_000 }).toBe(true);
  expect(await progress(page)).toMatchObject({ step: 0, misses: 1 });
  expect(await kiurSays(page)).toBe(''); // the wrong key on the staff says what went wrong
  // the wrong key stays on the staff of the run started again, until its first key (ft_1_32.AC6)
  const playedShown = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playSession: { staffView: { played: unknown } } }).playSession.staffView.played !== null);
  expect(await playedShown()).toBe(true);

  // the same mistake again: the note it was for gets a mistake marker (ft_1_32.AC5, at the 2nd miss by default)
  await playWithKeys(page, [wrong]);
  await expect.poll(() => progress(page), { timeout: 10_000 }).toMatchObject({ misses: 2 });
  const rings = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playSession: { staffView: { markersShown: number } } }).playSession.staffView.markersShown);
  await expect.poll(rings, { timeout: 10_000 }).toBeGreaterThanOrEqual(1);

  // missed twice in a row, the note is looped with the one it lands on, framed with the clean laps to make (ft_1_32.AC28)
  await expect.poll(() => loopOf(page), { timeout: 10_000 }).toEqual({ kind: 'loop', clean: 0, marks: ['↻ _ _'] });
  const lap = (await shown(page)).midis;
  expect(lap).toEqual(first.midis.slice(0, lap.length));
  expect(lap.length).toBeLessThan(first.midis.length);
  if (LOOP_SHOTS) await page.screenshot({ path: `${LOOP_SHOTS}/1-loop.png` });
  await playWithKeys(page, [wrong]);
  await expect.poll(() => nextRunStarted(page), { timeout: 10_000 }).toBe(true);
  expect(await playedShown()).toBe(true); // a wrong key in a lap stays too, and the lap starts again
  await playWithKeys(page, lap.slice(0, 1));
  expect(await playedShown()).toBe(false); // the first right key takes the wrong one away
  await expect.poll(rings).toBe(0); // and the ring of the note just played right (ft_1_32 rule 6)
  await playWithKeys(page, lap.slice(1));
  await expect.poll(() => loopOf(page), { timeout: 10_000 }).toEqual({ kind: 'loop', clean: 1, marks: ['↻ ✓ _'] });
  await expect.poll(() => nextRunStarted(page), { timeout: 10_000 }).toBe(true);
  if (LOOP_SHOTS) await page.screenshot({ path: `${LOOP_SHOTS}/2-one-clean.png` });
  await playWithKeys(page, lap);
  await expect.poll(() => loopOf(page), { timeout: 10_000 }).toEqual({ kind: 'step', clean: null, marks: [] });
  await expect.poll(() => nextRunStarted(page), { timeout: 10_000 }).toBe(true);
  expect(await progress(page)).toMatchObject({ step: 0, misses: 2 }); // the loop moved nothing and cost nothing

  // every note right: the next step shows bars 1 and 2, and the first bar's note is earned
  await playWithKeys(page, first.midis);
  await expect.poll(async () => (await shown(page)).bars, { timeout: 10_000 }).toBe(2);
  expect(await progress(page)).toMatchObject({ step: 1, misses: 0 });
  expect(await kiurSays(page)).toBe(''); // the new prize note says it, with no words
  const rewards = await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { rewardsData: { chunks: { quarters: string[] }[] } }).rewardsData);
  expect(rewards.chunks[0]!.quarters).toEqual(['silver']); // two runs that did not count
  await letGameRun(page, 5);
  expectNoErrors(errors);
});

test('ft_1_32.AC23 a player who never saw the first-run hint gets no words as the first learning run starts', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await askKiur(page);
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Learn'));
  await waitForScene(page, 'menu');
  // the tests switch the first-run words off; from here on they are on, as for a new player who has not seen the hint
  await page.evaluate(() => { (window.__game.registry.get('context') as { flags: { intro: string } }).flags.intro = 'auto'; });
  await openPiece(page, 'Little Steps');
  await letGameRun(page, 5);
  expect(await sceneTexts(page, 'practice')).not.toContain('More tools: right-click the music, or press More');
  expect(await kiurSays(page)).toBe('');
  expectNoErrors(errors);
});

test('the learning is kept: the piece opens again on the step the player reached', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await learnPiece(page, 'Little Steps');
  await playWithKeys(page, (await shown(page)).midis);
  await expect.poll(async () => (await shown(page)).bars, { timeout: 10_000 }).toBe(2);
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key)), { timeout: 10_000 }).toContain('menu');
  await learnPieceAsked(page, 'Little Steps');
  await page.keyboard.press('Escape'); // go on
  await waitForScene(page, 'practice');
  expect(await shown(page)).toMatchObject({ bars: 2, first: 0 });
  expectNoErrors(errors);
});

test('a piece left in Kiur\'s Learn goes back to Kiur\'s book, and another piece picked there is learned too', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await learnPiece(page, 'Little Steps');
  await page.keyboard.press('Escape');
  await waitForScene(page, 'menu');
  expect(await page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { forKiur: string | null }).forKiur)).toBe('learn');
  await openPiece(page, 'Both Hands');
  expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: { learn?: boolean } }).startData.learn)).toBe(true);
  expect((await shown(page)).first).toBe(0);
  expectNoErrors(errors);
});

test('ft_1_32.AC13 a character\'s piece picked at the piano goes back to the piano\'s book, not Kiur\'s, so the next piece plays in full', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await openPiece(page, 'Both Hands');
  await expect.poll(async () => (await shown(page)).first).toBe(0);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'menu');
  expect(await page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { forKiur: string | null }).forKiur)).toBeNull();
  expectNoErrors(errors);
});

test('ft_1_32.AC11 ft_1_32.AC32 a run that speeds up beyond the baseline tempo is stopped and asked again with its sign, gone at the next right key', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  // a piece begun earlier, whose confirmation play measured a slow 40 BPM
  await page.evaluate(() => window.__game.registry.get('context').profiles.saveLearnProgress('little-steps', {
    step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-21', bpm: [40], stepBars: 1,
  }));
  await learnPiece(page, 'Little Steps');
  // the keys pressed one right after the other: far faster than 40 BPM
  await playWithKeys(page, (await shown(page)).midis);
  await expect.poll(() => nextRunStarted(page), { timeout: 10_000 }).toBe(true);
  expect(await kiurSays(page)).toBe('');
  expect(await shown(page)).toMatchObject({ bars: 1, first: 0 });
  expect(await progress(page)).toMatchObject({ step: 0, misses: 0, unsteady: 1 }); // nothing lost, asked again
  await expect.poll(() => againOf(page)).toBe('rushed');
  await playWithKeys(page, (await shown(page)).midis.slice(0, 1));
  await expect.poll(() => againOf(page)).toBeNull();
  expectNoErrors(errors);
});

const playStaves = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { chart: { tracks: { role: string; hand: string | null }[] } })
  .chart.tracks.filter((t) => t.role === 'play').map((t) => t.hand));

test('ft_1_32.AC12 a two-hand piece is learned with both hands together by default', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await learnPiece(page, 'Both Hands');
  expect(await kiurSays(page)).toBe(''); // Kiur says nothing while learning: the staff shows the bar
  expect((await playStaves(page)).sort()).toEqual(['LH', 'RH']);
  expectNoErrors(errors);
});

test('ft_1_32.AC12 ft_1_32.AC18 with hands apart chosen, the right hand is learned first, the left hand\'s staff shown grey and not awaited', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await page.evaluate(() => window.__game.registry.get('context').profiles.updateLearnSettings({ handsApart: true }));
  await learnPiece(page, 'Both Hands');
  expect(await kiurSays(page)).toBe('');
  expect(await playStaves(page)).toEqual(['RH']);
  // both staves are drawn, the resting left hand's marked so the view greys it
  const staves = await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playSession: { layout: { systems: { staves: { clef: string; resting?: boolean }[] }[] } } })
    .playSession.layout.systems[0]!.staves.map((st) => [st.clef, st.resting === true]));
  expect(staves).toEqual([['treble', false], ['bass', true]]);
  await playWithKeys(page, (await shown(page)).midis);
  await expect.poll(() => playStaves(page), { timeout: 10_000 }).toEqual(['LH']);
  expect(await kiurSays(page)).toBe('');
  expectNoErrors(errors);
});

test('ft_1_32.AC26 hands apart by the line: the right hand grows its chunk alone, a bar more after each run', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await page.evaluate(() => window.__game.registry.get('context').profiles.updateLearnSettings({ hands: 'line' }));
  await learnPiece(page, 'Both Hands');
  expect(await playStaves(page)).toEqual(['RH']);
  await playWithKeys(page, (await shown(page)).midis);
  // still the right hand, now two bars: the left hand comes in after the chunk
  await expect.poll(async () => (await shown(page)).bars, { timeout: 10_000 }).toBe(2);
  expect(await playStaves(page)).toEqual(['RH']);
  expectNoErrors(errors);
});

test('ft_1_32.AC26 one hand only: the left hand learns the piece alone, the right hand grey all the way', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await page.evaluate(() => window.__game.registry.get('context').profiles.updateLearnSettings({ hands: 'LH' }));
  await learnPiece(page, 'Both Hands');
  expect(await playStaves(page)).toEqual(['LH']);
  await playWithVirtualPiano(page, (await shown(page)).midis);
  await expect.poll(async () => (await shown(page)).bars, { timeout: 10_000 }).toBe(2);
  expect(await playStaves(page)).toEqual(['LH']);
  expectNoErrors(errors);
});

test('ft_1_32.AC16 a half-learned piece opened again asks to go on or start over, with two pictures', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  const halfway = () => page.evaluate(() => window.__game.registry.get('context').profiles.saveLearnProgress('little-steps', {
    step: 3, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: ['gold', 'gold', 'gold'], lastDay: '2999-01-01', stepBars: 1, handsApart: false,
  }));
  await halfway();
  await learnPieceAsked(page, 'Little Steps');
  // go on: Esc, the learning where it stopped (the staff stands under the question already, so the question's end is waited for)
  await page.keyboard.press('Escape');
  await expect.poll(() => activeScenes(page)).not.toContain('learnResume');
  await expect.poll(async () => (await shown(page)).first).toBeGreaterThanOrEqual(0);
  expect(await progress(page)).toMatchObject({ step: 3 });
  // opened again: start over, from bar 1 with nothing learned
  await clickToolbar(page, 'back');
  await learnPieceAsked(page, 'Little Steps');
  await clickButton(page, 'learnResume', await sceneButton(page, 'learnResume', 'Start over from bar 1'));
  await expect.poll(async () => (await progress(page)).step).toBe(0);
  // the screen starts again on the first step: one bar from bar 1
  await expect.poll(async () => { const now = await shown(page); return [now.first, now.bars]; }, { timeout: 10_000 }).toEqual([0, 1]);
  expectNoErrors(errors);
});

test('ft_1_32.AC17 the live tempo is off by default; turned on in the settings, the strip at the foot shows the run measured while it is played', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  // the pace after ♩, the spread and the wobble each after its icon, their words in the icon's tooltip (d312)
  const live = () => page.evaluate(() => ((window.__game.scene.getScene('practice') as unknown as { liveLabels: { text: string; visible: boolean }[] | null }).liveLabels ?? []).filter((l) => l.visible).map((l) => l.text));
  await learnPiece(page, 'Little Steps');
  expect(await live()).toEqual([]); // off unless turned on: nothing over the student's staff
  // turned on (the Learning page of the settings saves the same): the screen draws it from then on
  await page.evaluate(async () => {
    await window.__game.registry.get('context').profiles.updateLearnSettings({ liveTempo: true });
    (window.__game.scene.getScene('practice') as unknown as { redraw: () => void }).redraw();
  });
  await expect.poll(live).toEqual(['♩-', '-', '-']);
  // in the slim strip at the foot, never in the top bar: all in the screen's lowest tenth, at its right side
  const where = await page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as { liveLabels: { getBounds: () => { x: number; y: number; height: number } }[]; scale: { width: number; height: number } };
    return { boxes: scene.liveLabels.map((l) => { const b = l.getBounds(); return { x: b.x, y: b.y, bottom: b.y + b.height }; }), width: scene.scale.width, height: scene.scale.height };
  });
  expect(where.boxes).toHaveLength(3);
  for (const box of where.boxes) {
    expect(box.y).toBeGreaterThan(where.height * 0.9);
    expect(box.bottom).toBeLessThanOrEqual(where.height);
    expect(box.x).toBeGreaterThan(where.width / 2);
  }
  const { midis } = await shown(page);
  expect(midis.length).toBeGreaterThan(3);
  await playWithKeys(page, midis.slice(0, 3));
  await expect.poll(async () => (await live())[0]).toMatch(/^♩\d+$/);
  expect((await live()).slice(1)).toEqual([expect.stringMatching(/^\d+%$/), expect.stringMatching(/^\d+%$/)]);
  // the stats pane no longer holds it
  await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { toggleStatsPane: () => void }).toggleStatsPane());
  await expect.poll(async () => (await live()).length).toBe(3);
  expectNoErrors(errors);
});

test('ft_1_32.AC15 ft_1_32.AC22 a piece learned keeps its reward until a key, its clef grown in the middle of the sheet with the sign that a key goes on, then the book opens and the clef drops onto the card of the piece', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await learnPiece(page, 'Little Steps');
  const [steps, runs] = await page.evaluate(() => {
    const { plan } = (window.__game.scene.getScene('practice') as unknown as { learn: { plan: { runs: number }[] } }).learn;
    return [plan.length, plan[plan.length - 1]!.runs];
  });
  await page.keyboard.press('Escape');
  await waitForScene(page, 'menu');
  // the piece one run from learned: the last step's last run is all that is left
  await page.evaluate(({ step, streak }) => {
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return window.__game.registry.get('context').profiles.saveLearnProgress('little-steps', {
      step, wholeStreak: streak, recall: false, confirm: false, misses: 0, medals: [], lastDay: today, bpm: [100], stepBars: 1,
    });
  }, { step: steps - 1, streak: runs - 1 });
  await learnPieceAsked(page, 'Little Steps');
  await page.keyboard.press('Escape'); // go on
  await waitForScene(page, 'practice');
  // every note at its own time, at an even 100 BPM
  const notes = await page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as { chart: { notes: { tick: number; midi: number; track: string }[]; tracks: { id: string; role: string }[] } };
    const play = new Set(scene.chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
    return scene.chart.notes.filter((n) => play.has(n.track)).sort((a, b) => a.tick - b.tick).map((n) => ({ tick: n.tick, midi: n.midi }));
  });
  let at = notes[0]!.tick;
  for (const n of notes) {
    if (n.tick > at) await page.waitForTimeout(((n.tick - at) / 480) * 600);
    at = n.tick;
    await page.evaluate((m) => { window.__virtualDevice!.press(m, 80); window.__virtualDevice!.release(m); }, n.midi);
  }
  await expect.poll(() => progress(page), { timeout: 10_000 }).toMatchObject({ step: steps });
  // the learned moment stays: still the practice screen, well after the next run would have started
  await page.waitForTimeout(3000);
  expect(await activeScenes(page)).toContain('practice');
  expect(await kiurSays(page)).toBe(''); // the grown clef is the message
  // the clef has lifted off the prize column and grown in the middle of the sheet, clear of the bar above, and a sign says a key goes on
  expect(await wonPrize(page)).toMatchObject({ still: true, onSheet: true, goOn: true });
  const before = (await wonPrize(page))!.at;
  expect(before.scale).toBeGreaterThan(2);
  // the screen drawn again: the prize stands where it stood at once, it does not start over from the column
  expect(await page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as { redraw: () => void; playSession: { clef: { x: number; scale: number } } };
    scene.redraw();
    const { x, scale } = scene.playSession.clef;
    return { x: Math.round(x), scale: Math.round(scale * 100) / 100 };
  })).toEqual({ x: before.x, scale: before.scale });
  // in a window of another size it moves with the sheet, and back
  const clefAt = async () => (await wonPrize(page))!.at;
  const view = page.viewportSize()!;
  await page.setViewportSize({ width: Math.round(view.width * 0.75), height: Math.round(view.height * 0.75) });
  await expect.poll(async () => (await clefAt()).x).toBeLessThan(before.x);
  await page.setViewportSize(view);
  await expect.poll(clefAt).toEqual(before);
  // a key goes on: the book opens at the piece, and the clef drops from where it was onto the piece's card
  await page.evaluate(() => { window.__virtualDevice!.press(60, 80); window.__virtualDevice!.release(60); });
  await waitForScene(page, 'menu');
  const clefs = () => page.evaluate(() => {
    const scene = window.__game.scene.getScene('menu') as unknown as { children: { list: { name: string; list?: { name: string }[] }[] } };
    return scene.children.list.flatMap((o) => [o, ...(o.list ?? [])]).map((o) => o.name).filter((n) => n.startsWith('clef'));
  });
  await expect.poll(clefs).toContain('clefFlight');
  await expect.poll(clefs, { timeout: 5_000 }).not.toContain('clefFlight');
  expect((await clefs()).filter((n) => /^clefPrize:(gold|silver|bronze)$/.test(n))).toHaveLength(1);
  // a piece Kiur was asked to teach then goes back to the room, where Kiur waits
  await waitForScene(page, 'profile');
  expectNoErrors(errors);
});

test('the tip of a corner picture stands over the prize column under it', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await learnPiece(page, 'Little Steps');
  const depths = () => page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as { reportButton: { tooltipShown: string | null; tip: { parentContainer: { depth: number } }[] }; playSession: { prizes: { depth: number } } };
    return { shown: scene.reportButton.tooltipShown !== null, over: (scene.reportButton.tip[0]?.parentContainer.depth ?? 0) > scene.playSession.prizes.depth };
  });
  const beetle = await page.evaluate(() => {
    const scene = window.__game.scene.getScene('practice') as unknown as { root: { x: number; y: number; scaleX: number }; reportButton: { box: { x: number; y: number; width: number; height: number } }; scale: { width: number } };
    const { x, y, width, height } = scene.reportButton.box, k = scene.root.scaleX, zoom = window.innerWidth / scene.scale.width;
    return { x: (scene.root.x + (x + width / 2) * k) * zoom, y: (scene.root.y + (y + height / 2) * k) * zoom };
  });
  await page.mouse.move(beetle.x, beetle.y);
  await expect.poll(depths).toEqual({ shown: true, over: true });
  await page.mouse.move(beetle.x, beetle.y + 400);
  await expect.poll(async () => (await depths()).shown).toBe(false);
  expectNoErrors(errors);
});

test('ft_1_32.AC22 while the learned clef drops and the book waits to go on, a press on a card goes on to the room at once and opens no piece', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await page.evaluate(() => {
    const flight = { chartId: 'little-steps', before: null, after: 'gold', from: { x: 600, y: 200, w: 40, h: 80 }, then: 'profile' };
    const game = window.__game;
    for (const scene of game.scene.getScenes(true)) game.scene.stop(scene.scene.key);
    game.scene.start('menu', { clefFlight: flight });
  });
  await waitForScene(page, 'menu');
  await clickButton(page, 'menu', await menuButton(page, 'Little Steps'));
  await waitForScene(page, 'profile');
  expect(await activeScenes(page)).not.toContain('practice');
  expectNoErrors(errors);
});

test('ft_1_32.AC22 while the learned clef drops, a press on a card\'s stars goes on to the room at once and opens no details', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await page.evaluate(() => {
    const flight = { chartId: 'little-steps', before: null, after: 'gold', from: { x: 600, y: 200, w: 40, h: 80 }, then: 'profile' };
    const game = window.__game;
    for (const scene of game.scene.getScenes(true)) game.scene.stop(scene.scene.key);
    game.scene.start('menu', { clefFlight: flight });
  });
  await waitForScene(page, 'menu');
  await page.evaluate(() => {
    const menu = window.__game.scene.getScene('menu') as unknown as { starsButtons: Map<string, { press(): void }> };
    menu.starsButtons.get('little-steps')!.press();
  });
  await waitForScene(page, 'profile');
  expect(await activeScenes(page)).not.toContain('menu');
  expect(await activeScenes(page)).not.toContain('results');
  expectNoErrors(errors);
});

test('ft_1_32.AC2 the whole piece three times: the first plays count with any mistakes, the third with one slip, and with more it is asked again and stays the third', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await learnPiece(page, 'Little Steps');
  const [steps, runs] = await page.evaluate(() => {
    const { plan } = (window.__game.scene.getScene('practice') as unknown as { learn: { plan: { runs: number }[] } }).learn;
    return [plan.length, plan[plan.length - 1]!.runs];
  });
  expect(runs).toBe(3);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'menu');
  const seed = (streak: number) => page.evaluate(({ step, streak }) => {
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return window.__game.registry.get('context').profiles.saveLearnProgress('little-steps', {
      // asked again for its pace once already: quick keys are never stopped for speed here
      step, wholeStreak: streak, recall: false, confirm: false, misses: 0, unsteady: 1, medals: [], lastDay: today, bpm: [100], stepBars: 1,
    });
  }, { step: steps - 1, streak });
  const open = async () => {
    await learnPieceAsked(page, 'Little Steps');
    await page.keyboard.press('Escape'); // go on
    await waitForScene(page, 'practice');
  };
  // the first play: a wrong key in the middle, Wait mode waits for the right one, and the play counts
  await seed(0);
  await open();
  const { midis } = await shown(page);
  await playWithKeys(page, midis.slice(0, 2));
  await playWithKeys(page, [midis[2]! + 1]);
  await playWithKeys(page, midis.slice(2));
  await expect.poll(() => progress(page), { timeout: 10_000 }).toMatchObject({ step: steps - 1, wholeStreak: 1, misses: 1 });
  await page.keyboard.press('Escape');
  await waitForScene(page, 'menu');

  // the third play: two slips are one too many for its length, so it is played to its end and asked again, still the third
  await seed(2);
  await open();
  await playWithKeys(page, [midis[0]! + 1, midis[0]!, midis[1]! + 1, ...midis.slice(1)]);
  await expect.poll(() => nextRunStarted(page), { timeout: 10_000 }).toBe(true);
  expect(await progress(page)).toMatchObject({ step: steps - 1, wholeStreak: 2, misses: 1 });
  expect(await shown(page)).toMatchObject({ first: 0 });
  expect(await kiurSays(page)).toBe('');
  // the slips over the one allowed stand by its start (rule 22)
  expect(await againOf(page)).toBe('slips');
  // with one slip it counts, and the piece is learned; the medal pays for the two runs with slips and the uneven one before
  await playWithKeys(page, [midis[0]! + 1, ...midis]);
  await expect.poll(() => progress(page), { timeout: 10_000 }).toMatchObject({ step: steps, medals: ['bronze'] });
  expectNoErrors(errors);
});

test('a play of the whole piece in learning is saved as a pass of the piece itself, with its XP', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await learnPiece(page, 'Little Steps');
  const steps = await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { learn: { plan: unknown[] } }).learn.plan.length);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'menu');
  // the first of the whole piece's three plays is next; asked again for its pace once already, so any pace counts
  await page.evaluate((step) => {
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return window.__game.registry.get('context').profiles.saveLearnProgress('little-steps', {
      step, wholeStreak: 0, recall: false, confirm: false, misses: 0, unsteady: 1, medals: [], lastDay: today, bpm: [100], stepBars: 1,
    });
  }, steps - 1);
  await learnPieceAsked(page, 'Little Steps');
  await page.keyboard.press('Escape'); // go on
  await waitForScene(page, 'practice');
  await playWithKeys(page, (await shown(page)).midis);
  await expect.poll(() => progress(page), { timeout: 10_000 }).toMatchObject({ wholeStreak: 1 });
  const record = (id: string) => page.evaluate((i) => window.__game.registry.get('context').profiles.recordFor(i)?.completions ?? 0, id);
  await expect.poll(() => record('little-steps'), { timeout: 10_000 }).toBe(1);
  expect(await pieceXp(page, 'little-steps')).toBeGreaterThan(0);
  expect(await record('little-steps#bars-1-4')).toBe(0);
  expectNoErrors(errors);
});

test('ft_1_32.AC22 Esc at the learned moment goes on as a key does: the book opens and the clef drops onto the piece', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  await learnPiece(page, 'Little Steps');
  const [steps, runs] = await page.evaluate(() => {
    const { plan } = (window.__game.scene.getScene('practice') as unknown as { learn: { plan: { runs: number }[] } }).learn;
    return [plan.length, plan[plan.length - 1]!.runs];
  });
  await page.keyboard.press('Escape');
  await waitForScene(page, 'menu');
  // the piece one run from learned; asked again for its pace once already, so any pace counts
  await page.evaluate(({ step, streak }) => {
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return window.__game.registry.get('context').profiles.saveLearnProgress('little-steps', {
      step, wholeStreak: streak, recall: false, confirm: false, misses: 0, unsteady: 1, medals: [], lastDay: today, bpm: [100], stepBars: 1,
    });
  }, { step: steps - 1, streak: runs - 1 });
  await learnPieceAsked(page, 'Little Steps');
  await page.keyboard.press('Escape'); // go on
  await waitForScene(page, 'practice');
  await playWithKeys(page, (await shown(page)).midis);
  await expect.poll(() => progress(page), { timeout: 10_000 }).toMatchObject({ step: steps });
  // the learned moment: the clef grown, waiting
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { learnedGoOn: unknown }).learnedGoOn !== null), { timeout: 10_000 }).toBe(true);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'menu');
  expectNoErrors(errors);
});

test('ft_1_32.AC28 the loop of a note over a bar line stands framed in a piece half learned, the rest faint', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  // on bars 1 to 3, the last note of bar 2 missed twice in a row
  const loop = await page.evaluate(() => {
    const { profiles, pieces } = window.__game.registry.get('context');
    const chart = pieces.find('little-steps').chart as { bars: { endTick: number }[]; notes: { tick: number; midi: number }[] };
    const ticks = [...new Set(chart.notes.map((n) => n.tick))].sort((a, b) => a - b);
    const at = ticks.findIndex((t) => t >= chart.bars[1]!.endTick) - 1;
    const now = { tick: ticks[at]!, from: ticks[at - 1]!, to: ticks[at + 1]!, clean: 1, laps: 1 };
    const day = new Date();
    const today = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    void profiles.saveLearnProgress('little-steps', { step: 2, wholeStreak: 0, recall: false, confirm: false, misses: 2, medals: ['gold', 'gold'], lastDay: today, stepBars: 1, loop: now });
    return chart.notes.filter((n) => n.tick >= now.from && n.tick <= now.to).sort((a, b) => a.tick - b.tick).map((n) => n.midi);
  });
  await learnPieceAsked(page, 'Little Steps');
  await clickButton(page, 'learnResume', 0);
  await waitForScene(page, 'practice');
  expect(await loopOf(page)).toEqual({ kind: 'loop', clean: 1, marks: ['↻ ✓ _'] });
  expect(await shown(page)).toEqual({ bars: 2, first: 1, midis: loop });
  if (LOOP_SHOTS) await page.screenshot({ path: `${LOOP_SHOTS}/3-over-a-bar-line.png` });
  await playWithKeys(page, loop);
  await expect.poll(async () => (await loopOf(page)).kind, { timeout: 10_000 }).toBe('step');
  await expect.poll(() => shown(page), { timeout: 10_000 }).toMatchObject({ bars: 3, first: 0 });
  expectNoErrors(errors);
});

test('ft_1_32.AC33 a step that failed again and again with no note to blame brings its hardest bar alone, framed, and then the step again', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1');
  // on bars 1 to 3, four runs in a row did not count, three of them for bar 2
  const midis = await page.evaluate(() => {
    const { profiles, pieces } = window.__game.registry.get('context');
    const chart = pieces.find('little-steps').chart as { bars: { startTick: number; endTick: number }[]; notes: { tick: number; midi: number }[] };
    const day = new Date();
    const today = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    void profiles.saveLearnProgress('little-steps', { step: 2, wholeStreak: 0, recall: false, confirm: false, misses: 4, medals: ['gold', 'gold'], lastDay: today, stepBars: 1, failed: { runs: 4, bars: [{ bar: 0, runs: 1 }, { bar: 1, runs: 3 }] } });
    const of = (from: number, to: number) => chart.notes.filter((n) => n.tick >= from && n.tick < to).sort((a, b) => a.tick - b.tick).map((n) => n.midi);
    const { startTick, endTick } = chart.bars[1]!;
    return { before: of(0, startTick), bar: of(startTick, endTick), landing: of(endTick, Infinity)[0]! };
  });
  await learnPieceAsked(page, 'Little Steps');
  await clickButton(page, 'learnResume', 0);
  await waitForScene(page, 'practice');
  expect((await loopOf(page)).kind).toBe('step');
  // the fifth stops at the first note of bar 2
  await playWithKeys(page, [...midis.before, midis.bar[0]! + 1]);
  await expect.poll(() => loopOf(page), { timeout: 10_000 }).toEqual({ kind: 'loop', clean: 0, marks: ['↻ _ _'] });
  await expect.poll(() => nextRunStarted(page), { timeout: 10_000 }).toBe(true);
  const lap = [...midis.bar, midis.landing];
  expect((await shown(page)).midis).toEqual(lap);
  if (LOOP_SHOTS) await page.screenshot({ path: `${LOOP_SHOTS}/4-hardest-bar.png` });
  await playWithKeys(page, lap);
  await expect.poll(() => loopOf(page), { timeout: 10_000 }).toEqual({ kind: 'loop', clean: 1, marks: ['↻ ✓ _'] });
  await expect.poll(() => nextRunStarted(page), { timeout: 10_000 }).toBe(true);
  await playWithKeys(page, lap);
  await expect.poll(async () => (await loopOf(page)).kind, { timeout: 10_000 }).toBe('step');
  await expect.poll(() => shown(page), { timeout: 10_000 }).toMatchObject({ bars: 3, first: 0 });
  expect(await progress(page)).toMatchObject({ step: 2, misses: 5 });
  expectNoErrors(errors);
});

/** The piece played to the student before it is learned (ft_1_32 rule 25): whether it plays, the bars shown, the pieces heard, and the strip's cells. */
const hearing = (page: Page) => page.evaluate(() => {
  const scene = window.__game.scene.getScene('practice') as unknown as { hearing: boolean; listening: boolean; learn: unknown; chart: { bars: unknown[] }; stripActions(): { label: string }[] };
  const heard = window.__game.registry.get('context').profiles.heardFirst as string[];
  return { plays: scene.hearing && scene.listening, learns: scene.learn !== null, bars: scene.chart.bars.length, heard: [...heard], strip: scene.stripActions().map((a) => a.label) };
});

test('ft_1_32.AC30 a new piece sounds whole as it is first opened in Learn, a piano key ends it and its first bar is learned, and it never sounds again', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1&hear=1');
  await learnPiece(page, 'Little Steps');
  const whole = await page.evaluate(() => (window.__game.registry.get('context').pieces.find('little-steps').chart.bars as unknown[]).length);
  await expect.poll(() => hearing(page)).toEqual({ plays: true, learns: false, bars: whole, heard: [], strip: ['Stop', 'Focus'] });
  // the notes light as they sound, and nothing is said
  await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { listenAlong: { lit: string | null } | null }).listenAlong?.lit ?? '')).not.toBe('');
  expect(await kiurSays(page)).toBe('');
  if (process.env.HEAR_SHOTS) await page.screenshot({ path: `${process.env.HEAR_SHOTS}/1-hearing.png` });
  // K shows the staff alone and back, and the piece plays on
  await page.keyboard.press('KeyK');
  await page.keyboard.press('KeyK');
  // heard once its second bar sounds
  await expect.poll(async () => (await hearing(page)).heard, { timeout: 15_000 }).toEqual(['little-steps']);
  expect((await hearing(page)).plays).toBe(true);
  await page.keyboard.press('KeyZ');
  await expect.poll(() => hearing(page)).toMatchObject({ plays: false, learns: true });
  expect(await shown(page)).toMatchObject({ bars: 1, first: 0 });
  expect(await progress(page)).toMatchObject({ step: 0, misses: 0 });
  // opened again, not begun yet: straight to its first bar
  await learnPiece(page, 'Little Steps');
  expect(await hearing(page)).toMatchObject({ plays: false, learns: true });
  expectNoErrors(errors);
});

test('ft_1_32.AC30 a key of the piano, a press on the staff or its own end goes on to the learning, and Back to the book', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1&hear=1');
  const ends: Record<string, () => Promise<unknown>> = {
    'a piano key': () => page.evaluate(() => { window.__virtualDevice!.press(60, 80); window.__virtualDevice!.release(60); }),
    'a press on the staff': async () => {
      const size = page.viewportSize()!;
      await page.mouse.click(size.width / 2, size.height / 2);
    },
    'a letter key': () => page.keyboard.press('KeyZ'),
  };
  for (const [name, end] of Object.entries(ends)) {
    // ended before its second bar, the piece plays again as it is next opened
    await learnPiece(page, 'Little Steps');
    await expect.poll(async () => (await hearing(page)).plays, name).toBe(true);
    await end();
    await expect.poll(() => hearing(page), name).toMatchObject({ plays: false, learns: true });
  }
  await learnPiece(page, 'Little Steps');
  await expect.poll(async () => (await hearing(page)).plays).toBe(true);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'menu');
  await learnPiece(page, 'Little Steps');
  await expect.poll(async () => (await hearing(page)).plays).toBe(true);
  // its end, without waiting for it: what the player of the piece calls after its last bar
  await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { restartForPlay(): void }).restartForPlay());
  await expect.poll(() => hearing(page)).toMatchObject({ plays: false, learns: true, heard: ['little-steps'] });
  expectNoErrors(errors);
});

test('ft_1_32.AC31 with the teacher\'s switch off a new piece opens on its first bar and nothing plays', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1&hear=1');
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context');
    await profiles.setLearnSettingsOf(profiles.profile.id, { ...profiles.learnSettings, hearFirst: false });
  });
  await learnPiece(page, 'Little Steps');
  expect(await hearing(page)).toMatchObject({ plays: false, learns: true, heard: [] });
  expectNoErrors(errors);
});

test('ft_1_32.AC30 the other fingers of the press that ends the piece are no wrong keys in its first bar', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1&hear=1');
  await learnPiece(page, 'Little Steps');
  await expect.poll(async () => (await hearing(page)).plays).toBe(true);
  // two fingers 40 ms apart, held a while: neither opens the first note of the piece
  await page.evaluate(async () => {
    const device = window.__virtualDevice!;
    const wait = (ms: number) => new Promise((done) => { setTimeout(done, ms); });
    device.press(65, 80);
    await wait(40);
    device.press(67, 80);
    await wait(300);
    device.release(65);
    device.release(67);
  });
  await expect.poll(() => hearing(page)).toMatchObject({ plays: false, learns: true });
  await letGameRun(page, 30);
  expect(await progress(page)).toMatchObject({ step: 0, misses: 0 });
  expectNoErrors(errors);
});

test('ft_1_32.AC30 a piece a character teaches is not played first, and the same piece opened with Kiur is', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual&learn=1&hear=1');
  const open = (teacher: boolean) => page.evaluate((taught) => {
    for (const s of window.__game.scene.getScenes(true)) window.__game.scene.stop(s.scene.key);
    window.__game.scene.start('practice', { chartId: 'little-steps', learn: true, ...(taught ? { teacher: { scene: 'jetty' } } : {}) });
  }, teacher);
  await open(true);
  await waitForScene(page, 'practice');
  await expect.poll(() => hearing(page)).toMatchObject({ plays: false, learns: true });
  await open(false);
  await expect.poll(async () => (await hearing(page)).plays).toBe(true);
  expectNoErrors(errors);
});
