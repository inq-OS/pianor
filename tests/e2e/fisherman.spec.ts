// Covers ft_1_22.AC1 and AC10 for the second character, the Prangli fisherman: he stands in the docks' hut, is "???"
// until asked who he is, and tells where his first tune comes from before teaching it.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, letGameRun, openGame, sceneButton, waitForScene, type PageErrors } from './helpers';

/** Inside the hut on the boulder: the docks' characters stand there. */
const HUT = 'docks-hut-inside';

interface TalkState { showing: 'line' | 'student' | 'choices'; node: string; line: string; choices: string[] }

const talk = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('docks-hut-inside') as unknown as { talkState: TalkState | null }).talkState);
const world = (page: Page) => page.evaluate(async () => {
  const { profiles } = window.__game.registry.get('context');
  return (await profiles.worldOf(profiles.profile.id)) as { flags: string[] };
});

/** The hut with its characters standing (`?actors=1`). */
async function openHut(page: Page): Promise<PageErrors> {
  const errors = await openGame(page, '?actors=1');
  await page.evaluate(() => {
    window.__game.scene.stop('menu');
    window.__game.scene.start('docks-hut-inside');
  });
  await waitForScene(page, HUT);
  await letGameRun(page, 3, 50);
  return errors;
}

/** Press Space until the talk shows its choices (or ends). */
async function pressToChoices(page: Page): Promise<void> {
  for (let i = 0; i < 12; i++) {
    const state = await talk(page);
    if (!state || state.showing === 'choices') return;
    await page.keyboard.press('Space');
  }
}

test.describe('the Prangli fisherman at the docks', () => {
  test('ft_1_22.AC10 the fisherman is "???" until asked who he is; then his name shows and he tells about his first tune', async ({ page }) => {
    const errors = await openHut(page);
    expect(await sceneButton(page, HUT, 'Fisherman')).toBe(-1);
    await clickButton(page, HUT, await sceneButton(page, HUT, '???'));
    await expect.poll(() => talk(page)).toMatchObject({ showing: 'line', node: 'hello', line: 'talk.fisherman.hello' });
    await pressToChoices(page);
    expect(await talk(page)).toMatchObject({ showing: 'choices', node: 'ask', choices: ['talk.fisherman.askWho', 'talk.fisherman.askTeach', 'talk.fisherman.askLater'] });
    await page.keyboard.press('Enter'); // "Who are you?"
    await pressToChoices(page);
    expect(await talk(page)).toMatchObject({ showing: 'choices', node: 'who' });
    expect((await world(page)).flags).toEqual(expect.arrayContaining(['met-fisherman', 'known-fisherman']));
    await page.keyboard.press('Enter'); // "Teach me a song!": he says where it comes from first
    await expect.poll(() => talk(page)).toMatchObject({ line: 'talk.fisherman.askTeach' });
    await page.keyboard.press('Space');
    expect(await talk(page)).toMatchObject({ showing: 'line', node: 'teach', line: 'piece.fisherman-1.about' });
    await waitForScene(page, HUT);
    expectNoErrors(errors);
  });

  test('ft_1_22.AC1 he is met inside the hut only: from the docks a press on him takes the way to the hut, and from the sea nobody stands in it', async ({ page }) => {
    const errors = await openGame(page, '?actors=1');
    const actors = (scene: string) => page.evaluate((key) => {
      const { root } = window.__game.scene.getScene(key) as unknown as { root: Phaser.GameObjects.Container };
      return root.list.some((o) => o.name === 'actor:fisherman');
    }, scene);
    const seen: Record<string, { stands: boolean; pressed: boolean }> = {};
    for (const scene of ['docks', 'docks-hut', HUT]) {
      await page.evaluate((key) => {
        for (const other of ['menu', 'docks', 'docks-hut', 'docks-hut-inside']) window.__game.scene.stop(other);
        window.__game.scene.start(key);
      }, scene);
      await waitForScene(page, scene);
      await letGameRun(page, 3, 50);
      seen[scene] = { stands: await actors(scene), pressed: (await sceneButton(page, scene, '???')) >= 0 };
    }
    expect(seen).toEqual({ docks: { stands: true, pressed: false }, 'docks-hut': { stands: false, pressed: false }, [HUT]: { stands: true, pressed: true } });
    expectNoErrors(errors);
  });
});
