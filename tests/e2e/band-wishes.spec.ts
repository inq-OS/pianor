// Covers ft_1_83.AC4 and AC5: a musician of the band asks for an evening with a kind of tune and an instrument; the band is set up in the room and plays there.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, lastButton, openGame, pressOf, sceneButton, waitForScene } from './helpers';

const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

type Talk = { node: string; showing: string } | null;
type Evening = { on: string; wish?: { kind: string; with?: string }; playedOn?: string; full?: boolean; heardOn?: string };
const talk = (page: Page, scene: string) => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { talkState: Talk }).talkState, scene);
const eveningOf = (page: Page, host: string): Promise<Evening | null> => page.evaluate(async (id) => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id))?.band?.evenings?.[id] ?? null;
}, host);
const playing = (page: Page, scene: string) => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { evening: { view: { round: number; startMs: number[] } } | null }).evening?.view ?? null, scene);
const roomOf = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('band') as unknown as { page: { tune: string; seats: Record<string, string | null> } }).page);

/** A student whose band has a fisherman, an accordionist and a fiddler, the first of whom heard it long ago; `evenings` and `room` as given. */
async function start(page: Page, scene: string, evenings: Record<string, Evening>, room?: { tune: string; seats: Record<string, string> }): Promise<void> {
  await page.evaluate(async ({ key, asked, set }) => {
    const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
    await profiles.updateLearnSettings({ modes: false, transpose: false, ending: false });
    await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters: { traveller: { on: false } } } });
    for (const part of ['up-she-rises-second', 'dear-augustin-tune']) await profiles.saveLearnProgress(part, { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-20', bpm: [100], ...(part === 'up-she-rises-second' ? { learnedAt: '1998-11-20T10:00:00.000Z' } : {}) });
    const won = (job: string) => ({ rounds: 3, provenOn: '1998-11-20', joinedOn: '1998-11-21', job });
    const met = (one: string) => ({ firstDay: '1998-11-19', lastDay: '1998-11-19', taught: [`${one}-1`], tugs: { won: 0, lost: 0, bestLevel: 0 } }), band = ['fisherman', 'accordionist', 'fiddler'];
    // made well today, so nobody talks of an ailment
    await profiles.saveWorld(id, {
      ...(await profiles.worldOf(id))!, helped: { accordionist: { rounds: 0, wellOn: new Date().toLocaleDateString('sv') } }, flags: band.flatMap((one) => [`met-${one}`, `known-${one}`, `${one}-taught-said`]), met: Object.fromEntries(band.map((one) => [one, met(one)])),
      band: { musicians: { fisherman: won('second'), accordionist: won('chords'), fiddler: won('second') }, evenings: asked, ...(set ? { room: set } : {}) } as never,
    });
    for (const running of window.__game.scene.getScenes(true)) window.__game.scene.stop(running.scene.key);
    window.__game.scene.start(key, {});
  }, { key: scene, asked: evenings, set: room });
  await waitForScene(page, scene);
}

const meet = async (page: Page, scene: string, id: string) => {
  await expect.poll(() => pressOf(page, scene, id)).toBeGreaterThanOrEqual(0);
  await clickButton(page, scene, await pressOf(page, scene, id));
  await expect.poll(() => talk(page, scene)).not.toBeNull();
};
/** Picks a choice of the talk and reads on to its end. */
const choose = async (page: Page, scene: string, choice: number, shown?: string) => {
  for (let i = 0; i < 12 && (await talk(page, scene))?.showing !== 'choices'; i++) await page.keyboard.press('Space');
  if (shown) await shot(page, shown);
  await page.keyboard.press(String(choice));
  for (let i = 0; i < 12 && (await talk(page, scene).catch(() => null)) !== null; i++) await page.keyboard.press('Space');
};

/** Every note of the student's part `id` at its time on the band's clock, in all three rounds. */
const playAlong = async (page: Page, scene: string, id: string) => {
  await expect.poll(async () => (await playing(page, scene))?.startMs.length ?? 0, { timeout: 20_000 }).toBe(3);
  await page.evaluate(({ part, key }) => new Promise<void>((done) => {
    const { keyboard, audio, pieces } = window.__game.registry.get('context') as unknown as { keyboard: { notes: { emit(e: object): void } }; audio: { clock: { nowMs(): number } }; pieces: { find(id: string): { chart: { ppq: number; tempoMap: { bpm: number }[]; notes: { tick: number; midi: number }[] } } } };
    const { view } = (window.__game.scene.getScene(key) as unknown as { evening: { view: { startMs: number[]; percent: number } } }).evening, { chart } = pieces.find(part);
    const perTick = 60_000 / ((chart.tempoMap[0]!.bpm * view.percent) / 100) / chart.ppq;
    const left = view.startMs.flatMap((at) => chart.notes.map((n) => ({ at: at + n.tick * perTick, midi: n.midi })));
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
  }), { part: id, key: scene });
  await expect.poll(async () => (await playing(page, scene))?.round, { timeout: 20_000 }).toBe(3);
  await page.waitForTimeout(3500);
};

test.describe('an evening a musician of the band has wishes for (ft_1_83)', () => {
  test('ft_1_83.AC4 the fisherman wishes for a dance and an accordion: agreed, the band set up in the room, played by his fire', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&actors=1&learn=1'), heard = { on: '1998-11-20', playedOn: '1998-11-21' };
    await start(page, 'knoll', { fisherman: heard });
    await meet(page, 'knoll', 'fisherman');
    expect(await talk(page, 'knoll')).toMatchObject({ node: 'wishes' });
    await shot(page, 'wish-1-asks');
    await choose(page, 'knoll', 1, 'wish-1b-choices');
    // a tune of the sea they can play, so he wishes for another kind; his own evening of before is kept as heard
    await expect.poll(() => eveningOf(page, 'fisherman')).toMatchObject({ wish: { kind: 'dance', with: 'accordionist' }, heardOn: '1998-11-21' });
    const { on, wish } = (await eveningOf(page, 'fisherman'))!;

    // on the way there: his wishes with the days left, and the room to set the band up in
    await meet(page, 'knoll', 'fisherman');
    expect(await talk(page, 'knoll')).toMatchObject({ node: 'wish-nears' });
    await shot(page, 'wish-2-nears');
    await choose(page, 'knoll', 1);
    await waitForScene(page, 'band');
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('band') as unknown as { root: { getByName(name: string): object | null } }).root.getByName('eveningAhead') !== null)).toBe(true);
    // two seats: he and the one wished for have them, and the fiddler's chair is crossed out
    expect(await page.evaluate(() => { const { root } = window.__game.scene.getScene('band') as unknown as { root: { getByName(name: string): object | null } }; return ['comes:fisherman', 'comes:accordionist', 'stays:fiddler'].filter((name) => root.getByName(name) !== null).length; })).toBe(3);
    await shot(page, 'wish-3-room');
    await clickButton(page, 'band', await sceneButton(page, 'band', "The band's tunes"));
    await shot(page, 'wish-3b-tunes');
    await clickButton(page, 'band', await lastButton(page, 'band', 'O Dear Augustin'));
    await expect.poll(async () => (await roomOf(page)).tune).toBe('dear-augustin');
    await shot(page, 'wish-4-room-set');
    expect(Object.values((await roomOf(page)).seats)).toContain('accordionist');

    // the day has come: by his fire at night the accordionist plays along, though the day has them elsewhere
    await start(page, 'knoll', { fisherman: { on: '1998-11-22', wish: wish!, heardOn: '1998-11-21' } }, { tune: 'dear-augustin', seats: { tune: 'student', second: 'fisherman', chords: 'accordionist' } });
    expect(on > '1998-11-22').toBe(true);
    await meet(page, 'knoll', 'fisherman');
    expect(await talk(page, 'knoll')).toMatchObject({ node: 'wish-ready' });
    await choose(page, 'knoll', 1, 'wish-5-ready');
    await expect.poll(() => playing(page, 'knoll'), { timeout: 20_000 }).not.toBeNull();
    expect(await page.evaluate(() => { const { look, figures } = window.__game.scene.getScene('knoll') as unknown as { look: { phase: string }; figures: Map<string, unknown> }; return { phase: look.phase, there: ['fisherman', 'accordionist'].every((id) => figures.has(id)) }; })).toEqual({ phase: 'night', there: true });
    const along = playAlong(page, 'knoll', 'dear-augustin-tune');
    await page.waitForTimeout(6000);
    await shot(page, 'wish-6-plays');
    await along;
    await shot(page, 'wish-7-count');
    await page.keyboard.press('Space');
    await expect.poll(async () => (await talk(page, 'knoll'))?.node, { timeout: 15_000 }).toBe('wish-full');
    await shot(page, 'wish-8-full');
    await expect.poll(() => eveningOf(page, 'fisherman')).toMatchObject({ playedOn: expect.any(String), full: true });
    expectNoErrors(errors);
  });

  test('ft_1_83.AC4 an evening on the crossroads without what was wished is heard to the end all the same, and one left early still stands', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&actors=1&learn=1');
    const evenings = { fisherman: { on: '1998-11-20', playedOn: '1998-11-21' }, accordionist: { on: '1998-11-22', wish: { kind: 'quiet', with: 'fiddler' } } };
    await start(page, 'crossroads', evenings, { tune: 'dear-augustin', seats: { tune: 'student', chords: 'accordionist' } });
    await page.evaluate(() => { (window.__game.scene.getScene('crossroads') as unknown as { openBand(id: string, ask: string): boolean }).openBand('accordionist', 'evening'); });
    await expect.poll(() => playing(page, 'crossroads'), { timeout: 20_000 }).not.toBeNull();
    // left at once: nothing is said, and it still stands
    await page.keyboard.press('Escape');
    await expect.poll(() => playing(page, 'crossroads')).toBeNull();
    expect(await eveningOf(page, 'accordionist')).toEqual(evenings.accordionist);
    await meet(page, 'crossroads', 'accordionist');
    expect(await talk(page, 'crossroads')).toMatchObject({ node: 'wish-ready' });
    await choose(page, 'crossroads', 1, 'wish-9-crossroads');
    await expect.poll(() => playing(page, 'crossroads'), { timeout: 20_000 }).not.toBeNull();
    const along = playAlong(page, 'crossroads', 'dear-augustin-tune');
    await page.waitForTimeout(6000);
    await shot(page, 'wish-10-crossroads-plays');
    await along;
    await page.keyboard.press('Space');
    await expect.poll(async () => (await talk(page, 'crossroads'))?.node, { timeout: 15_000 }).toBe('wish-played');
    await expect.poll(async () => (await eveningOf(page, 'accordionist'))?.playedOn).toEqual(expect.any(String));
    expect(await eveningOf(page, 'accordionist')).not.toHaveProperty('full');
    expectNoErrors(errors);
  });
});
