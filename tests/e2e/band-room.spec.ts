// Covers ft_1_83.AC5 and slice 2: the student's band in their room, from the menu to playing with it and back.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, lastButton, menuButton, openFromStand, openGame, pickChoice, playAtPace, sceneButton, waitForScene } from './helpers';

const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

const STAND = 'Your band: who plays what';
/** A picture every player has on the stand. */
const EAR = 'Ear training';
const page_ = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('band') as unknown as { page: { tune: string; seats: Record<string, string | null>; full: boolean; leads: boolean; ownChords: boolean; rests: Record<string, number[]>; playing: boolean; round: number | null } }).page);
const kept = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id))?.band?.room ?? null;
});
/** The fisherman joined on an earlier day, his part the second voice. */
const joined = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
  await profiles.saveWorld(id, { ...(await profiles.worldOf(id))!, flags: ['met-fisherman', 'known-fisherman'], band: { musicians: { fisherman: { rounds: 3, provenOn: '1998-11-20', joinedOn: '1998-11-21', job: 'second' } } } });
});
const toRoom = async (page: Page) => {
  await clickButton(page, 'menu', await menuButton(page, 'Back'));
  await waitForScene(page, 'profile');
};
const press = async (page: Page, label: string) => {
  await expect.poll(() => sceneButton(page, 'band', label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'band', await sceneButton(page, 'band', label));
};

test.describe("the student's band in their room (ft_1_83, slice 2)", () => {
  test('ft_1_83.AC5 from the stand: the jobs are given, the band is heard, played with on the practice screen, and left as it was set', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&learn=1');
    await joined(page);
    await toRoom(page);
    await openFromStand(page, STAND);
    await waitForScene(page, 'band');
    await expect.poll(async () => (await page_(page)).seats).toEqual({ tune: 'student', second: 'fisherman' });
    await shot(page, 'band-1-page');

    // the student takes his job: he goes to theirs, which his harmonica can do
    await press(page, 'Fisherman');
    await shot(page, 'band-2-who');
    await clickButton(page, 'band', await lastButton(page, 'band', 'you'));
    await expect.poll(async () => (await page_(page)).seats).toEqual({ tune: 'fisherman', second: 'student' });
    await expect.poll(() => kept(page)).toMatchObject({ seats: { tune: 'fisherman', second: 'student' } });

    // sent to rest he stands under the lines, and is called back from there
    await press(page, 'Fisherman');
    await clickButton(page, 'band', await lastButton(page, 'band', 'nobody'));
    await expect.poll(async () => (await page_(page)).seats).toEqual({ second: 'student' });
    await press(page, 'The fuller part');
    await expect.poll(async () => (await page_(page)).full).toBe(true);
    await shot(page, 'band-2b-rests');
    await press(page, 'The fuller part');
    await press(page, 'Fisherman');
    await clickButton(page, 'band', await lastButton(page, 'band', 'the tune'));
    await expect.poll(async () => (await page_(page)).seats).toEqual({ tune: 'fisherman', second: 'student' });

    // heard once, the space bar stops it
    await page.keyboard.press('Space');
    await expect.poll(async () => (await page_(page)).playing).toBe(true);
    await page.waitForTimeout(4000);
    await shot(page, 'band-3-heard');
    await page.keyboard.press('Space');
    await expect.poll(async () => (await page_(page)).playing).toBe(false);

    // played with him under it, and back
    await press(page, 'Play with the band');
    await waitForScene(page, 'practice');
    await shot(page, 'band-4-practice');
    const { tune } = await kept(page) as { tune: string };
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: { chartId: string } }).startData.chartId)).toBe(`${tune}-second`);
    // every breath handed to a musician's instrument from here on
    await page.evaluate(() => {
      const { musicians } = (window.__game.registry.get('context') as unknown as { audio: { musicians: { play(instrument: string, notes: readonly object[], atMs: number): void } } }).audio, heard: string[] = [], play = musicians.play.bind(musicians);
      musicians.play = (instrument, notes, atMs) => { heard.push(instrument); play(instrument, notes, atMs); };
      (window as unknown as { __heard: string[] }).__heard = heard;
    });
    await page.keyboard.press('Space');
    await expect.poll(() => page.evaluate(() => (window as unknown as { __heard: string[] }).__heard[0]), { timeout: 15_000 }).toBe('harmonica');
    await page.waitForTimeout(3000);
    await shot(page, 'band-5-playing');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'band');
    await expect.poll(async () => (await page_(page)).seats).toEqual({ tune: 'fisherman', second: 'student' });
    expectNoErrors(errors);
  });

  test('ft_1_83.AC6 the student says who plays in which round, hears it, and plays the first round alone', async ({ page }) => {
    test.slow();
    const errors = await openGame(page, '?device=virtual&learn=1');
    await joined(page);
    await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('band', { tune: 'ode-to-joy' }); });
    await waitForScene(page, 'band');
    await shot(page, 'rounds-1-all');
    await press(page, '↻1');
    await expect.poll(async () => (await page_(page)).rests).toEqual({ second: [0] });
    await expect.poll(() => kept(page)).toMatchObject({ rests: { second: [0] } });
    await page.evaluate(() => {
      const { musicians } = (window.__game.registry.get('context') as unknown as { audio: { musicians: { play(instrument: string, notes: readonly object[], atMs: number): void } } }).audio, play = musicians.play.bind(musicians), rounds: (number | null)[] = [];
      musicians.play = (instrument, notes, atMs) => { rounds.push((window.__game.scene.getScene('band') as unknown as { page: { round: number | null } }).page.round); play(instrument, notes, atMs); };
      (window as unknown as { __rounds: (number | null)[] }).__rounds = rounds;
    });
    const played = () => page.evaluate(() => (window as unknown as { __rounds: (number | null)[] }).__rounds);

    // heard: the first round without him, then he comes in, and it ends by itself
    await page.keyboard.press('Space');
    await expect.poll(async () => (await page_(page)).round).toBe(0);
    await page.waitForTimeout(5000);
    await shot(page, 'rounds-2-alone');
    expect(await played()).toEqual([]);
    // a menu opened meanwhile stays open as the round changes
    await press(page, "The band's tunes");
    const menuOpen = () => page.evaluate(() => (window.__game.scene.getScene('band') as unknown as { menuOpen: boolean }).menuOpen);
    expect(await menuOpen()).toBe(true);
    await expect.poll(async () => (await page_(page)).round, { timeout: 60_000 }).toBe(1);
    expect(await menuOpen()).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(menuOpen).toBe(false);
    await page.waitForTimeout(3000);
    await shot(page, 'rounds-3-joined');
    expect((await played()).length).toBeGreaterThan(0);
    await expect.poll(async () => (await page_(page)).round, { timeout: 60_000 }).toBe(2);
    await expect.poll(async () => (await page_(page)).playing, { timeout: 60_000 }).toBe(false);

    // played: the first round is the student's alone, the second has him in it
    await press(page, 'Play with the band');
    await waitForScene(page, 'practice');
    const practice = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice') as unknown as { roundMark: string | null; musiciansNow: { part: string }[] };
      return { mark: scene.roundMark, parts: scene.musiciansNow.map((p) => p.part) };
    });
    expect(await practice()).toEqual({ mark: '↻1/3', parts: [] });
    await shot(page, 'rounds-4-practice');
    const notes = await page.evaluate(() => window.__game.registry.get('context').pieces.find('ode-to-joy-tune')!.chart.notes.map(({ midi, tick }: { midi: number; tick: number }) => ({ midi, tick })));
    await playAtPace(page, notes, 600);
    await expect.poll(async () => (await practice()).mark, { timeout: 60_000 }).toBe('↻2/3');
    expect((await practice()).parts).toEqual(['second']);
    await shot(page, 'rounds-5-second');
    // the round is the same after a look at the details
    await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { openAnalysis(): void }).openAnalysis());
    await waitForScene(page, 'analyze');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'practice');
    expect((await practice()).mark).toBe('↻2/3');
    expectNoErrors(errors);
  });

  test('ft_1_83.AC8 the student gives the beat: the band waits for the key it falls together with, and the switch is kept', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&learn=1');
    await joined(page);
    await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('band', { tune: 'ode-to-joy' }); });
    await waitForScene(page, 'band');
    await press(page, 'The band follows your beat');
    await expect.poll(async () => (await page_(page)).leads).toBe(true);
    await expect.poll(() => kept(page)).toMatchObject({ leads: true });
    await shot(page, 'leads-1-page');
    await press(page, 'Play with the band');
    await waitForScene(page, 'practice');
    await page.evaluate(() => {
      const { clock, musicians } = (window.__game.registry.get('context') as unknown as { audio: { clock: { nowMs(): number }; musicians: { play(instrument: string, notes: readonly object[], atMs: number): void } } }).audio, play = musicians.play.bind(musicians), heard: number[] = [];
      musicians.play = (instrument, notes, atMs) => { heard.push(atMs); play(instrument, notes, atMs); };
      Object.assign(window, { __led: { heard, now: () => clock.nowMs() } });
    });
    const now = () => page.evaluate(() => (window as unknown as { __led: { heard: number[]; now(): number } }).__led.now());
    const heard = () => page.evaluate(() => (window as unknown as { __led: { heard: number[] } }).__led.heard);
    const midis = await page.evaluate(() => window.__game.registry.get('context').pieces.find('ode-to-joy-tune')!.chart.notes.map(({ midi }: { midi: number }) => midi));
    const strike = (midi: number) => page.evaluate((key) => { window.__virtualDevice!.press(key, 70); window.setTimeout(() => window.__virtualDevice!.release(key), 200); }, midi);
    await page.waitForTimeout(1000);
    expect(await heard()).toEqual([]);
    // a look at Wait mode sends nobody home: the band is back with the next way to play
    const band = () => page.evaluate(() => { const { bandOn, leads } = window.__game.scene.getScene('practice') as unknown as { bandOn: boolean; leads: boolean }; return { bandOn, leads }; });
    expect(await band()).toEqual({ bandOn: true, leads: true });
    await pickChoice(page, 'practice', 'Tempo that follows you', 'Wait');
    await expect.poll(band).toEqual({ bandOn: false, leads: false });
    await pickChoice(page, 'practice', 'Wait', 'Tempo');
    await expect.poll(band).toEqual({ bandOn: true, leads: false });
    await pickChoice(page, 'practice', 'Tempo', 'Tempo that follows you');
    await expect.poll(band).toEqual({ bandOn: true, leads: true });
    await page.waitForTimeout(500);
    for (const midi of midis.slice(0, 4)) {
      await strike(midi);
      await page.waitForTimeout(700);
    }
    const before = (await heard()).length;
    expect(before).toBeGreaterThan(0);
    // the student stops: so does the band, for as long as it takes
    await page.waitForTimeout(3000);
    expect((await heard()).length).toBe(before);
    await shot(page, 'leads-2-waits');
    const from = await now();
    for (const midi of midis.slice(4, 9)) {
      await strike(midi);
      await page.waitForTimeout(500);
    }
    const after = (await heard()).slice(before);
    expect(after.length).toBeGreaterThan(0);
    expect(after[0]).toBeGreaterThanOrEqual(from - 5);
    expect(after[0]).toBeLessThan(from + 400);
    await page.keyboard.press('Escape');
    // the score first, as after any play, then the band's page as it was left
    await waitForScene(page, 'results');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'band');
    await expect.poll(async () => (await page_(page)).leads).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_83.AC9 the student gives the chords: the band waits at each place, goes with the chord played, and what was given is kept and read the next time', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await joined(page);
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile, world = await profiles.worldOf(id);
      await profiles.saveWorld(id, { ...world, band: { ...world.band, room: { tune: 'ode-to-joy', seats: { tune: 'fisherman', chords: 'student' } } } });
      window.__game.scene.stop('menu');
      window.__game.scene.start('band', { tune: 'ode-to-joy' });
    });
    await waitForScene(page, 'band');
    await press(page, 'Your own chords under the tune');
    await waitForScene(page, 'ownChords');
    const own = () => page.evaluate(() => (window.__game.scene.getScene('ownChords') as unknown as { page: { keys: number[][]; awaited: number | null; over: boolean; hears: boolean } }).page);
    await expect.poll(async () => (await own()).awaited).toBe(0);
    await page.waitForTimeout(500);
    await shot(page, 'chords-1-waits');
    await page.evaluate(() => {
      const { musicians } = (window.__game.registry.get('context') as unknown as { audio: { musicians: { play(instrument: string, notes: readonly object[], atMs: number): void } } }).audio, play = musicians.play.bind(musicians), heard: string[] = [];
      musicians.play = (instrument, notes, atMs) => { heard.push(instrument); play(instrument, notes, atMs); };
      Object.assign(window, { __under: heard });
    });
    const heard = () => page.evaluate(() => (window as unknown as { __under: string[] }).__under.length);
    const strike = (keys: number[]) => page.evaluate((midis) => { for (const midi of midis) window.__virtualDevice!.press(midi, 70); window.setTimeout(() => { for (const midi of midis) window.__virtualDevice!.release(midi); }, 200); }, keys);
    expect(await heard()).toBe(0);
    await strike([48, 52, 55]);
    await expect.poll(heard).toBeGreaterThan(0);
    // no second chord: the tune stops before it, for as long as it takes
    await page.waitForTimeout(2500);
    const waits = await heard();
    await page.waitForTimeout(1500);
    expect(await heard()).toBe(waits);
    expect((await own()).awaited).toBe(1);
    // one key is enough, and a chord that rubs is taken as any other
    await strike([55]);
    await expect.poll(async () => (await own()).awaited).toBe(2);
    await page.waitForTimeout(500);
    for (const at of [3, 4, 5]) {
      await strike(at === 4 ? [55, 59, 62] : [53, 57, 60]);
      await expect.poll(async () => (await own()).awaited).toBe(at);
      await page.waitForTimeout(500);
    }
    await shot(page, 'chords-2-given');
    for (let at = (await own()).awaited; at !== null; at = (await own()).awaited) {
      await strike([48, 52, 55]);
      await expect.poll(async () => (await own()).awaited).not.toBe(at);
      await page.waitForTimeout(400);
    }
    await expect.poll(async () => (await own()).over, { timeout: 15_000 }).toBe(true);
    await shot(page, 'chords-3-over');
    const given = (await own()).keys;
    expect(given.slice(0, 3)).toEqual([[48, 52, 55], [55], [53, 57, 60]]);
    // a key after the end begins the tune anew and changes no chord
    await strike([60, 64, 67]);
    await expect.poll(async () => (await own()).awaited).toBe(0);
    await page.waitForTimeout(500);
    expect((await own()).keys).toEqual(given);
    // one place is given anew: a press on the staff goes there, an arrow key one place on
    const at = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('ownChords') as unknown as { drawn: { layout: { notes: { index: number; column: number; y: number }[] }; chart: { notes: { tick: number }[] }; top: number }; places: { from: number }[] };
      const { layout, chart, top } = scene.drawn, note = layout.notes.find((n) => chart.notes[n.index]!.tick === scene.places[2]!.from)!;
      const { canvas, scale } = window.__game as unknown as { canvas: HTMLCanvasElement; scale: { width: number; height: number } }, box = canvas.getBoundingClientRect();
      return { x: box.left + (note.column * box.width) / scale.width, y: box.top + ((top + note.y) * box.height) / scale.height };
    });
    await page.mouse.click(at.x, at.y);
    await expect.poll(async () => (await own()).awaited).toBe(2);
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await own()).awaited).toBe(3);
    await page.keyboard.press('ArrowLeft');
    await strike([48, 52, 55]);
    await expect.poll(async () => (await own()).awaited).toBe(3);
    given[2] = [48, 52, 55];
    expect((await own()).keys).toEqual(given);
    // heard in time, then left; the next time they stand on the staff
    await page.keyboard.press('Space');
    await expect.poll(async () => (await own()).hears).toBe(true);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'band');
    await press(page, 'Your own chords under the tune');
    await waitForScene(page, 'ownChords');
    await expect.poll(async () => (await own()).keys).toEqual(given);
    await shot(page, 'chords-4-again');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'band');
    expectNoErrors(errors);
  });

  test('ft_1_83.AC11 the student has the tune, and the band plays the chords they gave it, on its page and under their play, until the switch says otherwise', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile, on = { rounds: 3, provenOn: '1998-11-20', joinedOn: '1998-11-21' };
      const chords = [[48, 52, 55], [55], [53, 57, 60], [55, 59, 62], [53, 57, 60]];
      await profiles.saveWorld(id, {
        ...(await profiles.worldOf(id))!, flags: ['met-traveller', 'known-traveller'],
        band: { musicians: { traveller: { ...on, job: 'chords' } }, chords: { 'ode-to-joy': chords }, room: { tune: 'ode-to-joy', seats: { tune: 'student', chords: 'traveller' } } },
      });
      window.__game.scene.stop('menu');
      window.__game.scene.start('band', { tune: 'ode-to-joy' });
    });
    await waitForScene(page, 'band');
    /** The pitch classes under the first note of the third chord, a C in the tune's own harmony and an F in the student's. */
    const under = (scene: 'band' | 'practice') => page.evaluate((key) => {
      const at = window.__game.scene.getScene(key) as unknown as Record<'taken' | 'musicians', { chart: { notes: { tick: number; midi: number }[] } }[]>;
      const { notes } = (key === 'band' ? at.taken : at.musicians)[0]!.chart, first = notes.filter((n) => n.tick >= 3 * 480 && n.tick < 4 * 480);
      return [...new Set(first.map((n) => n.midi % 12))].sort((a, b) => a - b);
    }, scene);
    await press(page, 'The band plays your chords');
    await expect.poll(async () => (await page_(page)).ownChords).toBe(true);
    await expect.poll(() => kept(page)).toMatchObject({ ownChords: true });
    expect(await under('band')).toEqual([0, 5, 9]);
    await shot(page, 'own-1-page');
    await press(page, 'Hear the band');
    await expect.poll(async () => (await page_(page)).playing).toBe(true);
    await press(page, 'Play with the band');
    await waitForScene(page, 'practice');
    expect(await under('practice')).toEqual([0, 5, 9]);
    await shot(page, 'own-2-played');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'band');
    await press(page, 'The band plays your chords');
    await expect.poll(async () => (await page_(page)).ownChords).toBe(false);
    expect(await under('band')).not.toEqual([0, 5, 9]);
    expectNoErrors(errors);
  });

  test('ft_1_83.AC5 Learn my part comes back to the band once the part is learned, and the page keeps its tune through the settings', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&learn=1');
    await joined(page);
    await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('band', { tune: 'ode-to-joy' }); });
    await waitForScene(page, 'band');
    // another tune, then the settings and back
    await press(page, "The band's tunes");
    await shot(page, 'band-5-tunes');
    await clickButton(page, 'band', await lastButton(page, 'band', 'Up She Rises'));
    await expect.poll(async () => (await page_(page)).tune).toBe('up-she-rises');
    await press(page, 'Settings');
    await waitForScene(page, 'settings');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'band');
    await expect.poll(async () => (await page_(page))).toMatchObject({ tune: 'up-she-rises', seats: { tune: 'student' } });

    // one run from learned, then played
    const part = 'up-she-rises-tune';
    await press(page, 'Learn my part');
    await waitForScene(page, 'practice');
    await page.evaluate(async (id) => {
      const { plan } = (window.__game.scene.getScene('practice') as unknown as { learn: { plan: { runs: number }[] } }).learn, { profiles } = window.__game.registry.get('context');
      await profiles.saveLearnProgress(id, { ...profiles.learnProgressOf(id), step: plan.length - 1, wholeStreak: plan.at(-1)!.runs - 1, recall: false, confirm: false, bpm: [100] });
      window.__game.scene.stop('practice');
      window.__game.scene.start('band', { tune: 'up-she-rises' });
    }, part);
    await waitForScene(page, 'band');
    await press(page, 'Learn my part');
    await waitForScene(page, 'practice');
    await playAtPace(page, await page.evaluate((id) => window.__game.registry.get('context').pieces.find(id)!.chart.notes.map(({ midi, tick }: { midi: number; tick: number }) => ({ midi, tick })), part), 600);
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { learnedGoOn: unknown }).learnedGoOn !== null), { timeout: 10_000 }).toBe(true);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'band');
    await expect.poll(() => sceneButton(page, 'band', 'you ✓')).toBeGreaterThanOrEqual(0);
    await shot(page, 'band-6-learned');

    // sent out on the practice screen the band stays out, also after a look at the details
    await press(page, 'Play with the band');
    await waitForScene(page, 'practice');
    const on = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { bandOn: boolean }).bandOn);
    expect(await on()).toBe(true);
    // no turns with the song's band while the student's own plays
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { turnsOffered: boolean }).turnsOffered)).toBe(false);
    await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { toggleBand(): void }).toggleBand());
    await expect.poll(on).toBe(false);
    await waitForScene(page, 'practice');
    await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { openAnalysis(): void }).openAnalysis());
    await waitForScene(page, 'analyze');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'practice');
    expect(await on()).toBe(false);

    // with every musician at rest the song's own band is there to switch on, as with any piece
    await page.evaluate(() => { window.__game.scene.stop('practice'); window.__game.scene.start('practice', { chartId: 'up-she-rises-tune', fromSong: { bandTune: 'up-she-rises', seats: { tune: 'student' } } }); });
    await waitForScene(page, 'practice');
    await expect.poll(on).toBe(false);
    await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { toggleBand(): void }).toggleBand());
    await expect.poll(on).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_83.AC5 with nobody won the stand has no band', async ({ page }) => {
    const errors = await openGame(page);
    await toRoom(page);
    await expect(async () => {
      if ((await sceneButton(page, 'profile', EAR)) < 0) await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Exercises'));
      await expect.poll(() => sceneButton(page, 'profile', EAR), { timeout: 2_000 }).toBeGreaterThanOrEqual(0);
    }).toPass();
    expect(await sceneButton(page, 'profile', STAND)).toBe(-1);
    expectNoErrors(errors);
  });
});
