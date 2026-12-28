import lessonBook from '../../content/curricula/lesson-book.json' with { type: 'json' };
import manouche from '../../content/curricula/manouche.json' with { type: 'json' };
import styles from '../../content/curricula/styles.json' with { type: 'json' };
import type { Page } from '@playwright/test';
import { clickButton, expectNoErrors, openGame, profileButton, sceneButton, waitForScene } from './helpers';
import { expect, test } from './fixtures';

/**
 * The teacher gives a plan (core_16 rule 6, ft_1_26's Plans): from the menu through the teacher's gate to the Plans page,
 * the shipped theory book's plan given with a due day, its road drawn before it is kept, and then the player's road in the
 * room shows its lessons. Taking it back asks first and leaves the road as before.
 */

async function toPlans(page: Page) {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
  await clickButton(page, 'teacher', await sceneButton(page, 'teacher', 'Plans'));
  await waitForScene(page, 'teacherPlans');
  return errors;
}

/** The theory book's lessons in its order. */
const BOOK = lessonBook.nodes.filter((n) => n.kind === 'lesson').map((n) => n.id);
const given = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('teacherPlans') as unknown as { given: { plan: string; due?: string }[] }).given);
const preview = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('teacherPlans') as unknown as { preview: { nodes: { id: string; state: string }[] } | null }).preview);

/** Every node of the player's road, its pages turned with Right as the student does. */
async function wholeRoad(page: Page): Promise<string[]> {
  const shown = () => page.evaluate(() => (window.__game.scene.getScene('road') as unknown as { shown: { nodes: { id: string }[]; page: number; pages: number } | null }).shown);
  await expect.poll(async () => (await shown())?.nodes.length ?? 0).toBeGreaterThan(0);
  const ids: string[] = [];
  for (let at = 0, pages = 1; at < pages; at++) {
    if (at > 0) await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await shown())?.page).toBe(at);
    const road = (await shown())!;
    pages = road.pages;
    ids.push(...road.nodes.map((n) => n.id));
  }
  return ids;
}

test.describe('the teacher gives a plan (core_16)', () => {
  test('core_16.AC4 the teacher gives the theory book with a due day, sees its road first, and the player\'s road shows its lessons', async ({ page }) => {
    const errors = await toPlans(page);
    await expect.poll(async () => (await sceneButton(page, 'teacherPlans', 'Theory book')) >= 0).toBe(true);
    expect(await given(page)).toEqual([]);
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Theory book'));
    // the road the player will see, drawn before anything is kept (d286): every lesson of the book, the first suggested
    await expect.poll(async () => (await preview(page))?.nodes.map((n) => n.id)).toEqual(BOOK);
    expect((await preview(page))!.nodes[0]!.state).toBe('suggested');
    // a due day a week after it opens, then Give
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', '+7'));
    // the opening day's +7 comes first on the page; the due day's is the second
    const plus = await page.evaluate(() => (window.__game.scene.getScene('teacherPlans').buttons as { options: { label: string } }[]).map((b, i) => [b.options.label, i] as const).filter(([l]) => l === '+7').map(([, i]) => i));
    await clickButton(page, 'teacherPlans', plus[1]!);
    expect(await given(page)).toEqual([]);
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Give'));
    await expect.poll(async () => (await given(page)).length).toBe(1);
    const kept = (await given(page))[0]!;
    expect(kept.plan).toBe('lesson-book');
    expect(kept.due).toBeDefined();

    // the opening day was stepped a week ahead, so the road shows it from then; give it again opening today to see it now
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Theory book'));
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Give'));
    await expect.poll(async () => (await given(page))[0]?.due).toBeUndefined();
    expect(await given(page)).toHaveLength(1);

    // the player's room: the wall chart opens a road with the lessons
    await page.evaluate(() => { (window.__game.scene.getScene('teacherPlans') as unknown as { scene: { start(k: string): void } }).scene.start('profiles'); });
    await waitForScene(page, 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await expect.poll(async () => (await sceneButton(page, 'profile', 'Your road')) >= 0).toBe(true);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your road'));
    await waitForScene(page, 'road');
    expect((await wholeRoad(page)).sort()).toEqual([...BOOK].sort());
    expectNoErrors(errors);
  });

  for (const [tag, plan, name] of [['ft_1_58.AC13', manouche, 'Jazz manouche'], ['ft_1_94.AC9', styles, 'Twelve styles']] as const) test(`${tag} the teacher gives the course ${name}, and the player's road shows its lessons and pieces`, async ({ page }) => {
    const errors = await toPlans(page);
    const nodes = plan.nodes.filter((n) => n.kind !== 'group').map((n) => n.id).sort();
    await expect.poll(async () => (await sceneButton(page, 'teacherPlans', name)) >= 0).toBe(true);
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', name));
    await expect.poll(async () => (await preview(page))?.nodes.length ?? 0).toBeGreaterThan(0);
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Give'));
    await expect.poll(async () => (await given(page)).map((g) => g.plan)).toEqual([plan.id]);

    await page.evaluate(() => { (window.__game.scene.getScene('teacherPlans') as unknown as { scene: { start(k: string): void } }).scene.start('profiles'); });
    await waitForScene(page, 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await expect.poll(async () => (await sceneButton(page, 'profile', 'Your road')) >= 0).toBe(true);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your road'));
    await waitForScene(page, 'road');
    expect((await wholeRoad(page)).sort()).toEqual(nodes);
    expectNoErrors(errors);
  });

  test('the plans given and the plans to give begin on one line, each under its own heading', async ({ page }) => {
    const errors = await toPlans(page);
    const headings = () => page.evaluate(() => (window.__game.scene.getScene('teacherPlans') as unknown as { root: { list: { text?: string; y: number }[] } }).root.list.filter((o) => /^Plans (given to|to give)/.test(o.text ?? '')).map((o) => o.y));
    await expect.poll(async () => (await headings()).length).toBe(2);
    const [given, toGive] = await headings();
    expect(given).toBe(toGive);
    expectNoErrors(errors);
  });

  test('core_16.AC4 taking a plan back asks first, shows its road, and leaves the player with none', async ({ page }) => {
    const errors = await toPlans(page);
    await expect.poll(async () => (await sceneButton(page, 'teacherPlans', 'Theory book')) >= 0).toBe(true);
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Theory book'));
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Give'));
    await expect.poll(async () => (await given(page)).length).toBe(1);
    // the given plan's row asks to take it back, with its road on the left page
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Theory book  Due -'));
    await expect.poll(async () => (await preview(page))?.nodes.length).toBe(BOOK.length);
    expect(await given(page)).toHaveLength(1);
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Take back'));
    await expect.poll(async () => (await given(page)).length).toBe(0);
    expectNoErrors(errors);
  });

  test('core_16.AC7 the starter picks the template nearest the age, level, weeks and goal, shows its copy\'s road, and Start puts it on the player\'s road', async ({ page }) => {
    const errors = await toPlans(page);
    await expect.poll(async () => (await sceneButton(page, 'teacherPlans', 'Start a plan')) >= 0).toBe(true);
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Start a plan'));
    const from = () => page.evaluate(() => (window.__game.scene.getScene('teacherPlans') as unknown as { startedFrom: string | null }).startedFrom);
    // level 1, four weeks, reading: the first weeks; the goal theory: the theory book
    await expect.poll(from).toBe('first-weeks');
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Theory'));
    await expect.poll(from).toBe('lesson-book');
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Reading'));
    await expect.poll(from).toBe('first-weeks');
    // the copy's road is drawn before anything is kept (d286)
    await expect.poll(async () => (await preview(page))?.nodes.length ?? 0).toBeGreaterThan(0);
    const ids = (await preview(page))!.nodes.map((n) => n.id);
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Start'));
    await expect.poll(async () => (await sceneButton(page, 'teacherPlans', 'First weeks, own')) >= 0).toBe(true);

    // the player's road shows the copy
    await page.evaluate(() => { (window.__game.scene.getScene('teacherPlans') as unknown as { scene: { start(k: string): void } }).scene.start('profiles'); });
    await waitForScene(page, 'profiles');
    await clickButton(page, 'profiles', 0);
    await waitForScene(page, 'profile');
    await expect.poll(async () => (await sceneButton(page, 'profile', 'Your road')) >= 0).toBe(true);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your road'));
    await waitForScene(page, 'road');
    expect((await wholeRoad(page)).sort()).toEqual([...ids].sort());
    expectNoErrors(errors);
  });

  test('taking back an own plan asks first and takes it off the player\'s road', async ({ page }) => {
    const errors = await toPlans(page);
    await expect.poll(async () => (await sceneButton(page, 'teacherPlans', 'Start a plan')) >= 0).toBe(true);
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Start a plan'));
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Start'));
    await expect.poll(async () => (await sceneButton(page, 'teacherPlans', 'First weeks, own')) >= 0).toBe(true);
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'First weeks, own'));
    await expect.poll(async () => (await preview(page))?.nodes.length ?? 0).toBeGreaterThan(0);
    await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', 'Take back'));
    await expect.poll(async () => (await sceneButton(page, 'teacherPlans', 'First weeks, own')) < 0).toBe(true);
    expect(await page.evaluate(async () => {
      const context = window.__game.registry.get('context') as { profiles: { profiles: { id: string; name: string }[]; curriculumOf(id: string): Promise<{ plans?: unknown[] } | null> } };
      const player = (window.__game.scene.getScene('teacherPlans') as unknown as { player: string }).player;
      return (await context.profiles.curriculumOf(player))?.plans;
    })).toBeUndefined();
    expectNoErrors(errors);
  });
});

// pictures of the page's list and form, made only on request (PLANS_PREVIEW is the folder to write them in; PLANS_LANG=et for Estonian)
test('preview: the Plans page, its form and its ask', async ({ page }) => {
  test.skip(!process.env.PLANS_PREVIEW, 'made on request');
  const et = process.env.PLANS_LANG === 'et';
  await openGame(page, '?device=virtual', et ? null : 'en', 'profiles');
  await clickButton(page, 'profiles', await profileButton(page, et ? 'Õpetaja' : 'Teacher'));
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
  await waitForScene(page, 'teacher');
  await clickButton(page, 'teacher', await sceneButton(page, 'teacher', et ? 'Plaanid' : 'Plans'));
  await waitForScene(page, 'teacherPlans');
  const plan = et ? 'Teooriaraamat' : 'Theory book';
  await expect.poll(async () => (await sceneButton(page, 'teacherPlans', plan)) >= 0).toBe(true);
  await page.screenshot({ path: `${process.env.PLANS_PREVIEW}/1-list.png` });
  await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', plan));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${process.env.PLANS_PREVIEW}/2-form.png` });
  await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', et ? 'Anna' : 'Give'));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${process.env.PLANS_PREVIEW}/3-given.png` });
  await clickButton(page, 'teacherPlans', await sceneButton(page, 'teacherPlans', `${et ? 'Teooriaraamat  Tähtaeg' : 'Theory book  Due'} -`));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${process.env.PLANS_PREVIEW}/4-take-back.png` });
});
