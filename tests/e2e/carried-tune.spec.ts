// Covers ft_1_95.AC2, AC3, AC4, AC6 and AC7: a character sends its tune to another one by the student, who plays it there.
import { type Page } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, activeScenes, clickButton, expectNoErrors, letGameRun, menuButton, openGame, playWithVirtualPiano, pressInPanel, sceneButton, waitForScene } from './helpers';

type Place = 'knoll' | 'docks' | 'docks-hut' | 'docks-hut-inside';

const talk = (page: Page, place: Place) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { talkState: { showing: string; node: string; line: string; choices: string[]; words?: Record<string, unknown> } | null }).talkState, place);
const carried = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return ((await profiles.worldOf(profiles.profile.id)) as { carried?: { piece: string; to: string; heardAt?: string }[] }).carried ?? [];
});
const named = (page: Page, place: Place, name: string) => page.evaluate(({ k, name }) => {
  type Item = { name: string; visible: boolean; list?: Item[] };
  const all = (items: Item[]): Item[] => items.flatMap((o) => [o, ...all(o.list ?? [])]);
  return all((window.__game.scene.getScene(k) as unknown as { children: { list: Item[] } }).children.list).filter((o) => o.name === name && o.visible).length;
}, { k: place, name });
const shot = async (page: Page, name: string) => { if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` }); };

/** The oak spirit and the fisherman out all day, nobody else and nobody unwell; the oak spirit's tune is the student's own. With `heardAt` the fisherman has Greensleeves from the oak spirit, and the music is on. */
async function seed(page: Page, today: string, heardAt?: string): Promise<void> {
  const others = readdirSync('content/characters').map((f) => f.replace('.json', '')).filter((id) => id !== 'puuvaim' && id !== 'fisherman');
  await page.evaluate(async ({ others, today, heardAt }) => {
    const { profiles, pieces } = window.__game.registry.get('context'), id = profiles.profile.id, world = (await profiles.worldOf(id))!;
    if (!heardAt) await profiles.updateMusicVolume(0);
    const met = (taughtOn: Record<string, string>) => ({ firstDay: '1998-11-01', lastDay: '1998-11-18', toldAt: '1998-11-19T00:00:00.000Z', taught: Object.keys(taughtOn), taughtOn, tugs: { won: 0, lost: 0, bestLevel: 0 } });
    await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters: { puuvaim: { chance: 1 }, fisherman: { chance: 1 }, traveller: { on: false }, ...Object.fromEntries(others.map((other) => [other, { on: false }])) } } });
    await profiles.saveWorld(id, { ...world, ...(heardAt ? { carried: [{ piece: 'puuvaim-3', from: 'puuvaim', to: 'fisherman', askedOn: heardAt.slice(0, 10), heardAt }] } : {}), flags: ['met-puuvaim', 'known-puuvaim', 'puuvaim-taught-said', 'met-fisherman', 'known-fisherman'], helped: { puuvaim: { rounds: 0, wellOn: today } }, met: { puuvaim: met({ 'little-steps': '1998-11-10' }), fisherman: met({}) } });
    const bars = pieces.find('little-steps').chart.bars.length as number;
    const played = (bar: number, at: Date) => ({ at: at.toISOString(), pieceId: 'little-steps', bar, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [] });
    // hours of practice some days ago, so that the cast is out, and the tune whole with no wrong key two days ago
    // both of the level to stand together (ft_1_25.AC13), so that the day's draw alone says where each is
    const level5 = { points: 4, on: '1998-11-18', of: 8, right: 8, worth: 1 };
    profiles.profile.playedWith = { puuvaim: level5, fisherman: level5 };
    profiles.profile.practice = { bars: [...Array.from({ length: 400 }, (_, i) => played(0, new Date(1998, 10, 15, 9, 0, i * 30))), ...Array.from({ length: bars }, (_, bar) => played(bar, new Date(1998, 10, 18, 11, 0, bar * 3)))] };
  }, { others, today, heardAt });
}

/** From the map to the knoll, and a press on the oak spirit; his first line. */
async function toTheKnoll(page: Page) {
  await waitForScene(page, 'keriMap');
  await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', 'Grassy knoll'));
  await waitForScene(page, 'knoll');
  await letGameRun(page, 5, 100);
  return press(page, 'knoll', 'Oak spirit');
}
async function press(page: Page, place: Place, label: string) {
  await expect.poll(() => sceneButton(page, place, label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, place, await sceneButton(page, place, label));
  await expect.poll(async () => (await talk(page, place))?.showing).toBe('line');
  return (await talk(page, place))!;
}
const readOn = (page: Page, place: Place) => expect.poll(async () => { if (await talk(page, place)) await page.keyboard.press('Space'); return talk(page, place); }).toBeNull();
async function toTheMap(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await waitForScene(page, 'keriMap');
}

/** From the menu through the room to the map of Keri, on `today`: the fisherman stands where that day's draw has him. */
async function toKeri(page: Page, today: string, heardAt?: string) {
  const errors = await openGame(page, `?device=virtual&now=${today}T12:00:00&wind=1`);
  await seed(page, today, heardAt);
  await clickButton(page, 'menu', await menuButton(page, 'Back'));
  await waitForScene(page, 'profile');
  await expect.poll(() => sceneButton(page, 'profile', 'Door')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
  return errors;
}
/** The first line read on to the choices, and the first of them taken. */
async function agree(page: Page, place: Place): Promise<string[]> {
  await expect.poll(async () => { if ((await talk(page, place))?.showing === 'line') await page.keyboard.press('Space'); return (await talk(page, place))?.showing; }).toBe('choices');
  const { choices } = (await talk(page, place))!;
  await shot(page, `carry-choices-${place}`);
  await page.keyboard.press('Enter');
  return choices;
}

test.describe('a tune sent from one character to another (ft_1_95)', () => {
  test('ft_1_95.AC2 from the menu: the oak spirit sends his tune, the student plays it to the fisherman from the staff, who has it from then on, and the oak spirit knows', async ({ page }) => {
    const errors = await toKeri(page, '1998-11-22');
    const asks = await toTheKnoll(page);
    expect(asks).toMatchObject({ node: 'carry-asks', words: { name: 'Fisherman', tune: 'Little Steps' } });
    await shot(page, 'carry-1-asks');
    expect(await agree(page, 'knoll')).toEqual(['talk.carry.take', 'talk.puuvaim.askOther', 'talk.puuvaim.askLater']);
    // he says where the fisherman stands now
    await expect.poll(async () => { const now = await talk(page, 'knoll'); if (now?.node !== 'carry-takes') await page.keyboard.press('Space'); return now?.node; }).toBe('carry-takes');
    await expect.poll(async () => (await talk(page, 'knoll'))?.showing).toBe('line');
    expect((await talk(page, 'knoll'))!.words).toMatchObject({ name: 'Fisherman', place: 'at the docks' });
    await shot(page, 'carry-3-where');
    // the yes counts at once: left with Esc before he has said where, the tune is still on its way
    await page.keyboard.press('Escape');
    await expect.poll(() => talk(page, 'knoll')).toBeNull();
    await expect.poll(() => carried(page)).toMatchObject([{ piece: 'little-steps', to: 'fisherman' }]);
    // one tune at a time: he does not ask again, and says where the fisherman waits
    expect(await press(page, 'knoll', 'Oak spirit')).toMatchObject({ line: 'talk.carry.waits', words: { name: 'Fisherman', place: 'at the docks' } });
    await page.keyboard.press('Escape');

    const there = 'docks-hut-inside';
    // the clock of the test stands still: a while later
    await page.evaluate(() => { window.__game.registry.get('context').flags.sky.now += 5 * 60_000; });
    await toTheMap(page);
    await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', 'The jetty'));
    // a note over his head shows who waits, from afar too
    for (const [from, way, to] of [['docks', 'The thatched hut', 'docks-hut'], ['docks-hut', 'Inside the hut', there]] as const) {
      await waitForScene(page, from);
      await expect.poll(() => named(page, from, 'waits:fisherman')).toBe(1);
      await clickButton(page, from, await sceneButton(page, from, way));
      await waitForScene(page, to);
    }
    await expect.poll(() => named(page, there, 'waits:fisherman')).toBe(1);
    await shot(page, 'carry-4-waits');
    expect(await press(page, there, 'Fisherman')).toMatchObject({ node: 'carry-arrives', words: { name: 'Oak spirit', tune: 'Little Steps' } });
    await shot(page, 'carry-5-arrives');
    // put off, he still waits: the next press hears him ask again
    await page.keyboard.press('Escape');
    expect((await press(page, there, 'Fisherman')).node).toBe('carry-arrives');
    /** The first of his choices taken, and `keys` played to him; what he says of it. */
    const plays = async (keys: number[]) => {
      await agree(page, there);
      await expect.poll(async () => { if (await talk(page, there)) await page.keyboard.press('Space'); return activeScenes(page); }).toContain('practice');
      await waitForScene(page, 'practice');
      await letGameRun(page, 5, 200);
      await playWithVirtualPiano(page, keys);
      await waitForScene(page, there);
      await expect.poll(async () => (await talk(page, there))?.node ?? null, { timeout: 15_000 }).not.toBeNull();
      return (await talk(page, there))!;
    };
    // a wrong key first: he says how many were right, and hears it again at once (AC3)
    expect(await plays([LITTLE_STEPS[0]! + 1, ...LITTLE_STEPS])).toMatchObject({ node: 'carry-slips', words: { right: LITTLE_STEPS.length - 1, total: LITTLE_STEPS.length } });
    await shot(page, 'carry-5b-slips');
    expect((await carried(page))[0]!.heardAt).toBeUndefined();
    expect(await plays(LITTLE_STEPS)).toMatchObject({ node: 'carry-heard' });
    await shot(page, 'carry-6-heard');
    await readOn(page, there);
    await expect.poll(async () => (await carried(page))[0]!.heardAt).toBeDefined();
    await expect.poll(() => named(page, there, 'waits:fisherman')).toBe(0);

    // the oak spirit tells of it, and the phrase book shows who has the tune (AC4, AC6)
    await toTheMap(page);
    expect(await toTheKnoll(page)).toMatchObject({ line: 'talk.puuvaim.recall.carried', words: { name: 'Fisherman', tune: 'Little Steps' } });
    await shot(page, 'carry-7-remembers');
    await page.keyboard.press('Escape');
    await pressInPanel(page, 'knoll', 'Backpack', 'Phrase book');
    await expect.poll(() => named(page, 'knoll', 'bookFriend')).toBe(1);
    await shot(page, 'carry-8-book');
    expectNoErrors(errors);
  });

  test('ft_1_95.AC2 a friend who stands in the same place thinks of the tune at once', async ({ page }) => {
    const errors = await toKeri(page, '1998-11-20');
    expect(await toTheKnoll(page)).toMatchObject({ node: 'carry-asks', words: { name: 'Fisherman', place: 'right here' } });
    await agree(page, 'knoll');
    await readOn(page, 'knoll');
    await expect.poll(() => named(page, 'knoll', 'waits:fisherman')).toBe(1);
    await shot(page, 'carry-9-beside');
    expect(await press(page, 'knoll', 'Fisherman')).toMatchObject({ node: 'carry-arrives', words: { name: 'Oak spirit' } });
    expectNoErrors(errors);
  });

  test('ft_1_95.AC7 the one who sent a tune and the friend who has it strike it up where they meet, and the friend says whose it is', async ({ page }) => {
    const errors = await toKeri(page, '1998-11-20', '1998-11-18T12:00:00.000Z');
    await toTheKnoll(page);
    await page.keyboard.press('Escape');
    // the plan is stepped ahead of the audio clock, from tune to tune, until both have something to play of it
    await expect.poll(() => page.evaluate(() => {
      const { music, context } = window.__game.registry.get('context').audio, w = window as unknown as { ahead?: number };
      w.ahead = (w.ahead ?? (context.currentTime as number)) + 4;
      music.tick(w.ahead);
      return ['puuvaim', 'fisherman'].filter((id) => (music.tunes.get(id) as { tune: string | null }[] | undefined)?.some(({ tune }) => tune === 'from:puuvaim:puuvaim-3'));
    }), { timeout: 60_000 }).toEqual(['puuvaim', 'fisherman']);
    // pressed just then, the friend tells whose it is
    await page.evaluate(() => { window.__game.registry.get('context').audio.music.tuneOf = () => 'from:puuvaim:puuvaim-3'; });
    expect(await press(page, 'knoll', 'Fisherman')).toMatchObject({ line: 'talk.carry.hummed', words: { name: 'Oak spirit', tune: 'Greensleeves' } });
    expectNoErrors(errors);
  });
});
