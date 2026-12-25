// Covers ft_1_73.AC1, ft_1_73.AC2, ft_1_73.AC3, ft_1_73.AC5, ft_1_73.AC6, ft_1_73.AC12, ft_1_73.AC13, ft_1_73.AC14, ft_1_73.AC15.
// A character who is unwell asks for help in its talk; the rounds are played, and it is well (ft_1_73).
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, expectNoErrors, heldAsWritten, menuButton, openGame, playAtPace, playHeld, playWithVirtualPiano, sceneButton, sceneTexts, waitForScene } from './helpers';

const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  // the dev switch's demo cast is no part of the picture
  await page.evaluate(() => {
    const root = (window.__game.scene.getScenes(true).find((s) => ['knoll', 'docks'].includes(s.scene.key)) as unknown as { root?: Phaser.GameObjects.Container } | undefined)?.root;
    for (const o of root?.list ?? []) if (/^actor:(kiur|villager|placeholder)$/.test(o.name) || (o as unknown as { text?: string }).text === 'placeholder') (o as unknown as { setVisible(on: boolean): void }).setVisible(false);
  });
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

const talk = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { talkState: { node: string; showing: string } | null }).talkState);
const thought = (page: Page) => page.evaluate(() => ((window.__game.scene.getScene('knoll') as unknown as { root: Phaser.GameObjects.Container }).root.getByName('ailment:puuvaim') as unknown as { visible: boolean } | null)?.visible ?? false);
const helped = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id))?.helped?.puuvaim ?? null;
});
/** What Settings would open this screen with again. */
const afterSettings = (page: Page, key: 'knoll' | 'transpose') => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { settingsReturnData(): unknown }).settingsReturnData(), key);
/** The rounds as the screen holds them: the keys still asked and what the character's help stands at. */
const rounds = (page: Page) => page.evaluate(() => {
  const v = window.__game.scene.getScene('transpose') as unknown as { phase: string; ask: { rounds: number; well: boolean } | null; round: { asked: number[]; moved: { notes: { midi: number }[] } } };
  return { phase: v.phase, rounds: v.ask?.rounds, well: v.ask?.well, asked: v.round.asked.map((i) => v.round.moved.notes[i]!.midi) };
});

/** A student who has learned `pieces` and met the oak spirit, on the way from the pieces to the knoll: the room, its door, the map. */
async function walkToKnoll(page: Page, pieces: readonly string[], lang: 'en' | 'et' = 'en') {
  const errors = await openGame(page, '?device=virtual&actors=1', lang);
  await page.evaluate(async ({ learned, others }) => {
    const { profiles } = window.__game.registry.get('context');
    for (const piece of learned) await profiles.saveLearnProgress(piece, { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z' });
    const world = await profiles.worldOf(profiles.profile.id);
    // the traveler, whose turn comes first, stays away; whoever else may be unwell was made well yesterday
    const yesterday = new Date(Date.now() - 86_400_000).toLocaleDateString('sv');
    await profiles.saveCurriculum(profiles.profile.id, { base: 85, pieces: [], calendar: [], cast: { characters: { traveller: { on: false } } } });
    await profiles.saveWorld(profiles.profile.id, { ...world!, helped: Object.fromEntries(others.map((id) => [id, { rounds: 0, wellOn: yesterday }])), flags: ['met-puuvaim', 'known-puuvaim'], met: { puuvaim: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
  }, { learned: [...pieces], others: ['fisherman', 'accordionist', 'scholar', 'technician', 'birdwatcher', 'fiddler'] });
  if (lang === 'et') {
    await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('knoll'); });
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

/** Press Space until the talk shows its choices (or ends). */
async function pressToChoices(page: Page): Promise<void> {
  for (let i = 0; i < 12; i++) {
    const state = await talk(page);
    if (!state || state.showing === 'choices') return;
    await page.keyboard.press('Space');
  }
}

/** Pick the first choice, and through what is said after it. */
async function askToHelp(page: Page): Promise<void> {
  await pressToChoices(page);
  await page.keyboard.press('1');
  for (let i = 0; i < 12 && (await talk(page).catch(() => null)) !== null; i++) await page.keyboard.press('Space');
  await waitForScene(page, 'transpose');
}

/** The notes on the staff of the steady-beat rounds, each once. */
const tuneOf = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('steady') as unknown as { round: { tune: { notes: { midi: number; tick: number }[] } } }).round.tune.notes.map(({ midi, tick }) => ({ midi, tick })));

test.describe('A character who is unwell (ft_1_73)', () => {
  test('ft_1_73.AC1 ft_1_73.AC2 ft_1_73.AC6 the oak spirit thinks of its broken branch and asks for help; the rounds are played, help kept when the student leaves between them, and it is well', async ({ page }) => {
    const errors = await walkToKnoll(page, ['au-clair-de-la-lune']);
    await expect.poll(() => thought(page)).toBe(true);
    await shot(page, 'oak-1-thought');
    await clickButton(page, 'knoll', await sceneButton(page, 'knoll', 'Oak spirit'));
    await expect.poll(async () => (await talk(page))?.node).toBe('unwell');
    // its words stand where the thought stood
    await expect.poll(() => thought(page)).toBe(false);
    await shot(page, 'oak-2-asks');
    await pressToChoices(page);
    await shot(page, 'oak-3-choices');
    await askToHelp(page);
    expect(await rounds(page)).toMatchObject({ phase: 'play', rounds: 0, well: false });
    // the character's rounds carry its picture and not the trainer's steps
    expect(await sceneTexts(page, 'transpose')).not.toContain('1/5');
    await shot(page, 'oak-4-round');
    await playWithVirtualPiano(page, (await rounds(page)).asked);
    await expect.poll(() => rounds(page)).toMatchObject({ phase: 'over', rounds: 1 });
    // away and back: the help so far is kept, and it still asks
    await clickToolbar(page, 'back');
    await waitForScene(page, 'knoll');
    expect(await helped(page)).toMatchObject({ rounds: 1, of: 'broken-branch' });
    await expect.poll(() => thought(page)).toBe(true);
    await clickButton(page, 'knoll', await sceneButton(page, 'knoll', 'Oak spirit'));
    await expect.poll(async () => (await talk(page))?.node).toBe('unwell');
    await askToHelp(page);
    for (const done of [2, 3]) {
      await expect.poll(() => rounds(page).then((r) => r.phase)).toBe('play');
      await playWithVirtualPiano(page, (await rounds(page)).asked);
      await expect.poll(() => rounds(page)).toMatchObject({ phase: 'over', rounds: done, well: done === 3 });
      // Settings opened now leads back to the same count
      expect(await afterSettings(page, 'transpose')).toMatchObject({ ask: { helped: done } });
      if (done === 3) await shot(page, 'oak-5-well');
      // the strip's button does not wait for the mended tune to end
      await clickButton(page, 'transpose', await sceneButton(page, 'transpose', 'Next round (or any key)'));
    }
    // back by itself: the spirit says that it is well, and thinks of the branch no more
    await waitForScene(page, 'knoll');
    await expect.poll(async () => (await talk(page))?.node).toBe('helped');
    expect(await thought(page)).toBe(false);
    await shot(page, 'oak-6-helped');
    // and a thanks once heard is not said again after Settings
    expect((await afterSettings(page, 'knoll') as { helped?: string }).helped).toBeUndefined();
    expect(await helped(page)).toMatchObject({ rounds: 0, wellOn: expect.any(String) });
    expectNoErrors(errors);
  });

  test('ft_1_73.AC1 it asks nothing of a student who has no learned tune, or whose teacher switched transposing off', async ({ page }) => {
    const errors = await walkToKnoll(page, []);
    await expect.poll(() => sceneButton(page, 'knoll', 'Oak spirit')).toBeGreaterThanOrEqual(0);
    expect(await thought(page)).toBe(false);
    // a learned tune, and he asks at the next visit; the teacher's switch off, and he does not
    const again = async (transpose: boolean) => {
      await page.evaluate(async (on) => {
        const { profiles } = window.__game.registry.get('context');
        await profiles.saveLearnProgress('au-clair-de-la-lune', { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z' });
        await profiles.updateLearnSettings({ transpose: on });
        window.__game.scene.start('knoll');
      }, transpose);
      await waitForScene(page, 'knoll');
    };
    await again(true);
    await expect.poll(() => thought(page)).toBe(true);
    await again(false);
    // the world is read once the backpack or the cast is drawn: the talk opens only after it
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { talkTo(id: string): Promise<boolean> }).talkTo('puuvaim'))).toBe(true);
    expect((await talk(page))?.node).toBe('menu');
    expectNoErrors(errors);
  });
});

test.describe('Characters unwell round the island (ft_1_73, ft_1_76, ft_1_91, ft_1_92)', () => {
  /** Who asks, and where it stands. */
  type Who = { id: 'fisherman' | 'accordionist' | 'scholar' | 'technician' | 'birdwatcher' | 'fiddler'; at: 'docks' | 'plaza' };
  const FISHERMAN: Who = { id: 'fisherman', at: 'docks' }, ACCORDIONIST: Who = { id: 'accordionist', at: 'plaza' }, SCHOLAR: Who = { id: 'scholar', at: 'plaza' }, TECHNICIAN: Who = { id: 'technician', at: 'plaza' };
  type Place = { talkState: { node: string; showing: string } | null; talkTo(id: string): Promise<boolean>; root: Phaser.GameObjects.Container };
  const node = (page: Page, { at }: Who) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Place).talkState?.node ?? null, at);
  const thinks = (page: Page, who: Who) => page.evaluate(({ id, at }) => (window.__game.scene.getScene(at) as unknown as Place).root.getByName(`ailment:${id}`) !== null, who);
  const round = (page: Page) => page.evaluate(() => {
    const v = window.__game.scene.getScene('modes') as unknown as { phase: string; ask: { rounds: number; well: boolean } | null; round: { to: number; asked: number[]; turned: { notes: { midi: number }[] } } };
    return { phase: v.phase, to: v.round.to, well: v.ask?.well, keys: v.round.asked.map((i) => v.round.turned.notes[i]!.midi) };
  });
  const days = [
    { wish: 'company', lang: 'en', of: 'lone-boat', to: 3, asks: 'lonely', thanks: 'kept-company' },
    { wish: 'cheering up', lang: 'et', of: 'grey-sky', to: 0, asks: 'grey', thanks: 'cheered' },
  ] as const;
  /** The scene with `who` one round from well with `picture`, so the day need not draw it; `settings`, the teacher's switches. */
  const visit = async (page: Page, who: Who, picture: string, lang: 'en' | 'et', settings: { joined?: boolean; byEar?: boolean; slow?: boolean } = {}) => {
    const errors = await openGame(page, '?device=virtual&actors=1', lang);
    await page.evaluate(async ({ of, who, at, switches }) => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
      await profiles.saveLearnProgress('au-clair-de-la-lune', { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z' });
      await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters: { traveller: { on: false } } } });
      await profiles.updateLearnSettings(switches);
      const world = await profiles.worldOf(id);
      await profiles.saveWorld(id, { ...world!, flags: [`met-${who}`, `known-${who}`], met: { [who]: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } } }, helped: { [who]: { rounds: 2, on: new Date().toLocaleDateString('sv'), of } } });
      window.__game.scene.stop('menu');
      window.__game.scene.start(at);
    }, { of: picture, who: who.id, at: who.at, switches: settings });
    await waitForScene(page, who.at);
    return errors;
  };
  /** There it asks, and through what it says to the rounds of `rounds`. */
  const asked = async (page: Page, who: Who, picture: string, asks: string, rounds: string, lang: 'en' | 'et') => {
    const errors = await visit(page, who, picture, lang);
    await expect.poll(() => thinks(page, who)).toBe(true);
    await shot(page, `${picture}-1-thought`);
    await expect.poll(() => page.evaluate(({ id, at }) => (window.__game.scene.getScene(at) as unknown as Place).talkTo(id), who)).toBe(true);
    expect(await node(page, who)).toBe(asks);
    await shot(page, `${picture}-2-asks`);
    const showing = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Place).talkState?.showing ?? null, who.at);
    for (let i = 0; i < 12 && (await showing()) !== 'choices'; i++) await page.keyboard.press('Space');
    await page.keyboard.press('1');
    for (let i = 0; i < 12 && (await showing().catch(() => null)) !== null; i++) await page.keyboard.press('Space');
    await waitForScene(page, rounds);
    return errors;
  };
  /** On from the last round: back where it stands `who` says `thanks`, and the help is kept. */
  const thanked = async (page: Page, who: Who, rounds: string, thanks: string, of: string) => {
    await page.evaluate((k) => { (window.__game.scene.getScene(k) as unknown as { next(): void }).next(); }, rounds);
    await waitForScene(page, who.at);
    await expect.poll(() => node(page, who)).toBe(thanks);
    expect(await page.evaluate(async (id) => {
      const { profiles } = window.__game.registry.get('context');
      return (await profiles.worldOf(profiles.profile.id))?.helped?.[id];
    }, who.id)).toMatchObject({ rounds: 0, of });
  };
  for (const { wish, lang, of, to, asks, thanks } of days) {
    test(`ft_1_73.AC5 he asks for ${wish}, the rounds are played that way, and he is well`, async ({ page }) => {
      const errors = await asked(page, FISHERMAN, of, asks, 'modes', lang);
      expect(await round(page)).toMatchObject({ phase: 'play', well: false, to });
      await shot(page, `${of}-3-round`);
      await playWithVirtualPiano(page, (await round(page)).keys);
      await expect.poll(() => round(page)).toMatchObject({ phase: 'over', well: true });
      await shot(page, `${of}-4-well`);
      await thanked(page, FISHERMAN, 'modes', thanks, of);
      expectNoErrors(errors);
    });
  }

  test('ft_1_73.AC6 with a sore throat he asks for the oak spirit\'s rounds in his own words, under his own picture, and is well', async ({ page }) => {
    const errors = await asked(page, FISHERMAN, 'sore-throat', 'hoarse', 'transpose', 'et');
    expect(await rounds(page)).toMatchObject({ phase: 'play', rounds: 2, well: false });
    await shot(page, 'sore-throat-3-round');
    await playWithVirtualPiano(page, (await rounds(page)).asked);
    await expect.poll(() => rounds(page)).toMatchObject({ phase: 'over', well: true });
    await shot(page, 'sore-throat-4-well');
    await thanked(page, FISHERMAN, 'transpose', 'voice-back', 'sore-throat');
    expectNoErrors(errors);
  });

  test('ft_1_73.AC12 the accordionist, whose bellows leak, asks for a tune with its notes joined, and patches them', async ({ page }) => {
    const errors = await asked(page, ACCORDIONIST, 'leaking-bellows', 'bellows-leak', 'joined', 'en');
    const joined = () => page.evaluate(() => {
      const v = window.__game.scene.getScene('joined') as unknown as { phase: string; ask: { rounds: number; well: boolean }; round: { tune: { notes: { midi: number; tick: number; dur: number }[] }; asked: (string | null)[] } };
      return { phase: v.phase, rounds: v.ask.rounds, well: v.ask.well, notes: v.round.tune.notes.map(({ midi, tick, dur }) => ({ midi, tick, dur })), asked: [...v.round.asked] };
    });
    const round = await joined();
    expect(round).toMatchObject({ phase: 'play', rounds: 2, well: false });
    await shot(page, 'leaking-bellows-3-round');
    await playHeld(page, round.notes, heldAsWritten(round.asked));
    await expect.poll(joined).toMatchObject({ phase: 'over', well: true });
    await shot(page, 'leaking-bellows-4-well');
    await thanked(page, ACCORDIONIST, 'joined', 'bellows-hold', 'leaking-bellows');
    await shot(page, 'leaking-bellows-5-thanks');
    expectNoErrors(errors);
  });

  test('ft_1_73.AC13 the Tartu student, whose notebook the rain washed, asks for the missing notes by ear, and reads on', async ({ page }) => {
    const errors = await asked(page, SCHOLAR, 'washed-notebook', 'notebook-washed', 'byEar', 'en');
    const found = () => page.evaluate(() => {
      const v = window.__game.scene.getScene('byEar') as unknown as { phase: string; ask: { rounds: number; well: boolean }; round: { missing: number[]; written: { notes: { midi: number }[] } } };
      return { phase: v.phase, rounds: v.ask.rounds, well: v.ask.well, missing: v.round.missing.map((i) => v.round.written.notes[i]!.midi) };
    });
    const round = await found();
    expect(round).toMatchObject({ phase: 'play', rounds: 2, well: false });
    await shot(page, 'washed-notebook-3-round');
    await playWithVirtualPiano(page, round.missing);
    await expect.poll(found).toMatchObject({ phase: 'over', well: true });
    await shot(page, 'washed-notebook-4-well');
    await thanked(page, SCHOLAR, 'byEar', 'notebook-whole', 'washed-notebook');
    await shot(page, 'washed-notebook-5-thanks');
    expectNoErrors(errors);
  });

  test('ft_1_73.AC14 the lamp technician, who cannot sleep, asks for a tune to be held slow, and sleeps', async ({ page }) => {
    const errors = await asked(page, TECHNICIAN, 'wide-awake', 'cannot-sleep', 'slow', 'en');
    const held = () => page.evaluate(() => {
      const v = window.__game.scene.getScene('slow') as unknown as { phase: string; ask: { rounds: number; well: boolean }; round: { tune: { notes: { midi: number; tick: number }[]; tempoMap: { bpm: number }[] } } };
      return { phase: v.phase, rounds: v.ask.rounds, well: v.ask.well, notes: v.round.tune.notes.map(({ midi, tick }) => ({ midi, tick })), quarterMs: 60_000 / v.round.tune.tempoMap[0]!.bpm };
    });
    const round = await held();
    expect(round).toMatchObject({ phase: 'play', rounds: 2, well: false });
    await shot(page, 'wide-awake-3-round');
    await playAtPace(page, round.notes, round.quarterMs);
    await expect.poll(held).toMatchObject({ phase: 'over', well: true });
    await shot(page, 'wide-awake-4-well');
    await thanked(page, TECHNICIAN, 'slow', 'sleep-came', 'wide-awake');
    await shot(page, 'wide-awake-5-thanks');
    expectNoErrors(errors);
  });

  for (const { who, picture, asks, rounds, thanks, lang } of [
    { who: { id: 'birdwatcher', at: 'plaza' }, picture: 'lost-nestling', asks: 'nestling-lost', rounds: 'ending', thanks: 'nestling-home', lang: 'et' },
    { who: { id: 'fiddler', at: 'plaza' }, picture: 'snapped-string', asks: 'string-snapped', rounds: 'transpose', thanks: 'string-new', lang: 'en' },
  ] as const) {
    test(`ft_1_73.AC15 the ${who.id} asks for rounds others ask for too, for a reason of its own (${picture}), and is well after them`, async ({ page }) => {
      const errors = await asked(page, who, picture, asks, rounds, lang);
      const missing = () => page.evaluate((k) => {
        const v = window.__game.scene.getScene(k) as unknown as { phase: string; ask: { well: boolean }; round: { missing?: number[]; written?: { notes: { midi: number }[] }; asked?: number[]; moved?: { notes: { midi: number }[] } } }, { round } = v;
        return { phase: v.phase, well: v.ask.well, keys: (round.missing ?? round.asked!).map((i) => (round.moved ?? round.written!).notes[i]!.midi) };
      }, rounds);
      const round = await missing();
      expect(round).toMatchObject({ phase: 'play', well: false });
      await playWithVirtualPiano(page, round.keys);
      await expect.poll(missing).toMatchObject({ phase: 'over', well: true });
      await shot(page, `${picture}-4-well`);
      await thanked(page, who, rounds, thanks, picture);
      await shot(page, `${picture}-5-thanks`);
      expectNoErrors(errors);
    });
  }

  for (const { id, who, picture, off } of [
    { id: 'ft_1_91.AC6', who: ACCORDIONIST, picture: 'leaking-bellows', off: { joined: false } },
    { id: 'ft_1_92.AC6', who: SCHOLAR, picture: 'washed-notebook', off: { byEar: false } },
    { id: 'ft_1_96.AC6', who: TECHNICIAN, picture: 'wide-awake', off: { slow: false } },
  ]) {
    test(`${id} with its trainer switched off by the teacher the ${who.id} asks for nothing, though it was helped in part`, async ({ page }) => {
      const errors = await visit(page, who, picture, 'en', off);
      await expect.poll(() => page.evaluate(({ id, at }) => (window.__game.scene.getScene(at) as unknown as Place).talkTo(id), who)).toBe(true);
      expect(await node(page, who)).toBe('menu');
      expect(await thinks(page, who)).toBe(false);
      expectNoErrors(errors);
    });
  }
});

test.describe('A homesick or seasick wanderer (ft_1_73, ft_1_75, ft_1_77)', () => {
  type Traveller = { ids: string[]; saying: string | null; asking: boolean };
  /** The screen the traveller sent today stands in, opened. */
  const findTraveller = async (page: Page): Promise<string> => {
    for (const k of ['knoll', 'docks', 'crossroads', 'plaza']) {
      await page.evaluate((s) => { for (const o of ['menu', 'profile', 'knoll', 'docks', 'crossroads', 'plaza']) window.__game.scene.stop(o); window.__game.scene.start(s); }, k);
      await waitForScene(page, k);
      await page.waitForFunction((s) => (window.__game.scene.getScene(s) as unknown as { today: unknown }).today !== null, k);
      if ((await here(page, k)).ids.includes('traveller')) return k;
    }
    throw new Error('the traveller stands nowhere');
  };
  const here = (page: Page, key: string) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { wanderersHere: Traveller }).wanderersHere, key);
  const thinks = (page: Page, key: string, of: 'ailment' | 'well') => page.evaluate(([k, name]) => ((window.__game.scene.getScene(k!) as unknown as { root: Phaser.GameObjects.Container }).root.getByName(name!) as unknown as { visible: boolean } | null)?.visible ?? false, [key, `${of}:traveller`]);
  const longing = (page: Page, key: string) => thinks(page, key, 'ailment');
  const round = (page: Page) => page.evaluate(() => {
    const v = window.__game.scene.getScene('ending') as unknown as { phase: string; ask: { rounds: number; well: boolean } | null; round: { missing: number[]; written: { notes: { midi: number }[] } } };
    return { phase: v.phase, rounds: v.ask?.rounds, well: v.ask?.well, missing: v.round.missing.map((i) => v.round.written.notes[i]!.midi) };
  });
  /** A student with a learned tune, and the traveller sent today, for `piece` when it is named; one of its two ailments switched off, so the day need not draw. */
  const send = async (page: Page, piece?: string, off: 'steady' | 'ending' = 'steady', lang: 'en' | 'et' = 'en') => {
    const errors = await openGame(page, '?device=virtual', lang);
    await page.evaluate(async ([named, never]) => {
      const { profiles } = window.__game.registry.get('context');
      await profiles.updateLearnSettings({ [never]: false });
      await profiles.saveLearnProgress('au-clair-de-la-lune', { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z' });
      const d = new Date();
      const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      await profiles.saveCurriculum(profiles.profile.id, { base: 85, pieces: [], calendar: [], cast: { sent: [{ wanderer: 'traveller', day, ...(named === undefined ? {} : { piece: named }) }] } });
    }, [piece, off] as const);
    return errors;
  };

  test('ft_1_73.AC1 ft_1_73.AC3 ft_1_73.AC6 the traveller thinks of home and asks; the student brings its tunes home, and it is well and asks for its piece again', async ({ page }) => {
    const errors = await send(page);
    const key = await findTraveller(page);
    await expect.poll(() => longing(page, key)).toBe(true);
    await shot(page, 'home-1-thought');
    await clickButton(page, key, await sceneButton(page, key, 'Traveler'));
    expect(await here(page, key)).toMatchObject({ asking: true, saying: 'Home is far, and my songs stop before their end. Will you help?' });
    await expect.poll(() => longing(page, key)).toBe(false);
    await shot(page, 'home-2-asks');
    // a press this soon would be a double tap on the traveller
    await page.waitForTimeout(700);
    await clickButton(page, key, await sceneButton(page, key, 'Help'));
    await waitForScene(page, 'ending');
    for (const done of [1, 2, 3]) {
      await expect.poll(() => round(page)).toMatchObject({ phase: 'play', rounds: done - 1 });
      if (done === 1) await shot(page, 'home-3-round');
      await playWithVirtualPiano(page, (await round(page)).missing);
      await expect.poll(() => round(page)).toMatchObject({ phase: 'over', rounds: done, well: done === 3 });
      if (done === 3) await shot(page, 'home-4-well');
      await clickButton(page, 'ending', await sceneButton(page, 'ending', 'Next round (or any key)'));
    }
    await waitForScene(page, key);
    await expect.poll(async () => (await here(page, key)).saying).toBe('The songs came home, and I came with them. Thank you!');
    expect(await longing(page, key)).toBe(false);
    await shot(page, 'home-5-thanks');
    // its words run out, and it thinks of the home it is near again
    await expect.poll(() => thinks(page, key, 'well'), { timeout: 15_000 }).toBe(true);
    await shot(page, 'home-6-near');
    await clickButton(page, key, await sceneButton(page, key, 'Traveler'));
    await expect.poll(async () => (await here(page, key)).saying).toMatch(/^Would you play me /);
    expectNoErrors(errors);
  });

  test('ft_1_73.AC8 off a rough boat it asks for a steady beat; the student plays its tunes evenly, and it is well', async ({ page }) => {
    const errors = await send(page, undefined, 'ending');
    const key = await findTraveller(page);
    await expect.poll(() => longing(page, key)).toBe(true);
    await shot(page, 'sea-1-thought');
    await clickButton(page, key, await sceneButton(page, key, 'Traveler'));
    expect((await here(page, key)).saying).toBe('All night at sea, and my songs still sway. Will you help?');
    await shot(page, 'sea-2-asks');
    // a press this soon would be a double tap on the traveller
    await page.waitForTimeout(700);
    await clickButton(page, key, await sceneButton(page, key, 'Help'));
    await waitForScene(page, 'steady');
    const now = () => page.evaluate(() => {
      const { phase, ask } = window.__game.scene.getScene('steady') as unknown as { phase: string; ask: { rounds: number; well: boolean } };
      return { phase, rounds: ask.rounds, well: ask.well };
    });
    for (const done of [1, 2, 3]) {
      await expect.poll(now).toMatchObject({ phase: 'play', rounds: done - 1 });
      await playAtPace(page, await tuneOf(page), 300);
      await expect.poll(now).toMatchObject({ phase: 'over', rounds: done, well: done === 3 });
      if (done === 3) await shot(page, 'sea-3-well');
      await clickButton(page, 'steady', await sceneButton(page, 'steady', 'Next round (or any key)'));
    }
    await waitForScene(page, key);
    await expect.poll(async () => (await here(page, key)).saying).toBe('The ground stands still, and so does the beat. Thank you!');
    await expect.poll(() => thinks(page, key, 'well'), { timeout: 15_000 }).toBe(true);
    await shot(page, 'sea-4-level');
    expectNoErrors(errors);
  });

  test('ft_1_73.AC11 every step of its rounds known, it is well and asks for them for the pleasure of it', async ({ page }) => {
    const errors = await send(page);
    await page.evaluate(() => window.__game.registry.get('context').profiles.saveEnding({ cleared: ['step', 'key', 'walk', 'own'], row: 0, rounds: 12 }));
    const key = await findTraveller(page);
    await expect.poll(() => thinks(page, key, 'well')).toBe(true);
    expect(await longing(page, key)).toBe(false);
    await clickButton(page, key, await sceneButton(page, key, 'Traveler'));
    expect(await here(page, key)).toMatchObject({ asking: true, saying: 'No song of mine is lost today. Shall we bring some home, just for joy?' });
    // the board leaves every word of the ask to be read
    expect(await page.evaluate((k) => {
      const { list } = (window.__game.scene.getScene(k) as unknown as { root: { list: { name: string; getBounds(): { y: number; height: number } }[] } }).root;
      const [line, board] = ['wandererLine', 'wandererPanel'].map((name) => list.find((o) => o.name === name)!.getBounds()) as [{ y: number; height: number }, { y: number; height: number }];
      return Math.min(line.y + line.height, board.y + board.height) - Math.max(line.y, board.y);
    }, key)).toBeLessThanOrEqual(0);
    await shot(page, 'home-8-pleasure');
    // a press this soon would be a double tap on the traveller
    await page.waitForTimeout(700);
    await clickButton(page, key, await sceneButton(page, key, 'Play it'));
    await waitForScene(page, 'ending');
    expect(await round(page)).toMatchObject({ phase: 'play', rounds: 0, well: false });
    await shot(page, 'home-9-pleasure-round');
    expectNoErrors(errors);
  });

  test('ft_1_73.AC10 its help put off, the next press asks for its piece, and the one after for help again', async ({ page }) => {
    const errors = await send(page);
    const key = await findTraveller(page);
    await expect.poll(() => longing(page, key)).toBe(true);
    const press = async (name: string) => {
      await clickButton(page, key, await sceneButton(page, key, name));
      // a press this soon would be a double tap on the traveller
      await page.waitForTimeout(700);
    };
    const asked: (string | null)[] = [];
    for (let i = 0; i < 3; i++) {
      await press('Traveler');
      asked.push((await here(page, key)).saying);
      if (i === 1) {
        await shot(page, 'home-7-piece');
        expect(await sceneButton(page, key, 'Help')).toBe(-1);
      }
      await press('Not now');
      expect(await longing(page, key)).toBe(true);
    }
    const help = 'Home is far, and my songs stop before their end. Will you help?';
    expect(asked).toEqual([help, expect.stringMatching(/^Would you play me /), help]);
    // now the piece: played from the board, unwell or not
    await press('Traveler');
    await clickButton(page, key, await sceneButton(page, key, 'Play it'));
    await waitForScene(page, 'practice');
    expectNoErrors(errors);
  });

  test('ft_1_73.AC3 it asks for the piece the teacher named, and thinks of nothing else', async ({ page }) => {
    const errors = await send(page, 'little-steps');
    const key = await findTraveller(page);
    await expect.poll(() => sceneButton(page, key, 'Traveler')).toBeGreaterThanOrEqual(0);
    expect(await longing(page, key)).toBe(false);
    await clickButton(page, key, await sceneButton(page, key, 'Traveler'));
    expect((await here(page, key)).saying).toBe('Would you play me Little Steps?');
    expectNoErrors(errors);
  });
  test('ft_1_73.AC7 helped in part it comes back by itself, unsent, and not when the teacher switched it off', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en');
    const set = (on: boolean) => page.evaluate(async (comes) => {
      const { profiles } = window.__game.registry.get('context'), player = profiles.profile.id;
      await profiles.saveLearnProgress('au-clair-de-la-lune', { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z' });
      const world = await profiles.worldOf(player);
      await profiles.saveWorld(player, { ...world!, helped: { traveller: { rounds: 2, on: new Date().toLocaleDateString('sv') } } });
      await profiles.saveCurriculum(player, { base: 85, pieces: [], calendar: [], cast: { characters: { traveller: { on: comes } } } });
    }, on);
    await set(false);
    await expect(findTraveller(page)).rejects.toThrow('the traveller stands nowhere');
    await set(true);
    const key = await findTraveller(page);
    await expect.poll(() => longing(page, key)).toBe(true);
    await clickButton(page, key, await sceneButton(page, key, 'Traveler'));
    await page.waitForTimeout(700);
    await clickButton(page, key, await sceneButton(page, key, 'Help'));
    await waitForScene(page, 'ending');
    expect(await round(page)).toMatchObject({ rounds: 2 });
    await playWithVirtualPiano(page, (await round(page)).missing);
    await expect.poll(() => round(page)).toMatchObject({ rounds: 3, well: true });
    await clickButton(page, 'ending', await sceneButton(page, 'ending', 'Next round (or any key)'));
    // made well, it is still here to say thanks
    await waitForScene(page, key);
    await expect.poll(async () => (await here(page, key)).saying).toBe('The songs came home, and I came with them. Thank you!');
    expectNoErrors(errors);
  });
});
