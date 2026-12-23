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
    await press(page, 'The chords are played on: Guitar');
    await expect.poll(() => track(page)).toMatchObject({ feel: 'walk', swing: false, sound: 'piano' });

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

  test('ft_1_81.AC9 ft_1_81.AC7 from a song: its chords stand there read from its notes, one is set by hand and undone, and Back is the song again', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Jingle Bells');
    await pressPracticeButton(page, 'Chords and backing track');
    await waitForScene(page, 'backing');
    expect(await sceneTexts(page, 'backing')).toContain('Jingle Bells');
    const read = await track(page);
    expect(read.sections[0]!.bars.split('|').every((bar) => bar.trim() === 'I')).toBe(true);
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
    await pick(page, 'Chords of section A', 'Chords as the game reads them');
    await expect.poll(() => track(page)).toEqual(read);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'practice');
    expect(await page.evaluate(() => window.__game.scene.getScene('practice').chart.id as string)).toBe('jingle-bells');
    expectNoErrors(errors);
  });
});
