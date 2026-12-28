// Covers ft_1_14.AC10, ft_1_14.AC13, ft_1_40.AC1, ft_1_40.AC7, ft_1_40.AC4 (the place sounds and their setting), ft_1_41.AC2, ft_1_41.AC4 (the music and its setting), ft_1_82.AC8, ft_1_82.AC23, ft_1_82.AC28, ft_1_82.AC29, ft_1_82.AC30, ft_1_82.AC32, ft_1_82.AC33, ft_1_82.AC35, ft_1_82.AC36, ft_1_82.AC38, ft_1_82.AC39, ft_1_82.AC37 (the characters' own figures, the band on the plaza, the evening by the fire, the one alone in a storm, the evenings in a style, how much one plays and who is heard nearby), ft_1_42.AC4 (the effects' setting).
import { readFileSync } from 'node:fs';
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, menuButton, openGame, openPiece, sceneButton, waitForScene } from './helpers';

/** The set the place sounds play now: what the game asked for, not what reaches the speakers. */
const playing = (page: Page) => page.evaluate(() => window.__game.registry.get('context').audio.ambience.set as { fire: string | null; surf: number; wind: number });

/** The time of day whose music plays now, or null. */
const musicFor = (page: Page) => page.evaluate(() => window.__game.registry.get('context').audio.music.phaseShown as string | null);

/** Presses a settings button once the page shows it: it is drawn again a moment after the step before is kept. */
async function press(page: Page, label: string): Promise<void> {
  await expect.poll(() => sceneButton(page, 'settings', label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'settings', await sceneButton(page, 'settings', label));
}

const open = (page: Page, key: string, data: object = {}) => page.evaluate(([k, d]) => {
  for (const s of window.__game.scene.getScenes(true)) window.__game.scene.stop(s.scene.key);
  window.__game.scene.start(k, d);
}, [key, data] as const);

/** The student and each of these characters know each other this well from playing together (ft_1_25.AC12). */
const friends = (page: Page, levels: Readonly<Record<string, number>>) => page.evaluate((levels) => {
  window.__game.registry.get('context').profiles.profile.playedWith = Object.fromEntries(Object.entries(levels).map(([id, level]) => [id, { points: level - 1, on: '1998-11-01', of: 10, right: 10, worth: 1 }]));
}, levels);
const EVERYBODY = ['fisherman', 'accordionist', 'scholar', 'birdwatcher', 'fiddler', 'technician', 'puuvaim', 'traveller'];
const allAt = (level: number) => Object.fromEntries(EVERYBODY.map((id) => [id, level]));

test.describe('place sounds (ft_1_40)', () => {
  test('ft_1_40.AC1 the room plays its stove, the knoll its wind, waves and embers, the docks a nearer sea, and the settings book keeps the knoll sounds', async ({ page }) => {
    // the screens are opened directly, so the page stops at the player list
    const errors = await openGame(page, undefined, 'en', 'profiles');
    await open(page, 'profile');
    await waitForScene(page, 'profile');
    await expect.poll(() => playing(page)).toMatchObject({ fire: 'stove', surf: 0 });
    expect(await musicFor(page)).not.toBeNull();
    await open(page, 'knoll');
    await waitForScene(page, 'knoll');
    const knoll = await playing(page);
    expect(knoll.fire).toBe('embers');
    expect(knoll.surf).toBeGreaterThan(0);
    // the music goes on over the map to the next place, where the sea is nearer
    await open(page, 'keriMap');
    await waitForScene(page, 'keriMap');
    await expect.poll(() => playing(page)).toMatchObject({ fire: null });
    expect(await musicFor(page)).not.toBeNull();
    await open(page, 'docks');
    await waitForScene(page, 'docks');
    await expect.poll(async () => (await playing(page)).surf).toBeGreaterThan(knoll.surf);
    expect(await musicFor(page)).not.toBeNull();
    await open(page, 'knoll');
    await waitForScene(page, 'knoll');
    await open(page, 'settings', { page: 2 });
    await waitForScene(page, 'settings');
    // the settings book is a browsing screen: the knoll's sounds go on over it (a play screen's silence is in placeSounds.test.ts)
    await expect.poll(() => playing(page)).toMatchObject({ fire: 'embers' });
    expect((await playing(page)).surf).toBeGreaterThan(0);
    expectNoErrors(errors);
  });

  test('ft_1_41.AC9 a piece opened from the menu while the music plays is led into by its key, until the first note', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    const music = () => page.evaluate(() => { const { music: m } = window.__game.registry.get('context').audio; return { tune: m.tune as string | null, into: m.ledInto as { tonic: number; mode: string } | null }; });
    await expect.poll(async () => (await music()).tune, { timeout: 20_000 }).not.toBeNull();
    await openPiece(page, 'Little Steps');
    await expect.poll(async () => (await music()).into).toEqual({ tonic: 0, mode: 'major' });
    await page.evaluate(() => window.__virtualDevice!.press(60, 80));
    await expect.poll(async () => (await music()).into).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_41.AC9 the click switched on at once ends what leads into the key', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    const music = () => page.evaluate(() => { const { music: m } = window.__game.registry.get('context').audio; return { tune: m.tune as string | null, into: m.ledInto as object | null }; });
    await expect.poll(async () => (await music()).tune, { timeout: 20_000 }).not.toBeNull();
    await openPiece(page, 'Little Steps');
    await expect.poll(async () => (await music()).into).not.toBeNull();
    await page.keyboard.press('Shift+M');
    await expect.poll(async () => (await music()).into).toBeNull();
    expectNoErrors(errors);
  });

  test('ft_1_41.AC6 ft_1_41.AC8 the music hears who stands on the knoll, nobody while one of them talks, and nobody in the room', async ({ page }) => {
    const errors = await openGame(page, '?actors=1');
    const heard = () => page.evaluate(() => window.__game.registry.get('context').audio.music.whoIsHere as string[] | null);
    await open(page, 'knoll');
    await waitForScene(page, 'knoll');
    await expect.poll(heard).toContain('puuvaim');
    await clickButton(page, 'knoll', await sceneButton(page, 'knoll', '???'));
    await expect.poll(heard).toBeNull();
    await open(page, 'profile');
    await waitForScene(page, 'profile');
    await expect.poll(heard).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_1_82.AC8 the oak spirit on the knoll hums figures made up from its own tunes', async ({ page }) => {
    const errors = await openGame(page, '?actors=1');
    await open(page, 'knoll');
    await waitForScene(page, 'knoll');
    // the plan is stepped ahead of the audio clock, so nobody waits for the first chord to pass
    await expect.poll(() => page.evaluate(() => {
      const { music, context } = window.__game.registry.get('context').audio;
      const last = (window as unknown as { ahead?: number }).ahead ?? (context.currentTime as number);
      music.tick(last + 4);
      (window as unknown as { ahead?: number }).ahead = last + 4;
      return music.hummed as string[];
    }), { timeout: 30_000 }).toContain('puuvaim');
    expectNoErrors(errors);
  });

  test('ft_1_82.AC21 two musicians of the student\'s band who stand on the knoll play one of its tunes together', async ({ page }) => {
    const errors = await openGame(page, '?actors=1&now=1998-11-25T12:00:00&wind=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
      const won = (job: string) => ({ rounds: 3, provenOn: '1998-11-20', joinedOn: '1998-11-21', job });
      await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters: { sailor: { on: false }, puuvaim: { on: false } } } });
      await profiles.saveWorld(id, { ...(await profiles.worldOf(id))!, flags: ['met-fisherman', 'known-fisherman', 'met-accordionist', 'known-accordionist'], band: { musicians: { fisherman: won('second'), accordionist: won('chords') }, evenings: { fisherman: { on: '1998-11-22', playedOn: '1998-11-22' } } } });
    });
    await open(page, 'knoll');
    await waitForScene(page, 'knoll');
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').audio.music.whoIsHere as string[] | null)).toEqual(expect.arrayContaining(['fisherman', 'accordionist']));
    // the plan is stepped ahead of the audio clock, as above, from tune to tune
    await expect.poll(() => page.evaluate(() => {
      const { music, context } = window.__game.registry.get('context').audio, w = window as unknown as { ahead?: number };
      w.ahead = (w.ahead ?? (context.currentTime as number)) + 4;
      music.tick(w.ahead);
      return music.tune as string | null;
    }), { timeout: 60_000 }).toMatch(/^(up-she-rises|dear-augustin)$/);
    // both have something to play of it
    await expect.poll(() => page.evaluate(() => {
      const { music, context } = window.__game.registry.get('context').audio, w = window as unknown as { ahead?: number };
      w.ahead = (w.ahead ?? (context.currentTime as number)) + 4;
      music.tick(w.ahead);
      return ['fisherman', 'accordionist'].filter((id) => (music.tunes.get(id) as { tune: string | null }[] | undefined)?.some(({ tune }) => tune?.startsWith('band:')));
    }), { timeout: 30_000 }).toEqual(['fisherman', 'accordionist']);
    expectNoErrors(errors);
  });

  test('ft_1_82.AC28 ft_1_82.AC29 on a jolly evening three who were never won play by the fire, one tune after another', async ({ page }) => {
    const errors = await openGame(page, '?sky=dusk&now=1998-11-26T12:00:00&wind=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
      await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters: { sailor: { on: false }, puuvaim: { on: false } } } });
      // enough practice that everybody may be met
      profiles.practiceLogOf = () => Promise.resolve({ bars: [], droppedMs: { '1998-11-20': 3 * 3_600_000 } });
    });
    await friends(page, allAt(5));
    await clickButton(page, 'menu', await menuButton(page, 'Back'));
    await waitForScene(page, 'profile');
    await expect.poll(() => sceneButton(page, 'profile', 'Door')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
    await waitForScene(page, 'keriMap');
    await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', 'Grassy knoll'));
    await waitForScene(page, 'knoll');
    await expect.poll(() => page.evaluate(() => (window.__game.registry.get('context').audio.music.whoIsHere as string[] | null)?.length)).toBeGreaterThanOrEqual(3);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/fire.png` });
    // the smoked herrings hang by the fire, and it burns high with people around it (ft_1_19.AC16)
    expect(await page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { feast: boolean }).feast)).toBe(true);
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { bonfire: { high: number } }).bonfire.high)).toBe(1);
    // the fisherman sits on a log, over his herring
    expect(await page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { walkers: { stance(id: string): { seat?: string; walking: boolean } | null } }).walkers.stance('fisherman'))).toMatchObject({ seat: 'log', walking: false });
    await expect.poll(() => page.evaluate(() => {
      const { music, context } = window.__game.registry.get('context').audio, w = window as unknown as { ahead?: number; heardHere?: string[] };
      w.ahead = (w.ahead ?? (context.currentTime as number)) + 4;
      music.tick(w.ahead);
      const heard = (w.heardHere ??= []), now = music.tune as string | null;
      if (now !== null && now !== heard.at(-1)) heard.push(now);
      const jolly = heard.map((tune) => /^(up-she-rises|blow-the-man-down|bobby-shaftoe|dear-augustin|the-black-nag|washerwomens-branle)$/.test(tune));
      return jolly.some((is, i) => is && jolly[i + 1] === true);
    }), { timeout: 90_000 }).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_14.AC10 ft_1_40.AC7 ft_1_82.AC30 on a rainy evening it rains over the docks and on the roof of the hut, where the traveler plays a ballad', async ({ page }) => {
    const errors = await openGame(page, '?sky=dusk&now=1998-11-26T12:00:00&wind=0&weather=rain');
    await friends(page, { traveller: 3 });
    const sheets = (key: string) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { root: { list: { name: string }[] } }).root.list.map(({ name }) => name).filter((name) => name.startsWith('rain:')), key);
    const set = () => page.evaluate(() => window.__game.registry.get('context').audio.ambience.set as { rain: number; rainIndoors: number });
    await clickButton(page, 'menu', await menuButton(page, 'Back'));
    await waitForScene(page, 'profile');
    await expect.poll(async () => (await set()).rainIndoors).toBeGreaterThan(0);
    // it rains behind the room's windows, and over the island seen from above
    await expect.poll(() => sheets('profile')).toEqual(['rain:window']);
    await expect.poll(() => sceneButton(page, 'profile', 'Door')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
    await waitForScene(page, 'keriMap');
    await expect.poll(() => sheets('keriMap')).toEqual(['rain:far']);
    for (const [from, way, to, drawn] of [['keriMap', 'The jetty', 'docks', ['rain:far', 'rain:near']], ['docks', 'The thatched hut', 'docks-hut', ['rain:far', 'rain:near']], ['docks-hut', 'Inside the hut', 'docks-hut-inside', ['rain:far']]] as const) {
      await waitForScene(page, from);
      await expect.poll(() => sceneButton(page, from, way)).toBeGreaterThanOrEqual(0);
      await clickButton(page, from, await sceneButton(page, from, way));
      await waitForScene(page, to);
      await expect.poll(() => sheets(to)).toEqual(drawn);
      // the sky is closed, deck before deck
      expect(await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { root: { list: { name: string }[] } }).root.list.filter(({ name }) => name === 'overcast').length, to)).toBe(4);
      const { rain, rainIndoors } = await set();
      expect([rain > 0, rainIndoors > 0]).toEqual(to === 'docks-hut-inside' ? [false, true] : [true, false]);
      await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').audio.music.whoIsHere as string[] | null)).toEqual(['traveller']);
    }
    expectNoErrors(errors);
  });

  test('ft_1_14.AC13 a Saturday drawn as a storm is fine for the student whose band plays on the plaza, and keeps its storm for one without a band', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&sky=day&now=1999-11-20T12:00:00&wind=day&weather=day', 'en', 'profiles');
    const look = (key: string) => page.evaluate((k) => { const { wind, weather } = (window.__game.scene.getScene(k) as unknown as { look: { wind: number; weather: string } }).look; return [wind, weather]; }, key);
    const rain = () => page.evaluate(() => { const set = window.__game.registry.get('context').audio.ambience.set as { rain: number; rainIndoors: number }; return set.rain + set.rainIndoors; });
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    expect(await look('profile')).toEqual([3, 'rain']);
    await expect.poll(rain).toBeGreaterThan(0);
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile, joined = { rounds: 3, provenOn: '1999-11-01', joinedOn: '1999-11-02' };
      await profiles.saveWorld(id, { ...(await profiles.worldOf(id))!, band: { musicians: { fisherman: { ...joined, job: 'second' }, accordionist: { ...joined, job: 'chords' } } } });
      (window.__game.scene.getScene('profile') as unknown as { scene: { start(key: string): void } }).scene.start('profiles');
    });
    await waitForScene(page, 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    // from the first picture on, not only once the room has read who is where
    expect(await look('profile')).toEqual([1, 'clear']);
    await expect.poll(rain).toBe(0);
    for (const [from, way, to] of [['profile', 'Door', 'keriMap'], ['keriMap', 'Village plaza', 'plaza']] as const) {
      await expect.poll(() => sceneButton(page, from, way)).toBeGreaterThanOrEqual(0);
      await clickButton(page, from, await sceneButton(page, from, way));
      await waitForScene(page, to);
      await expect.poll(() => look(to)).toEqual([1, 'clear']);
      expect(await rain()).toBe(0);
    }
    expectNoErrors(errors);
  });

  test('ft_1_14.AC13 an evening with the band put off to a stormy day is fine to see and to hear, and the storm goes on after it', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&sky=day&now=1999-11-20T12:00:00&wind=day&weather=day', 'en', 'profiles');
    const at = (key: string) => page.evaluate((k) => {
      const { look } = window.__game.scene.getScene(k) as unknown as { look: { wind: number; weather: string; phase: string } }, set = window.__game.registry.get('context').audio.ambience.set as { rain: number; rainIndoors: number };
      return [look.phase, look.wind, look.weather, set.rain + set.rainIndoors > 0];
    }, key);
    const start = (from: string, key: string, data: object) => page.evaluate(([f, k, d]) => { (window.__game.scene.getScene(f) as unknown as { scene: { start(key: string, data: object): void } }).scene.start(k, d); }, [from, key, data] as const);
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await start('profile', 'knoll', { band: { character: 'fisherman', evening: { hour: 'night', with: [] } } });
    await waitForScene(page, 'knoll');
    await expect.poll(() => at('knoll')).toEqual(['night', 1, 'clear', false]);
    await start('knoll', 'keriMap', {});
    await waitForScene(page, 'keriMap');
    await expect.poll(() => at('keriMap')).toEqual(['day', 3, 'rain', true]);
    expectNoErrors(errors);
  });

  /** The student met the traveler on `day` and knows who it is. */
  const knowTraveler = (page: Page, day: string) => page.evaluate(async (day) => {
    const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile, world = (await profiles.worldOf(id))!;
    await profiles.saveWorld(id, { ...world, flags: [...world.flags, 'met-traveller', 'known-traveller'], met: { ...world.met, traveller: { firstDay: day, lastDay: day, taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
  }, day);
  /** What a character in scene `key` says of the tune just played. */
  const saysOfTune = (page: Page, key: string, tune: string) =>
    expect.poll(() => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkState: { line: string; words: object } | null }).talkState, key)).toMatchObject({ line: expect.stringMatching(/^talk\.traveller\.recall\.hummed/), words: { tune } });

  test('ft_1_82.AC30 ft_1_82.AC32 on a stormy evening the traveler plays a ballad alone in the docks\' hut, on and on as the student walks up to it', async ({ page }) => {
    const errors = await openGame(page, '?sky=dusk&now=1998-11-26T12:00:00&wind=3');
    await friends(page, { traveller: 3 });
    await knowTraveler(page, '1998-11-25');
    await clickButton(page, 'menu', await menuButton(page, 'Back'));
    await waitForScene(page, 'profile');
    await expect.poll(() => sceneButton(page, 'profile', 'Door')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
    const tune = () => page.evaluate(() => window.__game.registry.get('context').audio.music.tune as string | null);
    let first: string | null = null;
    for (const [from, way, to] of [['keriMap', 'The jetty', 'docks'], ['docks', 'The thatched hut', 'docks-hut'], ['docks-hut', 'Inside the hut', 'docks-hut-inside']] as const) {
      await waitForScene(page, from);
      await expect.poll(() => sceneButton(page, from, way)).toBeGreaterThanOrEqual(0);
      await clickButton(page, from, await sceneButton(page, from, way));
      await waitForScene(page, to);
      await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').audio.music.whoIsHere as string[] | null)).toEqual(['traveller']);
      expect(await page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { walkers: { stance(id: string): { seat?: string } | null } }).walkers.stance('traveller')?.seat, to)).toBe('ledge');
      await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').audio.music.plays('traveller') as boolean), { timeout: 30_000 }).toBe(true);
      if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/storm-${to}.png` });
      first ??= await tune();
      expect(await tune()).toBe(first);
    }
    // asked, the traveler tells which it is
    const title = new RegExp(`T:(.*)\\nR:${first}\\n`).exec(readFileSync('content/voices/traveller/tunes.abc', 'utf8'))![1]!;
    await clickButton(page, 'docks-hut-inside', await sceneButton(page, 'docks-hut-inside', 'Traveler'));
    await saysOfTune(page, 'docks-hut-inside', title);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/storm-told.png` });
    expectNoErrors(errors);
  });

  test('ft_1_82.AC36 ft_1_82.AC37 the traveler at the docks is heard through the window of the room and over the map, and plays short tunes for a student who hardly knows them', async ({ page }) => {
    const errors = await openGame(page, '?sky=dusk&now=1998-11-26T12:00:00&wind=3');
    await knowTraveler(page, '1998-11-25');
    const heard = () => page.evaluate(() => {
      const { music } = window.__game.registry.get('context').audio;
      return { who: music.whoIsHere as string[] | null, from: music.source as string | null, level: music.far.level as number, playing: music.options.playingOf('traveller') as { lines: number; pause: number } };
    });
    await clickButton(page, 'menu', await menuButton(page, 'Back'));
    await waitForScene(page, 'profile');
    await expect.poll(async () => (await heard()).from, { timeout: 20_000 }).toBe('docks');
    const room = await heard();
    expect(room.who).toEqual(['traveller']);
    expect(room.level).toBeLessThan(1);
    expect(room.playing.lines).toBe(2);
    expect(room.playing.pause).toBeGreaterThan(0);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
    await waitForScene(page, 'keriMap');
    await expect.poll(async () => (await heard()).who).toEqual(['traveller']);
    await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', 'The jetty'));
    await waitForScene(page, 'docks');
    await expect.poll(async () => (await heard()).level).toBe(1);
    expect((await heard()).from).toBe('docks');
    expectNoErrors(errors);
  });

  /** From the menu to a place, as the student goes there. */
  async function walk(page: Page, ...ways: (readonly [from: string, way: string, to: string])[]): Promise<void> {
    await clickButton(page, 'menu', await menuButton(page, 'Back'));
    for (const [from, way, to] of [['profile', 'Door', 'keriMap'], ...ways] as const) {
      await waitForScene(page, from);
      await expect.poll(() => sceneButton(page, from, way)).toBeGreaterThanOrEqual(0);
      await clickButton(page, from, await sceneButton(page, from, way));
      await waitForScene(page, to);
    }
  }

  test('ft_1_82.AC33 on a calm evening the traveler plays a rumba alone in the hut and tells its name', async ({ page }) => {
    const errors = await openGame(page, '?sky=dusk&now=1998-12-07T12:00:00&wind=0');
    await friends(page, { traveller: 3 });
    await knowTraveler(page, '1998-12-06');
    await walk(page, ['keriMap', 'The jetty', 'docks'], ['docks', 'The thatched hut', 'docks-hut'], ['docks-hut', 'Inside the hut', 'docks-hut-inside']);
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').audio.music.tune as string | null), { timeout: 30_000 }).toBe('traveler-rumba');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/rumba.png` });
    // a tune is chosen a moment before its first note, and is told only once it is heard
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').placeSounds.tuneOf('traveller') as string | null)).toBe('traveler-rumba');
    await clickButton(page, 'docks-hut-inside', await sceneButton(page, 'docks-hut-inside', 'Traveler'));
    await saysOfTune(page, 'docks-hut-inside', 'Rumba from the Road');
    expectNoErrors(errors);
  });

  for (const { evening, day, partner, way, scene, tune } of [
    { evening: 'a waltz on the plaza with the accordionist', day: '1998-12-04', partner: 'accordionist', way: 'Village plaza', scene: 'plaza', tune: 'plaza-musette' },
    { evening: 'an Estonian waltz by the fire with the fisherman', day: '1998-12-07', partner: 'fisherman', way: 'Grassy knoll', scene: 'knoll', tune: 'knoll-labajalg' },
  ]) {
    test(`ft_1_82.AC33 once the other may be met there is ${evening}, the traveler seated with the guitar`, async ({ page }) => {
      const errors = await openGame(page, `?sky=dusk&now=${day}T12:00:00&wind=0`);
      await page.evaluate(async () => {
        const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
        profiles.practiceLogOf = () => Promise.resolve({ bars: [], droppedMs: { '1998-11-20': 3 * 3_600_000 } });
        const known = ['accordionist', 'fisherman'].flatMap((who) => [`met-${who}`, `known-${who}`]);
        await profiles.saveWorld(id, { ...(await profiles.worldOf(id))!, flags: known, band: { musicians: {}, evenings: { fisherman: { on: '1998-11-20', playedOn: '1998-11-20' } } } });
      });
      await friends(page, { traveller: 5, accordionist: 5, fisherman: 5 });
      await walk(page, ['keriMap', way, scene]);
      await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').audio.music.whoIsHere as string[] | null)).toEqual(expect.arrayContaining([partner, 'traveller']));
      expect(await page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { walkers: { stance(id: string): { seat?: string } | null } }).walkers.stance('traveller')?.seat, scene)).toBeDefined();
      await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').audio.music.tune as string | null), { timeout: 30_000 }).toBe(tune);
      if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${tune}.png` });
      expectNoErrors(errors);
    });
  }

  test('ft_1_82.AC38 ft_1_82.AC39 friends of a high level have met somewhere on any day, and play together there, each on a place of its own', async ({ page }) => {
    const errors = await openGame(page, '?sky=day&now=1998-11-24T12:00:00&wind=1');
    await page.evaluate(() => {
      const { profiles } = window.__game.registry.get('context');
      profiles.practiceLogOf = () => Promise.resolve({ bars: [], droppedMs: { '1998-11-20': 3 * 3_600_000 } });
    });
    await friends(page, allAt(11));
    await clickButton(page, 'menu', await menuButton(page, 'Back'));
    await waitForScene(page, 'profile');
    const jam = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { cast: { jams?: { scene: string; who: string[] }[] } | null }).cast?.jams?.[0] ?? null);
    await expect.poll(jam).not.toBeNull();
    const { scene, who } = (await jam())!, way = { knoll: 'Grassy knoll', docks: 'The jetty', plaza: 'Village plaza', crossroads: 'Crossroads' }[scene]!;
    expect(who.length).toBeGreaterThanOrEqual(3);
    for (const [from, press, to] of [['profile', 'Door', 'keriMap'], ['keriMap', way, scene]] as const) {
      await expect.poll(() => sceneButton(page, from, press)).toBeGreaterThanOrEqual(0);
      await clickButton(page, from, await sceneButton(page, from, press));
      await waitForScene(page, to);
    }
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').audio.music.whoIsHere as string[] | null)).toEqual(expect.arrayContaining(who));
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').audio.music.tune as string | null), { timeout: 30_000 }).toMatch(/^jam-/);
    await page.waitForTimeout(process.env.SHOT_DIR ? 4000 : 0);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/jam-${scene}.png` });
    const at = await page.evaluate(([key, ids]) => { const { walkers } = window.__game.scene.getScene(key) as unknown as { walkers: { stance(id: string): { x: number; y: number } | null } }; return ids.map((id) => { const s = walkers.stance(id); return s && `${s.x},${s.y}`; }); }, [scene, who] as const);
    expect(new Set(at).size).toBe(who.length);
    expect(at).not.toContain(null);
    expectNoErrors(errors);
  });

  test('ft_1_82.AC35 a rainy evening in the hut may begin with a slow bossa', async ({ page }) => {
    const errors = await openGame(page, '?sky=dusk&now=1998-12-05T12:00:00&wind=0&weather=rain');
    await friends(page, { traveller: 3 });
    await walk(page, ['keriMap', 'The jetty', 'docks'], ['docks', 'The thatched hut', 'docks-hut']);
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').audio.music.tune as string | null), { timeout: 30_000 }).toBe('traveler-bossa');
    expectNoErrors(errors);
  });

  test('ft_1_82.AC28 where everybody is shown the three of the evening still sit round the fire', async ({ page }) => {
    const errors = await openGame(page, '?actors=1&sky=dusk&now=1998-11-26T12:00:00&wind=1');
    await page.evaluate(() => { window.__game.registry.get('context').profiles.practiceLogOf = () => Promise.resolve({ bars: [], droppedMs: { '1998-11-20': 3 * 3_600_000 } }); });
    await friends(page, allAt(5));
    // a new outing, settled with that practice
    await open(page, 'profile');
    await waitForScene(page, 'profile');
    await open(page, 'knoll');
    await waitForScene(page, 'knoll');
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { walkers: { stance(id: string): { seat?: string } | null } }).walkers.stance('fisherman')?.seat)).toBe('log');
    expectNoErrors(errors);
  });

  test('ft_1_82.AC23 on its day the student\'s band stands on the plaza, found from the map, and plays one tune after another', async ({ page }) => {
    const errors = await openGame(page, '?actors=1&now=1998-11-28T12:00:00&wind=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
      const won = (job: string) => ({ rounds: 3, provenOn: '1998-11-20', joinedOn: '1998-11-21', job });
      await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters: { sailor: { on: false }, puuvaim: { on: false } } } });
      await profiles.saveWorld(id, { ...(await profiles.worldOf(id))!, flags: ['met-fisherman', 'known-fisherman', 'met-accordionist', 'known-accordionist'], band: { musicians: { fisherman: won('second'), accordionist: won('chords'), scholar: won('tune') } } });
    });
    await clickButton(page, 'menu', await menuButton(page, 'Back'));
    await waitForScene(page, 'profile');
    await expect.poll(() => sceneButton(page, 'profile', 'Door')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
    await waitForScene(page, 'keriMap');
    await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', 'Village plaza'));
    await waitForScene(page, 'plaza');
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').audio.music.whoIsHere as string[] | null)).toEqual(expect.arrayContaining(['fisherman', 'accordionist', 'scholar']));
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/fair.png` });
    // the plan is stepped ahead of the audio clock, as above: two tunes of theirs, no quiet one between
    await expect.poll(() => page.evaluate(() => {
      const { music, context } = window.__game.registry.get('context').audio, w = window as unknown as { ahead?: number; heardHere?: string[] };
      w.ahead = (w.ahead ?? (context.currentTime as number)) + 4;
      music.tick(w.ahead);
      const heard = (w.heardHere ??= []), now = music.tune as string | null;
      if (now !== null && now !== heard.at(-1)) heard.push(now);
      const theirs = heard.map((id) => /^(up-she-rises|dear-augustin|ode-to-joy)$/.test(id));
      return theirs.some((is, i) => is && theirs[i + 1] === true);
    }), { timeout: 90_000 }).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_40.AC4 the settings book steps the place sounds and keeps the step for the player', async ({ page }) => {
    // the screens are opened directly, so the page stops at the player list
    const errors = await openGame(page, undefined, 'en', 'profiles');
    const volume = () => page.evaluate(() => window.__game.registry.get('context').profiles.ambienceVolume as number);
    expect(await volume()).toBe(2);
    await open(page, 'settings', { page: 2 });
    await waitForScene(page, 'settings');
    // a press goes quieter first, and from off round to the loudest
    await press(page, 'Place sounds medium');
    await expect.poll(volume).toBe(1);
    await press(page, 'Place sounds quiet');
    await expect.poll(volume).toBe(0);
    await press(page, 'No sounds of the place');
    await expect.poll(volume).toBe(3);
    expectNoErrors(errors);
  });

  test('ft_1_41.AC4 the Sound page steps the music and keeps the step for the player', async ({ page }) => {
    const errors = await openGame(page, undefined, 'en', 'profiles');
    const volume = () => page.evaluate(() => window.__game.registry.get('context').profiles.musicVolume as number);
    expect(await volume()).toBe(2);
    await open(page, 'settings', { page: 2 });
    await waitForScene(page, 'settings');
    // quieter first, and from off round to the loudest, as the place sounds
    await press(page, 'Music medium');
    await expect.poll(volume).toBe(1);
    await press(page, 'Music quiet');
    await expect.poll(volume).toBe(0);
    await press(page, 'No music');
    await expect.poll(volume).toBe(3);
    expectNoErrors(errors);
  });

  test('ft_1_42.AC4 the Sound page steps the sound effects and keeps the step for the player', async ({ page }) => {
    const errors = await openGame(page, undefined, 'en', 'profiles');
    const volume = () => page.evaluate(() => window.__game.registry.get('context').profiles.effectsVolume as number);
    expect(await volume()).toBe(2);
    await open(page, 'settings', { page: 2 });
    await waitForScene(page, 'settings');
    await press(page, 'Sound effects medium');
    await expect.poll(volume).toBe(1);
    expectNoErrors(errors);
  });
});
