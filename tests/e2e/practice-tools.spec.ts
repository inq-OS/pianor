import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { buttonPoint, clickButton, clickToolbar, expectNoErrors, openSettings, letGameRun, openBubbleFromMore, openGame, openPiece, playWithVirtualPiano, pieceXp, pressPracticeButton as press, sceneButton, sceneTexts, toScoreScreen, useOneLine, waitForScene, bandAction, sceneWords } from './helpers';

/** The practice screen's tools strip: the metronome click, the tempo percent, and a section to practise. */

/** Tap bar `bar` (0-based) of the staff with the real mouse, turning the staff's pages with the > and < buttons, or the arrow keys, first. */
async function tapBar(page: Page, bar: number, turn: 'buttons' | 'keys' = 'buttons', presses = 1): Promise<void> {
  // the sheet is one strip of lines (ft_0_16 rule 10): scroll it until the bar's line is in the window, then wait for it to stand
  const where = () => page.evaluate((index) => {
    const scene = window.__game.scene.getScene('practice');
    const layout = scene.playSession.layout;
    const view = scene.playSession.staffView;
    const system = layout.bars[index].system as number;
    const top = layout.scroll.firstTop + system * layout.scroll.pitch;
    return { shown: view.lineShown(system) as boolean, down: top > (view.scrollGoal as number), goal: view.scrollGoal as number };
  }, bar);
  for (let turns = 0; turns < 20; turns++) {
    const { shown, down, goal } = await where();
    if (shown) break;
    if (turn === 'keys') await page.keyboard.press(down ? 'ArrowRight' : 'ArrowLeft');
    else await press(page, down ? 'Next page' : 'Previous page');
    await expect.poll(async () => (await where()).goal).not.toBe(goal);
  }
  await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').playSession.staffView.gliding as boolean)).toBe(false);
  const point = await page.evaluate((index) => {
    const scene = window.__game.scene.getScene('practice');
    const layout = scene.playSession.layout;
    const b = layout.bars[index];
    const system = layout.systems[b.system];
    const view = scene.playSession.staffView;
    const top = view.origin.y as number; // the top bar and the tools strip, in screen pixels
    const canvas = document.querySelector('canvas')!;
    const rect = canvas.getBoundingClientRect();
    const x = b.x + b.width / 2;
    const y = top + (system.topLineY + system.bottomLineY) / 2 - (view.scrollY as number);
    return { x: rect.left + (x / canvas.width) * rect.width, y: rect.top + (y / canvas.height) * rect.height };
  }, bar);
  for (let i = 0; i < presses; i++) await page.mouse.click(point.x, point.y);
}

/** What the practice screen's buttons say they do: a picture button's tooltip (its name and key), else its label. */
const buttonNames = (page: Page) =>
  page.evaluate(() => (window.__game.scene.getScene('practice').buttons as { options: { label: string; tooltip?: string } }[]).map((b) => b.options.tooltip ?? b.options.label));

const buttonLabels = (page: Page) =>
  page.evaluate(() => (window.__game.scene.getScene('practice').buttons as { options: { label: string } }[]).map((b) => b.options.label));

/** The hand-shift arrows on Evening Chords' first page with the finger numbers on (ft_1_30.AC10). */
const EVENING_ARROWS = { up: 4, down: 4 };
const chartId = (page: Page) => page.evaluate(() => window.__game.scene.getScene('practice').chart.id as string);
const percent = (page: Page) => page.evaluate(() => window.__game.scene.getScene('practice').percent as number);

test.describe('practice tools (core_02 and core_03)', () => {
  test('the strip has the tempo percent, the bubble the click and the section button @smoke', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    expect(await sceneWords(page, 'practice')).toEqual(expect.arrayContaining(['-', '100%', '+']));
    expect(await openBubbleFromMore(page, 'practice')).toBe(true);
    expect(await buttonNames(page)).toContain('Section [Shift+R]'); // A | -> | B in the bubble
    await page.keyboard.press('Escape');
    // the metronome is a preference: on the settings bar's Beat (ft_1_20.AC31)
    expect(await sceneButton(page, 'practice', 'Click [Shift+M]')).toBeGreaterThanOrEqual(0);
    expectNoErrors(errors);
  });

  test('the name of a strip button stands over the sheet of music, not behind it (ft_1_20.AC18)', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    const at = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice') as unknown as { root: { x: number; y: number; scaleX: number }; scale: { width: number }; buttons: { options: { label: string }; box: { x: number; y: number; width: number; height: number } }[] };
      const { x, y, width, height } = scene.buttons.find((b) => b.options.label === 'Listen')!.box, k = scene.root.scaleX, zoom = window.innerWidth / scene.scale.width;
      return { x: (scene.root.x + (x + width / 2) * k) * zoom, y: (scene.root.y + (y + height / 2) * k) * zoom };
    });
    await page.mouse.move(at.x, at.y);
    // everything on the screen in the order it is drawn: the tip's layer last
    await expect.poll(() => page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice') as unknown as { children: { list: object[]; depthSort(): void }; buttons: { options: { label: string }; tip: { parentContainer: object }[] }[] };
      const tip = scene.buttons.find((b) => b.options.label === 'Listen')?.tip[0];
      scene.children.depthSort();
      return tip !== undefined && scene.children.list.at(-1) === tip.parentContainer;
    })).toBe(true);
    expectNoErrors(errors);
  });

  test('the piece shows its own BPM in Wait mode (ft_1_02d.AC6)', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    const bpm = await page.evaluate(() => Math.round(window.__game.scene.getScene('practice').chart.tempoMap[0].bpm as number));
    expect(await sceneWords(page, 'practice')).toContain(`${bpm} BPM`);
    await press(page, '-');
    await expect.poll(() => percent(page)).toBe(90);
    expect(await sceneWords(page, 'practice')).toContain(`${bpm} BPM`); // Wait mode: the percent does not change the tempo
    expectNoErrors(errors);
  });

  test('the tempo percent goes in steps of ten and is kept when the scene starts over', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await press(page, '-');
    await expect.poll(() => percent(page)).toBe(90);
    expect(await sceneTexts(page, 'practice')).toContain('90%');
    await press(page, '+');
    await press(page, '+');
    await expect.poll(() => percent(page)).toBe(110);
    expectNoErrors(errors);
  });

  test('in Tempo mode the percent changes the speed of the piece', async ({ page }) => {
    const errors = await openGame(page);
    await page.evaluate(() => window.__game.registry.get('context').profiles.updatePlaySettings({ mode: 'tempo' }));
    await openPiece(page, 'Little Steps');
    await press(page, '-');
    await expect.poll(() => percent(page)).toBe(90);
    expect(await page.evaluate(() => window.__game.scene.getScene('practice').transport.tempoPercent)).toBe(90);
    expectNoErrors(errors);
  });

  test('core_02.AC1 the click starts the metronome in Wait mode and stops it again', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    const running = () => page.evaluate(() => window.__game.registry.get('context').audio.metronome.running as boolean);
    expect(await running()).toBe(false);
    await press(page, 'Click');
    await expect.poll(running).toBe(true);
    await press(page, 'Click');
    await expect.poll(running).toBe(false);
    await page.keyboard.press('Escape'); // closes the Beat column
    await page.keyboard.press('Escape');
    await waitForScene(page, 'menu');
    expect(await running()).toBe(false); // leaving stops it
    expectNoErrors(errors);
  });

  test('two taps mark a section, which loops without giving any XP, until Whole piece', async ({ page }) => {
    test.slow();
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await press(page, 'Section');
    await expect.poll(() => sceneTexts(page, 'practice')).toContain('Tap the first bar of the part to practice.');
    await tapBar(page, 1);
    await expect.poll(() => sceneTexts(page, 'practice')).toContain('Now tap its last bar.');
    await tapBar(page, 2);
    await expect.poll(() => chartId(page)).toBe('little-steps#bars-2-3');
    expect(await page.evaluate(() => window.__game.scene.getScene('practice').chart.title as string)).toBe('Little Steps (bars 2 to 3)');
    // no title on the practice screen (ft_1_20, AX-3 provisional): the section is said by Whole piece in the bubble
    expect(await openBubbleFromMore(page, 'practice')).toBe(true);
    expect(await buttonNames(page)).toContain('Whole piece [Shift+R]');

    // play the six notes of bars 2 and 3: no results screen, no XP, and it starts over
    await playWithVirtualPiano(page, [67, 65, 65, 64, 62, 60]);
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').startData.lap)).toBe(1);
    expect(await pieceXp(page, 'little-steps')).toBe(0);
    expect(await page.evaluate(() => window.__game.scene.getScene('practice').playSession.controller.getState().stepIndex)).toBe(0);
    await playWithVirtualPiano(page, [67, 65, 65, 64, 62, 60]);
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').startData.lap)).toBe(2);

    await press(page, 'Whole piece');
    await expect.poll(() => chartId(page)).toBe('little-steps');
    await playWithVirtualPiano(page, [60, 62, 64, 65, 67, 65, 65, 64, 62, 60, 60]);
    await toScoreScreen(page);
    expect(await pieceXp(page, 'little-steps')).toBeGreaterThan(0); // the piece's XP (ft_1_13)
    expectNoErrors(errors);
  });

  test('core_03.AC4 a looped section wraps over to its first bar at once and the click keeps ticking (Wait mode)', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    const metronome = () => page.evaluate(() => ({ running: window.__game.registry.get('context').audio.metronome.running as boolean }));
    await press(page, 'Click');
    await expect.poll(async () => (await metronome()).running).toBe(true);
    await press(page, 'Section');
    await tapBar(page, 1);
    await tapBar(page, 2);
    await expect.poll(() => chartId(page)).toBe('little-steps#bars-2-3');
    // the Click survived the restart for the section; count its starts from here
    await page.evaluate(() => {
      const m = window.__game.registry.get('context').audio.metronome;
      const start = m.start.bind(m);
      (window as unknown as { __starts: number }).__starts = 0;
      m.start = (o: unknown) => { (window as unknown as { __starts: number }).__starts++; start(o); };
    });
    // the next lap's first key comes with the last of this one, before the scene has started again: it is that lap's
    await playWithVirtualPiano(page, [67, 65, 65, 64, 62, 60, 67]);
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').startData.lap)).toBe(1);
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').playSession.getState().noteProgress[0])).toBe('correct');
    // no pause and no restart of the click: it never stopped, and the next lap takes its first note at once
    expect((await metronome()).running).toBe(true);
    expect(await page.evaluate(() => (window as unknown as { __starts: number }).__starts)).toBe(0);
    expect(await page.evaluate(() => window.__game.scene.getScene('practice').playSession.staffView.sectionMarksShown as string[])).toContain('A ♩70 ↻2 ✓1/3'); // the lap is a mark on A, no line
    expectNoErrors(errors);
  });

  test('core_03.AC4 in Tempo mode the next lap starts on the beat, and a key pressed as the section wraps is its first note', async ({ page }) => {
    const errors = await openGame(page);
    await page.evaluate(() => window.__game.registry.get('context').profiles.updatePlaySettings({ mode: 'tempo' }));
    await openPiece(page, 'Little Steps');
    await press(page, 'Section');
    await tapBar(page, 1);
    await tapBar(page, 2);
    await expect.poll(() => chartId(page)).toBe('little-steps#bars-2-3');
    // the first lap is left unplayed; the moment its end is told, before the scene starts again, the next lap's first key
    // comes 50 ms early
    await page.evaluate(() => {
      const w = window as unknown as { __endMs?: number };
      const { clock } = window.__game.registry.get('context').audio;
      window.__game.events.on('poststep', () => {
        const { playSession } = window.__game.scene.getScene('practice');
        if (w.__endMs !== undefined || !playSession.controller.getState().done) return;
        w.__endMs = playSession.transport.endMs as number;
        const now = performance.now();
        window.__virtualDevice!.press(67, 80, now + w.__endMs - 50 - clock.fromDomTime(now));
      });
      window.__virtualDevice!.press(67);
      window.__virtualDevice!.release(67);
    });
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').startData.lap), { timeout: 30_000 }).toBe(1);
    const lap = await page.evaluate(() => {
      const { playSession } = window.__game.scene.getScene('practice');
      return { progress: playSession.getState().noteProgress[0], early: playSession.getState().timings[0]?.errorMs, late: playSession.transport.timeOfTick(0) - (window as unknown as { __endMs: number }).__endMs };
    });
    expect(lap.late).toBeCloseTo(0, 3);
    expect(lap.progress).toBe('correct');
    expect(Math.abs(lap.early + 50)).toBeLessThan(15);
    expectNoErrors(errors);
  });

  test('core_03.AC5 the ramp strip shows with a section; a step of +10% every lap speeds the next lap up', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    expect(await buttonLabels(page)).not.toContain('+0');
    await press(page, 'Section');
    await tapBar(page, 1);
    await tapBar(page, 2);
    await expect.poll(() => chartId(page)).toBe('little-steps#bars-2-3');
    // the ramp is an opening item of the band (ft_1_20.AC5): its panel opens over the staff's foot
    await press(page, 'Tempo ramp');
    expect(await buttonLabels(page)).toEqual(expect.arrayContaining(['+0', 'BPM', 'every 1', 'Clean', 'to 100', '%']));
    await press(page, 'BPM'); // the step's unit: now %
    for (let i = 0; i < 4; i++) await press(page, `+${[0, 1, 2, 5][i]}`); // 0 -> 1 -> 2 -> 5 -> 10
    await press(page, 'to 100'); // -> 110
    await press(page, 'Clean'); // off: every lap steps up
    expect(await buttonLabels(page)).toEqual(expect.arrayContaining(['+10', 'to 110']));
    // the mouse wheel over a value turns it by one: up on +10 gives +11, down again gives +10
    const centre = (label: string) => page.evaluate((l) => {
      const scene = window.__game.scene.getScene('practice');
      const b = (scene.buttons as { options: { label: string }; screenRect(): { left: number; top: number; right: number; bottom: number } }[]).find((x) => x.options.label === l)!;
      const r = b.screenRect();
      const canvas = document.querySelector('canvas')!;
      const rect = canvas.getBoundingClientRect();
      return { x: rect.left + (((r.left + r.right) / 2) / canvas.width) * rect.width, y: rect.top + (((r.top + r.bottom) / 2) / canvas.height) * rect.height };
    }, label);
    let at = await centre('+10');
    await page.mouse.move(at.x, at.y);
    await page.mouse.wheel(0, -100);
    await expect.poll(() => buttonLabels(page)).toContain('+11');
    at = await centre('+11');
    await page.mouse.move(at.x, at.y);
    await page.mouse.wheel(0, 100);
    await expect.poll(() => buttonLabels(page)).toContain('+10');
    await playWithVirtualPiano(page, [66, 67, 65, 65, 64, 62, 60]); // one wrong key first: no matter, Clean is off
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').startData.lap)).toBe(1);
    expect(await percent(page)).toBe(110);
    expect(await buttonLabels(page)).toEqual(expect.arrayContaining(['+10', 'to 110'])); // the ramp stays for the next laps
    // A carries the tempo and the lap; leaving the section, Kiur sums it up
    expect(await page.evaluate(() => window.__game.scene.getScene('practice').playSession.staffView.sectionMarksShown as string[])).toContain('A ♩77▲ ↻2 ✓0/3'); // ▲: the ramp has just stepped up
    // the marks stand over the beat dots, never on them (core_03 rule 7)
    expect(await page.evaluate(() => {
      const view = window.__game.scene.getScene('practice').playSession.staffView as { origin: { y: number }; lanes: { dots: { y: number; system: number }[] }[]; markTexts: { system: number; text: { y: number; displayHeight: number } }[] };
      const dots = view.lanes.flatMap((lane) => lane.dots);
      return dots.length > 0 && view.markTexts.every((m) => m.text.y + m.text.displayHeight / 2 < Math.min(...dots.filter((d) => d.system === m.system).map((d) => view.origin.y + d.y)));
    })).toBe(true);
    await press(page, 'Whole piece');
    await expect.poll(() => chartId(page)).toBe('little-steps');
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').playSession.staffView.chipsShown as string[])).toEqual(['↻1', '✓0', '♩70→77']); // chips over the staff (d312)
    expectNoErrors(errors);
  });

  test('core_03.AC8 the bars marked last come back on a later visit from the bubble, with their tempo and ramp', async ({ page }) => {
    test.slow();
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    expect(await openBubbleFromMore(page, 'practice')).toBe(true);
    expect((await buttonLabels(page)).filter((l) => /^Bars? \d/.test(l))).toEqual([]); // nothing marked yet
    await page.keyboard.press('Escape');
    await press(page, 'Section');
    await tapBar(page, 1);
    await expect.poll(() => sceneTexts(page, 'practice')).toContain('Now tap its last bar.');
    await tapBar(page, 2);
    await expect.poll(() => chartId(page)).toBe('little-steps#bars-2-3');
    await press(page, 'Tempo ramp');
    await press(page, '+0');
    await expect.poll(() => buttonLabels(page)).toContain('+1');
    await press(page, 'Tempo ramp');
    const before = await percent(page);
    await page.evaluate(() => { const s = window.__game.scene.getScene('practice'); s.setPercent(s.percent - 10); });
    await expect.poll(() => percent(page)).toBe(before - 10);
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').startData.ramp?.step)).toBe(1);

    // another visit: the piece opens whole, as ever, and the marked bars wait in the bubble
    await letGameRun(page, 500);
    const again = await openGame(page);
    await openPiece(page, 'Little Steps');
    expect(await chartId(page)).toBe('little-steps');
    expect(await openBubbleFromMore(page, 'practice')).toBe(true);
    expect(await buttonNames(page)).toContain('Bars 2 to 3 again');
    await page.screenshot({ path: test.info().outputPath('bars-again.png') });
    await press(page, 'Bars 2 to 3 again');
    await expect.poll(() => chartId(page)).toBe('little-steps#bars-2-3');
    expect(await percent(page)).toBe(before - 10);
    const ramp = () => page.evaluate(() => window.__game.scene.getScene('practice').startData.ramp?.step as number | undefined);
    expect(await ramp()).toBe(1);

    // the same bars opened by Analyse with a tempo and ramp of its own change nothing kept, and its ramp stays behind with it
    await press(page, 'Whole piece');
    await expect.poll(() => chartId(page)).toBe('little-steps');
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice') as unknown as { scene: { restart(data: unknown): void } };
      scene.scene.restart({ chartId: 'little-steps', section: { first: 1, last: 2 }, percent: 50, ramp: { step: 5, stepUnit: 'percent', every: 1, onlyClean: true, target: 100, targetUnit: 'percent' } });
    });
    await expect.poll(() => percent(page)).toBe(50);
    await press(page, 'Whole piece');
    await expect.poll(() => chartId(page)).toBe('little-steps');
    await press(page, 'Bars 2 to 3 again');
    await expect.poll(() => chartId(page)).toBe('little-steps#bars-2-3');
    expect([await percent(page), await ramp()]).toEqual([before - 10, 1]);
    expectNoErrors(errors);
    expectNoErrors(again);
  });

  test('a section with nothing to play is refused and Kiur asks for another last bar', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    // the same piece with bar 2 emptied: rests only there
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice');
      const chart = scene.fullChart as { id: string; notes: { bar: number }[] };
      (scene as unknown as { scene: { restart(data: unknown): void } }).scene.restart({ chart: { ...chart, id: 'rest-bar', notes: chart.notes.filter((n) => n.bar !== 1) } });
    });
    await expect.poll(() => chartId(page)).toBe('rest-bar');
    await press(page, 'Section');
    await tapBar(page, 1);
    await expect.poll(() => sceneTexts(page, 'practice')).toContain('Now tap its last bar.');
    await tapBar(page, 1);
    await expect.poll(() => sceneTexts(page, 'practice')).toContain('No notes to play there! Tap another last bar.');
    expect(await chartId(page)).toBe('rest-bar');
    expect(await page.evaluate(() => window.__game.scene.getScene('practice').picking)).toBe('last');
    await tapBar(page, 2); // bars 2 and 3: bar 3 has notes
    await expect.poll(() => chartId(page)).toBe('rest-bar#bars-2-3');
    expectNoErrors(errors);
  });

  test('marking and practising a section keeps the staff size; A marks the first bar, then A and B the section', async ({ page }) => {
    test.slow();
    const errors = await openGame(page);
    await useOneLine(page);
    await openPiece(page, 'Little Steps');
    const view = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice');
      return {
        staffSpace: scene.playSession.layout.staffSpace as number,
        scrolls: (scene.playSession.staffView.scrollMax as number) > 0,
        marks: scene.playSession.staffView.sectionMarksShown as string[],
        tint: [...((scene.playSession.staffView.section?.tint ?? []) as number[])],
      };
    });
    const before = await view();
    expect(before.scrolls).toBe(true); // one line at a time: bar 3 is on another line, out of the window
    await press(page, 'Section');
    await expect.poll(() => sceneTexts(page, 'practice')).toContain('Tap the first bar of the part to practice.');
    expect(await view()).toEqual({ ...before, marks: [], tint: [] }); // the same view, page by page, not the whole piece shrunk
    await tapBar(page, 1);
    await expect.poll(() => view()).toEqual({ ...before, marks: ['A'], tint: [1] });
    await tapBar(page, 2); // on the next line: scrolled to with the arrow-down button
    await expect.poll(() => chartId(page)).toBe('little-steps#bars-2-3');
    const section = await view();
    // the ramp strip under the tools (core_03.AC5) takes one row while a section plays, so the staff is a little smaller (32 to 27 px here), never the whole piece shrunk
    expect(section.staffSpace).toBeGreaterThanOrEqual(before.staffSpace * 0.8);
    expect(section.marks).toEqual(['A ♩70 ↻1 ✓0/3', 'B']); // A carries the tempo and the lap
    expectNoErrors(errors);
  });

  test('in a one-bar section B stands after the whole of A with its tempo and lap, not on top of it', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await press(page, 'Section');
    await tapBar(page, 1);
    await tapBar(page, 1);
    await expect.poll(() => chartId(page)).toBe('little-steps#bars-2-2');
    const marks = await page.evaluate(() => (window.__game.scene.getScene('practice').playSession.staffView.markTexts as { value: string; text: { x: number; displayWidth: number } }[])
      .map((m) => ({ text: m.value, x: m.text.x, width: m.text.displayWidth })));
    expect(marks.map((m) => m.text)).toEqual(['A ♩70 ↻1 ✓0/3', 'B']);
    expect(marks[1]!.x).toBeGreaterThan(marks[0]!.x + marks[0]!.width);
    expectNoErrors(errors);
  });

  test('a piece starts at the tempo percent where this player last played it', async ({ page }) => {
    test.slow();
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    expect(await percent(page)).toBe(100);
    await press(page, '+');
    await expect.poll(() => percent(page)).toBe(110);
    await playWithVirtualPiano(page, [60, 62, 64, 65, 67, 65, 65, 64, 62, 60, 60]);
    await toScoreScreen(page);
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.profile.attempts[0].play)).toEqual({ mode: 'wait', tempoPercent: 110 });
    await clickButton(page, 'results', await bandAction(page, 'results', 0)); // Play again
    await waitForScene(page, 'practice');
    expect(await percent(page)).toBe(110);
    expectNoErrors(errors);
  });

  test('Escape while marking a section cancels the marking and does not leave the piece', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await press(page, 'Section');
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').picking)).toBeNull();
    await letGameRun(page, 20, 300); // a leave would have started by now
    expect((await page.evaluate(() => window.__game.scene.getScenes(true).map((s: { scene: { key: string } }) => s.scene.key)))).toContain('practice');
    expectNoErrors(errors);
  });

  test('Escape while a section is practised gives no score screen: back to the pieces (core_03 rule 4)', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await press(page, 'Section');
    await tapBar(page, 1);
    await expect.poll(() => sceneTexts(page, 'practice')).toContain('Now tap its last bar.');
    await tapBar(page, 2);
    await expect.poll(() => chartId(page)).toBe('little-steps#bars-2-3');
    await playWithVirtualPiano(page, [67, 65, 65, 64, 62, 60]); // a lap
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').startData.lap)).toBe(1);
    await playWithVirtualPiano(page, [67, 65]); // and some keys of the next
    await page.keyboard.press('Escape');
    await waitForScene(page, 'menu');
    expect(await page.evaluate(() => window.__game.scene.getScenes(true).map((s: { scene: { key: string } }) => s.scene.key))).toEqual(['menu']);
    expectNoErrors(errors);
  });

  test('the wheel over the mode cell leaves the way to play alone, and over -, the percent and + it steps the tempo (ft_1_20.AC16)', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    // the tempo is set before the screen is drawn again with it: wait for the label
    const cell = async (label: string) => {
      const index = () => page.evaluate((l) => (window.__game.scene.getScene('practice').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label === l), label);
      await expect.poll(index).toBeGreaterThanOrEqual(0);
      return buttonPoint(page, 'practice', await index());
    };
    const mode = () => page.evaluate(() => window.__game.registry.get('context').profiles.playSettings.mode as string);
    expect(await mode()).toBe('wait');
    const wait = await cell('Wait');
    await page.mouse.move(wait.x, wait.y);
    await page.mouse.wheel(0, 100);
    await page.mouse.wheel(0, -100);
    await letGameRun(page, 5);
    expect(await mode()).toBe('wait');
    expect(await sceneWords(page, 'practice')).toContain('Wait');
    for (const label of ['-', '100%', '+']) {
      const before = await percent(page);
      const at = await cell(label === '100%' ? `${before}%` : label);
      await page.mouse.move(at.x, at.y);
      await page.mouse.wheel(0, -100); // up: faster
      await expect.poll(() => percent(page)).toBe(before + 10);
      await waitForScene(page, 'practice');
    }
    const back = await cell('-');
    await page.mouse.move(back.x, back.y);
    await page.mouse.wheel(0, 100); // down: slower
    await expect.poll(() => percent(page)).toBe(120);
    expectNoErrors(errors);
  });

  test('a bubble opened with Shift+F10 shows the key of every option that has one: the section; the preferences are on the settings bar', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await page.keyboard.press('Shift+F10');
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').menuOpen as boolean)).toBe(true);
    expect(await sceneTexts(page, 'practice')).toContain('⇧R');
    expect(await sceneTexts(page, 'practice')).not.toContain('⇧M');
    await page.keyboard.press('Escape');
    expectNoErrors(errors);
  });

  test('back from Settings the piece goes on at the note it stood on, in its section, lap and tempo', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await press(page, '-');
    await expect.poll(() => percent(page)).toBe(90);
    await press(page, 'Section');
    await tapBar(page, 1);
    await expect.poll(() => sceneTexts(page, 'practice')).toContain('Now tap its last bar.');
    await tapBar(page, 2);
    await expect.poll(() => chartId(page)).toBe('little-steps#bars-2-3');
    await playWithVirtualPiano(page, [67, 65, 65, 64, 62, 60]); // a lap
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').startData.lap)).toBe(1);
    await playWithVirtualPiano(page, [67, 65]); // two keys of the next
    const step = () => page.evaluate(() => window.__game.scene.getScene('practice').playSession.controller.getState().stepIndex as number);
    await expect.poll(step).toBe(2);
    await openSettings(page);
    await clickToolbar(page, 'back');
    await waitForScene(page, 'practice');
    expect(await chartId(page)).toBe('little-steps#bars-2-3');
    expect(await percent(page)).toBe(90);
    expect(await page.evaluate(() => window.__game.scene.getScene('practice').startData.lap)).toBe(1);
    expect(await step()).toBe(2);
    await playWithVirtualPiano(page, [65]); // the next note goes on from there
    await expect.poll(step).toBe(3);
    expectNoErrors(errors);
  });

  test('two presses of + before the screen starts over both count (a double click)', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice');
      const plus = (scene.buttons as { options: { label: string }; press(): void }[]).find((b) => b.options.label === '+')!;
      plus.press();
      plus.press();
    });
    await expect.poll(() => percent(page)).toBe(120);
    await waitForScene(page, 'practice');
    expect(await percent(page)).toBe(120);
    expectNoErrors(errors);
  });

  test('Shift+M toggles the click, plain M is still a note, Shift+= and Shift+- change the click speed', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    const running = () => page.evaluate(() => window.__game.registry.get('context').audio.metronome.running as boolean);
    const bpm = () => page.evaluate(() => (window.__game.registry.get('context').audio.metronome as unknown as { bpm: number }).bpm);
    await page.keyboard.press('Shift+KeyM');
    await expect.poll(running).toBe(true);
    const start = await bpm();
    await page.keyboard.press('Shift+Equal');
    await expect.poll(bpm).toBe(start + 5);
    await page.keyboard.press('Shift+Minus');
    await page.keyboard.press('Shift+Minus');
    await expect.poll(bpm).toBe(start - 5);
    await expect.poll(() => sceneWords(page, 'practice')).toContain(`70 BPM (${start - 5})`);
    await page.keyboard.press('Shift+KeyM');
    await expect.poll(running).toBe(false);
    expectNoErrors(errors);
  });

  test('Shift+R, 2, 3 marks bars 2 and 3 with the keyboard, and Shift+R again goes back to the whole piece', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await page.keyboard.press('Shift+KeyR');
    await expect.poll(() => sceneTexts(page, 'practice')).toContain('Tap the first bar of the part to practice.');
    await page.keyboard.press('Digit2');
    await expect.poll(() => sceneTexts(page, 'practice')).toContain('Now tap its last bar.');
    await page.keyboard.press('Digit3');
    await expect.poll(() => chartId(page)).toBe('little-steps#bars-2-3');
    expect(await openBubbleFromMore(page, 'practice')).toBe(true);
    expect(await buttonNames(page)).toContain('Whole piece [Shift+R]');
    await page.keyboard.press('Escape'); // closes the bubble
    await page.keyboard.press('Shift+KeyR');
    await expect.poll(() => chartId(page)).toBe('little-steps');
    expectNoErrors(errors);
  });

  test('ft_1_30.AC10: arrows above the written fingers where the hand moves show with the finger numbers, and hide without them', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&unlock=all');
    const arrows = () => page.evaluate(() => window.__game.scene.getScene('practice').playSession.staffView.handShiftsShown as { up: number; down: number });
    const fingersOn = () => page.evaluate(() => window.__game.scene.getScene('practice').hints.fingers as boolean);
    // Evening Chords writes its fingers: the hands move between its chords
    await openPiece(page, 'Evening Chords');
    expect(await arrows()).toEqual({ up: 0, down: 0 });
    await page.keyboard.press('KeyF');
    await expect.poll(fingersOn).toBe(true);
    await expect.poll(arrows).toEqual(EVENING_ARROWS);
    await page.keyboard.press('KeyF');
    await expect.poll(arrows).toEqual({ up: 0, down: 0 });
    expectNoErrors(errors);
  });

  test('ft_1_30.AC10: notes that show no finger show no arrow with the finger numbers on, so none points at a finger the staff does not show', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&unlock=all');
    // Twinkle moves the hand twice; then its arrows are drawn again as if no finger were written
    await openPiece(page, 'Twinkle Twinkle Little Star');
    await page.keyboard.press('KeyF');
    const arrows = () => page.evaluate(() => window.__game.scene.getScene('practice').playSession.staffView.handShiftsShown);
    await expect.poll(arrows).toEqual({ up: 1, down: 1 });
    await page.evaluate(() => {
      const view = window.__game.scene.getScene('practice').playSession.staffView as { layout: { notes: object[] }; drawShifts(): void };
      for (const n of view.layout.notes) Object.assign(n, { finger: null, headFinger: null });
      view.drawShifts();
    });
    expect(await arrows()).toEqual({ up: 0, down: 0 });
    expectNoErrors(errors);
  });

  test('ft_1_30.AC10 ft_1_30.AC14: Twinkle, with a few numbers written, shows the hand going up for A and back down for F', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&unlock=all');
    await openPiece(page, 'Twinkle Twinkle Little Star');
    await page.keyboard.press('KeyF');
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').playSession.staffView.handShiftsShown)).toEqual({ up: 1, down: 1 });
    expectNoErrors(errors);
  });

  test('Shift+R does not play a note (plain R still does), A and F switch the hints, Shift+R twice cancels the picking', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    // count the notes the judge sees (the scene's onJudged is called through `this`, so it can be wrapped)
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice');
      scene.judgedCount = 0;
      const original = scene.onJudged.bind(scene);
      scene.onJudged = (...args: unknown[]) => {
        scene.judgedCount++;
        original(...args);
      };
    });
    const judged = () => page.evaluate(() => window.__game.scene.getScene('practice').judgedCount as number);
    await page.keyboard.press('KeyA');
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').hints)).toEqual({ noteNames: true, fingers: false });
    await page.keyboard.press('KeyF');
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').hints)).toEqual({ noteNames: true, fingers: true });
    // the hints are on the settings bar's Hints (ft_1_20.AC31)
    expect(await sceneButton(page, 'practice', 'Note names [A]')).toBeGreaterThanOrEqual(0);
    expect(await buttonNames(page)).toEqual(expect.arrayContaining(['Note names [A]', 'Fingers [F]']));
    // the note names button is a note, and shows a name beside it once names are on
    const namesIcon = () => page.evaluate(() => (window.__game.scene.getScene('practice').buttons as { options: { label: string; icon?: { width: number } } }[]).find((b) => b.options.label === 'Note names')!.options.icon!.width);
    expect(await namesIcon()).toBe(10);
    await page.keyboard.press('Shift+KeyR'); // plain R is a note of the computer-keyboard piano; with Shift it is the section key
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').picking)).toBe('first');
    await page.keyboard.press('Shift+KeyR');
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').picking)).toBeNull();
    expect(await judged()).toBe(0); // A, F and Shift+R reached no piano (keys arrive in order, and the polls above saw them)
    await page.keyboard.press('KeyR'); // plain R is the note F5: the judge sees it (and it is wrong for the first step)
    await expect.poll(judged).toBe(1);
    await letGameRun(page, 10);
    expect(await judged()).toBe(1);
    expectNoErrors(errors);
  });

  test('ft_1_20.AC31 Fingers is dim for a piece with no finger numbers, and a switch for one with them', async ({ page }) => {
    const errors = await openGame(page);
    const dim = () => page.evaluate(() => (window.__game.scene.getScene('practice').buttons as { disabled: boolean; options: { label: string } }[]).find((b) => b.options.label === 'Fingers')?.disabled);
    const fingered = await page.evaluate(() => (window.__game.registry.get('context').pieces.list() as { chart: { id: string; notes: { finger?: number }[] } }[]).map(({ chart }) => ({ id: chart.id, has: chart.notes.some((n) => n.finger !== undefined) })));
    for (const has of [false, true]) {
      const piece = fingered.find((p) => p.has === has)!.id;
      await page.evaluate((chartId) => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: object): void } }).scene.start('practice', { chartId }); }, piece);
      await waitForScene(page, 'practice');
      await letGameRun(page, 5);
      await press(page, 'Hints');
      await expect.poll(dim).toBe(!has);
    }
    expectNoErrors(errors);
  });

  test('the strip\'s cells do not overlap and none is cut off, with a section and the BPM of Tempo mode (ft_1_20.AC18)', async ({ page }) => {
    const errors = await openGame(page);
    await page.evaluate(() => window.__game.registry.get('context').profiles.updatePlaySettings({ mode: 'tempo' }));
    await openPiece(page, 'Little Steps');
    await press(page, '-'); // a percent other than 100 makes the BPM label longest
    await expect.poll(() => percent(page)).toBe(90);
    await page.keyboard.press('Shift+KeyR');
    await page.keyboard.press('Digit2');
    await page.keyboard.press('Digit3');
    await expect.poll(() => chartId(page)).toBe('little-steps#bars-2-3');
    const band = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice');
      const rects = scene.buttons.map((b: { rect: { x: number; y: number; width: number; height: number } }) => b.rect).filter((r: { y: number }) => r.y >= (scene.px.height as number));
      return { width: scene.px.width as number, rects: rects as { x: number; y: number; width: number; height: number }[] };
    });
    // Listen, Start again, the mode, slower, the tempo, faster and More
    expect(band.rects.length).toBeGreaterThanOrEqual(7);
    for (const [i, a] of band.rects.entries()) {
      expect(a.x + a.width, `cell ${i}`).toBeLessThanOrEqual(band.width);
      for (const b of band.rects.slice(i + 1)) expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y, `cells ${i}`).toBe(true);
    }
    await page.screenshot({ path: test.info().outputPath('band.png') });
    expectNoErrors(errors);
  });

  test('core_03.AC5 the ramp panel fits in Estonian, over the staff and above the band, with its longest values', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'et');
    // in Estonian the piece book shows the chart's Estonian title
    await openPiece(page, 'Väikesed sammud');
    await page.keyboard.press('Shift+KeyR');
    await page.keyboard.press('Digit2');
    await page.keyboard.press('Digit3');
    await expect.poll(() => chartId(page)).toBe('little-steps#bars-2-3');
    // the longest values: +10, every 10, to 200 (in BPM: 140); the panel opened from its item (ft_1_20.AC5)
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice');
      scene.startData = { ...scene.startData, ramp: { step: 10, stepUnit: 'bpm', every: 10, onlyClean: true, target: 200, targetUnit: 'percent' } };
      scene.rampOpen = true;
      scene.redraw();
    });
    const rows = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice');
      const rects = scene.buttons.map((b: { rect: { x: number; y: number; width: number; height: number } }) => b.rect) as { x: number; y: number; width: number; height: number }[];
      return { width: scene.px.width as number, height: scene.px.height as number, rects };
    });
    // the panel's six buttons: the row along the main area's foot, just above the band
    const ramp = rows.rects.filter((r) => r.y + r.height <= rows.height && r.y >= rows.height - 20).sort((a, b) => a.x - b.x);
    expect(ramp.length).toBe(6);
    for (let i = 1; i < ramp.length; i++) expect(ramp[i - 1]!.x + ramp[i - 1]!.width, `button ${i}`).toBeLessThanOrEqual(ramp[i]!.x);
    expect(ramp.at(-1)!.x + ramp.at(-1)!.width).toBeLessThanOrEqual(rows.width);
    await page.screenshot({ path: test.info().outputPath('ramp-et.png') });
    expectNoErrors(errors);
  });

  test('ft_1_12.AC9 Kuula plays the piece with its notes lit, keys are not judged meanwhile, Space starts it over, and Stop gives the piece back to play', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await page.keyboard.press('Space'); // the clock counts in and runs
    const state = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice');
      const lit = [...(scene.playSession.staffView?.cursors ?? [])] as number[];
      return { listening: scene.listening as boolean, playing: (scene.listenAlong?.isPlaying ?? false) as boolean, lit, judged: (scene.playSession.getState().noteProgress as string[]).filter((p) => p !== 'pending').length };
    });
    // every change of the lit notes while Kuula plays, taken after each game step with the player's own song time: the
    // test reads what the screen showed frame by frame, not one moment that a slow poll can miss (a quarter at 70 BPM is
    // lit for under a second)
    type Lit = { lit: number[]; elapsed: number };
    await page.evaluate(() => {
      const w = window as unknown as { __lit: Lit[] };
      w.__lit = [];
      window.__game.events.on('poststep', () => {
        const scene = window.__game.scene.getScene('practice');
        const elapsed = scene.sys.isActive() && scene.listening ? (scene.listenAlong?.player.elapsedMs() as number | null) : null;
        if (elapsed === null || elapsed === undefined || elapsed < 0) return; // the lead-in: nothing sounds yet
        const lit = [...(scene.playSession?.staffView?.cursors ?? [])] as number[];
        if (lit.join(',') !== w.__lit.at(-1)?.lit.join(',')) w.__lit.push({ lit, elapsed });
      });
    });
    const litLog = () => page.evaluate(() => (window as unknown as { __lit: Lit[] }).__lit);
    /** The notes lit one after the other since entry `from` of the log (empty ones, between notes, left out). */
    const litSince = async (from: number) => (await litLog()).slice(from).map((l) => l.lit).filter((l) => l.length > 0);
    const listenButton = (label: string) => page.evaluate((text) => (window.__game.scene.getScene('practice').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label === text), label);
    const first = await page.evaluate(() => window.__game.scene.getScene('practice').chart.notes[0].midi as number);
    expect(await listenButton('Listen')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'practice', await listenButton('Listen'));
    await expect.poll(async () => (await state()).playing).toBe(true);
    // the first note lights as it sounds (after the lead-in)
    await expect.poll(() => litSince(0)).toContainEqual([0]);
    // the student's keys are not judged while the game plays the piece
    await playWithVirtualPiano(page, [first]);
    await letGameRun(page, 5);
    expect((await state()).judged).toBe(0);
    // the notes light one after the other, the first one first
    await expect.poll(async () => (await litSince(0)).length, { timeout: 10_000 }).toBeGreaterThanOrEqual(2);
    expect((await litSince(0)).slice(0, 2)).toEqual([[0], [1]]);
    // the space bar (AC8) starts the listening over from the first note: note 0 lights again
    const beforeSpace = (await litLog()).length;
    await page.keyboard.press('Space');
    await expect.poll(() => litSince(beforeSpace)).toContainEqual([0]);
    expect((await state()).listening).toBe(true);
    // the toolbar button is now Stop: the piece starts over, waiting for its first note
    await clickButton(page, 'practice', await listenButton('Stop'));
    await expect.poll(async () => (await state()).listening).toBe(false);
    expect((await state()).playing).toBe(false);
    await playWithVirtualPiano(page, [first]);
    await expect.poll(async () => (await state()).judged).toBe(1);
    expectNoErrors(errors);
  });
});

test.describe('the space bar starts the play over', () => {
  const stepIndex = (page: Page) => page.evaluate(() => window.__game.scene.getScene('practice').playSession.getState().stepIndex as number);

  test('ft_1_12.AC8 in Wait mode the space bar goes back to the first note, keeps the click on and plays no note', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    const running = () => page.evaluate(() => window.__game.registry.get('context').audio.metronome.running as boolean);
    await page.keyboard.press('Shift+KeyM');
    await expect.poll(running).toBe(true);
    await playWithVirtualPiano(page, [60, 62, 64]);
    await expect.poll(() => stepIndex(page)).toBe(3);
    await page.keyboard.press('Space');
    await expect.poll(() => stepIndex(page)).toBe(0);
    expect(await chartId(page)).toBe('little-steps');
    await expect.poll(running).toBe(true); // the click starts again with the piece
    // the keys played before the reset stay in the session: leaving opens the score screen, not the piece list
    expect(await page.evaluate(() => window.__game.scene.getScene('practice').session.notesRight as number)).toBe(3);
    // the piece goes on from its first note
    await playWithVirtualPiano(page, [60]);
    await expect.poll(() => stepIndex(page)).toBe(1);
    expectNoErrors(errors);
  });

  test('ft_1_12.AC8 a section starts over at its own first bar', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await page.keyboard.press('Shift+KeyR');
    await page.keyboard.press('Digit2');
    await page.keyboard.press('Digit3');
    await expect.poll(() => chartId(page)).toBe('little-steps#bars-2-3');
    await playWithVirtualPiano(page, [67]);
    await expect.poll(() => stepIndex(page)).toBe(1);
    await page.keyboard.press('Space');
    await expect.poll(() => stepIndex(page)).toBe(0);
    expect(await chartId(page)).toBe('little-steps#bars-2-3');
    expectNoErrors(errors);
  });

  test('ft_1_12.AC8 in Tempo mode the space bar counts in at once, with no key pressed', async ({ page }) => {
    const errors = await openGame(page);
    await page.evaluate(() => window.__game.registry.get('context').profiles.updatePlaySettings({ mode: 'tempo' }));
    await openPiece(page, 'Little Steps');
    const started = () => page.evaluate(() => window.__game.scene.getScene('practice').playSession.transport.started as boolean);
    expect(await started()).toBe(false);
    await page.keyboard.press('Space');
    await expect.poll(started).toBe(true);
    const running = () => page.evaluate(() => window.__game.registry.get('context').audio.metronome.running as boolean);
    await expect.poll(running).toBe(true); // the count-in clicks
    await expect.poll(() => sceneTexts(page, 'practice')).toContain('1');
    expectNoErrors(errors);
  });
});

test.describe('turning the staff\'s pages by hand', () => {
  test('ft_0_16.AC8 the arrow keys and the wheel scroll the sheet both ways, and the next key played brings the line played back', async ({ page }) => {
    const errors = await openGame(page);
    await useOneLine(page);
    await openPiece(page, 'Little Steps');
    const shown = () => page.evaluate(() => {
      const view = window.__game.scene.getScene('practice').playSession.staffView;
      return { goal: view.scrollGoal as number, max: view.scrollMax as number, first: view.lineShown(0) as boolean };
    });
    const { max } = await shown();
    expect(max).toBeGreaterThan(0);
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await shown()).goal).toBeGreaterThan(0);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft'); // the top stays
    await expect.poll(async () => (await shown()).goal).toBe(0);
    const middle = await page.evaluate(() => {
      const r = document.querySelector('canvas')!.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await page.mouse.move(middle.x, middle.y);
    for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 100); // the foot stays
    await expect.poll(async () => (await shown()).goal).toBe(max);
    await page.mouse.wheel(0, -100);
    // one notch up moves the sheet up by what the browser sends for it (about a notch's pixels), not to the top
    await expect.poll(async () => (await shown()).goal).toBeLessThan(max);
    expect((await shown()).goal).toBeGreaterThanOrEqual(max - 150);
    // a look only: the play waits at its first note, and playing it brings its line back into the window
    expect((await shown()).first).toBe(false);
    await playWithVirtualPiano(page, [60]);
    await expect.poll(async () => (await shown()).first).toBe(true);
    expect(await page.evaluate(() => window.__game.scene.getScene('practice').playSession.controller.getState().stepIndex)).toBe(1);
    expectNoErrors(errors);
  });

  test('ft_0_16.AC12 a touchpad swipe scrolls the sheet as far as it goes, and the page buttons move a window of lines, dim at the top and the foot', async ({ page }) => {
    const errors = await openGame(page);
    await useOneLine(page);
    await openPiece(page, 'Little Steps');
    const shown = () => page.evaluate(() => {
      const view = window.__game.scene.getScene('practice').playSession.staffView;
      return { goal: view.scrollGoal as number, max: view.scrollMax as number };
    });
    const { max } = await shown();
    expect(max).toBeGreaterThan(0);
    const middle = await page.evaluate(() => {
      const r = document.querySelector('canvas')!.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await page.mouse.move(middle.x, middle.y);
    // a swipe: many small steps, close together (sent at once in the page, as a touchpad does)
    await page.evaluate(({ x, y }) => {
      const canvas = document.querySelector('canvas')!;
      for (let i = 0; i < 6; i++) canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 10, clientX: x, clientY: y, bubbles: true, cancelable: true }));
    }, middle);
    await expect.poll(async () => (await shown()).goal).toBe(60);

    const disabled = (label: string) => page.evaluate((label) => {
      const scene = window.__game.scene.getScene('practice') as unknown as { buttons: { options: { label: string }; disabled: boolean }[] };
      return scene.buttons.find((b) => b.options.label === label)?.disabled ?? null;
    }, label);
    await press(page, 'Previous page');
    await expect.poll(async () => (await shown()).goal).toBe(0);
    await expect.poll(() => disabled('Previous page')).toBe(true);
    await press(page, 'Next page');
    await expect.poll(async () => (await shown()).goal).toBe(max); // Little Steps has two lines: one window down is the foot
    await expect.poll(() => disabled('Next page')).toBe(true);
    expect(await disabled('Previous page')).toBe(false);
    expectNoErrors(errors);
  });

  test('ft_0_16.AC16 a drag on the sheet scrolls it and starts nothing; the bar and line numbers show while it is scrolled by hand and go after it stops, never while the play scrolls it', async ({ page }) => {
    const errors = await openGame(page);
    await useOneLine(page);
    await openPiece(page, 'Little Steps');
    const shown = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice');
      const view = scene.playSession.staffView;
      return { goal: view.scrollGoal as number, numbers: view.scrollNumbersShown as boolean, marks: view.sectionMarksShown as string[], chart: scene.chart.id as string };
    });
    expect((await shown()).numbers).toBe(false);
    const r = await page.evaluate(() => {
      const b = document.querySelector('canvas')!.getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2, h: b.height };
    });
    await page.mouse.move(r.x, r.y);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(r.x, r.y - i * 10);
    await page.mouse.up();
    const dragged = await shown();
    expect(dragged.goal).toBeGreaterThan(50);
    expect(dragged.numbers).toBe(true);
    expect(dragged.marks).toEqual([]); // no bar was pressed
    expect(dragged.chart).toBe('little-steps');
    // the numbers go a while after the sheet stops
    await expect.poll(async () => (await shown()).numbers, { timeout: 10_000 }).toBe(false);
    // the play glides the sheet by itself: no numbers then
    await page.keyboard.press('ArrowLeft');
    await expect.poll(async () => (await shown()).goal).toBe(0);
    await expect.poll(async () => (await shown()).numbers, { timeout: 10_000 }).toBe(false);
    // play on until the sheet has moved on by itself: no numbers at any step
    const played = await page.evaluate(async () => {
      const scene = window.__game.scene.getScene('practice');
      const view = scene.playSession.staffView;
      const out: { goal: number; numbers: boolean }[] = [];
      for (const note of scene.chart.notes as { midi: number }[]) {
        window.__virtualDevice!.press(note.midi, 80);
        window.__virtualDevice!.release(note.midi);
        await new Promise((r) => setTimeout(r, 30));
        out.push({ goal: view.scrollGoal as number, numbers: view.scrollNumbersShown as boolean });
        if ((view.scrollGoal as number) > 0) break;
      }
      return out;
    });
    expect(played.at(-1)!.goal).toBeGreaterThan(0);
    expect(played.filter((p) => p.numbers)).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_0_16.AC16 in Tempo mode a sheet scrolled by hand is left alone for a while, then the playhead brings it back', async ({ page }) => {
    const errors = await openGame(page);
    await useOneLine(page);
    await page.evaluate(() => window.__game.registry.get('context').profiles.updatePlaySettings({ mode: 'tempo' }));
    await openPiece(page, 'Little Steps');
    await page.keyboard.press('Space'); // the clock counts in and runs
    const state = () => page.evaluate(() => {
      const view = window.__game.scene.getScene('practice').playSession.staffView;
      const line = (view.playhead as { system: number } | null)?.system ?? null;
      return { goal: view.scrollGoal as number, max: view.scrollMax as number, line, inSight: line !== null && (view.lineShown(line) as boolean) };
    });
    await expect.poll(async () => (await state()).line).not.toBeNull();
    // scrolled by hand to the foot, away from the playhead's line
    await page.evaluate(() => window.__game.scene.getScene('practice').playSession.staffView.scrollBy(100_000));
    const held = await state();
    expect(held.goal).toBe(held.max);
    expect(held.inSight).toBe(false);
    await page.waitForTimeout(1500); // within the hold the clock does not pull the sheet back
    expect((await state()).goal).toBe(held.max);
    await expect.poll(async () => (await state()).inSight, { timeout: 8_000 }).toBe(true);
    expectNoErrors(errors);
  });
});

test.describe('start from a tapped bar', () => {
  test('core_03.AC6 a first tap on a bar only shows the start mark, a second starts the play there, it loops back to it with no XP, and two taps on the mark take it away', async ({ page }) => {
    test.slow();
    const errors = await openGame(page);
    await useOneLine(page);
    await openPiece(page, 'Little Steps');
    const bars = await page.evaluate(() => window.__game.scene.getScene('practice').fullChart.bars.length as number);
    const marks = () => page.evaluate(() => window.__game.scene.getScene('practice').playSession.staffView.sectionMarksShown as string[]);
    const xp = await pieceXp(page, 'little-steps');
    await tapBar(page, 2, 'keys'); // on the second page: turned with the arrow key first
    // one tap is a look only: the bar is tinted under ▶ and the play stays where it was (no silent jump, d286)
    await expect.poll(marks).toEqual(['▶']);
    expect(await chartId(page)).toBe('little-steps');
    // a page turn takes the look away, and so does a key played
    await page.keyboard.press('ArrowLeft');
    await expect.poll(marks).toEqual([]);
    await tapBar(page, 2, 'keys');
    await expect.poll(marks).toEqual(['▶']);
    await playWithVirtualPiano(page, [60]);
    await expect.poll(marks).toEqual([]);
    expect(await chartId(page)).toBe('little-steps');
    await tapBar(page, 2, 'keys', 2);
    await expect.poll(() => chartId(page)).toBe(`little-steps#bars-3-${bars}`);
    expect(await marks()).toEqual(['▶']);
    expect(await page.evaluate(() => window.__game.scene.getScene('practice').picking)).toBeNull();

    // played to the end it loops back to the mark, with no XP
    const notes = await page.evaluate(() => (window.__game.scene.getScene('practice').chart.notes as { midi: number }[]).map((n) => n.midi));
    await playWithVirtualPiano(page, notes);
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').startData.lap as number)).toBe(1);
    expect(await chartId(page)).toBe(`little-steps#bars-3-${bars}`);
    expect(await marks()).toEqual(['▶']);
    expect(await pieceXp(page, 'little-steps')).toBe(xp);

    // a tap on the marked bar: the whole piece again, with no mark
    await tapBar(page, 0, 'keys', 2);
    await expect.poll(() => chartId(page)).toBe('little-steps');
    expect(await marks()).toEqual([]);
    expectNoErrors(errors);
  });

  // ft_1_57: the power user's auto-player plays a looped A to B section lap after lap, in Wait and Tempo mode
  const autoPlayer = async (page: Page, grade: number, mode: 'wait' | 'tempo') => page.evaluate(async ({ grade, mode }) => {
    const ctx = window.__game.registry.get('context');
    const id = ctx.profiles.profile.id as string;
    await ctx.profileLocks.setPassword(id, '', 'kodu', 'kodu');
    await ctx.powerUsers.setMarked(id, true);
    await ctx.powerUsers.refresh(id);
    await ctx.profiles.updatePlaySettings({ mode });
    const keys: number[] = [];
    (window as unknown as { __autoKeys: number[] }).__autoKeys = keys;
    ctx.keyboard.onNote((e: { kind: string; midi: number; source: string }) => { if (e.kind === 'on' && e.source === 'autoplay') keys.push(e.midi); });
    ctx.autoPlay.setGrade(grade);
  }, { grade, mode });
  const lap = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice').startData.lap ?? 0) as number);

  for (const mode of ['wait', 'tempo'] as const) {
    test(`ft_1_57.AC10 the auto-player plays an A to B section lap after lap in ${mode} mode, and a one-step section too`, async ({ page }) => {
      test.slow();
      const errors = await openGame(page);
      await openPiece(page, 'Little Steps');
      await press(page, 'Section');
      await tapBar(page, 1);
      await tapBar(page, 2);
      await expect.poll(() => chartId(page)).toBe('little-steps#bars-2-3');
      await autoPlayer(page, 5, mode);
      await expect.poll(() => lap(page), { timeout: 60_000 }).toBeGreaterThanOrEqual(2);
      // the lap's pass was clean: the grade 5 player missed nothing and pressed no wrong key
      // two whole laps of the section's six notes, key for key, with no stray key (in Tempo mode a start key may come first)
      const autoKeys = () => page.evaluate(() => (window as unknown as { __autoKeys: number[] }).__autoKeys);
      // every key pressed so far is the section's next note, lap after lap: nothing extra, nothing missing
      const section = [67, 65, 65, 64, 62, 60];
      const pressed = await autoKeys();
      const keys = mode === 'tempo' && pressed[0] === 67 && pressed[1] === 67 ? pressed.slice(1) : pressed;
      expect(keys.length).toBeGreaterThanOrEqual(12);
      expect(keys).toEqual(keys.map((_, i) => section[i % section.length]));
      // the last bar alone, one step: each lap is a new step to play. The player is stopped while the section is chosen: playing on, it
      // ends a pass of the whole piece and the score screen takes the buttons away between finding the Section button and pressing it
      await page.evaluate(() => window.__game.registry.get('context').autoPlay.setGrade(null));
      await press(page, 'Whole piece');
      await expect.poll(() => chartId(page)).toBe('little-steps');
      await press(page, 'Section');
      await tapBar(page, 3);
      await tapBar(page, 3);
      await expect.poll(() => chartId(page)).toBe('little-steps#bars-4-4');
      const from = await lap(page);
      await autoPlayer(page, 5, mode);
      await expect.poll(() => lap(page), { timeout: 60_000 }).toBeGreaterThanOrEqual(from + 2);
      // only the bar's one note, once a lap (a start key may come first in Tempo mode)
      const last = await autoKeys();
      expect(last.length).toBeGreaterThanOrEqual(2);
      expect(last.every((midi) => midi === 60)).toBe(true);
      expectNoErrors(errors);
    });
  }
});
