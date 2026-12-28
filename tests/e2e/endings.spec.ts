// Covers ft_1_59.AC6, ft_1_75.AC6 (and AC3, AC4 on the screen).
// Endings from the stand: a tune stops before its end, and the student brings it home.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickToolbar, expectNoErrors, openFromStand, openGame, playWithVirtualPiano, roundsKept, sceneTexts, setShortPiano, waitForScene } from './helpers';

const SCENE = 'ending';
const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

type Note = { midi: number };
type View = {
  phase: string; put: number; missed: Set<number>; sounds: string; step: { id: string };
  round: { missing: number[]; written: { notes: Note[] } };
  listenAlong: { isPlaying: boolean } | null;
  ended: { row: number; xp: number } | null;
  children: { getByName(name: string): { list: { name: string }[] } | null };
};
const snap = (page: Page) => page.evaluate((key) => {
  const v = window.__game.scene.getScene(key) as unknown as View;
  return {
    phase: v.phase, put: v.put, missed: [...v.missed], step: v.step.id, playing: v.listenAlong?.isPlaying === true ? v.sounds : null, ended: v.ended,
    own: v.round.missing.map((i) => v.round.written.notes[i]!.midi), before: v.round.written.notes[v.round.missing[0]! - 1]!.midi,
    marks: v.children.getByName('roundMarks')?.list.map((o) => o.name).filter((n) => /^(gap|roundMark)/.test(n)) ?? [],
  };
}, SCENE);
const kept = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.endingProgress);

/** The room of a new player, and the endings trainer from the stand's panel; `progress` kept before it opens. */
const openEndings = async (page: Page, progress?: unknown) => {
  const errors = await openGame(page, '?device=virtual', 'en');
  await waitForScene(page, 'menu');
  if (progress) await page.evaluate((p) => window.__game.registry.get('context').profiles.saveEnding(p), progress);
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('profile'); });
  await waitForScene(page, 'profile');
  await openFromStand(page, 'Endings: bring the tune home');
  await waitForScene(page, SCENE);
  return errors;
};

test.describe('Endings (ft_1_75)', () => {
  test('ft_1_75.AC4 ft_1_75.AC6 the home note missing: the tune stops, a wrong key shows the way, the home note ends it, it sounds whole and the round is counted', async ({ page }) => {
    const errors = await openEndings(page);
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('asked');
    const round = await snap(page);
    expect(round).toMatchObject({ step: 'step', phase: 'play', put: 0, marks: ['gap:0'] });
    await shot(page, '1-start');
    // the tune stops, and it is the student's turn
    await expect.poll(() => snap(page).then((s) => s.playing), { timeout: 30_000 }).toBeNull();
    expect((await snap(page)).marks).toEqual(['gap:0:next', 'roundMark:ask']);
    // the note the tune stopped on is not home
    await playWithVirtualPiano(page, [round.before]);
    await expect.poll(() => snap(page).then((s) => [s.missed.length, s.put, s.playing])).toEqual([1, 0, null]);
    expect((await snap(page)).marks).toEqual(['gap:0:next', 'roundMark:direction']);
    await shot(page, '2-way');
    await playWithVirtualPiano(page, round.own);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('over');
    expect((await snap(page)).marks).toEqual(['roundMark:tick']);
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('whole');
    await shot(page, '3-home');
    expect(await kept(page)).toMatchObject({ cleared: [], row: 0, rounds: 1 });
    // any key brings the next one; home an octave up is home too, and stands where it was played
    await expect.poll(() => snap(page).then((s) => s.playing), { timeout: 30_000 }).toBeNull();
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    const other = (await snap(page)).own[0]!;
    await playWithVirtualPiano(page, [other >= 72 ? other - 12 : other + 12]);
    await expect.poll(() => snap(page).then((s) => s.ended?.row)).toBe(1);
    expect(await kept(page)).toMatchObject({ row: 1, rounds: 2 });
    expect(await sceneTexts(page, SCENE)).toContain('1/4');
    await shot(page, '4-octave');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });

  test('ft_1_75.AC3 ft_1_75.AC6 an own ending: any path in the key that comes home counts, and the third counted round clears the step', async ({ page }) => {
    const errors = await openEndings(page, { cleared: ['step', 'key', 'walk'], row: 2, rowOf: 'own', rounds: 12 });
    const round = await snap(page);
    expect(round.step).toBe('own');
    await shot(page, '5-own');
    // the note the tune stopped on again and again, then the home note nearest to it: hardly the tune's own ending, and as right
    const own = round.own.at(-1)!, home = [own - 12, own, own + 12].sort((a, b) => Math.abs(a - round.before) - Math.abs(b - round.before))[0]!;
    const path = round.own.map((_, i) => (i === round.own.length - 1 ? home : round.before));
    expect(path).not.toEqual(round.own);
    for (const [i, midi] of path.entries()) {
      await playWithVirtualPiano(page, [midi]);
      await expect.poll(() => snap(page).then((s) => s.put)).toBe(i + 1);
      if (i === 1) await shot(page, '6-own-half');
    }
    await expect.poll(() => snap(page).then((s) => [s.phase, s.missed.length, s.ended?.row])).toEqual(['over', 0, 3]);
    expect((await kept(page)).cleared).toContain('own');
    await shot(page, '7-own-home');
    // the next one left after its first note, each of the two asked with a wrong key first (core_24.AC6)
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('whole');
    await expect.poll(() => snap(page).then((s) => s.playing), { timeout: 30_000 }).toBeNull();
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => snap(page).then((s) => [s.phase, s.playing])).toEqual(['play', 'asked']);
    const { before } = await snap(page);
    const wrong = await page.evaluate(([key, from]) => {
      const scene = window.__game.scene.getScene(key) as unknown as { isRight(midi: number): boolean };
      return [1, -1, 2, -2, 3, -3].map((by) => from + by).find((midi) => !scene.isRight(midi))!;
    }, [SCENE, before] as const);
    // the first key only ends the listening
    await playWithVirtualPiano(page, [wrong, wrong, before]);
    await expect.poll(() => snap(page).then((s) => s.put)).toBe(1);
    await playWithVirtualPiano(page, [wrong]);
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profile');
    expect(await roundsKept(page)).toEqual([
      { kind: 'ending', step: 'own', of: path.length, right: path.length, wrong: 0, counted: true },
      { kind: 'ending', step: 'own', of: 2, right: 0, wrong: 2, counted: false, left: true },
    ]);
    expectNoErrors(errors);
  });
  test('ft_1_90.AC12 ft_Y_13.AC7 at the end a key goes on though the tune still sounds, the last answer pressed again at once does not, and Space goes on', async ({ page }) => {
    const errors = await openEndings(page);
    const end = async () => {
      const [home] = (await snap(page)).own;
      await playWithVirtualPiano(page, [home!]);
      await expect.poll(() => snap(page).then((s) => s.phase)).toBe('over');
      return home!;
    };
    // while a note is asked Space brings nothing new
    const asked = (await snap(page)).own;
    await page.keyboard.press('Space');
    expect(await snap(page)).toMatchObject({ phase: 'play', own: asked, put: 0 });
    const home = await end();
    await playWithVirtualPiano(page, [home]);
    expect((await snap(page)).phase).toBe('over');
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('whole');
    await page.waitForTimeout(1300);
    expect((await snap(page)).playing).toBe('whole');
    await playWithVirtualPiano(page, [60]);
    // the key that went on is no answer to the round it brought
    await expect.poll(() => snap(page).then((s) => [s.phase, s.put, s.missed.length])).toEqual(['play', 0, 0]);
    await end();
    await page.keyboard.press('Space');
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    expectNoErrors(errors);
  });
  test('ft_1_75.AC3 one press a real keyboard sends twice is one note, right or wrong, also along with the first hearing', async ({ page }) => {
    const errors = await openEndings(page, { cleared: ['step', 'key', 'walk'], row: 0, rowOf: 'own', rounds: 9 });
    const round = await snap(page);
    // synthetic MIDI events: the virtual piano never bounces, so the judge does not look for it there
    const bounce = (midi: number, atMs: number) => page.evaluate(([m, at]) => {
      const { notes } = window.__game.registry.get('context').keyboard as unknown as { notes: { emit(e: object): void } };
      for (const timeMs of [at!, at! + 20]) {
        notes.emit({ kind: 'on', midi: m, velocity: 80, timeMs, source: 'midi' });
        notes.emit({ kind: 'off', midi: m, velocity: 0, timeMs: timeMs + 5, source: 'midi' });
      }
    }, [midi, atMs]);
    const wrong = await page.evaluate((key) => {
      const v = window.__game.scene.getScene(key) as unknown as { isRight(midi: number): boolean };
      return Array.from({ length: 12 }, (_, i) => 60 + i).find((m) => !v.isRight(m))!;
    }, SCENE);
    await bounce(wrong, 1000);
    expect(await snap(page)).toMatchObject({ put: 0, missed: [], playing: null });
    const own = round.own.at(-1)!, home = [own - 12, own, own + 12].sort((a, b) => Math.abs(a - round.before) - Math.abs(b - round.before))[0]!;
    for (const i of round.own.keys()) {
      await bounce(i === round.own.length - 1 ? home : round.before, 2000 + i * 500);
      expect(await snap(page)).toMatchObject({ put: i + 1, missed: [] });
    }
    await expect.poll(() => snap(page).then((s) => [s.phase, s.ended?.row])).toEqual(['over', 1]);
    expectNoErrors(errors);
  });
});

test('ft_1_59.AC6 the rounds are drawn from tunes: a study with a tune is among them, a plain study is not', async ({ page }) => {
  const errors = await openEndings(page);
  const tunes = await page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { tunes: { chart: { id: string } }[] }).tunes.map((tune) => tune.chart.id), SCENE);
  expect(tunes).toEqual(expect.arrayContaining(['twinkle-twinkle', 'beyer-op101-10']));
  expect(tunes).not.toContain('beyer-op101-03');
  expectNoErrors(errors);
});

test('ft_1_89.AC12 on a short piano the home note is played on its stand-in key', async ({ page }) => {
  const errors = await openEndings(page);
  await expect.poll(() => snap(page).then((s) => s.playing)).toBe('asked');
  const [home] = (await snap(page)).own;
  // the piano starts right over the home note, so the key an octave up is the one to press
  await setShortPiano(page, home! + 1, home! + 25);
  await expect.poll(() => snap(page).then((s) => s.playing), { timeout: 30_000 }).toBeNull();
  await playWithVirtualPiano(page, [home! + 12]);
  await expect.poll(() => snap(page).then((s) => [s.phase, s.missed.length])).toEqual(['over', 0]);
  // it stands where it is written, not an octave up where it was played
  expect(await page.evaluate((key) => {
    const v = window.__game.scene.getScene(key) as unknown as { stand: { octave: number }[]; round: { written: { notes: { spelling: { octave: number } }[] }; missing: number[] } };
    return v.stand[0]!.octave - v.round.written.notes[v.round.missing[0]!]!.spelling.octave;
  }, SCENE)).toBe(0);
  expectNoErrors(errors);
});
