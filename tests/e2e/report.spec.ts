// Covers ft_1_16.AC1, AC2, AC5 to AC9: a bug report from any screen, by the pointer, F8 and the piano, kept by the game's own server.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { call, choose, shot } from './pianoKeys';
import { activeScene, activeScenes, clickButton, expectNoErrors, letGameRun, menuButton, openGame, openPiece, playWithVirtualPiano, profileButton, sceneButton, sceneWords, waitForScene } from './helpers';

const API = '/__pianor/report';

interface Kept { id: string; text: string; kinds: string[]; marks: unknown[]; picked: { name: string }[]; things: { name: string; box: { x: number; y: number; w: number; h: number } }[]; screen: string; pieceId?: string; bar?: number }

/** Where the beetle of a screen is on the page, once it is drawn. */
async function beetle(page: Page, scene: string): Promise<{ x: number; y: number }> {
  await letGameRun(page, 2);
  return page.evaluate((key) => {
    const { reportButton } = window.__game.scene.getScene(key) as unknown as { reportButton: { screenCenter(): { x: number; y: number } } };
    const at = reportButton.screenCenter(), canvas = document.querySelector('canvas')!, r = canvas.getBoundingClientRect();
    return { x: r.left + (at.x / canvas.width) * r.width, y: r.top + (at.y / canvas.height) * r.height };
  }, scene);
}

/** The report open now, as the server has it on the disk. */
const kept = async (page: Page): Promise<Kept> => {
  const id = await page.evaluate(() => (window.__game.scene.getScene('report') as unknown as { report: { id: string } | null }).report?.id ?? '');
  if (id === '') return { id, screen: '', text: '', kinds: [], marks: [], picked: [], things: [] };
  return page.evaluate(async (url) => { const r = await fetch(url); return r.json(); }, `${API}?id=${id}`);
};

/** Deletes the report open now, so a test leaves nothing in the folder: the first press asks. */
async function deleteIt(page: Page): Promise<void> {
  await clickButton(page, 'report', await sceneButton(page, 'report', 'Delete this report'));
  // a double click is one press
  await page.waitForTimeout(500);
  await clickButton(page, 'report', await sceneButton(page, 'report', 'Press again to delete'));
}

/** Where the picture is on the page. */
const picture = (page: Page) => page.evaluate(() => {
  const s = window.__game.scene.getScene('report') as unknown as { pictureAt: { x: number; y: number; w: number; h: number }; root: { getWorldTransformMatrix(): { transformPoint(x: number, y: number): { x: number; y: number } } } };
  const { x, y, w, h } = s.pictureAt, matrix = s.root.getWorldTransformMatrix(), from = matrix.transformPoint(x, y), to = matrix.transformPoint(x + w, y + h);
  const canvas = document.querySelector('canvas')!, r = canvas.getBoundingClientRect(), k = r.width / canvas.width;
  return { x: r.left + from.x * k, y: r.top + from.y * k, w: (to.x - from.x) * k, h: (to.y - from.y) * k };
});

test('ft_1_16.AC5 ft_1_16.AC6 ft_1_16.AC7 the beetle over a piece keeps the picture, the words, a mark and a button at once, and the piece goes on', async ({ page }) => {
  const errors = await openGame(page);
  await openPiece(page, 'Hot Cross Buns');
  const before = await page.evaluate(() => JSON.stringify((window.__game.scene.getScene('practice') as unknown as { playSession: { controller: { getState(): unknown } } }).playSession.controller.getState()));
  const bug = await beetle(page, 'practice');
  await page.mouse.click(bug.x, bug.y);
  await waitForScene(page, 'report');
  // it is on the disk before a word is written
  await expect.poll(async () => (await kept(page)).screen).toBe('practice');
  // the field is ready: the computer's keys write, and neither play a note nor work the screen beneath
  await page.keyboard.type('TUVI hears the a twice');
  // on the disk while the field is still open
  await expect.poll(async () => (await kept(page)).text).toBe('TUVI hears the a twice');
  const at = await picture(page);
  await page.mouse.move(at.x + at.w * 0.3, at.y + at.h * 0.3);
  await page.mouse.down();
  await page.mouse.move(at.x + at.w * 0.6, at.y + at.h * 0.6, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await kept(page)).marks.length).toBe(1);
  const { things } = await kept(page), back = things.find((t) => t.name.startsWith('corner.') || t.name === 'ui.back')!;
  await page.mouse.click(at.x + (back.box.x + back.box.w / 2) * at.w, at.y + (back.box.y + back.box.h / 2) * at.h);
  await expect.poll(async () => (await kept(page)).picked.map((p) => p.name)).toEqual([back.name]);
  await clickButton(page, 'report', await sceneButton(page, 'report', 'Notes'));
  await expect.poll(async () => (await kept(page)).kinds).toEqual(['notes']);
  await shot(page, 'report-filled');
  // a change lets go of the bin, and the person types on after a press
  await clickButton(page, 'report', await sceneButton(page, 'report', 'Delete this report'));
  await expect.poll(() => sceneButton(page, 'report', 'Press again to delete')).toBeGreaterThan(-1);
  await page.keyboard.type('!');
  await expect.poll(async () => (await kept(page)).text).toBe('TUVI hears the a twice!');
  await expect.poll(() => sceneButton(page, 'report', 'Press again to delete')).toBe(-1);
  const report = await kept(page);
  expect(report.pieceId).toBe('hot-cross-buns');
  expect(report.bar).toBe(1);
  expect(JSON.stringify(report.things)).not.toContain('TUVI');

  // the way on: the piece stands where it was
  await page.keyboard.press('Escape');
  await expect.poll(() => activeScenes(page)).toEqual(['practice']);
  expect(await page.evaluate(() => JSON.stringify((window.__game.scene.getScene('practice') as unknown as { playSession: { controller: { getState(): unknown } } }).playSession.controller.getState()))).toBe(before);

  // GitHub's page is filled in with it, without the player's name
  await page.context().route(/^https:\/\/github\.com\//, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: 'issue form' }));
  await clickButton(page, 'practice', await sceneButton(page, 'practice', 'Settings'));
  await waitForScene(page, 'settings');
  await clickButton(page, 'settings', await sceneButton(page, 'settings', 'List of bug reports kept here'));
  await waitForScene(page, 'report');
  await expect.poll(async () => (await kept(page)).id).toBe(report.id);
  await expect.poll(() => sceneButton(page, 'report', 'GitHub')).toBeGreaterThan(-1);
  const popup = page.waitForEvent('popup');
  await clickButton(page, 'report', await sceneButton(page, 'report', 'GitHub'));
  const url = new URL((await popup).url());
  expect(url.origin + url.pathname).toBe('https://github.com/inq-OS/pianor/issues/new');
  expect(url.searchParams.get('title')).toBe('Bug: (player) hears the a twice!');
  expect(url.searchParams.get('body')).toContain('- Piece: `hot-cross-buns`');
  expect(url.href.toLowerCase()).not.toContain('tuvi');
  await deleteIt(page);
  await expect.poll(async () => (await page.request.get(`${new URL(page.url()).origin}${API}?id=${report.id}`)).status()).toBe(404);
  expectNoErrors(errors);
});

test('ft_1_16.AC2 the picture covers every player\'s name', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await page.keyboard.press('F8');
  await waitForScene(page, 'report');
  await expect.poll(async () => (await kept(page)).screen).toBe('profiles');
  const colours = await page.evaluate(async (api) => {
    const g = window.__game, { report } = g.scene.getScene('report') as unknown as { report: { id: string; things: { name: string; box: { x: number; y: number; w: number; h: number } }[] } };
    const image = new Image();
    image.src = `${api}?id=${report.id}&picture=1`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const c = canvas.getContext('2d')!;
    c.drawImage(image, 0, 0);
    // the names of the players, where the list writes them
    const texts: { text: string; at: { x: number; y: number }; w: number; h: number }[] = [];
    const walk = (list: { text?: string; width: number; height: number; list?: unknown[]; getWorldTransformMatrix?(): { transformPoint(x: number, y: number): { x: number; y: number } } }[]) => {
      for (const o of list) {
        if (o.text && /^(tuvi|vint|kiur|pääsu)$/i.test(o.text)) texts.push({ text: o.text, at: o.getWorldTransformMatrix!().transformPoint(0, 0), w: o.width, h: o.height });
        if (Array.isArray(o.list)) walk(o.list as never);
      }
    };
    walk((g.scene.getScene('profiles').children as unknown as { list: never[] }).list);
    return texts.map(({ text, at }) => {
      const seen = new Set<string>(), k = image.width / document.querySelector('canvas')!.width;
      const { data } = c.getImageData(Math.round(at.x * k), Math.round(at.y * k), 24, 8);
      for (let i = 0; i < data.length; i += 4) seen.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
      return { text, colours: seen.size };
    });
  }, API);
  expect(colours.length).toBeGreaterThan(0);
  for (const { colours: seen } of colours) expect(seen).toBe(1);
  await deleteIt(page);
  await expect.poll(() => activeScene(page)).toBe('profiles');
  expectNoErrors(errors);
});

test('ft_1_16.AC8 song time stands still under a report in the middle of Tempo mode, and goes on from there', async ({ page }) => {
  const errors = await openGame(page);
  await page.evaluate(() => window.__game.registry.get('context').profiles.updatePlaySettings({ mode: 'tempo' }));
  await openPiece(page, 'Hot Cross Buns');
  const time = () => page.evaluate(() => { const { context } = window.__game.registry.get('context').audio as { context: AudioContext }; return { state: context.state, now: context.currentTime }; });
  await page.mouse.move(5, 300);
  await expect.poll(async () => (await time()).state).toBe('running');
  await page.keyboard.press('F8');
  await waitForScene(page, 'report');
  await expect.poll(async () => (await time()).state).toBe('suspended');
  const stopped = await time();
  await page.keyboard.type('x');
  await page.waitForTimeout(500);
  expect(await time()).toEqual(stopped);
  await deleteIt(page);
  await expect.poll(() => activeScenes(page)).toEqual(['practice']);
  await expect.poll(async () => (await time()).state).toBe('running');
  await expect.poll(async () => (await time()).now).toBeGreaterThan(stopped.now);
  expectNoErrors(errors);
});

test('ft_1_16.AC6 the whole report is made from the piano, with no field in the way', async ({ page }) => {
  const errors = await openGame(page);
  await openPiece(page, 'Hot Cross Buns');
  await call(page, 'practice');
  await choose(page, 'practice', /^Report a bug/);
  await waitForScene(page, 'report');
  await expect(page.locator('#text-field')).toHaveCount(0);
  await call(page, 'report');
  await choose(page, 'report', /^Sound/);
  await expect.poll(async () => (await kept(page)).kinds).toEqual(['sound']);
  const { id } = await kept(page);
  if (!(await page.evaluate(() => (window.__game.scene.getScene('report') as unknown as { pianoNavigator: { now: { open: boolean } } }).pianoNavigator.now.open))) await call(page, 'report');
  await choose(page, 'report', /^Go on/);
  await expect.poll(() => activeScenes(page)).toEqual(['practice']);
  await page.evaluate(([api, which]) => fetch(`${api}?id=${which}`, { method: 'DELETE' }), [API, id]);
  expectNoErrors(errors);
});

test('ft_1_16.AC6 the beetle stands beside the gear on every kind of screen, a corner or two further where the screen has signs there', async ({ page }) => {
  const errors = await openGame(page);
  const places: { screen: string; x: number; y: number }[] = [];
  const see = async (screen: string) => {
    await waitForScene(page, screen);
    places.push({ screen, ...await beetle(page, screen) });
  };
  await see('menu');
  await clickButton(page, 'menu', await menuButton(page, 'Settings'));
  await see('settings');
  for (const screen of ['profile', 'keriMap', 'noteTrainer', 'editor', 'adminGate', 'teacherGate']) {
    await page.evaluate((key) => { const g = window.__game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.scene.key); g.scene.start(key); }, screen);
    await see(screen);
    await shot(page, `beetle-${screen}`);
  }
  for (const { screen, x, y } of places) {
    // a gate has no help (ft_1_97), so the beetle stands in the place of its "?", one sign nearer the gear
    expect(x, screen).toBeLessThanOrEqual(places[0]!.x + (screen.endsWith('Gate') ? 100 : 2));
    expect(places[0]!.x - x, screen).toBeLessThanOrEqual(250);
    expect(Math.abs(y - places[0]!.y), screen).toBeLessThanOrEqual(8);
  }
  expectNoErrors(errors);
});

test('ft_1_16.AC5 a report the server did not take says so, and goes along with the next change', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => { const real = window.fetch; (window as unknown as { serverDown: boolean }).serverDown = true; window.fetch = (...args) => ((window as unknown as { serverDown: boolean }).serverDown && (args[0] as string).startsWith('/__pianor/report') ? Promise.reject(new TypeError('down')) : real(...args)); });
  await page.keyboard.press('F8');
  await waitForScene(page, 'report');
  await expect.poll(async () => (await sceneWords(page, 'report')).join(' ')).toContain('Not saved');
  await page.evaluate(() => { (window as unknown as { serverDown: boolean }).serverDown = false; });
  await clickButton(page, 'report', await sceneButton(page, 'report', 'Stuck'));
  await expect.poll(async () => (await kept(page)).kinds).toEqual(['stuck']);
  await deleteIt(page);
  await expect.poll(() => activeScene(page)).toBe('menu');
});

test('ft_1_16.AC6 F8 reports a piece that stands still under the piano\'s notes', async ({ page }) => {
  const errors = await openGame(page);
  await openPiece(page, 'Hot Cross Buns');
  await call(page, 'practice');
  await page.keyboard.press('F8');
  await waitForScene(page, 'report');
  await expect.poll(async () => (await kept(page)).screen).toBe('practice');
  await deleteIt(page);
  await expect.poll(() => activeScenes(page)).toEqual(['practice']);
  // the keys are the piece's again
  const awaiting = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playSession: { controller: { getState(): { awaiting: number[] } } } }).playSession.controller.getState().awaiting);
  const first = await awaiting();
  await playWithVirtualPiano(page, [64]);
  await expect.poll(awaiting).not.toEqual(first);
  expectNoErrors(errors);
});

test('ft_1_16.AC2 ft_1_16.AC8 over the name screen nothing pressed or typed in the report reaches the name, and the name typed is covered', async ({ page }) => {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'New player'));
  await waitForScene(page, 'name');
  await page.keyboard.type('Kzx');
  await page.keyboard.press('F8');
  await waitForScene(page, 'report');
  await expect.poll(async () => (await kept(page)).screen).toBe('name');
  const at = await picture(page);
  await page.mouse.click(at.x + at.w * 0.02, at.y + at.h * 0.5);
  await page.keyboard.type('q');
  await expect.poll(async () => (await kept(page)).text).toBe('q');
  const typed = () => page.evaluate(() => (window.__game.scene.getScene('name') as unknown as { typed: string }).typed);
  expect(await typed()).toBe('KZX');
  await shot(page, 'report-name');
  await deleteIt(page);
  await expect.poll(() => activeScene(page)).toBe('name');
  await page.keyboard.type('a');
  await expect.poll(typed).toBe('KZXA');
  expectNoErrors(errors);
});
