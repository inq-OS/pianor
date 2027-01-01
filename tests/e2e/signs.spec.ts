// Covers core_09.AC47, core_09.AC48, core_09.AC84, core_09.AC86, core_09.AC87, core_09.AC88, core_09.AC101 to core_09.AC104, core_09.AC113, core_09.AC115, core_09.AC116, core_09.AC123, core_09.AC124, core_09.AC125, core_09.AC126, core_09.AC127.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { expectNoErrors, openGame, openPiece, playOnTheClock, playWithVirtualPiano, results, toScoreScreen, waitForScene } from './helpers';

/** `tests/fixtures/e2e/pieces/sign-sampler`: one bar for each group of signs (synthetic, made for these tests). */
const PIECE = 'Sign Sampler';

const touchSigns = (page: Page) =>
  page.evaluate(() => {
    const view = window.__game.scene.getScene('practice').playSession.staffView;
    const plain = (m: { note: number; kind: string }) => `${m.note} ${m.kind}`;
    return {
      layout: (view.layout.articulations as { note: number; kind: string; system: number }[]).filter((m) => view.onPage(m.system)).map(plain),
      drawn: (view.articulationsShown as { note: number; kind: string }[]).map(plain),
    };
  });

/** The hairpins and loudness marks of the page shown, as the layout has them and as drawn. */
const loudness = (page: Page) =>
  page.evaluate(() => {
    const view = window.__game.scene.getScene('practice').playSession.staffView;
    const pins = view.layout.hairpins as { kind: string; system: number; x1: number; x2: number }[];
    return {
      layout: pins.filter((p) => view.onPage(p.system)).map((p) => p.kind), drawn: (view.hairpinsShown as { kind: string }[]).map((p) => p.kind),
      wide: pins.every((p) => p.x2 > p.x1), marks: (view.layout.notes as { dynamic?: { text: string } }[]).flatMap((n) => (n.dynamic ? [n.dynamic.text] : [])),
    };
  });

/** Plays every note of the open piece as it sounds, a tied one once, up to the score screen. */
async function playWritten(page: Page): Promise<void> {
  const at = await page.evaluate((): [number, number][] => {
    const notes = window.__game.scene.getScene('practice').playSession.chart.notes as { midi: number; tick: number; dur: number; track: string; tieNext?: boolean }[];
    const held = new Set(notes.filter((n) => n.tieNext).map((n) => `${n.track} ${n.midi} ${n.tick + n.dur}`));
    return notes.filter((n) => !held.has(`${n.track} ${n.midi} ${n.tick}`)).map((n) => [n.tick, n.midi]);
  });
  for (const tick of [...new Set(at.map(([t]) => t))]) await playWithVirtualPiano(page, at.filter(([t]) => t === tick).map(([, midi]) => midi));
  await toScoreScreen(page);
}

test.describe('signs on the staff (core_09)', () => {
  test('(core_09.AC84) a tenuto, a wedge and a marcato are drawn where the layout put them, and the piece plays to its end', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, PIECE);
    const marks = await touchSigns(page);
    expect(marks.drawn).toEqual(marks.layout);
    expect(new Set(marks.drawn.map((m) => m.split(' ')[1]))).toEqual(new Set(['tenuto', 'staccatissimo', 'staccato', 'marcato', 'accent', 'fermata']));
    await playWithVirtualPiano(page, [64, 65, 67, 69, 72, 74, 71, 76, 64, 67, 65, 74, 67, 72, 64, 72, 60, 62, 64, 65, 72, 71, 69, 67, 64, 67, 72]);
    await toScoreScreen(page);
    expect(await results(page)).toMatchObject({ notes: 27, mistakes: 0 });
    expectNoErrors(errors);
  });

  test('(core_09.AC86, core_09.AC87) a growing and a fading hairpin are drawn, and the loudness marks beside them', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, PIECE);
    // on from the first four bars, to where the marks are on the page
    for (const midi of [64, 65, 67, 69, 72, 74, 71, 76, 64, 67, 65, 74, 67, 72, 64, 72, 60, 62, 64, 65]) await playWithVirtualPiano(page, [midi]);
    await expect.poll(async () => (await loudness(page)).drawn).not.toHaveLength(0);
    const shown = await loudness(page);
    expect(shown).toMatchObject({ drawn: shown.layout, wide: true, marks: ['p', 'f', 'sf', 'sfz', 'fp'] });
    expectNoErrors(errors);
  });

  test('(core_09.AC88) the words along both staves are drawn as the layout has them', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Word Sampler');
    const { drawn, layout } = await page.evaluate(() => {
      const view = window.__game.scene.getScene('practice').playSession.staffView;
      const words = view.layout.words as { text: string; system: number }[];
      return { drawn: view.wordsShown as string[], layout: words.filter((w) => view.onPage(w.system)).map((w) => w.text) };
    });
    expect(drawn).toEqual(layout);
    expect(drawn).toEqual(expect.arrayContaining(['Allegro', 'dolce', 'm.s.', 'poco rit.', 'a tempo']));
    expectNoErrors(errors);
  });

  for (const [id, meters] of [['gurlitt-op101-18', ['6/4', '3/2']], ['gurlitt-op74-14', ['2/4', '12/16']]] as const) {
    test(`(core_09.AC123, core_09.AC124) a book's number in ${meters.join(' and ')} opens on the staff and is played to its end`, async ({ page }) => {
      const errors = await openGame(page);
      await page.evaluate((chartId) => { (window.__game.scene.getScene('menu') as unknown as { scene: { start(k: string, d: object): void } }).scene.start('practice', { chartId }); }, id);
      await waitForScene(page, 'practice');
      const shown = await page.evaluate(() => (window.__game.scene.getScene('practice').playSession.chart.meterMap as { num: number; den: number }[]).map((m) => `${m.num}/${m.den}`));
      expect(shown).toEqual(meters);
      await playWritten(page);
      expect(await results(page)).toMatchObject({ mistakes: 0 });
      expectNoErrors(errors);
    });
  }

  test('(core_09.AC91, core_09.AC92) a D.S. al Coda is drawn, and the virtual player follows it to the end', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Road Sampler');
    const drawn = await page.evaluate(() => {
      const view = window.__game.scene.getScene('practice').playSession.staffView;
      const words = (view.layout.road as { glyph?: string; system: number }[]).filter((w) => view.onPage(w.system));
      return { signs: view.roadSignsShown as string[], layout: words.flatMap((w) => w.glyph ?? []), words: view.wordsShown as string[] };
    });
    expect(drawn.signs).toEqual(drawn.layout);
    expect(drawn.signs).toContain('segno');
    expect(drawn.words).toContain('To Coda');
    const at = await page.evaluate(() => window.__game.scene.getScene('practice').playSession.chart.notes.map((n: { midi: number; tick: number }) => [n.tick, n.midi]) as [number, number][]);
    expect(at.at(-1)![0]).toBe(11 * 1920);
    for (const tick of [...new Set(at.map(([t]) => t))]) await playWithVirtualPiano(page, at.filter(([t]) => t === tick).map(([, midi]) => midi));
    await toScoreScreen(page);
    expect(await results(page)).toMatchObject({ mistakes: 0 });
    expectNoErrors(errors);
  });

  test('(core_09.AC115) a minuet with a pick-up goes back to it from the last bar and ends at the Fine inside its bar', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Minuet Sampler');
    const inside = await page.evaluate(() => {
      const { layout, wordsShown } = window.__game.scene.getScene('practice').playSession.staffView;
      const bar = layout.bars[4] as { x: number; width: number };
      const lines = (layout.barlines as { kind: string; x: number }[]).filter((b) => b.kind === 'double').map((b) => b.x > bar.x && b.x < bar.x + bar.width);
      return { lines, words: wordsShown as string[] };
    });
    expect(inside.lines).toEqual([true]);
    expect(inside.words).toEqual(expect.arrayContaining(['Fine', 'D.C. al Fine']));
    const at = await page.evaluate(() => window.__game.scene.getScene('practice').playSession.chart.notes.map((n: { midi: number; tick: number }) => [n.tick, n.midi]) as [number, number][]);
    // eight bars, then the pick-up, three bars and the two beats up to the Fine
    expect(at.at(-1)![0]).toBe((24 + 1 + 9) * 480);
    await playWritten(page);
    expect(await results(page)).toMatchObject({ mistakes: 0 });
    expectNoErrors(errors);
  });

  test('(core_09.AC116) a bar cut in two by its repeat signs has one number, and both parts are played twice from their pick-ups', async ({ page }) => {
    const errors = await openGame(page);
    await page.evaluate(() => window.__game.registry.get('context').profiles.updateBarNumberSettings({ mode: 'every' }));
    await openPiece(page, 'Half Bar Sampler');
    const staff = await page.evaluate(() => {
      const { layout, barNumbers } = window.__game.scene.getScene('practice').playSession.staffView as unknown as { layout: { repeatSigns: { side: string }[] }; barNumbers: { index: number; number: number }[] };
      return { signs: layout.repeatSigns.map((r) => r.side), numbers: barNumbers.map((n) => `${n.index}:${n.number}`) };
    });
    expect(staff.signs).toEqual(['end', 'start', 'end']);
    expect(staff.numbers).toEqual(['0:0', '1:1', '2:2', '3:3', '4:4', '6:5', '7:6', '8:7', '9:8']);
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
    // four bars twice, four bars twice, and the first four once more
    const end = await page.evaluate(() => window.__game.scene.getScene('practice').playSession.chart.bars.at(-1).endTick as number);
    expect(end).toBe((12 * 5) * 480);
    await playWritten(page);
    expect(await results(page)).toMatchObject({ mistakes: 0 });
    expectNoErrors(errors);
  });

  test('(core_09.AC47, core_09.AC48) the cursor goes back after the first ending and over it to the second, and the piece plays to its end', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Ending Sampler');
    const brackets = await page.evaluate(() => (window.__game.scene.getScene('practice').playSession.staffView.layout.endings as { number: number }[]).map((e) => e.number));
    expect(brackets).toEqual([1, 2]);
    /** The written bar (from 1) the cursor stands in, read from the staff. */
    const cursorBar = () => page.evaluate(() => {
      const { staffView, written } = window.__game.scene.getScene('practice').playSession as unknown as { staffView: { cursors: Set<number> }; written: { notes: { bar: number }[] } };
      return Math.min(...[...staffView.cursors].map((i) => written.notes[i]!.bar)) + 1;
    });
    const at = await page.evaluate(() => window.__game.scene.getScene('practice').playSession.chart.notes.map((n: { midi: number; tick: number }) => [n.tick, n.midi]) as [number, number][]);
    const bars: number[] = [];
    for (const tick of [...new Set(at.map(([t]) => t))]) {
      if (tick % 1920 === 0) {
        const want = [1, 2, 3, 1, 4, 5][tick / 1920]!;
        await expect.poll(cursorBar).toBe(want);
        bars.push(want);
      }
      await playWithVirtualPiano(page, at.filter(([t]) => t === tick).map(([, midi]) => midi));
    }
    expect(bars).toHaveLength(6);
    await toScoreScreen(page);
    expect(await results(page)).toMatchObject({ mistakes: 0 });
    expectNoErrors(errors);
  });

  test('(core_09.AC93, core_09.AC94) bar repeat signs and a rest of four bars are drawn, and their bars are played', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Simile Sampler');
    const shown = await page.evaluate(() => window.__game.scene.getScene('practice').playSession.staffView.barSignsShown as { repeats: number[]; rests: number[] });
    expect(shown).toEqual({ repeats: [1, 1, 2], rests: [4] });
    const at = await page.evaluate(() => window.__game.scene.getScene('practice').playSession.chart.notes.map((n: { midi: number; tick: number }) => [n.tick, n.midi]) as [number, number][]);
    expect(at).toHaveLength(26);
    for (const tick of [...new Set(at.map(([t]) => t))]) await playWithVirtualPiano(page, at.filter(([t]) => t === tick).map(([, midi]) => midi));
    await toScoreScreen(page);
    expect(await results(page)).toMatchObject({ mistakes: 0 });
    expectNoErrors(errors);
  });

  test('(core_09.AC95, core_09.AC96) rolled chords and a courtesy accidental are drawn, and the piece is played', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Roll Sampler');
    const { rolls, courtesy } = await page.evaluate(() => {
      const { rollsShown, layout } = window.__game.scene.getScene('practice').playSession.staffView;
      return { rolls: rollsShown as number[], courtesy: (layout.notes as { index: number; accidental: { courtesy?: true } | null }[]).filter((n) => n.accidental?.courtesy).length };
    });
    expect(rolls).toEqual([3, 3, 3, 2, 3, 2]);
    expect(courtesy).toBe(1);
    await playWritten(page);
    expect(await results(page)).toMatchObject({ mistakes: 0 });
    expectNoErrors(errors);
  });

  test('(core_09.AC97, core_09.AC98) long appoggiaturas and a glissando are drawn, and played with the keys between', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Slide Sampler');
    const { small, slides } = await page.evaluate(() => {
      const { slidesShown, layout } = window.__game.scene.getScene('practice').playSession.staffView;
      return { slides: slidesShown as number, small: (layout.notes as { scale?: number }[]).filter((n) => n.scale !== undefined).length };
    });
    // over the line's end, so in two parts
    expect(slides).toBe(2);
    expect(small).toBe(4);
    const at = await page.evaluate(() => window.__game.scene.getScene('practice').playSession.chart.notes.map((n: { midi: number; tick: number }) => [n.tick, n.midi]) as [number, number][]);
    for (const tick of [...new Set(at.map(([t]) => t))]) {
      if (tick === 2 * 1920) for (const key of [69, 71, 72, 74, 76, 77]) await playWithVirtualPiano(page, [key]);
      await playWithVirtualPiano(page, at.filter(([t]) => t === tick).map(([, midi]) => midi));
    }
    await toScoreScreen(page);
    expect(await results(page)).toMatchObject({ mistakes: 0 });
    expectNoErrors(errors);
  });

  test('(core_09.AC99) odd meters are drawn, beamed in their groups and played to the end', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Odd Sampler');
    const { beams, meters } = await page.evaluate(() => {
      const { layout } = window.__game.scene.getScene('practice').playSession.staffView;
      return {
        beams: (layout.beams as { notes: number[] }[]).map((b) => b.notes.length),
        meters: (layout.timeSignatures as { staff: number; num: number; den: number }[]).filter((t) => t.staff === 0).map((t) => `${t.num}/${t.den}`),
      };
    });
    expect(meters).toEqual(['7/8', '5/8', '5/4']);
    expect(beams).toEqual([2, 2, 3, 3, 2, 2, 3, 2]);
    await playWritten(page);
    expect(await results(page)).toMatchObject({ mistakes: 0 });
    expectNoErrors(errors);
  });

  test('(core_09.AC100) the pedal stands under the lower staff, changed and let go, and the piece is played to the end', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Pedal Sampler');
    const { ends, words } = await page.evaluate(() => {
      const { layout, wordsShown } = window.__game.scene.getScene('practice').playSession.staffView;
      return { words: wordsShown as string[], ends: (layout.pedals as { system: number; start: string; end: string }[]).filter((p) => p.system === 0).map((p) => `${p.start}/${p.end}`) };
    });
    expect(ends).toEqual(['none/change', 'change/change', 'change/change', 'change/change', 'change/hook']);
    expect(words).toContain('Ped.');
    await playWritten(page);
    expect(await results(page)).toMatchObject({ mistakes: 0 });
    expectNoErrors(errors);
  });

  test('(core_09.AC101, AC102) two and four notes in the time of three and the signs of common and cut time are drawn, and the piece is played to the end', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Two Sampler');
    const { signs, tuplets } = await page.evaluate(() => {
      const { layout } = window.__game.scene.getScene('practice').playSession.staffView;
      const { chart } = window.__game.scene.getScene('practice').playSession;
      return { signs: (layout.timeSignatures as { sign?: string }[]).map((t) => t.sign).filter(Boolean), tuplets: (chart.tuplets as { actual: number; normal: number }[]).map((t) => `${t.actual}:${t.normal}`) };
    });
    expect(new Set(signs)).toEqual(new Set(['common', 'cut']));
    expect(new Set(tuplets)).toEqual(new Set(['2:3', '4:3']));
    await playWritten(page);
    expect(await results(page)).toMatchObject({ mistakes: 0 });
    expectNoErrors(errors);
  });

  test('(core_09.AC103) octave lines stand over and under the staff, and the notes under them are played where they sound', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Octave Sampler');
    const lines = await page.evaluate(() => window.__game.scene.getScene('practice').playSession.staffView.layout.octaves.length as number);
    expect(lines).toBeGreaterThan(1);
    await playWritten(page);
    expect(await results(page)).toMatchObject({ mistakes: 0 });
    expectNoErrors(errors);
  });

  test('(core_09.AC104) the chord symbols of a lead sheet stand over the melody, and it is played to the end', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Lead Sampler');
    const shown = await page.evaluate(() => window.__game.scene.getScene('practice').playSession.staffView.chordLineShown as string[]);
    expect(shown).toEqual(['F', 'B♭', 'C7', 'Am7', 'D7♭9', 'Gm7', 'C7sus4', 'F/A', 'B♭maj7', 'F°7', 'F6']);
    await playWritten(page);
    expect(await results(page)).toMatchObject({ mistakes: 0 });
    expectNoErrors(errors);
  });

  test('(core_09.AC90) a clef that changes inside a staff is drawn, and the next line starts in it', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Clef Sampler');
    const { clefs, last } = await page.evaluate(() => {
      const { layout } = window.__game.scene.getScene('practice').playSession.staffView;
      const ink = layout.clefChanges as { system: number; staff: number; clef: string }[];
      return { clefs: ink.filter((c) => c.system === 0).map((c) => [c.staff, c.clef]), last: layout.systems[1].staves.map((s: { clef: string }) => s.clef) };
    });
    expect(clefs).toEqual([[0, 'bass'], [1, 'treble']]);
    expect(last).toEqual(['bass', 'treble']);
    expectNoErrors(errors);
  });

  test('(core_09.AC125, core_09.AC126, core_09.AC127) slurs between the hands, small notes before chords and breath marks are on the staff, and the piece plays to its end', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Hands Sampler');
    const signs = await page.evaluate(() => {
      const { chart, staffView: { layout } } = window.__game.scene.getScene('practice').playSession;
      const handOf = (i: number | null) => (i === null ? null : (chart.notes as { track: string }[])[i]!.track);
      return {
        slurs: (layout.handSlurs as { from: number | null; to: number | null }[]).map((s) => [handOf(s.from), handOf(s.to)]),
        graces: layout.graces.length as number, breaths: layout.breaths.length as number,
      };
    });
    expect(signs).toEqual({ slurs: [['rh', 'lh'], ['lh', 'rh']], graces: 3, breaths: 2 });
    if (process.env.HANDS_SHOT) await page.screenshot({ path: process.env.HANDS_SHOT });
    await playWritten(page);
    expect(await results(page)).toMatchObject({ mistakes: 0 });
    expectNoErrors(errors);
  });
});

test.describe('a fermata in Tempo mode (core_09)', () => {
  test('(core_09.AC113) the beat and the click stop at it, and the student who holds it on is on time and brings both back', async ({ page }) => {
    test.slow(); // the piece runs at its own speed up to the fermata
    const errors = await openGame(page);
    await page.evaluate(() => window.__game.registry.get('context').profiles.updatePlaySettings({ mode: 'tempo', tempoStart: 'firstNote' }));
    await openPiece(page, PIECE);
    const { before, next } = await page.evaluate(() => {
      const { notes } = window.__game.scene.getScene('practice').playSession.chart as { notes: { midi: number; tick: number; articulations?: string[] }[] };
      const at = notes.find((n) => n.articulations?.includes('fermata'))!.tick;
      return { before: notes.filter((n) => n.tick <= at), next: notes.find((n) => n.tick > at)! };
    });
    const first = before[0]!, clock = () => page.evaluate(() => window.__game.registry.get('context').audio.clock.nowMs() as number);
    await page.evaluate((midi) => {
      window.__virtualDevice!.press(midi);
      window.__virtualDevice!.release(midi);
    }, first.midi);
    await playOnTheClock(page, 'practice', before.slice(1));
    // held four seconds longer than the hold the game itself would play
    const due = await page.evaluate((tick) => window.__game.scene.getScene('practice').transport.timeOfTick(tick) as number, next.tick);
    await expect.poll(clock, { timeout: 30_000 }).toBeGreaterThan(due + 4000);
    const held = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice'), { audio } = window.__game.registry.get('context');
      const now = audio.clock.nowMs() as number;
      return { tick: scene.transport.tickAt(scene.playSession.controller.standsAt(now)) as number, clicks: audio.metronome.running as boolean, wanted: scene.metronomeOn as boolean };
    });
    expect(held).toEqual({ tick: next.tick, clicks: false, wanted: true });
    await page.evaluate((midi) => window.__virtualDevice!.press(midi), next.midi);
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').audio.metronome.running as boolean)).toBe(true);
    const timing = await page.evaluate((tick) => {
      const { chart, controller } = window.__game.scene.getScene('practice').playSession;
      return controller.getState().timings[chart.notes.findIndex((n: { tick: number }) => n.tick === tick)] as { verdict: string };
    }, next.tick);
    expect(timing.verdict).toBe('on-time');
    if (process.env.FERMATA_SHOT) await page.screenshot({ path: process.env.FERMATA_SHOT });
    expectNoErrors(errors);
  });
});
