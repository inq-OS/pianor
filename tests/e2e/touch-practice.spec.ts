// Covers ft_1_60.AC10, ft_1_60.AC12, ft_1_60.AC13, ft_1_68.AC1, ft_1_68.AC4.
// Touch over a whole piece (ft_1_60 slice 2): the mode cell's drop-down asks one touch of every note; a bar over each note shows its
// band from the start and how long its key was held once judged; the pass's score comes with the count of notes in the band.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, clickButton, expectNoErrors, openGame, openPiece, pickChoice, sceneButton, sceneTexts, showMenuPageWith, waitForScene } from './helpers';
import { press, probe, runNow } from './lapRuns';

const SHOTS = process.env.SHOT_DIR;
// the maintainer's screenshots are taken at twice the pixels; the run in CI keeps the usual page
if (SHOTS) test.use({ deviceScaleFactor: 2 });
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

type View = { playSession: { touch: string | null; staffView: { touchMarksShown: { held: number | null; verdict: string | null; target: number | null; live: number | null }[] } | null; touchHelp: boolean; message: string } };
const view = <T>(page: Page, read: (v: View) => T) => page.evaluate(([fn]) => (0, eval)(fn)(window.__game.scene.getScene('practice')), [read.toString()] as const) as Promise<T>;

test.describe('touch over a piece (ft_1_60)', () => {
  test('ft_1_60.AC10 the mode cell\'s drop-down asks portato of every note; the bars show the band, then each hold; the pass ends with the count', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    expect(await view(page, (v) => v.playSession.touch)).toBeNull();
    expect(await view(page, (v) => v.playSession.staffView?.touchMarksShown.length)).toBe(0);
    // the mode cell's drop-down holds the touches on its last row (ft_1_60.AC13)
    await pickChoice(page, 'practice', 'Wait', 'Portato');
    await expect.poll(() => view(page, (v) => v.playSession.touch)).toBe('portato');
    // before a key, every note has its empty bar
    const empty = await view(page, (v) => v.playSession.staffView!.touchMarksShown.map((m) => m.held));
    expect(empty.length).toBe(LITTLE_STEPS.length);
    expect(empty.every((h) => h === null)).toBe(true);
    // a press every half second, each key let go after about seven tenths of it: portato
    await page.evaluate(async (keys) => {
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
      // each key carries the moment it was meant for, so a slow machine's late timers do not change how long it was held
      const start = performance.now(), until = (at: number) => wait(Math.max(0, at - performance.now()));
      for (const [i, midi] of keys.entries()) {
        const at = start + i * 500;
        await until(at);
        window.__virtualDevice!.press(midi, 64, at);
        await until(at + 330);
        window.__virtualDevice!.release(midi, at + 330);
      }
    }, LITTLE_STEPS);
    // the pass's score shows with the count beside the touch's sign
    await expect.poll(() => view(page, (v) => v.playSession.message)).toMatch(/^\D*\d+\/\d+$/);
    const marks = await view(page, (v) => v.playSession.staffView!.touchMarksShown);
    expect(marks.filter((m) => m.verdict === 'right').length).toBeGreaterThanOrEqual(8);
    expectNoErrors(errors);
  });
  test('ft_1_60.AC12 a piece that marks notes portato asks it of them from the start: bars over the marked notes only', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    expect(await view(page, (v) => v.playSession.touch)).toBeNull();
    // the same piece with its first four notes written portato (dots under one slur), opened as practice opens a piece
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice') as unknown as { playSession: { written: { notes: { tick: number; track: string; voice: number; articulations?: string[] }[] } }; scene: { restart(data: unknown): void } };
      const chart = structuredClone(scene.playSession.written);
      const first = chart.notes.slice(0, 4);
      chart.notes = chart.notes.map((n, i) => (i < 4 ? { ...n, articulations: ['staccato'] } : n));
      Object.assign(chart, { slurs: [{ track: first[0]!.track, voice: first[0]!.voice, startTick: first[0]!.tick, endTick: first[3]!.tick }] });
      scene.scene.restart({ chart });
    });
    await expect.poll(() => view(page, (v) => v.playSession.touch)).toBe('written');
    await expect.poll(() => view(page, (v) => v.playSession.staffView?.touchMarksShown.length)).toBe(4);
    // the switch offers the marks first, then off
    await pickChoice(page, 'practice', 'Wait', 'Off');
    await expect.poll(() => view(page, (v) => v.playSession.touch)).toBeNull();
    expect(await view(page, (v) => v.playSession.staffView?.touchMarksShown.length)).toBe(0);
    expectNoErrors(errors);
  });

  test('ft_1_60.AC13 with portato asked from the mode cell, Listen plays every note portato', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await pickChoice(page, 'practice', 'Wait', 'Portato');
    await expect.poll(() => view(page, (v) => v.playSession.touch)).toBe('portato');
    await clickButton(page, 'practice', await sceneButton(page, 'practice', 'Listen'));
    // the first two notes are quarters: the first sounds three quarters of the time to the second
    const share = () => page.evaluate(() => {
      const notes = (window.__game.scene.getScene('practice') as unknown as { listenAlong: { notes: { startMs: number; endMs: number }[] } | null }).listenAlong?.notes ?? [];
      return notes.length < 2 ? null : (notes[0]!.endMs - notes[0]!.startMs) / (notes[1]!.startMs - notes[0]!.startMs);
    });
    await expect.poll(share).not.toBeNull();
    expect(await share()).toBeCloseTo(0.75, 2);
    expectNoErrors(errors);
  });

  test('ft_1_60.AC14 with a touch asked a held key fills its bar live, with a tick where to let go; the drop-down switches the helper off', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await pickChoice(page, 'practice', 'Wait', 'Portato');
    await expect.poll(() => view(page, (v) => v.playSession.staffView!.touchMarksShown.every((m) => m.target !== null))).toBe(true);
    await page.evaluate(async (keys) => {
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
      for (const midi of keys.slice(0, 2)) {
        window.__virtualDevice!.press(midi, 64);
        await wait(350);
        window.__virtualDevice!.release(midi);
        await wait(150);
      }
      window.__virtualDevice!.press(keys[2]!, 64);
    }, LITTLE_STEPS);
    await expect.poll(() => view(page, (v) => v.playSession.staffView!.touchMarksShown.some((m) => (m.live ?? 0) > 0.2))).toBe(true);
    await page.evaluate((keys) => window.__virtualDevice!.release(keys[2]!), LITTLE_STEPS);
    await expect.poll(() => view(page, (v) => v.playSession.staffView!.touchMarksShown.every((m) => m.live === null))).toBe(true);
    await pickChoice(page, 'practice', 'Wait', 'Fill the bar while the key is held, with a tick where to let go');
    await expect.poll(() => view(page, (v) => v.playSession.touchHelp)).toBe(false);
    expect(await view(page, (v) => v.playSession.staffView!.touchMarksShown.every((m) => m.target === null))).toBe(true);
    expectNoErrors(errors);
  });
});


test.describe('the Touch side quest (ft_1_68)', () => {
  const PIECE = 'little-steps';
  const kept = (page: Page) => page.evaluate((id) => window.__game.registry.get('context').profiles.learnProgressOf(id) as { touch?: { asked?: string; counted: number }; quests?: { touch?: string } }, PIECE);
  const quests = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('pieceMap') as unknown as { questsShown: { layer: string; beside: string; won: boolean; numbers: { done: number; of: number }[] }[] }).questsShown
    .map((q) => `${q.layer} by ${q.beside} ${q.won ? 'won' : 'open'} ${q.numbers[0]!.done}/${q.numbers[0]!.of}`));
  /** The piece's Mend quest stands there too (ft_1_68 rule 6), its number of steps not this test's. */
  const MEND = expect.stringMatching(/^mend by performance open 0\/\d+$/);
  const toMap = async (page: Page) => {
    await page.evaluate((id) => {
      window.__game.registry.get('context').profiles.holdPiece(id);
      for (const s of window.__game.scene.getScenes(true)) window.__game.scene.stop(s.scene.key);
      window.__game.scene.start('pieceMap');
    }, PIECE);
    await waitForScene(page, 'pieceMap');
  };
  /** Play the run now, each key held seven tenths of its time to the next. */
  const playPortato = async (page: Page) => {
    const run = await runNow(page);
    await page.evaluate(async ({ keys, quarterMs }) => {
      const start = performance.now() + 50;
      const events = keys.flatMap((k, i) => {
        const at = (k.at - keys[0]!.at) * quarterMs, slot = ((keys[i + 1]?.at ?? k.at + 1) - k.at) * quarterMs;
        return [{ at, midi: k.midi, on: true }, { at: at + 0.7 * slot, midi: k.midi, on: false }];
      });
      for (const e of events) {
        const wait = start + e.at - performance.now();
        if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
        if (e.on) window.__virtualDevice!.press(e.midi, 80, start + e.at);
        else window.__virtualDevice!.release(e.midi, start + e.at);
      }
    }, { keys: run.keys, quarterMs: 500 });
  };

  test('ft_1_68.AC1 ft_1_68.AC4 portato chosen for a piece in practice brings the Touch quest to its map; two runs held portato win it and put its sign on the card', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&learn=1');
    // a piece that marks no touch has no Touch quest until one is chosen for it
    await toMap(page);
    await expect.poll(() => quests(page)).toEqual(['firstSight by notes open 0/10', MEND]);
    await page.evaluate((id) => { window.__game.scene.stop('pieceMap'); window.__game.scene.start('practice', { chartId: id }); }, PIECE);
    await waitForScene(page, 'practice');
    await pickChoice(page, 'practice', 'Wait', 'Portato');
    await expect.poll(async () => (await kept(page)).touch?.asked).toBe('portato');
    await toMap(page);
    await expect.poll(() => quests(page)).toEqual(['firstSight by notes open 0/10', 'touch by pulse open 0/2', MEND]);
    await page.waitForTimeout(800);
    await shot(page, 'touch-1-map');
    await press(page, 'pieceMap', 'Touch');
    await waitForScene(page, 'practice');
    expect(await runNow(page)).toMatchObject({ kind: 'touch', firstBar: 0, lastBar: 3 });
    await expect.poll(() => view(page, (v) => v.playSession.staffView?.touchMarksShown.length)).toBe(LITTLE_STEPS.length - 1);
    await page.waitForTimeout(500);
    await shot(page, 'touch-2-start');
    const { starts } = await probe(page);
    await playPortato(page);
    await expect.poll(async () => (await kept(page)).touch?.counted).toBe(1);
    await expect.poll(() => view(page, (v) => v.playSession.message)).toMatch(/10\/10 {3}✓ 1\/2$/);
    await shot(page, 'touch-3-ended');
    await expect.poll(async () => { const p = await probe(page); return p.starts > starts && p.going; }, { timeout: 10_000 }).toBe(true);
    await expect.poll(() => sceneTexts(page, 'practice')).toEqual(expect.arrayContaining(['✓ 1/2']));
    await playPortato(page);
    await expect.poll(async () => (await kept(page)).quests?.touch).toBeDefined();
    // won: any key goes back to the map, the seal gold
    await expect.poll(async () => (await probe(page)).waitsForKey, { timeout: 10_000 }).toBe(true);
    await page.evaluate(() => { window.__virtualDevice!.press(60, 80); window.__virtualDevice!.release(60); });
    await waitForScene(page, 'pieceMap');
    await expect.poll(() => quests(page)).toEqual(['firstSight by notes open 0/10', 'touch by pulse won 2/2', MEND]);
    await page.waitForTimeout(800);
    await shot(page, 'touch-4-won');
    await page.evaluate(() => { window.__game.scene.stop('pieceMap'); window.__game.scene.start('menu'); });
    await waitForScene(page, 'menu');
    await showMenuPageWith(page, 'Little Steps');
    await expect.poll(() => page.evaluate(() => {
      const scene = window.__game.scene.getScene('menu') as unknown as { children: { list: { name: string; list?: { name: string }[] }[] } };
      return scene.children.list.flatMap((o) => [o, ...(o.list ?? [])]).map((o) => o.name).filter((n) => n.startsWith('touchPrize'));
    })).toEqual(['touchPrize:won']);
    await page.waitForTimeout(400);
    await shot(page, 'touch-5-card');
    expectNoErrors(errors);
  });
});
