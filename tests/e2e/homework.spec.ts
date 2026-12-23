import type { Page } from '@playwright/test';
import { bubbleOpen, clickButton, expectNoErrors, openBubble, openGame, pressInBubble, reachButton, sceneButton, sceneTexts, waitForScene } from './helpers';
import { expect, test } from './fixtures';

/** Homework from the bars being practised (ft_1_55.AC17): the bubble's Homework, the teacher's password, the card, Send or Change. */

const shoot = async (page: Page, name: string) => {
  if (process.env.PREVIEW_DIR) await page.screenshot({ path: `${process.env.PREVIEW_DIR}/${name}.png` });
};
/** The helpers kept for the player at the piano: bars, hand and plays. */
const sent = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  const curriculum = await profiles.curriculumOf(profiles.profile.id);
  const plan = (curriculum?.plans as { plan: string; own?: { nodes: { ref: string; bars: number[]; hand?: string; plays: number }[] } }[] | undefined)?.find((p) => p.plan === 'helpers');
  return (plan?.own?.nodes ?? []).map((n) => ({ ref: n.ref, bars: n.bars, hand: n.hand ?? 'both', plays: n.plays }));
});
const practise = async (page: Page, data: object) => {
  await page.evaluate((d) => (window.__game.scene.getScenes(true)[0] as unknown as { scene: { start(key: string, data: object): void } }).scene.start('practice', d), data);
  await page.waitForTimeout(300);
  await waitForScene(page, 'practice');
};
const passGate = async (page: Page) => {
  await waitForScene(page, 'teacherGate');
  await page.keyboard.type('pianor');
  await page.keyboard.press('Enter');
};
const cardOpen = (page: Page) => page.evaluate(() => window.__game.scene.getScenes(true).some((s) => s.scene.key === 'homeworkCard') && (window.__game.scene.getScene('homeworkCard') as unknown as { state: string }).state);
const press = async (page: Page, scene: string, label: string) => clickButton(page, scene, await sceneButton(page, scene, label));

test.describe('homework from the practised bars (ft_1_55.AC17)', () => {
  test('ft_1_55.AC17 the bars and the hand being practised are sent as homework from the practice screen, past the teacher\'s password', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    // no bars marked: it stands dim
    await practise(page, { chartId: 'ode-to-joy-in-f' });
    await openBubble(page, 'practice');
    const dim = await reachButton(page, 'practice', 'Homework');
    expect(await page.evaluate((i) => (window.__game.scene.getScene('practice').buttons as unknown as { options: { disabled?: boolean } }[])[i]!.options.disabled, dim)).toBe(true);
    await page.keyboard.press('Escape');
    await practise(page, { chartId: 'ode-to-joy-in-f', section: { first: 2, last: 3 }, hand: 'RH' });
    await openBubble(page, 'practice');
    await shoot(page, 'homework-bubble');
    await pressInBubble(page, 'practice', 'Homework');
    await passGate(page);
    await expect.poll(() => cardOpen(page)).toBe('ready');
    const words = (await sceneTexts(page, 'homeworkCard')).join(' ');
    expect(words).toMatch(/Homework: \w+/);
    expect(words).toMatch(/right hand bars 3-4 3 clean plays by \d+ \w+/);
    await page.waitForTimeout(700);
    await shoot(page, 'homework-card');
    await press(page, 'homeworkCard', 'Send');
    await expect.poll(() => sent(page)).toEqual([{ ref: 'ode-to-joy-in-f', bars: [3, 4], hand: 'right', plays: 3 }]);
    await shoot(page, 'homework-sent');
    // the card goes by itself and the bars are played on
    await expect.poll(() => cardOpen(page), { timeout: 10_000 }).toBe(false);
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { startData: { section?: object } }).startData.section)).toMatchObject({ first: 2, last: 3 });
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { atDoor: boolean }).atDoor)).toBe(false);
    expectNoErrors(errors);
  });

  test('ft_1_55.AC17 Change opens the Helper page with the card\'s numbers, Back there and Esc on the card come back to the bars; two open is told', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual');
    await practise(page, { chartId: 'little-steps', section: { first: 1, last: 1 } });
    await pressInBubble(page, 'practice', 'Homework');
    await passGate(page);
    await expect.poll(() => cardOpen(page)).toBe('ready');
    // one bar takes its neighbour, and the card says why
    expect((await sceneTexts(page, 'homeworkCard')).join(' ')).toContain('bars 2-3 (2 to 4 at a time)');
    await shoot(page, 'homework-cut');
    await press(page, 'homeworkCard', 'Change');
    await waitForScene(page, 'teacherHelper');
    expect((await sceneTexts(page, 'teacherHelper')).join(' ')).toContain('2-3');
    await shoot(page, 'homework-change');
    await page.keyboard.press('Escape');
    await waitForScene(page, 'practice');
    expect(await sent(page)).toEqual([]);
    // the password is asked once: the card opens at once now
    for (const count of [1, 2]) {
      await practise(page, { chartId: 'little-steps', section: { first: count - 1, last: count } });
      await pressInBubble(page, 'practice', 'Homework');
      await expect.poll(() => cardOpen(page)).toBe('ready');
      await page.waitForTimeout(700);
      await press(page, 'homeworkCard', 'Send');
      await expect.poll(async () => (await sent(page)).length).toBe(count);
      await expect.poll(() => cardOpen(page), { timeout: 10_000 }).toBe(false);
    }
    // the same bars again, then others with no place left
    await pressInBubble(page, 'practice', 'Homework');
    await expect.poll(() => cardOpen(page)).toBe('same');
    await shoot(page, 'homework-same');
    await page.keyboard.press('Escape');
    await expect.poll(() => cardOpen(page)).toBe(false);
    await practise(page, { chartId: 'little-steps', section: { first: 0, last: 3 } });
    await pressInBubble(page, 'practice', 'Homework');
    await expect.poll(() => cardOpen(page)).toBe('full');
    await shoot(page, 'homework-full');
    await page.keyboard.press('Escape');
    await expect.poll(() => cardOpen(page)).toBe(false);
    expect(await bubbleOpen(page, 'practice')).toBe(false);
    // the numbers printed on the staff: a pick-up is bar 0, so the chart's second and third bars are 1 and 2
    await practise(page, { chartId: 'rowing-home', section: { first: 1, last: 2 } });
    await pressInBubble(page, 'practice', 'Homework');
    await expect.poll(() => cardOpen(page)).toBe('full');
    expect((await sceneTexts(page, 'homeworkCard')).join(' ')).toContain('bars 1-2');
    expect((await sent(page)).length).toBe(2);
    expectNoErrors(errors);
  });
});
