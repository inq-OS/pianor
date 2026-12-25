// Covers ft_1_83.AC1: the oak spirit asks for an old tune from memory, a line read first and then played with its notes gone, before offering a part.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, pressOf, sceneButton, waitForScene } from './helpers';

const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

const SCENE = 'memory';
interface Old {
  phase: string; reading: boolean; sounds: string; step: { id: string }; round: { written: { notes: { midi: number }[] }; missing: number[] };
  askedNow: number[]; missing: number[]; tally: { right: number; of: number }; counts(): boolean; listenAlong: { isPlaying: boolean } | null; ended: { row: number } | null;
  session: { staffView: { hidden: Set<number> } };
}
const old = (page: Page) => page.evaluate((key) => {
  const s = window.__game.scene.getScene(key) as unknown as Old;
  return {
    phase: s.phase, reading: s.reading, step: s.step.id, asked: s.askedNow[0] ?? null, midi: s.round.written.notes[s.askedNow[0] ?? -1]?.midi ?? null,
    gone: s.missing.length, hidden: s.session.staffView.hidden.size, all: s.round.missing.length, ...s.tally, counts: s.counts(),
    playing: s.listenAlong?.isPlaying === true ? s.sounds : null, row: s.ended?.row ?? null,
  };
}, SCENE);
const talk = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { talkState: { node: string; showing: string } | null }).talkState);
const musician = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id))!.band?.musicians.puuvaim ?? null;
});
const press = (page: Page, key: number) => page.evaluate((midi) => { window.__virtualDevice!.press(midi, 60); window.__virtualDevice!.release(midi); }, key);

/** Speak to the oak spirit in its tree, and go with what it asks. */
async function answerIt(page: Page): Promise<void> {
  await expect.poll(() => pressOf(page, 'knoll', 'puuvaim')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'knoll', await pressOf(page, 'knoll', 'puuvaim'));
  await expect.poll(() => talk(page)).toMatchObject({ node: 'band-memory' });
  await shot(page, 'memory-1-asks');
  for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
  await page.keyboard.press('1');
  for (let i = 0; i < 12 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
  await waitForScene(page, SCENE);
}

/** Play the notes asked until `done`; `wrong` says for which of them a wrong key comes first. */
async function play(page: Page, done: (now: Awaited<ReturnType<typeof old>>) => boolean, wrong: (n: number) => boolean = () => false, name?: string): Promise<void> {
  for (let n = 0; ;) {
    const now = await old(page);
    if (done(now)) break;
    if (now.midi === null) { await page.waitForTimeout(50); continue; }
    if (wrong(n)) await press(page, now.midi + 1);
    if (name && n === 5) await shot(page, name);
    await press(page, now.midi);
    await expect.poll(() => old(page).then((c) => done(c) || c.asked !== now.asked)).toBe(true);
    n += 1;
  }
}
/** Read the line, then play it from memory. */
async function playThrough(page: Page, wrong?: (n: number) => boolean, name?: string): Promise<void> {
  await expect.poll(() => old(page).then((c) => c.playing), { timeout: 20_000 }).toBe('asked');
  expect(await old(page)).toMatchObject({ reading: true, gone: 0, hidden: 0 });
  if (name) await shot(page, `${name}-reads`);
  await play(page, (c) => !c.reading);
  const now = await old(page);
  expect(now.gone).toBe(now.all);
  expect(now.hidden).toBeGreaterThanOrEqual(now.all);
  expect(now.playing).toBeNull();
  if (name) await shot(page, `${name}-gone`);
  await play(page, (c) => c.phase === 'over', wrong, name && `${name}-half`);
}

test.describe('The oak spirit (ft_1_83)', () => {
  test('ft_1_83.AC1 with its song taught it asks for an old tune from memory: with wrong keys on every note it does not count, else it does, and the third time brings the offer of a part', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await openGame(page, '?device=virtual&actors=1&learn=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile, world = (await profiles.worldOf(id))!;
      await profiles.saveWorld(id, { ...world, flags: [...world.flags, 'met-puuvaim', 'puuvaim-taught-said', 'known-puuvaim'], met: { ...world.met, puuvaim: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: ['both-hands'], tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
      window.__game.scene.stop('menu');
      window.__game.scene.start('knoll', {});
    });
    await waitForScene(page, 'knoll');
    await answerIt(page);
    // forgotten in the middle, the line is read again, and all of it is gone once more after that
    await expect.poll(() => old(page).then((c) => c.playing), { timeout: 20_000 }).toBe('asked');
    await play(page, (c) => !c.reading);
    await press(page, (await old(page)).midi!);
    await expect.poll(async () => { const c = await old(page); return c.all - c.gone; }).toBe(1);
    await clickButton(page, SCENE, await sceneButton(page, SCENE, 'Listen to the old tune'));
    await playThrough(page, () => true, 'memory-2-first');
    expect(await old(page)).toMatchObject({ step: 'first', right: 0, counts: false, row: 0 });
    expect(await musician(page)).toBeNull();
    await shot(page, 'memory-3-not-counted');
    const next = async () => {
      await expect.poll(() => old(page).then((c) => c.playing), { timeout: 20_000 }).toBe('whole');
      await page.keyboard.press('Escape');
    };
    await next();
    await waitForScene(page, 'knoll');
    expect(await talk(page)).toBeNull();
    for (const [step, n] of [['first', 1], ['second', 2], ['third', 3]] as const) {
      await answerIt(page);
      expect(await old(page)).toMatchObject({ step, phase: 'play', reading: true });
      await playThrough(page, (i) => i === 2, `memory-4-${step}`);
      const now = await old(page);
      expect(now.counts).toBe(true);
      expect(now.right).toBeLessThanOrEqual(now.of);
      await expect.poll(async () => (await musician(page))?.rounds).toBe(n);
      if (n === 3) await shot(page, 'memory-5-all');
      await next();
      await waitForScene(page, 'knoll');
      if (n < 3) expect(await talk(page)).toBeNull();
    }
    await expect.poll(async () => (await talk(page))?.node ?? null).toBe('band-part');
    expect((await musician(page))?.provenOn).toBeDefined();
    await shot(page, 'memory-6-part');
    expectNoErrors(errors);
  });
});
