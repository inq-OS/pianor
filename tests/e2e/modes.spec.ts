// Covers ft_1_76.AC6 (and AC3, AC4 on the screen).
// Major and minor from the stand: a known tune over the same tune in the other colour, the missing notes played there.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickToolbar, expectNoErrors, openFromStand, openGame, playOnTheClock, playWithVirtualPiano, sceneTexts, waitForScene } from './helpers';

const SCENE = 'modes';
const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

type Line = { notes: { midi: number; tick: number }[] };
type View = {
  phase: string; put: number; missed: Set<number>; sounds: string; step: { id: string };
  round: { asked: number[]; changed: number[]; to: number; written: Line; turned: Line };
  listenAlong: { isPlaying: boolean } | null;
  ended: { row: number; xp: number } | null;
  children: { getByName(name: string): { list: { name: string }[] } | null };
};
const snap = (page: Page) => page.evaluate((key) => {
  const v = window.__game.scene.getScene(key) as unknown as View;
  return {
    phase: v.phase, put: v.put, missed: [...v.missed], step: v.step.id, to: v.round.to, playing: v.listenAlong?.isPlaying === true ? v.sounds : null, ended: v.ended,
    asked: v.round.asked.map((i) => ({ midi: v.round.turned.notes[i]!.midi, other: v.round.written.notes[i]!.midi, tick: v.round.turned.notes[i]!.tick, changed: v.round.changed.includes(i) })),
    marks: v.children.getByName('roundMarks')?.list.map((o) => o.name).filter((n) => /^(gap|roundMark|key|sign)/.test(n)) ?? [],
  };
}, SCENE);
const kept = (page: Page) => page.evaluate(() => window.__game.registry.get('context').profiles.modeProgress);

/** The room of a new player, and the trainer from the stand's panel; `cleared` steps kept before it opens. */
const openModes = async (page: Page, cleared: readonly string[] = []) => {
  const errors = await openGame(page, '?device=virtual', 'en');
  await waitForScene(page, 'menu');
  await page.evaluate((ids) => window.__game.registry.get('context').profiles.saveModes({ cleared: ids, row: 0, rounds: ids.length * 3 }), [...cleared]);
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('profile'); });
  await waitForScene(page, 'profile');
  await openFromStand(page, 'Major and minor: change the tune');
  await waitForScene(page, SCENE);
  return errors;
};
/** Every missing note in turn, the hands' notes of one moment together. */
const playRight = async (page: Page, from = 0) => {
  const { asked } = await snap(page);
  const moments = [...new Set(asked.map((n) => n.tick))].sort((a, b) => a - b).map((tick) => [...new Set(asked.filter((n) => n.tick === tick).map((n) => n.midi))]);
  for (const keys of moments.slice(from)) await playWithVirtualPiano(page, keys);
};

test.describe('Major and minor (ft_1_76)', () => {
  test('ft_1_76.AC3 ft_1_76.AC4 ft_1_76.AC6 one changed note missing: the other colour\'s key shows the sign, the right one writes the note, the changed line sounds and the round is kept', async ({ page }) => {
    const errors = await openModes(page);
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('asked');
    const round = await snap(page);
    expect(round).toMatchObject({ step: 'note', phase: 'play', put: 0, marks: ['key:written', 'key:turned', 'gap:0', 'sign'] });
    expect(round.asked).toHaveLength(1);
    await shot(page, '1-start');
    const { midi, other } = round.asked[0]!;
    // along with the tune the first press only ends the listening
    await playWithVirtualPiano(page, [other]);
    await expect.poll(() => snap(page).then((s) => [s.missed.length, s.playing])).toEqual([0, null]);
    await playWithVirtualPiano(page, [other]);
    await expect.poll(() => snap(page).then((s) => [s.missed.length, s.put])).toEqual([1, 0]);
    expect((await snap(page)).marks).toEqual(['key:written', 'key:turned', 'gap:0:next', 'roundMark:sign']);
    await shot(page, '2-sign');
    await playWithVirtualPiano(page, [midi]);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('over');
    expect((await snap(page)).marks).toEqual(['key:written', 'key:turned', 'roundMark:tick']);
    await expect.poll(() => snap(page).then((s) => s.playing)).toBe('whole');
    await shot(page, '3-over');
    expect(await kept(page)).toMatchObject({ cleared: [], row: 0, rounds: 1 });
    await expect.poll(() => snap(page).then((s) => s.playing), { timeout: 30_000 }).toBeNull();
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => snap(page).then((s) => s.phase)).toBe('play');
    await playRight(page);
    await expect.poll(() => snap(page).then((s) => s.ended?.row)).toBe(1);
    expect(await kept(page)).toMatchObject({ row: 1, rounds: 2 });
    expect(await sceneTexts(page, SCENE)).toContain('1/13');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });

  const ALL = ['note', 'thirds', 'line', 'ear', 'same', 'sixth', 'seventh', 'white', 'hands', 'page'];
  for (const step of ['line', 'same', 'seventh', 'hands']) {
    test(`ft_1_76.AC6 step ${step} is played to its end, and counts`, async ({ page }) => {
      const errors = await openModes(page, ALL.slice(0, ALL.indexOf(step)));
      const round = await snap(page);
      expect(round.step).toBe(step);
      // where the line alone stands its key is not told before the end
      expect(round.marks.filter((m) => m.startsWith('key'))).toEqual(step === 'same' ? [] : ['key:written', 'key:turned']);
      await shot(page, `${step}-start`);
      await playRight(page);
      await expect.poll(() => snap(page).then((s) => [s.phase, s.missed.length, s.ended?.row])).toEqual(['over', 0, 1]);
      await shot(page, `${step}-over`);
      expectNoErrors(errors);
    });
  }

  test('ft_1_76.AC7 off the page the line above is played in the other colour, which then stands under it', async ({ page }) => {
    const errors = await openModes(page, ALL.slice(0, -1));
    const round = await snap(page);
    expect([round.step, round.marks]).toEqual(['page', ['key:turned']]);
    await shot(page, 'page-start');
    await playRight(page);
    await expect.poll(() => snap(page).then((s) => [s.phase, s.missed.length, s.ended?.row])).toEqual(['over', 0, 1]);
    await expect.poll(() => snap(page).then((s) => s.marks)).toEqual(['key:written', 'key:turned', 'roundMark:tick']);
    await shot(page, 'page-over');
    expectNoErrors(errors);
  });

  test('ft_1_76.AC7 in time: the first key counts a bar in, and every note in its time counts the round', async ({ page }) => {
    const errors = await openModes(page, ALL);
    const { step, asked } = await snap(page);
    expect(step).toBe('clock');
    await playWithVirtualPiano(page, [asked[0]!.midi]);
    await playOnTheClock(page, SCENE, asked);
    await expect.poll(() => snap(page).then((s) => [s.phase, s.missed.length, s.ended?.row]), { timeout: 15_000 }).toEqual(['over', 0, 1]);
    await shot(page, 'clock-over');
    expectNoErrors(errors);
  });

  for (const [step, before] of [['lowSeventh', [...ALL, 'clock']], ['highSixth', [...ALL, 'clock', 'lowSeventh']]] as const) {
    test(`ft_1_76.AC8 step ${step}: the tune is read and played in an old mode, or back from it, and counts`, async ({ page }) => {
      const errors = await openModes(page, before);
      const round = await snap(page);
      expect([round.step, round.marks.filter((m) => m.startsWith('key'))]).toEqual([step, ['key:written', 'key:turned']]);
      await shot(page, `${step}-start`);
      await playRight(page);
      await expect.poll(() => snap(page).then((s) => [s.phase, s.missed.length, s.ended?.row])).toEqual(['over', 0, 1]);
      await shot(page, `${step}-over`);
      expectNoErrors(errors);
    });
  }
});
