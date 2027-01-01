import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { expectNoErrors, openGame, waitForScene } from './helpers';

/**
 * Every button's label stays inside its frame: the letters may not reach the outline or the light and dark lines
 * inside it, on any screen, on the laptop's full screen (1920x1080 at Windows 125% scaling, d105).
 * `PixelButton.labelFit` measures what is drawn.
 */

async function overflowing(page: Page, key: string): Promise<string[]> {
  return page.evaluate((k) => {
    const buttons = window.__game.scene.getScene(k).buttons as { labelFit(): { label: string; overflow: number } }[];
    return buttons.map((b) => b.labelFit()).filter((f) => f.overflow > 0).map((f) => `${k}: "${f.label}" by ${f.overflow} px`);
  }, key);
}

/** Texts in the pixel font that run past the bottom or the right edge of the screen. */
async function offScreen(page: Page, key: string): Promise<string[]> {
  return page.evaluate((k) => {
    const scene = window.__game.scene.getScene(k) as unknown as { px: { width: number; height: number; scale: number }; scale: { height: number }; root: { y: number; list: { pixelText?: boolean; sharpText?: boolean; visible: boolean; text: string; x: number; y: number; width: number; height: number; scaleX: number; scaleY: number }[] } };
    // the band (ft_1_20) lies under the main area: the screen runs on to the canvas's foot
    // a toolbar (d338) moves the main area down, and every text with it
    const bottom = Math.floor((scene.scale.height - scene.root.y) / scene.px.scale);
    return scene.root.list
      // a picture button keeps its name as a hidden label: only what is drawn counts
      // a text's width and height are before its scale: a big title is twice them, a shrunk sharp line less (d338)
      .filter((o) => (o.pixelText === true || o.sharpText === true) && o.visible && o.text !== '' && (o.y + o.height * o.scaleY > bottom || o.x + o.width * o.scaleX > scene.px.width))
      .map((o) => `${k}: "${o.text}" runs off the screen`);
  }, key);
}

/** On an application screen (d338): the buttons written in ink whose box or line is still drawn as pixels. */
async function pixelInk(page: Page, key: string): Promise<string[]> {
  return page.evaluate((k) => {
    const scene = window.__game.scene.getScene(k) as unknown as { sharpText: boolean; buttons: { look: string; sharpFrame: unknown; options: { label: string; picture?: unknown } }[] };
    return scene.sharpText ? scene.buttons.filter((b) => b.look === 'ink' && !b.options.picture && b.sharpFrame === null).map((b) => `${k}: "${b.options.label}" has a pixel box`) : [];
  }, key);
}

/** Ink boxes that reach into one another: on neighbouring rows the chosen ones would run together. */
async function crossedBoxes(page: Page, key: string): Promise<string[]> {
  return page.evaluate((k) => {
    type Box = { x: number; y: number; width: number; height: number };
    const boxes = (window.__game.scene.getScene(k).buttons as { box: Box; options: { label: string; inkBox?: boolean } }[]).filter((b) => b.options.inkBox === true);
    const apart = (a: Box, b: Box) => a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
    return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => !apart(a.box, b.box)).map((b) => `${k}: the boxes of "${a.options.label}" and "${b.options.label}" cross`));
  }, key);
}

async function show(page: Page, key: string, data: object = {}): Promise<string[]> {
  await page.evaluate(({ k, d }) => {
    const running = window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: unknown): void } };
    running.scene.start(k, d);
  }, { k: key, d: data });
  await waitForScene(page, key);
  return [...(await overflowing(page, key)), ...(await offScreen(page, key)), ...(await pixelInk(page, key)), ...(await crossedBoxes(page, key))];
}

/** The one piece list (ft_1_12), with its New piece card, and the same list as the main menu's piece maker. */
async function menuModes(page: Page): Promise<string[]> {
  const found: string[] = [];
  for (const maker of [false, true]) {
    await page.evaluate((m) => {
      const game = window.__game as unknown as { registry: { set(k: string, v: unknown): void }; scene: { getScene(k: string): { scene: { restart(): void } } } };
      game.registry.set('maker', m);
      game.scene.getScene('menu').scene.restart();
    }, maker);
    await waitForScene(page, 'menu');
    found.push(...(await overflowing(page, 'menu')));
  }
  await page.evaluate(() => void (window.__game as unknown as { registry: { set(k: string, v: unknown): void } }).registry.set('maker', false));
  return found;
}

for (const lang of ['en', 'et'] as const) {
  test(`the admin page on the laptop full screen keeps every button above the strip and every picture inside its button (${lang})`, async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', lang, 'profiles');
    // as in `npm run start`, where the draft switch is drawn too: the longest page there is
    await page.evaluate(() => { window.__game.registry.get('context').flags.draftsShown = false; });
    await page.evaluate(() => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string): void } }).scene.start('adminGate'); });
    await waitForScene(page, 'adminGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'admin');
    const wrong = await page.evaluate(() => {
      type Button = { labelText: string; box: { y: number; height: number }; icon: { height: number } | null; options: { iconOnly?: boolean } };
      const { buttons, px } = window.__game.scene.getScene('admin') as unknown as { buttons: Button[]; px: { height: number } };
      const rows = buttons.filter((b) => !b.options.iconOnly);
      return [
        ...(rows.length < 14 ? [`only ${rows.length} buttons`] : []),
        ...rows.filter((b) => b.box.y + b.box.height > px.height).map((b) => `${b.labelText} under the strip`),
        ...rows.filter((b) => (b.icon?.height ?? 0) > b.box.height).map((b) => `${b.labelText}: picture over the edge`),
      ];
    });
    expect(wrong).toEqual([]);
    expectNoErrors(errors);
  });
}

test.describe('button labels on the laptop full screen (d105)', () => {

  test('every label fits inside its button on the menu, settings, pieces, credits, main menu, room, and editor screens', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    const found = [...(await menuModes(page))];
    for (const key of ['settings', 'pieces', 'credits', 'profiles', 'profile']) found.push(...(await show(page, key)));
    found.push(...(await show(page, 'editor')));
    expect(found).toEqual([]);
    expectNoErrors(errors);
  });

  test('every label fits inside its button on the practice screen: Wait and Tempo mode, a section, Free play', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    const found = [...(await show(page, 'practice', { chartId: 'little-steps' }))];
    found.push(...(await show(page, 'practice', { chartId: 'little-steps', section: { first: 0, last: 1 } })));
    found.push(...(await show(page, 'practice', { chartId: 'little-steps', freePlay: true })));
    await page.evaluate(() => window.__game.registry.get('context').profiles.updatePlaySettings({ mode: 'tempo', scoreView: 'number' }));
    found.push(...(await show(page, 'practice', { chartId: 'little-steps' })));
    expect(found).toEqual([]);
    expectNoErrors(errors);
  });

  test('every label fits inside its button on the practice screen in Estonian, Free play included', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'et');
    const found = [...(await show(page, 'practice', { chartId: 'little-steps' }))];
    found.push(...(await show(page, 'practice', { chartId: 'little-steps', freePlay: true })));
    expect(found).toEqual([]);
    expectNoErrors(errors);
  });
});

/** Drawn texts whose letters (their letter boxes) overlap another text, or run onto a button they are not the label of. */
async function overlapping(page: Page, key: string): Promise<string[]> {
  return page.evaluate((k) => {
    type Text = { pixelText?: boolean; sharpText?: boolean; visible: boolean; text: string; x: number; y: number; scaleX: number; scaleY: number; letterBox: { left: number; top: number; right: number; bottom: number } };
    type Box = { left: number; top: number; right: number; bottom: number };
    const scene = window.__game.scene.getScene(k) as unknown as { root: { list: Text[] }; buttons: { objects: unknown[]; options: { look?: string; inkBox?: boolean; icon?: unknown; iconOnly?: boolean }; box: { x: number; y: number; width: number; height: number } }[] };
    const hit = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const own = new Set(scene.buttons.flatMap((b) => b.objects));
    const texts = scene.root.list
      .filter((o) => (o.pixelText === true || o.sharpText === true) && o.visible && o.text !== '')
      .map((o) => ({ text: o.text, free: !own.has(o), box: { left: o.x + o.letterBox.left * o.scaleX, top: o.y + o.letterBox.top * o.scaleY, right: o.x + o.letterBox.right * o.scaleX, bottom: o.y + o.letterBox.bottom * o.scaleY } }));
    const found: string[] = [];
    texts.forEach((a, i) => texts.slice(i + 1).forEach((b) => {
      if (hit(a.box, b.box)) found.push(`${k}: "${a.text}" overlaps "${b.text}"`);
    }));
    // a line in ink without a box is pressed as a whole and draws nothing but its label, held against the other texts above
    const drawn = scene.buttons.filter(({ options: o }) => o.look !== 'ink' || o.inkBox === true || o.icon !== undefined);
    for (const text of texts.filter((t) => t.free)) {
      for (const { box: b, options } of drawn) {
        const box = { left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height };
        // a box that writes no label itself may hold the lines written in it, whole
        const inside = options.iconOnly === true && text.box.left >= box.left && text.box.right <= box.right && text.box.top >= box.top && text.box.bottom <= box.bottom;
        if (hit(text.box, box) && !inside) found.push(`${k}: "${text.text}" runs onto a button`);
      }
    }
    return found;
  }, key);
}

test.describe('labels in Estonian', () => {
  test('ft_0_18.AC6 the Estonian labels fit on the stats (score screen), knoll and settings screens too, with no play saved yet', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'et');
    const found: string[] = [];
    found.push(...(await show(page, 'results', { chartId: 'little-steps' })));
    found.push(...(await overlapping(page, 'results')));
    found.push(...(await show(page, 'knoll')));
    found.push(...(await show(page, 'settings')));
    expect(found).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_0_18.AC6 no two labels overlap on the note trainer and the pieces screen, where the title and the wrapped hint ran into the lines under them (d086)', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'et');
    const found: string[] = [];
    for (const key of ['noteTrainer', 'pieces']) {
      found.push(...(await show(page, key)));
      found.push(...(await overlapping(page, key)));
    }
    expect(found).toEqual([]);
    expectNoErrors(errors);
  });
});

test.describe('sharp labels on the application layer (d338)', () => {
  test('d338 the generator bench, the backing tracks, the password pages and the other teacher pages draw their ink boxes sharp, and none crosses another', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    const player: string = await page.evaluate(async () => {
      const context = window.__game.registry.get('context');
      await context.admin.check('pianor');
      await context.teacher.lock.check('pianor');
      return context.profiles.profile.id;
    });
    const found: string[] = [];
    const screens: [string, object][] = [
      ['generatorBench', {}], ['pianoSetup', {}], ['backing', {}], ['band', {}], ['teacherPassword', {}], ['adminPassword', {}], ['teacherGate', {}], ['teacherPlans', { player }], ['teacherMarks', { player }],
      ['teacherCards', { player }], ['teacher', { view: 'setup', player }], ['teacher', { view: 'homework', player }],
    ];
    for (const [key, data] of screens) {
      await show(page, key, data);
      found.push(...(await pixelInk(page, key)), ...(await crossedBoxes(page, key)));
    }
    expect(found).toEqual([]);
    expectNoErrors(errors);
  });

  for (const lang of ['en', 'et'] as const) {
    test(`every label fits inside its button on the learning stats, analysis, lessons, beat lanes and trainers in ${lang}`, async ({ page }) => {
      test.slow();
      const errors = await openGame(page, '?device=virtual', lang);
      const found: string[] = [];
      const screens: [string, object][] = [
        ['learn-stats', { chartId: 'little-steps' }], ['analyze', { chartId: 'little-steps' }], ['lessonBook', {}], ['lesson', { id: 'half-step' }],
        ['beat-lanes', {}], ['noteTrainer', {}], ['earTrainer', {}], ['shapeTrainer', {}], ['chordTrainer', {}], ['firstSight', {}], ['rhythm', {}],
      ];
      for (const [key, data] of screens) found.push(...(await show(page, key, data)));
      expect(found).toEqual([]);
      expectNoErrors(errors);
    });
  }
});

test.describe('sharp labels on the admin, teacher and name screens (d338)', () => {
  for (const lang of ['en', 'et'] as const) {
    test(`every label fits inside its button and no two texts overlap on the admin, teacher and name screens in ${lang}`, async ({ page }) => {
      test.slow();
      const errors = await openGame(page, '?device=virtual', lang);
      const id: string = await page.evaluate(async () => {
        const context = window.__game.registry.get('context');
        await context.admin.check('pianor');
        await context.teacher.lock.check('pianor');
        return context.profiles.profile.id;
      });
      // a piece set and played often enough for every number of its statistics (ft_1_26.AC5)
      await page.evaluate(async (player) => {
        const { profiles } = window.__game.registry.get('context');
        const now = Date.now(), date = new Date(now);
        const today = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        await profiles.recordBarPlays([4, 3, 2, 1].flatMap((ago) => [0, 1, 2, 3].map((bar) => ({
          at: new Date(now - ago * 86_400_000 + bar * 1000).toISOString(), pieceId: 'little-steps', bar, notes: 4, firstTry: 4 - (ago % 2), timing: 90, mode: 'tempo', tempoPercent: 100, section: null, misses: [],
          hands: { RH: { notes: 2, firstTry: 2, onTime: 2 }, LH: { notes: 2, firstTry: 2 - (ago % 2), onTime: 1 } },
        }))));
        // a note missed in pieces of long names, in many bars (ft_1_26.AC14)
        await profiles.recordBarPlays(['little-steps', 'czerny-op599-02', 'czerny-op599-03'].flatMap((pieceId) => Array.from({ length: 8 }, (_, bar) => ({
          at: new Date(now - 60_000 + bar * 1000).toISOString(), pieceId, bar, notes: 4, firstTry: 3, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [{ tick: 0, track: 'melody', midi: 65 }],
        }))));
        await profiles.keepAnswers(Array.from({ length: 4 }, () => ({ item: 'note:65', firstTry: false })), false);
        await profiles.saveCurriculum(player, { base: 85, calendar: [{ day: today, kind: 'lesson', text: 'Left hand alone in bars five to eight, then both hands slowly with the count said aloud' }, { day: today, kind: 'note', text: 'Bring the blue book' }], pieces: [{ piece: 'little-steps', deadline: new Date(now + 20 * 86_400_000).toISOString().slice(0, 10), priority: 5 }] });
      }, id);
      const found: string[] = [];
      const screens: [string, object][] = [
        ['name', {}], ['look', {}], ['admin', {}], ['adminPlayers', {}], ['adminPlayer', { id }], ['adminCast', {}],
        ['teacher', {}], ['teacher', { player: id, view: 'homework' }], ['teacherStats', { player: id, piece: 'little-steps' }], ['teacherCalendar', { player: id }], ['teacherRequest', { player: id }], ['teacherPiece', { player: id }], ['teacherTests', { player: id }], ['teacherSkills', { player: id }], ['teacherNotes', { player: id }], ['teacherNotes', { player: id, midi: 65 }],
        ['teacherSnippet', { player: id }], ['teacherHelper', { player: id }], ['teacherCast', { player: id }], ['teacherKeyLights', { player: id }],
        ['teacherYoung', { player: id }], ['teacherLearnHelp', { player: id }], ['teacherStartLevels', { player: id }], ['teacherSight', { player: id }],
      ];
      for (const [key, data] of screens) {
        found.push(...(await show(page, key, data)));
        found.push(...(await overlapping(page, key)));
      }
      // a character's dials on the dashboard (ft_1_82.AC14), under words of any length
      await show(page, 'adminCast');
      await page.evaluate(() => {
        const cast = window.__game.scene.getScene('adminCast') as unknown as { chosen: string; table: boolean; openNature: () => void };
        Object.assign(cast, { chosen: 'fisherman', table: false });
        cast.openNature();
      });
      found.push(...(await overflowing(page, 'adminCast')), ...(await offScreen(page, 'adminCast')), ...(await crossedBoxes(page, 'adminCast')), ...(await overlapping(page, 'adminCast')));
      // the teacher's page of the placing round at its fullest (ft_1_74.AC10): the tunes wait, a round was played, every ladder rose
      await page.evaluate((player) => {
        const levels = { 'reading-c4': 10, 'reading-c3': 7, 'reading-g4': 3, 'reading-c5': 11, 'reading-g2': 4, 'reading-c2': 6, 'reading-c6': 9, 'reading-across': 8, values: 17, intervals: 15 };
        return window.__game.registry.get('context').profiles.changePlacing(player, () => ({ waiting: true, found: levels, last: { day: '1999-12-28', ms: 1_260_000, tunes: 28, rounds: 1, more: true, levels } })) as Promise<boolean>;
      }, id);
      found.push(...(await show(page, 'teacherStartLevels', { player: id })), ...(await overlapping(page, 'teacherStartLevels')));
      await page.evaluate(() => (window.__game.scene.getScene('teacherStartLevels') as unknown as { change(change: object): void }).change({ take: true }));
      found.push(...(await overflowing(page, 'teacherStartLevels')), ...(await offScreen(page, 'teacherStartLevels')), ...(await overlapping(page, 'teacherStartLevels')));
      await page.screenshot({ path: `test-results/start-levels-full-${lang}.png` });
      // the week's grid of a character's hours (ft_1_50.AC8), a view of the cast page
      await page.evaluate(() => {
        const cast = window.__game.scene.getScene('teacherCast') as unknown as { timing: boolean; redraw(): void };
        cast.timing = true;
        cast.redraw();
      });
      found.push(...(await overflowing(page, 'teacherCast')), ...(await offScreen(page, 'teacherCast')), ...(await overlapping(page, 'teacherCast')));
      expect(found).toEqual([]);
      expectNoErrors(errors);
    });
  }
});

/** The place on the screen of a note's head in the piece maker, as the mouse clicks it. */
async function notePoint(page: Page, place: { bar: number; start: number; step: string }): Promise<{ x: number; y: number }> {
  return page.evaluate((p) => {
    const at = window.__game.scene.getScene('editor').pointForNote({ hand: 'RH', octave: 4, ...p }) as { x: number; y: number };
    const canvas = document.querySelector('canvas')!;
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + (at.x / canvas.width) * rect.width, y: rect.top + (at.y / canvas.height) * rect.height };
  }, place);
}

test.describe('sharp labels on the piece maker and the piece lists (d338)', () => {
  for (const lang of ['en', 'et'] as const) {
    test(`every label fits inside its button and no two texts overlap on the piece maker, its leave panel, the pieces, the song book and a song in ${lang}`, async ({ page }) => {
      test.slow();
      const errors = await openGame(page, '?device=virtual', lang);
      const found: string[] = [];
      for (const key of ['pieces', 'songs']) {
        found.push(...(await show(page, key)));
        found.push(...(await overlapping(page, key)));
      }
      // a song's rows write a folded row's count and a notice over its name and fold buttons on purpose: only the labels are held
      found.push(...(await show(page, 'song', { songId: 'morning-song' })));
      found.push(...(await show(page, 'editor')));
      // a note written and selected: the band holds the note's tools, and its bubble opens on it
      const note = await notePoint(page, { bar: 0, start: 0, step: 'G' });
      await page.mouse.click(note.x, note.y, { button: 'middle' });
      await page.mouse.click(note.x, note.y);
      found.push(...(await overflowing(page, 'editor')), ...(await offScreen(page, 'editor')));
      await page.mouse.click(note.x, note.y, { button: 'right' });
      found.push(...(await overflowing(page, 'editor')), ...(await offScreen(page, 'editor')));
      await page.keyboard.press('Escape');
      await page.evaluate(() => { (window.__game.scene.getScene('editor') as unknown as { scene: { launch(key: string): void } }).scene.launch('editorLeave'); });
      await waitForScene(page, 'editorLeave');
      found.push(...(await overflowing(page, 'editorLeave')), ...(await offScreen(page, 'editorLeave')));
      expect(found).toEqual([]);
      expectNoErrors(errors);
    });
  }
});

test.describe('sharp words on the piece list and in the room (d338 piece 6)', () => {
  for (const lang of ['en', 'et'] as const) {
    test(`every label fits and none overlaps on the piece list, the room's player card and leave question, and the no-save notices in ${lang}`, async ({ page }) => {
      test.slow();
      const errors = await openGame(page, '?device=virtual', lang);
      const found: string[] = [...(await menuModes(page)), ...(await overlapping(page, 'menu'))];
      // the notices of a profile that cannot be saved, on the main menu and on the piece list
      await page.evaluate(() => { window.__game.registry.get('context').savesPersist = false; });
      found.push(...(await menuModes(page)), ...(await show(page, 'profiles')), ...(await overlapping(page, 'profiles')));
      await page.evaluate(() => { window.__game.registry.get('context').savesPersist = true; });
      // the card and the question open over the painted room
      found.push(...(await show(page, 'profile')));
      for (const open of ['showCard', 'showLeave']) {
        await page.evaluate((m) => { (window.__game.scene.getScene('profile') as unknown as Record<string, (o: boolean) => void>)[m]!(true); }, open);
        // the room's hotspots and the title on its map (core_26) lie under the card, so only its own text over text counts here
        const under = await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { root: { getByName(name: string): { text?: string } | null } }).root.getByName('pieceStripTitle')?.text);
        found.push(...(await overflowing(page, 'profile')), ...(await offScreen(page, 'profile')), ...(await overlapping(page, 'profile')).filter((f) => !f.endsWith('runs onto a button') && !f.startsWith(`profile: "${under}"`)));
        await page.evaluate((m) => { (window.__game.scene.getScene('profile') as unknown as Record<string, (o: boolean) => void>)[m]!(false); }, open);
      }
      expect(found).toEqual([]);
      expectNoErrors(errors);
    });
  }

  test('one label or button of a screen that is not sharp as a whole is sharp by its own option, the rest of the room stays pixel', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await show(page, 'profile');
    const kinds = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('profile') as unknown as { sharpText: boolean; showCard(o: boolean): void; showLeave(o: boolean): void; root: { list: { text?: string; sharpText?: boolean; pixelText?: boolean }[] }; buttons: { options: { sharp?: boolean; label: string } }[] };
      const before = scene.root.list.filter((o) => o.sharpText === true).map((o) => (o as unknown as { name: string }).name);
      scene.showCard(true);
      const card = scene.root.list.filter((o) => o.sharpText === true).length;
      scene.showCard(false);
      scene.showLeave(true);
      const leave = scene.buttons.filter((b) => b.options.sharp === true).map((b) => b.options.label);
      return { scene: scene.sharpText, before, card, leave };
    });
    expect(kinds.scene).toBe(false);
    // the title on the map, a new student's suggested piece (core_26)
    expect(kinds.before).toEqual(['pieceStripTitle']);
    expect(kinds.card).toBeGreaterThan(4);
    expect(kinds.leave).toHaveLength(2);
    expectNoErrors(errors);
  });
});
