// Covers ft_1_87.AC4 to AC7: the ember passed round the fire on the knoll, reached from the menu by a press on the fire, played
// to its end with a wrong key on the way, its round kept and paid; left early; and gone round without the student. AC8: the later rounds for the left hand. AC10: the others' own instruments. AC12: a bar shared note by note.
import { type Page } from '@playwright/test';
import { EMBER_RULES } from '../../src/core/ember/game';
import { FASTER } from '../../src/core/turns';
import { expect, test } from './fixtures';
import { handsAsked, KNOLL, playOnTime, readsBothStaves, rounds, talkState, talkToGame, toEndOfRound, turnsState as state, walkToKnoll, type Turns, type TurnsPlace } from './turns';
import { clickButton, expectNoErrors, openGame, sceneButton } from './helpers';

/** What the musicians of the band play. */
const INSTRUMENTS = ['harmonica', 'accordion', 'clarinet', 'flute', 'fiddle', 'trumpet'] as const;

/** The student's own way to the knoll; then the fire pressed and the ember taken. */
async function openEmber(page: Page, done: readonly string[] = [], visitor?: string): Promise<void> {
  await walkToKnoll(page, done.map((step) => ({ kind: 'pass-the-ember', step, of: 7, right: 7, wrong: 0, counted: true })), visitor);
  await expect.poll(() => sceneButton(page, KNOLL, 'Fire place')).toBeGreaterThanOrEqual(0);
  await page.waitForTimeout(500);
  // whoever stands beside the fire, its flames are pressed before them; the nearer of two people comes first, as everywhere
  const order = await page.evaluate((k) => {
    type Press = { panel: { parentContainer: { getIndex(o: object): number } } };
    const { flames, presses, walkers } = window.__game.scene.getScene(k) as unknown as { flames: { press: Press }; presses: Map<string, Press>; walkers: { stance(id: string): { y: number; walking: boolean } | null } }, at = ({ panel }: Press) => panel.parentContainer.getIndex(panel);
    const people = [...presses].map(([id, press]) => ({ at: at(press), y: walkers.stance(id)?.y ?? 0, walking: walkers.stance(id)?.walking === true })).sort((a, b) => b.at - a.at);
    return { flames: at(flames.press), top: people[0]!.at, walks: people.some((p) => p.walking), feet: people.map((p) => p.y) };
  }, KNOLL);
  if (!order.walks) expect(order.flames).toBeGreaterThan(order.top);
  expect(order.feet).toEqual([...order.feet].sort((a, b) => b - a));
  await clickButton(page, KNOLL, await sceneButton(page, KNOLL, 'Fire place'));
  await expect.poll(async () => (await talkState(page))?.node).toBe('ask');
  await talkToGame(page, 'ember');
  await expect.poll(() => state(page)).toMatchObject({ phase: 'ready' });
}

test.describe('pass the ember (ft_1_87)', () => {
  test('ft_1_87.AC4 ft_1_87.AC5 from the menu to the fire, the ember passed round to the end: a wrong key costs its round the coin, clean rounds go faster, the game is kept and pays, and its page is there once more', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openEmber(page);
    expect(await state(page)).toMatchObject({ step: 'whole', bpm: EMBER_RULES.pace, glow: EMBER_RULES.glow.first });
    // the pace beside the rings, each new mark with the round and the bar it came in
    await page.evaluate((k) => {
      const seen: { pace: string; round: number; bar: number }[] = [];
      (window as unknown as { paces: typeof seen }).paces = seen;
      const look = () => {
        const now = (window.__game.scene.getScene(k) as unknown as { turnsState: (typeof seen)[number] | null }).turnsState;
        if (now && seen.at(-1)?.pace !== now.pace) seen.push({ pace: now.pace, round: now.round, bar: now.bar });
        setTimeout(look, 15);
      };
      look();
    }, KNOLL);
    const played = await playOnTime(page, 1e9, 2);
    // a wrong key in the first round: it stays at 60, and each clean round's faster pace is told before its round is over
    const paces = await page.evaluate(() => (window as unknown as { paces: { pace: string; round: number; bar: number }[] }).paces);
    expect(paces.map((p) => p.pace).filter((p) => p.includes('→'))).toEqual(['♩60→65', '♩65→70', '♩70→76', '♩76→82', '♩82→88']);
    expect(paces.filter((p) => p.pace.includes('→')).map((p) => p.round)).toEqual([1, 2, 3, 4, 5]);
    await expect.poll(async () => (await state(page))?.fact ?? null).toBe('✓6/7');
    expect(await state(page)).toMatchObject({ clean: [false, true, true, true, true, true, true], glow: EMBER_RULES.glow.most });
    expect((await state(page))!.bpm).toBeCloseTo(EMBER_RULES.pace * FASTER ** 5, 3);
    // the page is there once more; a key still played just then begins nothing
    const after = await page.evaluate((k) => new Promise<Turns | null>((done) => {
      const place = window.__game.scene.getScene(k) as unknown as TurnsPlace;
      const look = () => {
        if (place.turnsState?.phase !== 'ready') return void setTimeout(look, 20);
        window.__virtualDevice!.press(60, 80);
        window.__virtualDevice!.release(60);
        done(place.turnsState);
      };
      look();
    }), KNOLL);
    expect(after).toMatchObject({ phase: 'ready', clean: [], fact: null, bpm: EMBER_RULES.pace });
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'pass-the-ember', step: 'whole', of: 7, right: 6, wrong: 1, counted: true, xp: played - 1 });
    // once more, by a key and with no talk, and left
    expect(await playOnTime(page, 2)).toBe(2);
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'pass-the-ember', left: true, counted: false, xp: 2 });
    expectNoErrors(errors);
  });

  test('ft_1_87.AC6 left with Esc the notes played are paid, nothing counts, and Kiur at the door begins the round again', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openEmber(page);
    expect(await playOnTime(page, 3)).toBe(3);
    await page.evaluate((k) => {
      const game = (window.__game.scene.getScene(k) as unknown as TurnsPlace).exchange!;
      game.hold();
      window.__virtualDevice!.press(60, 80);
      window.__virtualDevice!.release(60);
      game.goOn();
    }, KNOLL);
    expect(await state(page)).toMatchObject({ phase: 'round', round: 0, bar: 0, clean: [] });
    // begun again, one note played and the round gone by: the three before the visit are what is paid
    expect(await playOnTime(page, 1)).toBe(1);
    await toEndOfRound(page);
    await expect.poll(async () => (await state(page))!.round, { timeout: 10_000 }).toBe(1);
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'pass-the-ember', of: 1, right: 0, counted: false, left: true, xp: 3 });
    expectNoErrors(errors);
  });

  test('ft_1_87.AC7 the clock waits for nobody: with no key pressed the ember dims and the next round comes on time', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openEmber(page, ['whole', 'own']);
    expect((await state(page))!.step).toBe('by-ear');
    await page.evaluate(() => { window.__virtualDevice!.press(40, 80); window.__virtualDevice!.release(40); });
    await expect.poll(async () => (await state(page))?.phase).toBe('round');
    // not in the bar counted in, then near the round's end
    await expect.poll(async () => (await state(page))!.glow, { timeout: 20_000 }).toBe(EMBER_RULES.glow.least);
    await toEndOfRound(page);
    await expect.poll(async () => (await state(page))!.round, { timeout: 10_000 }).toBe(1);
    expect(await state(page)).toMatchObject({ clean: [false], bpm: EMBER_RULES.pace, fact: null });
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ step: 'by-ear', of: 1, right: 0, counted: false, left: true });
    expectNoErrors(errors);
  });

  test('ft_1_87.AC8 who reads the bass staff has the later rounds and the end in the left hand, from the second step on', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await readsBothStaves(page);
    await openEmber(page, ['whole']);
    expect(await state(page)).toMatchObject({ step: 'own' });
    await handsAsked(page);
    await playOnTime(page);
    await expect.poll(async () => (await state(page))?.fact ?? null).toBe('✓7/7');
    expect(await handsAsked(page)).toEqual(['RH', 'RH', 'RH', 'LH', 'LH', 'LH', 'LH']);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'pass-the-ember', step: 'own', right: 7, counted: true });
    expectNoErrors(errors);
  });

  test('ft_1_87.AC12 who reads eighths comes to a step where a bar of the others is shared note by note, played to its end', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await page.evaluate(() => {
      const { profiles } = window.__game.registry.get('context');
      profiles.active = { ...profiles.active, ladderLevels: { ...profiles.active.ladderLevels, values: 20 } };
    });
    await openEmber(page, ['whole', 'own', 'by-ear']);
    expect(await state(page)).toMatchObject({ step: 'shared' });
    // the bars the student has some notes of and not all, by round: on the beats at first, between them later
    const shared = await page.evaluate((k) => {
      const { rounds } = (window.__game.scene.getScene(k) as unknown as { exchange: { input: { game: { rounds: { notes: { tick: number; bar: number }[]; whose(i: number): number | null }[] } } } }).exchange.input.game;
      return rounds.map(({ notes, whose }) => notes.filter((n, i) => whose(i) === null && notes.some((o, j) => o.bar === n.bar && whose(j) !== null)).map((n) => n.tick % 480 === 0));
    }, KNOLL);
    expect(shared.map((of) => [...new Set(of)])).toEqual([[true], [true], [true], [false], [false], [false], []]);
    await playOnTime(page);
    await expect.poll(async () => (await state(page))?.fact ?? null).toBe('✓7/7');
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'pass-the-ember', step: 'shared', right: 7, counted: true });
    expectNoErrors(errors);
  });

  test('ft_1_87.AC10 ft_1_87.AC11 the musicians by the fire play their bars on their own instruments, their faces over them, and fall silent when it is left', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await page.evaluate(() => {
      const { musicians } = window.__game.registry.get('context').audio, noted = window as unknown as { __own: string[] };
      const play = musicians.play.bind(musicians) as (instrument: string, ...rest: unknown[]) => void, stop = musicians.stop.bind(musicians);
      noted.__own = [];
      musicians.play = (instrument: string, ...rest: unknown[]) => { noted.__own.push(instrument); play(instrument, ...rest); };
      musicians.stop = () => { noted.__own.push('stop'); stop(); };
    });
    await openEmber(page, [], 'scholar');
    // ft_1_87.AC11: a face over each of the three bars that are not the student's; the heights of them all
    const faces = () => page.evaluate((k) => {
      type Drawn = { name?: string; y?: number; list?: Drawn[] };
      const heights = (o: Drawn): number[] => [...(o.name === 'turnsFace' ? [o.y!] : []), ...(o.list ?? []).flatMap(heights)];
      return (window.__game.scene.getScene(k).children.list as Drawn[]).flatMap(heights);
    }, KNOLL);
    const lying = await faces();
    expect(lying).toHaveLength(3);
    const own = () => page.evaluate(() => (window as unknown as { __own: string[] }).__own);
    // fetched while the talk goes on
    const fetched = () => page.evaluate((all) => all.filter((one) => window.__game.registry.get('context').audio.musicians.has(one)), INSTRUMENTS);
    await expect.poll(async () => (await fetched()).length).toBeGreaterThan(1);
    await playOnTime(page, 1);
    // who plays the first bar rose while it sounded, and now, in the student's, lies again
    await expect.poll(faces).toEqual(lying);
    await expect.poll(async () => (await state(page))!.bar, { timeout: 20_000 }).toBe(3);
    // the first bar is drawn as the next round has it: the student's; who has the fourth rises
    const [fourth, seventh, more] = await faces();
    expect([fourth! < lying[1]!, seventh, more]).toEqual([true, lying[2], undefined]);
    // nobody plays, and the clock runs on through other bars of theirs
    await expect.poll(async () => new Set(await own()).size, { timeout: 40_000 }).toBeGreaterThan(1);
    const heard = new Set(await own());
    expect(heard.size).toBeLessThanOrEqual(EMBER_RULES.circle);
    expect(await fetched()).toEqual(expect.arrayContaining([...heard]));
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    expect((await own()).at(-1)).toBe('stop');
    expectNoErrors(errors);
  });
});
