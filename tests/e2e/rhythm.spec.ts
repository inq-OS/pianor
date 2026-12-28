// Covers ft_1_16.AC8, ft_1_78.AC6, AC7, AC10, AC11, AC12 and AC13 (and AC5 on the screen).
// The rhythm trainer from the stand: a bar is heard and tapped back, read and tapped, and played with its notes.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, expectNoErrors, goToMainMenu, lastButton, openFromStand, openGame, pickChoice, profileButton, roundsKept, sceneButton, sceneTexts, waitForScene } from './helpers';

const SCENE = 'rhythm';
const NAME = 'Rhythm: hear it, tap it, play it';
const press = async (page: Page, scene: string, label: string) => clickButton(page, scene, await sceneButton(page, scene, label));
const LEVEL = 'Level of the rhythms';
const SHOTS = process.env.SHOT_DIR;
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

/** How the bars are tapped: every sound of the bars `late` so many ms after its time, the others on time; of the bars `leaves` the last is left out and one tap too many comes behind the first. */
interface Tapping { readonly late?: Readonly<Record<number, number>>; readonly leaves?: readonly number[] }
type Run = { question: { step: string; hand: string; chart: { notes: { midi: number; tick: number }[] } }; asked(): { from: number; to: number }[]; marks(): string[]; lane(): { mark: string }[]; transport: { started: boolean; timeOfTick(tick: number): number } };
type View = {
  phase: string;
  barCount: number;
  round: {
    at: number | null; ask: { level: number }; boxes(): string[];
    /** With both hands `runs` holds one for each. */
    run: Run & { runs?: { RH: Run; LH: Run } };
  } | null;
  ended: { xp: number } | null;
};
const snap = (page: Page) => page.evaluate((key) => {
  const { phase, round, ended, barCount } = window.__game.scene.getScene(key) as unknown as View;
  if (!round) return null;
  const { run } = round, runs = run.runs ? [run.runs.RH, run.runs.LH] : [run];
  return { phase, ended, barCount, at: round.at, level: round.ask.level, boxes: round.boxes(), step: run.question.step, started: run.transport.started, marks: runs.flatMap((r) => r.marks()), lane: runs.flatMap((r) => r.lane().map((p) => p.mark)) };
}, SCENE);

/**
 * Taps `bars` bars, each press with exactly its own time (synthetic MIDI events: a slow frame of the test machine is not the
 * student's unevenness). A key starts each bar's count; the tapped bars go on any key, the played one on its own notes; both hands each on its side.
 */
const tapBars = (page: Page, bars: number, how: Tapping = {}): Promise<void> => page.evaluate(({ key, count, late, leaves }) => new Promise<void>((done) => {
  const { keyboard, audio } = window.__game.registry.get('context') as unknown as { keyboard: { notes: { emit(e: object): void } }; audio: { clock: { nowMs(): number } } };
  const scene = window.__game.scene.getScene(key) as unknown as View;
  const send = (kind: 'on' | 'off', midi: number, timeMs: number) => keyboard.notes.emit({ kind, midi, velocity: kind === 'on' ? 80 : 0, timeMs, source: 'midi' });
  let bar = -1, left: { kind: 'on' | 'off'; midi: number; at: number }[] = [];
  // a bar whose result still stands is behind
  const last = scene.barCount + count - (scene.phase === 'bar' ? 1 : 0);
  const step = () => {
    const { round, phase, barCount } = scene, now = audio.clock.nowMs();
    if (barCount > last || (barCount === last && phase !== 'bar')) return done();
    if (phase === 'bar' && round && bar !== barCount) {
      bar = barCount;
      const { run } = round, at = round.at!;
      if (!run.transport.started) {
        send('on', 48, now);
        send('off', 48, now + 30);
      }
      const runs = run.runs ? [run.runs.RH, run.runs.LH] : [run];
      left = runs.flatMap((one, side) => one.asked().slice(0, leaves.includes(at) ? -1 : undefined).flatMap(({ from, to }, i) => {
        const start = run.transport.timeOfTick(from) + (late[at] ?? 0), end = run.transport.timeOfTick(to);
        const midi = run.question.step === 'play' ? one.question.chart.notes.find((n) => n.tick === from)!.midi : 60 - 12 * side + (i % 3);
        return [{ kind: 'on' as const, midi, at: start }, { kind: 'off' as const, midi, at: start + (end - start) * 0.92 }];
      }));
      if (leaves.includes(at) && !run.runs) left.push(...(['on', 'off'] as const).map((kind, i) => ({ kind, midi: 65, at: run.transport.timeOfTick(run.asked()[0]!.from) + 150 + 100 * i })));
      left.sort((a, b) => a.at - b.at);
    }
    while (left.length > 0 && left[0]!.at <= now) {
      const e = left.shift()!;
      send(e.kind, e.midi, e.at);
    }
    setTimeout(step, 5);
  };
  step();
}), { key: SCENE, count: bars, late: how.late ?? {}, leaves: how.leaves ?? [] });

/** The room of a new player with a quick tempo, so a round is short, and the trainer from the stand's panel. */
const openRhythm = async (page: Page, lang: 'en' | 'et' = 'en') => {
  const errors = await openGame(page, '?device=virtual', lang);
  await waitForScene(page, 'menu');
  await page.evaluate(() => window.__game.registry.get('context').profiles.saveRhythm({ rounds: 0, clean: {}, bpm: 120 }));
  await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('profile'); });
  await waitForScene(page, 'profile');
  return errors;
};

test.describe('The rhythm trainer (ft_1_78)', () => {
  test('ft_1_78.AC6 from the stand a bar is heard and tapped back, one read and tapped, one played; a late bar comes back, and the round is paid and kept once', async ({ page }) => {
    test.slow();
    const errors = await openRhythm(page);
    await openFromStand(page, NAME);
    await waitForScene(page, SCENE);
    await expect.poll(() => snap(page).then((s) => s?.step)).toBe('hear');
    expect(await snap(page)).toMatchObject({ phase: 'bar', at: 0, started: false, boxes: ['now', 'open', 'open', 'open', 'open', 'open'] });
    await shot(page, '1-hear-waits');
    await tapBars(page, 1);
    expect((await snap(page))!.lane.every((m) => m === 'right')).toBe(true);
    expect((await snap(page))!.boxes.slice(0, 2)).toEqual(['right', 'now']);
    await shot(page, '2-heard-and-tapped');
    await tapBars(page, 2, { late: { 2: 190 } });
    expect(await snap(page)).toMatchObject({ step: 'read', boxes: ['right', 'right', 'back', 'now', 'open', 'open'] });
    expect(new Set((await snap(page))!.marks)).toEqual(new Set(['late']));
    await shot(page, '3-read-late');
    await tapBars(page, 2);
    expect(await snap(page)).toMatchObject({ step: 'play' });
    await shot(page, '4-played');
    await tapBars(page, 2);
    await expect.poll(() => snap(page).then((s) => s?.phase)).toBe('over');
    const over = (await snap(page))!;
    expect(over.boxes).toEqual(['right', 'right', 'returned', 'right', 'right', 'right']);
    await expect.poll(() => sceneTexts(page, SCENE).then((texts) => texts.some((x) => x.includes('XP')))).toBe(true);
    // the ring that asks for the next round comes once a key is taken
    if (SHOTS) await page.waitForTimeout(2_300);
    await shot(page, '5-over');
    const kept = await roundsKept(page);
    expect(kept).toHaveLength(1);
    expect(kept[0]).toMatchObject({ kind: 'rhythm', step: String(over.level), counted: true, wrong: 0 });
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.rhythmProgress)).toMatchObject({ rounds: 1, clean: {} });
    // any key brings the next round; its bounce and a second finger with it do not start the count, the next key does
    const strike = (...keys: number[]) => page.evaluate((midis) => {
      const { keyboard, audio } = window.__game.registry.get('context') as unknown as { keyboard: { notes: { emit(e: object): void } }; audio: { clock: { nowMs(): number } } };
      const at = audio.clock.nowMs();
      midis.forEach((midi, i) => { for (const [kind, ms] of [['on', 0], ['off', 20], ['on', 45], ['off', 90]] as const) keyboard.notes.emit({ kind, midi, velocity: kind === 'on' ? 80 : 0, timeMs: at + 15 * i + ms, source: 'usb' }); });
    }, keys);
    await expect.poll(async () => {
      await strike(60, 64);
      return (await snap(page))?.phase;
    }, { intervals: [500] }).toBe('bar');
    expect((await snap(page))!.started).toBe(false);
    await page.waitForTimeout(400);
    await strike(60);
    expect((await snap(page))!.started).toBe(true);
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profile');
    expectNoErrors(errors);
  });

  test('ft_1_16.AC8 a bar that ran under a report or the help is asked again from its count, once a key is pressed', async ({ page }) => {
    const errors = await openRhythm(page);
    await openFromStand(page, NAME);
    await waitForScene(page, SCENE);
    await expect.poll(() => snap(page).then((s) => s?.step)).toBe('hear');
    const bar = () => page.evaluate((key) => { const { round, barCount } = window.__game.scene.getScene(key) as unknown as View; return { barCount, notes: JSON.stringify(round!.run.question.chart.notes) }; }, SCENE);
    const asked = await bar();
    for (const [i, open] of (['F8', 'F1'] as const).entries()) {
      await page.evaluate(() => { window.__virtualDevice!.press(60, 80); window.__virtualDevice!.release(60); });
      await expect.poll(() => snap(page).then((s) => s?.started)).toBe(true);
      await page.keyboard.press(open);
      const layer = open === 'F8' ? 'report' : 'help';
      await waitForScene(page, layer);
      if (open === 'F8') {
        await clickButton(page, layer, await sceneButton(page, layer, 'Delete this report'));
        await page.waitForTimeout(500);
        await clickButton(page, layer, await sceneButton(page, layer, 'Press again to delete'));
      } else await page.keyboard.press('Escape');
      await waitForScene(page, SCENE);
      await expect.poll(() => snap(page).then((s) => s?.started)).toBe(false);
      expect(await bar()).toEqual({ ...asked, barCount: asked.barCount + i + 1 });
      expect(await snap(page)).toMatchObject({ phase: 'bar', at: 0, lane: [] });
      await page.waitForTimeout(400); // the same press again is no key of its own
    }
    expectNoErrors(errors);
  });

  test('ft_1_78.AC6 the strip hides the beats\' numbers, and picks the hand and the level; a round that ends under open choices is still paid', async ({ page }) => {
    test.slow();
    const errors = await openRhythm(page);
    await openFromStand(page, NAME);
    await waitForScene(page, SCENE);
    const numbers = () => page.evaluate((key) => (window.__game.scene.getScene(key).children.list as { name: string; text?: string }[]).filter((o) => o.name === 'beatNumber').map((o) => o.text), SCENE);
    await expect.poll(numbers).toEqual(expect.arrayContaining(['1', '2', '3', '4']));
    await clickButton(page, SCENE, await sceneButton(page, SCENE, 'Beat numbers'));
    await expect.poll(numbers).toEqual([]);
    const hand = () => page.evaluate(() => window.__game.registry.get('context').profiles.rhythmProgress.hands);
    await pickChoice(page, SCENE, 'Hand: Right hand', 'Left hand');
    await expect.poll(hand).toBe('LH');
    // a sound left out is missed and a tap where nothing stands is one too many: both seen, and the bar comes back
    await tapBars(page, 1, { leaves: [0] });
    const held = (await snap(page))!;
    expect([held.marks.at(-1), held.lane[1]]).toEqual(['missed', 'extra']);
    expect(held.boxes[0]).toBe('back');
    await shot(page, '6-left-out');
    await clickButton(page, SCENE, await sceneButton(page, SCENE, LEVEL));
    await expect.poll(() => snap(page).then((s) => s?.level)).toBe(held.level);
    await shot(page, '7-levels');
    await clickButton(page, SCENE, await lastButton(page, SCENE, '5'));
    await expect.poll(() => snap(page).then((s) => s?.level)).toBeGreaterThan(held.level);
    // the level's value is new: its numbers stand again, in whichever meter the round is
    await expect.poll(numbers).toEqual(expect.arrayContaining(['1', '2']));
    await shot(page, '8-level-5');
    // a level that came back to be asked again stays when the hand is changed before the first count
    const again = (set = false) => page.evaluate(([key, put]) => {
      const scene = window.__game.scene.getScene(key) as unknown as { again: boolean; picked: number | null };
      if (put) Object.assign(scene, { again: true, picked: null });
      return scene.again;
    }, [SCENE, set] as const);
    const { level } = (await snap(page))!;
    await again(true);
    await pickChoice(page, SCENE, 'Hand: Left hand', 'Right hand');
    await expect.poll(hand).toBe('RH');
    expect([(await snap(page))!.level, await again()]).toEqual([level, true]);
    // a round that ends under open choices is paid once, whatever is picked
    await tapBars(page, 5);
    const last = tapBars(page, 1);
    await expect.poll(() => snap(page).then((s) => s?.at === 5 && s.phase === 'bar' && s.started)).toBe(true);
    await clickButton(page, SCENE, await sceneButton(page, SCENE, LEVEL));
    await last;
    expect((await snap(page))!.phase).toBe('over');
    await clickButton(page, SCENE, await lastButton(page, SCENE, '1'));
    await expect.poll(() => snap(page).then((s) => s?.phase)).toBe('bar');
    expect((await roundsKept(page)).filter((r) => r.step === String(level))).toEqual([expect.objectContaining({ kind: 'rhythm', counted: true })]);
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.rhythmProgress.rounds)).toBe(1);
    expectNoErrors(errors);
  });

  test('ft_1_78.AC10 the strip asks for rhythms of four bars and for another meter; a rhythm of four bars in 3/4 and one in 6/8 are tapped to their end', async ({ page }) => {
    test.slow();
    const errors = await openRhythm(page);
    await openFromStand(page, NAME);
    await waitForScene(page, SCENE);
    await expect.poll(() => snap(page).then((s) => s?.phase)).toBe('bar');
    const asked = () => page.evaluate((key) => {
      const { bar, chart } = (window.__game.scene.getScene(key) as unknown as { round: { run: { question: { bar: { meter: { num: number; den: number } }; chart: { bars: unknown[] } } } } }).round.run.question;
      return [`${bar.meter.num}/${bar.meter.den}`, chart.bars.length];
    }, SCENE);
    const level = async (which: string) => {
      await clickButton(page, SCENE, await sceneButton(page, SCENE, LEVEL));
      await clickButton(page, SCENE, await lastButton(page, SCENE, which));
    };
    // the lowest level is in 4/4 alone, so no meter can be chosen there
    expect(await sceneButton(page, SCENE, 'Meter')).toBe(-1);
    await level('5');
    await shot(page, '11-by-level');
    await pickChoice(page, SCENE, 'Bars in a rhythm', '4');
    if (SHOTS) {
      await press(page, SCENE, 'Meter');
      await page.waitForTimeout(300);
      await shot(page, '12-meter-menu');
      await page.keyboard.press('Escape');
    }
    await pickChoice(page, SCENE, 'Meter', '3/4');
    await expect.poll(asked).toEqual(['3/4', 4]);
    await shot(page, '13-hear-3-4');
    await tapBars(page, 3, { late: { 1: 190 } });
    expect((await snap(page))!.boxes.slice(0, 3)).toEqual(['right', 'back', 'right']);
    await shot(page, '14-read-3-4');
    await level('7');
    await pickChoice(page, SCENE, 'Meter', '6/8');
    await expect.poll(asked).toEqual(['6/8', 4]);
    await tapBars(page, 1);
    expect((await snap(page))!.boxes[0]).toBe('right');
    await shot(page, '15-hear-6-8');
    await tapBars(page, 4);
    expect(await snap(page)).toMatchObject({ step: 'play', boxes: ['right', 'right', 'right', 'right', 'right', 'now'] });
    await shot(page, '16-play-6-8');
    // left to the level again
    await pickChoice(page, SCENE, 'Bars in a rhythm', 'By the level');
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.rhythmProgress)).toMatchObject({ meter: '6/8' });
    expect(await page.evaluate(() => 'bars' in window.__game.registry.get('context').profiles.rhythmProgress)).toBe(false);
    expectNoErrors(errors);
  });

  test('ft_1_78.AC12 both hands: a line and a lane for each, a key on either side is that hand\'s; the round is kept and leads to the next way', async ({ page }) => {
    test.slow();
    const errors = await openRhythm(page);
    await page.evaluate(() => window.__game.registry.get('context').profiles.saveRhythm({ rounds: 9, clean: {}, bpm: 120, both: 3 }));
    await openFromStand(page, NAME);
    await waitForScene(page, SCENE);
    await expect.poll(() => snap(page).then((s) => s?.phase)).toBe('bar');
    if (SHOTS) {
      await press(page, SCENE, 'Hand: Right hand');
      await page.waitForTimeout(300);
      await shot(page, '17-hands-menu');
      await page.keyboard.press('Escape');
    }
    await pickChoice(page, SCENE, 'Hand: Right hand', 'Both hands');
    const named = (name: string) => page.evaluate(([key, n]) => {
      const names: string[] = [], walk = (o: { name: string; list?: unknown[] }) => { names.push(o.name); (o.list ?? []).forEach((c) => walk(c as typeof o)); };
      (window.__game.scene.getScene(key!).children.list as { name: string }[]).forEach(walk);
      return names.filter((x) => x.startsWith(n!));
    }, [SCENE, name]);
    await expect.poll(() => named('hand:')).toEqual(['hand:RH', 'hand:LH']);
    await clickButton(page, SCENE, await sceneButton(page, SCENE, LEVEL));
    await clickButton(page, SCENE, await lastButton(page, SCENE, '5'));
    await expect.poll(() => snap(page).then((s) => s?.level)).toBe(8);
    await shot(page, '18-both-hear-waits');
    if (SHOTS) {
      const bar = tapBars(page, 1);
      await expect.poll(() => page.evaluate((key) => {
        const { round } = window.__game.scene.getScene(key) as unknown as { round: { run: { length: number; tickAt(ms: number): number | null } } }, { audio } = window.__game.registry.get('context') as unknown as { audio: { clock: { nowMs(): number } } };
        return round.run.tickAt(audio.clock.nowMs())! > -round.run.length / 2;
      }, SCENE), { intervals: [50] }).toBe(true);
      await shot(page, '19-both-heard');
      await bar;
    } else await tapBars(page, 1);
    expect((await snap(page))!.lane.every((m) => m === 'right')).toBe(true);
    await tapBars(page, 1, { leaves: [1] });
    const missed = (await snap(page))!;
    expect([missed.boxes.slice(0, 2), missed.marks.filter((m) => m === 'missed').length]).toEqual([['right', 'back'], 2]);
    await shot(page, '20-both-left-out');
    await tapBars(page, 2);
    await shot(page, '21-both-read');
    await tapBars(page, 1);
    expect((await snap(page))!.step).toBe('play');
    await shot(page, '22-both-played');
    await tapBars(page, 2);
    await expect.poll(() => snap(page).then((s) => s?.phase)).toBe('over');
    expect((await snap(page))!.boxes).toEqual(['right', 'returned', 'right', 'right', 'right', 'right']);
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').profiles.rhythmProgress)).toMatchObject({ rounds: 10, both: 4, hands: 'both' });
    expect((await roundsKept(page)).at(-1)).toMatchObject({ kind: 'rhythm', step: '8', counted: true });
    expectNoErrors(errors);
  });

  test('ft_1_78.AC13 with a piece in hand its rhythms are one press away: its own bars are asked, the round is kept as the piece\'s, and a level leads back', async ({ page }) => {
    test.slow();
    const errors = await openRhythm(page);
    const PIECE = 'london-bridge-rolling', TIP = 'Rhythms of the piece: London Bridge';
    await page.evaluate((id) => window.__game.registry.get('context').profiles.holdPiece(id), PIECE);
    await page.evaluate(() => { window.__game.scene.stop('profile'); window.__game.scene.start('profile'); });
    await waitForScene(page, 'profile');
    await openFromStand(page, NAME);
    await waitForScene(page, SCENE);
    await expect.poll(() => snap(page).then((s) => s?.phase)).toBe('bar');
    await expect.poll(() => sceneButton(page, SCENE, TIP)).toBeGreaterThanOrEqual(0);
    await shot(page, '23-piece-offered');
    await press(page, SCENE, TIP);
    const asked = () => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { round: { ask: { piece?: { id: string } } } }).round.ask.piece?.id ?? null, SCENE);
    await expect.poll(asked).toBe(PIECE);
    // a level tells nothing of a piece, nor does a meter
    expect(await sceneButton(page, SCENE, 'Meter')).toBe(-1);
    await shot(page, '24-piece-hear-waits');
    await tapBars(page, 4);
    // a stray press on it loses no round begun
    await clickButton(page, SCENE, await sceneButton(page, SCENE, TIP));
    expect(await asked()).toBe(PIECE);
    await tapBars(page, 1);
    expect((await snap(page))!).toMatchObject({ step: 'play', at: 5 });
    await shot(page, '25-piece-played');
    await tapBars(page, 1);
    await expect.poll(() => snap(page).then((s) => s?.phase)).toBe('over');
    expect((await snap(page))!.boxes.every((b) => b === 'right')).toBe(true);
    expect((await roundsKept(page)).at(-1)).toMatchObject({ kind: 'rhythm', step: `piece:${PIECE}`, counted: true });
    const progress = await page.evaluate(() => window.__game.registry.get('context').profiles.rhythmProgress);
    expect([progress.clean, progress.level]).toEqual([{ [`piece:${PIECE}`]: 1 }, undefined]);
    await clickButton(page, SCENE, await sceneButton(page, SCENE, LEVEL));
    await clickButton(page, SCENE, await lastButton(page, SCENE, '2'));
    await expect.poll(asked).toBe(null);
    if (SHOTS) {
      await press(page, SCENE, TIP);
      await pickChoice(page, SCENE, 'Hand: Right hand', 'Both hands');
      await expect.poll(asked).toBe(PIECE);
      await shot(page, '26-piece-both');
    }
    expectNoErrors(errors);
  });

  test('ft_1_78.AC6 ft_1_90.AC10 the two lowest white keys begin a bar with its whole count, one alone or both held; let go together they call the notes and begin nothing', async ({ page }) => {
    const errors = await openRhythm(page);
    await openFromStand(page, NAME);
    await waitForScene(page, SCENE);
    await expect.poll(() => snap(page).then((s) => s?.phase)).toBe('bar');
    const piano = (what: 'press' | 'release', ...keys: number[]) => page.evaluate(([w, midis]) => { for (const m of midis) { if (w === 'press') window.__virtualDevice!.press(m, 70); else window.__virtualDevice!.release(m); } }, [what, keys] as const);
    const open = () => page.evaluate((key) => (window.__game.scene.getScene(key) as unknown as { pianoNavigator: { now: { open: boolean } } }).pianoNavigator.now.open, SCENE);
    /** How long the count was, from the moment the bar is seen to begin: ms to its first beat (a count of 4 at 120, and the game's bar). */
    const begins = () => page.evaluate((key) => new Promise<number>((done) => {
      const { audio } = window.__game.registry.get('context') as unknown as { audio: { clock: { nowMs(): number } } }, scene = window.__game.scene.getScene(key) as unknown as View;
      const look = () => { const { transport } = scene.round!.run; if (transport.started) done(transport.timeOfTick(0) - audio.clock.nowMs()); else setTimeout(look, 5); };
      look();
    }), SCENE);
    const fresh = async () => {
      await press(page, SCENE, 'This rhythm again');
      await expect.poll(() => snap(page).then((s) => s?.started)).toBe(false);
      await page.waitForTimeout(800);
    };
    await page.waitForTimeout(800);
    for (const keys of [[36], [38], [36, 38]]) {
      const begun = begins();
      await piano('press', ...keys);
      expect(await begun, keys.join()).toBeGreaterThan(3_850);
      await piano('release', ...keys);
      expect(await open()).toBe(false);
      await fresh();
    }
    await piano('press', 36, 38);
    await piano('release', 38, 36);
    await expect.poll(open).toBe(true);
    expect((await snap(page))!.started).toBe(false);
    // the lowest key goes on with the play, and the bar still waits for the key that begins it
    await page.waitForTimeout(400);
    await piano('press', 36);
    await page.waitForTimeout(60);
    await piano('release', 36);
    await expect.poll(open).toBe(false);
    expect((await snap(page))!.started).toBe(false);
    await page.waitForTimeout(800);
    const begun = begins();
    await piano('press', 36);
    expect(await begun).toBeGreaterThan(3_850);
    await piano('release', 36);
    expectNoErrors(errors);
  });

  test('ft_1_78.AC11 while a level\'s value is new its lesson is one press away, and leaving it leads back at the level picked', async ({ page }) => {
    const errors = await openRhythm(page);
    await openFromStand(page, NAME);
    await waitForScene(page, SCENE);
    await expect.poll(() => snap(page).then((s) => s?.phase)).toBe('bar');
    await clickButton(page, SCENE, await sceneButton(page, SCENE, LEVEL));
    await clickButton(page, SCENE, await lastButton(page, SCENE, '5'));
    await expect.poll(() => snap(page).then((s) => s?.level)).toBe(8);
    await press(page, SCENE, 'Lesson on the new value');
    await waitForScene(page, 'lesson');
    await clickToolbar(page, 'back');
    await waitForScene(page, SCENE);
    await expect.poll(() => snap(page).then((s) => s?.level)).toBe(8);
    expectNoErrors(errors);
  });

  test('ft_1_78.AC7 the teacher takes it off the stand for the player, or only its numbers', async ({ page }) => {
    const errors = await openRhythm(page);
    const learn = (change: object) => page.evaluate((c) => {
      const { profiles } = window.__game.registry.get('context') as unknown as { profiles: { active: { settings: object }; learnSettings: object } };
      profiles.active = { ...profiles.active, settings: { ...profiles.active.settings, learn: { ...profiles.learnSettings, ...c } } };
    }, change);
    await learn({ rhythmCount: false });
    if (SHOTS) {
      await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Exercises'));
      await expect.poll(() => sceneButton(page, 'profile', NAME)).toBeGreaterThanOrEqual(0);
      await shot(page, '9-stand');
    }
    await openFromStand(page, NAME);
    await waitForScene(page, SCENE);
    await expect.poll(() => snap(page).then((s) => s?.phase)).toBe('bar');
    expect(await page.evaluate((key) => (window.__game.scene.getScene(key).children.list as { name: string; text?: string }[]).filter((o) => o.name === 'beatNumber').length, SCENE)).toBe(0);
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profile');
    await learn({ rhythm: false });
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Exercises'));
    const pictures = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { focusables(): { options: { label: string } }[] }).focusables().map((b) => b.options.label));
    await expect.poll(pictures).toContain('A steady beat: play the tune evenly');
    expect(await pictures()).not.toContain(NAME);
    expectNoErrors(errors);
  });

  test('ft_1_78.AC7 the teacher\'s Learn help page has a line for the trainer and one for its numbers, and Save keeps them', async ({ page }) => {
    const errors = await openGame(page);
    await goToMainMenu(page);
    await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    await press(page, 'teacher', 'Learn help');
    const KEY = 'teacherLearnHelp';
    await waitForScene(page, KEY);
    const shown = () => sceneTexts(page, KEY).then((texts) => texts.includes('Rhythm: beat numbers'));
    await expect(async () => {
      if (!(await shown())) await press(page, KEY, 'Next');
      expect(await shown()).toBe(true);
    }).toPass();
    await shot(page, '10-teacher');
    const no = (nth: number) => page.evaluate(({ n, key }) => (window.__game.scene.getScene(key).buttons as { options: { label: string } }[]).flatMap((b, i) => (b.options.label === 'No' ? [i] : []))[n]!, { n: nth, key: KEY });
    for (const line of [0, 1]) await clickButton(page, KEY, await no(line));
    await press(page, KEY, 'Save');
    const kept = () => page.evaluate(async (key) => {
      const { player } = window.__game.scene.getScene(key) as unknown as { player: string };
      const learn = await window.__game.registry.get('context').profiles.learnSettingsOf(player) as { rhythm?: boolean; rhythmCount?: boolean } | null;
      return [learn?.rhythm, learn?.rhythmCount];
    }, KEY);
    await expect.poll(kept).toEqual([false, false]);
    expectNoErrors(errors);
  });
});
