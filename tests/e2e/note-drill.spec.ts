// Covers ft_1_51.AC3, ft_1_51.AC6, ft_1_51.AC8, ft_1_51.AC9, ft_1_51.AC10.
// The teacher's Notes page lists the notes a player reads worst and, switched, the chords they play worst, from the trainers
// and played pieces; Add puts the worst into the drill, and the note or chord trainer then shows the drill's button, whose
// drill asks those items with no lives.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openFromStand, openGame, openPiece, playStepsWithVirtualPiano, playWithVirtualPiano, profileButton, sceneButton, sceneTexts, toScoreScreen, waitForScene } from './helpers';

/** Answers kept for the active player as the trainer and played pieces keep them: F4 missed often, A4 slow, C4 read well. */
async function seedNotes(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context') as { profiles: { profile: { id: string }; keepAnswers(a: unknown[], drill: boolean): Promise<boolean> } };
    const answers = [
      ...Array.from({ length: 8 }, () => ({ item: 'note:60', firstTry: true, latencyMs: 900 })),
      ...Array.from({ length: 4 }, () => ({ item: 'note:65', firstTry: false })),
      ...Array.from({ length: 2 }, () => ({ item: 'note:65', firstTry: true, lateMs: 300 })),
      ...Array.from({ length: 5 }, () => ({ item: 'note:69', firstTry: true, latencyMs: 2800 })),
    ];
    await profiles.keepAnswers(answers, false);
    return profiles.profile.id;
  });
}

/** The drill's cell shows the cards due; its tooltip names it. */
const CARDS = 'Note cards: the notes to practice, due today';
const CHORD_CARDS = 'Chord cards: the chords to practice, due today';
const EAR_CARDS = 'Ear cards: the notes and intervals to practice, due today';
const SCALE_CARDS = 'Scale cards: the scales and triads to practice, due today';

/** Evening Chords (level 6): a tune over left-hand chords (as `chords.spec.ts` plays it). */
const EVENING_CHORDS: number[][] = [
  [64, 48, 52, 55], [67], [65, 50, 53, 57], [64], [62], [64, 48, 53, 57], [69], [67, 50, 55, 59],
  [69, 48, 53, 57], [67], [65], [64, 48, 52, 55], [62], [60], [63, 48, 51, 54, 58], [62], [60, 48, 52, 55],
];

/** Keys down together on the virtual EZ-220, then all let go. */
const holdTogether = (page: Page, keys: number[]) => page.evaluate((notes) => {
  for (const midi of notes) window.__virtualDevice!.press(midi, 80);
  for (const midi of notes) window.__virtualDevice!.release(midi);
}, keys);

const drillOf = (page: Page, key: string) => page.evaluate((k) => {
  const scene = window.__game.scene.getScene(k) as unknown as { shown?: { drill: { item: string }[] } | null; book?: { drill: { item: string }[] } | null };
  return (scene.shown ?? scene.book)?.drill.map((c) => Number(c.item.replace('note:', ''))) ?? null;
}, key);

test.describe('problem notes and the note drill (ft_1_51)', () => {
  test('ft_1_51.AC6 ft_1_51.AC3 the Notes page ranks the notes worst first, and Add puts the worst into the drill', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en');
    await page.evaluate(async () => {
      const context = window.__game.registry.get('context');
      await context.teacher.lock.check('pianor');
    });
    const id = await seedNotes(page);
    await page.evaluate((player) => {
      const running = window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } };
      running.scene.start('teacherNotes', { player });
    }, id);
    await waitForScene(page, 'teacherNotes');
    await expect.poll(() => drillOf(page, 'teacherNotes')).toEqual([]);
    const texts = await sceneTexts(page, 'teacherNotes');
    // F4 (missed 4 of 6) and A4 (three times the usual time) above C4
    const order = ['F4', 'A4', 'C4'].map((n) => texts.indexOf(n));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    await clickButton(page, 'teacherNotes', await sceneButton(page, 'teacherNotes', 'Add 2'));
    await expect.poll(() => drillOf(page, 'teacherNotes')).toEqual([65, 69]);
    expect(await sceneTexts(page, 'teacherNotes')).toContain('* F4');
    await clickButton(page, 'teacherNotes', await sceneButton(page, 'teacherNotes', 'Empty'));
    await expect.poll(() => drillOf(page, 'teacherNotes')).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_1_51.AC6 the note trainer shows the drill once it holds a note, and its drill asks those notes with no lives', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await openFromStand(page, 'Note names');
    await waitForScene(page, 'noteTrainer');
    expect(await sceneButton(page, 'noteTrainer', CARDS)).toBe(-1);
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { addDrillItems(m: string[]): Promise<boolean> } };
      await profiles.addDrillItems(['note:65', 'note:69']);
    });
    // the trainer reads the drill when it opens
    await page.evaluate(() => { (window.__game.scene.getScene('noteTrainer') as unknown as { scene: { restart(): void } }).scene.restart(); });
    await waitForScene(page, 'noteTrainer');
    await expect.poll(() => sceneButton(page, 'noteTrainer', CARDS)).toBeGreaterThan(-1);
    await clickButton(page, 'noteTrainer', await sceneButton(page, 'noteTrainer', CARDS));
    const round = () => page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { round: { target: number; lives: number; over: boolean; drill?: { queue: number[] } } }).round);
    await expect.poll(async () => (await round()).drill?.queue).toEqual([65, 69]);
    // a wrong key costs no life; the missed note comes back after the other
    await playWithVirtualPiano(page, [66]);
    await page.waitForTimeout(60);
    expect((await round()).lives).toBe(3);
    for (const midi of [65, 69, 65]) {
      await page.waitForTimeout(60);
      expect((await round()).target).toBe(midi);
      await playWithVirtualPiano(page, [midi]);
    }
    await expect.poll(async () => (await round()).over).toBe(true);
    // Again builds the next drill from the cards as just reviewed: both were answered today, so none is due any more
    await clickButton(page, 'noteTrainer', await sceneButton(page, 'noteTrainer', 'New round'));
    await expect.poll(async () => (await round()).over).toBe(false);
    const reps = await page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { book: { drill: { fsrs: { reps: number } }[] } }).book.drill.map((c) => c.fsrs.reps));
    expect(reps).toEqual([1, 1]);
    expect(await sceneTexts(page, 'noteTrainer')).toContain('0');
    expectNoErrors(errors);
  });

  test('ft_1_51.AC12 a piece played twice before is known by heart: a third play keeps what the hands did, no note, chord, step or note value', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { recordBarPlays(plays: unknown[]): Promise<boolean> } };
      const at = new Date().toISOString(), hand = { notes: 1, firstTry: 1 };
      const plays = Array.from({ length: 32 }, (_, i) => ({ at, pieceId: 'evening-chords', bar: i % 16, notes: 2, firstTry: 2, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [], hands: { LH: hand, RH: hand } }));
      await profiles.recordBarPlays(plays);
    });
    await openPiece(page, 'Evening Chords');
    await playStepsWithVirtualPiano(page, EVENING_CHORDS);
    await toScoreScreen(page);
    const kinds = await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { practiceRecordOf(): Promise<{ items: Record<string, unknown> }> } };
      return [...new Set(Object.keys((await profiles.practiceRecordOf()).items).map((item) => item.split(':')[0]))];
    });
    expect(kinds).toEqual(['hands']);
    expectNoErrors(errors);
  });

  test('ft_1_51.AC8 the chords of a played piece go into the record, each hand\'s chord once', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await openPiece(page, 'Evening Chords');
    await playStepsWithVirtualPiano(page, EVENING_CHORDS);
    await toScoreScreen(page);
    const items = await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { practiceRecordOf(): Promise<{ items: Record<string, { days: Record<string, [number, number]> }> }> } };
      const record = await profiles.practiceRecordOf();
      return Object.fromEntries(Object.entries(record.items).filter(([k]) => k.startsWith('chord:')).map(([k, s]) => [k, Object.values(s.days).reduce((n, [a, m]) => [n[0] + a, n[1] + m], [0, 0])]));
    });
    expect(items).toEqual({
      'chord:C-major': [3, 0], 'chord:D-minor': [1, 0], 'chord:F-major': [2, 0], 'chord:G-major': [1, 0], 'chord:C-half-diminished': [1, 0],
    });
    expectNoErrors(errors);
  });

  test('ft_1_51.AC9 the teacher\'s page switches to Chords, and Add puts the worst chord into the drill', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en');
    await page.evaluate(async () => {
      const context = window.__game.registry.get('context');
      await context.teacher.lock.check('pianor');
    });
    const id = await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { profile: { id: string }; keepAnswers(a: unknown[], drill: boolean): Promise<boolean> } };
      await profiles.keepAnswers([
        ...Array.from({ length: 5 }, () => ({ item: 'chord:C-major', firstTry: true, latencyMs: 1200 })),
        ...Array.from({ length: 4 }, () => ({ item: 'chord:A-minor', firstTry: false })),
      ], false);
      return profiles.profile.id;
    });
    await page.evaluate((player) => {
      const running = window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } };
      running.scene.start('teacherNotes', { player });
    }, id);
    await waitForScene(page, 'teacherNotes');
    await clickButton(page, 'teacherNotes', await sceneButton(page, 'teacherNotes', 'Chords'));
    await expect.poll(async () => (await sceneTexts(page, 'teacherNotes')).includes('Am')).toBe(true);
    const texts = await sceneTexts(page, 'teacherNotes');
    expect(texts.indexOf('Am')).toBeLessThan(texts.indexOf('C'));
    await clickButton(page, 'teacherNotes', await sceneButton(page, 'teacherNotes', 'Add 1'));
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('teacherNotes') as unknown as { shown: { drill: { item: string }[] } | null }).shown?.drill.map((c) => c.item))).toEqual(['chord:A-minor']);
    expect(await sceneTexts(page, 'teacherNotes')).toContain('* Am');
    expectNoErrors(errors);
  });

  test('ft_1_51.AC9 the chord trainer shows the chord drill once it holds a chord, and asks those chords with no lives', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await openFromStand(page, 'Chord from its name');
    await waitForScene(page, 'chordTrainer');
    expect(await sceneButton(page, 'chordTrainer', CHORD_CARDS)).toBe(-1);
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { addDrillItems(m: string[]): Promise<boolean> } };
      await profiles.addDrillItems(['chord:A-minor', 'chord:F-major']);
    });
    await page.evaluate(() => { (window.__game.scene.getScene('chordTrainer') as unknown as { scene: { restart(): void } }).scene.restart(); });
    await waitForScene(page, 'chordTrainer');
    await expect.poll(() => sceneButton(page, 'chordTrainer', CHORD_CARDS)).toBeGreaterThan(-1);
    await clickButton(page, 'chordTrainer', await sceneButton(page, 'chordTrainer', CHORD_CARDS));
    type ChordView = { round: { target(): { name: string }; state(): { lives: number; over: boolean }; drillLeft(): number | null } };
    const round = () => page.evaluate(() => {
      const r = (window.__game.scene.getScene('chordTrainer') as unknown as ChordView).round;
      return { name: r.target().name, left: r.drillLeft(), ...r.state() };
    });
    await expect.poll(round).toMatchObject({ name: 'Am', left: 2 });
    // a wrong key costs no life; the chord missed comes back after the other
    await holdTogether(page, [61]);
    await expect.poll(round).toMatchObject({ lives: 3, name: 'Am' });
    for (const [name, keys] of [['Am', [57, 60, 64]], ['F', [53, 57, 60]], ['Am', [57, 60, 64]]] as const) {
      await expect.poll(round).toMatchObject({ name });
      await holdTogether(page, [...keys]);
    }
    await expect.poll(round).toMatchObject({ over: true, left: 0 });
    // the drill's chords were reviewed today: Again finds none due, so the cards cell counts 0
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('chordTrainer') as unknown as { book: { drill: { fsrs: { reps: number } }[] } | null }).book?.drill.map((c) => c.fsrs.reps))).toEqual([1, 1]);
    expect(await sceneTexts(page, 'chordTrainer')).toContain('0');
    expectNoErrors(errors);
  });

  test('ft_1_51.AC10 the ear trainer\'s drill asks its cards: an interval from a key of the step, and back later when missed', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await page.evaluate(() => { window.__game.scene.start('earTrainer'); });
    await waitForScene(page, 'earTrainer');
    expect(await sceneButton(page, 'earTrainer', EAR_CARDS)).toBe(-1);
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { addDrillItems(m: string[]): Promise<boolean> } };
      await profiles.addDrillItems(['ear:up7', 'ear:65']);
    });
    await page.evaluate(() => { (window.__game.scene.getScene('earTrainer') as unknown as { scene: { restart(): void } }).scene.restart(); });
    await waitForScene(page, 'earTrainer');
    await expect.poll(() => sceneButton(page, 'earTrainer', EAR_CARDS)).toBeGreaterThan(-1);
    await clickButton(page, 'earTrainer', await sceneButton(page, 'earTrainer', EAR_CARDS));
    type EarView = { notes: number[]; question: { done: boolean }; drill: { queue: string[] } | null };
    const ear = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('earTrainer') as unknown as EarView;
      return { notes: scene.notes, done: scene.question.done, queue: scene.drill?.queue ?? null };
    });
    await expect.poll(async () => (await ear()).queue).toEqual(['ear:up7', 'ear:65']);
    const { notes } = await ear();
    expect(notes[1]! - notes[0]!).toBe(7);
    // a wrong key first: the interval comes back after the note
    await playWithVirtualPiano(page, [notes[0]! + 1]);
    await playWithVirtualPiano(page, notes);
    await expect.poll(async () => (await ear()).queue).toEqual(['ear:65', 'ear:up7']);
    const asked = () => page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { practiceRecordOf(): Promise<{ items: Record<string, { days: Record<string, [number, number]> }> }> } };
      return Object.values((await profiles.practiceRecordOf()).items['ear:up7']?.days ?? {});
    });
    await expect.poll(asked).toEqual([[1, 1]]);
    // ft_1_10.AC13: a step chosen asks its own questions at once and the drill is over, a card missed in it reviewed (ft_1_51 rule 4)
    await expect.poll(async () => (await ear()).done).toBe(true);
    await page.evaluate(() => { (window.__game.scene.getScene('earTrainer') as unknown as { nextQuestion(): void }).nextQuestion(); });
    expect((await ear()).notes).toEqual([65]);
    await playWithVirtualPiano(page, [66]);
    await page.evaluate(() => { (window.__game.scene.getScene('earTrainer') as unknown as { chooseStep(step: number): void }).chooseStep(1); });
    const stepped = await ear();
    expect(stepped.queue).toBeNull();
    expect(stepped.notes).toHaveLength(1);
    expect([60, 64, 67]).toContain(stepped.notes[0]);
    await expect.poll(() => page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as unknown as { profiles: { practiceRecordOf(): Promise<{ drill: { item: string; fsrs: { reps: number } }[] }> } };
      return (await profiles.practiceRecordOf()).drill.map((c) => c.fsrs.reps);
    })).toEqual([1, 1]);
    expectNoErrors(errors);
  });

  test('ft_1_10.AC13 the ear drill ends with what is chosen in the session box, and started over it keeps a missed card as its review', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { addDrillItems(m: string[]): Promise<boolean> } };
      await profiles.addDrillItems(['ear:65', 'ear:67']);
      window.__game.scene.start('earTrainer');
    });
    await waitForScene(page, 'earTrainer');
    type EarView = { drill: { queue: string[] } | null; drillPending: boolean; session: unknown; startDrill(): void; openSession(): Promise<void>; chooseStep(step: number): void };
    const ear = () => page.evaluate(() => {
      const { drill, drillPending, session } = window.__game.scene.getScene('earTrainer') as unknown as EarView;
      return { queue: drill?.queue ?? null, pending: drillPending, session: session !== null };
    });
    const startDrill = async () => {
      await clickButton(page, 'earTrainer', await sceneButton(page, 'earTrainer', EAR_CARDS));
      await expect.poll(async () => (await ear()).pending).toBe(false);
    };
    const reps = () => page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as unknown as { profiles: { practiceRecordOf(): Promise<{ drill: { fsrs: { reps: number } }[] }> } };
      return (await profiles.practiceRecordOf()).drill.map((c) => c.fsrs.reps);
    });
    const choose = async (button: string) => {
      await page.evaluate(() => { void (window.__game.scene.getScene('earTrainer') as unknown as EarView).openSession(); });
      await waitForScene(page, 'earSession');
      await clickButton(page, 'earSession', await sceneButton(page, 'earSession', button));
    };
    await expect.poll(() => sceneButton(page, 'earTrainer', EAR_CARDS)).toBeGreaterThan(-1);
    await startDrill();
    expect((await ear()).queue).toEqual(['ear:65', 'ear:67']);
    // missed, then the drill pressed again: the card was reviewed
    await playWithVirtualPiano(page, [66]);
    await startDrill();
    expect((await ear()).queue).toHaveLength(2);
    expect(await reps()).toEqual([1, 0]);
    // the box's Steps, with no session playing, and its Start
    await choose('Steps');
    await expect.poll(ear).toEqual({ queue: null, pending: false, session: false });
    await startDrill();
    await choose('Start');
    await expect.poll(ear).toEqual({ queue: null, pending: false, session: true });
    // a step chosen while a drill is still being made wins
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('earTrainer') as unknown as EarView;
      scene.startDrill();
      scene.chooseStep(1);
    });
    await page.waitForTimeout(500);
    expect(await ear()).toEqual({ queue: null, pending: false, session: false });
    expectNoErrors(errors);
  });

  test('ft_1_51.AC10 the scale trainer\'s drill plays its card\'s scale, and the teacher\'s page lists ear and scale items', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await openFromStand(page, 'Scales and chords');
    await waitForScene(page, 'shapeTrainer');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { addDrillItems(m: string[]): Promise<boolean> } };
      await profiles.addDrillItems(['shape:2_major_scale_RH']);
    });
    await page.evaluate(() => { (window.__game.scene.getScene('shapeTrainer') as unknown as { scene: { restart(): void } }).scene.restart(); });
    await waitForScene(page, 'shapeTrainer');
    await expect.poll(() => sceneButton(page, 'shapeTrainer', SCALE_CARDS)).toBeGreaterThan(-1);
    await clickButton(page, 'shapeTrainer', await sceneButton(page, 'shapeTrainer', SCALE_CARDS));
    type ShapeView = { choice: { fifths: number }; drill: { queue: string[] } | null; round: { chart: { notes: { midi: number }[] }; state(): { outcome: string } } };
    const shape = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('shapeTrainer') as unknown as ShapeView;
      return { fifths: scene.choice.fifths, queue: scene.drill?.queue ?? null, keys: scene.round.chart.notes.map((n) => n.midi), outcome: scene.round.state().outcome };
    });
    await expect.poll(async () => (await shape()).fifths).toBe(2);
    await playWithVirtualPiano(page, (await shape()).keys);
    await expect.poll(shape).toMatchObject({ outcome: 'won', queue: null });
    const reps = () => page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { practiceRecordOf(): Promise<{ drill: { item: string; fsrs: { reps: number } }[] }> } };
      return (await profiles.practiceRecordOf()).drill.map((c) => [c.item, c.fsrs.reps]);
    });
    await expect.poll(reps).toEqual([['shape:2_major_scale_RH', 1]]);
    // the teacher's page: the Ear and Scales kinds list them by name
    const id = await page.evaluate(async () => {
      const context = window.__game.registry.get('context');
      await context.teacher.lock.check('pianor');
      await context.profiles.keepAnswers([{ item: 'ear:up7', firstTry: false }], false);
      return context.profiles.profile.id as string;
    });
    await page.evaluate((player) => {
      const running = window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } };
      running.scene.start('teacherNotes', { player });
    }, id);
    await waitForScene(page, 'teacherNotes');
    await clickButton(page, 'teacherNotes', await sceneButton(page, 'teacherNotes', 'Ear'));
    await expect.poll(() => sceneTexts(page, 'teacherNotes')).toContain('+P5');
    await clickButton(page, 'teacherNotes', await sceneButton(page, 'teacherNotes', 'Scales'));
    await expect.poll(() => sceneTexts(page, 'teacherNotes')).toContain('* D scale R');
    expectNoErrors(errors);
  });
});

