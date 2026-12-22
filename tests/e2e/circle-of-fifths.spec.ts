// Covers ft_1_28.AC1, ft_1_28.AC2, ft_1_28.AC3, ft_1_28.AC5, ft_1_28.AC7, ft_1_48.AC1, ft_1_48.AC3, ft_1_48.AC4, ft_1_48.AC5.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, menuButton, openFromStand, openGame, openPiece, profileButton, sceneButton, sceneTexts, waitForScene, reachButton } from './helpers';

const SHOTS = process.env.CIRCLE_SHOTS;

/** Whether a scene runs now (a paused scene does not). */
const running = (page: Page, key: string) => page.evaluate((k) => window.__game.scene.getScenes(true).some((s) => s.scene.key === k), key);

const circleState = (page: Page) => page.evaluate(() => {
  const scene = window.__game.scene.getScene('circle') as unknown as { selectedKey: { fifths: number; mode: string }; playing: boolean };
  return { ...scene.selectedKey, playing: scene.playing };
});

/** Press the wheel button on the screen `key` and wait for the circle over it. */
async function openCircle(page: Page, key: string): Promise<void> {
  // on practice and the piece maker the wheel is in the bubble (ft_1_20, d282)
  await expect.poll(() => reachButton(page, key, 'Circle of fifths')).toBeGreaterThanOrEqual(0);
  await clickButton(page, key, await reachButton(page, key, 'Circle of fifths'));
  await waitForScene(page, 'circle');
  expect(await running(page, key)).toBe(false); // paused under the overlay
}

async function closeWithEsc(page: Page, key: string): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForFunction((k) => {
    const keys = window.__game.scene.getScenes(true).map((s) => s.scene.key);
    return keys.includes(k) && !keys.includes('circle');
  }, key);
}

/** A real click on the middle of a step's major or minor name on the wheel, `dy` art pixels below it. */
async function clickStep(page: Page, step: number, ring: 'major' | 'minor', dy = 0): Promise<void> {
  const point = await page.evaluate(({ s, r, d }) => {
    const scene = window.__game.scene.getScene('circle') as unknown as { layout: { steps: { majorAt: { x: number; y: number }; minorAt: { x: number; y: number } }[] }; root: { x: number; y: number }; px: { scale: number } };
    const at = r === 'major' ? scene.layout.steps[s]!.majorAt : scene.layout.steps[s]!.minorAt;
    const element = document.querySelector('canvas')!;
    const canvas = element.getBoundingClientRect();
    const ratio = canvas.width / element.width;
    return { x: canvas.left + (scene.root.x + at.x * scene.px.scale) * ratio, y: canvas.top + (scene.root.y + (at.y + d) * scene.px.scale) * ratio };
  }, { s: step, r: ring, d: dy });
  await page.mouse.click(point.x, point.y);
}

/** A real click on the hub, the brass boss in the middle of the wheel. */
async function clickHub(page: Page): Promise<void> {
  const point = await page.evaluate(() => {
    const scene = window.__game.scene.getScene('circle') as unknown as { layout: { cx: number; cy: number } | null; wheel: { cx: number; cy: number } | null; root: { x: number; y: number }; px: { scale: number } };
    const middle = (scene.wheel ?? scene.layout)!;
    const element = document.querySelector('canvas')!;
    const canvas = element.getBoundingClientRect();
    const ratio = canvas.width / element.width;
    return { x: canvas.left + (scene.root.x + middle.cx * scene.px.scale) * ratio, y: canvas.top + (scene.root.y + middle.cy * scene.px.scale) * ratio };
  });
  await page.mouse.click(point.x, point.y);
}

const chordState = (page: Page) => page.evaluate(() => {
  const scene = window.__game.scene.getScene('circle') as unknown as { chordView: boolean; litChord: { numeral: string } | null; litSeventh: boolean; selectedKey: { fifths: number; mode: string }; playing: boolean };
  return { chordView: scene.chordView, lit: scene.litChord?.numeral ?? null, seventh: scene.litSeventh, fifths: scene.selectedKey.fifths, mode: scene.selectedKey.mode, playing: scene.playing };
});

type WheelCell = { kind: string; offset: number; numeral: string | null; nameAt: { x: number; y: number }; seventhAt: { x: number; y: number } | null };

/** A real click on a chord wheel cell found by `pick`: on its name, or on its seventh's label. */
async function clickWheelCell(page: Page, pick: { numeral?: string; kind?: string; offset?: number }, where: 'name' | 'seventh'): Promise<void> {
  const point = await page.evaluate(({ p, w }) => {
    const scene = window.__game.scene.getScene('circle') as unknown as { wheel: { cells: WheelCell[] }; root: { x: number; y: number }; px: { scale: number } };
    const cell = scene.wheel.cells.find((c) => (p.numeral === undefined || c.numeral === p.numeral) && (p.kind === undefined || c.kind === p.kind) && (p.offset === undefined || c.offset === p.offset))!;
    const at = w === 'seventh' ? cell.seventhAt! : cell.nameAt;
    const element = document.querySelector('canvas')!;
    const canvas = element.getBoundingClientRect();
    const ratio = canvas.width / element.width;
    return { x: canvas.left + (scene.root.x + at.x * scene.px.scale) * ratio, y: canvas.top + (scene.root.y + at.y * scene.px.scale) * ratio };
  }, { p: pick, w: where });
  await page.mouse.click(point.x, point.y);
}

const clickChord = (page: Page, numeral: string, where: 'name' | 'seventh' = 'name') => clickWheelCell(page, { numeral }, where);
const clickChordAt = (page: Page, kind: string, offset: number) => clickWheelCell(page, { kind, offset }, 'name');

async function newPiece(page: Page): Promise<void> {
  await expect.poll(() => menuButton(page, '+ New piece')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'menu', await menuButton(page, '+ New piece'));
  await waitForScene(page, 'editor');
}

test.describe('Circle of fifths', () => {
  test('ft_1_28.AC1 ft_1_28.AC3 ft_1_28.AC7 the wheel button opens the circle over the piece maker, its tick sets the key, and the key is marked next time', async ({ page }) => {
    const errors = await openGame(page);
    await newPiece(page);
    const key = () => page.evaluate(() => { const p = window.__game.scene.getScene('editor').history.present as { fifths: number; mode: string }; return { fifths: p.fifths, mode: p.mode }; });
    await openCircle(page, 'editor');
    expect(await circleState(page)).toMatchObject({ fifths: 0, mode: 'major' });
    // b minor on the wheel, then its tick: the piece is in two sharps, minor, as an edit Undo takes back
    await clickStep(page, 2, 'minor');
    await clickButton(page, 'circle', await sceneButton(page, 'circle', 'Set the key: b minor'));
    await page.waitForFunction(() => !window.__game.scene.getScenes(true).some((s) => s.scene.key === 'circle'));
    expect(await key()).toEqual({ fifths: 2, mode: 'minor' });
    expect(await page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { history: { past: unknown[] } }).history.past.length)).toBe(1);
    await openCircle(page, 'editor');
    expect(await circleState(page)).toMatchObject({ fifths: 2, mode: 'minor' });
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/editor-D.png` });
    // the bottom step has two spellings, each its own tick: G flat major is six flats
    await clickStep(page, 6, 'major');
    expect(await sceneButton(page, 'circle', 'Set the key: F# major')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'circle', await sceneButton(page, 'circle', 'Set the key: G♭ major'));
    await page.waitForFunction(() => !window.__game.scene.getScenes(true).some((s) => s.scene.key === 'circle'));
    expect(await key()).toEqual({ fifths: -6, mode: 'major' });
    // Esc closes it with the key as it was
    await openCircle(page, 'editor');
    await closeWithEsc(page, 'editor');
    expect(await key()).toEqual({ fifths: -6, mode: 'major' });
    expectNoErrors(errors);
  });

  test('ft_1_28.AC1 ft_1_28.AC2 the circle opens over the practice screen and the note-name trainer, with every key and its count', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await openCircle(page, 'practice');
    const texts = await sceneTexts(page, 'circle');
    // flats are written with the flat sign, as on the staff (the painter)
    for (const name of ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F', 'a', 'e', 'b', 'f#', 'c#', 'g#', 'd#', 'b♭', 'f', 'c', 'g', 'd']) expect(texts).toContain(name);
    for (const count of ['1', '2', '3', '4', '5', '6']) expect(texts).toContain(count);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/practice.png` });
    // no line asks to play, with the circle open or after (d312): the lit note breathes until the first key
    const message = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playSession: { message: string } }).playSession.message);
    expect(await message()).toBe('');
    await closeWithEsc(page, 'practice');
    expect(await message()).toBe('');
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').playSession.staffView?.breathing ?? null)).toBe(true);
    // the door over the screen's Back is drawn bright on the circle (it works there) and closes the circle, not the screen
    await openCircle(page, 'practice');
    expect(await sceneButton(page, 'circle', 'Back')).toBeGreaterThanOrEqual(0);
    const backAt = await page.evaluate(() => {
      // the Back button's rectangle is in art pixels of the screen's root
      const scene = window.__game.scene.getScene('practice') as unknown as { toolbarButtons: { back: { rect: { x: number; y: number; width: number; height: number } } | null }; root: { x: number; y: number }; px: { scale: number } };
      const r = scene.toolbarButtons.back!.rect;
      const element = document.querySelector('canvas')!;
      const canvas = element.getBoundingClientRect();
      const ratio = canvas.width / element.width;
      return { x: canvas.left + (scene.root.x + (r.x + r.width / 2) * scene.px.scale) * ratio, y: canvas.top + (scene.root.y + (r.y + r.height / 2) * scene.px.scale) * ratio };
    });
    await page.mouse.click(backAt.x, backAt.y);
    await page.waitForFunction(() => {
      const keys = window.__game.scene.getScenes(true).map((s) => s.scene.key);
      return keys.includes('practice') && !keys.includes('circle');
    });

    await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
    await waitForScene(page, 'profile');
    await openFromStand(page, 'Note names');
    await waitForScene(page, 'noteTrainer');
    await openCircle(page, 'noteTrainer');
    // a key played on the piano under the circle is not judged by the trainer
    const lives = () => page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { round: { lives: number } }).round.lives);
    const before = await lives();
    for (const midi of [61, 63, 66]) await page.evaluate((m) => { window.__virtualDevice!.press(m, 80); window.__virtualDevice!.release(m); }, midi);
    expect(await lives()).toBe(before);
    await closeWithEsc(page, 'noteTrainer');
    expectNoErrors(errors);
  });

  test('ft_1_28.AC5 a click, the arrows or a key on the piano choose a key, and a click or an arrow plays its scale', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await openCircle(page, 'practice');

    await clickStep(page, 1, 'minor');
    await expect.poll(() => circleState(page)).toMatchObject({ fifths: 1, mode: 'minor', playing: true });
    expect(await sceneTexts(page, 'circle')).toContain('e minor');
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/e-minor.png` });

    await page.keyboard.press('ArrowRight');
    await expect.poll(() => circleState(page)).toMatchObject({ fifths: 2, mode: 'minor', playing: true });
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => circleState(page)).toMatchObject({ fifths: 2, mode: 'major' });

    // F on the piano: F major, one flat; the scale is not played over the student's own playing
    await clickStep(page, 0, 'major');
    await page.evaluate(() => { window.__virtualDevice!.press(65, 80); window.__virtualDevice!.release(65); });
    await expect.poll(() => circleState(page)).toMatchObject({ fifths: -1, mode: 'major', playing: false });
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/F-major.png` });

    // the bottom step's two names: the lower one is G flat, the upper F sharp
    await clickStep(page, 6, 'major', 4);
    await expect.poll(() => circleState(page)).toMatchObject({ fifths: -6, mode: 'major' });
    expect(await sceneTexts(page, 'circle')).toContain('G♭ major');
    await clickStep(page, 6, 'major', -4);
    await expect.poll(() => circleState(page)).toMatchObject({ fifths: 6, mode: 'major' });
    expect(await sceneTexts(page, 'circle')).toContain('F# major');
    // the step beside it shows D flat over C sharp, each half of its cell its own key; Up again switches the spelling
    await clickStep(page, 7, 'major', -4);
    await expect.poll(() => circleState(page)).toMatchObject({ fifths: -5, mode: 'major' });
    await clickStep(page, 7, 'major', 4);
    await expect.poll(() => circleState(page)).toMatchObject({ fifths: 7, mode: 'major' });
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => circleState(page)).toMatchObject({ fifths: -5, mode: 'major' });
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => circleState(page)).toMatchObject({ fifths: 7, mode: 'major' });
    expect(await sceneTexts(page, 'circle')).toContain('C# major');
    // a key with two spellings has a switch to the other by its name
    await clickButton(page, 'circle', await sceneButton(page, 'circle', 'also D♭'));
    await expect.poll(() => circleState(page)).toMatchObject({ fifths: -5, mode: 'major', playing: true });
    expect(await sceneTexts(page, 'circle')).toContain('D♭ major');
    expect(await sceneButton(page, 'circle', 'also C#')).toBeGreaterThanOrEqual(0);
    await clickStep(page, 2, 'major');
    expect(await sceneButton(page, 'circle', 'also C#')).toBe(-1);

    // the close button on the circle goes back too
    await clickButton(page, 'circle', await sceneButton(page, 'circle', 'Close'));
    await page.waitForFunction(() => !window.__game.scene.getScenes(true).some((s) => s.scene.key === 'circle'));
    expect(await running(page, 'practice')).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_48.AC1 ft_1_48.AC3 ft_1_48.AC4 ft_1_48.AC5 a press on the hub regrows the wheel into the chord wheel: a framed cell plays its chord, a played chord lights its cell, a cell outside turns it', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await openCircle(page, 'practice');
    await clickStep(page, 0, 'major');
    await clickHub(page);
    // the chords of C major, played in a row from I, the I lit first
    await expect.poll(() => chordState(page)).toMatchObject({ chordView: true, lit: 'I', fifths: 0, mode: 'major', playing: true });
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/chords-C.png` });
    // the framed G plays V and stays on C major; the e over C is iii; the rim's top plate is vii°
    await clickChord(page, 'V');
    await expect.poll(() => chordState(page)).toMatchObject({ lit: 'V', seventh: false, fifths: 0, playing: true });
    await clickChord(page, 'vii°');
    await expect.poll(() => chordState(page)).toMatchObject({ lit: 'vii°', fifths: 0 });
    // the seventh's label over V plays G7
    await clickChord(page, 'V', 'seventh');
    await expect.poll(() => chordState(page)).toMatchObject({ lit: 'V', seventh: true });
    // D minor played on the piano as F A D lights ii; D F# A lights II, marked outside the frame; the game plays nothing over them
    await page.evaluate(() => { for (const m of [65, 69, 74]) window.__virtualDevice!.press(m, 80); });
    await expect.poll(() => chordState(page)).toMatchObject({ lit: 'ii', fifths: 0, playing: false });
    await page.evaluate(() => { for (const m of [65, 69, 74]) window.__virtualDevice!.release(m); });
    await page.evaluate(() => { for (const m of [62, 66, 69]) window.__virtualDevice!.press(m, 80); });
    await expect.poll(() => chordState(page)).toMatchObject({ lit: 'II', fifths: 0 });
    await page.evaluate(() => { for (const m of [62, 66, 69]) window.__virtualDevice!.release(m); });
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/chords-C-II.png` });
    // a cell outside the frame turns the wheel to its key: E flat major, three steps to the left
    await clickChordAt(page, 'major', -6);
    await expect.poll(() => chordState(page)).toMatchObject({ chordView: true, lit: 'I', fifths: -3, mode: 'major' });
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/chords-Eb.png` });
    await page.keyboard.press('ArrowDown');
    await expect.poll(() => chordState(page)).toMatchObject({ chordView: true, lit: 'i', fifths: -3, mode: 'minor' });
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/chords-c-minor.png` });
    // the hub again: the scale is back
    await clickHub(page);
    await expect.poll(() => chordState(page)).toMatchObject({ chordView: false, lit: null });
    // Page Down and Page Up do as the hub, with no mouse
    await page.keyboard.press('PageDown');
    await expect.poll(() => chordState(page)).toMatchObject({ chordView: true, lit: 'i', playing: true });
    await page.keyboard.press('PageUp');
    await expect.poll(() => chordState(page)).toMatchObject({ chordView: false, lit: null });
    await closeWithEsc(page, 'practice');
    expectNoErrors(errors);
  });
});
