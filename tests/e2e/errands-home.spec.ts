// Covers ft_1_43.AC10, ft_1_50.AC10, ft_Y_17.AC1, ft_Y_17.AC9, ft_Y_17.AC13, ft_Y_17.AC14, ft_Y_17.AC15, ft_Y_17.AC20, ft_Y_17.AC21, ft_Y_17.AC22, ft_Y_17.AC23, ft_Y_17.AC24, ft_Y_17.AC25, ft_Y_17.AC26, ft_Y_17.AC27, ft_Y_17.AC28, ft_Y_17.AC35, ft_Y_17.AC36, ft_Y_17.AC38, ft_Y_17.AC39, ft_Y_17.AC41, ft_Y_17.AC42, ft_Y_17.AC43, ft_Y_18.AC3, ft_Y_18.AC4, ft_Y_18.AC6, ft_Y_18.AC8, ft_Y_18.AC9, ft_Y_18.AC10, ft_Y_18.AC11, ft_Y_19.AC1, ft_Y_19.AC2, ft_Y_19.AC3, ft_Y_19.AC4, ft_Y_19.AC5, ft_Y_20.AC6, ft_Y_27.AC7, ft_1_55.AC13, ft_1_62.AC13.
import { hkdfSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { encode as encodeJpeg } from 'jpeg-js';
import { type Browser, type BrowserContext, type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { buttonPoint, clickButton, clickToolbar, expectNoErrors, openGame, pickUnderGear, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';

/** Makes the active player a power user (d317): their own password `kodu`, and the admin's mark. */
async function makePowerUser(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const ctx = window.__game.registry.get('context') as {
      profiles: { profile: { id: string } };
      profileLocks: { setPassword: (id: string, old: string, next: string, repeat: string) => Promise<string> };
      powerUsers: { setMarked: (id: string, on: boolean) => Promise<void>; refresh: (id: string) => Promise<boolean> };
    };
    const id = ctx.profiles.profile.id;
    await ctx.profileLocks.setPassword(id, '', 'kodu', 'kodu');
    await ctx.powerUsers.setMarked(id, true);
    await ctx.powerUsers.refresh(id);
  });
}

/** The errand manager, from the gear on the main menu, opened with the power user's own password. */
async function openErrands(page: Page): Promise<void> {
  await makePowerUser(page);
  await pickUnderGear(page, 'Errands');
  await waitForScene(page, 'powerUserGate');
  await page.keyboard.type('kodu');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacherHome');
}

const words = async (page: Page) => (await sceneTexts(page, 'teacherHome')).join(' ');

/** A name for the laptop that is not a loopback one: the page there keeps what a phone keeps (on the laptop it keeps nothing, SEC-11). */
const PHONE_HOST = 'pianor-phone.test';

/** Opens the errands' Settings subtab of a parent's page (coin value, sharing, the desk's coins; ft_Y_17.AC41) for a player. */
async function openMore(parentPage: Page): Promise<void> {
  await parentPage.getByRole('tab', { name: /Errands/ }).click();
  // the page opens on the whiteboard (ft_Y_17.AC40): the settings stand under a player's errands
  const board = parentPage.getByRole('button', { name: '🗒 Everyone' });
  if ((await board.getAttribute('aria-pressed')) === 'true') await parentPage.locator('.tabs button:not(.boardTab)').first().click();
  // the desk on a wide screen shows the settings as a column beside the list (ft_Y_17.AC45): no subtab to press
  const tab = parentPage.getByRole('tab', { name: 'Settings' });
  if (await tab.count()) await tab.click();
}

/** Writes one task in the task field of a parent's page (ft_Y_17.AC43) and sends it. */
async function sendTask(parentPage: Page, words: string): Promise<void> {
  await parentPage.getByRole('textbox', { name: 'task', exact: true }).click();
  await parentPage.getByRole('textbox', { name: 'task', exact: true }).fill(words);
  await parentPage.getByRole('button', { name: 'Send', exact: true }).click();
}

/** A phone's browser of its own: its calls to `PHONE_HOST` go to the home port on this machine, as the home Wi-Fi would take them. */
async function phone(browser: Browser, port: number): Promise<BrowserContext> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.route(`http://${PHONE_HOST}:${port}/**`, async (route) => {
    const request = route.request();
    const headers = { ...request.headers() };
    // the home port answers its own name only (Host and Origin, SEC-03): the name the phone used is this machine's
    if (headers['origin']) headers['origin'] = `http://127.0.0.1:${port}`;
    const url = request.url().replace(`http://${PHONE_HOST}:${port}`, `http://127.0.0.1:${port}`);
    await route.fulfill({ response: await route.fetch({ url, headers }) });
  });
  return context;
}

/**
 * Pairs a phone for the power user at the screen (ft_Y_17.AC20) and waits for its key. The test server's home file outlives a
 * test, so a file near its 8 phones (or any, with `fresh`: no coin record of an earlier test's phone) is first emptied with Unpair all.
 */
async function pairMine(page: Page, fresh = false): Promise<void> {
  const shown = () => page.evaluate(() => window.__game.scene.getScene('teacherHome').shown);
  if (((await shown()).status?.phones ?? []).length >= (fresh ? 1 : 6)) {
    // the code of a phone just paired stands where the list is: Done shows the list
    if ((await shown()).key) await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Done'));
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Unpair all'));
    await expect.poll(async () => (await shown()).asking).toBe(true);
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Yes'));
    await expect.poll(async () => (await shown()).status?.phones?.length).toBe(0);
  }
  const name = await page.evaluate(() => (window.__game.registry.get('context') as { profiles: { profile: { name: string } } }).profiles.profile.name);
  await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', `Pair ${name}'s phone`));
  await expect.poll(async () => (await shown()).key).toMatch(/^[0-9a-f]{32}$/);
}

test.describe('the errand manager of a power user (ft_Y_17, ft_Y_20)', () => {
  // one home file for the tests of one browser: one that turns the helper on must not run beside one in a room
  test.describe.configure({ mode: 'serial' });

  test('ft_Y_20.AC6 the teacher\'s screen has no errands any more', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    expect(await sceneButton(page, 'teacher', 'Home')).toBe(-1);
    expectNoErrors(errors);
  });

  test('ft_Y_20.AC6 a player who is not a power user finds no errands under the gear', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, 'Credits and admin'));
    await expect.poll(() => profileButton(page, 'Admin')).toBeGreaterThanOrEqual(0);
    expect(await profileButton(page, 'Errands')).toBe(-1);
    expectNoErrors(errors);
  });

  test('ft_1_50.AC10 a player who is not a power user cannot open the character dashboard the power user\'s way', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await page.evaluate(() => { window.__game.scene.start('adminCast', { from: 'teacherHome', room: true }); });
    await waitForScene(page, 'profiles');
    expect(await page.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.sys.settings.key === 'adminCast'))).toBe(false);
    expectNoErrors(errors);
  });

  test('ft_Y_27.AC7 a power user opens the timing lab from the errand manager', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openErrands(page);
    // the page draws its buttons once the helper's status has come
    await expect.poll(() => sceneButton(page, 'teacherHome', 'Timing lab')).toBeGreaterThanOrEqual(0);
    // the page leaves the game: a plain click, with no wait for the game's next frames
    const point = await buttonPoint(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Timing lab'));
    await page.mouse.click(point.x, point.y);
    await page.waitForURL(/timing\.html/);
    await expect(page.getByRole('heading', { name: 'Timing lab' })).toBeVisible();
    expectNoErrors(errors);
  });

  test("ft_1_62.AC13 The players' maps on the errand manager turns through the players' maps, each with their own piece, and Back returns to it", async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await page.evaluate(() => window.__game.registry.get('context').profiles.holdPiece('little-steps'));
    await openErrands(page);
    await expect.poll(() => sceneButton(page, 'teacherHome', "The players' maps")).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', "The players' maps"));
    await waitForScene(page, 'pieceMapRead');
    const [first, second] = await page.evaluate(() => (window.__game.registry.get('context').profiles.profiles as { name: string }[]).map((p) => p.name));
    await expect.poll(() => sceneTexts(page, 'pieceMapRead')).toContain('Notes');
    // another player with no piece: a line says so; the first one's map comes back
    await clickButton(page, 'pieceMapRead', await sceneButton(page, 'pieceMapRead', second!));
    await expect.poll(() => sceneTexts(page, 'pieceMapRead')).toContain('No piece in hand yet');
    expect(await sceneTexts(page, 'pieceMapRead')).not.toContain('Notes');
    await clickButton(page, 'pieceMapRead', await sceneButton(page, 'pieceMapRead', first!));
    await expect.poll(() => sceneTexts(page, 'pieceMapRead')).toContain('Notes');
    // looked at only: the piece in hand is as it was
    expect(await page.evaluate(() => window.__game.registry.get('context').profiles.chosenInHand)).toBe('little-steps');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'teacherHome');
    expectNoErrors(errors);
  });

  test('ft_Y_20.AC6 a wrong password keeps the errand manager shut', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await makePowerUser(page);
    await pickUnderGear(page, 'Errands');
    await waitForScene(page, 'powerUserGate');
    await page.keyboard.type('vale');
    await page.keyboard.press('Enter');
    await expect.poll(() => sceneTexts(page, 'powerUserGate')).toContain('Wrong password. Try again.');
    expectNoErrors(errors);
  });

  test('ft_Y_17.AC1 ft_Y_17.AC20 the helper turns on, a phone paired for the power user opens the parent\'s page with the players, one phone is unpaired alone, and it turns off', async ({ page, context }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openErrands(page);
    await expect.poll(() => words(page)).toContain('Turn');
    if ((await words(page)).includes('Turn off')) {
      await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn off'));
      await expect.poll(() => words(page)).toContain('Turn on');
    }
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn on'));
    await expect.poll(() => words(page)).toContain('Helper on');
    await pairMine(page);
    const shown = await page.evaluate(() => window.__game.scene.getScene('teacherHome').shown);
    // the code on the page, or (a machine with no home network) the words that say so
    expect(shown.code || (await words(page)).includes('No home network')).toBe(true);
    const parent = await context.newPage();
    await parent.goto(`http://127.0.0.1:${shown.status!.homePort}/?lang=en#k=${shown.key!}`);
    await expect(parent.getByRole('heading', { name: 'Pianor' })).toBeVisible();
    // errands go to everyone by default: the page opens on the whiteboard (ft_Y_17.AC40)
    await expect(parent.getByRole('textbox', { name: 'task', exact: true })).toBeVisible();
    // the key left the address, and the laptop's own browser keeps nothing (SEC-11)
    expect(new URL(parent.url()).hash).toBe('');
    expect(await parent.evaluate(() => localStorage.getItem('pianor-home-key'))).toBeNull();
    await parent.close();
    // SEC-11: the page opened here gets the key handed over by a message, never in its address
    const [here] = await Promise.all([context.waitForEvent('page'), clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Open the page here'))]);
    await expect(here.getByRole('textbox', { name: 'task', exact: true })).toBeVisible();
    expect(here.url()).not.toContain(shown.key);
    await here.close();
    // ft_Y_17.AC20: Done hides the code; the phones are listed by whose they are, and one is unpaired alone, asked first
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Done'));
    const listed = await page.evaluate(() => window.__game.scene.getScene('teacherHome').shown.status?.phones?.length ?? 0);
    expect(listed).toBeGreaterThan(0);
    await expect.poll(() => words(page)).toContain('Paired phones:');
    expect(await words(page)).toContain('Unpair all');
    await page.screenshot({ path: 'test-results/errands-manager-phones.png' });
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Unpair'));
    await expect.poll(() => words(page)).toContain('It reaches nothing more');
    await page.screenshot({ path: 'test-results/errands-manager-unpair.png' });
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Yes'));
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('teacherHome').shown.status?.phones?.length)).toBe(listed - 1);
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn off'));
    await expect.poll(() => words(page)).toContain('Helper off');
    // Back shuts it: the next visit asks for the password again (ft_Y_20.AC6)
    await clickToolbar(page, 'back');
    await waitForScene(page, 'profiles');
    await pickUnderGear(page, 'Errands');
    await waitForScene(page, 'powerUserGate');
    expectNoErrors(errors);
  });

  test('ft_Y_19.AC1 ft_Y_19.AC2 ft_Y_19.AC3 ft_Y_19.AC4 ft_Y_19.AC5 the errand manager opens the sheets page; a MusicXML file brought in is read with its readiness and fixed in the piece maker', async ({ page, context }) => {
    // a page opened by its address alone shows only where to open it from
    const direct = await context.newPage();
    await direct.goto('/manager.html?lang=en');
    await expect(direct.getByText('Open this page from the errand manager in Pianor.')).toBeVisible();
    await expect(direct.getByRole('button', { name: 'Choose files' })).toHaveCount(0);
    await direct.close();
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openErrands(page);
    await expect.poll(() => words(page)).toContain('Sheets into pieces');
    const [sheets] = await Promise.all([context.waitForEvent('page'), clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Sheets into pieces'))]);
    await expect(sheets.getByRole('heading', { name: 'Sheets into pieces' })).toBeVisible();
    const stamp = Date.now().toString(16);
    const name = `e2e-${stamp}.musicxml`;
    await sheets.locator('input[type=file]').setInputFiles({ name, mimeType: 'application/xml', buffer: readFileSync('tests/fixtures/musicxml/hands-together.musicxml') });
    const row = sheets.locator('li.row', { hasText: stamp });
    await expect(row).toContainText('Read', { timeout: 20_000 });
    await expect(row).toContainText('4 bars · 4/4 · C major · both hands');
    await expect(row).toContainText('100% of bars ready');
    await expect(row.locator('meter')).toHaveCount(1);
    // ft_Y_19.AC4, AC5: Fix opens the piece in the piece maker in the game's tab, as an own piece; Back returns to the errand manager
    await row.getByRole('button', { name: 'Fix' }).click();
    await waitForScene(page, 'editor');
    await expect(sheets.getByText('Opened. Switch to the Pianor tab')).toBeVisible();
    await expect(row).toContainText('Opened in the piece maker');
    // a Fix while the piece maker is open says the game is busy, and opens nothing
    await row.getByRole('button', { name: 'Fix' }).click();
    await expect(sheets.getByText('Pianor\'s tab is on another screen')).toBeVisible();
    const own = await page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { id: string | null }).id);
    expect(own).toMatch(/^own-e2e-/);
    await clickToolbar(page, 'back');
    await waitForScene(page, 'teacherHome');
    // a second Fix opens the same piece, not a copy
    await row.getByRole('button', { name: 'Fix' }).click();
    await waitForScene(page, 'editor');
    expect(await page.evaluate(() => (window.__game.scene.getScene('editor') as unknown as { id: string | null }).id)).toBe(own);
    await clickToolbar(page, 'back');
    await waitForScene(page, 'teacherHome');
    // ft_Y_19.AC5: Give opens the teacher's screen (behind her own password) with the piece waiting; Add puts it on the player's curriculum
    await row.getByRole('button', { name: 'Give to a player' }).click();
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    await expect.poll(async () => (await sceneTexts(page, 'teacher')).some((text) => text.startsWith('New piece: e2e'))).toBe(true);
    await clickButton(page, 'teacher', await page.evaluate(() => (window.__game.scene.getScene('teacher').buttons as { options: { label: string } }[]).findIndex((b) => /^Add to .*'s curriculum$/.test(b.options.label))));
    await waitForScene(page, 'teacherPiece');
    await clickButton(page, 'teacherPiece', await sceneButton(page, 'teacherPiece', 'Save'));
    await waitForScene(page, 'teacher');
    const onCurriculum = await page.evaluate(async (own) => {
      const context = window.__game.registry.get('context');
      const id: string = context.profiles.profile.id;
      const curriculum = await context.profiles.curriculumOf(id);
      const there = curriculum.pieces.some((p: { piece: string }) => p.piece === own);
      // the offer ended with the save; the test's piece is taken off again, so the player's curriculum stays as it was
      await context.profiles.saveCurriculum(id, { ...curriculum, pieces: curriculum.pieces.filter((p: { piece: string }) => p.piece !== own) });
      return there;
    }, own);
    expect(onCurriculum).toBe(true);
    // thrown away after a question
    await row.getByRole('button', { name: 'Throw away' }).click();
    await row.getByRole('button', { name: 'Yes, throw away' }).click();
    await expect(row).toHaveCount(0);
    await sheets.close();
    expectNoErrors(errors);
  });

  test('ft_Y_17.AC13 ft_Y_17.AC14 ft_Y_17.AC15 ft_Y_18.AC6 ft_Y_17.AC20 on the parent\'s page: the week shows; remind an errand with a ready line, decline a cash-in, change and take back a list; coins written on the laptop show (SEC-12); the other parent\'s phone takes the coin check by a scan', async ({ page, context, browser }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openErrands(page);
    await expect.poll(() => words(page)).toContain('Turn');
    if ((await words(page)).includes('Turn on')) await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn on'));
    await expect.poll(() => words(page)).toContain('Helper on');
    await pairMine(page, true);
    const shown = await page.evaluate(() => window.__game.scene.getScene('teacherHome').shown);
    // a player of its own with a delivered list (one errand to do, one ticked) and a cash-in of more coins than were given
    const list = `l-${Date.now().toString(16)}`;
    await page.evaluate(async (list) => {
      type Book = { players: { id: string }[]; lists: { player: string }[]; cashIns: { player: string }[]; weeks?: { player: string }[] };
      const player = 'e2e-parent';
      const week = {
        player, written: Date.now(), minutes: [12, 0, 25, 0, 0, 0, 0], today: 2, level: 4, progress: 0.5,
        pieces: [{ title: 'Ode e2e', deadline: '2000-01-01', level: 62, expected: 88 }],
      };
      const done = await window.__game.registry.get('context').teacher.home.change((book: Book) => ({
        ok: true,
        book: {
          ...book,
          players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'Zed' }],
          lists: [...book.lists.filter((l) => l.player !== player), {
            id: list, player, carrier: { kind: 'kiur' }, prize: { kind: 'errand-coins', count: 2 }, state: 'delivered',
            errands: [
              { id: 'e1', picture: 'bed', words: 'Make the bed', line: 'The pillow too, please.', state: 'open', lineOwed: false },
              { id: 'e2', picture: 'dishes', words: 'Dishes', state: 'ticked', lineOwed: false },
            ],
          }],
          cashIns: [...book.cashIns.filter((c) => c.player !== player), { id: 'c-e2e', player, item: { kind: 'errand-coins', count: 9 }, state: 'asked' }],
          weeks: [...(book.weeks ?? []).filter((w) => w.player !== player).slice(-8), week],
        },
      }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, list);
    const book = () => page.evaluate(async (list) => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      if (!read.ok) return null;
      const b = read.book as { lists: { id: string; state: string; errands: { id: string; state: string; lineOwed: boolean; ready?: string }[] }[]; cashIns: { id: string }[] };
      return { list: b.lists.find((l) => l.id === list), cashIn: b.cashIns.some((c) => c.id === 'c-e2e') };
    }, list);

    const parent = await context.newPage();
    await parent.setViewportSize({ width: 390, height: 844 });
    await parent.goto(`http://127.0.0.1:${shown.status!.homePort}/?lang=en#k=${shown.key!}`);
    await parent.getByRole('button', { name: 'Zed' }).click();
    // ft_Y_18.AC6: the week the game wrote, in numbers, in the Stats folder (ft_Y_17.AC41): minutes a day, the level, each piece's deadline and level
    await parent.getByRole('tab', { name: /Stats/ }).click();
    await expect(parent.getByRole('heading', { name: 'This week' })).toBeVisible();
    await expect(parent.getByText('37 min this week')).toBeVisible();
    await expect(parent.getByText('Rank 4')).toBeVisible();
    await parent.getByRole('heading', { name: 'This week' }).scrollIntoViewIfNeeded();
    await parent.screenshot({ path: 'test-results/errands-phone-week.png' });
    // each curriculum piece with its level, in the Lessons folder
    await parent.getByRole('tab', { name: /Lessons/ }).click();
    await expect(parent.getByText('Ode e2e')).toBeVisible();
    await expect(parent.getByText(/ · 62 of 88$/)).toBeVisible();
    // ft_Y_18.AC3, AC4: a sheet photo from the phone, shown before it is sent, becomes a row of the manager's queue
    const photo = Buffer.from(encodeJpeg({ data: Buffer.alloc(64 * 48 * 4, 220), width: 64, height: 48 }, 80).data);
    await parent.locator('input[type=file]').setInputFiles({ name: 'sheet.jpg', mimeType: 'image/jpeg', buffer: photo });
    await expect(parent.getByRole('img', { name: 'The photo as it will be sent' })).toBeVisible();
    const photoTitle = `e2e photo ${Date.now().toString(16)}`;
    await parent.getByLabel('Name of the piece (may stay empty)').fill(photoTitle);
    await parent.screenshot({ path: 'test-results/errands-phone-photo.png' });
    await parent.getByRole('button', { name: 'Send to the laptop' }).click();
    await expect(parent.getByText(/Sent\. \d+ photos? waiting on the laptop\.$/)).toBeVisible();
    const queued = await page.evaluate(async (title) => {
      const rows = ((await (await fetch('/__pianor/manager/rows')).json()) as { rows: { id: string; title: string; name: string }[] }).rows;
      const row = rows.find((r) => r.title === title);
      if (row) await fetch(`/__pianor/manager/rows/${row.id}/remove`, { method: 'POST' });
      return row?.name ?? null;
    }, photoTitle);
    expect(queued).toBe('phone-photo.jpg');
    await parent.getByRole('tab', { name: /Errands/ }).click();
    // ft_Y_17.AC13: Remind on the errand not ticked; the written line is picked first, a ready one can be picked instead
    await parent.getByRole('button', { name: 'Remind' }).click();
    await expect(parent.getByRole('radio', { name: '✓ The pillow too, please.' })).toHaveAttribute('aria-checked', 'true');
    await parent.getByRole('radio', { name: /Please do this one today\./ }).click();
    await parent.screenshot({ path: 'test-results/errands-phone-remind.png' });
    await parent.getByRole('button', { name: 'Yes' }).click();
    await expect.poll(async () => (await book())?.list?.errands[0]).toMatchObject({ state: 'open', lineOwed: true, ready: 'today' });
    await expect(parent.getByText('The line is on its way.')).toBeVisible();
    // ft_Y_17.AC15: a cash-in shown as a mismatch has no Mark paid, but Not now closes it
    await expect(parent.getByRole('button', { name: 'Mark paid' })).toHaveCount(0);
    await parent.getByRole('button', { name: 'Not now' }).click();
    await parent.screenshot({ path: 'test-results/errands-phone-decline.png' });
    await parent.getByRole('button', { name: 'Yes' }).click();
    await expect.poll(async () => (await book())?.cashIn).toBe(false);
    // ft_Y_17.AC14: Change list fills the form with the list; saved, the errands keep their states
    await parent.getByRole('button', { name: 'Change list' }).click();
    await expect(parent.getByRole('heading', { name: 'Change list' })).toBeVisible();
    await parent.getByRole('button', { name: 'Preview' }).click();
    await expect(parent.getByRole('heading', { name: 'Preview: the changed list as your child will see it' })).toBeVisible();
    await parent.getByRole('button', { name: 'Save changes' }).click();
    await expect(parent.getByRole('button', { name: 'Take back' })).toBeVisible();
    expect((await book())?.list?.errands.map((e) => e.state)).toEqual(['open', 'ticked']);
    // ft_Y_17.AC14: Take back closes the list; a new one can be written
    await parent.getByRole('button', { name: 'Take back' }).click();
    await parent.screenshot({ path: 'test-results/errands-phone-take-back.png' });
    await parent.getByRole('button', { name: 'Yes' }).click();
    await expect.poll(async () => (await book())?.list?.state).toBe('withdrawn');
    await expect(parent.getByRole('textbox', { name: 'task', exact: true })).toBeVisible();
    // SEC-12: coins written on the laptop that no parent's phone gave show on the page, until the parent starts the record again
    const record = parent.getByRole('alert').filter({ hasText: 'Zed: ' });
    await page.evaluate(async () => {
      type Book = { history: { player: string; balance: number }[] };
      await window.__game.registry.get('context').teacher.home.change((book: Book) => {
        const balance = book.history.filter((h) => h.player === 'e2e-parent').at(-1)?.balance ?? 0;
        return { ok: true, book: { ...book, history: [...book.history, { kind: 'granted', player: 'e2e-parent', ref: 'l-forged', coins: 50, balance: balance + 50 }] } };
      });
    });
    await expect(record).toBeVisible({ timeout: 15_000 });
    await parent.screenshot({ path: 'test-results/errands-phone-record.png' });
    await parent.getByRole('button', { name: 'Accept the coins as they are' }).click();
    await parent.getByRole('button', { name: 'Yes, accept' }).click();
    await expect(record).toHaveCount(0);
    await parent.close();
    // ft_Y_17.AC20: two parents' phones (browsers of their own, reaching the laptop by a name that is not this machine's, so
    // each keeps what a phone keeps): the second lacks the coin check, and changes no coins, until it scans the first one's
    const first = shown.key!;
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Done'));
    await pairMine(page);
    const second = (await page.evaluate(() => window.__game.scene.getScene('teacherHome').shown)).key!;
    expect(second).not.toBe(first);
    const port = shown.status!.homePort;
    const [mine, theirs] = [await phone(browser, port), await phone(browser, port)];
    const one = await mine.newPage();
    await one.goto(`http://${PHONE_HOST}:${port}/?lang=en#k=${first}`);
    // the sharing is among the rarely used, behind ⋯, which starts open only for a player with a repeating list: which player the
    // new phone opens on depends on the players earlier tests left in the book, so it is opened here
    await openMore(one);
    await expect(one.getByRole('button', { name: 'Share the coin check' })).toBeVisible();
    const other = await theirs.newPage();
    await other.goto(`http://${PHONE_HOST}:${port}/?lang=en#k=${second}`);
    const lacking = other.getByText('No coin check on this phone yet');
    await expect(lacking).toBeVisible();
    await openMore(other);
    await expect(other.getByRole('button', { name: 'Share the coin check' })).toHaveCount(0);
    await other.screenshot({ path: 'test-results/errands-phone-record-missing.png' });
    await one.getByRole('button', { name: 'Share the coin check' }).click();
    await expect(one.getByRole('img', { name: 'Share the coin check' })).toBeVisible();
    await one.screenshot({ path: 'test-results/errands-phone-record-share.png' });
    // the code holds the page's address with the shared signing key after #: the one derived from the first phone's key
    // (it started the record), never that key itself
    const shared = Buffer.from(hkdfSync('sha256', Buffer.from(first, 'hex'), 'pianor-home', 'ledger-1', 32)).toString('hex');
    await other.goto(`http://${PHONE_HOST}:${port}/?lang=en#r=${shared}`);
    await openMore(other);
    await expect(other.getByRole('button', { name: 'Share the coin check' })).toBeVisible();
    await expect(lacking).toHaveCount(0);
    expect(new URL(other.url()).hash).toBe('');
    await one.getByRole('button', { name: 'Done', exact: true }).click();
    await mine.close();
    await theirs.close();
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn off'));
    await expect.poll(() => words(page)).toContain('Helper off');
    expectNoErrors(errors);
  });
  test('ft_1_55.AC13 on the phone a helper is made from marked bars, shown before it is sent, then sent by the room as a note for the player', async ({ page, context }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openErrands(page);
    await expect.poll(() => words(page)).toContain('Turn');
    if ((await words(page)).includes('Turn on')) await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn on'));
    await expect.poll(() => words(page)).toContain('Helper on');
    await pairMine(page);
    const shown = await page.evaluate(() => window.__game.scene.getScene('teacherHome').shown);
    type Book = { players: { id: string; name: string }[]; pieces?: { id: string; bars?: number }[]; asks?: unknown[]; weeks?: { player: string }[] };
    await expect.poll(() => page.evaluate(async () => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      return read.ok ? ((read.book as Book).pieces ?? []).filter((p) => p.bars !== undefined).length : 0;
    })).toBeGreaterThan(3);
    const me = await page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string, name = profiles.profile.name as string;
      if (!(await profiles.saveCurriculum(player, { base: 85, pieces: [], calendar: [] }))) throw new Error('the curriculum was not saved');
      const done = await teacher.home.change((book: Book) => ({ ok: true, book: {
        ...book, players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name }], asks: [], weeks: (book.weeks ?? []).filter((w) => w.player !== player),
      } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
      return { player, name };
    });
    const parent = await context.newPage();
    await parent.setViewportSize({ width: 390, height: 844 });
    await parent.goto(`http://127.0.0.1:${shown.status!.homePort}/?lang=en#k=${shown.key!}`);
    await parent.getByRole('tab', { name: /Lessons/ }).click();
    const tab = parent.getByRole('button', { name: me.name, exact: true });
    if (await tab.count() > 0) await tab.click();
    await parent.getByRole('button', { name: '♪ Helper' }).click();
    await parent.getByRole('searchbox').fill('clair');
    await parent.locator('#choices button').first().click();
    // nothing is sent before 2 to 4 bars are marked
    await expect(parent.getByRole('button', { name: 'Send' })).toBeDisabled();
    await parent.locator('.bars button', { hasText: /^3$/ }).click();
    await parent.locator('.bars button', { hasText: /^4$/ }).click();
    await parent.getByRole('button', { name: 'Right' }).click();
    await expect(parent.getByText('♪3-4 R  _ _ _')).toBeVisible();
    await parent.screenshot({ path: 'test-results/phone-helper-card.png' });
    await parent.getByRole('button', { name: 'Send' }).click();
    await expect(parent.getByText(/^⏳ Helper waiting for the game/)).toBeVisible();
    await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, me.name));
    const active = () => page.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key));
    await expect.poll(async () => (await active()).some((k) => k === 'profile' || k === 'profileGate')).toBe(true);
    if ((await active()).includes('profileGate')) {
      await page.keyboard.type('kodu');
      await page.keyboard.press('Enter');
    }
    await waitForScene(page, 'profile');
    await expect.poll(() => page.evaluate(async (player) => {
      const c = await window.__game.registry.get('context').profiles.curriculumOf(player);
      return c?.plans?.[0]?.own?.nodes?.[0] ?? null;
    }, me.player), { timeout: 20_000 }).toMatchObject({ kind: 'helper', bars: [3, 4], hand: 'right', plays: 3 });
    // the phone lists it: the bars with the ticks to earn
    await parent.goto(`http://127.0.0.1:${shown.status!.homePort}/?lang=en#k=${shown.key!}`);
    await parent.getByRole('tab', { name: /Lessons/ }).click();
    const again = parent.getByRole('button', { name: me.name, exact: true });
    if (await again.count() > 0) await again.click();
    await expect(parent.getByRole('heading', { name: 'Helpers' })).toBeVisible();
    await expect(parent.getByText('_ _ _ · open, due', { exact: false })).toBeVisible();
    await parent.screenshot({ path: 'test-results/phone-helper-list.png', fullPage: true });
    expectNoErrors(errors);
  });

  test('ft_Y_18.AC8 ft_Y_18.AC9 ft_Y_18.AC10 ft_Y_18.AC11 on the phone\'s Lessons: playing now, a piece added and shown before it is sent, then applied by the room', async ({ page, context }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openErrands(page);
    await expect.poll(() => words(page)).toContain('Turn');
    if ((await words(page)).includes('Turn on')) await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn on'));
    await expect.poll(() => words(page)).toContain('Helper on');
    await pairMine(page);
    const shown = await page.evaluate(() => window.__game.scene.getScene('teacherHome').shown);
    // ft_Y_18.AC10: the errand manager lists the pieces a teacher can give
    type Book = { players: { id: string; name: string }[]; pieces?: { id: string; title: string }[]; asks?: unknown[]; now?: { player: string }[]; weeks?: { player: string }[] };
    await expect.poll(() => page.evaluate(async () => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      return read.ok ? ((read.book as Book).pieces ?? []).length : 0;
    })).toBeGreaterThan(3);
    // the active player, with a play going on now and no piece yet, and nothing asked for them
    const me = await page.evaluate(async () => {
      const { teacher, profiles } = window.__game.registry.get('context');
      const player = profiles.profile.id as string, name = profiles.profile.name as string;
      const saved = await profiles.saveCurriculum(player, { base: 85, pieces: [], calendar: [] });
      if (!saved) throw new Error('the curriculum was not saved');
      const done = await teacher.home.change((book: Book) => ({ ok: true, book: {
        ...book,
        players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name }],
        asks: [],
        now: [...(book.now ?? []).filter((n) => n.player !== player), { player, title: 'Polka', mode: 'wait', since: Date.now() - 6 * 60_000, at: Date.now(), bars: 12, notes: 50, firstTry: 41 }],
        weeks: (book.weeks ?? []).filter((w) => w.player !== player),
      } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
      return { player, name };
    });
    const parent = await context.newPage();
    await parent.setViewportSize({ width: 390, height: 844 });
    await parent.goto(`http://127.0.0.1:${shown.status!.homePort}/?lang=en#k=${shown.key!}`);
    await parent.getByRole('tab', { name: /Lessons/ }).click();
    const tab = parent.getByRole('button', { name: me.name, exact: true });
    if (await tab.count() > 0) await tab.click();
    // ft_Y_18.AC11: the play going on now, in numbers
    await expect(parent.getByText('▶ Playing now')).toBeVisible();
    await expect(parent.getByText('Wait · 6 min · 41/50 right first try (82%)')).toBeVisible();
    await parent.screenshot({ path: 'test-results/phone-lessons-1-list.png' });
    // ft_Y_18.AC8: a piece chosen, shown as it will be held before it is sent
    await parent.getByRole('button', { name: '+ Add a piece' }).click();
    await parent.screenshot({ path: 'test-results/phone-lessons-2-pick.png' });
    await parent.getByRole('searchbox').fill('clair');
    await parent.locator('#choices button').first().click();
    await expect(parent.getByText(/^Goes on .*'s pieces as:$/)).toBeVisible();
    await parent.getByRole('button', { name: '+7 days' }).click();
    await parent.getByRole('button', { name: '+', exact: true }).click();
    await expect(parent.getByText('in 21 days')).toBeVisible();
    await parent.screenshot({ path: 'test-results/phone-lessons-3-form.png' });
    await parent.getByRole('button', { name: 'Send' }).click();
    await expect(parent.getByText(/^⏳ Waits for the game/)).toBeVisible();
    await parent.screenshot({ path: 'test-results/phone-lessons-4-waiting.png' });
    const asked = await page.evaluate(async () => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      return read.ok ? (read.book as { asks?: { piece: string; priority?: number }[] }).asks ?? [] : [];
    });
    expect(asked).toHaveLength(1);
    expect(asked[0]!.priority).toBe(6);
    // ft_Y_18.AC9: the room applies it to the curriculum and drops it from the book; the phone shows it applied
    await openGame(page, '?device=virtual', 'en', 'profiles');
    await clickButton(page, 'profiles', await profileButton(page, me.name));
    // the power user's own password stands before their room
    const active = () => page.evaluate(() => window.__game.scene.getScenes(true).map((s) => s.scene.key));
    await expect.poll(async () => (await active()).some((k) => k === 'profile' || k === 'profileGate')).toBe(true);
    if ((await active()).includes('profileGate')) {
      await page.keyboard.type('kodu');
      await page.keyboard.press('Enter');
    }
    await waitForScene(page, 'profile');
    await expect.poll(() => page.evaluate(async (player) => {
      const c = await window.__game.registry.get('context').profiles.curriculumOf(player);
      return (c?.pieces ?? []).map((p: { piece: string; priority: number }) => [p.piece, p.priority]);
    }, me.player), { timeout: 20_000 }).toEqual([[asked[0]!.piece, 6]]);
    await expect.poll(() => page.evaluate(async () => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      return read.ok ? ((read.book as Book).asks ?? []).length : -1;
    })).toBe(0);
    await expect(parent.getByText(/^⏳ Waits for the game/)).toHaveCount(0, { timeout: 15_000 });
    // a piece on the list opens its form; Take off asks first (d286)
    await parent.locator('button.piece.tap').first().click();
    await parent.getByRole('button', { name: 'Take off' }).click();
    await expect(parent.getByText(/^Take .* off .*'s pieces\? The plays of it are kept\.$/)).toBeVisible();
    await parent.screenshot({ path: 'test-results/phone-lessons-5-remove.png' });
    await parent.getByRole('button', { name: 'Keep it' }).click();
    await parent.close();
    expectNoErrors(errors);
  });

  test('ft_1_43.AC10 while a lesson is taught in live mode the paired phone shows the teacher\'s notes of the step, and none once it ends', async ({ page, context }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    const paired = await page.evaluate(async () => {
      const { home } = window.__game.registry.get('context').teacher;
      const on = await home.setHelper(true), key = await home.pair({ owner: 'teacher', name: 'Teacher' });
      return { port: on.ok ? on.value.homePort as number : 0, key: key.ok ? key.value as string : '' };
    });
    expect(paired.key).not.toBe('');
    await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    const opens = page.waitForEvent('popup');
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Studio'));
    const studio = await opens;
    await context.route(/index\.html\?.*live=/, async (route) => {
      const url = new URL(route.request().url());
      if (url.searchParams.has('device')) return route.fallback();
      await route.fulfill({ status: 302, headers: { location: `${url.toString()}&device=virtual&loop=timer&players=test&intro=0&learn=0` } });
    });
    await studio.getByRole('searchbox').first().fill('half steps');
    await studio.locator('[data-shipped="half-step"]').getByRole('button', { name: /Copy to mine/ }).click();
    await studio.locator('[data-lesson="my-half-step"]').getByRole('button', { name: /Open/ }).click();
    await studio.locator('[data-block-type="note"]').click();
    await studio.locator('[data-part="teacher-notes"] textarea').fill('Sing it first');
    await studio.locator('[data-part="teacher-notes"] textarea').blur();
    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);
    const opened = studio.waitForEvent('popup');
    await studio.locator('[data-action="teach"]').click();
    const game = await opened;
    await game.waitForFunction(() => (window as { __game?: unknown }).__game !== undefined);
    await waitForScene(game, 'lesson');

    const parent = await context.newPage();
    await parent.setViewportSize({ width: 390, height: 844 });
    await parent.goto(`http://127.0.0.1:${paired.port}/?lang=en#k=${paired.key}`);
    await parent.getByRole('tab', { name: /Lessons/ }).click();
    const card = parent.locator('.teaching');
    await expect(card).toContainText('1/6');
    await expect(card.locator('.teacherNote').first()).toHaveText('Sing it first');
    await parent.screenshot({ path: 'test-results/phone-live-notes.png' });
    await studio.locator('[data-action="live-next"]').click();
    await expect(card).toContainText('2/6', { timeout: 15_000 });
    await studio.locator('[data-action="end-live"]').click();
    await expect(card).toHaveCount(0, { timeout: 15_000 });
    await parent.close();
    expectNoErrors(errors);
  });

  test("ft_Y_17.AC35 ft_Y_17.AC36 on the parent's page a list that takes over the screen carries a piece to practice, its bars and goal shown before it is sent", async ({ page, context }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openErrands(page);
    await expect.poll(() => words(page)).toContain('Turn');
    if ((await words(page)).includes('Turn on')) await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn on'));
    await expect.poll(() => words(page)).toContain('Helper on');
    await pairMine(page);
    const shown = await page.evaluate(() => window.__game.scene.getScene('teacherHome').shown);
    const player = 'e2e-piece';
    type Book = { players: { id: string }[]; lists: { player: string; state: string; takeover?: boolean; errands: { picture?: string; snippet?: Record<string, unknown> }[] }[]; pieces?: { id: string; title: string; bars?: number; bpm?: number; first?: 0 }[] };
    // the pieces the game offers, each with its bars and its own tempo
    await expect.poll(() => page.evaluate(async () => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      return read.ok ? ((read.book as Book).pieces ?? []).filter((p) => p.bars !== undefined && p.bpm !== undefined).length : 0;
    })).toBeGreaterThan(3);
    // one with a pick-up, whose first bar the staff prints as 0
    const offered = await page.evaluate(async (player) => {
      const { teacher } = window.__game.registry.get('context');
      // the test server's file outlives a test: this player's lists of an earlier test go
      await teacher.home.change((book: Book) => ({ ok: true, book: { ...book, players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'Pia' }], lists: book.lists.filter((l) => l.player !== player) } }));
      const read = await teacher.home.readBook();
      return ((read.book as Book).pieces ?? []).find((p) => (p.bars ?? 0) >= 4 && p.bpm !== undefined && p.first === 0)!;
    }, player);
    const list = () => page.evaluate(async (player) => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      return read.ok ? (read.book as Book).lists.find((l) => l.player === player && l.state !== 'withdrawn') ?? null : null;
    }, player);

    const parent = await context.newPage();
    await parent.setViewportSize({ width: 390, height: 844 });
    await parent.goto(`http://127.0.0.1:${shown.status!.homePort}/?lang=en#k=${shown.key!}`);
    await parent.getByRole('button', { name: 'Pia' }).click();
    // a piece to practise is written in full, from the task field's ⋯ (ft_Y_17.AC43)
    await parent.getByRole('textbox', { name: 'task', exact: true }).click();
    await parent.getByRole('button', { name: 'More: prize, carrier, lock, players' }).click();
    await parent.getByRole('button', { name: '+ ♪ Piece to practice' }).click();
    await parent.getByRole('searchbox').fill(offered.title.slice(0, 6));
    await parent.locator('.choices button', { hasText: offered.title }).first().click();
    // the whole piece at its own tempo to start; then bars 2 to 3, the right hand, the goal 5 faster and 4 runs
    await expect(parent.getByText(`0-${offered.bars! - 1}  ♩${Math.max(20, offered.bpm! - 20)} → ♩${offered.bpm}  ✓×3`)).toBeVisible();
    await parent.locator('.bars button', { hasText: /^2$/ }).click();
    await parent.locator('.bars button', { hasText: /^3$/ }).click();
    await parent.getByRole('button', { name: 'Right' }).click();
    const steppers = parent.locator('.card .stepper');
    await steppers.nth(0).getByRole('button', { name: '+' }).click();
    await steppers.nth(1).getByRole('button', { name: '+' }).click();
    const goal = offered.bpm! + 5;
    await expect(parent.getByText(`2-3  ♩${goal - 20} → ♩${goal}  ✓×4`)).toBeVisible();
    // AC35: the list takes over the screen, asked by a second press
    const lock = parent.getByRole('checkbox', { name: '📌 Nothing else to play until this list is done' });
    await lock.click();
    await lock.click();
    await expect(lock).toHaveAttribute('aria-checked', 'true');
    // the lock says its state in a word, and the bars chosen stand as a range
    await expect(lock).toHaveText('🔒 Locked');
    await expect(parent.locator('.range')).toHaveText('2-3');
    await parent.screenshot({ path: 'test-results/errands-phone-piece-form.png', fullPage: true });
    await parent.getByRole('button', { name: 'Preview' }).click();
    await expect(parent.getByText(`2-3 R  ♩${goal - 20} → ♩${goal}  ✓×4`)).toBeVisible();
    await parent.screenshot({ path: 'test-results/errands-phone-piece-preview.png', fullPage: true });
    await parent.getByRole('button', { name: 'Send' }).click();
    await expect.poll(list).toMatchObject({
      state: 'sent', takeover: true,
      errands: [{ picture: 'snippet', snippet: { piece: offered.id, from: 3, to: 4, goalBpm: goal, startBpm: goal - 20, stepBpm: 5, goalLaps: 4, hand: 'right' } }],
    });
    expectNoErrors(errors);
  });

  test("ft_Y_17.AC38 on the parent's page the game is blocked: the words over the screen, the button's words, a time; shown as the screen will look before it is sent", async ({ page, context }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openErrands(page);
    await expect.poll(() => words(page)).toContain('Turn');
    if ((await words(page)).includes('Turn on')) await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn on'));
    await expect.poll(() => words(page)).toContain('Helper on');
    await pairMine(page);
    const shown = await page.evaluate(() => window.__game.scene.getScene('teacherHome').shown);
    const player = 'e2e-block';
    type Book = { players: { id: string }[]; lists: { player: string; state: string; takeover?: boolean; block?: { button?: string }; clock?: unknown; errands: { words: string; tick?: string }[] }[] };
    await page.evaluate(async (player) => {
      // the test server's file outlives a test: this player's lists of an earlier test go
      await window.__game.registry.get('context').teacher.home.change((book: Book) => ({ ok: true, book: { ...book, players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'Bo' }], lists: book.lists.filter((l) => l.player !== player) } }));
    }, player);
    const list = () => page.evaluate(async (player) => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      return read.ok ? (read.book as Book).lists.find((l) => l.player === player && l.state !== 'withdrawn') ?? null : null;
    }, player);
    const parent = await context.newPage();
    await parent.setViewportSize({ width: 390, height: 844 });
    await parent.goto(`http://127.0.0.1:${shown.status!.homePort}/?lang=en#k=${shown.key!}`);
    await parent.getByRole('button', { name: 'Bo' }).click();
    await parent.getByRole('tab', { name: /Block/ }).click();
    await parent.getByRole('textbox', { name: 'Words over the screen' }).fill('Time to brush your teeth');
    // the button's words start as the default
    await expect(parent.getByRole('textbox', { name: 'Words on the button' })).toHaveValue('Done');
    await parent.getByRole('button', { name: '15 min' }).click();
    // the press's two choices: a check on the one in force
    await expect(parent.getByRole('button', { name: '✓ Press waits for me' })).toBeVisible();
    await parent.screenshot({ path: 'test-results/errands-phone-block-form.png', fullPage: true });
    await parent.getByRole('button', { name: 'Preview' }).click();
    await expect(parent.locator('.blockPreview')).toContainText('Time to brush your teeth');
    await expect(parent.locator('.blockPreview .blockButton')).toHaveText('Done');
    await parent.screenshot({ path: 'test-results/errands-phone-block-preview.png', fullPage: true });
    await parent.getByRole('button', { name: 'Block', exact: true }).click();
    await expect.poll(list).toMatchObject({ state: 'sent', takeover: true, block: { button: 'Done' }, clock: { minutes: 15, autoReject: true }, errands: [{ words: 'Time to brush your teeth' }] });
    expect((await list())?.errands[0]?.tick).toBeUndefined();
    // the open block on the page: its name, and how to lift it
    await expect(parent.getByRole('heading', { name: '⛔ Block the game' })).toBeVisible();
    // AC44: whose block is on is said on every folder, whoever is picked
    for (const folder of [/Stats/, /Errands/, /Routines/]) {
      await parent.getByRole('tab', { name: folder }).click();
      await expect(parent.locator('.blocked')).toHaveText('⛔ The game is blocked: Bo');
    }
    await parent.screenshot({ path: 'test-results/errands-phone-block-line.png', fullPage: true });
    // the block goes, so it holds no other test's player
    await parent.getByRole('tab', { name: /Block/ }).click();
    await parent.getByRole('button', { name: 'Take back' }).click();
    await parent.getByRole('button', { name: 'Yes' }).click();
    await expect(parent.locator('.blocked')).toHaveCount(0);
    expectNoErrors(errors);
  });

  test("ft_Y_17.AC39 on the parent's page ✕ removes one errand or step of the open list after a question, and the last errand takes the list back", async ({ page, context }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openErrands(page);
    await expect.poll(() => words(page)).toContain('Turn');
    if ((await words(page)).includes('Turn on')) await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn on'));
    await expect.poll(() => words(page)).toContain('Helper on');
    await pairMine(page);
    const shown = await page.evaluate(() => window.__game.scene.getScene('teacherHome').shown);
    const player = 'e2e-remove';
    const id = `remove-${Date.now().toString(36)}`;
    type Book = { players: { id: string }[]; lists: { id: string; player: string; state: string; errands: { id: string; words: string; steps?: { id: string }[] }[] }[] };
    await page.evaluate(async ({ player, id }) => {
      // the test server's file outlives a test: this player's lists of an earlier test go
      const done = await window.__game.registry.get('context').teacher.home.change((book: Book) => ({ ok: true, book: {
        ...book, players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'Cy' }],
        lists: [...book.lists.filter((l) => l.player !== player), {
          id, player, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, state: 'delivered',
          errands: [
            { id: 'e1', words: 'Make the bed', state: 'open', lineOwed: false },
            { id: 'e2', words: 'Tidy the room', state: 'open', lineOwed: false, steps: [{ id: 'p1', words: 'Toys', state: 'open' }, { id: 'p2', words: 'Floor', state: 'open' }] },
          ],
        }],
      } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, { player, id });
    const list = () => page.evaluate(async (id) => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      return read.ok ? (read.book as Book).lists.find((l) => l.id === id) ?? null : null;
    }, id);
    const parent = await context.newPage();
    await parent.setViewportSize({ width: 390, height: 844 });
    await parent.goto(`http://127.0.0.1:${shown.status!.homePort}/?lang=en#k=${shown.key!}`);
    await parent.getByRole('button', { name: 'Cy' }).click();
    // a task being written is not thrown away by a stray press on another tab
    await parent.getByRole('textbox', { name: 'task', exact: true }).fill('Water the plants');
    await parent.locator('.boardTab').click();
    await expect(parent.locator('.players .ask')).toContainText('thrown away');
    await parent.screenshot({ path: 'test-results/errands-phone-leave-ask.png' });
    await parent.locator('.players .ask').getByRole('button', { name: 'Cancel' }).click();
    await expect(parent.getByRole('textbox', { name: 'task', exact: true })).toHaveValue('Water the plants');
    await parent.locator('.boardTab').click();
    await parent.locator('.players .ask').getByRole('button', { name: 'Go' }).click();
    await expect(parent.locator('.boardTab')).toHaveAttribute('aria-pressed', 'true');
    await parent.getByRole('button', { name: 'Cy' }).click();
    // ✕ asks first, the words struck through; Cancel leaves the errand
    await parent.getByRole('button', { name: 'Remove Make the bed' }).click();
    await expect(parent.locator('.errand.asking .words.struck')).toHaveText('Make the bed');
    await parent.screenshot({ path: 'test-results/errands-phone-remove-ask.png', fullPage: true });
    await parent.getByRole('button', { name: 'Cancel' }).click();
    expect((await list())?.errands.map((e) => e.id)).toEqual(['e1', 'e2']);
    // a step goes alone; an errand's only step has no ✕ (its steps open from its name, ft_Y_17.AC42)
    await parent.getByRole('button', { name: /^Tidy the room/ }).click();
    await parent.getByRole('button', { name: 'Remove Floor' }).click();
    await parent.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect.poll(async () => (await list())?.errands[1]?.steps?.map((s) => s.id)).toEqual(['p1']);
    await expect(parent.getByRole('button', { name: 'Remove Toys' })).toHaveCount(0);
    // an errand goes, the other stays
    await parent.getByRole('button', { name: 'Remove Make the bed' }).click();
    await parent.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect.poll(async () => (await list())?.errands.map((e) => e.id)).toEqual(['e2']);
    // the last errand: the question says the list is taken back, and it is
    await parent.getByRole('button', { name: 'Remove Tidy the room' }).click();
    await expect(parent.locator('.ask')).toContainText('the list is taken back');
    await parent.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect.poll(async () => (await list())?.state).toBe('withdrawn');
    expectNoErrors(errors);
  });

  test("ft_Y_17.AC40 on the parent's page a task goes to everyone by default: put on the whiteboard, wiped off, and a taken one taken back goes back on it", async ({ page, context }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openErrands(page);
    await expect.poll(() => words(page)).toContain('Turn');
    if ((await words(page)).includes('Turn on')) await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn on'));
    await expect.poll(() => words(page)).toContain('Helper on');
    await pairMine(page);
    const shown = await page.evaluate(() => window.__game.scene.getScene('teacherHome').shown);
    const player = 'e2e-board';
    type Task = { id: string; errands: { words: string }[] };
    type Book = { players: { id: string }[]; lists: { id: string; player: string; state: string; board?: string }[]; board?: Task[] };
    const board = () => page.evaluate(async () => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      return read.ok ? ((read.book as Book).board ?? []).map((t) => t.errands.map((e) => e.words).join(', ')) : null;
    });
    await page.evaluate(async (player) => {
      // the test server's file outlives a test: this player's lists and the board of an earlier test go
      const done = await window.__game.registry.get('context').teacher.home.change((book: Book) => ({ ok: true, book: {
        ...book, players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'Di' }], lists: book.lists.filter((l) => l.player !== player), board: [],
      } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, player);
    const parent = await context.newPage();
    await parent.setViewportSize({ width: 390, height: 844 });
    await parent.goto(`http://127.0.0.1:${shown.status!.homePort}/?lang=en#k=${shown.key!}`);
    // the whiteboard's tab is the one open; an open task is written as a list is, with no sharing or takeover
    await expect(parent.getByRole('button', { name: '🗒 Everyone' })).toHaveAttribute('aria-pressed', 'true');
    await parent.getByRole('textbox', { name: 'task', exact: true }).click();
    await parent.getByRole('button', { name: 'More: prize, carrier, lock, players' }).click();
    await expect(parent.getByRole('checkbox', { name: '📌 Nothing else to play until this list is done' })).toHaveCount(0);
    await parent.getByRole('textbox', { name: 'task', exact: true }).fill('Sweep the porch');
    // shown dashed as it will go on the board (d286)
    await expect(parent.locator('.item.dashed')).toContainText('Sweep the porch');
    await parent.screenshot({ path: 'test-results/errands-phone-board-form.png', fullPage: true });
    await parent.getByRole('button', { name: 'Send', exact: true }).click();
    await expect.poll(board).toEqual(['Sweep the porch']);
    await expect(parent.locator('.item.board')).toContainText('Sweep the porch');
    await parent.screenshot({ path: 'test-results/errands-phone-board.png', fullPage: true });
    // ✕ wipes it off by a second press; the first only turns it red
    await parent.getByRole('button', { name: 'Wipe off the board' }).click();
    await expect(parent.getByRole('button', { name: 'Wipe off the board' })).toHaveText('✕?');
    expect(await board()).toEqual(['Sweep the porch']);
    await parent.getByRole('button', { name: 'Wipe off the board' }).click();
    await expect.poll(board).toEqual([]);
    // a task Di took is Di's list, marked as from the board; taken back, it goes back on the board for everyone
    const id = `board-${Date.now().toString(36)}`;
    await page.evaluate(async ({ player, id }) => {
      const done = await window.__game.registry.get('context').teacher.home.change((book: Book) => ({ ok: true, book: {
        ...book, lists: [...book.lists, { id, player, board: 't-back', carrier: { kind: 'kiur' }, prize: { kind: 'none' }, state: 'delivered', errands: [{ id: 'e1', words: 'Sweep the porch', state: 'open', lineOwed: false, colour: 6 }] }],
      } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, { player, id });
    await expect(parent.getByText('👤 Di: Sweep the porch')).toBeVisible();
    await parent.getByRole('button', { name: 'Di', exact: true }).click();
    await expect(parent.getByText('🗒 Taken from the board')).toBeVisible();
    await parent.screenshot({ path: 'test-results/errands-phone-board-taken.png', fullPage: true });
    await parent.getByRole('button', { name: 'Take back' }).click();
    await expect(parent.getByText('🗒 Taken back, it goes back on the board for everyone.')).toBeVisible();
    await parent.getByRole('button', { name: 'Yes' }).click();
    await expect.poll(board).toEqual(['Sweep the porch']);
    // the next run starts with an empty board; tests side by side never meet this task in their rooms for long
    await page.evaluate(async () => window.__game.registry.get('context').teacher.home.change((book: Book) => ({ ok: true, book: { ...book, board: [] } })));
    expectNoErrors(errors);
  });

  test("ft_Y_17.AC21 ft_Y_17.AC22 ft_Y_17.AC23 ft_Y_17.AC24 ft_Y_17.AC30 ft_Y_17.AC41 ft_Y_17.AC42 ft_Y_17.AC43 on the parent's page: pictures without words, more errands for the open list, steps and who may tick, lists that repeat", async ({ page, context }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openErrands(page);
    await expect.poll(() => words(page)).toContain('Turn');
    if ((await words(page)).includes('Turn on')) await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn on'));
    await expect.poll(() => words(page)).toContain('Helper on');
    await pairMine(page);
    const shown = await page.evaluate(() => window.__game.scene.getScene('teacherHome').shown);
    const player = 'e2e-steps';
    await page.evaluate(async (player) => {
      type Book = { players: { id: string }[]; lists: { player: string }[]; offers?: { player: string }[]; schedules?: { player: string }[] };
      // the test server's file outlives a test: this player's lists, offers and repeating lists of an earlier test go
      await window.__game.registry.get('context').teacher.home.change((book: Book) => ({
        ok: true, book: {
          ...book, players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'Yen' }], lists: book.lists.filter((l) => l.player !== player),
          offers: (book.offers ?? []).filter((o) => o.player !== player), schedules: (book.schedules ?? []).filter((r) => r.player !== player),
        },
      }));
    }, player);
    const list = () => page.evaluate(async (player) => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      type E = { id: string; state: string; picture?: string; tick?: string; steps?: { id: string; state: string; tick?: string; words: string }[] };
      return read.ok ? (read.book as { lists: { player: string; state: string; errands: E[] }[] }).lists.find((l) => l.player === player && l.state !== 'withdrawn') ?? null : null;
    }, player);

    const parent = await context.newPage();
    await parent.setViewportSize({ width: 390, height: 844 });
    await parent.goto(`http://127.0.0.1:${shown.status!.homePort}/?lang=en#k=${shown.key!}`);
    await parent.getByRole('button', { name: 'Yen' }).click();
    // the task field (ft_Y_17.AC43): pressed, its option tabs come; a tab opens its panel
    const task = parent.getByRole('textbox', { name: 'task', exact: true });
    await task.click();
    // ft_Y_17.AC21: the pictures carry no words; one is attached, and pressed again it comes off; words alone are enough
    await parent.getByRole('button', { name: 'Picture', exact: true }).click();
    const bed = parent.locator('.grid.pictures').getByRole('button', { name: 'Bed', exact: true });
    await expect(bed).toHaveText(/^\S+$/u);
    await bed.click();
    await expect(bed).toHaveAttribute('aria-pressed', 'true');
    await bed.click();
    await expect(bed).toHaveAttribute('aria-pressed', 'false');
    await task.fill('Tidy up');
    // ft_Y_17.AC23: split into steps, each with its own rule of who ticks
    await parent.getByRole('button', { name: 'Steps (the errand is done when every step is)' }).click();
    await parent.getByRole('button', { name: '+ Split into steps' }).click();
    await parent.getByRole('button', { name: '+ Add a step' }).click();
    await parent.getByRole('textbox', { name: 'Step 1' }).fill('Toys');
    await parent.getByRole('textbox', { name: 'Step 2' }).fill('Books');
    await parent.getByRole('radiogroup', { name: 'Who ticks' }).nth(1).getByRole('radio', { name: 'your child cannot tick yet' }).click();
    await expect(parent.locator('.item.dashed')).toContainText('Books');
    await parent.screenshot({ path: 'test-results/errands-phone-steps-form.png', fullPage: true });
    await parent.getByRole('button', { name: 'Send', exact: true }).click();
    await expect.poll(async () => (await list())?.errands[0]).toMatchObject({ state: 'open', steps: [{ id: 'p1', words: 'Toys', state: 'open' }, { id: 'p2', words: 'Books', state: 'open', tick: 'locked' }] });
    expect((await list())?.errands[0]?.picture).toBeUndefined();
    // ft_Y_17.AC24: more errands for the open list, the others staying as they are
    await task.click();
    await task.fill('Feed the cat');
    await parent.getByRole('button', { name: 'Who ticks', exact: true }).click();
    await parent.getByRole('radio', { name: 'the tick counts' }).click();
    await parent.getByRole('button', { name: 'Send', exact: true }).click();
    await expect.poll(async () => (await list())?.errands.map((e) => [e.id, e.tick ?? 'ask'])).toEqual([['e1', 'ask'], ['e2', 'free']]);
    // ft_Y_17.AC22 ft_Y_17.AC42: a sent errand is changed by its ✎: a step is allowed to be ticked, shown before it is kept
    await parent.screenshot({ path: 'test-results/errands-phone-open-list.png', fullPage: true });
    await parent.getByRole('button', { name: 'Change: Tidy up' }).click();
    await parent.getByRole('radiogroup', { name: 'Who ticks' }).nth(1).getByRole('radio', { name: 'the tick counts' }).click();
    await parent.getByRole('button', { name: 'Preview' }).click();
    await parent.getByRole('button', { name: 'Save the change' }).click();
    await expect.poll(async () => (await list())?.errands[0]?.steps?.[1]?.tick).toBe('free');
    await parent.getByRole('button', { name: 'Take back' }).first().click();
    await parent.getByRole('button', { name: 'Yes' }).click();
    await expect.poll(async () => list()).toBeNull();
    // ft_Y_17.AC25 ft_Y_17.AC26: a deliverer offered with its errands, a time limit, grace and auto-reject, previewed first
    // the deliverers have their own folder (ft_Y_17.AC41)
    await parent.getByRole('tab', { name: /Delivery/ }).click();
    await parent.getByRole('button', { name: 'Offer', exact: true }).first().click();
    await parent.getByLabel('A few words').fill('Hoover the hall');
    // the time limit opens from its ⏱ (lean start)
    await parent.getByRole('button', { name: 'Time limit' }).click();
    await parent.getByRole('button', { name: '30 min' }).click();
    await parent.getByRole('button', { name: '2 × 10 min' }).click();
    await parent.getByRole('button', { name: 'It closes by itself' }).click();
    await parent.getByRole('button', { name: 'Preview' }).click();
    await expect(parent.getByRole('heading', { name: 'Preview: what Pizza courier asks for Pizza' })).toBeVisible();
    await parent.screenshot({ path: 'test-results/errands-phone-offer-preview.png', fullPage: true });
    await parent.getByRole('button', { name: 'Offer it' }).click();
    const offers = () => page.evaluate(async (player) => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      return read.ok ? (read.book as { offers?: { player: string }[] }).offers?.filter((o) => o.player === player) ?? [] : null;
    }, player);
    await expect.poll(offers).toEqual([{ player, deliverer: 'pizza-courier', errands: [{ words: 'Hoover the hall' }], minutes: 30, grace: { count: 2, minutes: 10 }, autoReject: true, by: { owner: expect.any(String), name: expect.any(String) } }]);
    await expect(parent.getByText('Offered', { exact: true })).toBeVisible();
    await parent.screenshot({ path: 'test-results/errands-phone-offers.png', fullPage: true });
    await parent.getByRole('button', { name: 'Take back' }).first().click();
    await parent.getByRole('button', { name: 'Yes' }).click();
    await expect.poll(offers).toEqual([]);
    // ft_Y_17.AC30: a list that repeats at a time on chosen weekdays, previewed first, then stopped (asked first)
    // repeating lists have their own folder (ft_Y_17.AC41)
    await parent.getByRole('tab', { name: /Routines/ }).click();
    // ft_Y_17.AC41: the page takes the shade of the folder open
    await expect(parent.locator('html')).toHaveAttribute('data-folder', 'routines');
    await parent.getByRole('button', { name: '+ New repeating list' }).click();
    await parent.getByLabel('A few words').fill('Water the plants');
    await parent.getByLabel('Time').fill('18:30');
    await parent.getByRole('button', { name: 'Sa', exact: true }).click();
    await parent.getByRole('button', { name: 'Su', exact: true }).click();
    await parent.screenshot({ path: 'test-results/errands-phone-repeat-form.png', fullPage: true });
    await parent.getByRole('button', { name: 'Preview' }).click();
    await expect(parent.getByText('⏰ 18:30 · Mo Tu We Th Fr')).toBeVisible();
    await parent.screenshot({ path: 'test-results/errands-phone-repeat-preview.png', fullPage: true });
    await parent.getByRole('button', { name: 'Repeat it' }).click();
    const repeating = () => page.evaluate(async (player) => {
      const read = await window.__game.registry.get('context').teacher.home.readBook();
      return read.ok ? (read.book as { schedules?: { player: string }[] }).schedules?.filter((r) => r.player === player) ?? [] : null;
    }, player);
    // no reward unless one is chosen (ft_Y_17.AC32)
    await expect.poll(repeating).toEqual([{ id: expect.any(String), player, errands: [{ words: 'Water the plants' }], carrier: { kind: 'kiur' }, prize: { kind: 'none' }, at: 18 * 60 + 30, days: [0, 1, 2, 3, 4], colour: 0, by: { owner: expect.any(String), name: expect.any(String) } }]);
    await parent.screenshot({ path: 'test-results/errands-phone-repeats.png', fullPage: true });
    await parent.getByRole('button', { name: 'Stop', exact: true }).click();
    await parent.getByRole('button', { name: 'Yes' }).click();
    await expect.poll(repeating).toEqual([]);
    await parent.close();
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn off'));
    await expect.poll(() => words(page)).toContain('Helper off');
    expectNoErrors(errors);
  });

  test("ft_Y_17.AC27 ft_Y_17.AC28 the errand manager opens the parent's page at the desk, with coins once a phone lets it, and items another power user set show as theirs", async ({ page, context, browser }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openErrands(page);
    await expect.poll(() => words(page)).toContain('Turn');
    if ((await words(page)).includes('Turn on')) await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Turn on'));
    await expect.poll(() => words(page)).toContain('Helper on');
    await pairMine(page, true);
    const shown = await page.evaluate(() => window.__game.scene.getScene('teacherHome').shown);
    const me = await page.evaluate(() => {
      const { profile } = (window.__game.registry.get('context') as { profiles: { profile: { id: string; name: string } } }).profiles;
      return { owner: profile.id, name: profile.name };
    });
    // a player whose open list has an errand the other power user set
    const player = 'e2e-desk';
    await page.evaluate(async (player) => {
      type Book = { players: { id: string }[]; lists: { player: string }[]; offers?: { player: string }[] };
      const done = await window.__game.registry.get('context').teacher.home.change((book: Book) => ({ ok: true, book: {
        ...book,
        players: [...book.players.filter((p) => p.id !== player).slice(-8), { id: player, name: 'Dee' }],
        lists: [...book.lists.filter((l) => l.player !== player), {
          id: `l-desk-${Date.now().toString(16)}`, player, carrier: { kind: 'kiur' }, prize: { kind: 'game-coins', count: 2 }, state: 'delivered',
          errands: [{ id: 'e1', words: 'Water the plants', state: 'open', lineOwed: false, by: { owner: 'e2e-other', name: 'Jaan' } }],
        }],
        offers: (book.offers ?? []).filter((o) => o.player !== player),
      } }));
      if (!done.ok) throw new Error(`the book was not written: ${done.why}`);
    }, player);
    const read = () => page.evaluate(async (player) => {
      const got = await window.__game.registry.get('context').teacher.home.readBook();
      type E = { words: string; by?: { owner: string; name: string } };
      const b = got.ok ? got.book as { coinCents: number; desk?: string; lists: { player: string; state: string; errands: E[] }[] } : null;
      return b ? { coinCents: b.coinCents, desk: b.desk ?? null, errands: b.lists.find((l) => l.player === player && (l.state === 'sent' || l.state === 'delivered'))?.errands ?? [] } : null;
    }, player);

    // the desk: the parent's page in a window of its own on the game's port, with no key; the power user goes with it
    const [deskPage] = await Promise.all([context.waitForEvent('page'), clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Errands here'))]);
    await deskPage.waitForLoadState();
    expect(new URL(deskPage.url()).port).toBe(new URL(page.url()).port);
    await expect(deskPage.getByText(`${me.name} at the desk`)).toBeVisible();
    await deskPage.getByRole('button', { name: 'Dee' }).click();
    // ft_Y_17.AC28: the other power user's errand carries their name and its own look; one added here is stamped as mine
    await expect(deskPage.locator('.item.theirs')).toHaveCount(1);
    await expect(deskPage.locator('.item.theirs .by')).toHaveText(/Jaan$/u);
    await sendTask(deskPage, 'Feed the cat');
    await expect.poll(async () => (await read())?.errands.map((e) => [e.words, e.by?.owner])).toEqual([['Water the plants', 'e2e-other'], ['Feed the cat', me.owner]]);
    await expect(deskPage.locator('.item.theirs')).toHaveCount(1);
    await deskPage.screenshot({ path: 'test-results/errands-desk-theirs.png', fullPage: true });
    // ft_Y_17.AC45: on the laptop's wide window the list, the ring and the settings stand side by side, with no subtabs
    await deskPage.setViewportSize({ width: 1600, height: 900 });
    await expect(deskPage.locator('.columns .column')).toHaveCount(3);
    await expect(deskPage.getByRole('tab', { name: 'Settings' })).toHaveCount(0);
    const tops = await deskPage.locator('.columns .column').evaluateAll((cs) => cs.map((c) => Math.round(c.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
    await deskPage.screenshot({ path: 'test-results/errands-desk-wide.png' });
    // narrowed, the same desk goes back to the phone's subtabs
    await deskPage.setViewportSize({ width: 800, height: 900 });
    await expect(deskPage.locator('.columns')).toHaveCount(0);
    await expect(deskPage.getByRole('tab', { name: 'Settings' })).toBeVisible();
    await deskPage.setViewportSize({ width: 1600, height: 900 });

    // ft_Y_17.AC27: no coins at the desk until a phone lets it
    await expect(deskPage.getByText('The desk changes no coins yet.', { exact: false })).toBeVisible();
    const before = (await read())!.coinCents;
    const other = before === 100 ? '1.50 €' : '1.00 €';
    await openMore(deskPage);
    await deskPage.getByRole('button', { name: other }).click();
    await deskPage.getByRole('button', { name: 'Yes' }).click();
    await expect(deskPage.getByText('Not saved: the desk changes coins only', { exact: false })).toBeVisible();
    expect((await read())!.coinCents).toBe(before);
    // the phone with the coin check lets it, asked first
    const phoneContext = await phone(browser, shown.status!.homePort);
    const mine = await phoneContext.newPage();
    await mine.goto(`http://${PHONE_HOST}:${shown.status!.homePort}/?lang=en#k=${shown.key!}`);
    await mine.getByRole('button', { name: 'Dee' }).click();
    await openMore(mine);
    await mine.getByRole('button', { name: 'Let the desk change coins' }).click();
    await expect(mine.getByText('could then give themselves coins without you seeing it', { exact: false })).toBeVisible();
    await mine.getByRole('button', { name: 'Yes' }).click();
    await expect(mine.getByText('The desk on the laptop changes coins too.')).toBeVisible();
    await expect.poll(async () => (await read())?.desk).toMatch(/^[0-9a-f]{64}$/u);
    // now the desk changes coins, and the phone's record still holds
    await deskPage.reload();
    await deskPage.getByRole('button', { name: 'Dee' }).click();
    await expect(deskPage.getByText('The desk changes no coins yet.', { exact: false })).toHaveCount(0);
    await openMore(deskPage);
    await deskPage.getByRole('button', { name: other }).click();
    await deskPage.getByRole('button', { name: 'Yes' }).click();
    await expect.poll(async () => (await read())?.coinCents).not.toBe(before);
    await mine.reload();
    await mine.getByRole('button', { name: 'Dee' }).click();
    await expect(mine.locator('.mismatch')).toHaveCount(0);
    // and stopped from the phone, the desk changes none again
    await openMore(mine);
    await mine.getByRole('button', { name: 'Stop coins on the desk' }).click();
    await mine.getByRole('button', { name: 'Yes' }).click();
    await expect.poll(async () => (await read())?.desk).toBeNull();
    await phoneContext.close();
    await deskPage.close();
    expectNoErrors(errors);
  });
});
