// Covers ft_1_83.AC1: from the menu to the first musician of the student's band. The fisherman asks for a beat, shows his part,
// and once it is played clean on a later day he joins.
import { type Page } from '@playwright/test';
import { pickNext } from './exchanges';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, expectNoErrors, menuButton, openGame, playAtPace, playWithVirtualPiano, sceneButton, waitForScene, type PageErrors } from './helpers';

const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

const PART = 'up-she-rises-second';
type Talk = { node: string; showing: string } | null;
const talk = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { talkState: Talk }).talkState);
const band = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id))?.band?.musicians.fisherman ?? null;
});

/** A student who has learned the fisherman's song, on the way from the menu to the knoll: the room, its door, the map. */
async function walkToKnoll(page: Page, lang: 'en' | 'et' = 'en'): Promise<PageErrors> {
  const errors = await openGame(page, '?device=virtual&actors=1&learn=1', lang);
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
    const world = await profiles.worldOf(id);
    // nobody is unwell, so his talk is of nothing else
    await profiles.updateLearnSettings({ modes: false, transpose: false, ending: false });
    await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters: { sailor: { on: false } } } });
    await profiles.saveWorld(id, { ...world!, flags: ['met-fisherman', 'known-fisherman', 'fisherman-taught-said'], met: { fisherman: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: ['fisherman-1'], tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
  });
  if (lang === 'et') {
    await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('knoll', {}); });
  } else {
    await clickButton(page, 'menu', await menuButton(page, 'Back'));
    await waitForScene(page, 'profile');
    await expect.poll(() => sceneButton(page, 'profile', 'Door')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
    await waitForScene(page, 'keriMap');
    await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', 'Grassy knoll'));
  }
  await waitForScene(page, 'knoll');
  return errors;
}

/** Opens his talk by a press on him, once he stands there. */
async function meet(page: Page, name = 'Fisherman'): Promise<void> {
  await expect.poll(() => sceneButton(page, 'knoll', name)).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'knoll', await sceneButton(page, 'knoll', name));
  await expect.poll(() => talk(page)).not.toBeNull();
}

/** Press Space until the talk shows its choices, pick one, and press on until it opens `scene`. */
async function choose(page: Page, choice: number, scene: string): Promise<void> {
  for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
  await page.keyboard.press(String(choice));
  for (let i = 0; i < 12 && (await talk(page).catch(() => null)) !== null; i++) await page.keyboard.press('Space');
  await waitForScene(page, scene);
}

const haul = (page: Page) => page.evaluate(() => {
  const { phase, ask, round, judged } = window.__game.scene.getScene('steady') as unknown as { phase: string; ask: { rounds: number; well: boolean }; judged: { type: string; verdict?: string; midi?: number; timeMs?: number }[]; round: { piece: string; tune: { notes: { midi: number; tick: number }[] } } };
  // a haul that does not end tells which key was lost: how many were notes of the tune, and those that were not
  const keys = judged.filter((e) => e.type === 'NoteJudged'), right = keys.filter((e) => e.verdict === 'correct').length;
  const wrong = keys.filter((e) => e.verdict === 'wrong').map(({ midi, timeMs }) => ({ midi, timeMs }));
  return { phase, rounds: ask.rounds, well: ask.well, right, wrong, piece: round.piece, tune: round.tune.notes.map(({ midi, tick }) => ({ midi, tick })) };
});

/** The notes of the piece on the practice screen, in their order. */
const pieceKeys = (page: Page) => page.evaluate((id) => window.__game.registry.get('context').pieces.find(id)!.chart.notes.map((n: { midi: number }) => n.midi), PART);
const barKeys = (page: Page, bar: number) => page.evaluate(({ id, at }) => window.__game.registry.get('context').pieces.find(id)!.chart.notes.filter((n: { bar: number }) => n.bar === at).map((n: { midi: number }) => n.midi), { id: PART, at: bar });
const learnedLongAgo = (page: Page) => page.evaluate((id) => window.__game.registry.get('context').profiles.saveLearnProgress(id, { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-20', learnedAt: '1998-11-20T10:00:00.000Z' }), PART);

/** The day agreed for his evening, and the day it was played, as saved. */
const eveningOf = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id))?.band?.evenings?.fisherman ?? null;
});
/** The band's view now: null while none is open. */
const playing = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { evening: { view: { round: number; rounds: { right: number; of: number }[]; startMs: number[]; percent: number } } | null }).evening?.view ?? null);
const visit = async (page: Page, evenings?: { on: string }) => {
  await page.evaluate(async (asked) => {
    const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
    await profiles.saveWorld(id, { ...(await profiles.worldOf(id))!, band: { musicians: { fisherman: { rounds: 3, provenOn: '1998-11-20', joinedOn: '1998-11-21', job: 'second' } }, ...(asked ? { evenings: { fisherman: asked } } : {}) } });
    window.__game.scene.stop('knoll');
    window.__game.scene.start('knoll', {});
  }, evenings);
  await waitForScene(page, 'knoll');
  await meet(page);
};
/** Every note of the student's part at its time on the band's clock, in both rounds; `skip` leaves out so many from the start. */
const playAlong = async (page: Page, skip = 0) => {
  await expect.poll(async () => (await playing(page))?.startMs.length ?? 0, { timeout: 15_000 }).toBe(2);
  await page.evaluate(({ id, from }) => new Promise<void>((done) => {
    const { keyboard, audio, pieces } = window.__game.registry.get('context') as unknown as { keyboard: { notes: { emit(e: object): void } }; audio: { clock: { nowMs(): number } }; pieces: { find(id: string): { chart: { ppq: number; tempoMap: { bpm: number }[]; notes: { tick: number; midi: number }[] } } } };
    const { view } = (window.__game.scene.getScene('knoll') as unknown as { evening: { view: { startMs: number[]; percent: number } } }).evening, { chart } = pieces.find(id);
    const perTick = 60_000 / ((chart.tempoMap[0]!.bpm * view.percent) / 100) / chart.ppq;
    const left = view.startMs.flatMap((at) => chart.notes.map((n) => ({ at: at + n.tick * perTick, midi: n.midi }))).slice(from);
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
  }), { id: PART, from: skip });
};

test.describe('The first musician of the band (ft_1_83)', () => {
  test('ft_1_83.AC1 the fisherman asks for his beat, offers his part once it holds, and leaving Learn comes back to him', async ({ page }) => {
    test.slow();
    const errors = await walkToKnoll(page);
    expect(await band(page)).toBeNull();
    await page.evaluate(() => window.__game.registry.get('context').profiles.saveSteady({ cleared: ['beats'], row: 2, rowOf: 'waits', rounds: 5 }));
    await meet(page);
    expect(await talk(page)).toMatchObject({ node: 'band-beat' });
    await shot(page, 'band-1-asks-beat');
    await choose(page, 1, 'steady');
    for (const done of [1, 2, 3]) {
      await expect.poll(() => haul(page)).toMatchObject({ phase: 'play', rounds: done - 1, piece: 'up-she-rises-bass' });
      if (done !== 2) await shot(page, `band-2-haul-${done}`);
      const { tune } = await haul(page);
      await playAtPace(page, tune, 400);
      await expect.poll(() => haul(page)).toMatchObject({ phase: 'over', rounds: done, well: done === 3, right: tune.length, wrong: [] });
      if (done === 3) await shot(page, 'band-3-hauled');
      await clickButton(page, 'steady', await sceneButton(page, 'steady', 'Next round (or any key)'));
    }
    // back by itself, and he goes on at once
    await waitForScene(page, 'knoll');
    await expect.poll(async () => (await talk(page))?.node).toBe('band-part');
    expect(await band(page)).toMatchObject({ rounds: 3, provenOn: expect.any(String) });
    await shot(page, 'band-4-offers-part');
    await choose(page, 1, 'practice');
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { fullChart: { id: string } }).fullChart.id)).toBe(PART);
    await shot(page, 'band-5-learns');
    // the first bar played and the rest left: he keeps the place, and going on asks nothing more
    await playWithVirtualPiano(page, await barKeys(page, 0));
    await clickToolbar(page, 'back');
    await waitForScene(page, 'knoll');
    await expect.poll(async () => (await talk(page))?.node).toBe('band-begun');
    // the student's own row of the steady beat, on a step his bass cannot ask, is as it was
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.steadyProgress)).toMatchObject({ cleared: ['beats'], row: 2, rowOf: 'waits' });
    await shot(page, 'band-5b-begun');
    await choose(page, 1, 'practice');
    expect(await page.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key))).not.toContain('learnResume');
    // one run from learned, then played: he says at once that it rests until another day
    await page.evaluate(async (id) => {
      const { plan } = (window.__game.scene.getScene('practice') as unknown as { learn: { plan: { runs: number }[] } }).learn, { profiles } = window.__game.registry.get('context');
      await profiles.saveLearnProgress(id, { ...profiles.learnProgressOf(id), step: plan.length - 1, wholeStreak: plan.at(-1)!.runs - 1, recall: false, confirm: false, bpm: [100] });
      window.__game.scene.stop('practice');
      window.__game.scene.start('knoll', {});
    }, PART);
    await waitForScene(page, 'knoll');
    await meet(page);
    await choose(page, 1, 'practice');
    await playAtPace(page, await page.evaluate((id) => window.__game.registry.get('context').pieces.find(id)!.chart.notes.map(({ midi, tick }: { midi: number; tick: number }) => ({ midi, tick })), PART), 600);
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { learnedGoOn: unknown }).learnedGoOn !== null), { timeout: 10_000 }).toBe(true);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'knoll');
    await expect.poll(async () => (await talk(page))?.node).toBe('band-waits');
    await shot(page, 'band-5c-waits');
    expect(await band(page)).not.toHaveProperty('joinedOn');
    expectNoErrors(errors);
  });

  test('ft_1_83.AC1 he hears the part he taught on another day: with a wrong key he asks again, clean he joins and stays', async ({ page }) => {
    const errors = await walkToKnoll(page);
    await learnedLongAgo(page);
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
      await profiles.saveWorld(id, { ...(await profiles.worldOf(id))!, band: { musicians: { fisherman: { rounds: 3, provenOn: '1998-11-20' } } } });
      window.__game.scene.stop('knoll');
      window.__game.scene.start('knoll', {});
    });
    await waitForScene(page, 'knoll');
    await meet(page);
    expect(await talk(page)).toMatchObject({ node: 'band-play' });
    await shot(page, 'band-6-wants-to-hear');
    await choose(page, 1, 'practice');
    const keys = await pieceKeys(page);
    await shot(page, 'band-7-plays');
    await playWithVirtualPiano(page, [keys[0]! + 1, ...keys]);
    await waitForScene(page, 'knoll');
    await expect.poll(async () => (await talk(page))?.node).toBe('band-again');
    await shot(page, 'band-8-again');
    // practice first: the part opens as any learned piece, and leaving it comes back to him
    await choose(page, 2, 'practice');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'knoll');
    await expect.poll(async () => (await talk(page))?.node).toBe('band-play');
    await choose(page, 1, 'practice');
    await playWithVirtualPiano(page, keys);
    await waitForScene(page, 'knoll');
    await expect.poll(async () => (await talk(page))?.node).toBe('band-joins');
    await shot(page, 'band-9-joins');
    await expect.poll(() => band(page)).toMatchObject({ job: 'second', joinedOn: expect.any(String) });
    // he says it once, and is of the band from then on
    for (let i = 0; i < 12 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
    // ft_1_22.AC24: heard out it is asked what comes now
    await pickNext(page, 'Leave');
    await meet(page);
    expect((await talk(page))?.node).toBe('evening-asks');
    expectNoErrors(errors);
  });

  test('ft_1_83.AC4 he asks the band to his fire some days on: tried before, played on the knoll by night, and left it waits', async ({ page }) => {
    test.slow();
    const errors = await walkToKnoll(page);
    await visit(page);
    expect(await talk(page)).toMatchObject({ node: 'evening-asks' });
    await shot(page, 'eve-1-asks');
    for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
    await page.keyboard.press('1');
    for (let i = 0; i < 12 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
    await expect.poll(() => eveningOf(page)).toMatchObject({ on: expect.any(String) });
    const { on } = (await eveningOf(page))!;
    expect(on > (await page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { todayString(): string }).todayString()))).toBe(true);

    // before the day: the song tried where he stands, left with Esc, and nothing is kept of it
    await meet(page);
    expect(await talk(page)).toMatchObject({ node: 'evening-nears' });
    for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
    await page.keyboard.press('1');
    for (let i = 0; i < 12 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
    await expect.poll(() => playing(page)).not.toBeNull();
    await page.waitForTimeout(1500);
    await shot(page, 'eve-2-try');
    await page.keyboard.press('Escape');
    await expect.poll(() => playing(page)).toBeNull();
    expect(await eveningOf(page)).toEqual({ on });

    // a later day than agreed: he kept the fire; on the knoll by night the band plays
    await visit(page, { on: '1998-11-21' });
    expect(await talk(page)).toMatchObject({ node: 'evening-kept' });
    await shot(page, 'eve-3-kept');
    for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
    await page.keyboard.press('1');
    for (let i = 0; i < 12 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
    await expect.poll(() => playing(page), { timeout: 15_000 }).not.toBeNull();
    expect(await page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { look: { phase: string } }).look.phase)).toBe('night');
    const along = playAlong(page, 2);
    await page.waitForTimeout(12_000);
    await shot(page, 'eve-4-plays');
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { evening: { turning: boolean } }).evening.turning), { timeout: 30_000 }).toBe(true);
    await shot(page, 'eve-4-turns');
    await along;
    await expect.poll(async () => (await playing(page))?.round, { timeout: 15_000 }).toBe(2);
    const { rounds } = (await playing(page))!;
    expect(rounds[0]!.right).toBe(rounds[0]!.of - 2);
    expect(rounds[1]!.right).toBe(rounds[1]!.of);
    await page.waitForTimeout(3500);
    await shot(page, 'eve-5-count');
    await page.keyboard.press('Space');
    await expect.poll(async () => (await talk(page))?.node, { timeout: 15_000 }).toBe('evening-played');
    await shot(page, 'eve-6-played');
    await expect.poll(() => eveningOf(page)).toMatchObject({ on: '1998-11-21', playedOn: expect.any(String) });
    expectNoErrors(errors);
  });

  test('ft_1_83.AC4 with nobody at the keys he plays on alone, says they lost each other, and the evening still stands', async ({ page }) => {
    test.slow();
    const errors = await walkToKnoll(page);
    await visit(page, { on: '1998-11-21' });
    expect(await talk(page)).toMatchObject({ node: 'evening-kept' });
    for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
    await page.keyboard.press('1');
    for (let i = 0; i < 12 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
    await expect.poll(async () => (await talk(page))?.node, { timeout: 90_000 }).toBe('evening-apart');
    expect(await eveningOf(page)).toEqual({ on: '1998-11-21' });

    // once more, and left in the middle: back at the fire with nothing said, and it still stands
    for (let i = 0; i < 12 && (await talk(page))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
    await page.keyboard.press('1');
    for (let i = 0; i < 12 && (await talk(page)) !== null; i++) await page.keyboard.press('Space');
    await expect.poll(async () => (await playing(page))?.startMs.length, { timeout: 15_000 }).toBe(2);
    await page.keyboard.press('Escape');
    await expect.poll(() => playing(page)).toBeNull();
    await page.waitForTimeout(500);
    expect(await talk(page)).toBeNull();
    expect(await eveningOf(page)).toEqual({ on: '1998-11-21' });
    expectNoErrors(errors);
  });
});
