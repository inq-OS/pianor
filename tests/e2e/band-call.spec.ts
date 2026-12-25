// Covers ft_1_83.AC1: the birdwatcher asks for three calls found by ear before offering a part.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, playWithVirtualPiano, pressOf, waitForScene } from './helpers';

const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

const SCENE = 'birdCall';
interface Calls {
  phase: string; heard: boolean; sounds: string; step: { id: string };
  round: { piece: string; written: { notes: { midi: number }[] }; missing: number[] };
  found: number; wrongKeys: number; session: { staffView: { states: string[]; layout: { notes: { index: number }[] } } | null } | null; listenAlong: { isPlaying: boolean } | null; ended: { row: number } | null;
}
/** Where the call stands; `first` is how the first note to find is drawn, which the staff numbers 0. */
const call = (page: Page) => page.evaluate((key) => {
  const s = window.__game.scene.getScene(key) as unknown as Calls;
  return {
    phase: s.phase, heard: s.heard, step: s.step.id, tune: s.round.piece, keys: s.round.written.notes.map((n) => n.midi), missing: s.round.missing, found: s.found, wrongKeys: s.wrongKeys, first: s.session?.staffView?.states[s.session.staffView.layout.notes.findIndex((n) => n.index === 0)],
    playing: s.listenAlong?.isPlaying === true ? s.sounds : null, row: s.ended?.row ?? null,
  };
}, SCENE);
const talk = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { talkState: { node: string; showing: string } | null }).talkState);
const musician = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id))!.band?.musicians.birdwatcher ?? null;
});

/** Speak to the birdwatcher where they stand, and go with what they ask. */
async function answerThem(page: Page): Promise<void> {
  await expect.poll(() => pressOf(page, 'knoll', 'birdwatcher')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'knoll', await pressOf(page, 'knoll', 'birdwatcher'));
  await expect.poll(() => talk(page)).toMatchObject({ node: 'band-call' });
  await shot(page, 'call-1-asks');
  for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
  await page.keyboard.press('1');
  for (let i = 0; i < 12 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
  await waitForScene(page, SCENE);
}

/** Hear the call out, then find its notes: at the first key, or each after a wrong one. */
async function find(page: Page, atOnce: boolean): Promise<void> {
  await expect.poll(() => call(page).then((c) => c.heard), { timeout: 30_000 }).toBe(true);
  const { keys, missing } = await call(page);
  // the note given, played to start from, is no answer
  if (atOnce && keys[missing[0]!] !== keys[0]) {
    await playWithVirtualPiano(page, [keys[0]!]);
    expect(await call(page)).toMatchObject({ found: 0, wrongKeys: 0, playing: null });
  }
  for (const [i, at] of missing.entries()) {
    if (!atOnce) await playWithVirtualPiano(page, [keys[at]! + 1]);
    if (!atOnce && i === 0) await shot(page, 'call-3-wrong');
    await playWithVirtualPiano(page, [keys[at]!]);
    await expect.poll(() => call(page).then((c) => c.found)).toBe(i + 1);
    if (i === 0) await expect.poll(() => call(page).then((c) => c.first), 'the first note found is as right as the keys were').toBe(atOnce ? 'correct' : 'retried');
  }
  await expect.poll(() => call(page).then((c) => c.phase)).toBe('over');
}

test.describe('The birdwatcher (ft_1_83)', () => {
  test('ft_1_83.AC1 with their song taught they ask for three calls found by ear: one hunted for key by key does not count, those found are kept when the student leaves, and the third brings the offer of a part', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await openGame(page, '?device=virtual&actors=1&learn=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile, world = (await profiles.worldOf(id))!;
      await profiles.saveWorld(id, { ...world, helped: { birdwatcher: { rounds: 0, wellOn: new Date().toLocaleDateString('sv') } }, flags: [...world.flags, 'met-birdwatcher', 'birdwatcher-taught-said', 'known-birdwatcher'], met: { ...world.met, birdwatcher: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: ['birdwatcher-1'], tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
      window.__game.scene.stop('menu');
      window.__game.scene.start('knoll', {});
    });
    await waitForScene(page, 'knoll');
    await answerThem(page);
    await expect.poll(() => call(page), { timeout: 20_000 }).toMatchObject({ step: 'first', phase: 'play', found: 0, playing: 'asked' });
    await shot(page, 'call-2-sounds');

    // every note hunted for: the call is found all the same, and is none of theirs
    await find(page, false);
    expect(await call(page)).toMatchObject({ row: 0 });
    expect(await musician(page)).toBeNull();
    const { tune } = await call(page);
    await shot(page, 'call-4-not-counted');
    const next = async () => {
      await expect.poll(() => call(page).then((c) => c.playing), { timeout: 20_000 }).toBe('whole');
      await expect.poll(() => call(page).then((c) => c.heard), { timeout: 30_000 }).toBe(true);
      await playWithVirtualPiano(page, [60]);
    };
    await next();
    await expect.poll(() => call(page)).toMatchObject({ step: 'first', phase: 'play' });
    expect((await call(page)).tune).not.toBe(tune);
    await find(page, true);
    await expect.poll(() => musician(page)).toEqual({ rounds: 1 });
    await shot(page, 'call-5-one-found');

    // left between two calls nobody says anything, and the next visit goes on with the harder ones
    await page.keyboard.press('Escape');
    await waitForScene(page, 'knoll');
    expect(await talk(page)).toBeNull();
    await answerThem(page);
    for (const [step, n] of [['second', 2], ['third', 3]] as const) {
      await expect.poll(() => call(page)).toMatchObject({ step, phase: 'play' });
      await shot(page, `call-6-${step}`);
      await find(page, true);
      await expect.poll(async () => (await musician(page))?.rounds).toBe(n);
      if (n === 3) await shot(page, 'call-7-all-found');
      await next();
    }
    await waitForScene(page, 'knoll');
    await expect.poll(async () => (await talk(page))?.node ?? null).toBe('band-part');
    expect((await musician(page))?.provenOn).toBeDefined();
    await shot(page, 'call-8-part');
    expectNoErrors(errors);
  });
});
