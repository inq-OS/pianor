// Covers ft_1_22.AC1, AC10 and AC14: pressing a character opens a conversation over the scene; choices by mouse and keys.
import { readdirSync } from 'node:fs';
import { type Page } from '@playwright/test';
import { pickNext } from './exchanges';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, activeScenes, clickButton, expectNoErrors, letGameRun, openGame, lastButton, menuButton, pressOf, playWithVirtualPiano, sceneButton, waitForScene, type PageErrors } from './helpers';

interface TalkState { showing: 'line' | 'student' | 'choices'; node: string; line: string; page: number; choices: string[]; lit: number }

const talk = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { talkState: TalkState | null }).talkState);
const world = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id)) as { flags: string[]; met: Record<string, unknown> };
});

/** The knoll with its characters standing (`?actors=1`; later they come by presence). */
async function openKnoll(page: Page): Promise<PageErrors> {
  const errors = await openGame(page, '?actors=1');
  await page.evaluate(() => {
    window.__game.scene.stop('menu');
    window.__game.scene.start('knoll');
  });
  await waitForScene(page, 'knoll');
  await letGameRun(page, 3, 50);
  return errors;
}

const shot = async (page: Page, name: string) => { if (process.env.SHOT_DIR) { await page.waitForTimeout(300); await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` }); } };
interface Box { x: number; y: number; width: number; height: number }
/** Where `name` is drawn in the picture; null: nowhere. */
const boxOf = (page: Page, name: string) => page.evaluate((name) => {
  type Item = { name: string; list?: Item[]; getBounds(): Box };
  const all = (items: Item[]): Item[] => items.flatMap((o) => [o, ...all(o.list ?? [])]);
  const at = all((window.__game.scene.getScene('knoll') as unknown as { children: { list: Item[] } }).children.list).find((o) => o.name === name)?.getBounds();
  return at ? { x: at.x, y: at.y, width: at.width, height: at.height } : null;
}, name);

/** How many of those on the knoll the student has not asked who they are. */
const strangers = (page: Page) => page.evaluate(() =>
  (window.__game.scene.getScene('knoll').buttons as { options: { label: string } }[]).filter((b) => b.options.label === '???').length);

/** Press Space until the talk shows its choices (or ends). */
async function pressToChoices(page: Page): Promise<void> {
  for (let i = 0; i < 12; i++) {
    const state = await talk(page);
    if (!state || state.showing === 'choices') return;
    await page.keyboard.press('Space');
  }
}

test.describe('a conversation in the scene (ft_1_22.AC1)', () => {
  test('ft_1_22.AC1 pressing Puuvaim opens his greeting and his music; Space turns the lines; his choices show over the band; leaving closes it and he remembers', async ({ page }) => {
    const errors = await openKnoll(page);
    // click the tree spirit where he stands: not asked who he is yet, he is "???" (ft_1_22.AC10)
    expect(await sceneButton(page, 'knoll', 'Oak spirit')).toBe(-1);
    const spirit = await pressOf(page, 'knoll', 'puuvaim');
    expect(spirit).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'knoll', spirit);
    await expect.poll(() => talk(page)).toMatchObject({ showing: 'line', node: 'hello', line: 'talk.puuvaim.hello' });
    await pressToChoices(page);
    // he teaches and plays only once asked what he knows and teaches (ft_1_22.AC10)
    expect(await talk(page)).toMatchObject({ showing: 'choices', node: 'tie', choices: ['talk.askKnow', 'talk.puuvaim.askLater'], lit: 0 });
    // the arrows move the lit choice, and wrap round
    await page.keyboard.press('ArrowDown');
    expect((await talk(page))!.lit).toBe(1);
    await page.keyboard.press('ArrowDown');
    expect((await talk(page))!.lit).toBe(0);
    await page.keyboard.press('ArrowUp');
    expect((await talk(page))!.lit).toBe(1);
    // Enter picks the lit "I will come later" (a number key picks too), and the student says it first
    await page.keyboard.press('Enter');
    expect(await talk(page)).toMatchObject({ showing: 'student', line: 'talk.puuvaim.askLater' });
    await page.keyboard.press('Space'); // the student's line said, his goodbye follows
    expect(await talk(page)).toMatchObject({ showing: 'line', node: 'bye' });
    await page.keyboard.press('Space');
    expect(await talk(page)).toBeNull();
    await waitForScene(page, 'knoll'); // the talk ended in the scene; Back did not leave it
    const w = await world(page);
    expect(w.flags).toContain('met-puuvaim');
    expect(Object.keys(w.met)).toContain('puuvaim');
    // talking and leaving is not enough: he is still "???"
    expect(w.flags).not.toContain('known-puuvaim');
    expect(await lastButton(page, 'knoll', '???')).toBeGreaterThanOrEqual(0);
    expectNoErrors(errors);
  });

  test('ft_1_22.AC10 asked what he knows and teaches, he says it in short and his name and his skill show from then on, also on the next visit', async ({ page }) => {
    const errors = await openKnoll(page);
    const before = await strangers(page);
    await clickButton(page, 'knoll', await pressOf(page, 'knoll', 'puuvaim'));
    await expect.poll(() => talk(page)).not.toBeNull();
    await pressToChoices(page);
    // what he teaches is not shown before he has said it (ft_1_22.AC25)
    expect(await boxOf(page, 'talkPlate')).toBeNull();
    await shot(page, 'first-question');
    await page.keyboard.press('1'); // "What do you know and teach?"
    expect(await talk(page)).toMatchObject({ showing: 'student', line: 'talk.askKnow' });
    await page.keyboard.press('Space');
    await expect.poll(() => talk(page)).toMatchObject({ node: 'who', line: 'talk.puuvaim.knows' });
    // what he teaches stands with it, clear of his words
    const plate = (await boxOf(page, 'talkPlate'))!, words = (await boxOf(page, 'talkLine'))!;
    expect(plate.y >= words.y + words.height || words.y >= plate.y + plate.height || plate.x >= words.x + words.width || words.x >= plate.x + plate.width).toBe(true);
    await shot(page, 'first-answer');
    // his name is on him at once, and kept in the world
    await expect.poll(() => sceneButton(page, 'knoll', 'Oak spirit')).toBeGreaterThanOrEqual(0);
    expect(before).toBeGreaterThan(1);
    expect(await strangers(page)).toBe(before - 1); // the others beside him are still strangers
    await expect.poll(async () => (await world(page)).flags).toContain('known-puuvaim');
    await pressToChoices(page);
    expect((await talk(page))!.choices).toEqual(['talk.puuvaim.askTeach', 'talk.puuvaim.askPlay', 'talk.askMore']);
    await shot(page, 'first-choices');
    await page.keyboard.press('Escape');
    expect(await talk(page)).toBeNull();
    // the next visit: named as soon as the world is read, and his menu does not ask it again
    await page.evaluate(() => { window.__game.scene.stop('knoll'); window.__game.scene.start('knoll'); });
    await waitForScene(page, 'knoll');
    await expect.poll(() => sceneButton(page, 'knoll', 'Oak spirit')).toBeGreaterThanOrEqual(0);
    expect(await page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { talkTo(id: string): Promise<boolean> }).talkTo('puuvaim'))).toBe(true);
    await pressToChoices(page);
    expect(await talk(page)).toMatchObject({ node: 'menu', choices: ['talk.puuvaim.askTeach', 'talk.puuvaim.askPlay', 'talk.puuvaim.askLater'] });
    expectNoErrors(errors);
  });

  test('ft_1_22.AC10 among strangers a press on the fire opens the first talk; once one of them was asked, the next press asks to pass the ember', async ({ page }) => {
    const errors = await openKnoll(page);
    const fire = async () => clickButton(page, 'knoll', await sceneButton(page, 'knoll', 'Fire place'));
    await fire();
    await expect.poll(() => talk(page)).toMatchObject({ showing: 'line', node: 'hello' });
    await pressToChoices(page);
    await page.keyboard.press('1'); // "What do you know and teach?"
    await pressToChoices(page);
    expect(await talk(page)).toMatchObject({ showing: 'choices', node: 'who' });
    await page.keyboard.press('Escape');
    await expect.poll(() => talk(page)).toBeNull();
    await fire();
    await expect.poll(() => talk(page)).toMatchObject({ node: 'ask', line: 'talk.fire.ask' });
    expectNoErrors(errors);
  });

  test('ft_1_22.AC1 the talk\'s choices board stands inside the screen, along its foot', async ({ page }) => {
    const errors = await openKnoll(page);
    expect(await page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { talkTo(id: string): Promise<boolean> }).talkTo('puuvaim'))).toBe(true);
    await pressToChoices(page);
    const board = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('knoll') as unknown as { children: { list: { list?: { name: string; getBounds(): { y: number; height: number } }[] }[] } };
      const image = scene.children.list.flatMap((c) => c.list ?? []).find((o) => o.name === 'talkBoard');
      if (!image) return null;
      const b = image.getBounds();
      return { top: b.y, bottom: b.y + b.height, screen: document.querySelector('canvas')!.height };
    });
    expect(board).not.toBeNull();
    // the whole board is on the screen (it was once drawn below its foot, where no choice could be clicked)
    expect(board!.top).toBeGreaterThan(board!.screen / 2);
    expect(board!.bottom).toBeLessThanOrEqual(board!.screen);
    expect(board!.bottom).toBeGreaterThan(board!.screen * 0.9);
    expectNoErrors(errors);
  });

  test('ft_1_22.AC1 a choice is picked with the mouse, and a second visit skips the greeting; Esc leaves the talk, not the scene', async ({ page }) => {
    const errors = await openKnoll(page);
    const open = () => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { talkTo(id: string): Promise<boolean> }).talkTo('puuvaim'));
    expect(await open()).toBe(true);
    await pressToChoices(page);
    // a click on the picture beside the choices picks nothing (a student's stray tap)
    const canvas = (await page.locator('canvas').boundingBox())!;
    await page.mouse.click(canvas.x + canvas.width * 0.7, canvas.y + canvas.height * 0.3);
    await letGameRun(page, 3, 50);
    expect(await talk(page)).toMatchObject({ showing: 'choices' });
    // click the second choice (later) on the board: its words are drawn there
    const at = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('knoll') as unknown as { children: { list: { list?: { name: string; getBounds(): { x: number; y: number; width: number; height: number } }[] }[] } };
      const words = scene.children.list.flatMap((c) => c.list ?? []).find((o) => o.name === 'talkChoice:1');
      if (!words) return null;
      const b = words.getBounds();
      const canvas = document.querySelector('canvas')!;
      const rect = canvas.getBoundingClientRect();
      return { x: rect.left + ((b.x + b.width / 2) / canvas.width) * rect.width, y: rect.top + ((b.y + b.height / 2) / canvas.height) * rect.height };
    });
    expect(at).not.toBeNull();
    await page.mouse.click(at!.x, at!.y);
    await expect.poll(() => talk(page)).toMatchObject({ showing: 'student', line: 'talk.puuvaim.askLater' });
    await page.keyboard.press('Escape');
    expect(await talk(page)).toBeNull();
    await letGameRun(page, 3, 50);
    expect(await activeScenes(page)).toContain('knoll');
    // met before: the greeting is skipped, the talk opens on his menu (still with what he knows and teaches, AC10)
    expect(await open()).toBe(true);
    expect(await talk(page)).toMatchObject({ node: 'ask' });
    expectNoErrors(errors);
  });

  test('ft_1_22.AC14 met again, he tells the answers of the last exchange, once: then he speaks of the moment', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1&now=1998-11-20T12:00:00&wind=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const id = profiles.profile.id, turn = { pair: 'p', wrong: 0, firstTry: 4, notes: 4, cracked: false };
      // with the music on it would tell the tune it hums too (ft_1_82.AC13)
      await profiles.updateMusicVolume(0);
      await profiles.completeExchange({ at: '1998-11-19T12:00:00.000Z', visitor: 'puuvaim', outcome: 'won', xp: 0, turns: [{ ...turn, token: 'student' }, { ...turn, token: 'visitor' }, { ...turn, token: 'student' }, { ...turn, token: 'student' }] });
      const world = (await profiles.worldOf(id))!;
      await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters: { sailor: { on: false } } } });
      await profiles.saveWorld(id, { ...world, flags: ['met-puuvaim', 'known-puuvaim'], met: { puuvaim: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
    });
    // from the menu: the room, its door, the map, the knoll
    await clickButton(page, 'menu', await menuButton(page, 'Back'));
    await waitForScene(page, 'profile');
    await expect.poll(() => sceneButton(page, 'profile', 'Door')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
    await waitForScene(page, 'keriMap');
    await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', 'Grassy knoll'));
    await waitForScene(page, 'knoll');
    const press = async () => {
      await expect.poll(() => sceneButton(page, 'knoll', 'Oak spirit')).toBeGreaterThanOrEqual(0);
      await clickButton(page, 'knoll', await sceneButton(page, 'knoll', 'Oak spirit'));
      await expect.poll(() => talk(page)).toMatchObject({ showing: 'line', node: 'menu', page: 0 });
      return (await talk(page))!;
    };
    const first = await press();
    expect(first.line).toMatch(/^talk\.puuvaim\.recall\.answers/);
    expect(first).toMatchObject({ words: { right: 3, total: 4 } });
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/remembers.png` });
    // the telling is kept, so it is not told again
    await expect.poll(async () => (await world(page)).met.puuvaim).toMatchObject({ toldAt: expect.stringContaining('1998-11-20') });
    // one press on, his choices: remembering costs none
    await page.keyboard.press('Space');
    expect(await talk(page)).toMatchObject({ showing: 'choices' });
    await page.keyboard.press('Escape');
    expect((await press()).line).toMatch(/^talk\.puuvaim\.(menu|recall\.(again|plain))$/);
    expectNoErrors(errors);
  });

  test('ft_1_22.AC17 a week without his tune, he asks for it; the student plays it from the staff, and he says how many notes were right', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1&now=1998-11-20T12:00:00&wind=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context'), id = profiles.profile.id, world = (await profiles.worldOf(id))!;
      await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters: { sailor: { on: false } } } });
      await profiles.saveWorld(id, {
        ...world, flags: ['met-puuvaim', 'known-puuvaim', 'puuvaim-taught-said'],
        met: { puuvaim: { firstDay: '1998-11-10', lastDay: '1998-11-10', taught: ['little-steps', 'both-hands'], taughtOn: { 'little-steps': '1998-11-10', 'both-hands': '1998-11-12' }, tugs: { won: 0, lost: 0, bestLevel: 0 } } },
        helped: { puuvaim: { rounds: 0, wellOn: '1998-11-10' } },
      });
      window.__game.scene.stop('menu');
      window.__game.scene.start('knoll');
    });
    await waitForScene(page, 'knoll');
    const press = async (node: string) => {
      await expect.poll(() => sceneButton(page, 'knoll', 'Oak spirit')).toBeGreaterThanOrEqual(0);
      await clickButton(page, 'knoll', await sceneButton(page, 'knoll', 'Oak spirit'));
      await expect.poll(() => talk(page)).toMatchObject({ showing: 'line', node });
    };
    await press('tune');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/tune-asked.png` });
    // asked once a day: left with Esc, the next press opens his menu, on the next visit too
    await page.keyboard.press('Escape');
    await press('menu');
    await page.keyboard.press('Escape');
    const reopen = async () => {
      await page.evaluate(() => { window.__game.scene.stop('knoll'); window.__game.scene.start('knoll', {}); });
      await waitForScene(page, 'knoll');
    };
    await reopen();
    await press('menu');
    await page.keyboard.press('Escape');
    // as on another day, he asks again
    await page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { tuneAsked: Set<string> }).tuneAsked.clear());
    await press('tune');
    await page.keyboard.press('Space');
    await expect.poll(() => talk(page)).toMatchObject({ showing: 'choices', choices: ['talk.puuvaim.playTune', 'talk.puuvaim.askOther', 'talk.puuvaim.askLater'] });
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/tune-choices.png` });
    await page.keyboard.press('Enter');
    // the chosen line and his answer are read, then the piano opens
    await expect.poll(async () => { if (await talk(page)) await page.keyboard.press('Space'); return activeScenes(page); }).toContain('practice');
    await waitForScene(page, 'practice');
    await letGameRun(page, 5, 200);
    await playWithVirtualPiano(page, LITTLE_STEPS);
    await waitForScene(page, 'knoll');
    await expect.poll(() => talk(page), { timeout: 15000 }).toMatchObject({ node: 'tune-whole', words: { total: LITTLE_STEPS.length } });
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/tune-heard.png` });
    await expect.poll(async () => { if (await talk(page)) await page.keyboard.press('Space'); return talk(page); }).toBeNull();
    // ft_1_22.AC24: heard out it is asked what comes now
    await pickNext(page, 'Leave');
    // played, he asks for nothing more that day, though he misses his other tune too
    await press('menu');
    expectNoErrors(errors);
  });

  test('ft_1_22.AC17 his hours over while the student plays, he still stands there and says how it was; by the next visit he has gone', async ({ page }) => {
    // no `actors=1`: he stands here as the day has him
    const errors = await openGame(page, '?device=virtual&now=1998-11-20T12:00:00&wind=1');
    const open = (hours: [number, number], heard: boolean) => page.evaluate(async ([from, to, back]) => {
      const { profiles, pieces } = window.__game.registry.get('context'), id = profiles.profile.id, world = (await profiles.worldOf(id))!;
      await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters: { puuvaim: { chance: 1, hours: { 5: [[from, to]] } } } } });
      await profiles.saveWorld(id, { ...world, flags: ['met-puuvaim', 'known-puuvaim'], met: { puuvaim: { firstDay: '1998-11-10', lastDay: '1998-11-10', taught: ['little-steps'], tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
      const bars = pieces.find('little-steps').chart.bars.length as number;
      const played = (bar: number, at: Date) => ({ at: at.toISOString(), pieceId: 'little-steps', bar, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [] });
      // an hour of practice some days ago, and the tune once through just now
      profiles.profile.practice = { bars: [
        ...Array.from({ length: 121 }, (_, i) => played(0, new Date(Date.UTC(1998, 10, 17, 9, 0, i * 30)))),
        ...Array.from({ length: bars }, (_, bar) => played(bar, new Date(new Date(1998, 10, 20, 11, 58).getTime() + bar * 3000))),
      ] };
      window.__game.scene.stop('menu');
      window.__game.scene.stop('knoll');
      window.__game.scene.start('knoll', back ? { wanderer: { id: 'puuvaim', piece: 'little-steps', since: new Date(1998, 10, 20, 11, 57).toISOString() } } : {});
    }, [...hours, heard] as const);
    const stands = () => page.evaluate(() => (window.__game.scene.getScene('knoll') as unknown as { today: { characters: Record<string, string> } | null }).today?.characters.puuvaim ?? null);
    const read = () => page.waitForFunction(() => (window.__game.scene.getScene('knoll') as unknown as { today: object | null }).today !== null);
    // within his hours he is here; they ended at eleven, and it is noon
    await open([9, 14], false);
    await waitForScene(page, 'knoll');
    await read();
    expect(await stands()).toBe('knoll');
    await open([9, 11], true);
    await expect.poll(() => talk(page), { timeout: 15_000 }).toMatchObject({ node: 'tune-whole' });
    expect(await stands()).toBe('knoll');
    await expect.poll(async () => { if (await talk(page)) await page.keyboard.press('Space'); return talk(page); }).toBeNull();
    await open([9, 11], false);
    await letGameRun(page, 5, 200);
    await read();
    expect(await stands()).toBeNull();
    expectNoErrors(errors);
  });

  /** From the menu to the knoll with only the oak spirit there, known already; back once a tune of its own, or of the student's, sounds. There every throw of the dice is the same one, so that a tune soon comes: whatever the chord it is the student's where there is one. */
  const untilItHums = async (page: Page, learned: readonly string[] = [], which = /./) => {
    await page.addInitScript(() => {
      const dice = Math.random;
      Math.random = () => (window as { sameThrow?: number }).sameThrow ?? dice();
    });
    const errors = await openGame(page, '?device=virtual&actors=1&now=1998-11-20T12:00:00&wind=1');
    // nobody else on the knoll, whoever the island has
    const away = Object.fromEntries(readdirSync('content/characters').map((f) => f.replace('.json', '')).filter((id) => id !== 'puuvaim').map((id) => [id, { on: false }]));
    await page.evaluate(async ({ pieces, characters }) => {
      const { profiles } = window.__game.registry.get('context');
      const id = profiles.profile.id, world = (await profiles.worldOf(id))!;
      // with tunes of their own these tests listen for those, so no piece is suggested that would be hummed first (ft_1_82.AC20)
      if (pieces.length > 0) await profiles.updateLearnSettings({ suggest: false });
      for (const piece of pieces) await profiles.saveLearnProgress(piece, { step: 0, wholeStreak: 0, recall: false, confirm: false, misses: 0, medals: [], lastDay: '1998-11-18', learnedAt: '1998-11-18T10:00:00.000Z' });
      await profiles.saveCurriculum(id, { base: 85, pieces: [], calendar: [], cast: { characters } });
      // made well today, so nobody is unwell: the day's draw goes by the player, and an unwell character speaks of that first
      await profiles.saveWorld(id, { ...world, helped: { puuvaim: { rounds: 0, wellOn: '1998-11-20' } }, flags: ['met-puuvaim', 'known-puuvaim'], met: { puuvaim: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
    }, { pieces: learned, characters: away });
    // from the menu: the room, its door, the map, the knoll
    await clickButton(page, 'menu', await menuButton(page, 'Back'));
    await waitForScene(page, 'profile');
    await expect.poll(() => sceneButton(page, 'profile', 'Door')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
    await waitForScene(page, 'keriMap');
    await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', 'Grassy knoll'));
    await waitForScene(page, 'knoll');
    await page.evaluate(() => { (window as { sameThrow?: number }).sameThrow = 0.47; });
    // the music begins after a moment, and its first chord is the piano's
    const tune = () => page.evaluate(() => window.__game.registry.get('context').audio.music.tuneOf('puuvaim') as string | null);
    await expect.poll(tune, { timeout: 60_000 }).toMatch(which);
    return { errors, tune: await tune() };
  };

  /** Its first line at a press. */
  const pressed = async (page: Page) => {
    await expect.poll(() => sceneButton(page, 'knoll', 'Oak spirit')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'knoll', await sceneButton(page, 'knoll', 'Oak spirit'));
    await expect.poll(() => talk(page)).toMatchObject({ showing: 'line', node: 'menu', page: 0 });
    return (await talk(page))!;
  };

  test('ft_1_82.AC13 pressed while it hums, a character tells which tune that is, once a visit', async ({ page }) => {
    const { errors } = await untilItHums(page);
    const first = await pressed(page);
    expect(first.line).toMatch(/^talk\.puuvaim\.recall\.hummed/);
    expect(first).toMatchObject({ words: { tune: expect.stringMatching(/^[A-Z]/) } });
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/hummed.png` });
    await page.keyboard.press('Escape');
    expect((await pressed(page)).line).not.toMatch(/hummed/);
    expectNoErrors(errors);
  });

  test('ft_1_82.AC17 a tune the student has learned goes round the knoll, and the character says whose it is', async ({ page }) => {
    const { errors, tune } = await untilItHums(page, ['twinkle-twinkle', 'mary-had-a-little-lamb', 'brother-john', 'aunt-rhody', 'ode-to-joy-in-f'], /^yours:/);
    expect(tune).toMatch(/^yours:/);
    const told = await pressed(page);
    expect(told).toMatchObject({ line: expect.stringMatching(/^talk\.puuvaim\.recall\.hummedYours/), words: { tune: expect.stringMatching(/^[A-Z]/) } });
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/hummed-yours.png` });
    expectNoErrors(errors);
  });

  test('ft_1_82.AC20 the piece suggested to a new student goes round the knoll, and the character says it is in the book', async ({ page }) => {
    const { errors, tune } = await untilItHums(page, [], /^next:/);
    const told = await pressed(page);
    expect(told).toMatchObject({ line: expect.stringMatching(/^talk\.puuvaim\.recall\.hummedBook/), words: { tune: expect.stringMatching(/^[A-Z]/) } });
    expect(tune).toMatch(/^next:/);
    expectNoErrors(errors);
  });

  test('ft_1_82.AC19 a phrase played on the knoll is answered by the next to play, a few single keys are not', async ({ page }) => {
    const { errors } = await untilItHums(page);
    await page.evaluate(() => { delete (window as { sameThrow?: number }).sameThrow; });
    const play = async (keys: readonly number[]) => {
      for (const key of keys) {
        await page.evaluate((midi) => { window.__virtualDevice!.press(midi, 80); window.__virtualDevice!.release(midi); }, key);
        await page.waitForTimeout(300);
      }
    };
    // an answer can come within a fraction of a second, too soon for a look now and then to see that one is owed: each phrase asked is written down, and that it is owed an answer then
    await page.evaluate(() => {
      const music = window.__game.registry.get('context').audio.music, answer = music.answer.bind(music), asked: [number, boolean][] = [];
      (window as { asked?: [number, boolean][] }).asked = asked;
      music.answer = (phrase: readonly unknown[]) => { answer(phrase); asked.push([phrase.length, music.owesAnswer]); };
    });
    const asked = () => page.evaluate(() => (window as { asked?: [number, boolean][] }).asked);
    const owes = () => page.evaluate(() => window.__game.registry.get('context').audio.music.owesAnswer as boolean);
    await play([60, 62]);
    await page.waitForTimeout(5000);
    expect(await asked()).toEqual([]);
    await play([60, 62, 64, 65, 67]);
    await expect.poll(asked, { timeout: 10_000 }).toEqual([[5, true]]);
    await expect.poll(owes, { timeout: 40_000 }).toBe(false);
    expectNoErrors(errors);
  });
});
