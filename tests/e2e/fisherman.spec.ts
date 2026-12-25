// Covers ft_1_22.AC1 and AC10 for the second character, the Prangli fisherman: he stands in the docks' hut, is "???"
// until asked who he is, and tells where his first tune comes from before teaching it; and ft_1_25.AC7, AC8: a student
// meets him in an open scene, and he moves on; and what he says to a student he meets again (ft_1_22.AC15, ft_1_25.AC10).
import { type Page } from '@playwright/test';
import { strings, type StringKey } from '../../src/core/text/strings';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, letGameRun, openGame, sceneButton, waitForScene, type PageErrors } from './helpers';

/** Inside the hut on the boulder: the docks' characters stand there. */
const HUT = 'docks-hut-inside';

interface TalkState { showing: 'line' | 'student' | 'choices'; node: string; line: string; choices: string[] }

const talk = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('docks-hut-inside') as unknown as { talkState: TalkState | null }).talkState);
const world = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id)) as { flags: string[] };
});

/** The hut with its characters standing (`?actors=1`). */
async function openHut(page: Page, more = '', before: () => Promise<void> = async () => undefined): Promise<PageErrors> {
  const errors = await openGame(page, `?actors=1${more}`);
  await before();
  await page.evaluate(() => {
    window.__game.scene.stop('menu');
    window.__game.scene.start('docks-hut-inside');
  });
  await waitForScene(page, HUT);
  await letGameRun(page, 3, 50);
  return errors;
}

/** Press Space until the talk shows its choices (or ends). */
async function pressToChoices(page: Page): Promise<void> {
  for (let i = 0; i < 12; i++) {
    const state = await talk(page);
    if (!state || state.showing === 'choices') return;
    await page.keyboard.press('Space');
  }
}

test.describe('the fisherman on the open island (ft_1_25.AC7)', () => {
  test('ft_1_25.AC7 a student with practice behind them finds him from the room and the map, in one open place, and may ask for his song', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), player = profiles.profiles[0].id;
      // he comes today for sure, and nobody else does
      if (!(await profiles.saveCurriculum(player, { base: 85, pieces: [], calendar: [], cast: { characters: { fisherman: { chance: 1 }, ...Object.fromEntries(['puuvaim', 'traveller', 'accordionist', 'scholar', 'birdwatcher', 'fiddler', 'technician'].map((id) => [id, { on: false }])) } } }))) throw new Error('the curriculum was not saved');
    });
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    // an hour of practice: he may be met after 30 minutes
    await page.evaluate(async () => {
      const start = Date.now() - 2 * 3_600_000;
      const bars = Array.from({ length: 121 }, (_, i) => ({ at: new Date(start + i * 30_000).toISOString(), pieceId: 'little-steps', bar: 0, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [] }));
      if (!(await window.__game.registry.get('context').profiles.recordBarPlays(bars))) throw new Error('the practice was not kept');
    });
    // in anew: he moves on with the practice only once the student is in the room again (ft_1_25.AC8), on some days to another place; there Kiur says where he stands
    await page.evaluate(() => { (window.__game.scene.getScene('profile') as unknown as { scene: { restart(): void } }).scene.restart(); });
    await letGameRun(page, 3, 50);
    await waitForScene(page, 'profile');
    const told = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { talkState: { text: string } | null }).talkState?.text ?? '');
    await expect.poll(told).toMatch(/^A fisherman stands .* Someone from Prangli\?$/);
    const kiur = await told();
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
    const found: string[] = [];
    for (const [name, scene] of [['Grassy knoll', 'knoll'], ['Crossroads', 'crossroads'], ['Village plaza', 'plaza'], ['The jetty', 'docks']] as const) {
      await waitForScene(page, 'keriMap');
      let key: string = scene;
      await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', name));
      await waitForScene(page, key);
      await page.waitForFunction((k) => (window.__game.scene.getScene(k) as unknown as { today: unknown }).today !== null, key);
      await letGameRun(page, 3, 50);
      const place = key;
      // the docks' characters are met in the hut, two ways on
      if (place === 'docks') {
        for (const [from, way, to] of [['docks', 'The thatched hut', 'docks-hut'], ['docks-hut', 'Inside the hut', HUT]] as const) {
          await clickButton(page, from, await sceneButton(page, from, way));
          await waitForScene(page, to);
          await letGameRun(page, 3, 50);
        }
        key = HUT;
        await page.waitForFunction((k) => (window.__game.scene.getScene(k) as unknown as { today: unknown }).today !== null, key);
      }
      const him = await sceneButton(page, key, '???');
      if (him >= 0) {
        found.push(place);
        await clickButton(page, key, him);
        const line = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkState: TalkState | null }).talkState, key);
        await expect.poll(line).toMatchObject({ node: 'hello', line: 'talk.fisherman.hello' });
        for (let i = 0; i < 12 && (await line())?.showing !== 'choices'; i++) await page.keyboard.press('Space');
        expect((await line())?.choices).toContain('talk.fisherman.askTeach');
        await page.keyboard.press('Escape');
        await expect.poll(line).toBeNull();
      }
      await page.keyboard.press('Escape');
    }
    expect(found).toHaveLength(1);
    // and that is where he was
    const where = { knoll: 'by the bonfire place', crossroads: 'at the crossroads', plaza: 'on the village plaza', docks: 'at the docks' }[found[0]!];
    expect(kiur).toBe(`A fisherman stands ${where}. Someone from Prangli?`);
    expectNoErrors(errors);
  });
});

test.describe('the fisherman moves on (ft_1_25.AC8)', () => {
  /** Practice of `count` half minutes, the last of them ending at `until`. */
  const practise = (page: Page, until: string, count: number) => page.evaluate(async ([end, n]) => {
    const bars = Array.from({ length: n + 1 }, (_, i) => ({ at: new Date(Date.parse(end) - (n - i) * 30_000).toISOString(), pieceId: 'little-steps', bar: 0, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [] }));
    if (!(await window.__game.registry.get('context').profiles.recordBarPlays(bars))) throw new Error('the practice was not kept');
  }, [until, count] as const);
  /** From the map into a scene; where the fisherman is, as the scene has it. */
  const whereIn = async (page: Page, name: string, key: string) => {
    await waitForScene(page, 'keriMap');
    await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', name));
    await waitForScene(page, key);
    const today = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { today: { picked: Record<string, string> } | null }).today?.picked.fisherman ?? null, key);
    await expect.poll(today).not.toBeNull();
    return today();
  };

  test('ft_1_25.AC8 ft_1_24.AC5 ft_1_24.AC10 ten more minutes of practice move him, but only once the student has been back in the room, and the map shows him walking', async ({ page }) => {
    test.slow(); // he walks into the scene at his own pace
    // a day whose seventh move takes him from the plaza to the crossroads
    const errors = await openGame(page, '?device=virtual&now=1998-06-21T15:00:00', 'en', 'profiles');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), player = profiles.profiles[0].id;
      if (!(await profiles.saveCurriculum(player, { base: 85, pieces: [], calendar: [], cast: { characters: { fisherman: { chance: 1 }, ...Object.fromEntries(['puuvaim', 'traveller', 'accordionist', 'scholar', 'birdwatcher', 'fiddler', 'technician'].map((id) => [id, { on: false }])) } } }))) throw new Error('the curriculum was not saved');
    });
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await practise(page, '1998-06-21T13:00:00', 121);
    // into the menu and back, so the room reads the practice
    await page.evaluate(() => { window.__game.scene.stop('profile'); window.__game.scene.start('profile'); });
    await waitForScene(page, 'profile');
    await letGameRun(page, 5, 100);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
    expect(await whereIn(page, 'Village plaza', 'plaza')).toBe('plaza');
    // practice while the student is out changes nothing until they have been home
    await practise(page, '1998-06-21T14:00:00', 21);
    await page.keyboard.press('Escape');
    expect(await whereIn(page, 'Crossroads', 'crossroads')).toBe('plaza');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'keriMap');
    await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', "Warden's house"));
    await waitForScene(page, 'profile');
    await letGameRun(page, 5, 100);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
    // ft_1_24.AC5 the map shows him on his way, once
    await waitForScene(page, 'keriMap');
    const walking = () => page.evaluate(() => (window.__game.scene.getScene('keriMap') as unknown as { walking: string[] }).walking);
    await expect.poll(walking).toEqual(['fisherman']);
    if (process.env.SHOT_DIR) for (const i of [1, 2, 3]) {
      await letGameRun(page, 30, 500);
      await page.screenshot({ path: `${process.env.SHOT_DIR}/walk-${i}.png` });
    }
    // ft_1_24.AC10 the student is there before him: he comes in, and then stands on his place
    expect(await whereIn(page, 'Crossroads', 'crossroads')).toBe('crossroads');
    const stance = () => page.evaluate(() => (window.__game.scene.getScene('crossroads') as unknown as { stanceOf(id: string): { walking: boolean; x: number } | null }).stanceOf('fisherman'));
    await expect.poll(stance).toMatchObject({ walking: true });
    // his frames are cast first, one by one, and then he walks for a quarter of a minute: over 40 s in all on a slow machine
    await expect.poll(stance, { timeout: 90_000 }).toMatchObject({ walking: false, x: 506 });
    await page.keyboard.press('Escape');
    await waitForScene(page, 'keriMap');
    await letGameRun(page, 5, 500);
    expect(await walking()).toEqual([]);
    expectNoErrors(errors);
  });
});

test.describe('the Prangli fisherman at the docks', () => {
  test('ft_1_25.AC10 met again, he says how many more tunes bring him to the village', async ({ page }) => {
    const errors = await openHut(page, '&wind=1&now=1998-06-03T12:00:00', () => page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), id = profiles.profile.id, met = { firstDay: '1998-06-01', lastDay: '1998-06-01', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } };
      await profiles.saveWorld(id, { ...(await profiles.worldOf(id))!, flags: ['met-fisherman', 'known-fisherman'], met: { fisherman: met } });
    }));
    await page.waitForFunction((k) => (window.__game.scene.getScene(k) as unknown as { today: unknown }).today !== null, HUT);
    await expect.poll(() => sceneButton(page, HUT, 'Fisherman')).toBeGreaterThanOrEqual(0);
    await clickButton(page, HUT, await sceneButton(page, HUT, 'Fisherman'));
    await expect.poll(() => talk(page)).toMatchObject({ showing: 'line', line: 'talk.fisherman.recall.waits', words: { left: 5 } });
    if (process.env.SHOT_DIR) {
      await letGameRun(page, 5, 100);
      await page.screenshot({ path: `${process.env.SHOT_DIR}/waits.png` });
    }
    expectNoErrors(errors);
  });

  test('ft_1_22.AC15 met again, he may tell where the traveler stands today', async ({ page }) => {
    const errors = await openHut(page, '&wind=1&now=1998-06-08T12:00:00', () => page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), id = profiles.profile.id, met = { firstDay: '1998-06-07', lastDay: '1998-06-07', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } };
      // the traveler comes to ask for a piece the student has learned
      await profiles.saveLearnProgress('au-clair-de-la-lune', { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-05-01', learnedAt: '1998-05-01T10:00:00.000Z' });
      await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { sent: [{ wanderer: 'traveller', day: '1998-06-08' }] } });
      await profiles.saveWorld(id, { ...(await profiles.worldOf(id))!, flags: ['met-fisherman', 'known-fisherman'], met: { fisherman: met } });
    }));
    await page.waitForFunction((k) => (window.__game.scene.getScene(k) as unknown as { today: unknown }).today !== null, HUT);
    await expect.poll(() => sceneButton(page, HUT, 'Fisherman')).toBeGreaterThanOrEqual(0);
    await clickButton(page, HUT, await sceneButton(page, HUT, 'Fisherman'));
    const scene = await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { today: { wanderers: Record<string, { scene: string }> } }).today.wanderers['traveller']!.scene, HUT);
    await expect.poll(() => talk(page)).toMatchObject({ showing: 'line', line: 'talk.fisherman.sees.traveller', words: { place: strings[`map.scene.${scene}.at` as StringKey] } });
    if (process.env.SHOT_DIR) {
      await letGameRun(page, 5, 100);
      await page.screenshot({ path: `${process.env.SHOT_DIR}/sees.png` });
    }
    expectNoErrors(errors);
  });

  test('ft_1_22.AC10 the fisherman is "???" until asked who he is; then his name shows and he tells about his first tune', async ({ page }) => {
    const errors = await openHut(page);
    expect(await sceneButton(page, HUT, 'Fisherman')).toBe(-1);
    await clickButton(page, HUT, await sceneButton(page, HUT, '???'));
    await expect.poll(() => talk(page)).toMatchObject({ showing: 'line', node: 'hello', line: 'talk.fisherman.hello' });
    await pressToChoices(page);
    expect(await talk(page)).toMatchObject({ showing: 'choices', node: 'ask', choices: ['talk.fisherman.askWho', 'talk.fisherman.askTeach', 'talk.fisherman.askLater'] });
    await page.keyboard.press('Enter'); // "Who are you?"
    await pressToChoices(page);
    expect(await talk(page)).toMatchObject({ showing: 'choices', node: 'who' });
    expect((await world(page)).flags).toEqual(expect.arrayContaining(['met-fisherman', 'known-fisherman']));
    await page.keyboard.press('Enter'); // "Teach me a song!": he says where it comes from first
    await expect.poll(() => talk(page)).toMatchObject({ line: 'talk.fisherman.askTeach' });
    await page.keyboard.press('Space');
    expect(await talk(page)).toMatchObject({ showing: 'line', node: 'teach', line: 'piece.fisherman-1.about' });
    await waitForScene(page, HUT);
    expectNoErrors(errors);
  });

  test('ft_1_22.AC1 he is met inside the hut only: from the docks and from the sea he is only seen, and a press on him takes the way to the hut', async ({ page }) => {
    const errors = await openGame(page, '?actors=1');
    const actors = (scene: string) => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { stanceOf(id: string): unknown }).stanceOf('fisherman') !== null, scene);
    const seen: Record<string, { stands: boolean; pressed: boolean }> = {};
    for (const scene of ['docks', 'docks-hut', HUT]) {
      await page.evaluate((key) => {
        for (const other of ['menu', 'docks', 'docks-hut', 'docks-hut-inside']) window.__game.scene.stop(other);
        window.__game.scene.start(key);
      }, scene);
      await waitForScene(page, scene);
      await letGameRun(page, 3, 50);
      seen[scene] = { stands: await actors(scene), pressed: (await sceneButton(page, scene, '???')) >= 0 };
    }
    expect(seen).toEqual({ docks: { stands: true, pressed: false }, 'docks-hut': { stands: true, pressed: false }, [HUT]: { stands: true, pressed: true } });
    expectNoErrors(errors);
  });
});
