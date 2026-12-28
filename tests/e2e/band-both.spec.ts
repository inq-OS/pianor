// Covers ft_1_83.AC12: from the menu to the student who plays the tune and its chords with both hands, the bass going on under them.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, menuButton, openFromStand, openGame, playAtPace, sceneButton, waitForScene } from './helpers';

const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

interface Notes { chart: { notes: { tick: number; midi: number }[] } }
const BOTH = 'The tune with your right hand, the chords with your left', OWN = 'The band plays your chords', PIECE = 'ode-to-joy-both';
const band = (page: Page) => page.evaluate(() => {
  const { page: { both, seats, full }, taken, ownPart } = window.__game.scene.getScene('band') as unknown as { page: { both: boolean; seats: Record<string, string>; full: boolean }; taken: { character: string }[]; ownPart: string };
  return { both, seats, full, ownPart, plays: taken.map((t) => t.character).sort() };
});
const room = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id))?.band?.room ?? null;
});
const practice = (page: Page) => page.evaluate(() => {
  const { fullChart, musicians, learn } = window.__game.scene.getScene('practice') as unknown as { fullChart: { id: string; notes: { tick: number; midi: number }[] }; musicians: { character: string }[] | null; learn: object | null };
  return { id: fullChart.id, learns: learn !== null, plays: musicians?.map((m) => m.character), notes: fullChart.notes.map(({ tick, midi }) => ({ tick, midi })) };
});
/** The pitch classes under the tune at its third chord. */
const third = (notes: Notes['chart']['notes']) => [...new Set(notes.filter((n) => n.tick >= 3 * 480 && n.tick < 4 * 480 && n.midi <= 60).map((n) => n.midi % 12))].sort((a, b) => a - b);
const press = async (page: Page, label: string) => {
  await expect.poll(() => sceneButton(page, 'band', label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'band', await sceneButton(page, 'band', label));
};

test('ft_1_83.AC12 the student plays the tune and its chords: the chords\' musician rests, the bass goes on, and the play is one of that piece', async ({ page }) => {
  test.slow();
  const errors = await openGame(page, '?device=virtual&learn=1');
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile, on = { rounds: 3, provenOn: '1998-11-20', joinedOn: '1998-11-21' };
    await profiles.saveWorld(id, {
      ...(await profiles.worldOf(id))!, flags: ['met-traveller', 'known-traveller', 'met-accordionist', 'known-accordionist'],
      band: {
        musicians: { accordionist: { ...on, job: 'chords' }, traveller: { ...on, job: 'bass' } },
        chords: { 'ode-to-joy': [[48, 52, 55], [55], [53, 57, 60], [55, 59, 62], [53, 57, 60]] },
        room: { tune: 'ode-to-joy', seats: { tune: 'student', chords: 'accordionist', bass: 'traveller' } },
      },
    });
  });
  await clickButton(page, 'menu', await menuButton(page, 'Back'));
  await waitForScene(page, 'profile');
  await openFromStand(page, 'Your band: who plays what');
  await waitForScene(page, 'band');
  await expect.poll(() => band(page)).toMatchObject({ both: false, plays: ['accordionist', 'traveller'] });
  await shot(page, 'both-1-off');
  await press(page, BOTH);
  await expect.poll(() => band(page)).toMatchObject({ both: true, ownPart: PIECE, plays: ['traveller'] });
  // who sat there is kept for when the switch goes off again
  await expect.poll(() => room(page)).toMatchObject({ both: true, seats: { tune: 'student', chords: 'accordionist' } });
  await shot(page, 'both-2-on');
  await press(page, 'The fuller part');
  await expect.poll(() => band(page)).toMatchObject({ full: true, ownPart: `${PIECE}-full` });
  await shot(page, 'both-3-full');
  await press(page, 'The fuller part');

  // learned as any piece
  await press(page, 'Learn my part');
  await waitForScene(page, 'practice');
  expect(await practice(page)).toMatchObject({ id: PIECE, learns: true });
  await shot(page, 'both-4-learn');
  await page.keyboard.press('Escape');
  await waitForScene(page, 'band');

  // played with both hands over the bass, and kept as a play of that piece
  await press(page, 'Play with the band');
  await waitForScene(page, 'practice');
  const written = await practice(page);
  expect(written).toMatchObject({ id: PIECE, learns: false, plays: ['traveller'] });
  await shot(page, 'both-5-play');
  await playAtPace(page, written.notes, 600);
  const plays = () => page.evaluate((id) => window.__game.registry.get('context').profiles.recordFor(id)?.completions ?? 0, PIECE);
  await expect.poll(plays, { timeout: 15_000 }).toBe(1);
  await page.evaluate(() => { window.__game.scene.stop('practice'); window.__game.scene.start('band', {}); });
  await waitForScene(page, 'band');

  // with the student's own chords the left hand plays those, and Learn teaches the written ones
  await press(page, OWN);
  await press(page, 'Play with the band');
  await waitForScene(page, 'practice');
  const own = await practice(page);
  expect([third(written.notes), third(own.notes)]).toEqual([[0, 4, 7], [0, 5, 9]]);
  await shot(page, 'both-6-own-chords');
  // a bar of them is no bar of the piece as it is written
  const bars = () => page.evaluate((id) => window.__game.registry.get('context').profiles.practiceFor(id).length, PIECE);
  const before = await bars();
  expect(before).toBeGreaterThan(0);
  await playAtPace(page, own.notes, 600);
  await expect.poll(plays, { timeout: 15_000 }).toBe(2);
  expect(await bars()).toBe(before);
  await page.evaluate(() => { window.__game.scene.stop('practice'); window.__game.scene.start('band', {}); });
  await waitForScene(page, 'band');
  await press(page, 'Learn my part');
  await waitForScene(page, 'practice');
  expect(third((await practice(page)).notes)).toEqual([0, 4, 7]);
  await page.keyboard.press('Escape');
  await waitForScene(page, 'band');

  // with nobody on the other parts the song's own band, which has the written chords, is not offered under the student's
  const offered = (chords?: number[][]) => page.evaluate(async ({ id, given }) => {
    for (const scene of ['band', 'practice']) window.__game.scene.stop(scene);
    window.__game.scene.start('practice', { chartId: id, fromSong: { bandTune: 'ode-to-joy', seats: { tune: 'student', chords: 'student' }, ...(given ? { chords: given } : {}) } });
    await new Promise((done) => { window.setTimeout(done, 1500); });
    const { bandOffered, turnsOffered } = window.__game.scene.getScene('practice') as unknown as { bandOffered: boolean; turnsOffered: boolean };
    return { bandOffered, turnsOffered };
  }, { id: PIECE, given: chords });
  expect(await offered()).toEqual({ bandOffered: true, turnsOffered: true });
  expect(await offered([[48, 52, 55], [55], [53, 57, 60]])).toEqual({ bandOffered: false, turnsOffered: false });
  await page.evaluate(() => { window.__game.scene.stop('practice'); window.__game.scene.start('band', {}); });
  await waitForScene(page, 'band');

  // the accordionist called back to the chords leaves the student the tune
  await press(page, BOTH);
  await expect.poll(() => band(page)).toMatchObject({ both: false, ownPart: 'ode-to-joy-tune', plays: ['accordionist', 'traveller'] });
  expectNoErrors(errors);
});
