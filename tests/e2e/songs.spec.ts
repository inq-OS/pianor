// Covers ft_1_36.AC1, ft_1_36.AC14, ft_1_36.AC15, ft_1_36.AC21, ft_1_36.AC6, ft_1_36.AC7, ft_1_36.AC8, ft_1_36.AC9, ft_1_36.AC10, ft_1_36.AC11, ft_1_36.AC12, ft_1_36.AC16, ft_1_36.AC17, ft_1_36.AC19, ft_1_36.AC20, ft_1_36.AC22, ft_1_36.AC23, ft_1_36.AC24.
import { readFile } from 'node:fs/promises';
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { activeScenes, allMenuTitles, bookTool, clickButton, clickToolbar, expectNoErrors, lastButton, menuButton, openBubbleFromMore, openGame, playAtPace, pressInBubble, pressSongStars, sceneButton, sceneTexts, songsButton, waitForScene } from './helpers';

const partsOff = (page: Page) => page.evaluate(() => [...window.__game.registry.get('context').profiles.songPartsOff('morning-song')] as string[]);
const rowLabels = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('song').buttons as { options: { label: string; align?: string } }[]).filter((b) => b.options.align === 'left').map((b) => b.options.label));
const practising = (page: Page) => page.evaluate(() => {
  const chart = window.__game.scene.getScene('practice').chart as { id: string; bars: unknown[] };
  return { id: chart.id, bars: chart.bars.length };
});

/** Presses a key on the song page and waits until it is drawn again. */
async function press(page: Page, key: string): Promise<void> {
  const frame = await page.evaluate(() => window.__game.loop.frame);
  await page.keyboard.press(key);
  await page.waitForFunction((f) => window.__game.loop.frame >= f + 2, frame);
}

/** The words a song puts on the practice staff: its part names and its folds (ft_1_36 rule 7). */
const staffWords = (page: Page) => page.evaluate(() => {
  return (window.__game.scene.getScene('practice') as unknown as { playSession: { view: { partMarksShown: string[] } } }).playSession.view.partMarksShown;
});

/** The song map over the practice staff (ft_1_36 rule 8): its blocks, the lit one, whether a page frame is drawn, and where the staff's window is (its page, or how far down its strip). */
const songMap = (page: Page) => page.evaluate(() => {
  const scene = window.__game.scene.getScene('practice') as unknown as {
    mapDrawn: { blocks: { id: string; name: string; w: number }[]; buttons: Map<string, { active: boolean }>; frame: unknown } | null;
    playSession: { view: { currentPage: number; scrolls: boolean; scrollGoal: number } };
  };
  const drawn = scene.mapDrawn;
  return {
    names: drawn?.blocks.map((b) => b.name) ?? [],
    widths: drawn?.blocks.map((b) => b.w) ?? [],
    lit: drawn?.blocks.filter((b) => drawn.buttons.get(b.id)?.active).map((b) => b.name) ?? [],
    framed: Boolean(drawn?.frame),
    page: scene.playSession.view.scrolls ? scene.playSession.view.scrollGoal : scene.playSession.view.currentPage,
  };
});

async function openSongPage(page: Page, title = 'Made-up Morning'): Promise<void> {
  await clickButton(page, 'menu', await bookTool(page, 'Songs'));
  await waitForScene(page, 'songs');
  await clickButton(page, 'songs', await songsButton(page, title));
  await waitForScene(page, 'song');
}

test.describe('songs made of pieces', () => {
  test('ft_1_36.AC6 the song bookmark opens the songs list in the book; a song\'s pieces are not listed on their own; its title opens it, and Play there plays the whole song', async ({ page }) => {
    const errors = await openGame(page);
    const titles = await allMenuTitles(page);
    expect(titles.some((t) => t.startsWith('Made-up Morning'))).toBe(false);
    await clickButton(page, 'menu', await bookTool(page, 'Songs'));
    await waitForScene(page, 'songs');
    const open = await songsButton(page, 'Made-up Morning');
    expect(await sceneTexts(page, 'songs')).toEqual(expect.arrayContaining(['24 of 82 bars, 3 parts', '♩80 C']));
    // no row of the list repeats a play button
    expect(await sceneButton(page, 'songs', 'Play Made-up Morning')).toBe(-1);
    await clickButton(page, 'songs', open);
    await waitForScene(page, 'song');
    // the whole song is chosen, so its row alone has a play button
    const plays = () => page.evaluate(() => (window.__game.scene.getScene('song').buttons as { rect: { y: number }; options: { label: string; main?: boolean } }[]).filter((b) => b.options.label.startsWith('Play ') && !b.options.main).map((b) => b.options.label));
    expect(new Set(await plays())).toEqual(new Set(['Play Made-up Morning']));
    await clickButton(page, 'song', await sceneButton(page, 'song', '1 Intro'));
    await expect.poll(async () => [...new Set(await plays())]).toEqual(['Play Intro']);
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Made-up Morning'));
    await expect.poll(async () => [...new Set(await plays())]).toEqual(['Play Made-up Morning']);
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Play Made-up Morning'));
    await waitForScene(page, 'practice');
    // the intro and the outro, joined: the blanks between are folded out
    expect(await practising(page)).toEqual({ id: 'song:morning-song', bars: 24 });
    expectNoErrors(errors);
  });

  test('ft_1_36.AC6 the songs list is the piece book open at its songs: the same book in the same place with the same ribbons, and a ribbon goes back to the pieces at that ribbon', async ({ page }) => {
    const errors = await openGame(page);
    const book = (key: string) => page.evaluate((k) => {
      const scene = window.__game.scene.getScene(k) as unknown as { bookShown: { book: unknown; pages: unknown[] }; bookmarkButtons: Map<string, unknown>; worksetButtons: Map<number, unknown>; stripActions(): unknown[] };
      return { shown: scene.bookShown, ribbons: [...scene.bookmarkButtons.keys(), ...scene.worksetButtons.keys()], strip: scene.stripActions().length };
    }, key);
    const pieces = await book('menu');
    await clickButton(page, 'menu', await bookTool(page, 'Songs'));
    await waitForScene(page, 'songs');
    expect(await book('songs')).toEqual(pieces);
    const point = await page.evaluate(() => {
      const at = (window.__game.scene.getScene('songs') as unknown as { bookmarkButtons: Map<string, { screenCenter(): { x: number; y: number } }> }).bookmarkButtons.get('character')!.screenCenter();
      const canvas = document.querySelector('canvas')!, r = canvas.getBoundingClientRect();
      return { x: r.left + (at.x / canvas.width) * r.width, y: r.top + (at.y / canvas.height) * r.height };
    });
    await page.mouse.click(point.x, point.y);
    await waitForScene(page, 'menu');
    expect(await page.evaluate(() => (window.__game.scene.getScene('menu') as unknown as { bookmark: string }).bookmark)).toBe('character');
    // from the drawers of all pieces, opened in the songs, Back is the songs again
    await clickButton(page, 'menu', await bookTool(page, 'Songs'));
    await waitForScene(page, 'songs');
    await clickButton(page, 'songs', await bookTool(page, 'All pieces', 'songs'));
    await waitForScene(page, 'pieces');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'songs');
    expectNoErrors(errors);
  });

  test('ft_1_36.AC7 ft_1_36.AC8 the song page shows the whole song and the numbered outline; the keyboard walks, unfolds and plays the rows', async ({ page }) => {
    const errors = await openGame(page);
    await openSongPage(page);
    const rows = await rowLabels(page);
    expect(rows[0]).toBe('Made-up Morning');
    expect(rows.slice(1).map((r) => r.split(' ')[0])).toEqual(['1', '2', '2.1', '2.2', '2.3', '3']);
    expect(rows[1]).toBe('1 Intro');
    // the name comes first: the count of the rows a folded row hides is drawn only where the name leaves room
    expect(await sceneTexts(page, 'song')).toEqual(expect.arrayContaining(['1-82', '71-82', '13-36']));
    // the first key only shows the selection: Enter on opening never plays
    await press(page, 'Enter');
    expect(await page.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'song'))).toBe(true);
    // Down to the intro, Right unfolds its phrases
    await press(page, 'ArrowDown');
    await press(page, 'ArrowRight');
    expect((await rowLabels(page)).slice(1, 4)).toEqual(['1 Intro', '1.1 First half', '1.2 Second half']);
    // a blank has no play button; Enter on the intro plays it alone
    expect(await sceneButton(page, 'song', 'Play Verse 1')).toBe(-1);
    await press(page, 'Enter');
    await waitForScene(page, 'practice');
    expect(await practising(page)).toEqual({ id: 'morning-song-intro', bars: 12 });
    expectNoErrors(errors);
  });

  test('ft_1_36.AC11 ft_1_36.AC20 a switch takes a part out of the song for this player and survives a reload; the last written part stays on; a label turns its parts at once', async ({ page }) => {
    const errors = await openGame(page);
    await openSongPage(page);
    // a first key shows the selection, then Down six times to the outro, Space takes it out
    await press(page, 'ArrowDown');
    for (let i = 0; i < 6; i++) await press(page, 'ArrowDown');
    await press(page, ' ');
    await expect.poll(() => partsOff(page)).toEqual(['outro']);
    // the intro is now the last written part on: its switch does nothing and says why
    for (let i = 0; i < 5; i++) await press(page, 'ArrowUp');
    await press(page, ' ');
    expect(await partsOff(page)).toEqual(['outro']);
    expect(await sceneTexts(page, 'song')).toContain('One part must stay on.');
    // the Verse label in the strip takes both verses out at once
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Verse 2/2'));
    await expect.poll(() => partsOff(page)).toEqual(['outro', 'verse-1', 'verse-2']);
    // the switches are this player's, kept across a reload
    await openGame(page);
    expect(await partsOff(page)).toEqual(['outro', 'verse-1', 'verse-2']);
    expectNoErrors(errors);
  });

  const setPartsOff = (page: Page, off: string[]) => page.evaluate(async (ids) => {
    await window.__game.registry.get('context').profiles.setSongPartsOff('morning-song', ids);
    (window.__game.scene.getScene('song') as unknown as { redraw(): void }).redraw();
  }, off);

  test('ft_1_36.AC9 ft_1_36.AC20 with a part off the song\'s stars are pale and say why when pressed; a label says how many of its parts are on, and gives a mixed choice back by a third press', async ({ page }) => {
    const errors = await openGame(page);
    await openSongPage(page);
    const paleStars = () => page.evaluate(() => (window.__game.scene.getScene('song') as unknown as { root: { list: { name: string; alpha: number }[] } }).root.list.filter((o) => o.name === 'starsWait' && o.alpha < 1).length);
    const label = (name: string) => sceneButton(page, 'song', name);
    expect(await paleStars()).toBe(0);
    // a blank that is off changes nothing of the stars: it is not written yet
    await setPartsOff(page, ['verse-1']);
    await expect.poll(() => label('Verse 1/2')).toBeGreaterThanOrEqual(0);
    expect(await paleStars()).toBe(0);
    await setPartsOff(page, ['verse-1', 'outro']);
    await expect.poll(paleStars).toBe(5);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/song-part-off.png` });
    await clickButton(page, 'song', await label('Stars need all parts on.'));
    await expect.poll(() => sceneTexts(page, 'song')).toContain('Stars need all parts on.');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/song-part-off-why.png` });
    await clickButton(page, 'song', await label('Verse 1/2'));
    await expect.poll(() => partsOff(page)).toEqual(['outro']);
    await clickButton(page, 'song', await label('Verse 2/2'));
    await expect.poll(async () => [...await partsOff(page)].sort()).toEqual(['outro', 'verse-1', 'verse-2']);
    await clickButton(page, 'song', await label('Verse 0/2'));
    await expect.poll(() => partsOff(page)).toEqual(['verse-1', 'outro']);
    // the verses' group off: none of them is in the song, and a press says why, also when the group is folded
    await setPartsOff(page, ['middle']);
    await expect.poll(() => label('Verse 0/2')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'song', await label('Verse 0/2'));
    await expect.poll(() => sceneTexts(page, 'song')).toContain('Its group is off.');
    expect(await partsOff(page)).toEqual(['middle']);
    expectNoErrors(errors);
  });

  test('ft_1_36.AC11 a part inside a group that is off shows an empty box and says so when pressed, its own switch kept for when the group is on again', async ({ page }) => {
    const errors = await openGame(page);
    await openSongPage(page);
    const box = (name: string) => page.evaluate((n) => {
      const scene = window.__game.scene.getScene('song') as unknown as { buttons: { options: { label: string; align?: string; inkBox?: boolean } }[] };
      // a row's switch is the ink box drawn just before its name
      const at = scene.buttons.findIndex((b) => b.options.align === 'left' && b.options.label === n);
      for (let i = at - 1; i >= 0; i--) if (scene.buttons[i]!.options.inkBox) return scene.buttons[i]!.options.label;
      return null;
    }, name);
    // the second part is the group of the verses and the chorus: Space takes it out
    await press(page, 'ArrowDown');
    await press(page, 'ArrowDown');
    await press(page, 'ArrowDown');
    await press(page, ' ');
    await expect.poll(() => partsOff(page)).toEqual(['middle']);
    expect(await box('2.2 Chorus')).toBe('Off with its group');
    // a press on a part inside it says why and changes nothing
    await press(page, 'ArrowDown');
    await press(page, 'ArrowDown');
    await press(page, ' ');
    expect(await sceneTexts(page, 'song')).toContain('Its group is off.');
    expect(await partsOff(page)).toEqual(['middle']);
    // the group on again: its parts are ticked as before
    await press(page, 'ArrowUp');
    await press(page, 'ArrowUp');
    await press(page, ' ');
    await expect.poll(() => partsOff(page)).toEqual([]);
    expect(await box('2.2 Chorus')).toBe('In the song');
    expectNoErrors(errors);
  });

  test('ft_1_36.AC7 Page Down turns the song page even after a key the rows do not take has shown the focus ring', async ({ page }) => {
    const errors = await openGame(page);
    await openSongPage(page);
    const songPage = () => page.evaluate(() => (window.__game.scene.getScene('song') as unknown as { page: number }).page);
    // the intro unfolded, so the rows take two pages; Down to the first verse, a blank with nothing to fold: Left goes to the focus ring
    await press(page, 'ArrowDown');
    await press(page, 'ArrowDown');
    await press(page, 'ArrowRight');
    expect(await page.evaluate(() => (window.__game.scene.getScene('song') as unknown as { items: unknown[]; perPage: number }).items.length > (window.__game.scene.getScene('song') as unknown as { perPage: number }).perPage)).toBe(true);
    for (let i = 0; i < 4; i++) await press(page, 'ArrowDown');
    await press(page, 'ArrowLeft');
    expect(await page.evaluate(() => window.__game.scene.getScene('song').focusedButton !== null)).toBe(true);
    await press(page, 'PageDown');
    await expect.poll(songPage).toBe(1);
    await press(page, 'PageUp');
    await expect.poll(songPage).toBe(0);
    expectNoErrors(errors);
  });

  test('ft_1_36.AC9 ft_1_36.AC12 the whole song names its parts and folds its blanks on the staff; a play with a part off is kept apart; Back returns to the song page', async ({ page }) => {
    const errors = await openGame(page);
    await openSongPage(page);
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Play Made-up Morning'));
    await waitForScene(page, 'practice');
    expect(await staffWords(page)).toEqual(['Intro', 'Outro', 'Verses and chorus 13-70 …']);
    expect((await practising(page)).id).toBe('song:morning-song');
    // Back leads to the song page the play started from, not the piece book
    await page.keyboard.press('Escape');
    await waitForScene(page, 'song');
    // with the outro off the whole song is another chart, so its passes never count as the song's best
    for (let i = 0; i < 7; i++) await press(page, 'ArrowDown');
    await press(page, ' ');
    await expect.poll(() => partsOff(page)).toEqual(['outro']);
    // the title chooses the whole song again, and its row has the play button
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Made-up Morning'));
    await expect.poll(() => sceneButton(page, 'song', 'Play Made-up Morning')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Play Made-up Morning'));
    await waitForScene(page, 'practice');
    const some = await practising(page);
    expect(some.bars).toBe(12);
    expect(some.id).not.toBe('song:morning-song');
    expect(await staffWords(page)).toContain('Outro 71-82 ✗');
    expectNoErrors(errors);
  });

  test('ft_1_36.AC9 the whole Fantaisie-Impromptu opens, plays and closes without making a text for every note or drawing every line each frame', async ({ page }) => {
    // it froze the game on opening and on Back: four texts were made for each of its 2,000 notes, each its own canvas
    const errors = await openGame(page);
    await openSongPage(page, 'Fantaisie-Impromptu');
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Play Fantaisie-Impromptu'));
    await waitForScene(page, 'practice');
    const counts = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice') as unknown as { chart: { notes: unknown[] }; children: { list: { type: string }[] } };
      return { notes: scene.chart.notes.length, texts: scene.children.list.filter((o) => o.type === 'Text').length };
    });
    expect(counts.notes).toBeGreaterThan(2000);
    expect(counts.texts).toBeLessThan(counts.notes / 4);
    // its strip of lines draws those near the window, not all of them every frame (it ran at 15 frames a second)
    const drawing = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice') as unknown as { children: { list: { type: string; commandBuffer?: unknown[] }[] }; playSession: { staffView: { layout: { systems: unknown[] }; strip: { max: number; jumpTo(y: number): void } | null; drawn: { first: number; last: number } | null } } };
      const view = scene.playSession.staffView;
      return { lines: view.layout.systems.length, drawn: view.drawn, commands: scene.children.list.reduce((sum, o) => sum + (o.type === 'Graphics' ? o.commandBuffer!.length : 0), 0) };
    });
    const atStart = await drawing();
    expect(atStart.lines).toBeGreaterThan(100);
    expect(atStart.commands).toBeLessThan(120_000);
    // scrolled to the end, the last lines are drawn in their turn
    await page.evaluate(() => {
      const view = (window.__game.scene.getScene('practice') as unknown as { playSession: { staffView: { strip: { max: number; jumpTo(y: number): void } } } }).playSession.staffView;
      view.strip.jumpTo(view.strip.max);
    });
    const atEnd = await drawing();
    expect(atEnd.drawn!.last).toBe(atEnd.lines - 1);
    expect(atEnd.commands).toBeLessThan(120_000);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'song');
    expectNoErrors(errors);
  });

  test('core_01.AC8 Tempo score numbers stand over the notes of the lines a long strip scrolls to', async ({ page }) => {
    // a strip draws only the lines near its window: the numbers of lines drawn after a scroll stayed hidden
    const errors = await openGame(page);
    await openSongPage(page, 'Fantaisie-Impromptu');
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Play Fantaisie-Impromptu'));
    await waitForScene(page, 'practice');
    const lastLine = await page.evaluate(() => {
      type Note = { index: number; system: number };
      const view = (window.__game.scene.getScene('practice') as unknown as { playSession: { staffView: {
        layout: { notes: Note[]; systems: unknown[] }; strip: { max: number; jumpTo(y: number): void };
        applyTimings(progress: string[], timings: unknown[], view: string): void; scoreTexts: { peek(slot: number): { visible: boolean; text: string } | undefined };
      } } }).playSession.staffView;
      const count = Math.max(...view.layout.notes.map((n) => n.index)) + 1;
      view.applyTimings(Array.from({ length: count }, () => 'correct'), Array.from({ length: count }, () => ({ errorMs: 0, verdict: 'on-time', score: 97 })), 'number');
      view.strip.jumpTo(view.strip.max);
      const line = view.layout.systems.length - 1;
      return view.layout.notes.flatMap((n, slot) => (n.system === line ? [view.scoreTexts.peek(slot)] : [])).map((t) => (t?.visible ? t.text : ''));
    });
    expect(lastLine.length).toBeGreaterThan(0);
    expect(lastLine.every((t) => t === '97')).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_36.AC10 the song map shows the parts by their bars, frames the bars in sight and lights the part being played; a press moves the staff without starting play', async ({ page }) => {
    const errors = await openGame(page);
    await openSongPage(page);
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Play Made-up Morning'));
    await waitForScene(page, 'practice');
    const map = await songMap(page);
    expect(map.names).toEqual(['Intro', 'Verse 1', 'Chorus', 'Verse 2', 'Outro']);
    // a 24-bar verse is wider than the 12-bar intro; no block is narrower than the minimum
    expect(map.widths[1]!).toBeGreaterThan(map.widths[0]!);
    expect(Math.min(...map.widths)).toBeGreaterThanOrEqual(16);
    expect(map.lit).toEqual(['Intro']);
    expect(map.framed).toBe(true);
    expect(map.page).toBe(0);
    // the outro's block moves the staff to the outro; the intro is still the part to play
    await clickButton(page, 'practice', await sceneButton(page, 'practice', 'Outro'));
    const turned = await songMap(page);
    expect(turned.page).toBeGreaterThan(0);
    expect(turned.lit).toEqual(['Intro']);
    expect(turned.framed).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_36.AC10 a song of many parts writes a name on its map block only where it fits on one line, and keeps it as the block\'s tooltip', async ({ page }) => {
    const errors = await openGame(page);
    await clickButton(page, 'menu', await bookTool(page, 'Songs'));
    await waitForScene(page, 'songs');
    await clickButton(page, 'songs', await songsButton(page, 'Ständchen'));
    await waitForScene(page, 'song');
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Play Ständchen'));
    await waitForScene(page, 'practice');
    const blocks = await page.evaluate(() => {
      const drawn = (window.__game.scene.getScene('practice') as unknown as {
        mapDrawn: { blocks: { id: string; name: string; w: number }[]; buttons: Map<string, { label: { visible: boolean; width: number }; options: { tooltip?: string } }> };
      }).mapDrawn;
      return drawn.blocks.map((b) => {
        const button = drawn.buttons.get(b.id)!;
        return { name: b.name, w: b.w, shown: button.label.visible, width: button.label.width, tooltip: button.options.tooltip ?? null };
      });
    });
    expect(blocks.length).toBeGreaterThan(10);
    // a name too long for its block is not wrapped over the map: it is left off and kept for the pointer
    expect(blocks.some((b) => !b.shown)).toBe(true);
    for (const b of blocks) {
      if (b.shown) expect(b.width, b.name).toBeLessThanOrEqual(b.w);
      else expect(b.tooltip).toBe(b.name);
    }
    expectNoErrors(errors);
  });

  test('ft_1_36.AC6 the library files a song by its title, never its pieces, and turns it off as one; the songs list then leaves it out; its stars open its info card', async ({ page }) => {
    const errors = await openGame(page);
    // the info card from the songs list, closed by Escape back to the list
    await clickButton(page, 'menu', await bookTool(page, 'Songs'));
    await waitForScene(page, 'songs');
    await songsButton(page, 'Made-up Morning');
    await pressSongStars(page, 'morning-song');
    await waitForScene(page, 'results');
    await expect.poll(() => sceneTexts(page, 'results')).toContain('Close');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'songs');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'menu');
    // the library: one card for the song, none for its pieces
    await clickButton(page, 'menu', await menuButton(page, 'Settings'));
    await waitForScene(page, 'settings');
    await clickButton(page, 'settings', await sceneButton(page, 'settings', 'Choose pieces'));
    await waitForScene(page, 'pieces');
    const drawerOf = (title: string) => page.evaluate((x) => (window.__game.scene.getScene('pieces') as unknown as { drawerOf(t: string): { label: string } | null }).drawerOf(x), title);
    expect(await drawerOf('Made-up Morning: Intro')).toBeNull();
    const drawer = await drawerOf('Made-up Morning');
    expect(drawer).not.toBeNull();
    // the drawer may be on a later page of the cabinet
    for (let turn = 0; turn < 200 && !(await sceneTexts(page, 'pieces')).includes(drawer!.label); turn++) {
      await clickButton(page, 'pieces', await sceneButton(page, 'pieces', 'Next'));
    }
    await clickButton(page, 'pieces', await sceneButton(page, 'pieces', drawer!.label));
    await clickButton(page, 'pieces', await sceneButton(page, 'pieces', 'Made-up Morning'));
    await expect.poll(() => page.evaluate(() => [...window.__game.registry.get('context').profiles.hiddenPieces] as string[])).toContain('song:morning-song');
    // the songs list no longer shows it
    await page.evaluate(() => { window.__game.scene.stop('pieces'); window.__game.scene.start('songs'); });
    await waitForScene(page, 'songs');
    // the other songs stay (the classics); the one turned off is gone
    expect(await sceneTexts(page, 'songs')).not.toContain('Made-up Morning');
    // with every song off, the list says so
    await page.evaluate(async () => {
      const context = window.__game.registry.get('context');
      for (const song of context.songs.list() as { id: string }[]) await context.profiles.setPieceOn(`song:${song.id}`, false);
      (window.__game.scene.getScene('songs') as unknown as { scene: { restart(): void } }).scene.restart();
    });
    await expect.poll(() => sceneTexts(page, 'songs')).toContain('All songs are off. Turn some on in All pieces.');
    expectNoErrors(errors);
  });

  test('ft_1_36.AC11 a player\'s first song page says once what a tick does, until a switch is pressed, and never again after a reload', async ({ page }) => {
    const errors = await openGame(page);
    await openSongPage(page);
    expect(await sceneTexts(page, 'song')).toContain('Ticked parts are played.');
    // a press on a switch: the hint has done its work and goes
    await clickButton(page, 'song', await sceneButton(page, 'song', 'In the song'));
    await expect.poll(() => sceneTexts(page, 'song')).not.toContain('Ticked parts are played.');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'songs');
    await clickButton(page, 'songs', await songsButton(page, 'Made-up Morning'));
    await waitForScene(page, 'song');
    expect(await sceneTexts(page, 'song')).not.toContain('Ticked parts are played.');
    // told is kept: after a reload the hint does not come back
    await openGame(page);
    await openSongPage(page);
    expect(await sceneTexts(page, 'song')).not.toContain('Ticked parts are played.');
    expectNoErrors(errors);
  });

  test('ft_1_36.AC14 a new song takes its title and one blank; rows are added, moved, renamed and removed through the bubble, each undoable, and kept after a reload', async ({ page }) => {
    const errors = await openGame(page);
    await clickButton(page, 'menu', await bookTool(page, 'Songs'));
    await waitForScene(page, 'songs');
    await clickButton(page, 'songs', await sceneButton(page, 'songs', '+ New song'));
    await expect(page.locator('#text-field')).toBeFocused();
    await page.keyboard.type('Evening Tune');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'song');
    await expect.poll(() => rowLabels(page)).toEqual(['Evening Tune', '1 Part 1']);
    // a group after the first part, holding a new blank
    await clickButton(page, 'song', await sceneButton(page, 'song', '1 Part 1'));
    await pressInBubble(page, 'song', 'Add');
    await clickButton(page, 'song', await sceneButton(page, 'song', 'New group'));
    await expect.poll(() => rowLabels(page)).toEqual(['Evening Tune', '1 Part 1', '2 Group 1', '2.1 Part 2']);
    // out of its group, then back by Undo
    await clickButton(page, 'song', await sceneButton(page, 'song', '2.1 Part 2'));
    await pressInBubble(page, 'song', 'Move');
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Out of group'));
    await expect.poll(() => rowLabels(page)).toEqual(['Evening Tune', '1 Part 1', '2 Group 1', '3 Part 2']);
    await page.keyboard.press('Control+z');
    await expect.poll(() => rowLabels(page)).toEqual(['Evening Tune', '1 Part 1', '2 Group 1', '2.1 Part 2']);
    // a name typed in the row's field
    await clickButton(page, 'song', await sceneButton(page, 'song', '1 Part 1'));
    await pressInBubble(page, 'song', 'Name');
    await expect(page.locator('#text-field')).toBeFocused();
    await page.keyboard.press('Control+a');
    await page.keyboard.type('Verse');
    await page.keyboard.press('Enter');
    await expect.poll(() => rowLabels(page)).toEqual(['Evening Tune', '1 Verse', '2 Group 1', '2.1 Part 2']);
    // removed at once, and said
    await clickButton(page, 'song', await sceneButton(page, 'song', '2 Group 1'));
    await pressInBubble(page, 'song', 'Remove');
    await expect.poll(() => rowLabels(page)).toEqual(['Evening Tune', '1 Verse']);
    expect(await sceneTexts(page, 'song')).toContain('Removed Group 1.');
    // kept on this device
    await openGame(page);
    await clickButton(page, 'menu', await bookTool(page, 'Songs'));
    await waitForScene(page, 'songs');
    await clickButton(page, 'songs', await songsButton(page, 'Evening Tune'));
    await waitForScene(page, 'song');
    await expect.poll(() => rowLabels(page)).toEqual(['Evening Tune', '1 Verse']);
    expectNoErrors(errors);
  });

  test('ft_1_36.AC22 every row of the song page answers its own press on every page, none under the door or the gear', async ({ page }) => {
    const errors = await openGame(page);
    await clickButton(page, 'menu', await bookTool(page, 'Songs'));
    await waitForScene(page, 'songs');
    await clickButton(page, 'songs', await sceneButton(page, 'songs', '+ New song'));
    await page.keyboard.type('Long Song');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'song');
    for (let i = 0; i < 9; i++) {
      await clickButton(page, 'song', await sceneButton(page, 'song', 'Long Song'));
      await pressInBubble(page, 'song', 'Add');
      await clickButton(page, 'song', await lastButton(page, 'song', 'New part'));
    }
    await expect.poll(async () => (await rowLabels(page)).length).toBeGreaterThan(4);
    // no row's button reaches under a corner, on any page
    const overlaps = () => page.evaluate(() => {
      type Box = { x: number; y: number; width: number; height: number };
      type Button = { rect: Box; options: { label: string } };
      const scene = window.__game.scene.getScene('song') as unknown as { toolbarButtons: { back: Button | null; settings: Button | null }; buttons: Button[] };
      const meet = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      const own = [scene.toolbarButtons.back, scene.toolbarButtons.settings].filter((b): b is Button => b !== null);
      const corners = own.map((c) => c.rect);
      return scene.buttons.filter((b) => !own.includes(b) && corners.some((c) => meet(c, b.rect))).map((b) => b.options.label);
    });
    expect(await overlaps()).toEqual([]);
    // the right page's first row: its pen writes that part, never opens the settings
    const pens = await page.evaluate(() => (window.__game.scene.getScene('song').buttons as { options: { label: string } }[]).flatMap((b, i) => (b.options.label.startsWith('Write ') ? [i] : [])));
    const firstOnRight = await page.evaluate((list) => {
      const buttons = window.__game.scene.getScene('song').buttons as { rect: { x: number; y: number } }[];
      const right = list.filter((i) => buttons[i]!.rect.x > 160);
      return right.reduce((best, i) => (buttons[i]!.rect.y < buttons[best]!.rect.y ? i : best), right[0]!);
    }, pens);
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Next'));
    expect(await overlaps()).toEqual([]);
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Previous'));
    await clickButton(page, 'song', firstOnRight);
    await waitForScene(page, 'editor');
    expect(await activeScenes(page)).not.toContain('settings');
    expectNoErrors(errors);
  });

  test('ft_1_36.AC23 Add on a group offers a part after it and one inside it, a row inside a group a part after its group; a name cut short is whole in its tooltip', async ({ page }) => {
    const errors = await openGame(page);
    await clickButton(page, 'menu', await bookTool(page, 'Songs'));
    await waitForScene(page, 'songs');
    await clickButton(page, 'songs', await sceneButton(page, 'songs', '+ New song'));
    await page.keyboard.type('Beside Song');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'song');
    await clickButton(page, 'song', await sceneButton(page, 'song', '1 Part 1'));
    await pressInBubble(page, 'song', 'Add');
    await clickButton(page, 'song', await lastButton(page, 'song', 'New group'));
    await expect.poll(() => rowLabels(page)).toEqual(['Beside Song', '1 Part 1', '2 Group 1', '2.1 Part 2']);
    // on the group: after it and inside it, named apart
    await clickButton(page, 'song', await sceneButton(page, 'song', '2 Group 1'));
    await pressInBubble(page, 'song', 'Add');
    expect(await lastButton(page, 'song', 'Part after')).toBeGreaterThanOrEqual(0);
    expect(await lastButton(page, 'song', 'Part inside')).toBeGreaterThanOrEqual(0);
    await page.keyboard.press('Escape');
    // on a part inside the group: a part beside the group, after it
    await clickButton(page, 'song', await sceneButton(page, 'song', '2.1 Part 2'));
    await pressInBubble(page, 'song', 'Add');
    await clickButton(page, 'song', await lastButton(page, 'song', 'Part after Group 1'));
    await expect.poll(() => rowLabels(page)).toEqual(['Beside Song', '1 Part 1', '2 Group 1', '2.1 Part 2', '3 Part 3']);
    // a long name is cut on its row and whole in the tooltip
    await clickButton(page, 'song', await sceneButton(page, 'song', '2.1 Part 2'));
    await pressInBubble(page, 'song', 'Name');
    await expect(page.locator('#text-field')).toBeFocused();
    await page.keyboard.press('Control+a');
    await page.keyboard.type('The second half of the long first verse');
    await page.keyboard.press('Enter');
    const row = () => page.evaluate(() => (window.__game.scene.getScene('song').buttons as { options: { label: string; tooltip?: string } }[])
      .map((b) => b.options).find((o) => o.label.startsWith('2.1 ')));
    await expect.poll(async () => (await row())?.tooltip).toBe('2.1 The second half of the long first verse');
    expect((await row())?.label).not.toBe('2.1 The second half of the long first verse');
    expectNoErrors(errors);
  });

  test('ft_1_36.AC1 ft_1_36.AC7 a fifth level of groups is greyed, new rows never repeat a name, and a press on a row gives the keys back to the rows', async ({ page }) => {
    const errors = await openGame(page);
    await clickButton(page, 'menu', await bookTool(page, 'Songs'));
    await waitForScene(page, 'songs');
    await clickButton(page, 'songs', await sceneButton(page, 'songs', '+ New song'));
    await expect(page.locator('#text-field')).toBeFocused();
    await page.keyboard.type('Deep Song');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'song');
    await expect.poll(() => rowLabels(page)).toEqual(['Deep Song', '1 Part 1']);
    const nodeCount = () => page.evaluate(() => {
      let n = 0;
      const walk = (nodes: { nodes?: unknown[] }[]) => nodes.forEach((node) => { n++; if (node.nodes) walk(node.nodes as never); });
      walk((window.__game.registry.get('context').ownSongs.list()[0] as { nodes: never }).nodes);
      return n;
    });
    const rowButtons = () => page.evaluate(() => (window.__game.scene.getScene('song').buttons as { options: { align?: string } }[]).flatMap((b, i) => (b.options.align === 'left' ? [i] : [])));
    // each new group goes after the deepest part, so it stands one level deeper than the last
    for (let level = 1; level <= 4; level++) {
      const rows = await rowButtons();
      await clickButton(page, 'song', rows[rows.length - 1]!);
      await pressInBubble(page, 'song', 'Add');
      await clickButton(page, 'song', await lastButton(page, 'song', 'New group'));
      await expect.poll(nodeCount).toBe(1 + 2 * level);
    }
    // the deepest part stands on the next page now
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Next'));
    await expect.poll(async () => (await rowLabels(page)).some((l) => l.startsWith('2.2.2.2.1'))).toBe(true);
    const rows = await rowButtons();
    await clickButton(page, 'song', rows[rows.length - 1]!);
    await pressInBubble(page, 'song', 'Add');
    const fifth = await lastButton(page, 'song', 'New group');
    expect(await page.evaluate((i) => (window.__game.scene.getScene('song').buttons[i] as { disabled: boolean }).disabled, fifth)).toBe(true);
    await page.keyboard.press('Escape');
    const names = await page.evaluate(() => {
      const song = window.__game.registry.get('context').ownSongs.list()[0] as { nodes: unknown[] };
      const out: string[] = [];
      const walk = (nodes: { name?: string; nodes?: unknown[] }[]) => nodes.forEach((n) => { out.push(n.name ?? ''); if (n.nodes) walk(n.nodes as never); });
      walk(song.nodes as never);
      return out;
    });
    expect(new Set(names).size).toBe(names.length);
    // the bubble's keys put the focus ring on; a press on a row gives Up and Down back to the rows
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Previous'));
    await clickButton(page, 'song', await sceneButton(page, 'song', '1 Part 1'));
    const selected = () => page.evaluate(() => (window.__game.scene.getScene('song') as unknown as { selected: string | null }).selected);
    expect(await selected()).toBe('part-1');
    await press(page, 'ArrowDown');
    await press(page, 'ArrowDown');
    expect(await selected()).not.toBe('part-1');
    expectNoErrors(errors);
  });

  test('ft_1_36.AC14 ft_1_36.AC15 a part takes its own tempo and follows the song again; a blank is written in the piece maker and takes its place', async ({ page }) => {
    const errors = await openGame(page);
    await clickButton(page, 'menu', await bookTool(page, 'Songs'));
    await waitForScene(page, 'songs');
    await clickButton(page, 'songs', await sceneButton(page, 'songs', '+ New song'));
    await expect(page.locator('#text-field')).toBeFocused();
    await page.keyboard.type('Evening Tune');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'song');
    const node = () => page.evaluate(() => {
      const song = window.__game.registry.get('context').ownSongs.list()[0] as { bpm: number; nodes: { kind: string; bpm?: number; piece?: string }[] };
      return { song: song.bpm, ...song.nodes[0]! };
    });
    // the part's own tempo, then Follow the song clears it
    await clickButton(page, 'song', await sceneButton(page, 'song', '1 Part 1'));
    await pressInBubble(page, 'song', 'Tempo');
    await clickButton(page, 'song', await sceneButton(page, 'song', '♩100'));
    await expect.poll(async () => (await node()).bpm).toBe(100);
    await pressInBubble(page, 'song', 'Tempo');
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Follow the song'));
    await expect.poll(async () => (await node()).bpm).toBeUndefined();
    // the song's own tempo, with no row selected: the part follows it
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Evening Tune'));
    await pressInBubble(page, 'song', 'Tempo');
    await clickButton(page, 'song', await sceneButton(page, 'song', '♩90'));
    await expect.poll(async () => (await node()).song).toBe(90);
    // the blank's pen opens the piece maker with its bars and the tempo it takes
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Write Part 1'));
    await waitForScene(page, 'editor');
    const made = await page.evaluate(() => {
      const piece = window.__game.scene.getScene('editor').history.present as { title: string; bars: number };
      return { title: piece.title, bars: piece.bars };
    });
    expect(made).toEqual({ title: 'Evening Tune: Part 1', bars: 8 });
    // left with nothing saved: the blank stays a blank, and Back returns to the song page
    await clickToolbar(page, 'back');
    await waitForScene(page, 'song');
    expect((await node()).kind).toBe('blank');
    await clickButton(page, 'song', await sceneButton(page, 'song', 'Write Part 1'));
    await waitForScene(page, 'editor');
    // a note, saved: the blank becomes the piece, and Back returns to the song page
    const point = await page.evaluate(() => {
      const at = window.__game.scene.getScene('editor').pointForNote({ hand: 'RH', octave: 4, bar: 0, start: 0, step: 'C' }) as { x: number; y: number };
      const canvas = document.querySelector('canvas')!;
      const rect = canvas.getBoundingClientRect();
      return { x: rect.left + (at.x / canvas.width) * rect.width, y: rect.top + (at.y / canvas.height) * rect.height };
    });
    await page.mouse.click(point.x, point.y, { button: 'middle' });
    let save = await lastButton(page, 'editor', 'Save');
    if (save < 0 && (await openBubbleFromMore(page, 'editor'))) save = await lastButton(page, 'editor', 'Save');
    await clickButton(page, 'editor', save);
    await expect.poll(async () => (await node()).kind).toBe('piece');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'song');
    await expect.poll(() => rowLabels(page)).toEqual(['Evening Tune', '1 Part 1']);
    await clickButton(page, 'song', await sceneButton(page, 'song', '1 Part 1'));
    await expect.poll(() => sceneButton(page, 'song', 'Play Part 1')).toBeGreaterThanOrEqual(0);
    expectNoErrors(errors);
  });

  test('ft_1_36.AC21 saving a new piece asks where it goes: into an own song at a picked place, in a new group, or on its own and added later from the song page', async ({ page }) => {
    const errors = await openGame(page);
    await clickButton(page, 'menu', await bookTool(page, 'Songs'));
    await waitForScene(page, 'songs');
    await clickButton(page, 'songs', await sceneButton(page, 'songs', '+ New song'));
    await expect(page.locator('#text-field')).toBeFocused();
    await page.keyboard.type('Evening Tune');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'song');
    // own pieces standing in a song (the bundled songs' pieces left out)
    const inSongs = () => page.evaluate(() => {
      const context = window.__game.registry.get('context');
      const ids = context.songs.pieceIds() as Set<string>;
      return (context.ownPieces.list() as { id: string }[]).filter((r) => ids.has(r.id)).length;
    });
    /** Writes a piece with one note in the piece maker and presses Save. */
    const writeAndSave = async (title: string) => {
      await waitForScene(page, 'editor');
      await page.fill('#editor-title', title);
      const point = await page.evaluate(() => {
        const at = window.__game.scene.getScene('editor').pointForNote({ hand: 'RH', octave: 4, bar: 0, start: 0, step: 'C' }) as { x: number; y: number };
        const canvas = document.querySelector('canvas')!;
        const rect = canvas.getBoundingClientRect();
        return { x: rect.left + (at.x / canvas.width) * rect.width, y: rect.top + (at.y / canvas.height) * rect.height };
      });
      await page.mouse.click(point.x, point.y, { button: 'middle' });
      let save = await lastButton(page, 'editor', 'Save');
      if (save < 0 && (await openBubbleFromMore(page, 'editor'))) save = await lastButton(page, 'editor', 'Save');
      await clickButton(page, 'editor', save);
    };
    // from the piece book's piece maker: Save asks, the song page asks the place, a new group is made on the way
    await page.evaluate(() => {
      window.__game.scene.stop('song');
      window.__game.scene.start('editor', {});
    });
    await writeAndSave('Bells');
    await expect.poll(() => lastButton(page, 'editor', 'Into Evening Tune')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'editor', await lastButton(page, 'editor', 'Into Evening Tune'));
    await waitForScene(page, 'song');
    expect(await sceneTexts(page, 'song')).toContain('Pick where Bells goes.');
    await clickButton(page, 'song', await sceneButton(page, 'song', '1 Part 1'));
    await clickButton(page, 'song', await lastButton(page, 'song', 'In a new group'));
    // the piece maker has it again; Back returns to the song page, the piece in its new group
    await waitForScene(page, 'editor');
    expect(await inSongs()).toBe(1);
    await clickToolbar(page, 'back');
    await waitForScene(page, 'song');
    await expect.poll(() => rowLabels(page)).toEqual(['Evening Tune', '1 Part 1', '2 Group 1', '2.1 Bells']);
    // a piece saved on its own is added from the song page's Add, as a piece of mine
    await page.evaluate(() => {
      window.__game.scene.stop('song');
      window.__game.scene.start('editor', {});
    });
    await writeAndSave('Drums');
    await clickButton(page, 'editor', await lastButton(page, 'editor', 'On its own'));
    await expect.poll(() => page.evaluate(() => (window.__game.registry.get('context').ownPieces.list() as unknown[]).length)).toBe(2);
    expect(await inSongs()).toBe(1);
    await page.evaluate(() => {
      window.__game.scene.stop('editor');
      window.__game.scene.start('song', { songId: window.__game.registry.get('context').ownSongs.list()[0].id });
    });
    await waitForScene(page, 'song');
    await clickButton(page, 'song', await sceneButton(page, 'song', '1 Part 1'));
    await pressInBubble(page, 'song', 'Add');
    await expect.poll(() => lastButton(page, 'song', 'A piece of mine')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'song', await lastButton(page, 'song', 'A piece of mine'));
    await expect.poll(() => lastButton(page, 'song', 'Drums')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'song', await lastButton(page, 'song', 'Drums'));
    await expect.poll(() => rowLabels(page)).toEqual(['Evening Tune', '1 Part 1', '2 Drums', '3 Group 1', '3.1 Bells']);
    expect(await inSongs()).toBe(2);
    // removed from the song, it stands on its own again
    await pressInBubble(page, 'song', 'Remove');
    await expect.poll(() => rowLabels(page)).toEqual(['Evening Tune', '1 Part 1', '2 Group 1', '2.1 Bells']);
    expect(await inSongs()).toBe(1);
    // a new piece from the song page's Add is saved straight to its place, with no question
    await clickButton(page, 'song', await sceneButton(page, 'song', '1 Part 1'));
    await pressInBubble(page, 'song', 'Add');
    // the Add choices come a frame or more after the press: on a slow machine they are not there yet
    await expect.poll(() => lastButton(page, 'song', 'New piece')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'song', await lastButton(page, 'song', 'New piece'));
    await writeAndSave('Flute');
    await expect.poll(() => inSongs()).toBe(2);
    await clickToolbar(page, 'back');
    await waitForScene(page, 'song');
    await expect.poll(() => rowLabels(page)).toEqual(['Evening Tune', '1 Part 1', '2 Flute', '3 Group 1', '3.1 Bells']);
    expectNoErrors(errors);
  });

  test('ft_1_36.AC21 choices opened while a notice shows stay open when the notice ends', async ({ page }) => {
    const errors = await openGame(page);
    await page.evaluate(async () => {
      const own = window.__game.registry.get('context').ownSongs as { create(title: string, blank: string): Promise<{ id: string }> };
      const { id } = await own.create('Evening Tune', 'Part 1');
      window.__game.scene.stop('menu');
      window.__game.scene.start('song', { songId: id });
    });
    await waitForScene(page, 'song');
    const notice = () => page.evaluate(() => (window.__game.scene.getScene('song') as unknown as { notice: string | null }).notice);
    // the scene's clock stands still, so the notice is still up when the choices open, however slow the machine
    const clock = (paused: boolean) => page.evaluate((p) => { window.__game.scene.getScene('song').time.paused = p; }, paused);
    await clickButton(page, 'song', await sceneButton(page, 'song', '1 Part 1'));
    await clock(true);
    await pressInBubble(page, 'song', 'Remove'); // the only row stays, and the page says why
    await expect.poll(notice).not.toBeNull();
    await pressInBubble(page, 'song', 'Add');
    await expect.poll(() => lastButton(page, 'song', 'New piece')).toBeGreaterThanOrEqual(0);
    expect(await notice()).not.toBeNull();
    await clock(false);
    await expect.poll(notice).toBeNull();
    const frame = await page.evaluate(() => window.__game.loop.frame);
    await page.waitForFunction((f) => window.__game.loop.frame >= f + 3, frame);
    expect(await lastButton(page, 'song', 'New piece')).toBeGreaterThanOrEqual(0);
    expectNoErrors(errors);
  });

  test('ft_1_36.AC24 Save asks where among many own songs in title order, six a page with < and >, all on the screen', async ({ page }) => {
    const errors = await openGame(page);
    await page.evaluate(async () => {
      const own = window.__game.registry.get('context').ownSongs as { create(title: string, blank: string): Promise<unknown> };
      for (const n of [10, 2, 12, 1, 11, 3, 4, 5, 6, 7, 8, 9]) await own.create(`Song ${n}`, 'Verse');
      window.__game.scene.stop('menu');
      window.__game.scene.start('editor', {});
    });
    await waitForScene(page, 'editor');
    await page.fill('#editor-title', 'Bells');
    const point = await page.evaluate(() => {
      const at = window.__game.scene.getScene('editor').pointForNote({ hand: 'RH', octave: 4, bar: 0, start: 0, step: 'C' }) as { x: number; y: number };
      const canvas = document.querySelector('canvas')!;
      const rect = canvas.getBoundingClientRect();
      return { x: rect.left + (at.x / canvas.width) * rect.width, y: rect.top + (at.y / canvas.height) * rect.height };
    });
    await page.mouse.click(point.x, point.y, { button: 'middle' });
    let save = await lastButton(page, 'editor', 'Save');
    if (save < 0 && (await openBubbleFromMore(page, 'editor'))) save = await lastButton(page, 'editor', 'Save');
    await clickButton(page, 'editor', save);
    /** The open where-list: its labels, whether each is greyed, and whether every choice is inside the canvas. */
    const where = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('editor') as unknown as { menu: { buttons: { disabled: boolean; options: { label: string }; screenCenter(): { x: number; y: number } }[] } | null };
      const canvas = document.querySelector('canvas')!;
      const buttons = scene.menu?.buttons ?? [];
      return {
        labels: buttons.map((b) => b.options.label + (b.disabled ? ' (off)' : '')),
        inside: buttons.every((b) => { const c = b.screenCenter(); return c.y > 0 && c.y < canvas.height; }),
      };
    });
    await expect.poll(async () => (await where()).labels).toEqual(['On its own', 'Into Song 1', 'Into Song 2', 'Into Song 3', 'Into Song 4', 'Into Song 5', 'Into Song 6', '< (off)', '>']);
    expect((await where()).inside).toBe(true);
    await clickButton(page, 'editor', await lastButton(page, 'editor', '>'));
    await expect.poll(async () => (await where()).labels).toEqual(['On its own', 'Into Song 7', 'Into Song 8', 'Into Song 9', 'Into Song 10', 'Into Song 11', 'Into Song 12', '<', '> (off)']);
    expect((await where()).inside).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_36.AC12 the song\'s stats from the songs list go back to the songs list, also by way of its learning page', async ({ page }) => {
    const errors = await openGame(page);
    await clickButton(page, 'menu', await bookTool(page, 'Songs'));
    await waitForScene(page, 'songs');
    await songsButton(page, 'Made-up Morning');
    await pressSongStars(page, 'morning-song');
    await waitForScene(page, 'results');
    expect(await sceneButton(page, 'results', 'Back to the songs')).toBeGreaterThanOrEqual(0);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'songs');
    expectNoErrors(errors);
  });

  test('ft_1_36.AC19 a song is learned with Kiur piece by piece, each leading on to the next, then whole, and its page shows how far it is', async ({ page }) => {
    // two pieces and the whole song are played to their end
    test.slow();
    const errors = await openGame(page, '?device=virtual&learn=1');
    const shot = async (name: string) => { if (process.env.SONG_SHOTS) await page.screenshot({ path: `${process.env.SONG_SHOTS}/${name}.png` }); };
    const page_ = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('song');
      return { selected: scene.selected as string | null, play: (scene.buttons as { options: { label: string } }[]).map((b) => b.options.label).filter((l) => l.startsWith('Learn ')) };
    });
    const learned = (scene: string) => page.evaluate((key) => (window.__game.scene.getScene(key).root.list as { name: string; text?: string }[]).filter((o) => o.name === 'songLearned').map((o) => o.text), scene);
    const clefs = () => page.evaluate(() => (window.__game.scene.getScene('song').root.list as { name: string }[]).filter((o) => o.name.startsWith('clefPrize')).map((o) => o.name.slice(10)));
    /** Plays the last run that learns what is on the practice screen, and goes on with a press. */
    const learnToEnd = async () => {
      await waitForScene(page, 'practice');
      const notes = await page.evaluate(async () => {
        const scene = window.__game.scene.getScene('practice');
        const { profiles, pieces } = window.__game.registry.get('context');
        // a new piece is heard first: this is about its last run
        scene.listen(false);
        await new Promise((done) => setTimeout(done, 500));
        const { fullChart, startData } = window.__game.scene.getScene('practice');
        const { plan } = window.__game.scene.getScene('practice').learn as { plan: { runs: number }[] };
        await profiles.saveLearnProgress(fullChart.id, { ...profiles.learnProgressOf(fullChart.id), step: plan.length - 1, wholeStreak: plan.at(-1)!.runs - 1, recall: false, confirm: false, bpm: [300] });
        const data = { ...startData, resumeAsked: true };
        window.__game.scene.stop('practice');
        window.__game.scene.start('practice', data);
        return (pieces.find(fullChart.id)!.chart.notes as { midi: number; tick: number }[]).map(({ midi, tick }) => ({ midi, tick }));
      });
      await waitForScene(page, 'practice');
      await page.waitForFunction(() => window.__game.scene.getScene('practice').learn?.run.lastBar === window.__game.scene.getScene('practice').fullChart.bars.length - 1);
      await playAtPace(page, notes, 200);
      await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').learnedGoOn !== null), { timeout: 10_000 }).toBe(true);
      await page.keyboard.press('Escape');
      await waitForScene(page, 'song');
    };

    await page.evaluate(() => { window.__game.scene.stop('menu'); window.__game.scene.start('menu', { forKiur: 'learn' }); });
    await waitForScene(page, 'menu');
    await clickButton(page, 'menu', await bookTool(page, 'Songs'));
    await waitForScene(page, 'songs');
    await expect.poll(() => learned('songs')).toContain('0/2');
    await shot('songs-list');
    await clickButton(page, 'songs', await songsButton(page, 'Made-up Morning'));
    await waitForScene(page, 'song');
    // the first piece to learn is ready: its row's button and the strip's
    expect(await page_()).toEqual({ selected: 'intro', play: ['Learn Intro', 'Learn Intro'] });
    expect(await clefs()).toEqual(['empty', 'empty', 'empty']);
    await shot('song-start');
    await clickButton(page, 'song', await lastButton(page, 'song', 'Learn Intro'));
    await learnToEnd();
    // back on the song page: its clef won, the next piece ready
    expect(await page_()).toMatchObject({ selected: 'outro', play: ['Learn Outro', 'Learn Outro'] });
    expect((await clefs())[1]).not.toBe('empty');
    expect(await learned('song')).toEqual(['1/2']);
    await shot('song-one-learned');
    await clickButton(page, 'song', await lastButton(page, 'song', 'Learn Outro'));
    await learnToEnd();
    // every piece learned: the whole song, three plays, with its parts named and its map over the staff
    expect(await page_()).toMatchObject({ selected: null, play: ['Learn Made-up Morning', 'Learn Made-up Morning'] });
    expect(await learned('song')).toEqual(['2/2']);
    expect(await page.evaluate(() => (window.__game.scene.getScene('song').root.list as { name: string }[]).filter((o) => o.name.startsWith('songPlay')).map((o) => o.name.slice(9)))).toEqual(['left', 'left', 'left']);
    await shot('song-whole-next');
    await clickButton(page, 'song', await lastButton(page, 'song', 'Learn Made-up Morning'));
    await waitForScene(page, 'practice');
    expect((await practising(page)).bars).toBe(24);
    expect(await page.evaluate(() => window.__game.scene.getScene('practice').hearing as boolean)).toBe(false);
    expect((await songMap(page)).names).toEqual(['Intro', 'Verse 1', 'Chorus', 'Verse 2', 'Outro']);
    await shot('whole-practice');
    await learnToEnd();
    expect(await clefs()).not.toContain('empty');
    await shot('song-learned');
    // the song never becomes the piece in hand
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.chosenInHand as string | undefined)).toBeUndefined();
    expectNoErrors(errors);
  });

  /** An own song on its page: Intro and Verse (a group of one piece) in C at 80, a blank, and a piece in no song. */
  const openOwnSong = (page: Page) => page.evaluate(async () => {
    const { ownPieces, ownSongs } = window.__game.registry.get('context') as unknown as {
      ownPieces: { save(piece: object, options: { author: string }): Promise<{ id: string }> };
      ownSongs: { createFrom(title: string, make: (id: string) => object): Promise<{ song: { id: string } }> };
    };
    const tune = async (title: string, steps: string[]) => (await ownPieces.save({
      title, hands: 'RH', beats: 4, bars: 4, bpm: 80, fifths: 0, mode: 'major',
      notes: steps.map((step, k) => ({ hand: 'RH', bar: Math.floor(k / 4), start: (k % 4) * 480, length: 'quarter', step, octave: 4, alter: 0 })),
    }, { author: 'Test' })).id;
    const intro = await tune('Bells', ['C', 'D', 'E', 'F', 'G']), verse = await tune('River', ['E', 'E', 'G', 'C']);
    await tune('Alone', ['C']);
    const { song } = await ownSongs.createFrom('Evening Tune', (id) => ({
      schemaVersion: 1, id, title: 'Evening Tune', contentVersion: 1, status: 'approved', source: 'own', license: 'NaN', bpm: 80, key: { fifths: 0, mode: 'major' }, meter: { num: 4, den: 4 },
      nodes: [
        { kind: 'piece', id: 'intro', piece: intro, name: 'Intro' },
        { kind: 'group', id: 'verse', name: 'Verse', nodes: [{ kind: 'piece', id: 'river', piece: verse, name: 'River' }] },
        { kind: 'blank', id: 'later', name: 'Later', bars: 8 },
      ],
    }));
    window.__game.scene.stop('menu');
    window.__game.scene.start('song', { songId: song.id });
  });
  const ownPiecesNow = (page: Page) => page.evaluate(() => (window.__game.registry.get('context').ownPieces.list() as { piece: { title: string; bpm: number; fifths: number; notes: { step: string }[] } }[]).map(({ piece }) => `${piece.title} ${piece.bpm} ${piece.fifths} ${piece.notes.map((n) => n.step).join('')}`));
  /** Where a value of a row stands on the screen: a press there opens its choices. */
  const valueAt = (page: Page, name: string) => page.evaluate((n) => {
    const scene = window.__game.scene.getScene('song') as unknown as { root: { x: number; y: number; list: { name: string; x: number; y: number; width: number; height: number }[] }; px: { scale: number } };
    const zone = scene.root.list.find((o) => o.name === `value:${n}`)!;
    const canvas = document.querySelector('canvas')!, rect = canvas.getBoundingClientRect(), css = rect.width / canvas.width;
    return { x: rect.left + (scene.root.x + (zone.x + zone.width / 2) * scene.px.scale) * css, y: rect.top + (scene.root.y + (zone.y + zone.height / 2) * scene.px.scale) * css };
  }, name);
  const pressValue = async (page: Page, name: string) => {
    const { x, y } = await valueAt(page, name);
    await page.mouse.click(x, y);
  };
  const choices = (page: Page) => page.evaluate(() => ((window.__game.scene.getScene('song') as unknown as { menu: { buttons: { options: { label: string } }[] } | null }).menu?.buttons ?? []).map((b) => b.options.label));
  const shownNames = (page: Page, name: string) => page.evaluate((n) => (window.__game.scene.getScene('song').root.list as { name: string; text?: string }[]).filter((o) => o.name === n).map((o) => o.text ?? ''), name);
  const songShot = async (page: Page, name: string) => { if (process.env.SONG_SHOTS) await page.screenshot({ path: `${process.env.SONG_SHOTS}/${name}.png` }); };

  test('ft_1_36.AC10 ft_1_36.AC16 a press on the song\'s tempo or key changes it in every piece that follows, a new key shown before Apply, and one Undo takes back both', async ({ page }) => {
    const errors = await openGame(page);
    await openOwnSong(page);
    await waitForScene(page, 'song');
    await songShot(page, 'own-song');
    await pressValue(page, ':bpm');
    await expect.poll(() => choices(page)).toContain('♩100');
    await page.waitForTimeout(100);
    await songShot(page, 'own-tempo');
    await clickButton(page, 'song', await lastButton(page, 'song', '♩100'));
    await expect.poll(() => ownPiecesNow(page)).toEqual(['Alone 80 0 C', 'Bells 100 0 CDEFG', 'River 100 0 EEGC']);
    // the key from the circle of fifths, nothing changed before Apply
    await pressValue(page, ':key');
    await waitForScene(page, 'circle');
    await page.evaluate(() => (window.__game.scene.getScene('circle') as unknown as { choose(key: { fifths: number; mode: string }, play: boolean): void }).choose({ fifths: 2, mode: 'major' }, false));
    await clickButton(page, 'circle', await sceneButton(page, 'circle', 'Set the key: D major'));
    await waitForScene(page, 'song');
    await expect.poll(() => choices(page)).toEqual(['Apply: 2 pieces', 'Leave as it is']);
    // the song, its two pieces, their group and the blank show the new key, and the first piece's first bar is drawn in it
    expect(await shownNames(page, 'changePreview')).toEqual(['D', 'D', 'D', 'D', 'D']);
    expect(await shownNames(page, 'barSlip')).toHaveLength(1);
    await songShot(page, 'own-key-apply');
    expect(await ownPiecesNow(page)).toContain('Bells 100 0 CDEFG');
    await clickButton(page, 'song', await lastButton(page, 'song', 'Apply: 2 pieces'));
    await expect.poll(() => ownPiecesNow(page)).toEqual(['Alone 80 0 C', 'Bells 100 2 DEFGA', 'River 100 2 FFAD']);
    expect(await shownNames(page, 'changePreview')).toEqual([]);
    await page.keyboard.press('Control+z');
    await expect.poll(() => ownPiecesNow(page)).toEqual(['Alone 80 0 C', 'Bells 100 0 CDEFG', 'River 100 0 EEGC']);
    await page.keyboard.press('Control+z');
    await expect.poll(() => ownPiecesNow(page)).toEqual(['Alone 80 0 C', 'Bells 80 0 CDEFG', 'River 80 0 EEGC']);
    // one piece's own tempo, by its row; then the blank's planned bars
    await pressValue(page, 'intro:bpm');
    await expect.poll(() => choices(page)).toContain('Follow the song');
    await clickButton(page, 'song', await lastButton(page, 'song', '♩60'));
    await expect.poll(() => ownPiecesNow(page)).toEqual(['Alone 80 0 C', 'Bells 60 0 CDEFG', 'River 80 0 EEGC']);
    await pressValue(page, 'later:bars');
    await expect.poll(() => choices(page)).toContain('16 bars');
    await clickButton(page, 'song', await lastButton(page, 'song', '16 bars'));
    await expect.poll(() => sceneTexts(page, 'song')).toContain('9-24');
    await songShot(page, 'own-values');
    expectNoErrors(errors);
  });

  test('ft_1_36.AC14 a part moves to any place: with Elsewhere and a press on a row, or Alt and the arrows', async ({ page }) => {
    const errors = await openGame(page);
    await openOwnSong(page);
    await waitForScene(page, 'song');
    await clickButton(page, 'song', await sceneButton(page, 'song', '3 Later'));
    await pressInBubble(page, 'song', 'Move');
    await clickButton(page, 'song', await lastButton(page, 'song', 'Elsewhere'));
    await expect.poll(() => shownNames(page, 'songNotice')).toEqual(['Pick where Later goes.']);
    await clickButton(page, 'song', await sceneButton(page, 'song', '1 Intro'));
    await expect.poll(() => choices(page)).toEqual(['After this']);
    await clickButton(page, 'song', await lastButton(page, 'song', 'After this'));
    await expect.poll(() => rowLabels(page)).toEqual(['Evening Tune', '1 Intro', '2 Later', '3 Verse', '3.1 River']);
    expect(await shownNames(page, 'songNotice')).toEqual([]);
    await press(page, 'Alt+ArrowUp');
    await expect.poll(() => rowLabels(page)).toEqual(['Evening Tune', '1 Later', '2 Intro', '3 Verse', '3.1 River']);
    // given up, the song stays as it is
    await pressInBubble(page, 'song', 'Move');
    await clickButton(page, 'song', await lastButton(page, 'song', 'Elsewhere'));
    await expect.poll(() => shownNames(page, 'songNotice')).toHaveLength(1);
    await page.keyboard.press('Escape');
    await expect.poll(() => shownNames(page, 'songNotice')).toEqual([]);
    expect(await activeScenes(page)).toContain('song');
    expect(await rowLabels(page)).toEqual(['Evening Tune', '1 Later', '2 Intro', '3 Verse', '3.1 River']);
    // Undo while a place is asked for takes back the last move and ends the asking
    await pressInBubble(page, 'song', 'Move');
    await clickButton(page, 'song', await lastButton(page, 'song', 'Elsewhere'));
    await expect.poll(() => shownNames(page, 'songNotice')).toHaveLength(1);
    await page.keyboard.press('Control+z');
    await expect.poll(() => rowLabels(page)).toEqual(['Evening Tune', '1 Intro', '2 Later', '3 Verse', '3.1 River']);
    expect(await shownNames(page, 'songNotice')).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_1_36.AC17 an own song saved as a file and added from it is a second song with pieces of its own', async ({ page }) => {
    const errors = await openGame(page);
    await openOwnSong(page);
    await waitForScene(page, 'song');
    const [download] = await Promise.all([page.waitForEvent('download'), clickButton(page, 'song', await sceneButton(page, 'song', 'Save as a file'))]);
    expect(download.suggestedFilename()).toBe('own-song-evening-tune.pianor-song.json');
    const path = await download.path();
    await clickToolbar(page, 'back');
    await waitForScene(page, 'songs');
    const add = async (file: { name: string; mimeType: string; buffer: Buffer }) => {
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), clickButton(page, 'songs', await bookTool(page, 'Add a song from a file', 'songs'))]);
      await chooser.setFiles(file);
    };
    await add({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
    await expect.poll(() => sceneTexts(page, 'songs')).toContain('Not a Pianor song file.');
    await songShot(page, 'songs-refused');
    await add({ name: 'song.json', mimeType: 'application/json', buffer: await readFile(path) });
    await waitForScene(page, 'song');
    await expect.poll(async () => (await rowLabels(page)).slice(1)).toEqual(['1 Intro', '2 Verse', '2.1 River', '3 Later']);
    expect((await rowLabels(page))[0]).not.toBe('Evening Tune');
    const all = await page.evaluate(() => {
      const { ownSongs, ownPieces } = window.__game.registry.get('context');
      return { songs: (ownSongs.list() as { nodes: { piece?: string }[] }[]).map((s) => s.nodes[0]!.piece), pieces: (ownPieces.list() as unknown[]).length };
    });
    expect(new Set(all.songs).size).toBe(2);
    expect(all.pieces).toBe(5);
    expectNoErrors(errors);
  });

  test.describe('by touch', () => {
    test.use({ hasTouch: true });

    test('ft_1_36.AC14 a finger\'s first tap on a choice shows where the part lands or what changes, the second picks it', async ({ page }) => {
      const errors = await openGame(page);
      await openOwnSong(page);
      await waitForScene(page, 'song');
      const at = await valueAt(page, ':bpm');
      await page.touchscreen.tap(at.x, at.y);
      await expect.poll(() => choices(page)).toContain('♩100');
      const tap = async () => {
        const c = await page.evaluate(() => {
          const button = (window.__game.scene.getScene('song') as unknown as { menu: { buttons: { options: { label: string }; screenCenter(): { x: number; y: number } }[] } }).menu.buttons.find((b) => b.options.label === '♩100')!;
          const canvas = document.querySelector('canvas')!, rect = canvas.getBoundingClientRect(), p = button.screenCenter();
          return { x: rect.left + (p.x / canvas.width) * rect.width, y: rect.top + (p.y / canvas.height) * rect.height };
        });
        await page.touchscreen.tap(c.x, c.y);
      };
      await tap();
      await songShot(page, 'own-touch');
      // the song and its rows; the first part's line holds the first visit's hint in place of its values
      await expect.poll(() => shownNames(page, 'changePreview')).toHaveLength(4);
      expect(await ownPiecesNow(page)).toContain('Bells 80 0 CDEFG');
      await tap();
      await expect.poll(() => ownPiecesNow(page)).toContain('Bells 100 0 CDEFG');
      expect(await shownNames(page, 'changePreview')).toEqual([]);
      expectNoErrors(errors);
    });
  });
});
