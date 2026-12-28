// Covers ft_1_79.AC5 to AC7 and ft_0_10.AC13, AC19.
import type { Page } from '@playwright/test';
import { LITTLE_STEPS, clickButton, expectNoErrors, openGame, openPiece, playAtPace, playWithKeys, playWithVirtualPiano, sceneButton, sceneTexts, toScoreScreen, waitForScene } from './helpers';
import { expect, test } from './fixtures';
import { call, choose, shot } from './pianoKeys';

/** The six skills on the player's card (ft_1_79): each with its level and bar, and what a pressed one is made of. */

/** The room of the first player, who has already earned `xp`, by skill. */
async function openRoom(page: Page, xp: Readonly<Record<string, number>> = {}) {
  const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
  await clickButton(page, 'profiles', 0);
  await waitForScene(page, 'profile');
  await page.evaluate(async (earned) => {
    const { profiles } = window.__game.registry.get('context') as { profiles: { addTrainerXp(skill: string, xp: number): Promise<unknown>; active: Record<string, unknown> } };
    for (const [skill, amount] of Object.entries(earned)) await profiles.addTrainerXp(skill, amount);
    profiles.active = { ...profiles.active, ladderLevels: { reading: 3, values: 1, ear: 2, hands: 5 } }; // the one reading level of a save from before the branches
  }, xp);
  return errors;
}
const openCard = async (page: Page) => clickButton(page, 'profile', await sceneButton(page, 'profile', 'Your card'));
/** The names of the card's numbers: `card:skill:ear:3`, `card:ladder:values:1`. */
const named = (page: Page, part: string) => page.evaluate((start) => {
  const { root } = window.__game.scene.getScene('profile') as unknown as { root: { list: { name: string }[] } };
  return root.list.map((o) => o.name).filter((name) => name.startsWith(start));
}, `card:${part}:`);

test.describe('the six skills (ft_1_79)', () => {
  test('ft_1_79.AC5 the card shows the rank and each skill with its level and the XP toward the next', async ({ page }) => {
    const errors = await openRoom(page, { reading: 160, ear: 40 });
    await openCard(page);
    await expect.poll(() => named(page, 'skill')).toEqual(['card:skill:reading:3', 'card:skill:rhythm:1', 'card:skill:technique:1', 'card:skill:ear:1', 'card:skill:theory:1', 'card:skill:repertoire:1']);
    expect(await sceneTexts(page, 'profile')).toEqual(expect.arrayContaining(['Rank 2', '200 XP', 'Reading', '10 / 150', 'Ear', '40 / 50', 'Pieces', '0 / 50']));
    await page.screenshot({ path: 'test-results/skills-card.png' });
    expectNoErrors(errors);
  });

  test('ft_1_79.AC6 ft_0_10.AC13 a pressed skill shows its concept ladders and what else is counted of it', async ({ page }) => {
    const errors = await openRoom(page);
    await openCard(page);
    // reading is open first: its branches and the steps and leaps
    await expect.poll(() => named(page, 'ladder')).toHaveLength(9);
    expect(await named(page, 'ladder')).toContain('card:ladder:reading-c4:3');
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Rhythm'));
    await expect.poll(() => named(page, 'ladder')).toEqual(['card:ladder:values:1']);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Technique'));
    await expect.poll(() => named(page, 'ladder')).toEqual(['card:ladder:hands:5']);
    await page.screenshot({ path: 'test-results/skills-card-technique.png' });
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Pieces'));
    await expect.poll(() => named(page, 'ladder')).toEqual([]);
    expect(await sceneTexts(page, 'profile')).toEqual(expect.arrayContaining(['Pieces played', 'Times played through', 'Pieces with five stars', 'Wins against characters']));
    await page.screenshot({ path: 'test-results/skills-card-pieces.png' });
    expectNoErrors(errors);
  });

  test('ft_1_79.AC6 by keyboard: right on a skill\'s row opens it and stands on its train button, left goes back to the row', async ({ page }) => {
    const errors = await openRoom(page);
    await openCard(page);
    const focused = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { focusedButton?: { labelText: string } }).focusedButton?.labelText);
    await page.keyboard.press('ArrowDown'); // the first key only shows the focus
    for (const skill of ['Reading', 'Ear']) {
      for (let i = 0; i < 6 && (await focused()) !== skill; i++) await page.keyboard.press('ArrowDown');
      expect(await focused()).toBe(skill);
      await page.keyboard.press('ArrowRight');
      expect(await focused()).toBe(`Train: ${skill}`);
      await page.keyboard.press('ArrowLeft');
      expect(await focused()).toBe(skill);
    }
    expectNoErrors(errors);
  });

  test('ft_0_10.AC19 a pressed ladder shows its next level on a staff and plays it; Esc goes back to the card, then to the room', async ({ page }) => {
    const errors = await openRoom(page);
    await openCard(page);
    const sheet = () => page.evaluate(() => {
      const { example, exampleStaff, exampleHeard } = window.__game.scene.getScene('profile') as unknown as { example: { shown: { chart: { notes: { midi: number }[] }; known: number[] } } | null; exampleStaff: object | null; exampleHeard: object | null };
      return { staff: exampleStaff !== null, heard: exampleHeard !== null, fresh: example ? [...new Set(example.shown.chart.notes.filter((_, i) => !example.shown.known.includes(i)).map((n) => n.midi))] : [] };
    });
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'What comes next: C4 4'));
    await expect.poll(() => named(page, 'next')).toEqual(['card:next:reading-c4:4']);
    expect(await sheet()).toEqual({ staff: true, heard: false, fresh: [67] });
    await shot(page, 'next-reading');
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Listen'));
    expect((await sheet()).heard).toBe(true);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Stop'));
    expect((await sheet()).heard).toBe(false);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Listen'));
    await page.keyboard.press('Escape');
    await expect.poll(() => named(page, 'ladder')).toHaveLength(9);
    expect(await sheet()).toMatchObject({ staff: false, heard: false });
    for (const [skill, row] of [['Rhythm', 2], ['Technique', 6], ['Ear', 3]] as const) {
      await clickButton(page, 'profile', await sceneButton(page, 'profile', skill));
      await clickButton(page, 'profile', await sceneButton(page, 'profile', `What comes next: ${row}`));
      expect((await sheet()).staff).toBe(true);
      await shot(page, `next-${skill}`);
      await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Close'));
    }
    // the second tap of a double tap on the sheet's Close leaves the card open
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('profile') as unknown as { openNext(ladder: string): void; cardButtons: { labelText: string; press(): void }[] };
      scene.openNext('ear');
      for (let tap = 0; tap < 2; tap++) scene.cardButtons.find((b) => b.labelText === 'Close')!.press();
    });
    expect(await named(page, 'skill')).toHaveLength(6);
    await page.keyboard.press('Escape');
    await expect.poll(() => named(page, 'skill')).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_0_10.AC19 at the top rank the card\'s Close stands clear of the XP and closes the card', async ({ page }) => {
    const errors = await openRoom(page, { reading: 100000 });
    await openCard(page);
    await expect.poll(() => named(page, 'skill')).toHaveLength(6);
    await shot(page, 'top-rank');
    const clear = await page.evaluate(() => {
      const { root, cardButtons } = window.__game.scene.getScene('profile') as unknown as { root: { list: { text?: string; x: number; y: number; width: number }[] }; cardButtons: { labelText: string; rect: { x: number; y: number } }[] };
      const close = cardButtons.find((b) => b.labelText === 'Close')!.rect;
      return root.list.filter((o) => o.text?.includes('XP')).every((o) => o.x + o.width <= close.x || o.y + 8 <= close.y);
    });
    expect(clear).toBe(true);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Close'));
    await expect.poll(() => named(page, 'skill')).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_0_10.AC19 by keyboard and by the piano: a ladder\'s row opens its next level, and going back stands on the row', async ({ page }) => {
    const errors = await openRoom(page);
    await openCard(page);
    const focused = () => page.evaluate(() => (window.__game.scene.getScene('profile') as unknown as { focusedButton?: { labelText: string } }).focusedButton?.labelText);
    await page.keyboard.press('ArrowDown');
    expect(await focused()).toBe('Reading');
    // past the six skills to the first line of ladders
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown');
    const row = await focused();
    expect(row).toBe('What comes next: C4 4');
    await page.keyboard.press('Enter');
    expect(await focused()).toBe('Listen');
    await page.keyboard.press('Escape');
    expect(await focused()).toBe(row);
    await call(page, 'profile');
    await choose(page, 'profile', /^What comes next: C4 4$/);
    await expect.poll(() => named(page, 'next')).toEqual(['card:next:reading-c4:4']);
    expectNoErrors(errors);
  });

  test('ft_1_79.AC6 the pressed skill\'s button opens what trains it: the ear trainer for the ear', async ({ page }) => {
    const errors = await openRoom(page);
    await openCard(page);
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Ear'));
    await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Train: Ear'));
    await waitForScene(page, 'earTrainer');
    expectNoErrors(errors);
  });

  test('ft_1_79.AC6 the rhythm row opens the steady beat, and the pieces once the teacher took it off the stand', async ({ page }) => {
    const errors = await openRoom(page);
    const trainRhythm = async () => {
      await openCard(page);
      await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Rhythm'));
      await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Train: Rhythm'));
    };
    await trainRhythm();
    await waitForScene(page, 'steady');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context') as { profiles: { learnSettings: object; active: { settings: object } } };
      profiles.active = { ...profiles.active, settings: { ...profiles.active.settings, learn: { ...profiles.learnSettings, steady: false } } };
      window.__game.scene.stop('steady');
      window.__game.scene.start('profile');
    });
    await waitForScene(page, 'profile');
    await trainRhythm();
    await waitForScene(page, 'menu');
    expectNoErrors(errors);
  });

  test('ft_1_79.AC7 the ear trainer shows the skill a found note raised', async ({ page }) => {
    const errors = await openRoom(page, { ear: 49.95 });
    await page.evaluate(() => {
      window.__game.scene.stop('profile');
      window.__game.scene.start('earTrainer');
    });
    await waitForScene(page, 'earTrainer');
    const ear = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('earTrainer') as unknown as { notes: number[]; rose: unknown[] };
      return { notes: scene.notes, rose: scene.rose.at(-1) ?? null };
    });
    await expect.poll(async () => (await ear()).notes.length).toBeGreaterThan(0);
    await playWithVirtualPiano(page, (await ear()).notes);
    await expect.poll(async () => (await ear()).rose).toBe('2');
    await page.screenshot({ path: 'test-results/skills-risen-ear.png' });
    expectNoErrors(errors);
  });

  test('ft_1_79.AC7 a tune round shows the rank and the skill it raised, beside the row and the XP', async ({ page }) => {
    const errors = await openRoom(page, { reading: 50, rhythm: 49.95 });
    await page.evaluate(async () => {
      await window.__game.registry.get('context').profiles.saveSteady({ cleared: [], row: 2, rowOf: 'beats', rounds: 2 });
      window.__game.scene.stop('profile');
      window.__game.scene.start('steady');
    });
    await waitForScene(page, 'steady');
    const notes = await page.evaluate(() => (window.__game.scene.getScene('steady') as unknown as { round: { tune: { notes: { midi: number; tick: number }[] } } }).round.tune.notes.map(({ midi, tick }) => ({ midi, tick })));
    await playAtPace(page, notes, 400);
    const rose = () => page.evaluate(() => (window.__game.scene.getScene('steady') as unknown as { ended: { rose: unknown[] } | null }).ended?.rose.filter((part) => typeof part === 'string') ?? null);
    await expect.poll(rose).toEqual(['2', ' ', '2']);
    await page.screenshot({ path: 'test-results/skills-risen-round.png' });
    expectNoErrors(errors);
  });

  test('ft_1_79.AC7 a skill that rises in a trainer is shown there at once, with its symbol and level', async ({ page }) => {
    const errors = await openRoom(page, { reading: 149 });
    await page.evaluate(() => {
      window.__game.scene.stop('profile');
      window.__game.scene.start('noteTrainer');
    });
    await waitForScene(page, 'noteTrainer');
    const risen = () => page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { levelUp: unknown[] | null }).levelUp?.at(-1) ?? null);
    expect(await risen()).toBeNull();
    const target = await page.evaluate(() => (window.__game.scene.getScene('noteTrainer') as unknown as { round: { target: number } }).round.target);
    await playWithVirtualPiano(page, [target]);
    await expect.poll(risen).toBe('3');
    await page.screenshot({ path: 'test-results/skills-risen.png' });
    expectNoErrors(errors);
  });

  test('ft_1_79.AC7 a piece that raises a skill shows it with the results', async ({ page }) => {
    const errors = await openGame(page);
    // less than one XP short of the second level of Pieces: any play reaches it
    await page.evaluate(() => (window.__game.registry.get('context') as { profiles: { addTrainerXp(skill: string, xp: number): Promise<unknown> } }).profiles.addTrainerXp('repertoire', 49.95));
    await openPiece(page, 'Little Steps');
    await playWithKeys(page, LITTLE_STEPS);
    await toScoreScreen(page);
    await expect.poll(() => sceneTexts(page, 'results')).toContain('2');
    await page.screenshot({ path: 'test-results/skills-results.png' });
    expectNoErrors(errors);
  });
});
