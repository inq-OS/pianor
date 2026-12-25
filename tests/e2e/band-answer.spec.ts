// Covers ft_1_83.AC1: the traveler asks for answers to the questions of the guitar, each made up by the student, before offering a part.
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

const SCENE = 'answer';
interface Asked {
  phase: string; sounds: string; step: { id: string }; round: { written: { notes: { midi: number }[] }; missing: number[] }; missing: number[];
  counts(): boolean; rightMidis(): number[]; chartOf(sounds: 'whole'): { notes: { midi: number }[] };
  listenAlong: { isPlaying: boolean } | null; playedOn: string | null; ended: { row: number } | null;
}
const asked = (page: Page) => page.evaluate((key) => {
  const s = window.__game.scene.getScene(key) as unknown as Asked;
  return {
    phase: s.phase, step: s.step.id, left: s.missing.length, all: s.round.missing.length, right: s.rightMidis(), counts: s.counts(),
    answer: s.chartOf('whole').notes.slice(-s.round.missing.length).map((n) => n.midi), on: s.playedOn, playing: s.listenAlong?.isPlaying === true ? s.sounds : null, row: s.ended?.row ?? null,
  };
}, SCENE);
const talk = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { talkState: { node: string; showing: string } | null }).talkState);
const musician = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id))!.band?.musicians.traveller ?? null;
});
const press = (page: Page, key: number) => page.evaluate((midi) => { window.__virtualDevice!.press(midi, 60); window.__virtualDevice!.release(midi); }, key);

/** Speak to the traveler, and go with what they ask. */
async function goAlong(page: Page, name?: string): Promise<void> {
  await expect.poll(() => pressOf(page, 'knoll', 'traveller')).toBeGreaterThanOrEqual(0);
  if (name) await shot(page, `${name}-there`);
  await clickButton(page, 'knoll', await pressOf(page, 'knoll', 'traveller'));
  await expect.poll(() => talk(page)).toMatchObject({ node: 'band-answer' });
  if (name) await shot(page, `${name}-asks`);
  for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
  await page.keyboard.press('1');
  for (let i = 0; i < 12 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
  await waitForScene(page, SCENE);
}

/** Make up an answer, each note one of those right there, high and low in turn; `wrong` puts a wrong key first. Gives the keys played. */
async function answer(page: Page, wrong: boolean, name?: string): Promise<number[]> {
  await expect.poll(() => asked(page).then((c) => c.playing), { timeout: 20_000 }).toBe('asked');
  if (name) await shot(page, `${name}-question`);
  // a key played along only ends the listening: nearly every key would be right
  const { left } = await asked(page);
  await press(page, 60);
  await expect.poll(() => asked(page).then((c) => c.playing)).toBeNull();
  expect((await asked(page)).left).toBe(left);
  const played: number[] = [];
  for (let now = await asked(page); now.phase === 'play'; now = await asked(page)) {
    const own = now.right[played.length % 2 === 0 ? now.right.length - 1 : 0]!;
    if (wrong && played.length === 1) {
      await press(page, 61);
      if (name) await shot(page, `${name}-outside`);
    }
    await press(page, own);
    played.push(own);
    await expect.poll(() => asked(page).then((c) => c.phase === 'over' || c.left < now.left)).toBe(true);
    if (name && played.length === 2) await shot(page, `${name}-half`);
  }
  return played;
}

test.describe('The traveler (ft_1_83)', () => {
  test('ft_1_83.AC1 with their song taught they ask for answers: one with a wrong key does not count, else whatever was made up does, and the third brings the offer of a part', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await openGame(page, '?device=virtual&actors=1&learn=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile, world = (await profiles.worldOf(id))!;
      await profiles.saveWorld(id, { ...world, flags: [...world.flags, 'met-traveller', 'traveller-taught-said', 'known-traveller'], met: { ...world.met, traveller: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: ['traveller-1'], tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
      window.__game.scene.stop('menu');
      window.__game.scene.start('knoll', {});
    });
    await waitForScene(page, 'knoll');
    const over = async () => {
      await expect.poll(() => asked(page).then((c) => c.playing), { timeout: 20_000 }).toBe('whole');
      await page.keyboard.press('Escape');
      await waitForScene(page, 'knoll');
    };
    await goAlong(page, 'answer-1');
    await answer(page, true, 'answer-2');
    expect(await asked(page)).toMatchObject({ step: 'first', counts: false, row: 0 });
    expect(await musician(page)).toBeNull();
    await over();
    expect(await talk(page)).toBeNull();
    for (const [step, n] of [['first', 1], ['second', 2], ['third', 3]] as const) {
      await goAlong(page);
      expect(await asked(page)).toMatchObject({ step, phase: 'play' });
      const played = await answer(page, false, `answer-3-${step}`);
      expect(await asked(page)).toMatchObject({ counts: true, answer: played });
      await expect.poll(async () => (await musician(page))?.rounds).toBe(n);
      if (n === 3) await shot(page, 'answer-4-all');
      await over();
      if (n < 3) expect(await talk(page)).toBeNull();
    }
    await expect.poll(async () => (await talk(page))?.node ?? null).toBe('band-part');
    expect((await musician(page))?.provenOn).toBeDefined();
    await shot(page, 'answer-5-part');
    expectNoErrors(errors);
  });
});
