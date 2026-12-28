// Covers ft_1_77.AC5 (and AC3, AC6 on the screen).
// A steady beat from the stand: a known tune sways, and the student plays it evenly at a pace of their own.
import { type Page } from '@playwright/test';
import { NOTE_COLOURS } from '../../src/core/layout/noteColours';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, expectNoErrors, openFromStand, openGame, playAtPace, playWithVirtualPiano, roundsKept, sceneButton, sceneTexts, waitForScene } from './helpers';

const SCENE = 'steady';
const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

type Note = { midi: number; tick: number; dur: number; tieNext?: boolean };
type View = {
  phase: string; sounds: string; step: { id: string }; percent: number;
  round: { tune: { notes: Note[]; tempoMap: { bpm: number }[] } };
  run: { notes: { side: string; tick: number }[]; off: number; counts: boolean };
  listenAlong: { isPlaying: boolean } | null;
  ended: { row: number; xp: number } | null;
  children: { getByName(name: string): { list: { name: string }[] } | null };
};
const snap = (page: Page) => page.evaluate((key) => {
  const v = window.__game.scene.getScene(key) as unknown as View;
  // the tune is drawn by chance, and some hold a note over by a tie: that is no second key
  const { notes } = v.round.tune, struck = notes.filter((n) => !notes.some((m) => m.tieNext && m.midi === n.midi && m.tick + m.dur === n.tick));
  return {
    phase: v.phase, step: v.step.id, playing: v.listenAlong?.isPlaying === true ? v.sounds : null, ended: v.ended, off: v.run.off, lateTick: v.run.notes.find((n) => n.side === 'late')?.tick, sides: v.run.notes.map((n) => n.side),
    pace: Math.round((v.percent / 100) * v.round.tune.tempoMap[0]!.bpm), notes: struck.map((n) => ({ midi: n.midi, tick: n.tick, place: notes.indexOf(n) })),
    marks: v.children.getByName('roundMarks')?.list.map((o) => o.name).filter((n) => /^(gap|roundMark)/.test(n)) ?? [],
  };
}, SCENE);
const kept = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.steadyProgress);

/** The room of a new player, and the trainer from the stand's panel; `progress` kept before it opens. */
const openSteady = async (page: Page, progress?: unknown) => {
  const errors = await openGame(page, '?device=virtual', 'en');
  await waitForScene(page, 'menu');
  if (progress) await page.evaluate((p) => window.__game.registry.get('context').profiles.saveSteady(p), progress);
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('profile'); });
  await waitForScene(page, 'profile');
  await openFromStand(page, 'A steady beat: play the tune evenly');
  await waitForScene(page, SCENE);
  return errors;
};

test.describe('A steady beat (ft_1_77)', () => {
  test('ft_1_77.AC5 the tune sways first; played evenly every dot is on the beat, the round counts, and the tune sounds even at the pace it was played', async ({ page }) => {
    const errors = await openSteady(page);
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('asked');
    const round = await snap(page);
    expect(round).toMatchObject({ step: 'beats', phase: 'play', marks: [] });
    expect(await sceneTexts(page, SCENE)).toContain('1/8');
    await shot(page, '1-sways');
    // the first right key ends the listening and begins the tune
    await playAtPace(page, round.notes.slice(0, 7), 500);
    expect(await snap(page)).toMatchObject({ playing: null, off: 0 });
    await shot(page, '2-going');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profile');
    await openFromStand(page, 'A steady beat: play the tune evenly');
    await waitForScene(page, SCENE);
    const { notes } = await snap(page);
    await playAtPace(page, notes, 500);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('over');
    const over = await snap(page);
    expect(over).toMatchObject({ off: 0, pace: 120, ended: { row: 1 }, marks: ['roundMark:tick'] });
    expect(new Set(over.sides)).toEqual(new Set(['even']));
    expect(await kept(page)).toMatchObject({ cleared: [], row: 1, rounds: 1 });
    // the step holds 20 XP and has paid the first two (ft_0_10.AC15, AC17)
    expect(await sceneTexts(page, SCENE)).toContain('2/20 XP');
    // and the round is in the practice record, whose days pay the rest
    await expect.poll(() => page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { practiceRecordOf(): Promise<{ items: Record<string, { days: Record<string, [number, number]> }> }> } };
      return Object.values((await profiles.practiceRecordOf()).items['steady:beats']?.days ?? {});
    })).toEqual([[1, 0]]);
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('whole');
    await shot(page, '3-even');
    expectNoErrors(errors);
  });

  test('ft_1_77.AC3 ft_1_77.AC5 a tune that stops on the way shows it early or late and does not count; the row starts again', async ({ page }) => {
    const errors = await openSteady(page, { cleared: [], row: 2, rowOf: 'beats', rounds: 2 });
    const { notes } = await snap(page), late = Object.fromEntries(notes.map((_, i) => [i, i < 8 ? 0 : 2.5]));
    await playAtPace(page, notes, 400, late);
    await expect.poll(() => snap(page).then((s) => [s.phase, s.ended?.row])).toEqual(['over', 0]);
    const over = await snap(page);
    expect(over.sides).toContain('late');
    expect(over.marks).toEqual([]);
    expect(await kept(page)).toMatchObject({ cleared: [], row: 0, rounds: 3 });
    // the note that came late is told on the staff too, once it is over
    const lateAt = notes.find((n) => n.tick === over.lateTick)!.place;
    expect(await page.evaluate(([key, i]) => (window.__game.scene.getScene(key) as unknown as { session: { staffView: { noteColourOf(i: number): number } } }).session.staffView.noteColourOf(i), [SCENE, lateAt] as const)).toBe(NOTE_COLOURS.standard.mistimedWorst);
    const steps = new Set(notes.map((n) => n.tick)).size;
    expect(await roundsKept(page)).toEqual([{ kind: 'steady', step: 'beats', of: steps, right: steps - over.off, wrong: 0, counted: false }]);
    await shot(page, '4-stopped');
    // any key brings the next one once the even tune was heard
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('whole');
    await expect.poll(() => snap(page).then((s) => s.playing), { timeout: 40_000 }).toBeNull();
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    expectNoErrors(errors);
  });

  test('ft_0_10.AC18 a cleared step that still holds XP comes back for one round on a later day, and the row of the step now waits', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en');
    await waitForScene(page, 'menu');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { active: object; saveSteady(p: unknown): Promise<unknown>; keepAnswers(a: unknown[], drill: boolean, now: Date): Promise<unknown> } };
      const day = new Date(Date.now() - 86_400_000);
      profiles.active = { ...profiles.active, trainerItems: Object.fromEntries(['beats', 'halves'].map((step) => [`steady:${step}`, { n: 3, day: day.toISOString().slice(0, 10), today: 3, paid: 8 }])) };
      await profiles.keepAnswers([{ item: 'steady:beats', firstTry: false }], false, day);
      await profiles.saveSteady({ cleared: ['beats', 'halves'], row: 1, rowOf: 'waits', rounds: 5 });
      window.__game.scene.stop('menu');
      window.__game.scene.start('steady');
    });
    await waitForScene(page, SCENE);
    const { step, notes } = await snap(page);
    expect(step).toBe('beats');
    await playAtPace(page, notes, 500);
    await expect.poll(() => snap(page).then((s) => s.ended?.row)).toBe(1);
    expect(await sceneTexts(page, SCENE)).toContain('12/20 XP');
    await page.screenshot({ path: 'test-results/step-again.png' });
    expect(await kept(page)).toMatchObject({ cleared: ['beats', 'halves'], row: 1, rowOf: 'waits', rounds: 6 });
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('whole');
    await expect.poll(() => snap(page).then((s) => s.playing), { timeout: 40_000 }).toBeNull();
    await playWithVirtualPiano(page, [60]);
    // 'halves' is due as well, and waits for another visit
    await expect.poll(() => snap(page).then((s) => [s.phase, s.step])).toEqual(['play', 'waits']);
    expectNoErrors(errors);
  });

  test('ft_1_77.AC3 ft_1_77.AC5 both hands together clear the fifth step with a third counted round', async ({ page }) => {
    const errors = await openSteady(page, { cleared: ['beats', 'waits', 'halves', 'even'], row: 2, rowOf: 'hands', rounds: 14 });
    const { step, notes } = await snap(page);
    expect(step).toBe('hands');
    await shot(page, '5-hands');
    // the last place a little late, all its keys together, which this step lets off in a tune of seven places or more
    const last = notes.at(-1)!.tick, lets = new Set(notes.map((n) => n.tick)).size >= 7;
    await playAtPace(page, notes, 600, Object.fromEntries(notes.flatMap((n, i) => (lets && n.tick === last ? [[i, 0.22]] : []))));
    await expect.poll(() => snap(page).then((s) => [s.phase, s.ended?.row])).toEqual(['over', 3]);
    expect((await kept(page)).cleared).toContain('hands');
    await shot(page, '6-hands-over');
    expectNoErrors(errors);
  });

  test('ft_1_77.AC7 a tune in 6/8, long and short on a beat of three parts, is played evenly, first alone and then with both hands', async ({ page }) => {
    const errors = await openSteady(page, { cleared: ['beats', 'waits', 'halves', 'even', 'hands', 'close'], row: 2, rowOf: 'threes', rounds: 20 });
    const meter = () => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { round: { tune: { meterMap: { num: number; den: number }[] } } }).round.tune.meterMap[0], SCENE);
    const alone = await snap(page);
    expect([alone.step, await meter()]).toMatchObject(['threes', { num: 6, den: 8 }]);
    await playAtPace(page, alone.notes, 500);
    await expect.poll(() => snap(page).then((s) => [s.phase, s.ended?.row, s.off])).toEqual(['over', 3, 0]);
    await shot(page, '7-threes-over');
    expect((await kept(page)).cleared).toContain('threes');
    expectNoErrors(errors);
  });

  test('ft_1_77.AC7 the last step is a tune in 6/8 with both hands', async ({ page }) => {
    const errors = await openSteady(page, { cleared: ['beats', 'waits', 'halves', 'even', 'hands', 'close', 'threes'], row: 0, rounds: 21 });
    const { step, notes } = await snap(page);
    expect(step).toBe('rows');
    await playAtPace(page, notes, 500);
    await expect.poll(() => snap(page).then((s) => [s.phase, s.ended?.row])).toEqual(['over', 1]);
    await shot(page, '8-rows-over');
    expectNoErrors(errors);
  });

  for (const lang of ['en', 'et'] as const) {
    test(`ft_1_77.AC6 ft_1_91.AC6 ft_1_96.AC6 the teacher finds its switch and what each switch of the page does, in ${lang}`, async ({ page }) => {
      const errors = await openGame(page, '?device=virtual', lang);
      await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('teacherGate'); });
      await waitForScene(page, 'teacherGate');
      await page.keyboard.type('pianor');
      await page.keyboard.press('Enter');
      await waitForScene(page, 'teacher');
      await page.evaluate(() => { const player = window.__game.registry.get('context').profiles.profile.id; window.__game.scene.stop('teacher'); window.__game.scene.start('teacherLearnHelp', { player }); });
      await waitForScene(page, 'teacherLearnHelp');
      await page.waitForFunction(() => (window.__game.scene.getScene('teacherLearnHelp') as unknown as { learnHelp: unknown }).learnHelp !== null);
      // a note with no room for it is left out: each stands, on the 1920x1080 screen where a line is shortest
      const ends = lang === 'en' ? ['another key.', 'finds its end.', 'minor, or back.', 'it evenly.'] : ['helistikus.', 'leiab lõpu.', 'või tagasi.', 'ühtlaselt.'];
      // the stand's page, wherever the pages before it leave it
      const next = lang === 'en' ? 'Next' : 'Järgmine';
      while (!(await sceneTexts(page, 'teacherLearnHelp')).join(' ').includes(ends[0]!)) await clickButton(page, 'teacherLearnHelp', await sceneButton(page, 'teacherLearnHelp', next));
      for (const end of ends.slice(0, 3)) await expect.poll(() => sceneTexts(page, 'teacherLearnHelp').then((all) => all.join(' '))).toContain(end);
      // how a tune is played is on a page of its own after them
      await clickButton(page, 'teacherLearnHelp', await sceneButton(page, 'teacherLearnHelp', next));
      for (const end of [ends[3]!, ...(lang === 'en' ? ['holds it slow.', 'dots ask.'] : ['selle aeglasena.', 'punktid näitavad.'])]) await expect.poll(() => sceneTexts(page, 'teacherLearnHelp').then((all) => all.join(' '))).toContain(end);
      await shot(page, `teacher-${lang}`);
      expectNoErrors(errors);
    });
  }
});
