// Covers ft_1_83.AC1: the accordionist, who heard the student's band, is won by the chords kept going under their dance.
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
  const label = () => pressOf(page, 'knoll', 'accordionist');
  await expect.poll(label).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'knoll', await label());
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
async function keepChords(page: Page): Promise<void> {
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

test.describe('The accordionist (ft_1_83)', () => {
  test('ft_1_83.AC1 with their waltz taught they ask for the chords under their dance: left it waits, kept three times they offer a part, and no thinned round is a play of it', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&actors=1&learn=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
      await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters: { sailor: { on: false } } } });
      // the accordionist was made well today, so its ailment is not what it talks of
      await profiles.saveWorld(id, { ...(await profiles.worldOf(id))!, helped: { accordionist: { rounds: 0, wellOn: new Date().toLocaleDateString('sv') } }, band: { musicians: { fisherman: { rounds: 3, provenOn: '1998-11-20', joinedOn: '1998-11-21', job: 'second' } }, evenings: { fisherman: { on: '1998-11-22', playedOn: '1998-11-22' } } } });
      window.__game.scene.stop('menu');
      window.__game.scene.start('knoll', {});
    });
    await waitForScene(page, 'knoll');
    await meet(page);
    expect(await talk(page)).toMatchObject({ node: 'hello' });
    await shot(page, 'dance-1-hello');
    for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
    await shot(page, 'dance-2-menu');
    // asked what they know and teach (ft_1_22.AC10), and left; then the waltz taught, and the next talk is of the band
    await choose(page, 1);
    for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
    await page.keyboard.press('Escape');
    await expect.poll(() => talk(page)).toBeNull();
    await expect.poll(async () => (await world(page)).flags).toContain('known-accordionist');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile, saved = (await profiles.worldOf(id))!;
      await profiles.saveWorld(id, { ...saved, flags: [...saved.flags, 'accordionist-taught-said'], met: { ...saved.met, accordionist: { ...saved.met.accordionist, taught: ['accordionist-1'] } } });
      window.__game.scene.stop('knoll');
      window.__game.scene.start('knoll', {});
    });
    await waitForScene(page, 'knoll');
    await meet(page);
    expect(await talk(page)).toMatchObject({ node: 'band-dance' });
    await choose(page, 1);
    await sayOn(page);
    await expect.poll(() => playing(page)).not.toBeNull();
    await page.waitForTimeout(4000);
    await shot(page, 'dance-3-first');
    // left before the end nobody says anything, and nothing is counted
    await page.keyboard.press('Escape');
    await expect.poll(() => playing(page)).toBeNull();
    expect((await world(page)).band?.musicians).not.toHaveProperty('accordionist');

    for (const round of [1, 2, 3]) {
      await expect.poll(async () => (await playing(page)) ?? (await talk(page))?.node ?? null).toBe(round === 1 ? null : 'band-more');
      if (round === 1) {
        await meet(page);
        expect(await talk(page)).toMatchObject({ node: 'band-dance' });
      }
      await choose(page, 1);
      await sayOn(page);
      await expect.poll(() => playing(page)).not.toBeNull();
      const kept = keepChords(page);
      await page.waitForTimeout(8000);
      await shot(page, `dance-4-round-${round}`);
      await kept;
      await expect.poll(async () => (await playing(page))?.round, { timeout: 15_000 }).toBe(2);
      const { rounds } = (await playing(page))!, bars = round === 3 ? 16 : 8;
      expect(rounds).toEqual([0, 1].map(() => ({ right: bars * round, of: bars * round })));
      await page.waitForTimeout(2500);
      if (round === 3) await shot(page, 'dance-5-count');
      await page.keyboard.press('Space');
      await expect.poll(async () => (await talk(page))?.node ?? null, { timeout: 15_000 }).toBe(round === 3 ? 'band-part' : 'band-more');
      await shot(page, `dance-6-after-${round}`);
      await expect.poll(async () => (await world(page)).band?.musicians.accordionist).toMatchObject({ rounds: round });
    }
    // the rounds were never logged as plays of the part itself
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.profile.practice.bars.filter((b: { pieceId: string }) => b.pieceId.startsWith('dear-augustin')))).toEqual([]);
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.progress.totalXp)).toBe(144);
    expectNoErrors(errors);
  });
});
