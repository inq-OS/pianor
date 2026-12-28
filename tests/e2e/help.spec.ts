// Covers ft_1_97.AC1, AC3 to AC8: the help of a screen by F1, the "?" and the piano, what it tells of each thing, and the intro again from the room.
import { type Page } from '@playwright/test';
import { helpText } from '../../src/core/text/help';
import { colourWords } from '../../src/core/text/colourWords';
import { setLanguage } from '../../src/core/text/language';
import { t } from '../../src/core/text/strings';
import { expect, test } from './fixtures';
import { knoll, openExchange } from './exchanges';
import { activeScenes, clickButton, expectNoErrors, letGameRun, openGame, openPiece, playWithVirtualPiano, sceneButton, sceneTexts, useOneLine, waitForScene } from './helpers';
import { call, choose, shot } from './pianoKeys';

/** A text of the help with the names of the standard palette's colours, as the English game writes it. */
const inWords = (key: 'help.colours' | 'help.coloursInTime') => {
  setLanguage('en');
  return t(key, colourWords('standard'));
};

interface Showing { topic: string; view: string; parts: string[]; says: string[] }
const showing = (page: Page) => page.evaluate(() => (window.__game.scene.getScenes(true).find((s) => s.scene.key === 'help') as unknown as { showing: Showing | null } | undefined)?.showing ?? null);
const topic = async (page: Page) => (await showing(page))?.topic ?? null;
const view = async (page: Page) => (await showing(page))?.view ?? null;

/** A press of the mouse at a place of the game's picture, given in its own pixels. */
async function pressAt(page: Page, at: { x: number; y: number }) {
  const on = await page.evaluate(({ x, y }) => { const canvas = document.querySelector('canvas')!, r = canvas.getBoundingClientRect(); return { x: r.left + (x / canvas.width) * r.width, y: r.top + (y / canvas.height) * r.height }; }, at);
  await page.mouse.click(on.x, on.y);
}

interface Lit { area: { left: number; top: number; right: number; bottom: number }; part: string }
const lights = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('help') as unknown as { help: { spots(): Lit[] } }).help.spots());

/** What the help says of the staff. */
const staffSays = async (page: Page) => { const { parts, says } = (await showing(page))!; return says[parts.indexOf('staff')]; };

/** Presses the lit thing `part` near its top, where no note lies over it. */
async function pressLight(page: Page, part: string) {
  const { area } = (await lights(page)).find((s) => s.part === part)!;
  await pressAt(page, { x: (area.left + area.right) / 2, y: area.top + 4 });
}

/** Presses the dark of the screen, on no lit thing: the first such place from the top left. */
async function pressBeside(page: Page) {
  const lit = await lights(page);
  const x = [100, 200, 300, 400].find((at) => lit.every(({ area }) => at < area.left - 20 || at > area.right + 20 || area.top > 40));
  await pressAt(page, { x: x ?? 200, y: 8 });
}

/** Opens the help by F1 and leaves it by Esc; what it was about. */
async function helpOf(page: Page): Promise<Showing> {
  await page.keyboard.press('F1');
  await expect.poll(() => showing(page)).not.toBeNull();
  const now = (await showing(page))!;
  await page.keyboard.press('Escape');
  await expect.poll(() => activeScenes(page)).not.toContain('help');
  return now;
}

/** Where the "?" of a screen is on the page; null while it has none. */
const sign = (page: Page, scene: string) => page.evaluate((key) => {
  const { helpButton } = window.__game.scene.getScene(key) as unknown as { helpButton: { screenCenter(): { x: number; y: number } } | null };
  if (!helpButton) return null;
  const at = helpButton.screenCenter(), canvas = document.querySelector('canvas')!, r = canvas.getBoundingClientRect();
  return { x: r.left + (at.x / canvas.width) * r.width, y: r.top + (at.y / canvas.height) * r.height };
}, scene);

/** How many keys the play has counted so far. */
const played = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { onsets: unknown[] }).onsets.length);

async function toRoom(page: Page, query = '?device=virtual', lang: 'en' | 'et' = 'en') {
  const errors = await openGame(page, query, lang, 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  return errors;
}

test.describe('the help on every screen (ft_1_97)', () => {
  test('ft_1_97.AC1 ft_1_97.AC3 ft_1_97.AC5 F1 in the room lights what can be pressed, a press tells of a thing, another of the next, and the intro starts again', async ({ page }) => {
    const errors = await toRoom(page);
    await page.keyboard.press('F1');
    await expect.poll(() => showing(page)).toMatchObject({ topic: 'room', view: 'all' });
    const { parts, says } = (await showing(page))!;
    expect(parts).toEqual(expect.arrayContaining(['piano', 'stand', 'door', 'card']));
    await pressLight(page, 'stand');
    await expect.poll(() => view(page)).toBe('stand');
    expect((await sceneTexts(page, 'help')).join(' ')).toContain('The stand opens');
    // another lit thing is pressed straight from there
    await pressLight(page, 'door');
    await expect.poll(() => view(page)).toBe('door');
    expect((await sceneTexts(page, 'help')).join(' ')).toContain('The door opens');
    // beside the things is the way back to all of them
    await pressBeside(page);
    await expect.poll(() => view(page)).toBe('all');
    // and so is the count on the note
    await page.keyboard.press('ArrowRight');
    await clickButton(page, 'help', await sceneButton(page, 'help', `1/${parts.length}`));
    await expect.poll(() => view(page)).toBe('all');
    // the arrow keys go from one to the next and end where they began
    for (const thing of parts) {
      await page.keyboard.press('ArrowRight');
      expect(await view(page)).toBe(thing);
    }
    await page.keyboard.press('ArrowRight');
    expect(await view(page)).toBe('all');
    expect(new Set(says).size).toBe(says.length);

    await clickButton(page, 'help', await sceneButton(page, 'help', 'Intro again'));
    await waitForScene(page, 'intro');
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { introStage: string | null }).introStage)).toBe('tour');
    expectNoErrors(errors);
  });

  test('ft_1_97.AC3 ft_1_97.AC7 each picture of the exercises tells what it is, what to do and how it ends; the map of the piece has its own help', async ({ page }) => {
    const errors = await toRoom(page);
    await page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { showStand(open: boolean): void }).showStand(true));
    const pictures = await page.evaluate(() => { const names: string[] = [], seek = (l: { name: string; list?: never[] }[]) => l.forEach((o) => { if (o.name.startsWith('stand:')) names.push(o.name.slice(6)); if (o.list) seek(o.list); }); seek(window.__game.scene.getScene('profile').children.list as never); return names; });
    const stand = await helpOf(page);
    expect(stand.topic).toBe('exercises');
    expect(pictures.length).toBeGreaterThan(10);
    expect([...stand.parts].sort()).toEqual([...new Set(pictures)].sort());
    // more than its name: three sentences at least
    for (const words of stand.says) expect(words.split(/[.!?](?:\s|$)/u).length, words).toBeGreaterThan(3);
    await page.evaluate(() => { (window.__game.scene.getScene('profile') as unknown as { scene: { start(key: string, data: object): void } }).scene.start('pieceMap', {}); });
    await waitForScene(page, 'pieceMap');
    // the piece and its stages are read after the screen opens
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('pieceMap') as unknown as { stagesShown: unknown[] }).stagesShown.length)).toBeGreaterThan(3);
    const map = await helpOf(page);
    expect(map.topic).toBe('pieceMap');
    expect(map.parts).toEqual(expect.arrayContaining(['notes', 'pulse', 'tempo', 'performance']));
    expectNoErrors(errors);
  });

  test('ft_1_97.AC1 the "?" beside the gear opens it, in Estonian too, with the card of the screen, and it closes by a second F1', async ({ page }) => {
    const errors = await toRoom(page, '?device=virtual', 'et');
    const at = (await sign(page, 'profile'))!;
    await page.mouse.click(at.x, at.y);
    await expect.poll(() => topic(page)).toBe('room');
    await clickButton(page, 'help', await sceneButton(page, 'help', 'Mis see on?'));
    await expect.poll(() => view(page)).toBe('card');
    expect(await sceneTexts(page, 'help')).toEqual(expect.arrayContaining(['Sinu tuba', 'Mis see on', 'Mida teha', 'Kuidas see lõpeb']));
    await clickButton(page, 'help', await sceneButton(page, 'help', 'Näita mulle'));
    await expect.poll(() => view(page)).toBe('all');
    await page.keyboard.press('F1');
    await expect.poll(() => activeScenes(page)).toEqual(['profile']);
    expectNoErrors(errors);
  });

  test('ft_1_97.AC4 ft_1_97.AC7 a piece stands still under the help and goes on where it was', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Little Steps');
    await playWithVirtualPiano(page, [60, 62]);
    await expect.poll(() => played(page)).toBe(2);
    await page.keyboard.press('F1');
    await expect.poll(() => topic(page)).toBe('practiceWait');
    // the staff's note tells the colours of notes that are waited for (d384)
    expect(await staffSays(page)).toBe(`${helpText['help.practiceWait.at.staff']} ${inWords('help.colours')}`);
    await playWithVirtualPiano(page, [64, 65]);
    await letGameRun(page, 3);
    expect(await played(page)).toBe(2);
    await page.keyboard.press('Escape');
    await expect.poll(() => activeScenes(page)).toEqual(['practice']);
    await playWithVirtualPiano(page, [64]);
    await expect.poll(() => played(page)).toBe(3);
    expectNoErrors(errors);
  });

  test('ft_1_97.AC6 from the piano: the "?" has a note, and so have the buttons of the help', async ({ page }) => {
    const errors = await toRoom(page);
    await call(page, 'profile');
    await choose(page, 'profile', /Help/);
    await expect.poll(() => topic(page)).toBe('room');
    await choose(page, 'help', /The piano/);
    await expect.poll(() => view(page)).toBe('piano');
    await shot(page, 'help-by-piano');
    await choose(page, 'help', /Close/);
    await expect.poll(() => activeScenes(page)).toEqual(['profile']);
    expectNoErrors(errors);
  });

  test('ft_1_97.AC3 the empty box a note is asked for is lit on the turn of the student, and so is every written lesson of a page', async ({ page }) => {
    const errors = await toRoom(page);
    const open = (key: string) => page.evaluate((k) => { (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(to: string, data: object): void } }).scene.start(k, {}); }, key);
    await open('byEar');
    await waitForScene(page, 'byEar');
    const asked = () => page.evaluate(() => (window.__game.scene.getScene('byEar').children.getByName('roundMarks') as unknown as { list: { name: string }[] } | null)?.list.some((o) => o.name.endsWith(':next')) ?? false);
    await expect.poll(asked, { timeout: 40_000 }).toBe(true);
    const ear = await helpOf(page);
    expect(ear.parts).toContain('gap');
    expect(ear.says[ear.parts.indexOf('staff')]).toContain(inWords('help.colours'));
    await open('lessonBook');
    await waitForScene(page, 'lessonBook');
    await page.keyboard.press('F1');
    await expect.poll(() => topic(page)).toBe('lessonBook');
    const { parts } = (await showing(page))!;
    expect(parts).toContain('lesson');
    expectNoErrors(errors);
  });

  test('ft_1_97.AC3 the signs on the staff are told of: the key that only starts the count, the plays to make, a ring over a note missed', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&learn=1');
    await page.evaluate((id) => window.__game.registry.get('context').profiles.saveLearnProgress(id, { ...window.__game.registry.get('context').profiles.learnProgressOf(id), pulse: { step: 0, streak: 0, streakMedals: [], recall: false, uneven: 0, lastDay: null, units: [], chunks: [], bpm: 70 } }), 'little-steps');
    await useOneLine(page);
    await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('practice', { chartId: 'little-steps', learn: true, layer: 'performance' }); });
    await waitForScene(page, 'practice');
    // missed notes nobody has played: a screen that comes back reads its own, so they are put on again then
    const missed = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playSession: { staffView: { setMarkers(shades: ReadonlyMap<number, number>): void } } }).playSession.staffView.setMarkers(new Map([[1, 1], [6, 0.5]])));
    await missed();
    await page.keyboard.press('F1');
    await expect.poll(() => topic(page)).toBe('learnPerformance');
    expect((await showing(page))!.parts).toEqual(expect.arrayContaining(['count', 'plays', 'rings']));
    // and here of notes on a clock
    expect(await staffSays(page)).toBe(`${helpText['help.learnPerformance.at.staff']} ${inWords('help.coloursInTime')}`);
    const told: Record<string, string> = {};
    for (const part of ['count', 'plays', 'rings']) {
      await pressLight(page, part);
      await expect.poll(() => view(page)).toBe(part);
      const { parts, says } = (await showing(page))!;
      told[part] = says[parts.indexOf(part)]!;
    }
    expect(told).toEqual({ count: helpText['help.count'], plays: helpText['help.learnPerformance.at.plays'], rings: helpText['help.rings'] });
    // the sheet scrolled a little: the lights go with it
    const heights = async () => Object.fromEntries((await lights(page)).filter(({ part }) => part === 'count' || part === 'rings').map(({ part, area }) => [part, area.top]));
    const before = await heights();
    await page.keyboard.press('Escape');
    await expect.poll(() => activeScenes(page)).toEqual(['practice']);
    await letGameRun(page, 3);
    await missed();
    const by = await page.evaluate(() => {
      const view = (window.__game.scene.getScene('practice') as unknown as { playSession: { staffView: { scrollBy(by: number): void; scrollY: number } } }).playSession.staffView;
      view.scrollBy(12);
      return view.scrollY;
    });
    expect(by).toBeGreaterThan(5);
    await page.keyboard.press('F1');
    await expect.poll(() => topic(page)).toBe('learnPerformance');
    const after = await heights();
    for (const part of ['count', 'rings']) expect(after[part], part).toBeCloseTo(before[part]! - by, 0);
    expectNoErrors(errors);
  });

  test('ft_1_97.AC7 an exchange over a place has its own help, and the place shows who is there', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openExchange(page);
    expect((await helpOf(page)).topic).toBe('exchange');
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { exchangeState: unknown }).exchangeState, knoll)).toBeNull();
    const place = await helpOf(page);
    expect(place.topic).toBe('place');
    expect(place.parts).toContain('who');
    expectNoErrors(errors);
  });

  test('ft_1_97.AC8 switched off in the system config the "?" is gone and F1 still opens the help', async ({ page }) => {
    await page.goto('/system.html?device=virtual');
    await expect(page.locator('.status')).toContainText('changed values saved');
    await page.locator('details[data-group="input"] > summary').click();
    await page.locator('input[data-tunable="input.help.sign"]').fill('0');
    await page.getByRole('button', { name: 'Try', exact: true }).click({ delay: 80 });
    await expect(page.locator('#trial')).toBeVisible();
    const errors = await toRoom(page);
    expect(await sign(page, 'profile')).toBeNull();
    expect((await helpOf(page)).topic).toBe('room');
    expectNoErrors(errors);
  });
});
