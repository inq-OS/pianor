import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, lastButton, openFromStand, openGame, openPiece, pickChoice, pressPracticeButton, profileButton, sceneButton, sceneTexts, totalXp, waitForScene } from './helpers';

/** Backing tracks (ft_1_81): the player's own from the room's stand, and a song's from its practice screen. */

interface Shown { turn: number; playing: boolean; held: Set<number>; track: { fifths: number; mode: string; feel: string; swing: boolean; sound: string; form: string[]; sections: { name: string; bars: string }[] } }

const track = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('backing') as unknown as Shown).track);
const section = async (page: Page, name: string) => (await track(page)).sections.find((s) => s.name === name)?.bars;
const playing = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('backing') as unknown as Shown).playing);
const press = async (page: Page, label: string) => {
  await expect.poll(() => sceneButton(page, 'backing', label), label).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'backing', await sceneButton(page, 'backing', label));
};
/** Presses `opener`, then the choice `choice` of the menu it opens. */
const pick = (page: Page, opener: string, choice: string) => pickChoice(page, 'backing', opener, choice);

async function openOwnTracks(page: Page): Promise<void> {
  await clickButton(page, 'profiles', await profileButton(page, 'TUVI'));
  await waitForScene(page, 'profile');
  await openFromStand(page, 'Backing tracks: play along or make your own');
  await waitForScene(page, 'backing');
}

test.describe('backing tracks (ft_1_81)', () => {
  test('ft_1_81.AC9 ft_1_81.AC8 from the stand: a track of two sections is put together, played along with, and kept @smoke', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openOwnTracks(page);
    expect(await section(page, 'A')).toBe('I | V | vi | IV');
    await pick(page, 'Chords of section A', 'I  IV  V  I');
    await expect.poll(() => section(page, 'A')).toBe('I | IV | V | I');
    await pick(page, 'Add a section', 'B+');
    await expect.poll(async () => (await track(page)).form).toEqual(['A', 'B']);
    await pick(page, 'Chords of section B', '12-bar blues');
    await expect.poll(async () => (await section(page, 'B'))?.split('|').length).toBe(12);
    await pick(page, 'How it is played: Bass and chord', 'Walking bass');
    // a walking bass swings by itself; the switch evens it out
    await expect.poll(() => track(page)).toMatchObject({ feel: 'walk', swing: true, sound: 'guitar' });
    await press(page, 'Swing');
    await pick(page, 'The chords are played on: Nylon strings', 'Jazz guitar');
    await expect.poll(() => track(page)).toMatchObject({ feel: 'walk', swing: false, sound: 'guitar', guitar: 'jazz' });
    // a guitar is fetched only when it is picked
    const playable = (guitar: string) => page.evaluate((name) => (window.__game.scene.getScene('backing') as unknown as { player: { players: Record<string, { playable: boolean }> } }).player.players[name]?.playable, guitar);
    await expect.poll(() => playable('jazz'), { timeout: 15_000 }).toBe(true);
    expect(await playable('acoustic')).toBe(false);
    await pick(page, 'The chords are played on: Jazz guitar', 'Piano');
    await expect.poll(() => track(page)).toMatchObject({ sound: 'piano' });

    // a section taken out by a slip comes back whole
    const whole = await track(page);
    await press(page, 'Remove this section');
    await expect.poll(async () => (await track(page)).form).toEqual(['A']);
    await press(page, 'Undo');
    await expect.poll(() => track(page)).toEqual(whole);

    const xp = await totalXp(page);
    await press(page, 'Play');
    await expect.poll(() => playing(page)).toBe(true);
    // a section opened while the band plays stays open until the band is there, and from then on the screen follows it
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('backing') as unknown as { player: { where(): { begun: boolean } | null } }).player.where()?.begun)).toBe(true);
    const turns = await page.evaluate(async () => {
      const scene = window.__game.scene.getScene('backing') as unknown as Shown & { openTurn(turn: number): void; player: { where(): { waits: string | null } | null } };
      scene.openTurn(1);
      const seen: number[] = [];
      for (let i = 0; i < 200 && (seen.length < 5 || scene.player.where()?.waits); i++) {
        seen.push(scene.turn);
        await new Promise((done) => setTimeout(done, 40));
      }
      return seen;
    });
    expect(new Set(turns)).toEqual(new Set([1]));
    await page.evaluate(() => window.__virtualDevice!.press(60, 80));
    await expect.poll(() => page.evaluate(() => [...(window.__game.scene.getScene('backing') as unknown as Shown).held])).toEqual([60]);
    await page.keyboard.press('Space');
    await expect.poll(() => playing(page)).toBe(false);
    // nothing played along is judged or paid (AX-1): a round without end is no way to XP
    expect(await totalXp(page)).toBe(xp);

    const made = await track(page);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'profile');
    await openFromStand(page, 'Backing tracks: play along or make your own');
    await waitForScene(page, 'backing');
    expect(await track(page)).toEqual(made);
    expectNoErrors(errors);
  });

  test('ft_1_81.AC9 ft_1_81.AC12 from a song: its written chords stand there, one is set by hand and undone, and Back is the song again', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Jingle Bells');
    await pressPracticeButton(page, 'Chords and backing track');
    await waitForScene(page, 'backing');
    expect(await sceneTexts(page, 'backing')).toContain('Jingle Bells');
    const read = await track(page);
    expect(read.sections[0]!.bars.split('|').every((bar) => bar.trim() === 'I')).toBe(true);
    // written with the song: the seventh bar is D7, which the tune alone does not tell
    expect(await section(page, 'B')).toBe('IV | I | II7 | V7');
    // the last C on the screen is the section's last chord (the first one is section C)
    await clickButton(page, 'backing', await lastButton(page, 'backing', 'C'));
    await expect.poll(() => lastButton(page, 'backing', 'F')).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'backing', await lastButton(page, 'backing', 'F'));
    await expect.poll(async () => (await track(page)).sections[0]!.bars).toMatch(/\| I \| IV$/);
    // the tune still lies over the chord set by hand
    expect(await lastButton(page, 'backing', 'The tune plays along')).toBeGreaterThanOrEqual(0);
    await press(page, 'Play');
    await expect.poll(() => playing(page)).toBe(true);
    await press(page, 'Undo');
    await expect.poll(() => track(page)).toEqual(read);
    await pick(page, 'Chords of section A', 'I  IV  V  I');
    await expect.poll(() => section(page, 'A')).toBe('I | IV | V | I');
    await pick(page, 'Chords of section A', 'The song\'s own chords');
    await expect.poll(() => track(page)).toEqual(read);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'practice');
    expect(await page.evaluate(() => window.__game.scene.getScene('practice').chart.id as string)).toBe('jingle-bells');
    expectNoErrors(errors);
  });

  test('ft_1_81.AC10 ft_1_81.AC11 trading bars: the game plays four, the student answers, and the answer stands on the staff', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openOwnTracks(page);
    await pick(page, 'Chords of section A', '12-bar blues');
    const xp = await totalXp(page);
    await press(page, 'Trade four bars: the game plays, you answer');
    for (let i = 0; i < 10; i++) await press(page, 'Faster');
    await press(page, 'Play');
    interface Trading { player: { where(): { bar: number } | null }; trade: { now(at: number): { turn: string | null } } | null; tradeAt: number; lines: { chart: { notes: { midi: number }[] } | null; number: { text: string } | null }[] }
    const see = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('backing') as unknown as Trading;
      return { bar: scene.player.where()?.bar ?? -9, turn: scene.trade!.now(scene.tradeAt).turn, count: scene.lines[1]!.number?.text ?? null, lines: scene.lines.map((l) => l.chart!.notes.map((n) => n.midi)) };
    });
    await expect.poll(async () => (await see()).turn, { timeout: 15_000 }).toBe('game');
    const { lines: [game, mine] } = await see();
    expect(game!.length).toBeGreaterThan(3);
    expect(mine).toEqual([]);
    // the last bar counts the student in
    await expect.poll(async () => (await see()).count, { timeout: 15_000, intervals: [50] }).toBe('2');
    await expect.poll(async () => (await see()).turn, { timeout: 15_000, intervals: [50] }).toBe('player');
    for (const key of [67, 70, 72]) {
      await page.evaluate((midi) => window.__virtualDevice!.press(midi, 80), key);
      await page.waitForTimeout(350);
      await page.evaluate((midi) => window.__virtualDevice!.release(midi), key);
    }
    await expect.poll(async () => [...new Set((await see()).lines[1])]).toEqual([67, 70, 72]);
    // the game goes on with four bars of its own, and the answer stays to be read
    await expect.poll(async () => (await see()).turn, { timeout: 15_000 }).toBe('game');
    const after = await see();
    expect(after.lines[0]).not.toEqual(game);
    expect([...new Set(after.lines[1])]).toEqual([67, 70, 72]);
    await press(page, 'Stop');
    expect([...new Set((await see()).lines[1])]).toEqual([67, 70, 72]);
    expect(await totalXp(page)).toBe(xp);
    await press(page, 'Trade four bars: the game plays, you answer');
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('backing') as unknown as Trading).lines.length)).toBe(0);
    expectNoErrors(errors);
  });

  test('ft_1_81.AC16 a saxophone plays over a track that swings, is switched off again, and is not offered over one that does not', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openOwnTracks(page);
    // four chords in even eighths: nothing for it
    await expect.poll(() => sceneButton(page, 'backing', 'Saxophone: needs swing, four beats to a bar')).toBeGreaterThanOrEqual(0);
    await press(page, 'Swing');
    await press(page, 'A saxophone plays over the band');
    interface Blown { player: { players: { sax: { playable: boolean; blow(note: { midi: number }): void } } }; round: { lead?: { blown?: boolean } } }
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('backing') as unknown as Blown).player.players.sax.playable), { timeout: 15_000 }).toBe(true);
    await page.evaluate(() => {
      const { sax } = (window.__game.scene.getScene('backing') as unknown as Blown).player.players;
      const seen = ((window as unknown as { blown: number[] }).blown = []) as number[];
      const blow = sax.blow.bind(sax);
      sax.blow = (note) => { seen.push(note.midi); blow(note); };
    });
    const blown = () => page.evaluate(() => (window as unknown as { blown: number[] }).blown.length);
    await press(page, 'Play');
    await expect.poll(blown, { timeout: 20_000 }).toBeGreaterThan(5);
    await press(page, 'A saxophone plays over the band');
    expect(await page.evaluate(() => (window.__game.scene.getScene('backing') as unknown as Blown).round.lead)).toBeUndefined();
    expect(await playing(page)).toBe(true);
    // the bar it was in is played out, and then the band is alone
    await page.waitForTimeout(3000);
    const last = await blown();
    await page.waitForTimeout(3000);
    expect(await blown()).toBe(last);
    // in a trade it says the game's four bars
    await press(page, 'Trade four bars: the game plays, you answer');
    await press(page, 'A saxophone plays the game\'s bars');
    expect(await page.evaluate(() => (window.__game.scene.getScene('backing') as unknown as Blown).round.lead?.blown)).toBe(true);
    expectNoErrors(errors);
  });
});
