import { expect, test } from './fixtures';
import { type Page } from '@playwright/test';
import { clickButton, clickToolbar, expectNoErrors, goToMainMenu, openGame, profileButton, sceneButton, sceneTexts, waitForScene } from './helpers';

/** Taps bar `bar` (0-based) of the staff the helper page shows, as a press on it would. */
async function tapBar(page: Page, bar: number): Promise<void> {
  await page.evaluate((bar) => {
    const scene = window.__game.scene.getScene('teacherHelper') as unknown as {
      staff: { layout: { bars: { index: number; x: number; width: number; system: number }[]; systems: { topLineY: number; bottomLineY: number }[] }; top: number };
      onTap(pointer: { x: number; y: number }): void;
    };
    const { layout, top } = scene.staff;
    const b = layout.bars[bar]!;
    const system = layout.systems[b.system]!;
    scene.onTap({ x: b.x + b.width / 2, y: top + (system.topLineY + system.bottomLineY) / 2 });
  }, bar);
}

test.describe("the teacher's helpers (ft_1_55)", () => {
  test('ft_1_55.AC6 ft_1_55.AC7 ft_1_55.AC16 a helper sent for today stands in a scene of Keri (never the room), asks in symbols, and Play it opens the practice on its bars', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const d = new Date();
      const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const player = profiles.profiles[0].id as string;
      const due = new Date(d.getTime() + 5 * 86_400_000);
      const dueDay = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`;
      const plan = { schemaVersion: 1, id: 'helpers', nodes: [{ id: 'helper-1', kind: 'helper', ref: 'little-steps', bars: [1, 2], plays: 3 }], links: [] };
      const ok = await profiles.saveCurriculum(player, {
        base: 85, pieces: [], calendar: [],
        plans: [{ plan: 'helpers', own: plan }],
        assignments: [{ plan: 'helpers', node: 'helper-1', players: [player], opens: day, due: dueDay }],
        helpers: { 'helper-1': { sent: day, clean: 1, slips: 0 } },
      });
      if (!ok) throw new Error('the curriculum was not saved');
    });
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    // it stands in one of the open scenes, drawn for the day: look in each until it is found; the room has none
    expect(await sceneButton(page, 'profile', 'Helper').catch(() => -1)).toBe(-1);
    type Here = { here: boolean; asking: boolean };
    const state = (k: string) => page.evaluate((s) => (window.__game.scene.getScene(s) as unknown as { helperHere: Here }).helperHere, k);
    let key = '';
    for (const k of ['knoll', 'docks', 'crossroads', 'plaza']) {
      await page.evaluate((s) => { for (const o of ['knoll', 'docks', 'crossroads', 'plaza']) window.__game.scene.stop(o); window.__game.scene.start(s); }, k);
      await waitForScene(page, k);
      await page.waitForFunction((s) => (window.__game.scene.getScene(s) as unknown as { today: unknown }).today !== null, k);
      if ((await state(k)).here) { key = k; break; }
    }
    expect(key).not.toBe('');
    expect(await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { pressHelper(): boolean }).pressHelper(), key)).toBe(true);
    // the ask is symbols only: the bars, then a tick for the play made and a slot for each still to make (d312)
    await expect.poll(() => sceneTexts(page, key)).toContain('✓ _ _');
    // the bars to play are drawn on a small staff over the board, not written as numbers (ft_1_55.AC16)
    expect(await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { root: { getByName(n: string): unknown } }).root.getByName('helperPlate') !== null, key)).toBe(true);
    await page.screenshot({ path: 'test-results/helper-asks.png' });
    await page.waitForTimeout(600);
    await clickButton(page, key, await sceneButton(page, key, 'Play it'));
    await waitForScene(page, 'practice');
    const started = await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: { helper?: { id: string; plays: number; clean: number }; section?: { first: number; last: number } } }).startData);
    expect(started.helper).toMatchObject({ id: 'helper-1', plays: 3, clean: 1 });
    expect(started.section).toMatchObject({ first: 0, last: 1 });
    expect((started.helper as { scene?: string }).scene).toBe(key);
    expectNoErrors(errors);
  });

  test('ft_1_55.AC14 a press on the helper step of the road opens the practice on its bars while it has plays left', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const player = profiles.profiles[0].id as string;
      const plan = { schemaVersion: 1, id: 'helpers', nodes: [{ id: 'helper-1', kind: 'helper', ref: 'little-steps', bars: [1, 2], plays: 3 }], links: [] };
      const ok = await profiles.saveCurriculum(player, {
        base: 85, pieces: [], calendar: [],
        plans: [{ plan: 'helpers', own: plan }],
        assignments: [{ plan: 'helpers', node: 'helper-1', players: [player], opens: fmt(new Date()), due: fmt(new Date(Date.now() + 5 * 86_400_000)) }],
        helpers: { 'helper-1': { sent: fmt(new Date()), clean: 1, slips: 0 } },
      });
      if (!ok) throw new Error('the curriculum was not saved');
    });
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await page.evaluate(() => { window.__game.scene.start('road'); });
    await waitForScene(page, 'road');
    await page.evaluate(() => (window.__game.scene.getScene('road') as unknown as { open(n: { id: string; kind: string }): void }).open({ id: 'helper-1', kind: 'helper' }));
    await waitForScene(page, 'practice');
    const started = await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: { helper?: { id: string; plays: number; clean: number }; section?: { first: number; last: number } } }).startData);
    expect(started.helper).toMatchObject({ id: 'helper-1', plays: 3, clean: 1 });
    expect(started.section).toMatchObject({ first: 0, last: 1 });
    expectNoErrors(errors);
  });

  test('ft_1_55.AC8 the teacher picks a piece, marks bars, sets the numbers, previews and sends a helper that lands in the curriculum', async ({ page }) => {
    const errors = await openGame(page);
    await goToMainMenu(page);
    await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Helper'));
    await waitForScene(page, 'teacherHelper');
    await expect.poll(() => sceneTexts(page, 'teacherHelper')).toContain('Helper: take a proposal or pick a piece');
    // the pieces go on over the pages: turn them until it stands there
    const find = () => page.evaluate(() => (window.__game.scene.getScene('teacherHelper').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label.startsWith('Au Clair')));
    for (let turn = 1; turn < 200 && (await find()) < 0; turn++) {
      await clickButton(page, 'teacherHelper', await sceneButton(page, 'teacherHelper', 'Next'));
      await expect.poll(async () => (await sceneTexts(page, 'teacherHelper')).join(' ')).toContain(`Page ${turn + 1} of`);
    }
    const au = await find();
    await clickButton(page, 'teacherHelper', au);
    await expect.poll(async () => (await sceneTexts(page, 'teacherHelper')).join(' ')).toContain('Tap the first bar, then the last');
    // nothing goes on before 2 to 4 bars are marked (no silent step, d286)
    const next = await sceneButton(page, 'teacherHelper', 'Next');
    expect(await page.evaluate((i) => (window.__game.scene.getScene('teacherHelper').buttons as { options: { disabled?: boolean } }[])[i]!.options.disabled, next)).toBe(true);
    await tapBar(page, 2);
    await tapBar(page, 3);
    await page.screenshot({ path: 'test-results/helper-1-bars.png' });
    await clickButton(page, 'teacherHelper', await sceneButton(page, 'teacherHelper', 'Next'));
    await expect.poll(() => sceneTexts(page, 'teacherHelper')).toContain('3-4');
    await page.screenshot({ path: 'test-results/helper-2-card.png' });
    await clickButton(page, 'teacherHelper', await sceneButton(page, 'teacherHelper', 'Preview'));
    await expect.poll(async () => (await sceneTexts(page, 'teacherHelper')).join(' ')).toContain('♪3-4');
    await page.screenshot({ path: 'test-results/helper-3-preview.png' });
    // a Send within 600 ms of the preview showing is a double tap and does nothing
    await page.waitForTimeout(700);
    await clickButton(page, 'teacherHelper', await sceneButton(page, 'teacherHelper', 'Send'));
    await expect.poll(async () => (await sceneTexts(page, 'teacherHelper')).join(' ')).toContain('Sent:');
    const kept = await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const c = await profiles.curriculumOf(profiles.profile.id) as { helpers?: Record<string, unknown>; plans?: { own?: { nodes: { kind: string; bars: number[]; plays: number }[] } }[] };
      return { helpers: Object.keys(c.helpers ?? {}).length, node: c.plans?.[0]?.own?.nodes[0] };
    });
    expect(kept.helpers).toBe(1);
    expect(kept.node).toMatchObject({ kind: 'helper', bars: [3, 4], plays: 3 });
    // sent, it stands on the page's first view, so the same bars are not sent twice (ft_1_55.AC5)
    await clickToolbar(page, 'back');
    await waitForScene(page, 'teacher');
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Helper'));
    await waitForScene(page, 'teacherHelper');
    await expect.poll(() => sceneTexts(page, 'teacherHelper')).toContainEqual(expect.stringMatching(/^Au Clair.* ♪3-4/));
    expectNoErrors(errors);
  });
  test('ft_1_55.AC4 ft_1_55.AC12 a helper that went home is listed on the teacher\'s page and one press sends it again with its plays kept', async ({ page }) => {
    const errors = await openGame(page);
    await goToMainMenu(page);
    const player = await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const id = profiles.profile.id as string;
      const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const now = Date.now();
      const plan = { schemaVersion: 1, id: 'helpers', nodes: [{ id: 'helper-1', kind: 'helper', ref: 'little-steps', bars: [1, 2], plays: 3 }], links: [] };
      const ok = await profiles.saveCurriculum(id, {
        base: 85, pieces: [], calendar: [],
        plans: [{ plan: 'helpers', own: plan }],
        assignments: [{ plan: 'helpers', node: 'helper-1', players: [id], opens: fmt(new Date(now - 9 * 86_400_000)), due: fmt(new Date(now - 2 * 86_400_000)) }],
        helpers: { 'helper-1': { sent: fmt(new Date(now - 9 * 86_400_000)), clean: 1, slips: 0 } },
      });
      if (!ok) throw new Error('the curriculum was not saved');
      return id;
    });
    await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Helper'));
    await waitForScene(page, 'teacherHelper');
    await expect.poll(async () => (await sceneTexts(page, 'teacherHelper')).join(' ')).toContain('Gone home');
    const row = await page.evaluate(() => (window.__game.scene.getScene('teacherHelper').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label.includes('♪1-2')));
    await clickButton(page, 'teacherHelper', row);
    // the row is gone and the helper counts as open again
    await expect.poll(async () => (await sceneTexts(page, 'teacherHelper')).join(' ')).toContain('Helpers open: 1 of 2');
    expect((await sceneTexts(page, 'teacherHelper')).join(' ')).not.toContain('Gone home');
    expect((await sceneTexts(page, 'teacherHelper')).join(' ')).toContain('Sent again');
    if (process.env.PREVIEW_DIR) await page.screenshot({ path: `${process.env.PREVIEW_DIR}/helper-again.png` });
    const kept = await page.evaluate(async (id) => {
      const { profiles } = window.__game.registry.get('context');
      const c = await profiles.curriculumOf(id) as { helpers: Record<string, { clean: number }>; assignments: { due: string }[] };
      return { clean: c.helpers['helper-1']!.clean, due: c.assignments[0]!.due };
    }, player);
    expect(kept.clean).toBe(1);
    expect(new Date(kept.due).getTime()).toBeGreaterThan(Date.now());
    expectNoErrors(errors);
  });
  test('ft_1_55.AC4 ft_1_55.AC12 a helper that went home is not sent again while an open one asks for one of its bars, and the page says so', async ({ page }) => {
    const errors = await openGame(page);
    await goToMainMenu(page);
    const player = await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      const id = profiles.profile.id as string;
      const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const now = Date.now();
      const plan = { schemaVersion: 1, id: 'helpers', nodes: [{ id: 'helper-1', kind: 'helper', ref: 'little-steps', bars: [1, 2], plays: 3 }, { id: 'helper-2', kind: 'helper', ref: 'little-steps', bars: [2, 3], plays: 3 }], links: [] };
      const ok = await profiles.saveCurriculum(id, {
        base: 85, pieces: [], calendar: [],
        plans: [{ plan: 'helpers', own: plan }],
        assignments: [{ plan: 'helpers', node: 'helper-1', players: [id], opens: fmt(new Date(now - 9 * 86_400_000)), due: fmt(new Date(now - 2 * 86_400_000)) }, { plan: 'helpers', node: 'helper-2', players: [id], opens: fmt(new Date(now - 86_400_000)), due: fmt(new Date(now + 5 * 86_400_000)) }],
        helpers: { 'helper-1': { sent: fmt(new Date(now - 9 * 86_400_000)), clean: 1, slips: 0 }, 'helper-2': { sent: fmt(new Date(now - 86_400_000)), clean: 0, slips: 0 } },
      });
      if (!ok) throw new Error('the curriculum was not saved');
      return id;
    });
    await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Helper'));
    await waitForScene(page, 'teacherHelper');
    await expect.poll(async () => (await sceneTexts(page, 'teacherHelper')).join(' ')).toContain('Gone home');
    const row = await page.evaluate(() => (window.__game.scene.getScene('teacherHelper').buttons as { options: { label: string } }[]).findIndex((b) => b.options.label.includes('♪1-2')));
    await clickButton(page, 'teacherHelper', row);
    await expect.poll(async () => (await sceneTexts(page, 'teacherHelper')).join(' ')).toContain('These bars are homework already');
    // the pieces fill the right page, however much stands over them on the left
    expect(await page.evaluate(() => (window.__game.scene.getScene('teacherHelper').buttons as unknown[]).length)).toBeGreaterThan(10);
    expect((await sceneTexts(page, 'teacherHelper')).join(' ')).toContain('♪1-2');
    if (process.env.PREVIEW_DIR) await page.screenshot({ path: `${process.env.PREVIEW_DIR}/helper-again-refused.png` });
    const due = await page.evaluate(async (id) => ((await window.__game.registry.get('context').profiles.curriculumOf(id)) as { assignments: { due: string }[] }).assignments[0]!.due, player);
    expect(new Date(due).getTime()).toBeLessThan(Date.now());
    expectNoErrors(errors);
  });
});
