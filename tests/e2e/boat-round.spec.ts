// Covers ft_1_86.AC7 to AC10: the round opened from the fisherman's talk in his hut, reached from the menu, played to its end
// with a wrong key and a wait on the way, its round kept and paid; left early; and sailed on without the student. AC11: both parts, one in each hand.
// AC12: a round people sing, after a made one. AC13: the accordionist's, by the fire. AC14: the Tartu student's.
// AC15: a third voice, another character's. AC16: the round people sing for a beginner.
import { type Page } from '@playwright/test';
import { BOAT_RULES } from '../../src/core/boatround/voyage';
import { pickNext, whatNow } from './exchanges';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, menuButton, openGame, playWithVirtualPiano, sceneButton, waitForScene } from './helpers';
import { KNOLL, talkToGame, walkToKnoll } from './turns';

interface BoatRound { phase: 'alone' | 'next' | 'round' | 'over'; step: string; bpm: number; lap: number; tick: number; played: number; amiss: number[]; boat: number | null; third: number | null; fact: string | null; done: boolean }
interface Hut {
  boatRoundState: BoatRound | null;
  exchange: { studentPhrase: { notes: { midi: number; tick: number }[] } | null; transport: { started: boolean; timeOfTick(tick: number): number | null; follow(tick: number, atMs: number): void } | null; hold(): void; goOn(): void } | null;
  talkState: { showing: string; node: string } | null;
  talkTo(id: string): Promise<boolean>;
  choose(o: string): boolean;
}
/** Inside the hut on the boulder: the docks' characters stand there. */
const HUT = 'docks-hut-inside';
const state = (page: Page, scene = HUT) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Hut).boatRoundState, scene);
const keys = (page: Page, scene = HUT) => page.evaluate((k) => ((window.__game.scene.getScene(k) as unknown as Hut).exchange?.studentPhrase?.notes ?? []).map((n) => n.midi), scene);
const rounds = (page: Page) => page.evaluate(() => (window.__game.registry.get('context').profiles.profile.rounds ?? []) as { kind: string; step: string; of: number; right: number; wrong: number; counted: boolean; left?: boolean; asked?: string; by?: string; xp?: number }[]);

/** The student's own way: the menu, the room, its door, the map of Keri, the jetty and the hut; then the fisherman's talk to the round. */
async function openRound(page: Page, done: readonly string[] = []): Promise<void> {
  await page.evaluate(async (steps) => {
    const { profiles } = window.__game.registry.get('context');
    const world = await profiles.worldOf(profiles.profile.id);
    await profiles.saveWorld(profiles.profile.id, {
      ...world, flags: ['met-fisherman', 'known-fisherman'], helped: { fisherman: { rounds: 0, wellOn: new Date().toLocaleDateString('sv') } },
      met: { fisherman: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } } },
    });
    for (const step of steps) await profiles.logRound({ kind: 'boat-round', step, of: 8, right: 8, wrong: 0, counted: true });
  }, done);
  await clickButton(page, 'menu', await menuButton(page, 'Back'));
  await waitForScene(page, 'profile');
  await expect.poll(() => sceneButton(page, 'profile', 'Door')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
  await waitForScene(page, 'keriMap');
  for (const [from, way, to] of [['keriMap', 'The jetty', 'docks'], ['docks', 'The thatched hut', 'docks-hut'], ['docks-hut', 'Inside the hut', HUT]] as const) {
    await clickButton(page, from, await sceneButton(page, from, way));
    await waitForScene(page, to);
  }
  await expect.poll(() => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Hut).talkTo('fisherman'), HUT)).toBe(true);
  const talk = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Hut).talkState, HUT);
  const choose = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Hut).choose('boatRound'), HUT);
  for (let i = 0; i < 12 && (await talk())?.node !== 'round'; i++) if (!(await choose())) await page.keyboard.press('Space');
  for (let i = 0; i < 6 && (await talk()) !== null; i++) await page.keyboard.press('Space');
  await expect.poll(() => state(page)).toMatchObject({ phase: 'alone' });
}

/** Before the first key, as soon as the count-in is over: the tick of the student's first note, and how far the boat is ahead of the round's own clock. */
const start = (page: Page) => page.evaluate((k) => new Promise<{ first: number; ahead: number }>((done) => {
  const look = () => {
    const { exchange, boatRoundState } = window.__game.scene.getScene(k) as unknown as Hut, { tick, boat } = boatRoundState!;
    if (tick > 0) done({ first: exchange!.studentPhrase!.notes[0]!.tick, ahead: boat! - tick });
    else setTimeout(look, 4);
  };
  look();
}), HUT);

/**
 * Every key of the round on its beat, up to `count` keys, and with `wrongAt` a wrong key before that one. Each key carries the
 * moment of its note, as a real MIDI message does, and is sent a little ahead of it: a timer that fires late on a busy machine
 * then makes no key late. Done once the last one's moment has come.
 */
const playOnTime = (page: Page, count = Infinity, wrongAt = -1, scene = HUT) => page.evaluate(({ k, count, wrongAt }) => new Promise<number>((done) => {
  const clock = window.__game.registry.get('context').audio.clock, device = window.__virtualDevice!, AHEAD_MS = 400;
  let played = 0, last = -1, lastMs = -Infinity;
  const step = () => {
    for (;;) {
      const scene = window.__game.scene.getScene(k) as unknown as Hut, game = scene.exchange, notes = game?.studentPhrase?.notes ?? [], { phase } = scene.boatRoundState ?? {};
      if (!game || phase === 'over' || played >= count || (phase === 'round' && !notes.length)) return void setTimeout(() => done(played), Math.max(0, lastMs - clock.nowMs()));
      const { tick } = notes[0] ?? { tick: last }, atMs = game.transport?.started ? game.transport.timeOfTick(tick)! : clock.nowMs();
      if (phase !== 'round' || tick === last || atMs > clock.nowMs() + AHEAD_MS) return void setTimeout(step, 4);
      last = tick;
      lastMs = atMs;
      const press = (midi: number) => { const stamp = clock.toDomTime(atMs); device.press(midi, 80, stamp); device.release(midi, stamp); };
      if (played === wrongAt) press(notes[0]!.midi + 1);
      for (const { midi } of notes.filter((n) => n.tick === tick)) {
        press(midi);
        played += 1;
      }
    }
  };
  step();
}), { k: scene, count: Number.isFinite(count) ? count : 1e9, wrongAt });

test.describe('the boat round (ft_1_86)', () => {
  test('ft_1_86.AC7 ft_1_86.AC8 from the menu to the fisherman\'s round, played to its end: the boat waits when the student does, a wrong key and a wait cost their phrase, and the round is kept and pays', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openRound(page);
    const page1 = await keys(page);
    await playWithVirtualPiano(page, page1);
    await expect.poll(async () => (await state(page))?.phase).toBe('round');
    // keys as fast as this are the fastest pace the boat goes
    expect(await state(page)).toMatchObject({ step: 'waits', bpm: BOAT_RULES.fastest, boat: 0, amiss: [] });
    expect(await playOnTime(page, 3, 2)).toBe(3);
    // the student looks for the next note: the clock stands, and so does the boat
    const stands = async () => { const from = (await state(page))!.tick; await page.waitForTimeout(400); return (await state(page))!.tick === from; };
    await expect.poll(stands).toBe(true);
    expect((await state(page))!.amiss).toContain(0);
    expect(await playOnTime(page)).toBe(2 * page1.length - 3);
    await expect.poll(async () => (await state(page))?.fact ?? null, { timeout: 20_000 }).toMatch(/^✓[5-7]\/8$/);
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'boat-round', step: 'waits', of: 8, wrong: 1, by: 'fisherman', xp: 3 * page1.length - 1 });
    expect((await rounds(page)).at(-1)!.left).toBeUndefined();
    expectNoErrors(errors);
  });

  test('ft_1_86.AC9 left with Esc the notes played are paid, nothing counts, and Kiur at the door begins the round again', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openRound(page);
    const page1 = await keys(page);
    await playWithVirtualPiano(page, page1);
    await expect.poll(async () => (await state(page))?.phase).toBe('round');
    await playOnTime(page, 2);
    const visit = await page.evaluate((k) => {
      const scene = window.__game.scene.getScene(k) as unknown as Hut, before = scene.boatRoundState!.played;
      scene.exchange!.hold();
      window.__virtualDevice!.press(60, 80);
      window.__virtualDevice!.release(60);
      scene.exchange!.goOn();
      return [before, scene.boatRoundState!.played, scene.boatRoundState!.phase];
    }, HUT);
    expect(visit).toEqual([2, 0, 'round']);
    // begun again and one note played: the two before the visit are what is paid
    await playOnTime(page, 1);
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'boat-round', of: 0, right: 0, counted: false, left: true, xp: page1.length + 2 });
    expectNoErrors(errors);
  });

  test('ft_1_86.AC10 once the boat sails on it waits for nobody: a student who stops misses their notes, the round ends by itself, and is sailed once more when asked for', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openRound(page, ['waits', 'sails']);
    await playWithVirtualPiano(page, await keys(page));
    await expect.poll(async () => (await state(page))?.phase).toBe('round');
    expect((await state(page))!.step).toBe('behind');
    // the boat goes from the round's first tick, the student comes in two bars behind it
    expect(await start(page)).toEqual({ first: 8 * 480, ahead: 0 });
    await playOnTime(page, 1);
    expect((await state(page))!.played).toBe(1);
    // nobody plays: the notes go by, the boat does not stop
    await expect.poll(async () => (await state(page))!.played, { timeout: 20_000 }).toBeGreaterThan(5);
    expect((await state(page))!.amiss).toContain(0);
    // near the end of the round, which takes most of a minute
    await page.evaluate((k) => {
      const { transport } = (window.__game.scene.getScene(k) as unknown as Hut).exchange!;
      transport!.follow(33_600, window.__game.registry.get('context').audio.clock.nowMs());
    }, HUT);
    await expect.poll(async () => (await state(page))?.fact ?? null, { timeout: 20_000 }).toBe('✓0/8');
    await expect.poll(() => state(page), { timeout: 10_000 }).toBeNull();
    // asked what comes now, the round is sailed once more
    await expect.poll(() => whatNow(page, HUT)).toMatchObject({ who: 'fisherman', result: { right: 0, of: 8 }, again: true });
    await pickNext(page, 'Play again', HUT);
    await expect.poll(async () => (await state(page))?.phase).toBe('alone');
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ step: 'behind', of: 8, right: 0, counted: false });
    expectNoErrors(errors);
  });

  test('ft_1_86.AC11 whose hands play together sails it alone: the tune in the left hand, then both parts on two pages', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await page.evaluate(() => {
      const { profiles } = window.__game.registry.get('context');
      profiles.active = { ...profiles.active, ladderLevels: { ...profiles.active.ladderLevels, 'reading-c4': 7, 'reading-c3': 5, 'reading-g4': 2, 'reading-c5': 1, hands: 6 } };
    });
    await openRound(page, ['waits', 'sails', 'behind']);
    expect(await state(page)).toMatchObject({ step: 'both-hands' });
    const left = await keys(page);
    expect(Math.max(...left)).toBeLessThan(60);
    await playWithVirtualPiano(page, left);
    await expect.poll(async () => (await state(page))?.phase).toBe('round');
    // the hand that leads each page of eight bars
    const leads = await page.evaluate((k) => {
      const { notes } = (window.__game.scene.getScene(k) as unknown as Hut).exchange!.studentPhrase!;
      return [0, 8 * 1920].map((tick) => (notes.find((n) => n.tick === tick)!.midi < 60 ? 'left' : 'right'));
    }, HUT);
    expect(leads).toEqual(['right', 'left']);
    expect((await state(page))!.lap).toBe(0);
    const played = await playOnTime(page);
    await expect.poll(async () => (await state(page))?.fact ?? null, { timeout: 20_000 }).toBe('✓8/8');
    // the view turned to the second page
    expect((await state(page))!.lap).toBe(1);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'boat-round', step: 'both-hands', of: 8, right: 8, wrong: 0, counted: true, xp: left.length + played });
    expectNoErrors(errors);
  });

  test('ft_1_86.AC12 after a made tune comes a round people sing, for who reads its notes: its name stands there at its end, not before', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await page.evaluate(() => {
      const { profiles } = window.__game.registry.get('context');
      profiles.active = { ...profiles.active, ladderLevels: { ...profiles.active.ladderLevels, 'reading-c4': 4, 'reading-g4': 2, 'reading-c5': 1, values: 10 } };
    });
    await openRound(page, ['waits', 'sails']);
    const named = () => page.evaluate((k) => {
      const find = (o: { name?: string; list?: unknown[] }): boolean => o.name === 'boatRoundFactTitle' || (o.list ?? []).some((c) => find(c as typeof o));
      return window.__game.scene.getScene(k).children.list.some((o: unknown) => find(o as { name?: string; list?: unknown[] }));
    }, HUT);
    const alone = await keys(page);
    expect(alone.slice(0, 5)).toEqual([60, 60, 60, 62, 64]);
    await playWithVirtualPiano(page, alone);
    await expect.poll(async () => (await state(page))?.phase).toBe('round');
    // 6/8: the boat leads by two bars of six eighths
    expect(await start(page)).toEqual({ first: 6 * 480, ahead: 0 });
    expect(await named()).toBe(false);
    expect(await playOnTime(page)).toBe(2 * alone.length);
    await expect.poll(async () => (await state(page))?.fact ?? null, { timeout: 30_000 }).toMatch(/^✓[78]\/8$/);
    expect(await named()).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'boat-round', step: 'behind', of: 8, asked: 'sung:row-your-boat', by: 'fisherman' });
    expectNoErrors(errors);
  });

  test('ft_1_86.AC13 the accordionist by the fire plays the rounds people sing, the first one too', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), { id } = profiles.profile;
      profiles.active = { ...profiles.active, ladderLevels: { ...profiles.active.ladderLevels, 'reading-c4': 4, 'reading-g4': 2, 'reading-c5': 1, values: 10 } };
      await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters: { sailor: { on: false } } } });
      await profiles.saveWorld(id, { ...(await profiles.worldOf(id)), flags: ['met-accordionist', 'known-accordionist'],
        band: { musicians: { fisherman: { rounds: 3, provenOn: '1998-11-20', joinedOn: '1998-11-21', job: 'second' } }, evenings: { fisherman: { on: '1998-11-22', playedOn: '1998-11-22' } } } });
    });
    await clickButton(page, 'menu', await menuButton(page, 'Back'));
    await waitForScene(page, 'profile');
    await expect.poll(() => sceneButton(page, 'profile', 'Door')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
    await waitForScene(page, 'keriMap');
    await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', 'Grassy knoll'));
    await waitForScene(page, KNOLL);
    await expect.poll(() => sceneButton(page, KNOLL, 'Accordionist')).toBeGreaterThanOrEqual(0);
    await clickButton(page, KNOLL, await sceneButton(page, KNOLL, 'Accordionist'));
    await talkToGame(page, 'boatRound');
    await expect.poll(() => state(page, KNOLL)).toMatchObject({ phase: 'alone', step: 'waits' });
    const alone = await keys(page, KNOLL);
    expect(alone.slice(0, 5)).toEqual([60, 60, 60, 62, 64]);
    await playWithVirtualPiano(page, alone);
    await expect.poll(async () => (await state(page, KNOLL))?.phase).toBe('round');
    expect(await playOnTime(page, 3, -1, KNOLL)).toBe(3);
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page, KNOLL)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'boat-round', left: true, asked: 'sung:row-your-boat', by: 'accordionist' });
    expectNoErrors(errors);
  });

  test('ft_1_86.AC16 who reads up to A4 and the dotted half gets a round people sing too, its page a line to each voice\'s entry', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await page.evaluate(() => {
      const { profiles } = window.__game.registry.get('context');
      profiles.active = { ...profiles.active, ladderLevels: { ...profiles.active.ladderLevels, 'reading-c4': 4, 'reading-g4': 1, values: 6 } };
    });
    await openRound(page, ['waits']);
    const alone = await keys(page);
    expect(alone.slice(0, 5)).toEqual([60, 62, 64, 60, 65]);
    expect(Math.max(...alone)).toBe(69);
    const laid = await page.evaluate((k) => {
      const { sheet } = (window.__game.scene.getScene(k) as unknown as { exchange: { sheet: { layout: { fits: boolean; systems: unknown[]; bars: { system: number }[] } } } }).exchange;
      return { fits: sheet.layout.fits, bars: sheet.layout.systems.map((_, i) => sheet.layout.bars.filter((b) => b.system === i).length) };
    }, HUT);
    expect(laid).toEqual({ fits: true, bars: [6, 6, 6] });
    await playWithVirtualPiano(page, alone);
    await expect.poll(async () => (await state(page))?.phase).toBe('round');
    expect(await playOnTime(page, 16)).toBe(16);
    await page.keyboard.press('Escape');
    // the phrase left in the middle is not played
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'boat-round', step: 'sails', of: 1, right: 1, left: true, asked: 'sung:lovely-evening', by: 'fisherman' });
    expectNoErrors(errors);
  });

  test('ft_1_86.AC14 the Tartu student plays the round on a page nobody has seen, also where one people sing would come next', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await page.evaluate(() => {
      const { profiles } = window.__game.registry.get('context');
      profiles.active = { ...profiles.active, ladderLevels: { ...profiles.active.ladderLevels, 'reading-c4': 4, 'reading-g4': 2, 'reading-c5': 1, values: 10 } };
    });
    await walkToKnoll(page, [{ kind: 'boat-round', step: 'waits', of: 8, right: 8, wrong: 0, counted: false, by: 'fisherman', asked: 'fisherman|1' }], 'scholar');
    await expect.poll(() => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Hut).talkTo('scholar'), KNOLL)).toBe(true);
    await talkToGame(page, 'boatRound');
    await expect.poll(() => state(page, KNOLL)).toMatchObject({ phase: 'alone', step: 'waits' });
    await playWithVirtualPiano(page, await keys(page, KNOLL));
    await expect.poll(async () => (await state(page, KNOLL))?.phase).toBe('round');
    expect(await playOnTime(page, 3, -1, KNOLL)).toBe(3);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'boat-round', step: 'waits', left: true, by: 'scholar', asked: expect.stringMatching(/^scholar\|/) });
    expectNoErrors(errors);
  });

  test('ft_1_86.AC15 with a musician standing by, a third voice joins in two phrases behind, on its own instrument, and plays the end alone', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    const counted = (step: string) => ({ kind: 'boat-round', step, of: 8, right: 8, wrong: 0, counted: true, by: 'fisherman', asked: 'fisherman|1' });
    await walkToKnoll(page, ['waits', 'sails', 'behind'].map(counted), 'scholar');
    await expect.poll(() => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Hut).talkTo('scholar'), KNOLL)).toBe(true);
    await talkToGame(page, 'boatRound');
    await expect.poll(() => state(page, KNOLL)).toMatchObject({ phase: 'alone', step: 'three' });
    // what the musicians are given to play, and when they fall silent
    await page.evaluate(() => {
      const { musicians } = window.__game.registry.get('context').audio, noted = window as unknown as { __third: (string | number)[] };
      const play = musicians.play.bind(musicians) as (instrument: string, notes: readonly { at: number }[], atMs: number) => void, stop = musicians.stop.bind(musicians);
      noted.__third = [];
      musicians.play = (instrument: string, notes: readonly { at: number }[], atMs: number) => { noted.__third.push(instrument, notes.length, Math.round(notes[0]!.at * 1000)); play(instrument, notes, atMs); };
      musicians.stop = () => { noted.__third.push('stop'); stop(); };
    });
    const alone = await keys(page, KNOLL);
    await playWithVirtualPiano(page, alone);
    await expect.poll(async () => (await state(page, KNOLL))?.phase).toBe('round');
    const { bpm } = (await state(page, KNOLL))!, third = () => page.evaluate(() => (window as unknown as { __third: (string | number)[] }).__third);
    expect(await third()).toEqual([expect.any(String), 2 * alone.length, Math.round((16 * 60_000) / bpm)]);
    // the Tartu student's own is the clarinet
    expect((await third())[0]).not.toBe('clarinet');
    await playOnTime(page, 4, -1, KNOLL);
    expect((await state(page, KNOLL))!.third).toBeNull();
    await expect.poll(async () => (await state(page, KNOLL))?.third ?? null, { timeout: 30_000 }).not.toBeNull();
    // two phrases, sixteen beats, behind the student
    const now = (await state(page, KNOLL))!;
    expect(now.third).toBe(now.tick - 16 * 480);
    // near the end: the student and the Tartu student are through, the third voice ends the round alone
    await page.evaluate((k) => {
      const { transport } = (window.__game.scene.getScene(k) as unknown as Hut).exchange!;
      transport!.follow(73 * 480, window.__game.registry.get('context').audio.clock.nowMs());
    }, KNOLL);
    await expect.poll(() => state(page, KNOLL)).toMatchObject({ phase: 'round', boat: null, third: expect.any(Number) });
    // who leaves now has played the whole round
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page, KNOLL)).toBeNull();
    expect((await third()).at(-1)).toBe('stop');
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'boat-round', step: 'three', of: 8, by: 'scholar' });
    expect((await rounds(page)).at(-1)).not.toHaveProperty('left');
    expectNoErrors(errors);
  });
});
