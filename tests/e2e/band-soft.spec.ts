// Covers ft_1_83.AC1: the lamp technician asks for a lullaby played softly, told against the student's own touch, before offering a part.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, pressOf, waitForScene } from './helpers';

const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

const SCENE = 'soft';
interface Lullaby {
  phase: string; heard: boolean; sounds: string; step: { id: string }; round: { tune: { notes: { midi: number }[] }; softFrom: number };
  askedNow: number[]; softness: { limit: number | null; right: number; of: number; counts: boolean }; listenAlong: { isPlaying: boolean } | null; ended: { row: number } | null;
}
const lullaby = (page: Page) => page.evaluate((key) => {
  const s = window.__game.scene.getScene(key) as unknown as Lullaby;
  return {
    phase: s.phase, heard: s.heard, step: s.step.id, asked: s.askedNow[0] ?? null, midi: s.round.tune.notes[s.askedNow[0] ?? -1]?.midi ?? null, softFrom: s.round.softFrom, ...s.softness,
    playing: s.listenAlong?.isPlaying === true ? s.sounds : null, row: s.ended?.row ?? null,
  };
}, SCENE);
const talk = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { talkState: { node: string; showing: string } | null }).talkState);
const musician = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id))!.band?.musicians.technician ?? null;
});

/** Speak to the technician where they stand, and go with what they ask. */
async function answerThem(page: Page): Promise<void> {
  await expect.poll(() => pressOf(page, 'knoll', 'technician')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'knoll', await pressOf(page, 'knoll', 'technician'));
  await expect.poll(() => talk(page)).toMatchObject({ node: 'band-soft' });
  await shot(page, 'soft-1-asks');
  for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
  await page.keyboard.press('1');
  for (let i = 0; i < 12 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
  await waitForScene(page, SCENE);
}

/** Play the round through at the first key: the student's own touch, then as hard as `soft`. */
async function playThrough(page: Page, soft: number, name?: string): Promise<void> {
  await expect.poll(() => lullaby(page).then((c) => c.playing), { timeout: 20_000 }).toBe('asked');
  for (let shots = 0; ;) {
    const { phase, asked, midi, softFrom } = await lullaby(page);
    if (phase === 'over') break;
    if (name && asked === softFrom + 4 && shots++ === 0) await shot(page, name);
    await page.evaluate(([key, velocity]) => { window.__virtualDevice!.press(key, velocity); window.__virtualDevice!.release(key); }, [midi!, (asked! < softFrom ? 60 : soft) + (asked! % 2)] as const);
    await expect.poll(() => lullaby(page).then((c) => c.phase === 'over' || c.asked !== asked)).toBe(true);
  }
}

test.describe('The lamp technician (ft_1_83)', () => {
  test('ft_1_83.AC1 with their song taught they ask for a lullaby softly: played as loud as ever it does not count, softer it does, and the third time brings the offer of a part', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await openGame(page, '?device=virtual&actors=1&learn=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile, world = (await profiles.worldOf(id))!;
      await profiles.saveWorld(id, { ...world, helped: { technician: { rounds: 0, wellOn: new Date().toLocaleDateString('sv') } }, flags: [...world.flags, 'met-technician', 'technician-taught-said', 'known-technician'], met: { ...world.met, technician: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: ['technician-1'], tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
      window.__game.scene.stop('menu');
      window.__game.scene.start('knoll', {});
    });
    await waitForScene(page, 'knoll');
    await answerThem(page);
    await playThrough(page, 60, 'soft-2-loud');
    expect(await lullaby(page)).toMatchObject({ step: 'first', right: 0, counts: false, row: 0 });
    expect(await musician(page)).toBeNull();
    await shot(page, 'soft-3-not-counted');
    const next = async () => {
      await expect.poll(() => lullaby(page).then((c) => c.playing), { timeout: 20_000 }).toBe('whole');
      await page.keyboard.press('Escape');
    };
    // left after it nobody says anything, and the next visit asks the same line again
    await next();
    await waitForScene(page, 'knoll');
    expect(await talk(page)).toBeNull();
    for (const [step, n] of [['first', 1], ['second', 2], ['third', 3]] as const) {
      await answerThem(page);
      expect(await lullaby(page)).toMatchObject({ step, phase: 'play' });
      await playThrough(page, 30, `soft-4-${step}`);
      const { of, ...now } = await lullaby(page);
      expect(now).toMatchObject({ right: of, counts: true });
      await expect.poll(async () => (await musician(page))?.rounds).toBe(n);
      if (n === 3) await shot(page, 'soft-5-all');
      await next();
      await waitForScene(page, 'knoll');
      if (n < 3) expect(await talk(page)).toBeNull();
    }
    await expect.poll(async () => (await talk(page))?.node ?? null).toBe('band-part');
    expect((await musician(page))?.provenOn).toBeDefined();
    await shot(page, 'soft-6-part');
    expectNoErrors(errors);
  });
});
