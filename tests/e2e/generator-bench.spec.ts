// Covers ft_1_69.AC4, ft_1_69.AC6.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, clickToolbar, expectNoErrors, openAdminPage, openGame, pickUnderGear, sceneButton, sceneTexts, waitForScene } from './helpers';

const press = async (page: Page, label: string) => {
  await expect.poll(() => sceneButton(page, 'generatorBench', label), { timeout: 30_000 }).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'generatorBench', await sceneButton(page, 'generatorBench', label));
};
const stage = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('generatorBench') as unknown as { shownStage: string }).shownStage);

test.describe('the generator workbench (ft_1_69)', () => {
  test('ft_1_69.AC4 from Admin: generate, open a pair, play it and mark it fine', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await waitForScene(page, 'profiles');
    await openAdminPage(page);
    await clickButton(page, 'admin', await sceneButton(page, 'admin', 'Phrase generator'));
    await waitForScene(page, 'generatorBench');
    expect((await sceneTexts(page, 'generatorBench')).join(' ')).toContain('Ladder');
    await press(page, 'Generate');
    await expect.poll(() => stage(page), { timeout: 60_000 }).toBe('list');
    expect((await sceneTexts(page, 'generatorBench')).join(' ')).toMatch(/kept of/);
    await page.evaluate(() => (window.__game.scene.getScene('generatorBench') as unknown as { openPair(n: number): void }).openPair(0));
    await press(page, 'Play');
    await press(page, 'Sounds fine');
    await expect.poll(() => page.evaluate(async () => {
      const ctx = window.__game.registry.get('context') as { generatorMarks: { read(): Promise<{ marks: Record<string, { mark: string }> }> } };
      return Object.values((await ctx.generatorMarks.read()).marks).map((m) => m.mark);
    })).toEqual(['fine']);
    // the mark moved on to the next pair; 2 marks it weak from the keyboard
    await page.keyboard.press('2');
    await expect.poll(() => page.evaluate(async () => {
      const ctx = window.__game.registry.get('context') as { generatorMarks: { read(): Promise<{ marks: Record<string, { mark: string }> }> } };
      return Object.values((await ctx.generatorMarks.read()).marks).map((m) => m.mark).sort();
    })).toEqual(['fine', 'weak']);
    // D asks for the pair in the book's Drafts: the tests' bundle has no private pieces folder, so it says why not
    await page.keyboard.press('d');
    await expect.poll(async () => (await sceneTexts(page, 'generatorBench')).join(' ')).toContain('Drafts');
    // R lists the remakes that fit (a key by default); a line makes one, puts it after its pair and opens it
    const pairs = () => page.evaluate(() => (window.__game.scene.getScene('generatorBench') as unknown as { bench: { draw: { pairs: { derivation: { remade?: unknown } }[] } } }).bench.draw.pairs);
    const before = (await pairs()).length;
    await page.keyboard.press('r');
    await expect.poll(() => stage(page)).toBe('remake');
    await expect.poll(async () => (await sceneTexts(page, 'generatorBench')).join(' '), { timeout: 30_000 }).toMatch(/of \d+ fit/);
    // C turns what to change (the rhythm of a bar), Shift+C back to the key; 1 makes the first line
    await page.keyboard.press('c');
    await expect.poll(async () => (await sceneTexts(page, 'generatorBench')).join(' ')).toContain('rhythm of a bar');
    await page.keyboard.press('Shift+C');
    await expect.poll(async () => (await sceneTexts(page, 'generatorBench')).join(' '), { timeout: 30_000 }).toMatch(/of \d+ fit/);
    await page.keyboard.press('1');
    await expect.poll(() => stage(page), { timeout: 30_000 }).toBe('pair');
    const after = await page.evaluate(() => {
      const bench = (window.__game.scene.getScene('generatorBench') as unknown as { bench: { chosen: number; draw: { pairs: { id: string; derivation: { remade?: { from: string } } }[] } } }).bench;
      return { count: bench.draw.pairs.length, from: bench.draw.pairs[bench.chosen]?.derivation.remade?.from, before: bench.draw.pairs[bench.chosen - 1]?.id };
    });
    expect(after.count).toBe(before + 1);
    // the remake sits right after the pair it was made from
    expect(after.from).toBe(after.before);
    expect((await sceneTexts(page, 'generatorBench')).join(' ')).toContain('→');
    // Back returns through the list and the knobs to Admin
    await clickToolbar(page, 'back');
    await clickToolbar(page, 'back');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'admin');
    expectNoErrors(errors);
  });

  test('ft_1_69.AC4 a power user opens it from the errand manager', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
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
    await pickUnderGear(page, 'Errands');
    await waitForScene(page, 'powerUserGate');
    await page.keyboard.type('kodu');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacherHome');
    await expect.poll(() => sceneButton(page, 'teacherHome', 'Phrase generator')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'teacherHome', await sceneButton(page, 'teacherHome', 'Phrase generator'));
    await waitForScene(page, 'generatorBench');
    await clickToolbar(page, 'back');
    await waitForScene(page, 'teacherHome');
    expectNoErrors(errors);
  });
});
