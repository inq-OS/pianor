// Covers ft_1_83.AC1: the fiddler is won by a second voice held against their tune.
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

type Note = { tick: number; midi: number };
type Knoll = { talkState: { node: string; showing: string } | null; evening: { studentPhrase: { ppq: number; tempoMap: { bpm: number }[]; bars: unknown[]; notes: Note[] } | null; view: { round: number; rounds: { right: number; of: number }[]; startMs: number[]; percent: number } } | null };
const talk = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as Knoll).talkState);
const playing = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as Knoll).evening?.view ?? null);
const world = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id))!;
});

async function meet(page: Page): Promise<void> {
  await expect.poll(() => pressOf(page, 'knoll', 'fiddler')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'knoll', await pressOf(page, 'knoll', 'fiddler'));
  await expect.poll(() => talk(page)).not.toBeNull();
}

/** Press Space until the talk shows its choices, pick one, and press on until the talk is over. */
async function choose(page: Page, choice: number): Promise<void> {
  for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
  await page.keyboard.press(String(choice));
}
async function sayOn(page: Page): Promise<void> {
  for (let i = 0; i < 12 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
}

/** Every note asked at its time on the band's clock, twice through. */
async function holdVoice(page: Page): Promise<void> {
  await expect.poll(async () => (await playing(page))?.startMs.length ?? 0, { timeout: 15_000 }).toBe(2);
  await page.evaluate(() => new Promise<void>((done) => {
    const { keyboard, audio } = window.__game.registry.get('context') as unknown as { keyboard: { notes: { emit(e: object): void } }; audio: { clock: { nowMs(): number } } };
    const { view, studentPhrase: chart } = (window.__game.scene.getScene('knoll') as unknown as Knoll).evening!;
    const perTick = 60_000 / ((chart!.tempoMap[0]!.bpm * view.percent) / 100) / chart!.ppq;
    const left = view.startMs.flatMap((at) => chart!.notes.map((n) => ({ at: at + n.tick * perTick, midi: n.midi })));
    const step = () => {
      while (left.length > 0 && left[0]!.at <= audio.clock.nowMs()) {
        const { at, midi } = left.shift()!;
        keyboard.notes.emit({ kind: 'on', midi, velocity: 80, timeMs: at });
        keyboard.notes.emit({ kind: 'off', midi, velocity: 0, timeMs: at + 80 });
      }
      if (left.length === 0) done();
      else setTimeout(step, 10);
    };
    step();
  }));
}

test.describe('The fiddler (ft_1_83)', () => {
  test('ft_1_83.AC1 with their song taught they ask for the second voice under their tune: let go by it falls apart and is offered again, held three times they offer a part, and no round is a play of it', async ({ page }) => {
    test.setTimeout(300_000);
    const errors = await openGame(page, '?device=virtual&actors=1&learn=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile, world = (await profiles.worldOf(id))!;
      await profiles.saveWorld(id, { ...world, helped: { fiddler: { rounds: 0, wellOn: new Date().toLocaleDateString('sv') } }, flags: [...world.flags, 'met-fiddler', 'fiddler-taught-said', 'known-fiddler'], met: { ...world.met, fiddler: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: ['fiddler-1'], tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
      window.__game.scene.stop('menu');
      window.__game.scene.start('knoll', {});
    });
    await waitForScene(page, 'knoll');
    await meet(page);
    expect(await talk(page)).toMatchObject({ node: 'band-duet' });
    await shot(page, 'duet-1-asks');
    await choose(page, 1);
    await sayOn(page);

    // nothing of it played, twice through: the fiddle was alone, and it is asked again at once
    await expect.poll(() => playing(page)).not.toBeNull();
    await expect.poll(async () => (await playing(page))?.rounds.length ?? 0, { timeout: 120_000 }).toBe(2);
    await page.waitForTimeout(2500);
    await shot(page, 'duet-1-lost');
    await page.keyboard.press('Space');
    await expect.poll(async () => (await talk(page))?.node ?? null, { timeout: 15_000 }).toBe('band-apart');
    expect((await world(page)).band?.musicians ?? {}).not.toHaveProperty('fiddler');

    for (const round of [1, 2, 3]) {
      await choose(page, 1);
      await sayOn(page);
      await expect.poll(() => playing(page)).not.toBeNull();
      const held = holdVoice(page);
      await page.waitForTimeout(6000);
      await shot(page, `duet-2-round-${round}`);
      await held;
      await expect.poll(async () => (await playing(page))?.round, { timeout: 15_000 }).toBe(2);
      const { rounds } = (await playing(page))!;
      for (const { right, of } of rounds) expect(right).toBe(of);
      await page.waitForTimeout(2500);
      if (round === 3) await shot(page, 'duet-3-count');
      await page.keyboard.press('Space');
      await expect.poll(async () => (await talk(page))?.node ?? null, { timeout: 15_000 }).toBe(round === 3 ? 'band-part' : 'band-more');
      await expect.poll(async () => (await world(page)).band?.musicians.fiddler).toMatchObject({ rounds: round });
      if (round < 3) expect((await world(page)).band?.musicians.fiddler?.provenOn).toBeUndefined();
    }
    await shot(page, 'duet-4-part');
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.profile.practice.bars.filter((b: { pieceId: string }) => b.pieceId.startsWith('washerwomens-branle')))).toEqual([]);
    expectNoErrors(errors);
  });
});
