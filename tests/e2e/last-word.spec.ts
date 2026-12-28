// Covers ft_1_85.AC7 to AC9: the last word opened from the oak spirit's talk on the knoll, reached from the menu, played to its
// end with a wrong card on the way, its round kept and paid; and left early. AC10: a song for the left hand.
// AC12: the birdwatcher's, which opens on a bird's call. AC14: none of the cards fits, and the student makes the song's end up.
import { type Page } from '@playwright/test';
import { LAST_WORD_RULES } from '../../src/core/lastword/game';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, menuButton, openGame, playWithVirtualPiano, sceneButton, setShortPiano, waitForScene } from './helpers';
import { talkToGame, walkToKnoll } from './turns';

interface LastWord { phase: 'sing' | 'find' | 'play' | 'next' | 'whole' | 'over'; line: number; step: string; played: number; open: number[]; out: number[]; caught: number; fact: string | null; done: boolean; empty: number | null; made: number[] }
interface Knoll {
  lastWordState: LastWord | null;
  exchange: { studentPhrase: { notes: { midi: number }[] } | null; input: { ask: { high: number; head?: number[] }; song: { lines: number[][] } }; find: { deal: { cards: number[][]; right: number } } | null; hold(): void; goOn(): void } | null;
  talkState: { showing: string; node: string } | null;
  talkTo(id: string): Promise<boolean>;
  choose(o: string): boolean;
  endPhrase(): void;
}
const KNOLL = 'knoll';
const state = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).lastWordState, KNOLL);
const keys = (page: Page) => page.evaluate((k) => ((window.__game.scene.getScene(k) as unknown as Knoll).exchange?.studentPhrase?.notes ?? []).map((n) => n.midi), KNOLL);
const skip = (page: Page) => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).endPhrase(), KNOLL);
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
  const choose = () => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).choose('lastWord'), KNOLL);
  // his list, then what to play together, then the song
  for (let i = 0; i < 12 && (await talk())?.node !== 'song'; i++) if (!(await choose())) await page.keyboard.press('Space');
  for (let i = 0; i < 6 && (await talk()) !== null; i++) await page.keyboard.press('Space');
  await expect.poll(() => state(page)).not.toBeNull();
}

/** The key that plays the next note asked on a piano from C4 up. */
const nextKey = async (page: Page) => { const [midi] = await keys(page); return midi! + 12 * Math.max(0, Math.ceil((60 - midi!) / 12)); };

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
    await expect.poll(async () => { await skip(page); return (await state(page))?.fact ?? null; }).toBe('✓3/4');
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

  test('ft_1_15.AC8 Kiur at the door in the middle of the song, or in the breath after a line: the song goes on where it was, its notes are paid once, and a finished song counts', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await openSong(page);
    const visit = (during: number[] = []) => page.evaluate(({ k, during }) => {
      const game = (window.__game.scene.getScene(k) as unknown as Knoll).exchange!;
      const press = (m: number) => { window.__virtualDevice!.press(m, 80); window.__virtualDevice!.release(m); };
      game.hold();
      during.forEach(press);
      game.goOn();
    }, { k: KNOLL, during });
    for (let line = 0; line < LAST_WORD_RULES.lines; line += 2) {
      await toCards(page, line);
      // the word held in the middle is looked for again; the keys while Kiur is there count nowhere
      if (line === 0) {
        await playWithVirtualPiano(page, (await keys(page)).slice(0, 2));
        await visit((await keys(page)).slice(0, 1));
        expect(await state(page)).toMatchObject({ phase: 'find', played: 0, caught: 0, open: [0, 1, 2] });
      }
      await playWithVirtualPiano(page, (await keys(page)).slice(0, 3));
      // the line held in the middle is begun again
      if (line === 0) {
        const rest = await keys(page);
        await playWithVirtualPiano(page, rest.slice(0, 1));
        await visit();
        expect(await keys(page)).toEqual(rest);
      }
      // held in the breath after the line: the character's next line, or the whole song
      const rest = await keys(page);
      const after = await page.evaluate(({ k, rest }) => {
        for (const m of rest) { window.__virtualDevice!.press(m, 80); window.__virtualDevice!.release(m); }
        const scene = window.__game.scene.getScene(k) as unknown as Knoll, phase = scene.lastWordState!.phase;
        scene.exchange!.hold();
        scene.exchange!.goOn();
        return [phase, scene.lastWordState!.phase, scene.lastWordState!.line];
      }, { k: KNOLL, rest });
      expect(after).toEqual(line + 2 < LAST_WORD_RULES.lines ? ['next', 'sing', line + 2] : ['next', 'whole', 0]);
    }
    const notes = await page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as { exchange: { input: { song: { lines: number[][] } } } }).exchange.input.song.lines.filter((_, i) => i % 2 === 1).flat().length, KNOLL);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ of: 4, right: 4, counted: true, xp: notes });
    expectNoErrors(errors);
  });

  test('ft_1_85.AC10 who reads the bass staff gets every other song for the left hand: its line is found and played an octave lower', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      profiles.active = { ...profiles.active, ladderLevels: { ...profiles.active.ladderLevels, 'reading-c4': 7, 'reading-c3': 5, 'reading-g4': 2, 'reading-c5': 1, hands: 2 } };
      await profiles.logRound({ kind: 'last-word', step: 'seen', of: 4, right: 1, wrong: 5, counted: false });
    });
    await openSong(page);
    await toCards(page, 0);
    const line = await keys(page);
    expect([Math.min(...line) >= 48, Math.max(...line) <= 60]).toEqual([true, true]);
    await playWithVirtualPiano(page, line);
    await expect.poll(async () => { const now = await state(page); return [now?.line, now?.phase, now?.caught]; }).toEqual([2, 'sing', 1]);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'last-word', right: 1, left: true, xp: line.length });
    expectNoErrors(errors);
  });

  test('ft_1_85.AC14 in the third song an empty sheet lies among the cards; none of the others fits the last word, and the student makes up the end, home on the last note', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      for (const asked of ['a|b', 'a|c']) await profiles.logRound({ kind: 'last-word', step: 'seen', of: 4, right: 1, wrong: 5, counted: false, asked });
    });
    await openSong(page);
    const last = LAST_WORD_RULES.lines - 1;
    let decoys = 0;
    for (let line = 0; line < last; line += 2) {
      await toCards(page, line);
      const { empty } = (await state(page))!;
      if (empty !== null && line + 1 < last) decoys += 1;
      for (let i = 0; i < 3; i++) await playWithVirtualPiano(page, (await keys(page)).slice(0, 1));
      expect((await state(page))!.phase).toBe(line + 1 < last ? 'play' : 'make');
      if (line + 1 < last) await playWithVirtualPiano(page, await keys(page));
    }
    expect(decoys).toBe(1);
    // the song's own line is asked of nobody: one key all the way, a black key on it not written
    const rest = await keys(page), home = rest.at(-1)!, word = (await state(page))!.made, same = rest.slice(1).map(() => 60);
    await playWithVirtualPiano(page, [61, ...same]);
    expect((await state(page))!.made).toEqual([...word, ...same.map(() => 0)]);
    // only the home note ends it
    await playWithVirtualPiano(page, [home + 12]);
    expect((await state(page))!.phase).toBe('make');
    // Kiur comes in the breath after it: what was played counts nowhere, and the end is made up anew
    const visited = await page.evaluate(({ k, home }) => {
      const scene = window.__game.scene.getScene(k) as unknown as Knoll;
      window.__virtualDevice!.press(home, 80);
      window.__virtualDevice!.release(home);
      const before = scene.lastWordState!.phase;
      scene.exchange!.hold();
      scene.exchange!.goOn();
      return [before, scene.lastWordState!.phase, scene.lastWordState!.made];
    }, { k: KNOLL, home });
    expect(visited).toEqual(['next', 'make', word]);
    await playWithVirtualPiano(page, [...same, home]);
    await expect.poll(async () => (await state(page))?.phase).toBe('whole');
    const lines = await page.evaluate((k) => { const { lines, input } = (window.__game.scene.getScene(k) as unknown as { exchange: { lines: number[][]; input: { song: { lines: number[][] } } } }).exchange; return { mine: lines[7]!, asked: input.song.lines.filter((_, i) => i % 2 === 1).flat().length }; }, KNOLL);
    expect(lines.mine.slice(3, -1)).toEqual(same.map(() => 0));
    await expect.poll(async () => { await skip(page); return (await state(page))?.fact ?? null; }).toBe('✓4/4');
    await page.keyboard.press('Escape');
    // paid: every note that was read, the last one too, and none that was made up
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'last-word', of: 4, right: 4, counted: true, xp: lines.asked - same.length });
    expectNoErrors(errors);
  });

  test('ft_1_85.AC14 ft_1_89.AC12 on a piano with fewer keys what is made up is written where it is played, for the left hand too, and home is played where its key is', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await page.evaluate(async () => {
      const { profiles } = window.__game.registry.get('context');
      profiles.active = { ...profiles.active, ladderLevels: { ...profiles.active.ladderLevels, 'reading-c4': 7, 'reading-c3': 5, 'reading-g4': 2, 'reading-c5': 1, hands: 2 } };
      for (const asked of ['a|b', 'a|c']) await profiles.logRound({ kind: 'last-word', step: 'seen', of: 4, right: 1, wrong: 5, counted: false, asked });
    });
    // from C4 up: every key of the left hand's song stands an octave higher, and none of them is on the piano as written
    await setShortPiano(page, 60, 96);
    await openSong(page);
    for (let line = 0; line < 7; line += 2) {
      await toCards(page, line);
      const now = await keys(page), rest = now.slice(3);
      expect(Math.max(...now)).toBeLessThanOrEqual(60);
      for (let i = 0; i < 3; i++) await playWithVirtualPiano(page, [await nextKey(page)]);
      if (line === 6) continue;
      // the rest of a line is moved whole, C4 with it, once one of its notes is not on the piano (ft_1_89 rule 7)
      const move = 12 * Math.max(0, Math.ceil((60 - Math.min(...rest)) / 12));
      await playWithVirtualPiano(page, rest.map((midi) => midi + move));
    }
    const rest = await keys(page), word = (await state(page))!.made;
    expect((await state(page))!.phase).toBe('make');
    // C4 is the highest key written for the left hand; it is a stand-in for C3, but here it is itself
    await playWithVirtualPiano(page, rest.slice(1).map(() => 60));
    expect((await state(page))!.made).toEqual([...word, ...rest.slice(1).map(() => 7)]);
    await playWithVirtualPiano(page, [await nextKey(page)]);
    await expect.poll(async () => (await state(page))?.phase).toBe('whole');
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'last-word', of: 4, right: 4 });
    expectNoErrors(errors);
  });

  test('ft_1_85.AC12 from the menu to the birdwatcher\'s song: it opens on the call of a bird tune, and the call comes back as the card to find', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual&actors=1');
    await walkToKnoll(page, [], 'birdwatcher');
    await expect.poll(() => page.evaluate((k) => (window.__game.scene.getScene(k) as unknown as Knoll).talkTo('birdwatcher'), KNOLL)).toBe(true);
    await talkToGame(page, 'lastWord');
    const song = await page.evaluate((k) => { const { ask, song } = (window.__game.scene.getScene(k) as unknown as Knoll).exchange!.input; return { head: ask.head!, lines: song.lines }; }, KNOLL);
    // the ways the bird tunes begin that a beginner reads: a cuckoo, an eagle's whistle, a clear fountain
    expect(['4,2,4,2', '2,4,2,1,0', '0,0,2,2,1']).toContain(String(song.head));
    expect(song.lines[0]!.slice(0, song.head.length)).toEqual(song.head);
    expect(song.lines[5]!.slice(0, 3)).toEqual(song.head.slice(0, 3));
    await toCards(page, 0);
    for (let i = 0; i < 3; i++) await playWithVirtualPiano(page, (await keys(page)).slice(0, 1));
    expect((await state(page))!.phase).toBe('play');
    await playWithVirtualPiano(page, await keys(page));
    await toCards(page, 2);
    await page.keyboard.press('Escape');
    await expect.poll(() => state(page)).toBeNull();
    await expect.poll(async () => (await rounds(page)).at(-1)).toMatchObject({ kind: 'last-word', left: true, by: 'birdwatcher' });
    expectNoErrors(errors);
  });
});
