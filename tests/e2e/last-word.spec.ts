// Covers ft_1_85.AC7 to AC9: the last word opened from the oak spirit's talk on the knoll, reached from the menu, played to its
// end with a wrong card on the way, its round kept and paid; and left early.
import { type Page } from '@playwright/test';
import { LAST_WORD_RULES } from '../../src/core/lastword/game';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, menuButton, openGame, playWithVirtualPiano, sceneButton, waitForScene } from './helpers';

interface LastWord { phase: 'sing' | 'find' | 'play' | 'whole' | 'over'; line: number; step: string; played: number; open: number[]; out: number[]; caught: number; fact: string | null; done: boolean }
interface Knoll {
  lastWordState: LastWord | null;
  exchange: { studentPhrase: { notes: { midi: number }[] } | null; input: { ask: { high: number }; }; find: { deal: { cards: number[][]; right: number } } | null } | null;
  talkState: { showing: string; node: string } | null;
  talkTo(id: string): Promise<boolean>;
  chooseTug(o: string): boolean;
  endTugPhrase(): void;
}
const KNOLL = 'knoll';
const state = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).lastWordState, KNOLL);
const keys = (page: Page) => page.evaluate((k) => ((window.__game.scene.getScene(k) as unknown as Knoll).exchange?.studentPhrase?.notes ?? []).map((n) => n.midi), KNOLL);
const skip = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).endTugPhrase(), KNOLL);
const rounds = (page: Page) => page.evaluate(() => (window.__game.registry.get('context').profiles.profile.rounds ?? []) as { kind: string; step: string; of: number; right: number; counted: boolean; left?: boolean; by?: string; xp?: number }[]);

/** The student's own way: the menu, the room, its door, the map of Keri, the knoll; then the oak spirit's talk to his song. */
async function openSong(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const { profiles } = window.__game.registry.get('context');
    const world = await profiles.worldOf(profiles.profile.id);
    await profiles.saveWorld(profiles.profile.id, {
      ...world, flags: ['met-puuvaim', 'known-puuvaim'], helped: { puuvaim: { rounds: 0, wellOn: new Date().toLocaleDateString('sv') } },
      met: { puuvaim: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: [], tugs: { won: 0, lost: 0, bestLevel: 0 } } },
    });
  });
  await clickButton(page, 'menu', await menuButton(page, 'Back'));
  await waitForScene(page, 'profile');
  await expect.poll(() => sceneButton(page, 'profile', 'Door')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'profile', await sceneButton(page, 'profile', 'Door'));
  await waitForScene(page, 'keriMap');
  await clickButton(page, 'keriMap', await sceneButton(page, 'keriMap', 'Grassy knoll'));
  await waitForScene(page, KNOLL);
  await expect.poll(() => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).talkTo('puuvaim'), KNOLL)).toBe(true);
  const talk = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).talkState, KNOLL);
  const choose = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).chooseTug('lastWord'), KNOLL);
  // his list, then what to play together, then the song
  for (let i = 0; i < 12 && (await talk())?.node !== 'song'; i++) if (!(await choose())) await page.keyboard.press('Space');
  for (let i = 0; i < 6 && (await talk()) !== null; i++) await page.keyboard.press('Space');
  await expect.poll(() => state(page)).not.toBeNull();
}

/** The character's line cut short, then the cards. */
async function toCards(page: Page, line: number): Promise<void> {
  await expect.poll(async () => { const now = await state(page); return [now?.phase, now?.line]; }).toEqual(['sing', line]);
  await skip(page);
  await expect.poll(async () => (await state(page))?.phase).toBe('find');
}

test.describe('the last word (ft_1_85)', () => {
  test('ft_1_85.AC7 ft_1_85.AC8 from the menu to the oak spirit\'s song, sung to its end: a wrong key crosses out its card, the found line is played, and the round is kept and pays', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openSong(page);
    for (let line = 0; line < LAST_WORD_RULES.lines; line += 2) {
      await toCards(page, line);
      const now = (await state(page))!;
      expect(now).toMatchObject({ line: line + 1, step: 'seen', open: [0, 1, 2], out: [] });
      if (line === 0) {
        // up to the first key where a wrong card differs, then that card's key
        const wrong = await page.evaluate((k) => {
          const { deal } = (window.__game.scene.getScene(k) as unknown as Knoll).exchange!.find!;
          const own = deal.cards[deal.right]!, white = (s: number) => 60 + 12 * Math.floor(s / 7) + [0, 2, 4, 5, 7, 9, 11][((s % 7) + 7) % 7]!;
          const card = deal.cards.findIndex((c, i) => i !== deal.right && c[0] === own[0]), at = deal.cards[card]!.findIndex((s, i) => s !== own[i]);
          return { card, keys: deal.cards[card]!.slice(0, at + 1).map(white) };
        }, KNOLL);
        await playWithVirtualPiano(page, wrong.keys);
        await expect.poll(async () => (await state(page))?.out).toEqual([wrong.card]);
        expect((await state(page))!.phase).toBe('find');
      }
      // the wrong key may be the word's first note; the rest is asked key by key
      for (let i = 0; i < 3 && (await state(page))?.phase === 'find'; i++) await playWithVirtualPiano(page, (await keys(page)).slice(0, 1));
      expect((await state(page))!.phase).toBe('play');
      await playWithVirtualPiano(page, await keys(page));
    }
    await expect.poll(async () => (await state(page))?.phase).toBe('whole');
    await expect.poll(async () => { await skip(page); return (await state(page))?.fact ?? null; }).toBe('3/4');
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'last-word', step: 'seen', of: 4, right: 3, counted: true, by: 'puuvaim' });
    expect((await rounds(page)).at(-1)!.xp).toBeGreaterThan(10);
    expectNoErrors(errors);
  });

  test('ft_1_85.AC9 left with Esc it keeps what was found, counts nothing, and the knoll is as before', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openSong(page);
    await toCards(page, 0);
    await playWithVirtualPiano(page, (await keys(page)).slice(0, 3));
    await expect.poll(async () => (await state(page))?.phase).toBe('play');
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'last-word', of: 1, right: 1, counted: false, left: true });
    expectNoErrors(errors);
  });
});
