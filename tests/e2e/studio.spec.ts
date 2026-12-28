import type { Page } from '@playwright/test';
import { clickButton, expectNoErrors, openGame, profileButton, sceneButton, waitForScene } from './helpers';
import { expect, test } from './fixtures';

/**
 * The lesson studio (ft_1_43): from the menu through the teacher's gate to the Studio button, which opens the studio in a
 * new tab; a shipped lesson copied into the teacher's lessons is kept, undone and redone; a tab opened any other way stays shut.
 */

async function toStudio(page: Page) {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
  const popup = page.waitForEvent('popup');
  await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Studio'));
  const studio = await popup;
  await studio.waitForLoadState();
  return { errors, studio };
}

/** Presses the staff of the desk's picture `up` half staff spaces over note `midi`, `along` staff spaces to its right. */
async function pressStaff(studio: Page, midi: number, up: number, along = 0) {
  const head = (await studio.locator(`svg.stage [data-note="${midi}"]`).boundingBox())!;
  const space = head.height; // a head fills the space between two lines
  await studio.mouse.click(head.x + head.width / 2 + along * space, head.y + head.height / 2 - (up * space) / 2);
}

/** The first player opens a lesson given to them: their room, the wall chart's road, the lesson's node. */
async function openFromRoad(page: Page, name: string) {
  await page.evaluate(() => { (window.__game.scene.getScene('teacherPlans') as unknown as { scene: { start(k: string): void } }).scene.start('profiles'); });
  await waitForScene(page, 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  await expect.poll(async () => (await sceneButton(page, 'profile', 'Your road')) >= 0).toBe(true);
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your road'));
  await waitForScene(page, 'road');
  await expect.poll(async () => (await sceneButton(page, 'road', name)) >= 0).toBe(true);
  await clickButton(page, 'road', await sceneButton(page, 'road', name));
  await waitForScene(page, 'lesson');
}

/** The student's window of live mode as the tests open the game: its virtual piano, its timer loop. */
async function playsAsTests(studio: Page) {
  await studio.context().route(/index\.html\?.*live=/, async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.has('device')) return route.fallback();
    await route.fulfill({ status: 302, headers: { location: `${url.toString()}&device=virtual&loop=timer&players=test&intro=0&learn=0` } });
  });
}

/** Looks for a shipped lesson by its name: the areas are closed until then. */
const find = (studio: Page, word: string) => studio.locator('[data-action="find"]').fill(word);

test.describe('the lesson studio (ft_1_43)', () => {
  test('ft_1_43.AC1 ft_1_43.AC4 the teacher opens the studio from the register, copies a shipped lesson, undoes and redoes it, and finds it kept', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    const mine = studio.locator('[data-part="mine"]');
    await expect(mine).toContainText('No lesson of yours yet');
    await find(studio, 'half steps');
    // the shipped lesson's steps are shown before it is copied (d286)
    const shipped = studio.locator('[data-shipped="half-step"]');
    await expect(shipped).toContainText('Half steps');
    await expect(shipped.locator('.signs')).toHaveAttribute('title', 'Show, Copy, Pitfall, Try, Play along, Check');

    await shipped.getByRole('button', { name: /Copy to mine/ }).click();
    await expect(mine.locator('[data-lesson="my-half-step"]')).toContainText('from Half steps, version 1');

    await studio.getByRole('button', { name: 'Undo' }).click();
    await expect(mine.locator('[data-lesson]')).toHaveCount(0);
    await studio.keyboard.press('Control+Shift+Z');
    await expect(mine.locator('[data-lesson="my-half-step"]')).toHaveCount(1);

    // kept as it was made: once it says saved, a reload of the tab reads it back
    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);
    await studio.reload();
    await expect(studio.locator('[data-lesson="my-half-step"]')).toHaveCount(1);
    // the lock shuts the studio
    await studio.getByRole('button', { name: 'Lock' }).click();
    await expect(studio.locator('body')).toContainText('Open the studio from the teacher\'s register');
    expectNoErrors(errors);
  });

  test('ft_1_43 rule 1: any shipped lesson is found and copied, and a lesson is named, doubled, removed and brought back on its row', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    // an area opens on a press; a word finds a lesson in any
    await studio.locator('[data-area="H"] summary').click();
    await expect(studio.locator('[data-shipped="cadences"]')).toBeVisible();
    await find(studio, 'tritone');
    await expect(studio.locator('[data-shipped]')).toHaveCount(1);
    await studio.locator('[data-shipped="tritone"]').getByRole('button', { name: /Copy to mine/ }).click();
    const rows = studio.locator('[data-part="mine"] [data-lesson]');
    const name = (n: number) => rows.nth(n).locator('input.title');
    // typed and left by a press on another button of the page: the name is kept and the press still lands
    await name(0).fill('Tritones for Tuesday');
    await rows.nth(0).locator('[data-action="duplicate"]').click();
    await expect(name(0)).toHaveValue('Tritones for Tuesday');
    await expect(name(1)).toHaveValue('Tritones for Tuesday (copy)');
    // Ctrl+Z in a text box is the box's own, and a name being typed is not said to be saved
    await name(1).pressSequentially('x');
    await expect(studio.locator('.saved')).toContainText('Saving');
    await studio.keyboard.press('Control+z');
    await expect(rows).toHaveCount(2);
    await name(1).fill('Tritones for Tuesday (copy)');
    await rows.nth(0).locator('[data-action="remove"]').click();
    await expect(rows).toHaveCount(1);
    await studio.locator('[data-part="removed"] button').click();
    await expect(rows).toHaveCount(2);
    await rows.nth(0).getByRole('button', { name: /Open/ }).click();
    await expect(studio.locator('.deskHead h2')).toHaveText('Tritones for Tuesday');
    expectNoErrors(errors);
  });

  test('ft_1_43 rule 3: the teacher writes a lesson on the picture of the student\'s screen, with a teacher-only note beside it, and leaving it keeps a new version', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    await studio.locator('#topic').selectOption('D1');
    await studio.getByRole('button', { name: /New lesson/ }).click();
    const desk = studio.locator('[data-part="desk"]');
    await expect(desk).toBeVisible();
    // the six steps of the default template along the foot
    await expect(studio.locator('[data-step]')).toHaveCount(6);

    // words on the teacher's card, on the picture
    await studio.locator('[data-block-type="say"]').click();
    await expect(studio.locator('[data-part="tools"] textarea')).toBeFocused();
    await studio.keyboard.type('Count the keys.');
    await studio.keyboard.press('Tab');
    await expect(studio.locator('svg.stage')).toContainText('Count the keys.');

    // a staff, and a note put on its G line by a click
    await studio.locator('[data-block-type="staff"]').click();
    await expect(studio.locator('svg.stage [data-note]')).toHaveCount(1);
    await expect(studio.locator('svg.stage [data-chosen]')).toHaveCount(1);
    await pressStaff(studio, 60, 4, 6);
    await expect(studio.locator('svg.stage [data-note="67"]')).toHaveCount(1);
    // the teacher's card has a band of its own: it never covers the staff
    const card = (await studio.locator('svg.stage .card').boundingBox())!;
    const staffTop = (await studio.locator('svg.stage [data-hit="staff"]').boundingBox())!;
    expect(card.y).toBeGreaterThan(staffTop.y + staffTop.height);

    // the teacher's own note is beside the picture, never on it
    await studio.locator('[data-block-type="note"]').click();
    await studio.locator('[data-part="teacher-notes"] textarea').fill('Watch the wrist.');
    await studio.locator('[data-part="teacher-notes"] textarea').press('Tab');
    await expect(studio.locator('[data-part="teacher-notes"] textarea')).toHaveValue('Watch the wrist.');
    await expect(studio.locator('svg.stage')).not.toContainText('Watch the wrist.');

    // a step added after the first
    await studio.locator('.stepTools select').selectOption('explain');
    await expect(studio.locator('[data-step]')).toHaveCount(7);

    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);
    await studio.getByRole('button', { name: /My lessons/ }).click();
    await expect(studio.locator('[data-part="mine"] [data-lesson]')).toContainText('version 2');

    // a lesson still open on the desk when the tab goes: the edit is kept, and the next start makes its version, once
    await studio.locator('[data-part="mine"] [data-lesson]').getByRole('button', { name: /Open/ }).click();
    await studio.locator('.stepTools select').selectOption('explain');
    await expect(studio.locator('[data-step]')).toHaveCount(8);
    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);
    for (let start = 0; start < 2; start++) {
      await studio.reload();
      await expect(studio.locator('[data-part="mine"] [data-lesson]')).toContainText('version 3');
      await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);
    }
    expectNoErrors(errors);
  });

  test('ft_1_43 rule 3: the staff is the student\'s own: sharps, chords, a key signature and both clefs, each note chosen and changed on it', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    await studio.locator('#topic').selectOption('D1');
    await studio.getByRole('button', { name: /New lesson/ }).click();
    await studio.locator('[data-block-type="staff"]').click();
    const notes = () => studio.locator('svg.stage [data-note]').evaluateAll((heads) => heads.map((head) => Number(head.getAttribute('data-note'))));
    const chosen = studio.locator('[data-note-name]');
    // the note a press would put shows first (d286), then goes in, chosen
    const head = (await studio.locator('svg.stage [data-note="60"]').boundingBox())!;
    await studio.mouse.move(head.x + 100, head.y);
    await expect(studio.locator('svg.stage [data-ghost]')).toHaveCount(1);
    await pressStaff(studio, 60, 3, 6);
    await expect.poll(notes).toEqual([60, 65]);
    await expect(chosen).toHaveAttribute('data-note-name', 'F4');
    await studio.keyboard.press('#');
    await expect(chosen).toHaveAttribute('data-note-name', 'F#4');
    // over a note: its chord
    await pressStaff(studio, 60, 2);
    await expect.poll(notes).toEqual([60, 64, 66]);
    // the key signature keeps the sounds
    await studio.getByLabel('Key signature').selectOption('1');
    await expect.poll(notes).toEqual([60, 64, 66]);
    await pressStaff(studio, 60, 0);
    await expect(chosen).toHaveAttribute('data-note-name', 'C4');
    // a press that cannot put a note (off the keyboard) leaves the note chosen as it is
    await pressStaff(studio, 60, 26, 3);
    await expect.poll(notes).toEqual([60, 64, 66]);
    await expect(chosen).toHaveAttribute('data-note-name', 'C4');
    // ft_1_44 rule 7: only the marks true of the notes are offered, and one put on shows on the picture
    const third = studio.locator('[data-mark-kind="majorThird"]');
    await expect(third).toHaveAttribute('aria-pressed', 'false');
    await expect(studio.locator('[data-mark-kind="minorThird"]')).toHaveCount(0);
    await third.click();
    await expect(third).toHaveAttribute('aria-pressed', 'true');
    await expect(studio.locator('svg.stage [data-staff-mark="majorThird:0:1"]')).toHaveCount(1);
    await studio.getByLabel('Mark from C4 to').selectOption('0');
    await studio.locator('[data-mark-kind="subdominant"]').click();
    await expect(studio.locator('svg.stage [data-staff-mark]')).toHaveCount(2);
    // undo goes back to the marks of the whole chord
    await studio.keyboard.press('Control+z');
    await expect(studio.locator('svg.stage [data-staff-mark]')).toHaveCount(1);
    await expect(studio.getByLabel('Mark from C4 to')).toHaveValue('');
    // a mark's button under the pointer shows its mark before it is put on
    await studio.getByLabel('Mark from C4 to').selectOption('0');
    await studio.locator('[data-mark-kind="subdominant"]').hover();
    await expect(studio.locator('svg.stage [data-staff-mark]')).toHaveCount(2);
    await studio.mouse.move(2, 2);
    await expect(studio.locator('svg.stage [data-staff-mark]')).toHaveCount(1);
    await studio.locator('[data-mark-kind="subdominant"]').click();
    await expect(studio.locator('svg.stage [data-staff-mark]')).toHaveCount(2);
    // a list in use keeps the arrows: they step through the signatures, and the note stays
    await studio.getByLabel('Key signature').focus();
    for (const fifths of ['2', '3']) {
      await studio.keyboard.press('ArrowDown');
      await expect(studio.getByLabel('Key signature')).toHaveValue(fifths);
      await expect(studio.getByLabel('Key signature')).toBeFocused();
    }
    await studio.getByLabel('Key signature').selectOption('1');
    await expect.poll(notes).toEqual([60, 64, 66]);
    // an octave down: the bass staff joins
    await studio.getByRole('button', { name: 'An octave down' }).click();
    await expect.poll(notes).toEqual([48, 64, 66]);
    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);

    // the lesson screen shows the same notes, written the same
    const opened = studio.waitForEvent('popup');
    await studio.locator('[data-action="play-step"]').click();
    const game = await opened;
    await game.waitForLoadState();
    await game.goto(`${game.url()}&device=virtual&loop=timer&players=test&intro=0&learn=0`);
    await game.waitForFunction(() => (window as { __game?: unknown }).__game !== undefined);
    await waitForScene(game, 'lesson');
    const staff = await game.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as { run: { playing(): { staff: { notes: number[]; chords?: number[]; fifths?: number; marks: { kind: string }[] } } } }).run.playing().staff);
    expect(staff).toMatchObject({ notes: [48, 64, 66], chords: [2, 1], fifths: 1 });
    expectNoErrors(errors);
  });

  test('rule 5: the plan and topic chosen for a new one stay when the start page is drawn again', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    const from = studio.locator('#plan-from'), topic = studio.locator('#topic');
    await from.selectOption({ index: 1 });
    await topic.selectOption('D1');
    const chosen = await from.inputValue();
    expect(chosen).not.toBe('');
    // a lesson copied draws the page again, as the students' saves do once they are read
    await find(studio, 'half steps');
    await studio.locator('[data-shipped="half-step"]').getByRole('button', { name: /Copy to mine/ }).click();
    await expect(studio.locator('[data-lesson="my-half-step"]')).toHaveCount(1);
    await expect(from).toHaveValue(chosen);
    await expect(topic).toHaveValue('D1');
    await studio.locator('[data-action="new-plan"]').click();
    await expect(studio.locator('[data-box]').first()).toBeVisible();
    expectNoErrors(errors);
  });

  test('rule 9: a lesson prints as its steps with pictures and notes, a plan as its board and outline', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    const sheet = studio.locator('[data-part="print"]');
    // the browser's own print window cannot be seen by a test: what it is given is
    const print = async (on: boolean) => { await studio.emulateMedia({ media: on ? 'print' : 'screen' }); await studio.evaluate((type) => window.dispatchEvent(new Event(type)), on ? 'beforeprint' : 'afterprint'); };
    await find(studio, 'half steps');
    await studio.locator('[data-shipped="half-step"]').getByRole('button', { name: /Copy to mine/ }).click();
    await studio.locator('[data-lesson="my-half-step"]').getByRole('button', { name: /Open/ }).click();
    await studio.locator('[data-block-type="note"]').click();
    await studio.locator('[data-part="teacher-notes"] textarea').fill('Sing it first');
    await studio.locator('[data-part="teacher-notes"] textarea').blur();
    await expect(studio.locator('[data-action="print"]')).toHaveCount(1);
    await print(true);
    await expect(sheet.locator('.printStep')).toHaveCount(6);
    await expect(sheet.locator('.stage').first()).toBeVisible();
    await expect(sheet).toContainText('Sing it first');
    await expect(studio.locator('.top')).toBeHidden();
    await expect(studio.locator('[data-part="desk"]')).toBeHidden();
    await studio.screenshot({ path: 'test-results/studio-print-lesson.png', fullPage: true });
    await print(false);
    await expect(sheet).toHaveCount(0);
    await studio.getByRole('button', { name: /My lessons/ }).click();

    await studio.locator('#plan-from').selectOption({ index: 1 });
    await studio.locator('[data-action="new-plan"]').click();
    await expect(studio.locator('[data-part="plan-desk"]')).toHaveCount(1);
    await print(true);
    await expect(sheet.locator('.board')).toBeVisible();
    expect(await sheet.locator('li').count()).toBe(await sheet.locator('[data-box]').count());
    await studio.screenshot({ path: 'test-results/studio-print-plan.png', fullPage: true });
    await print(false);
    expectNoErrors(errors);
  });

  test('rule 7: a lesson is taught in live mode: the student\'s window follows the teacher\'s step, never gets a teacher\'s note, and shows what the pen draws', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    await playsAsTests(studio);
    await find(studio, 'half steps');
    await studio.locator('[data-shipped="half-step"]').getByRole('button', { name: /Copy to mine/ }).click();
    await studio.locator('[data-lesson="my-half-step"]').getByRole('button', { name: /Open/ }).click();
    await expect(studio.locator('[data-part="desk"]')).toHaveCount(1);
    await studio.locator('[data-block-type="note"]').click();
    await studio.locator('[data-part="teacher-notes"] textarea').fill('Sing it first');
    await studio.locator('[data-part="teacher-notes"] textarea').blur();
    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);

    const opened = studio.waitForEvent('popup');
    await studio.locator('[data-action="teach"]').click();
    const game = await opened;
    await game.waitForFunction(() => (window as { __game?: unknown }).__game !== undefined);
    await waitForScene(game, 'lesson');
    await expect(studio.locator('[data-screen="there"] img[data-picture]')).toHaveCount(1);
    await expect(studio.locator('[data-part="notes-now"]')).toContainText('Sing it first');
    const at = () => game.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as { run: { at(): number } }).run.at());
    const said = await game.evaluate(() => JSON.stringify((window.__game.scene.getScene('lesson') as unknown as { source: unknown }).source));
    expect(said).not.toContain('Sing it first');

    // the teacher's press moves the student's window, and the student's window moves the teacher's
    await studio.locator('[data-live-to="3"]').click();
    await expect.poll(at).toBe(3);
    await expect(studio.locator('[data-live-step="3"]')).toHaveCount(1);
    await game.keyboard.press('PageUp');
    await expect.poll(at).toBe(2);
    await expect(studio.locator('[data-live-step="2"]')).toHaveCount(1);

    // a stroke on the teacher's picture shows at the same place on the student's screen
    const draw = async (on: Page, from: [number, number], to: [number, number]) => {
      await expect(on.locator('[data-part="glass"].writes')).toHaveCount(1);
      const box = (await on.locator('[data-part="glass"]').boundingBox())!;
      await on.mouse.move(box.x + from[0] * box.width, box.y + from[1] * box.height);
      await on.mouse.down();
      await on.mouse.move(box.x + to[0] * box.width, box.y + to[1] * box.height, { steps: 8 });
      await on.mouse.up();
    };
    const strokes = (on: Page) => on.locator('[data-stroke]');
    await draw(studio, [0.3, 0.4], [0.6, 0.5]);
    await expect(strokes(game)).toHaveCount(1);
    const middle = async (on: Page) => { const box = (await on.locator('[data-part="glass"]').boundingBox())!, s = (await strokes(on).first().boundingBox())!; return [(s.x + s.width / 2 - box.x) / box.width, (s.y + s.height / 2 - box.y) / box.height]; };
    const [x, y] = await middle(game);
    expect(x).toBeCloseTo(0.45, 1);
    expect(y).toBeCloseTo(0.45, 1);
    await studio.screenshot({ path: 'test-results/studio-live.png' });

    // the pen on the student's own screen: taken up, drawn with, put down with Esc, which does not leave the lesson
    await game.getByRole('button', { name: 'Take up the pen' }).click();
    await draw(game, [0.5, 0.7], [0.7, 0.7]);
    await expect(strokes(studio)).toHaveCount(2);
    await game.screenshot({ path: 'test-results/studio-live-student.png' });
    await game.keyboard.press('Escape');
    await expect(game.getByRole('button', { name: 'Take up the pen' })).toHaveCount(1);
    await waitForScene(game, 'lesson');
    // kept in the lesson from here, held to its notes by the student's window; one more stroke can be kept too
    await studio.locator('[data-action="pen-keep"]').click();
    await expect(studio.locator('[data-action="pen-keep"]')).toBeDisabled();
    await expect(studio.locator('[data-action="pen-keep"]')).toContainText('✓');
    // cleared, brought back, and another step has a clean picture
    await studio.locator('[data-action="pen-clear"]').click();
    await expect(strokes(game)).toHaveCount(0);
    await studio.keyboard.press('Control+z');
    await expect(strokes(game)).toHaveCount(2);
    await studio.locator('[data-action="live-next"]').click();
    await expect(strokes(game)).toHaveCount(0);

    // the student's window closed by hand is told, and opened again at the step
    await game.close({ runBeforeUnload: false });
    await expect(studio.locator('[data-action="open-screen"]')).toHaveCount(1);
    const again = studio.waitForEvent('popup');
    await studio.locator('[data-action="open-screen"]').click();
    const second = await again;
    await expect(studio.locator('[data-screen="there"]')).toHaveCount(1);
    await expect(studio.locator('[data-live-step="3"]')).toHaveCount(1);
    // a drawing made before is there again; loaded again, it comes back to the teacher's step with it
    await studio.locator('[data-action="live-back"]').click();
    await expect(strokes(second)).toHaveCount(2);
    await second.reload();
    await expect(studio.locator('[data-screen="there"][data-screen]')).toHaveCount(1);
    await expect.poll(() => second.evaluate(() => (window.__game?.scene.getScene('lesson') as unknown as { run?: { at(): number } } | undefined)?.run?.at())).toBe(2);
    await expect(strokes(second)).toHaveCount(2);
    // ending the lesson closes it and goes back to the desk
    const gone = second.waitForEvent('close');
    await studio.locator('[data-action="end-live"]').click();
    await gone;
    await expect(studio.locator('[data-part="desk"]')).toHaveCount(1);
    // the drawing kept stands on the step's picture, and Undo takes it out of the lesson again
    await studio.locator('[data-step="2"]').click();
    await expect(studio.locator('[data-kept]')).toHaveCount(2);
    await studio.locator('[data-kept]').first().click();
    await expect(studio.locator('[data-action="stroke-back"]')).toHaveCount(1);
    await studio.screenshot({ path: 'test-results/studio-kept.png' });
    await studio.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(studio.locator('[data-kept]')).toHaveCount(0);
    expectNoErrors(errors);
  });

  test('rule 7: ending a live lesson asks once about drawings not kept, and a step the student finishes waits for the pen to lift', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    await playsAsTests(studio);
    await find(studio, 'half steps');
    await studio.locator('[data-shipped="half-step"]').getByRole('button', { name: /Copy to mine/ }).click();
    await studio.locator('[data-lesson="my-half-step"]').getByRole('button', { name: /Open/ }).click();
    const teach = async () => {
      const opened = studio.waitForEvent('popup');
      await studio.locator('[data-action="teach"]').click();
      const game = await opened;
      await expect(studio.locator('[data-screen="there"] img[data-picture]')).toHaveCount(1);
      // a step that waits for the student; the first goes on by itself once it is heard
      await studio.locator('[data-live-to="1"]').click();
      await expect(studio.locator('[data-live-step="1"]')).toHaveCount(1);
      return game;
    };
    const game = await teach();
    const glass = studio.locator('[data-part="glass"]'), strokes = studio.locator('[data-stroke]'), ask = studio.locator('[data-part="live-ask"]');
    const box = (await glass.boundingBox())!;
    const to = (x: number, y: number) => studio.mouse.move(box.x + x * box.width, box.y + y * box.height, { steps: 6 });

    const down = async () => { await expect(studio.locator('[data-part="glass"].writes')).toHaveCount(1); await studio.mouse.down(); };
    // the lesson goes on under a stroke: the picture and the stroke stay until the pen lifts
    await to(0.3, 0.4);
    await down();
    await to(0.4, 0.5);
    await expect(game.locator('[data-stroke]')).toHaveCount(1);
    const picture = () => studio.locator('[data-part="live-frame"] img').getAttribute('src');
    await game.keyboard.press('PageDown');
    await expect(studio.locator('[data-live-step="2"]')).toHaveCount(1);
    await expect(game.locator('[data-stroke]')).toHaveCount(0);
    const before = await picture();
    await to(0.7, 0.5);
    await expect(strokes).toHaveCount(1);
    expect(await picture()).toBe(before);
    await studio.mouse.up();
    await expect(strokes).toHaveCount(0);
    await expect.poll(picture).not.toBe(before);
    // whole on the step it was begun on
    await studio.locator('[data-action="live-back"]').click();
    await expect(strokes).toHaveCount(1);
    expect((await strokes.boundingBox())!.width / box.width).toBeGreaterThan(0.38);

    // a second step drawn over; the arrows are not for the lesson while End asks, and Esc goes back to it
    await studio.locator('[data-live-to="3"]').click();
    await expect(studio.locator('[data-live-step="3"]')).toHaveCount(1);
    await to(0.4, 0.3);
    await down();
    await to(0.5, 0.45);
    await studio.mouse.up();
    await expect(game.locator('[data-stroke]')).toHaveCount(1);
    await studio.locator('[data-action="end-live"]').click();
    await expect(ask.locator('[data-ask-step]')).toHaveCount(2);
    await studio.screenshot({ path: 'test-results/studio-live-ask.png' });
    await studio.keyboard.press('ArrowLeft');
    await studio.keyboard.press('Escape');
    await expect(ask).toHaveCount(0);
    await expect(studio.locator('[data-live-step="3"]')).toHaveCount(1);
    // a step's name goes there
    await studio.locator('[data-action="end-live"]').click();
    await ask.locator('[data-ask-step="1"]').click();
    await expect(ask).toHaveCount(0);
    await expect(studio.locator('[data-live-step="1"]')).toHaveCount(1);

    // kept from the question, though the student's window is closed by then
    await game.close({ runBeforeUnload: false });
    await expect(studio.locator('[data-action="open-screen"]')).toHaveCount(1);
    await studio.locator('[data-action="end-live"]').click();
    await studio.locator('[data-action="ask-keep"]').click();
    await expect(studio.locator('[data-part="desk"]')).toHaveCount(1);
    // a step without a staff of its own does not draw it on the desk's picture yet, so its blocks are counted
    const blocks = (at: number) => studio.locator(`[data-step="${at}"] .count`);
    await expect(blocks(1)).toContainText('▦ 2');
    await expect(blocks(3)).toContainText('▦ 3');

    // ended without them, the lesson stays as it was
    const second = await teach();
    await to(0.4, 0.3);
    await down();
    await to(0.5, 0.45);
    await studio.mouse.up();
    await studio.locator('[data-action="end-live"]').click();
    await expect(ask.locator('[data-ask-step]')).toHaveCount(1);
    const gone = second.waitForEvent('close');
    await studio.locator('[data-action="ask-drop"]').click();
    await gone;
    await expect(studio.locator('[data-part="desk"]')).toHaveCount(1);
    await expect(blocks(1)).toContainText('▦ 2');
    expectNoErrors(errors);
  });

  test('ft_1_43.AC2 a lesson written in the studio plays in the lesson screen as written, from Play this step, and saves nothing', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    await studio.locator('#topic').selectOption('D1');
    await studio.getByRole('button', { name: /New lesson/ }).click();
    // step 1 (Show): the teacher's words and a staff of two notes, C and G
    await studio.locator('[data-block-type="say"]').click();
    await studio.locator('[data-part="tools"] textarea').fill('Count the keys.');
    await studio.locator('[data-part="tools"] textarea').press('Tab');
    await studio.locator('[data-block-type="staff"]').click();
    await pressStaff(studio, 60, 4, 6);
    await expect(studio.locator('svg.stage [data-note="67"]')).toHaveCount(1);
    // step 2 (Copy): a task, which plays the staff before it
    await studio.locator('[data-step="1"]').click();
    await studio.locator('[data-block-type="task"]').click();
    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);
    await studio.locator('[data-step="0"]').click();

    const opened = studio.waitForEvent('popup');
    await studio.locator('[data-action="play-step"]').click();
    const game = await opened;
    // the virtual keyboard and the timer loop of the tests (as openGame); the tab keeps its gate mark across the reload
    await game.waitForLoadState();
    await game.goto(`${game.url()}&device=virtual&loop=timer&players=test&intro=0&learn=0`);
    await game.waitForFunction(() => (window as { __game?: unknown }).__game !== undefined);
    // Show lasts two notes only: its step and the teacher's words by the hat (d326) are looked for inside the page, between its frames
    await game.waitForFunction(() => {
      const lesson = window.__game.scene.getScenes(true).find((s) => s.scene.key === 'lesson') as unknown as { run?: { step(): string }; root?: { list: { text?: string; visible?: boolean }[] } } | undefined;
      return lesson?.run?.step() === 'show' && lesson.root?.list.some((o) => o.visible === true && o.text === 'Count the keys.') === true;
    }, undefined, { polling: 50 });
    const run = () => game.evaluate(() => {
      const r = (window.__game.scene.getScene('lesson') as unknown as { run: { step(): string; current(): { answer: number[]; played: number } | null } }).run;
      return { step: r.step(), current: r.current() };
    });
    const press = (midi: number) => game.evaluate((m) => { window.__virtualDevice!.press(m, 80); window.__virtualDevice!.release(m); }, midi);
    // Kiur plays the two notes, then Copy asks them back
    await expect.poll(async () => (await run()).step, { timeout: 10_000 }).toBe('copy');
    expect((await run()).current!.answer).toEqual([60, 67]);
    await press(60);
    await press(67);
    // the four steps with nothing to play are watched: a key goes on through each
    for (const kind of ['pitfall', 'try', 'playAlong', 'check']) {
      await expect.poll(async () => (await run()).step).toBe(kind);
      await press(60);
    }
    await expect.poll(async () => (await run()).step).toBe('done');
    // nothing is kept from a lesson played from the studio
    const evidence = await game.evaluate(async () => (await (window.__game.registry.get('context').profiles.knowledge() as Promise<{ evidence: unknown[] }>)).evidence.length);
    expect(evidence).toBe(0);
    expectNoErrors(errors);
  });

  test('ft_1_43.AC8 a check asks a number of a topic\'s questions and gives its medal in the lesson screen', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    await studio.locator('#topic').selectOption('D1');
    await studio.getByRole('button', { name: /New lesson/ }).click();
    await expect(studio.locator('[data-part="no-medal"]')).toBeVisible();
    await studio.locator('[data-step="5"]').click();
    await studio.locator('[data-block-type="task"]').click();
    // with nothing to ask yet the picture says so
    await expect(studio.locator('svg.stage')).toContainText('Nothing to play yet');
    await studio.getByLabel('The student plays').selectOption({ label: 'Half steps' });
    await expect(studio.locator('svg.stage')).toContainText('Half steps ×8 🏅');
    await expect(studio.locator('[data-part="no-medal"]')).toHaveCount(0);
    // a number typed is not said to be saved, and stays when the press that leaves its box is on its own choice
    await studio.getByLabel('How many questions').fill('12');
    await expect(studio.locator('.saved')).toContainText('Saving');
    await studio.locator('[data-action="counted"]').click();
    await expect(studio.locator('svg.stage')).toContainText('Half steps ×12 🏅');
    // the task's words on the picture choose it, also over a staff, which keeps its notes
    await studio.locator('[data-block-type="staff"]').click();
    await studio.locator('svg.stage').getByText('Half steps ×12').click();
    await expect(studio.getByLabel('How many questions')).toHaveValue('12');
    await expect(studio.locator('svg.stage [data-note]')).toHaveCount(1);
    // and it stands clear of the staff: a note as high as C6 goes on and off beside a task
    await pressStaff(studio, 60, 14, 4);
    await expect(studio.locator('svg.stage [data-note="84"]')).toHaveCount(1);
    await studio.keyboard.press('Delete');
    await expect(studio.locator('svg.stage [data-note="84"]')).toHaveCount(0);
    await studio.locator('svg.stage').getByText('Half steps ×12').click();
    // the number typed and left by a press on Play this step: kept, and the press still lands
    const opened = studio.waitForEvent('popup');
    await studio.getByLabel('How many questions').fill('2');
    await studio.locator('[data-action="play-step"]').click();
    const game = await opened;
    await expect(studio.locator('svg.stage')).toContainText('Half steps ×2 🏅');
    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);
    await game.waitForLoadState();
    await game.goto(`${game.url()}&device=virtual&loop=timer&players=test&intro=0&learn=0`);
    await game.waitForFunction(() => (window as { __game?: unknown }).__game !== undefined);
    await waitForScene(game, 'lesson');
    const run = () => game.evaluate(() => {
      const r = (window.__game.scene.getScene('lesson') as unknown as { run: { step(): string; counted(): { at: number; of: number } | null; current(): { answer: number[]; played: number } | null; medal(): string | null } }).run;
      return { step: r.step(), counted: r.counted(), current: r.current(), medal: r.medal() };
    });
    expect((await run()).counted).toEqual({ at: 1, of: 2 });
    for (let i = 0; i < 2; i++) {
      const { current } = await run();
      for (const midi of current!.answer.slice(current!.played)) await game.evaluate((m) => { window.__virtualDevice!.press(m, 80); window.__virtualDevice!.release(m); }, midi);
    }
    await expect.poll(async () => (await run()).medal).toBe('gold');
    expectNoErrors(errors);
  });

  test('ft_1_43.AC7 a lesson of the teacher\'s is given on the Plans page, shows on the student\'s road, plays there and keeps its medal', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    await find(studio, 'half steps');
    await studio.locator('[data-shipped="half-step"]').getByRole('button', { name: /Copy to mine/ }).click();
    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);
    await studio.close();

    // the register's Plans page lists it under the plans to give; its form draws the road before Give keeps it (d286)
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Plans'));
    await waitForScene(page, 'teacherPlans');
    const row = 'Half steps';
    await expect.poll(async () => (await sceneButton(page, 'teacherPlans', row)) >= 0).toBe(true);
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', row));
    await expect.poll(async () => (await page.evaluate(() => (window.__game.scene.getScene('teacherPlans') as unknown as { preview: { nodes: { id: string }[] } | null }).preview?.nodes.map((n) => n.id)))).toEqual(['my-half-step']);
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Give'));
    await expect.poll(async () => page.evaluate(() => (window.__game.scene.getScene('teacherPlans') as unknown as { given: { plan: string; node?: string }[] }).given.map((a) => [a.plan, a.node]))).toEqual([['my-lessons', 'my-half-step']]);
    // given: ticked among the lessons to give, and listed on the left page by its name
    await expect.poll(async () => (await sceneButton(page, 'teacherPlans', `✓ ${row}`)) >= 0).toBe(true);
    expect(await sceneButton(page, 'teacherPlans', 'Half steps  Due -')).toBeGreaterThanOrEqual(0);

    await openFromRoad(page, row);

    // played on the keys to its medal, as a shipped lesson
    const run = () => page.evaluate(() => {
      const r = (window.__game.scene.getScene('lesson') as unknown as { run: { step(): string; current(): { answer: number[]; played: number } | null; medal(): string | null } }).run;
      return { step: r.step(), current: r.current(), medal: r.medal() };
    });
    const press = (midi: number) => page.evaluate((m) => { window.__virtualDevice!.press(m, 80); window.__virtualDevice!.release(m); }, midi);
    const playItem = async () => { const { current } = await run(); for (const midi of current!.answer.slice(current!.played)) await press(midi); };
    await expect.poll(async () => (await run()).step, { timeout: 10_000 }).toBe('copy');
    for (const kind of ['copy', 'pitfall']) {
      expect((await run()).step).toBe(kind);
      await playItem();
      await expect.poll(async () => (await run()).step).not.toBe(kind);
    }
    while ((await run()).step === 'try') await playItem();
    await playItem();
    await expect.poll(async () => (await run()).step).toBe('check');
    while ((await run()).step === 'check') await playItem();
    await expect.poll(async () => (await run()).medal).toBe('gold');
    const medals = () => page.evaluate(async () => (await (window.__game.registry.get('context').profiles.knowledge() as Promise<{ medals: Record<string, string> }>)).medals);
    await expect.poll(medals).toEqual({ 'my-half-step': 'gold' });
    // leaving goes back to the road, where the node now wears its medal
    await page.keyboard.press('Escape');
    await waitForScene(page, 'road');
    const state = () => page.evaluate(() => (window.__game.scene.getScene('road') as unknown as { shown: { nodes: { id: string; state: string }[] } | null }).shown?.nodes.map((n) => [n.id, n.state]));
    await expect.poll(state).toEqual([['my-half-step', 'done']]);
    expectNoErrors(errors);
  });

  test('ft_1_43.AC3 a plan is built by presses, a way dragged from box to box, a loop refused with its boxes shown, and the plan given stands on the student\'s road', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    await studio.locator('[data-action="new-plan"]').click();
    const box = (id: string) => studio.locator(`[data-box="${id}"]`), status = studio.locator('[data-part="plan-status"]');
    await expect(status).toContainText('nothing to play in it yet');
    const add = async (word: string, ref: string) => {
      await studio.locator('[data-action="find-part"]').fill(word);
      await studio.locator(`[data-part-ref="${ref}"]`).click();
      await expect(studio.locator('[data-box].on')).toHaveCount(1);
    };
    // each press puts the thing after the one before it
    await add('half steps', 'half-step');
    await add('whole steps', 'whole-step');
    await expect(studio.locator('[data-way="half-step>whole-step"]')).toHaveCount(1);
    await expect(status).toContainText('Ready');
    // a press beside the boxes chooses nothing: the next one stands by itself, until the dot under a box is dragged to it
    await studio.locator('svg.board').click({ position: { x: 3, y: 3 } });
    await expect(studio.locator('[data-part="goes"]')).toContainText('Starts a new road');
    await add('steps and skips', 'steps-and-skips');
    await expect(studio.locator('[data-way]')).toHaveCount(1);
    const drag = async (from: string, to: string) => {
      const dot = (await studio.locator(`[data-dot="${from}"] .dotInk`).boundingBox())!, at = (await box(to).locator('.boxBack').boundingBox())!;
      await studio.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
      await studio.mouse.down();
      await studio.mouse.move(at.x + 30, at.y + at.height / 2, { steps: 4 });
      await studio.mouse.up();
    };
    await drag('whole-step', 'steps-and-skips');
    await expect(studio.locator('[data-way="whole-step>steps-and-skips"]')).toHaveCount(1);
    // the last back to the first would have each wait for the other: not kept, and the boxes of the loop shown
    await drag('steps-and-skips', 'half-step');
    await expect(studio.getByRole('alert')).toContainText('would each wait for the other');
    await expect(studio.locator('[data-box].loop')).toHaveCount(3);
    await expect(studio.locator('[data-way]')).toHaveCount(2);
    await studio.getByRole('textbox', { name: 'Name of the plan' }).fill('Summer road');
    await studio.keyboard.press('Tab');
    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);
    await studio.close();

    // the Plans page lists it by its name; its form draws the road before Give keeps it (d286)
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Plans'));
    await waitForScene(page, 'teacherPlans');
    await expect.poll(async () => (await sceneButton(page, 'teacherPlans', 'Summer road')) >= 0).toBe(true);
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Summer road'));
    await expect.poll(async () => (await page.evaluate(() => (window.__game.scene.getScene('teacherPlans') as unknown as { preview: { nodes: { id: string }[] } | null }).preview?.nodes.map((n) => n.id).sort()))).toEqual(['half-step', 'steps-and-skips', 'whole-step']);
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Give'));
    await expect.poll(async () => (await sceneButton(page, 'teacherPlans', '✓ Summer road')) >= 0).toBe(true);
    await openFromRoad(page, 'Half steps');
    expectNoErrors(errors);
  });

  test('ft_1_43.AC3 the plans desk is worked by the keyboard alone: boxes added, walked, put in a unit, linked by the list, taken out and brought back', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    await studio.locator('[data-action="new-plan"]').focus();
    await studio.keyboard.press('Enter');
    await studio.locator('[data-part-kind="group"]').focus();
    await studio.keyboard.press('Enter');
    await expect(studio.locator('[data-part="goes"]')).toContainText('Goes into: Unit 1');
    for (const ref of ['half-step', 'whole-step']) {
      await studio.locator('[data-action="find-part"]').focus();
      await studio.locator('[data-action="find-part"]').fill(ref.replace('-', ' '));
      await studio.locator(`[data-part-ref="${ref}"]`).focus();
      await studio.keyboard.press('Enter');
      await expect(studio.locator(`[data-box="${ref}"]`)).toHaveClass(/ on/);
    }
    // the arrows walk from box to box, and the focus stays on the board
    await studio.locator('[data-box="whole-step"]').focus();
    await studio.keyboard.press('ArrowUp');
    await expect(studio.locator('[data-box="half-step"]')).toHaveClass(/ on/);
    await expect(studio.locator('[data-box="half-step"]')).toBeFocused();
    await studio.keyboard.press('ArrowDown');
    await expect(studio.locator('[data-box="whole-step"]')).toBeFocused();
    // a step earlier: the two trade places, and back
    await studio.locator('[data-action="move-earlier"]').focus();
    await studio.keyboard.press('Enter');
    await expect(studio.locator('[data-way="whole-step>half-step"]')).toHaveCount(1);
    await studio.keyboard.press('Control+z');
    await expect(studio.locator('[data-way="half-step>whole-step"]')).toHaveCount(1);
    // out of the unit, and after another by the list
    await studio.getByRole('combobox', { name: 'In the unit' }).selectOption('');
    await expect(studio.locator('[data-after]')).toHaveCount(1);
    await studio.getByRole('button', { name: 'Not after Unit 1' }).focus();
    await studio.keyboard.press('Enter');
    await expect(studio.locator('[data-way]')).toHaveCount(0);
    await studio.getByRole('combobox', { name: 'Comes after' }).selectOption('half-step');
    await expect(studio.locator('[data-way="half-step>whole-step"]')).toHaveCount(1);
    // Delete takes the chosen box out, Ctrl+Z brings it back
    await studio.locator('[data-box="whole-step"]').focus();
    await studio.keyboard.press('Delete');
    await expect(studio.locator('[data-box="whole-step"]')).toHaveCount(0);
    await studio.keyboard.press('Control+z');
    await expect(studio.locator('[data-box="whole-step"]')).toHaveCount(1);
    // the way chosen by the keyboard takes a review between the two
    await studio.locator('[data-way="half-step>whole-step"]').focus();
    await studio.keyboard.press('Enter');
    await expect(studio.locator('[data-part="goes"]')).toContainText('between the two');
    await studio.locator('[data-part-kind="review"]').focus();
    await studio.keyboard.press('Enter');
    await expect(studio.locator('[data-way]')).toHaveCount(2);
    expectNoErrors(errors);
  });

  test('ft_1_43 rule 6: the students desk gives a plan to the students ticked, shows its road first, how far each is, and takes it back; it stands on the student\'s road', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    const rows = studio.locator('[data-student]');
    await expect(rows.first()).toContainText('No plan yet');
    await rows.first().getByRole('button').click();
    const given = studio.locator('[data-part="given"]');
    await expect(given).toContainText('No plan given yet');
    await studio.getByRole('combobox', { name: 'What to give' }).selectOption('plan:first-weeks');
    // the road the student will see, its first step marked, before Give keeps it (d286)
    await expect(studio.locator('[data-part="give-preview"] .next')).toHaveText('Black keys in twos and threes');
    await expect(studio.locator('[data-given]')).toHaveCount(0);
    await studio.locator('[data-action="give"]').click();
    await expect(studio.locator('[data-given="first-weeks"]')).toContainText('0/14');
    await expect(studio.locator('[data-part="said"]')).toContainText('First weeks given to');
    // a due day typed on the keys, for this student alone
    const due = studio.getByLabel('Due: First weeks');
    await due.focus();
    const year = new Date().getFullYear() + 1; // a due day comes after today, the opening day
    await studio.keyboard.type(`0120${year}`);
    await studio.keyboard.press('Enter');
    await expect(studio.locator('[data-part="said"]')).toContainText('the days are changed');
    await expect(due).toHaveValue(`${year}-01-20`);
    await studio.getByRole('button', { name: 'Undo' }).click();
    await expect(due).toHaveValue('');
    // undone and made again, and taken back
    await studio.getByRole('button', { name: 'Undo' }).click();
    await expect(studio.locator('[data-given]')).toHaveCount(0);
    await studio.getByRole('button', { name: 'Redo' }).click();
    await expect(studio.locator('[data-given="first-weeks"]')).toHaveCount(1);
    await studio.getByRole('button', { name: /Take back/ }).click();
    await expect(studio.locator('[data-given]')).toHaveCount(0);
    await studio.keyboard.press('Control+z');
    await expect(studio.locator('[data-given="first-weeks"]')).toHaveCount(1);
    await studio.getByRole('button', { name: 'Students' }).click();
    await expect(rows.first()).toContainText('0/14');
    await studio.close();

    await page.evaluate(() => { (window.__game.scene.getScene('teacher') as unknown as { scene: { start(k: string): void } }).scene.start('profiles'); });
    await waitForScene(page, 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await expect.poll(async () => (await sceneButton(page, 'profile', 'Your road')) >= 0).toBe(true);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your road'));
    await waitForScene(page, 'road');
    await expect.poll(async () => (await sceneButton(page, 'road', 'Black keys in twos and threes')) >= 0).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_43 rule 3: a staff is written by playing the piano, on the staff the teacher chooses', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    await studio.goto(`${studio.url()}&device=virtual`);
    await studio.getByRole('button', { name: /New lesson/ }).click();
    await studio.locator('[data-block-type="staff"]').click();
    await studio.locator('[data-action="play-in"]').click();
    await expect(studio.locator('[data-action="play-in"]')).toHaveAttribute('aria-pressed', 'true');
    await studio.waitForFunction(() => window.__virtualDevice);
    const play = (keys: [number, number][]) => studio.evaluate((all) => {
      const device = window.__virtualDevice!, from = performance.now();
      for (const [midi, at] of all) { device.press(midi, 80, from + at); device.release(midi, from + at + 20); }
    }, keys);
    const notes = () => studio.locator('svg.stage [data-note]').evaluateAll((all) => all.map((n) => Number(n.getAttribute('data-note'))));
    await play([[48, 0], [52, 500], [55, 510], [60, 1000]]);
    await expect.poll(notes).toEqual([48, 52, 55, 60]);
    await expect(studio.locator('[data-note-chosen="60"]')).toHaveCount(1);
    await studio.getByLabel('Staff', { exact: true }).selectOption('bass');
    await expect.poll(notes).toEqual([48, 52, 55, 60]);
    // words being typed: with their own block chosen a key does nothing; with the staff chosen they are kept and the key is written
    await studio.locator('[data-block-type="say"]').click();
    const words = studio.locator('[data-part="tools"] textarea');
    await words.pressSequentially('Slow');
    await play([[62, 0]]);
    await studio.waitForTimeout(200);
    await words.pressSequentially('ly.');
    await expect(words).toHaveValue('Slowly.');
    await studio.locator('[data-block-type="note"]').click();
    await studio.locator('[data-block-type="staff"]').click();
    await expect(studio.locator('[data-action="play-in"]')).toBeVisible();
    await studio.locator('[data-part="teacher-notes"] textarea').fill('Sing it.');
    await play([[57, 0]]);
    await expect.poll(notes).toEqual([48, 52, 55, 60, 57]);
    await expect(studio.locator('[data-part="teacher-notes"] textarea')).toHaveValue('Sing it.');
    // off again: the piano writes nothing
    await studio.locator('[data-action="play-in"]').click();
    await play([[62, 0]]);
    await studio.waitForTimeout(200);
    expect(await notes()).toEqual([48, 52, 55, 60, 57]);
    expectNoErrors(errors);
  });

  test('ft_1_43 rule 10 core_17 rule 11: in the flow a question with an answer played in sends a wrong answer back, a ring is refused, and the lesson plays that way', async ({ page }) => {
    test.slow();
    const { errors, studio } = await toStudio(page);
    await studio.goto(`${studio.url()}&device=virtual`);
    await studio.locator('#topic').selectOption('D1');
    await studio.getByRole('button', { name: /New lesson/ }).click();
    // step 1 shows C major, step 2 asks C minor of the teacher's own, step 3 says the end; the others go
    await studio.locator('[data-block-type="say"]').click();
    await studio.locator('[data-part="tools"] textarea').fill('C major');
    await studio.locator('[data-block-type="staff"]').click();
    for (const step of [1, 2]) {
      await studio.locator(`[data-step="${step}"]`).click();
      await studio.locator('[data-block-type="say"]').click();
      await studio.locator('[data-part="tools"] textarea').fill(step === 1 ? 'Play C minor' : 'Good');
    }
    await studio.locator('[data-step="1"]').click();
    await studio.locator('[data-block-type="task"]').click();
    await studio.getByLabel('The student plays').selectOption('own');
    const answer = studio.locator('[data-part="answer"] strong');
    // by presses on the picture's keyboard, then played in anew on the piano
    await studio.locator('[data-answer-key="64"]').click();
    await expect(answer).toHaveText('C4+E4');
    await studio.locator('[data-action="play-in"]').click();
    await studio.waitForFunction(() => window.__virtualDevice);
    await studio.evaluate(() => {
      const device = window.__virtualDevice!, from = performance.now();
      for (const [i, midi] of [60, 63, 67].entries()) { device.press(midi, 80, from + 10 * i); device.release(midi, from + 200); }
    });
    await expect(answer).toHaveText('C4+E♭4+G4');
    await studio.locator('[data-action="play-in"]').click();
    await studio.locator('[data-action="any-octave"]').click();

    // the flow: the red dot under the question dragged to step 1
    await studio.locator('[data-action="show-flow"]').click();
    await expect(studio.locator('[data-flow-step]')).toHaveCount(6);
    const dot = (await studio.locator('[data-dot="1"] .dotInk').boundingBox())!, first = (await studio.locator('[data-flow-step="0"]').boundingBox())!;
    await studio.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await studio.mouse.down();
    await studio.mouse.move(first.x + 60, first.y + 60, { steps: 5 });
    await expect(studio.locator('[data-flow-step="0"]')).toHaveClass(/aim/);
    await studio.mouse.up();
    await expect(studio.locator('[data-way="1x0"]')).toHaveCount(1);
    await expect(studio.getByLabel('✗ Wrong: go to')).toHaveValue('0');
    // step 3 leading back to step 2 would never end: refused, its steps red
    await studio.locator('[data-flow-step="2"]').click();
    await studio.getByLabel('Then go to').selectOption('1');
    await expect(studio.locator('[data-part="ring"]')).toBeVisible();
    await expect(studio.locator('.box.loop')).toHaveCount(2);
    await expect(studio.locator('.refused[data-way="2>1"]')).toHaveCount(1);
    // the arrows walk the steps; undo and redo stay in the flow
    await studio.locator('[data-flow-step="2"]').press('ArrowLeft');
    await expect(studio.locator('[data-flow-step="1"]')).toBeFocused();
    await expect(studio.locator('[data-way="2>1"]')).toHaveCount(0);
    await studio.keyboard.press('Control+z');
    await expect(studio.locator('[data-way="1x0"]')).toHaveCount(0);
    await studio.keyboard.press('Control+Shift+z');
    await expect(studio.locator('[data-way="1x0"]')).toHaveCount(1);
    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);

    const opened = studio.waitForEvent('popup');
    await studio.locator('[data-action="play-step"]').click();
    const game = await opened;
    await game.waitForLoadState();
    await game.goto(`${game.url()}&device=virtual&loop=timer&players=test&intro=0&learn=0`);
    const run = () => game.evaluate(() => (window as { __game?: typeof window.__game }).__game && (window.__game.scene.getScene('lesson') as unknown as { run?: { at(): number; lit(): number[] } } | null)?.run?.at());
    const press = (...keys: number[]) => game.evaluate((all) => { for (const m of all) { window.__virtualDevice!.press(m, 80); window.__virtualDevice!.release(m); } }, keys);
    await expect.poll(run, { timeout: 30_000 }).toBe(1);
    // C major is wrong: back to step 1, which leads on to the question; an octave lower is right
    await press(60, 64);
    await expect.poll(run, { timeout: 15_000 }).toBe(0);
    await expect.poll(run, { timeout: 15_000 }).toBe(1);
    await press(48, 51, 55);
    await expect.poll(run, { timeout: 15_000 }).toBe(2);
    expectNoErrors(errors);
  });

  test('core_17 rule 11: a question answered by picking one of three is written on the desk, in words and in notes, and picked by a press or by playing in the lesson screen', async ({ page }) => {
    test.slow();
    const { errors, studio } = await toStudio(page);
    await studio.goto(`${studio.url()}&device=virtual`);
    await studio.locator('#topic').selectOption('D1');
    await studio.getByRole('button', { name: /New lesson/ }).click();
    // step 1 shows a chord and asks its name in words, the second answer right
    await studio.locator('[data-block-type="staff"]').click();
    await studio.locator('[data-block-type="task"]').click();
    await studio.getByLabel('The student plays').selectOption('pick');
    await expect(studio.locator('[data-part="pick-lacks"]')).toContainText('Write all three');
    for (const [i, words] of ['C minor', 'C major', 'G major'].entries()) {
      await studio.getByLabel(`Answer ${i + 1}`, { exact: true }).and(studio.locator('input')).fill(words);
      await studio.getByLabel(`Answer ${i + 1}`, { exact: true }).and(studio.locator('input')).press('Tab');
    }
    await expect(studio.locator('[data-part="pick-lacks"]')).toHaveCount(0);
    await studio.getByLabel('Answer 2 is the right one').click();
    await expect(studio.locator('[data-pick="1"]')).toContainText('✓');
    await studio.screenshot({ path: 'test-results/studio-pick-words.png' });
    // step 2 asks for one of three chords in notes: the second pressed on the picture's keyboard, the third played in
    await studio.locator('[data-step="1"]').click();
    await studio.locator('[data-block-type="task"]').click();
    await studio.getByLabel('The student plays').selectOption('pick');
    await studio.locator('[data-pick-kind="staff"]').click();
    const answer = (n: number) => studio.locator(`[data-option="${n - 1}"] .notes`);
    await studio.locator('[data-pick="1"]').click();
    await studio.locator('[data-action="together"]').click();
    await studio.locator('[data-answer-key="65"]').click();
    await expect(answer(2)).toHaveText('D4+F4');
    await studio.locator('[data-pick="2"]').click();
    await studio.locator('[data-action="play-in"]').click();
    await studio.waitForFunction(() => window.__virtualDevice);
    await studio.evaluate(() => {
      const device = window.__virtualDevice!, from = performance.now();
      for (const [i, midi] of [60, 63, 67].entries()) { device.press(midi, 80, from + 10 * i); device.release(midi, from + 200); }
    });
    await expect(answer(3)).toHaveText('C4+E♭4+G4');
    // the piano still on: another answer begins anew too; a line made a chord and back keeps the key it plays twice
    await studio.locator('[data-pick="0"]').click();
    await studio.evaluate(() => {
      const device = window.__virtualDevice!, from = performance.now() + 200;
      for (const [i, midi] of [64, 62, 64].entries()) { device.press(midi, 80, from + 300 * i); device.release(midi, from + 300 * i + 50); }
    });
    await expect(answer(1)).toHaveText('E4 D4 E4');
    await studio.locator('[data-action="together"]').click();
    await expect(answer(1)).toHaveText('D4+E4');
    await studio.locator('[data-action="one-by-one"]').click();
    await expect(answer(1)).toHaveText('E4 D4 E4');
    await studio.locator('[data-action="play-in"]').click();
    await studio.getByLabel('Answer 3 is the right one').click();
    await studio.screenshot({ path: 'test-results/studio-pick-notes.png' });
    await studio.locator('[data-step="0"]').click();
    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);

    const opened = studio.waitForEvent('popup');
    await studio.locator('[data-action="play-step"]').click();
    const game = await opened;
    await game.waitForLoadState();
    await game.goto(`${game.url()}&device=virtual&loop=timer&players=test&intro=0&learn=0`);
    await game.waitForFunction(() => (window as { __game?: unknown }).__game !== undefined);
    await waitForScene(game, 'lesson');
    const run = () => game.evaluate(() => {
      const r = (window.__game.scene.getScene('lesson') as unknown as { run: { at(): number; picks(): { options: { place: number; lit: boolean; wrong: boolean }[] } | null } }).run;
      return { at: r.at(), options: r.picks()?.options ?? [] };
    });
    // a wrong one goes red, then the three stand in another order; after two wrong ones the right one is lit
    const press = async (words: string) => clickButton(game, 'lesson', await sceneButton(game, 'lesson', words));
    const order = async () => (await run()).options.map((o) => o.place).join();
    const first = await order();
    // red for a moment only, which a slow page may be past when it is asked: every frame is looked at
    await game.evaluate(() => {
      const scene = window.__game.scene.getScene('lesson') as unknown as Phaser.Scene & { run: { picks(): { options: { place: number; wrong: boolean }[] } | null } };
      const seen = new Set<number>();
      Object.assign(window, { wentRed: seen });
      scene.events.on('postupdate', () => { for (const o of scene.run.picks()?.options ?? []) if (o.wrong) seen.add(o.place); });
    });
    await press('C minor');
    await expect.poll(() => game.evaluate(() => [...(window as unknown as { wentRed: Set<number> }).wentRed])).toEqual([0]);
    await game.screenshot({ path: 'test-results/lesson-pick-wrong.png' });
    await expect.poll(async () => (await run()).options.some((o) => o.wrong)).toBe(false);
    expect(await order()).not.toBe(first);
    await press('G major');
    await expect.poll(async () => (await run()).options.find((o) => o.lit)?.place).toBe(1);
    await expect.poll(async () => (await run()).options.some((o) => o.wrong)).toBe(false);
    await game.screenshot({ path: 'test-results/lesson-pick-words.png' });
    await press('C major');
    // the chords: the right one is picked by playing it
    await expect.poll(async () => (await run()).at).toBe(1);
    await expect.poll(async () => (await run()).options.length).toBe(3);
    await game.waitForTimeout(300);
    await game.screenshot({ path: 'test-results/lesson-pick-notes.png' });
    await game.evaluate(() => { for (const m of [60, 63, 67]) { window.__virtualDevice!.press(m, 80); window.__virtualDevice!.release(m); } });
    await expect.poll(async () => (await run()).at).toBe(2);
    expectNoErrors(errors);
  });

  test('core_17 rule 11: a step\'s light is pressed on the picture and its roots by name, and the lesson screen lights it and asks it from each', async ({ page }) => {
    test.slow();
    const { errors, studio } = await toStudio(page);
    await studio.locator('#topic').selectOption('D1');
    await studio.getByRole('button', { name: /New lesson/ }).click();
    // step 1: three notes, the last two lit
    await studio.locator('[data-block-type="staff"]').click();
    await pressStaff(studio, 60, 2, 5);
    await expect(studio.locator('svg.stage [data-note]')).toHaveCount(2);
    await pressStaff(studio, 64, 2, 5);
    await expect(studio.locator('svg.stage [data-note]')).toHaveCount(3);
    await studio.locator('[data-block-type="spotlight"]').click();
    await expect(studio.locator('[data-action="spot-all"]')).toHaveAttribute('aria-pressed', 'true');
    const whole = (await studio.locator('[data-part="light"]').boundingBox())!;
    const head = async (n: number) => { const b = (await studio.locator(`svg.stage [data-note-at="${n}"]`).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
    await studio.mouse.click(...await head(1));
    await expect(studio.locator('[data-action="spot-all"]')).toHaveAttribute('aria-pressed', 'false');
    await studio.mouse.click(...await head(2));
    await expect.poll(async () => (await studio.locator('[data-part="light"]').boundingBox())?.width ?? Infinity).toBeLessThan(whole.width * 0.7);
    await studio.screenshot({ path: 'test-results/studio-spotlight.png' });
    // the ear under the picture lit instead, and the notes again
    const notesLit = (await studio.locator('[data-part="light"]').boundingBox())!;
    await studio.locator('[data-spot-on="ear"]').click();
    await expect.poll(async () => (await studio.locator('[data-part="light"]').boundingBox())?.y ?? 0).toBeGreaterThan(notesLit.y + notesLit.height);
    await studio.screenshot({ path: 'test-results/studio-spotlight-ear.png' });
    await studio.keyboard.press('Control+z');
    await expect.poll(async () => (await studio.locator('[data-part="light"]').boundingBox())?.y ?? Infinity).toBeLessThan(notesLit.y + 1);
    // the next step's light is on the ear
    await studio.locator('[data-step="1"]').click();
    await studio.locator('[data-block-type="spotlight"]').click();
    await studio.locator('[data-spot-on="ear"]').click();
    await expect(studio.locator('[data-spot-on="ear"]')).toHaveAttribute('aria-pressed', 'true');
    await studio.locator('[data-step="0"]').click();
    // the student plays the notes back, from two more roots
    await studio.locator('[data-block-type="task"]').click();
    await expect(studio.getByLabel('The student plays')).toHaveCount(1);
    await studio.locator('[data-step="0"]').click();
    await studio.locator('[data-root="5"]').click();
    await expect(studio.locator('[data-root="5"]')).toHaveAttribute('aria-pressed', 'true');
    await studio.locator('[data-root="-5"]').focus();
    await studio.keyboard.press('Enter');
    await expect(studio.locator('[data-look-root]')).toHaveCount(3);
    await expect(studio.locator('[data-step="0"]')).toContainText('↻3');
    await studio.locator('[data-look-root="1"]').click();
    await expect(studio.locator('.lookNote')).toContainText('F');
    await studio.screenshot({ path: 'test-results/studio-roots.png' });
    await studio.locator('[data-action="as-written"]').click();
    await expect(studio.locator('.lookNote')).toHaveCount(0);
    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);

    const opened = studio.waitForEvent('popup');
    await studio.locator('[data-action="play-step"]').click();
    const game = await opened;
    await game.waitForLoadState();
    await game.goto(`${game.url()}&device=virtual&loop=timer&players=test&intro=0&learn=0`);
    await game.waitForFunction(() => (window as { __game?: unknown }).__game !== undefined);
    await waitForScene(game, 'lesson');
    const seen = () => game.evaluate(() => {
      const scene = window.__game.scene.getScene('lesson') as unknown as { shownSpot: { x: number; w: number } | null; run: { at(): number; round(): { at: number; of: number } | null; playing(): { staff: { notes: number[] } | null } | null } };
      return { at: scene.run.at(), round: scene.run.round()?.at ?? null, notes: scene.run.playing()?.staff?.notes ?? [], lit: scene.shownSpot !== null };
    });
    await expect.poll(async () => (await seen()).lit).toBe(true);
    const written = (await seen()).notes;
    expect(written).toHaveLength(3);
    await game.screenshot({ path: 'test-results/lesson-spotlight.png' });
    for (const [round, by] of [[1, 0], [2, 5], [3, -5]] as const) {
      await expect.poll(async () => (await seen()).round).toBe(round);
      const { notes } = await seen();
      expect(notes).toEqual(written.map((n) => n + by));
      await game.evaluate((keys) => { for (const m of keys) { window.__virtualDevice!.press(m, 80); window.__virtualDevice!.release(m); } }, notes);
    }
    await expect.poll(async () => (await seen()).at).toBe(1);
    await expect.poll(async () => (await seen()).lit).toBe(true);
    const ear = await game.evaluate(() => {
      const scene = window.__game.scene.getScene('lesson') as unknown as { shownSpot: { y: number; h: number }; mainRows: number };
      return { y: scene.shownSpot.y, foot: scene.mainRows };
    });
    expect(ear.y).toBeGreaterThanOrEqual(ear.foot);
    await game.screenshot({ path: 'test-results/lesson-spotlight-ear.png' });
    expectNoErrors(errors);
  });

  test('ft_1_43.AC6 core_17.AC4 a version of a lesson for one student is written, seen as that student gets it, and played by them from the road', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    await find(studio, 'half steps');
    await studio.locator('[data-shipped="half-step"]').getByRole('button', { name: /Copy to mine/ }).click();
    await studio.locator('[data-lesson="my-half-step"]').getByRole('button', { name: /Open/ }).click();
    const words = studio.locator('[data-part="tools"] textarea'), cards = studio.locator('svg.stage text.card');
    const write = async (text: string) => { await words.fill(text); await words.press('Tab'); };
    await studio.locator('[data-block-type="say"]').click();
    await write('Look at the keys.');
    await studio.locator('[data-block-type="note"]').click();
    await studio.locator('[data-part="teacher-notes"] textarea').fill('Slowly today.');
    await studio.locator('[data-part="teacher-notes"] textarea').press('Tab');
    // a version for the first player: other words, and no Copy step
    await studio.locator('[data-action="add-version"]').click();
    await studio.locator('[data-gives]').first().click();
    const player = (await studio.locator('[data-gives][aria-pressed="true"]').getAttribute('aria-label'))!;
    await cards.first().click();
    await write('Find two neighbours.');
    await expect(studio.locator('[data-standing="words"]')).toHaveCount(1);
    await studio.locator('[data-step="1"]').click();
    await studio.getByRole('button', { name: 'Remove the step' }).click();
    await expect(studio.locator('[data-hidden-step="1"]')).toHaveCount(1);
    // the check stays: a version without it is refused with the reason (core_17.AC3)
    await studio.locator('[data-step="4"]').click();
    await studio.getByRole('button', { name: 'Remove the step' }).click();
    await expect(studio.getByRole('alert')).toContainText('keeps the check');
    await expect(studio.locator('[data-step]')).toHaveCount(5);
    // the master is as it was; its words changed show both ways in the version, until one is kept
    await studio.locator('[data-version="master"]').click();
    await studio.locator('[data-step="0"]').click();
    await expect(studio.locator('[data-step]')).toHaveCount(6);
    await cards.first().click();
    await write('Look at two keys.');
    await studio.locator('[data-version="my-half-step-v1"]').click();
    await expect(studio.locator('[data-part="stale"]')).toContainText('Look at two keys.');
    await studio.locator('[data-action="keep-mine"]').click();
    await expect(studio.locator('[data-part="stale"]')).toHaveCount(0);
    // a version built on that one starts as it, and follows a change made there; taken out, nothing is left of it
    await expect(studio.locator('[data-action="add-version"]')).toHaveAttribute('aria-label', new RegExp(`built on ${player}`));
    await studio.locator('[data-action="add-version"]').click();
    await expect(studio.locator('[data-part="built-on"]')).toContainText(player);
    await expect(cards.first()).toContainText('Find two neighbours.');
    await studio.locator('[data-block-type="say"]').click();
    await write('One hand only.');
    await studio.locator('[data-version="my-half-step-v1"]').click();
    await cards.first().click();
    await write('Find two close keys.');
    await studio.locator('[data-version="my-half-step-v2"]').click();
    await expect(cards.first()).toContainText('Find two close keys.');
    await expect(cards.nth(1)).toContainText('One hand only.');
    await cards.first().click();
    await studio.screenshot({ path: 'test-results/studio-version-on-version.png' });
    await studio.locator('[data-version="my-half-step-v1"]').click();
    await cards.first().click();
    await write('Find two neighbours.');
    await studio.locator('[data-version="my-half-step-v2"]').click();
    await studio.locator('[data-action="remove-version"]').click();
    await expect(studio.locator('[data-version="my-half-step-v2"]')).toHaveCount(0);
    await studio.locator('[data-version="my-half-step-v1"]').click();
    // seen as the player: their words, nothing of the teacher's, and no way to change it
    await studio.getByLabel('See it as').selectOption({ label: player });
    await expect(studio.locator('[data-version="my-half-step-v1"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(cards.first()).toContainText('Find two neighbours.');
    await expect(studio.locator('[data-step]')).toHaveCount(5);
    await expect(studio.locator('textarea')).toHaveCount(0);
    await expect(studio.getByText('Slowly today.')).toHaveCount(0);
    // another player gets the master
    await studio.getByLabel('See it as').selectOption({ index: 2 });
    await expect(cards.first()).toContainText('Look at two keys.');
    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);
    await studio.close();

    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Plans'));
    await waitForScene(page, 'teacherPlans');
    await expect.poll(async () => (await sceneButton(page, 'teacherPlans', 'Half steps')) >= 0).toBe(true);
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Half steps'));
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Give'));
    await expect.poll(async () => (await sceneButton(page, 'teacherPlans', '✓ Half steps')) >= 0).toBe(true);
    await openFromRoad(page, 'Half steps');
    const steps = () => page.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as { ownLesson: { steps: { kind: string; blocks: { text?: string }[] }[] } }).ownLesson.steps.map((step) => [step.kind, step.blocks.find((b) => b.text)?.text ?? '']));
    expect((await steps()).map(([kind]) => kind)).toEqual(['show', 'pitfall', 'try', 'playAlong', 'check']);
    expect((await steps())[0]![1]).toBe('Find two neighbours.');
    expectNoErrors(errors);
  });

  test('ft_1_44.AC2 ft_1_44.AC3 finger marks put on the keys in the studio fade step by step in the lesson screen, each finger that moves tied', async ({ page }) => {
    const { errors, studio } = await toStudio(page);
    await studio.locator('#topic').selectOption('D1');
    await studio.getByRole('button', { name: /New lesson/ }).click();
    // step 1: C, E and G under fingers 1, 2 and 3 (a press on a key puts the next finger on it)
    await studio.locator('[data-block-type="fingers"]').click();
    await expect(studio.locator('svg.stage [data-mark="60:1:1"]')).toHaveCount(1);
    await studio.locator('svg.stage [data-finger-key="64"]').click();
    await studio.locator('svg.stage [data-finger-key="67"]').click();
    await expect(studio.locator('[data-finger-row]')).toHaveCount(3);
    // the third mark changed to finger 5
    await studio.locator('[data-finger-row="67"] select').selectOption('5');
    await expect(studio.locator('svg.stage [data-mark="67:5:1"]')).toHaveCount(1);
    // step 2: C, F and A; the first step's marks are drawn too, fainter
    await studio.locator('[data-step="1"]').click();
    await expect(studio.locator('svg.stage [data-fingers-before]')).toHaveCount(1);
    await studio.locator('[data-block-type="fingers"]').click();
    await studio.locator('svg.stage [data-finger-key="65"]').click();
    await studio.locator('svg.stage [data-finger-key="69"]').click();
    await studio.locator('[data-finger-row="69"] select').selectOption('5');
    await expect(studio.locator('svg.stage [data-mark]')).toHaveCount(6);
    await expect(studio.locator('[data-saved="yes"]')).toHaveCount(1);

    // played from step 2 in the lesson screen: both chords on its keyboard, the first one faded, fingers 2 and 5 tied, finger 1 ringed
    const opened = studio.waitForEvent('popup');
    await studio.locator('[data-action="play-step"]').click();
    const game = await opened;
    await game.waitForLoadState();
    await game.goto(`${game.url()}&device=virtual&loop=timer&players=test&intro=0&learn=0`);
    await game.waitForFunction(() => (window as { __game?: unknown }).__game !== undefined);
    await waitForScene(game, 'lesson');
    type Shown = { marks: { midi: number; finger: number; chord: number; opacity: number; ring: boolean }[]; ties: { finger: number }[] } | null;
    const shown = () => game.evaluate(() => (window.__game.scene.getScene('lesson') as unknown as { shownFingers: Shown }).shownFingers);
    await expect.poll(async () => (await shown())?.marks.length).toBe(6);
    const laid = (await shown())!;
    expect(laid.marks.filter((m) => m.chord === 1).map((m) => m.opacity)).toEqual([0.7, 0.7, 0.7]);
    expect(laid.marks.filter((m) => m.chord === 2).map((m) => m.opacity)).toEqual([1, 1, 1]);
    expect(laid.ties.map((t) => t.finger)).toEqual([2, 5]);
    expect(laid.marks.filter((m) => m.ring).map((m) => [m.midi, m.finger])).toEqual([[60, 1]]);
    expectNoErrors(errors);
  });

  test('ft_1_43.AC1 a studio tab not opened through the teacher\'s gate stays shut', async ({ page }) => {
    await page.goto('/studio.html?lang=en');
    await expect(page.locator('body')).toContainText('Open the studio from the teacher\'s register');
    await expect(page.locator('[data-part="mine"]')).toHaveCount(0);
  });
});
