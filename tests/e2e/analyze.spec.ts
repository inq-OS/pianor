import { expect, test } from './fixtures';
import { LITTLE_STEPS, clickButton, expectNoErrors, openGame, openPiece, playAtPace, playWithVirtualPiano, pressPracticeButton as press, results, sceneTexts, toScoreScreen, waitForScene } from './helpers';

/** The practice log (core_10) and the Analyze screen: where a piece is tricky and what to practise. */

test.describe('practice analysis (core_10)', () => {
  test('core_10.AC1: every bar played is logged, with the misses of the bar', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await playWithVirtualPiano(page, [61]); // a wrong key before the first note
    await playWithVirtualPiano(page, LITTLE_STEPS);
    await toScoreScreen(page);
    expect((await results(page)).mistakes).toBeGreaterThan(0);
    const log = await page.evaluate(() => window.__game.registry.get('context').profiles.practiceFor('little-steps') as { bar: number; firstTry: number; notes: number; section: unknown; misses: unknown[] }[]);
    expect(log.length).toBeGreaterThan(1);
    expect(log.every((p) => p.section === null)).toBe(true);
    expect(log[0]!.misses.length).toBe(1); // the first note was not right the first time
    expectNoErrors(errors);
  });

  test('core_10.AC8: Analyze shows the tricky sections with a start tempo, and Practice opens that section with a ramp', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    const id = await page.evaluate(() => window.__game.scene.getScene('practice').chart.id as string);
    // bar 1 (0-based) was missed three times, bar 3 once, bars 0 and 2 were clean
    await page.evaluate((pieceId) => {
      const play = (bar: number, firstTry: number) => ({ at: new Date().toISOString(), pieceId, bar, notes: 4, firstTry, timing: null, mode: 'wait' as const, tempoPercent: 100, section: null, misses: [] });
      return window.__game.registry.get('context').profiles.recordBarPlays([play(0, 4), play(1, 1), play(1, 2), play(1, 1), play(2, 4), play(3, 3)]);
    }, id);
    // practised in bars 1 and 2 at 70 percent: Back from Analyze opens it so again
    await page.evaluate((chartId) => { (window.__game.scene.getScene('practice') as unknown as { scene: { restart(data: unknown): void } }).scene.restart({ chartId, section: { first: 0, last: 1 }, percent: 70 }); }, id);
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').startData.section as unknown)).toEqual({ first: 0, last: 1 });
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/practice-strip.png` });
    await press(page, 'Analyze');
    await waitForScene(page, 'analyze');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'practice');
    expect(await page.evaluate(() => {
      const { section, percent } = window.__game.scene.getScene('practice').startData as { section: unknown; percent: number };
      return { section, percent };
    })).toEqual({ section: { first: 0, last: 1 }, percent: 70 });
    await press(page, 'Analyze');
    await waitForScene(page, 'analyze');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/analyze.png` });
    const texts = await sceneTexts(page, 'analyze');
    expect(texts).toEqual(expect.arrayContaining(['Bar 2', 'Practice 80%']));
    const index = await page.evaluate(() => (window.__game.scene.getScene('analyze').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label === 'Practice 80%'));
    await clickButton(page, 'analyze', index);
    await waitForScene(page, 'practice');
    const section = await page.evaluate(() => window.__game.scene.getScene('practice').startData.section as { first: number; last: number });
    expect(section).toEqual({ first: 1, last: 1 });
    const data = await page.evaluate(() => window.__game.scene.getScene('practice').startData as { percent: number; ramp: { step: number; stepUnit: string } });
    expect(data.percent).toBe(80); // the proposed start tempo
    expect(data.ramp).toMatchObject({ step: 5, stepUnit: 'percent' }); // and its ramp towards the piece's own tempo
    expectNoErrors(errors);
  });

  test('core_10.AC8: a section of several bars fits its card in both languages', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    const id = await page.evaluate(() => window.__game.scene.getScene('practice').chart.id as string);
    await page.evaluate((pieceId) => {
      const play = (bar: number) => ({ at: new Date().toISOString(), pieceId, bar, notes: 4, firstTry: 1, timing: null, mode: 'wait' as const, tempoPercent: 100, section: null, misses: [] });
      return window.__game.registry.get('context').profiles.recordBarPlays([play(0), play(1), play(2), play(3)]);
    }, id);
    await press(page, 'Analyze');
    await waitForScene(page, 'analyze');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/analyze-bars.png` });
    expect(await sceneTexts(page, 'analyze')).toContain('Bars 1-4');
    const fits = await page.evaluate(() => (window.__game.scene.getScene('analyze').buttons as { options: { label: string; x: number; width: number } }[]).map((b) => b.options));
    const [bars, practise] = fits.filter((o) => o.label.startsWith('Bars') || o.label.startsWith('Practice'));
    expect(bars!.x + bars!.width / 2).toBeLessThanOrEqual(practise!.x - practise!.width / 2); // the two buttons do not overlap
    expectNoErrors(errors);
  });

  test('core_10.AC8: a long piece is shown a line at a time, with page buttons, and does not run over the cards', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await openPiece(page, 'Echo Giant');
    const id = await page.evaluate(() => window.__game.scene.getScene('practice').chart.id as string);
    await page.evaluate((pieceId) => {
      const play = (bar: number) => ({ at: new Date().toISOString(), pieceId, bar, notes: 4, firstTry: 1, timing: null, mode: 'wait' as const, tempoPercent: 100, section: null, misses: [] });
      return window.__game.registry.get('context').profiles.recordBarPlays([play(20), play(21)]);
    }, id);
    await press(page, 'Analyze');
    await waitForScene(page, 'analyze');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/analyze-long.png` });
    expect(await sceneTexts(page, 'analyze')).toEqual(expect.arrayContaining(['<', '>']));
    // it opens on the page of the weakest section, near the piece's end, and says which page it is
    const count = (await sceneTexts(page, 'analyze')).find((x) => /^\d+\/\d+$/.test(x))!;
    expect(Number(count.split('/')[0])).toBeGreaterThan(1);
    // the next page's button stands clear of the gear, so a real press turns the page
    const at = await page.evaluate(() => {
      const next = (window.__game.scene.getScene('analyze').buttons as unknown as { options: { label: string }; screenCenter(): { x: number; y: number } }[]).find((b) => b.options.label === '>')!;
      const c = next.screenCenter(), canvas = document.querySelector('canvas')!, r = canvas.getBoundingClientRect();
      return { x: r.left + (c.x / canvas.width) * r.width, y: r.top + (c.y / canvas.height) * r.height };
    });
    await page.mouse.click(at.x, at.y);
    const [shown, of] = count.split('/').map(Number) as [number, number];
    await expect.poll(() => sceneTexts(page, 'analyze')).toContain(`${shown + 1}/${of}`);
    expectNoErrors(errors);
  });

  test('core_10.AC8: a piece not played yet shows its plain staff and no line of text', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await press(page, 'Analyze');
    await waitForScene(page, 'analyze');
    // only the piece's title and the toolbar have words (no hint lines)
    const texts = await sceneTexts(page, 'analyze');
    expect(texts).toContain('Little Steps');
    expect(texts.filter((x) => !['Little Steps', 'TUVI', 'Rank 1'].includes(x) && !/XP$/.test(x))).toEqual([]);
    // the title starts right of the door in the top left corner, not under it
    const clear = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('analyze') as unknown as { root: { list: { text?: string; x: number }[] }; toolbarButtons: { back: { rect: { x: number; width: number } } | null } };
      const title = scene.root.list.find((o) => o.text === 'Little Steps');
      const door = scene.toolbarButtons.back?.rect;
      return title !== undefined && door !== undefined && title.x >= door.x + door.width;
    });
    expect(clear).toBe(true);
    expectNoErrors(errors);
  });

  test('Analyze counts the notes of the bar held too short in Tempo mode (core_01 slice f3)', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    const id = await page.evaluate(() => window.__game.scene.getScene('practice').chart.id as string);
    await page.evaluate((pieceId) => {
      const play = (bar: number, timing: number, short: number) => ({ at: new Date().toISOString(), pieceId, bar, notes: 4, firstTry: 4, timing, mode: 'tempo' as const, tempoPercent: 100, section: null, misses: [], short });
      return window.__game.registry.get('context').profiles.recordBarPlays([play(0, 100, 0), play(1, 60, 2), play(1, 55, 1), play(2, 100, 0), play(3, 95, 0)]);
    }, id);
    await press(page, 'Analyze');
    await waitForScene(page, 'analyze');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/analyze-short.png` });
    expect(await sceneTexts(page, 'analyze')).toContain('Bar 2: 3 notes held too short');
    const log = await page.evaluate(() => window.__game.registry.get('context').profiles.practiceFor('little-steps') as { short?: number }[]);
    expect(log.map((p) => p.short)).toEqual([0, 2, 1, 0, 0]); // kept in the save
    expectNoErrors(errors);
  });

  test('core_10.AC11: a note the student keeps stopping at is marked with an hourglass, and its bars are offered to practise', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    const id = await page.evaluate(() => window.__game.scene.getScene('practice').chart.id as string);
    // every note right; before the first note of bar 3 (from 1) a stop in three plays of four, before the third of bar 2 in one
    await page.evaluate((pieceId) => {
      const play = (bar: number, stops?: number[]) => ({ at: new Date().toISOString(), pieceId, bar, notes: 4, firstTry: 4, timing: null, mode: 'wait' as const, tempoPercent: 100, section: null, misses: [], ...(stops ? { stops } : {}) });
      return window.__game.registry.get('context').profiles.recordBarPlays([1, 2, 3, 4].flatMap((n) => [play(0), play(1, n === 1 ? [960] : undefined), play(2, n < 4 ? [0] : undefined), play(3)]));
    }, id);
    await press(page, 'Analyze');
    await waitForScene(page, 'analyze');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/analyze-stops.png` });
    const texts = await sceneTexts(page, 'analyze');
    expect(texts).toEqual(expect.arrayContaining(['Bars 2-3', 'Bar 3: 3 stops, 4 plays']));
    const index = await page.evaluate(() => (window.__game.scene.getScene('analyze').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label.startsWith('Practice')));
    await clickButton(page, 'analyze', index);
    await waitForScene(page, 'practice');
    expect(await page.evaluate(() => window.__game.scene.getScene('practice').startData.section as unknown)).toEqual({ first: 1, last: 2 });
    expectNoErrors(errors);
  });

  test('core_10.AC10: a stop of the student, every key right, is kept from a real play and shown after the second one', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    // from the first note of bar 3 (the seventh) on, everything comes five quarters late
    const late = Object.fromEntries(LITTLE_STEPS.map((_, i) => [i, i >= 6 ? 5 : 0]));
    for (let time = 0; time < 2; time++) {
      const { id, notes } = await page.evaluate(() => {
        const { chart } = window.__game.scene.getScene('practice') as unknown as { chart: { id: string; notes: { midi: number; tick: number }[] } };
        return { id: chart.id, notes: chart.notes.map(({ midi, tick }) => ({ midi, tick })) };
      });
      await playAtPace(page, notes, 300, late);
      await toScoreScreen(page);
      await page.evaluate((chartId) => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } }).scene.start('practice', { chartId }); }, id);
      await waitForScene(page, 'practice');
    }
    const stops = await page.evaluate(() => (window.__game.registry.get('context').profiles.practiceFor('little-steps') as { bar: number; stops?: number[] }[]).flatMap((p) => (p.stops ? [[p.bar, ...p.stops]] : [])));
    expect(stops).toEqual([[2, 0], [2, 0]]);
    await press(page, 'Analyze');
    await waitForScene(page, 'analyze');
    expect(await sceneTexts(page, 'analyze')).toEqual(expect.arrayContaining(['Bars 2-3', 'Bar 3: 2 stops, 2 plays']));
    expectNoErrors(errors);
  });

  test('core_10.AC8: only the chosen section has a Practice button, and it practises the section tapped', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    const id = await page.evaluate(() => window.__game.scene.getScene('practice').chart.id as string);
    await page.evaluate((pieceId) => {
      const play = (bar: number, firstTry: number) => ({ at: new Date().toISOString(), pieceId, bar, notes: 4, firstTry, timing: null, mode: 'wait' as const, tempoPercent: 100, section: null, misses: [] });
      return window.__game.registry.get('context').profiles.recordBarPlays([play(0, 1), play(1, 4), play(2, 2), play(3, 4)]);
    }, id);
    await press(page, 'Analyze');
    await waitForScene(page, 'analyze');
    const labels = () => page.evaluate(() => (window.__game.scene.getScene('analyze').buttons as { options: { label: string } }[]).map((b) => b.options.label));
    const practise = async () => (await labels()).filter((l) => l.startsWith('Practice'));
    expect(await practise()).toHaveLength(1);
    await clickButton(page, 'analyze', (await labels()).indexOf('Bar 3'));
    await expect.poll(() => sceneTexts(page, 'analyze')).toContain('Bar 3: % right first time');
    expect(await practise()).toHaveLength(1);
    await clickButton(page, 'analyze', (await labels()).findIndex((l) => l.startsWith('Practice')));
    await waitForScene(page, 'practice');
    expect(await page.evaluate(() => window.__game.scene.getScene('practice').startData.section as unknown)).toEqual({ first: 2, last: 2 });
    expectNoErrors(errors);
  });
});
