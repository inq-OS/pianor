// Covers ft_1_87.AC4 to AC7: the ember passed round the fire on the knoll, reached from the menu by a press on the fire, played
// to its end with a wrong key on the way, its round kept and paid; left early; and gone round without the student.
import { type Page } from '@playwright/test';
import { EMBER_RULES } from '../../src/core/ember/game';
import { FASTER } from '../../src/core/turns';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, menuButton, openGame, sceneButton, waitForScene } from './helpers';

interface Ember { phase: 'ready' | 'round' | 'over'; step: string; round: number; bar: number; bpm: number; glow: number; clean: boolean[]; mine: boolean; fact: string | null; done: boolean }
interface Knoll {
  turnsState: Ember | null;
  exchange: {
    studentPhrase: { notes: { midi: number; tick: number }[]; bars: { endTick: number }[] } | null;
    transport: { startedAtMs: number; timeOfTick(tick: number): number | null; tickAt(ms: number): number | null; follow(tick: number, atMs: number): void } | null;
    hold(): void; goOn(): void;
  } | null;
  talkState: { showing: string; node: string } | null;
  lookingAt: string | null;
  chooseTug(o: string): boolean;
}
const KNOLL = 'knoll';
/** The end of a round in ticks: eight bars; the end together is three. */
const ROUND = 8 * 1920, END = 3 * 1920;
const state = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).turnsState, KNOLL);
const rounds = (page: Page) => page.evaluate(() => (window.__game.registry.get('context').profiles.profile.rounds ?? []) as { kind: string; step: string; of: number; right: number; wrong: number; counted: boolean; left?: boolean; by?: string; xp?: number }[]);

/** The student's own way: the menu, the room, its door, the map of Keri, the knoll; then the fire pressed and the ember taken. */
async function openEmber(page: Page, done: readonly string[] = []): Promise<void> {
  await page.evaluate(async (steps) => {
    const { profiles } = window.__game.registry.get('context');
    const world = await profiles.worldOf(profiles.profile.id), today = new Date().toLocaleDateString('sv');
    const met = { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } };
    await profiles.saveWorld(profiles.profile.id, {
      ...world, flags: ['met-puuvaim', 'known-puuvaim', 'met-fisherman', 'known-fisherman'], met: { puuvaim: met, fisherman: met },
      helped: { puuvaim: { rounds: 0, wellOn: today }, fisherman: { rounds: 0, wellOn: today } },
    });
    for (const step of steps) await profiles.logRound({ kind: 'pass-the-ember', step, of: 7, right: 7, wrong: 0, counted: true });
  }, done);
  await clickButton(page, 'menu', await menuButton(page, 'Back'));
  await waitForScene(page, 'profile');
  await expect.poll(() => sceneButton(page, 'profile', 'Door')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
  await waitForScene(page, 'keriMap');
  await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', 'Grassy knoll'));
  await waitForScene(page, KNOLL);
  const talk = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).talkState, KNOLL);
  await expect.poll(() => sceneButton(page, KNOLL, 'Fire place')).toBeGreaterThanOrEqual(0);
  await page.waitForTimeout(500);
  await clickButton(page, KNOLL, await sceneButton(page, KNOLL, 'Fire place'));
  await expect.poll(async () => (await talk())?.node).toBe('ask');
  const choose = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).chooseTug('ember'), KNOLL);
  for (let i = 0; i < 12 && (await talk())?.node !== 'pass'; i++) if (!(await choose())) await page.keyboard.press('Space');
  for (let i = 0; i < 6 && (await talk()) !== null; i++) await page.keyboard.press('Space');
  await expect.poll(() => state(page)).toMatchObject({ phase: 'ready' });
}

/**
 * Every key on its beat, up to `count` keys, a wrong key before the one at `wrongAt`. The time between the keys is not waited
 * for: the round's own clock is put just before the next one, so a game of some minutes is played in seconds.
 */
const playOnTime = (page: Page, count = 1e9, wrongAt = -1) => page.evaluate(({ k, count, wrongAt, ROUND, END, LAST }) => new Promise<number>((done) => {
  const clock = window.__game.registry.get('context').audio.clock;
  const press = (m: number) => { window.__virtualDevice!.press(m, 80); window.__virtualDevice!.release(m); };
  let played = 0, last = '';
  const step = () => {
    const scene = window.__game.scene.getScene(k) as unknown as Knoll, game = scene.exchange, now = clock.nowMs();
    if (!game || scene.turnsState?.phase === 'over' || played >= count) return done(played);
    const { studentPhrase: phrase, transport } = game, tick = transport?.tickAt(now) ?? null;
    if (scene.turnsState?.phase === 'ready') press(40);
    else if (transport && tick !== null && tick >= 0) {
      const next = phrase?.notes[0], id = next ? `${scene.turnsState!.round}:${next.tick}` : '';
      if (next && id !== last) {
        if (tick < next.tick - 40) transport.follow(next.tick - 20, now);
        else if (tick >= next.tick) {
          last = id;
          if (played === wrongAt) press(next.midi + 1);
          press(next.midi);
          played += 1;
        }
      } else if (!next) {
        const end = scene.turnsState!.round === LAST ? END : ROUND;
        if (tick < end - 700) transport.follow(end - 600, now);
      }
    }
    setTimeout(step, 4);
  };
  step();
}), { k: KNOLL, count, wrongAt, ROUND, END, LAST: EMBER_RULES.rounds });

/** Nobody plays: the round's clock is put half a bar before its end. */
const toEndOfRound = (page: Page) => page.evaluate(({ k, tick }) => {
  (window.__game.scene.getScene(k) as unknown as Knoll).exchange!.transport!.follow(tick, window.__game.registry.get('context').audio.clock.nowMs());
}, { k: KNOLL, tick: ROUND - 960 });

test.describe('pass the ember (ft_1_87)', () => {
  test('ft_1_87.AC4 ft_1_87.AC5 from the menu to the fire, the ember passed round to the end: a wrong key costs its round the coin, clean rounds go faster, and the game is kept and pays', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openEmber(page);
    expect(await state(page)).toMatchObject({ step: 'whole', bpm: EMBER_RULES.pace, glow: EMBER_RULES.glow.first });
    const played = await playOnTime(page, 1e9, 2);
    await expect.poll(async () => (await state(page))?.fact ?? null).toBe('6/7');
    expect(await state(page)).toMatchObject({ clean: [false, true, true, true, true, true, true], glow: EMBER_RULES.glow.most });
    expect((await state(page))!.bpm).toBeCloseTo(EMBER_RULES.pace * FASTER ** 5, 3);
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'pass-the-ember', step: 'whole', of: 7, right: 6, wrong: 1, counted: true, xp: played - 1 });
    expectNoErrors(errors);
  });

  test('ft_1_87.AC6 left with Esc the notes played are paid, nothing counts, and Kiur at the door begins the round again', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openEmber(page);
    expect(await playOnTime(page, 3)).toBe(3);
    await page.evaluate((k) => {
      const game = (window.__game.scene.getScene(k) as unknown as Knoll).exchange!;
      game.hold();
      window.__virtualDevice!.press(60, 80);
      window.__virtualDevice!.release(60);
      game.goOn();
    }, KNOLL);
    expect(await state(page)).toMatchObject({ phase: 'round', round: 0, bar: 0, clean: [] });
    // begun again, one note played and the round gone by: the three before the visit are what is paid
    expect(await playOnTime(page, 1)).toBe(1);
    await toEndOfRound(page);
    await expect.poll(async () => (await state(page))!.round, { timeout: 10_000 }).toBe(1);
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'pass-the-ember', of: 1, right: 0, counted: false, left: true, xp: 3 });
    expectNoErrors(errors);
  });

  test('ft_1_87.AC7 the clock waits for nobody: with no key pressed the ember dims and the next round comes on time', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openEmber(page, ['whole', 'own']);
    expect((await state(page))!.step).toBe('by-ear');
    await page.evaluate(() => { window.__virtualDevice!.press(40, 80); window.__virtualDevice!.release(40); });
    await expect.poll(async () => (await state(page))?.phase).toBe('round');
    // not in the bar counted in, then near the round's end
    await expect.poll(async () => (await state(page))!.glow, { timeout: 20_000 }).toBe(EMBER_RULES.glow.least);
    await toEndOfRound(page);
    await expect.poll(async () => (await state(page))!.round, { timeout: 10_000 }).toBe(1);
    expect(await state(page)).toMatchObject({ clean: [false], bpm: EMBER_RULES.pace, fact: null });
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ step: 'by-ear', of: 1, right: 0, counted: false, left: true });
    expectNoErrors(errors);
  });
});
