import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, lastButton, openFromStand, openGame, openPiece, pickChoice, pressPracticeButton, profileButton, sceneButton, sceneTexts, settingOpen, totalXp, waitForScene, buttonPoint } from './helpers';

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

  test('ft_1_94.AC4 ft_1_94.AC3 ft_1_94.AC5 a style is picked by name, brings its rhythm and chords, is heard and found again, and undo takes it back', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openOwnTracks(page);
    const before = await track(page);
    await pick(page, 'How it is played: Bass and chord', 'Valse musette');
    await expect.poll(() => track(page)).toMatchObject({ feel: 'musette', meter: { num: 3, den: 4 }, mode: 'minor', guitar: 'jazz' });
    await expect.poll(() => sceneTexts(page, 'backing')).toContain('My tracks: Valse musette, 3/4');
    await press(page, 'Undo');
    await expect.poll(() => track(page)).toEqual(before);
    await pick(page, 'How it is played: Bass and chord', 'Flamenco rumba');
    await expect.poll(async () => (await section(page, 'A'))?.startsWith('i | VII | VI | V')).toBe(true);
    await press(page, 'Play');
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('backing') as unknown as { player: { where(): { begun: boolean } | null } }).player.where()?.begun)).toBe(true);
    // the claps are fetched and heard
    await expect.poll(() => page.evaluate(() => (window.__game.registry.get('context').audio.band.taps as { sounding: Set<unknown> }).sounding.size)).toBeGreaterThan(0);
    await page.keyboard.press('Space');
    const made = await track(page);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'profile');
    await openFromStand(page, 'Backing tracks: play along or make your own');
    await waitForScene(page, 'backing');
    expect(await track(page)).toEqual(made);
    expectNoErrors(errors);
  });

  test('ft_1_94.AC3 trading bars ends with a style in a meter it has no bars for, and undo brings it back', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openOwnTracks(page);
    const trades = () => page.evaluate(() => (window.__game.scene.getScene('backing') as unknown as { trade: object | null }).trade !== null);
    await press(page, 'Trade four bars: the game plays, you answer');
    await expect.poll(trades).toBe(true);
    await pick(page, 'How it is played: Bass and chord', 'Blues shuffle');
    await expect.poll(async () => (await track(page)).feel).toBe('blues');
    expect(await trades()).toBe(false);
    await press(page, 'Undo');
    await expect.poll(trades).toBe(true);
    expectNoErrors(errors);
  });

  test('ft_1_81.AC16 a section is made longer than the screen by hand, bar by bar, and every bar of it can be reached', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openOwnTracks(page);
    const shown = () => page.evaluate(() => (window.__game.scene.getScene('backing') as unknown as { boxes: { bar: number }[] }).boxes.map((b) => b.bar));
    // four bars, C G Am F; F is split and its second half borrowed from C minor
    await clickButton(page, 'backing', await lastButton(page, 'backing', 'F'));
    await press(page, 'Split this chord in two');
    await expect.poll(() => section(page, 'A')).toBe('I | V | vi | IV IV');
    await clickButton(page, 'backing', await lastButton(page, 'backing', 'F'));
    await press(page, 'Fm');
    await expect.poll(() => section(page, 'A')).toBe('I | V | vi | IV iv');
    await clickButton(page, 'backing', await lastButton(page, 'backing', 'Fm'));
    await press(page, 'Take this chord out');
    await expect.poll(() => section(page, 'A')).toBe('I | V | vi | IV');
    await pick(page, 'Chords of section A', '12-bar blues');
    await expect.poll(async () => (await section(page, 'A'))?.split('|').length).toBe(12);
    expect(await sceneButton(page, 'backing', 'Next page')).toBe(-1);
    const last = (await section(page, 'A'))!.split('|').at(-1)!.trim();
    // three rows of bars, and every name stays inside its own
    expect(await page.evaluate(() => (window.__game.scene.getScene('backing') as unknown as { buttons: { labelFit(): { label: string; overflow: number } }[] }).buttons.map((b) => b.labelFit()).filter((f) => f.overflow > 0))).toEqual([]);
    // the last bar stands twice, and the lines turn to the new one
    await clickButton(page, 'backing', await lastButton(page, 'backing', 'G7'));
    // under the last of three rows too, the menu leaves the chord it changes in sight, framed until it closes
    interface Menued { menu: { buttons: { rect: { y: number } }[] } | null; boxes: { box: { y: number; h: number } }[]; changedBox: { commandBuffer: unknown[] } }
    const menued = () => page.evaluate(() => {
      const { menu, boxes, changedBox } = window.__game.scene.getScene('backing') as unknown as Menued;
      const foot = Math.max(...boxes.map(({ box }) => box.y + box.h));
      return { framed: changedBox.commandBuffer.length > 0, clear: menu === null || menu.buttons.every((b) => b.rect.y >= foot - 1) };
    });
    expect(await menued()).toEqual({ framed: true, clear: true });
    await page.keyboard.press('Escape');
    await expect.poll(menued).toEqual({ framed: false, clear: true });
    await clickButton(page, 'backing', await lastButton(page, 'backing', 'G7'));
    await press(page, 'One more bar like this one');
    await expect.poll(async () => (await section(page, 'A'))?.split('|').map((bar) => bar.trim()).slice(-2)).toEqual([last, last]);
    await expect.poll(shown).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12]);
    await press(page, 'Previous page');
    await expect.poll(shown).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    await press(page, 'Next page');
    await expect.poll(async () => (await shown()).at(-1)).toBe(12);
    await clickButton(page, 'backing', await lastButton(page, 'backing', 'G7'));
    await press(page, 'Take this bar out');
    await expect.poll(async () => (await section(page, 'A'))?.split('|').length).toBe(12);
    await expect.poll(shown).toHaveLength(12);
    // undo shows the bar it brings back
    await press(page, 'Undo');
    await expect.poll(async () => (await shown()).at(-1)).toBe(12);
    // another track opens at its first bar, not at the bar changed in this one
    const looked = () => page.evaluate(() => (window.__game.scene.getScene('backing') as unknown as { bar: number }).bar);
    expect(await looked()).toBeGreaterThan(0);
    await pick(page, 'My tracks', 'New track');
    await expect.poll(() => section(page, 'A')).toBe('I | V | vi | IV');
    expect(await looked()).toBe(0);
    expectNoErrors(errors);
  });

  test('ft_1_81.AC8 a chord undone once the music is in another section leaves the band where it plays', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openOwnTracks(page);
    await pick(page, 'Add a section', 'B+');
    await press(page, 'A');
    await clickButton(page, 'backing', await lastButton(page, 'backing', 'F'));
    await press(page, 'Fm');
    await expect.poll(() => section(page, 'A')).toBe('I | V | vi | iv');
    await press(page, 'Play');
    await press(page, 'B');
    const turn = () => page.evaluate(() => (window.__game.scene.getScene('backing') as unknown as Shown).turn);
    await expect.poll(turn).toBe(1);
    await page.evaluate(() => {
      const { player } = window.__game.scene.getScene('backing') as unknown as { player: { change(round: unknown, from?: number): void } };
      const change = player.change.bind(player);
      const jumps: unknown[] = [];
      Object.assign(window, { jumps });
      player.change = (round, from) => { jumps.push(from ?? null); change(round, from); };
    });
    await press(page, 'Undo');
    await expect.poll(() => section(page, 'A')).toBe('I | V | vi | IV');
    expect(await page.evaluate(() => (window as unknown as { jumps: unknown[] }).jumps)).toEqual([null]);
    expect(await turn()).toBe(1);
    expectNoErrors(errors);
  });

  test('ft_1_81.AC8 ft_1_81.AC9 ft_1_81.AC12 from a song: its written chords stand there, one is set by hand and undone, a change is kept, and Back is the song again', async ({ page }) => {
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
    // the changed chords are there again after leaving, until the song's own are asked for
    const changed = await track(page);
    await page.keyboard.press('Escape');
    await waitForScene(page, 'practice');
    await pressPracticeButton(page, 'Chords and backing track');
    await waitForScene(page, 'backing');
    await expect.poll(() => track(page)).toEqual(changed);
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
    await press(page, 'Tempo');
    for (let i = 0; i < 10; i++) await press(page, 'Faster');
    await page.keyboard.press('Escape');
    await press(page, 'Play');
    interface Trading { player: { where(): { bar: number } | null }; trade: { now(at: number): { turn: string | null } } | null; tradeAt: number; lines: { chart: { notes: { midi: number }[] } | null; number: { text: string } | null }[] }
    interface Heard { player: { barOf(songMs: number): number | null; clock: { fromDomTime(domMs: number): number } }; trade: { now(at: number): { turn: string | null } } }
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
    // a key counts from the moment its bar is heard, which is later than the screen's turn by the sound's output delay
    await expect.poll(() => page.evaluate(() => {
      const { player, trade } = window.__game.scene.getScene('backing') as unknown as Heard;
      const at = player.barOf(player.clock.fromDomTime(performance.now()));
      return at !== null && trade.now(at).turn === 'player';
    }), { timeout: 5_000, intervals: [50] }).toBe(true);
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

  test('ft_1_81.AC20 a saxophone plays over a track that swings, is switched off again, and is not offered over one that does not', async ({ page }) => {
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

  test('ft_1_81.AC15 a song over its band: switched on in Wait it brings Tempo, plays under the marked bars lap after lap on the beat, and is gone without a trace when it is switched off', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Jingle Bells');
    // every note of the band as it is handed over, on the song clock, and the times the page stood still
    await page.evaluate(() => {
      const { band, clock } = window.__game.registry.get('context').audio as { band: { bass: { noteOn(midi: number, velocity: number, at: number): void } }; clock: { nowMs(): number } };
      const heard: number[] = [], stood: { from: number; to: number }[] = [];
      let looked = clock.nowMs();
      setInterval(() => { const now = clock.nowMs(); if (now - looked > 200) stood.push({ from: looked, to: now }); looked = now; }, 20);
      (window as unknown as { stood: typeof stood }).stood = stood;
      const play = band.bass.noteOn.bind(band.bass);
      band.bass.noteOn = (midi, velocity, at) => { heard.push(at); play(midi, velocity, at); };
      (window as unknown as { heard: number[] }).heard = heard;
    });
    const heard = () => page.evaluate(() => (window as unknown as { heard: number[] }).heard);
    interface Practice { transport: { evenTimeOfTick(tick: number): number | null } | null; clickOn: boolean; startData: { lap?: number } }
    const practice = () => page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice') as unknown as Practice;
      const begins = scene.transport?.evenTimeOfTick(0) ?? null, half = scene.transport?.evenTimeOfTick(960) ?? null;
      return { tempo: scene.transport !== null, click: scene.clickOn, lap: scene.startData.lap ?? 0, begins, step: half! - begins! };
    });
    expect((await practice()).tempo).toBe(false);
    await pickChoice(page, 'practice', 'Beat', 'Band');
    await expect.poll(practice).toMatchObject({ tempo: true, click: false });
    await waitForScene(page, 'practice');
    await page.keyboard.press('Shift+KeyR');
    await page.keyboard.type('1');
    await page.keyboard.press('Enter');
    await page.keyboard.type('2');
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').chart.id as string)).toBe('jingle-bells#bars-1-2');
    expect(await heard()).toEqual([]);
    // any key begins the count, and the band comes in with the first bar
    await page.evaluate(() => { window.__virtualDevice!.press(64, 80); window.__virtualDevice!.release(64); });
    await expect.poll(async () => (await practice()).begins).not.toBeNull();
    const { begins, step } = await practice();
    await expect.poll(async () => (await practice()).lap, { timeout: 20_000 }).toBe(2);
    // a lap is told with its last judged note, before its bars end: the next downbeat is handed over a moment later
    await expect.poll(async () => (await heard()).length).toBeGreaterThan(8);
    const times = await heard();
    // one on each half of a bar, over the ends of the laps too; the band hands its notes over 300 ms ahead (`LOOKAHEAD_MS`), so only
    // one that fell due while the test machine held the page up as long may come late or stay out
    const stood = await page.evaluate(() => (window as unknown as { stood: { from: number; to: number }[] }).stood);
    const due = Array.from({ length: Math.round((times.at(-1)! - begins!) / step) + 1 }, (_, i) => begins! + i * step);
    const missed = due.filter((at) => !times.some((t) => Math.abs(t - at) < 0.5));
    expect(missed.filter((at) => !stood.some(({ from, to }) => from < at && at < to + 1))).toEqual([]);
    expect(times.length).toBeLessThanOrEqual(due.length);
    expect(due.length - missed.length).toBeGreaterThan(4);
    // the student's own way to play was never changed, and is there again without the band
    const mode = () => page.evaluate(() => window.__game.registry.get('context').profiles.playSettings.mode as string);
    expect(await mode()).toBe('wait');
    await pickChoice(page, 'practice', 'Beat', 'Band');
    await expect.poll(async () => (await practice()).tempo).toBe(false);
    const after = (await heard()).length;
    await page.waitForTimeout(500);
    expect((await heard()).length).toBe(after);
    // and the mode cell, which shows Tempo while the band plays, leads out of it too
    await pickChoice(page, 'practice', 'Beat', 'Band');
    await expect.poll(async () => (await practice()).tempo).toBe(true);
    await pickChoice(page, 'practice', 'Tempo', 'Wait');
    await expect.poll(async () => (await practice()).tempo).toBe(false);
    expect(await mode()).toBe('wait');
    expectNoErrors(errors);
  });

  test('ft_1_81.AC15 in Tempo mode the band joins and leaves in the middle of the music, and the click makes room for it', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Jingle Bells');
    await pickChoice(page, 'practice', 'Wait', 'Tempo');
    interface Practice { transport: { countIn(at: number): unknown; evenTimeOfTick(tick: number): number | null } | null; clickOn: boolean; band: object | null }
    const practice = () => page.evaluate(() => {
      const { transport, clickOn, band } = window.__game.scene.getScene('practice') as unknown as Practice;
      const now = (window.__game.registry.get('context').audio as { clock: { nowMs(): number } }).clock.nowMs();
      const begins = transport?.evenTimeOfTick(0) ?? null;
      return { begins, begun: begins !== null && now > begins, click: clickOn, band: band !== null };
    });
    await expect.poll(async () => (await practice()).click).toBe(true);
    await waitForScene(page, 'practice');
    await page.evaluate(() => { window.__virtualDevice!.press(64, 80); window.__virtualDevice!.release(64); });
    await expect.poll(async () => (await practice()).begun, { timeout: 15_000 }).toBe(true);
    const { begins } = await practice();
    await pickChoice(page, 'practice', 'Beat', 'Band');
    await expect.poll(practice).toMatchObject({ begins, click: false, band: true });
    // the choices stay open, so the next press is the switch again
    await clickButton(page, 'practice', await lastButton(page, 'practice', 'Band'));
    await expect.poll(practice).toMatchObject({ begins, click: true, band: false });
    expectNoErrors(errors);
  });

  test('ft_1_81.AC15 the band plays the last bar out after a pass is over, and the band\'s switch still silences it', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Jingle Bells');
    await pickChoice(page, 'practice', 'Beat', 'Band');
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').playSession.transport !== null)).toBe(true);
    await waitForScene(page, 'practice');
    interface Practice { starts: number; band: { laps: { next: number; score: unknown[]; time: { endMs: number } }[] } | null }
    const practice = () => page.evaluate(() => {
      const { starts, band } = window.__game.scene.getScene('practice') as unknown as Practice;
      const now = (window.__game.registry.get('context').audio as { clock: { nowMs(): number } }).clock.nowMs();
      return { starts, band: band !== null, left: (band?.laps.at(-1)?.time.endMs ?? now) - now };
    });
    // nothing is played after the key that starts the count, so the pass is over as soon as its last note is missed
    const { starts } = await practice();
    await page.evaluate(() => {
      window.__virtualDevice!.press(64, 80);
      window.__virtualDevice!.release(64);
    });
    await expect.poll(async () => (await practice()).starts, { timeout: 60_000, intervals: [50] }).toBe(starts + 1);
    const over = await practice();
    expect(over.band).toBe(true);
    expect(over.left).toBeGreaterThan(500);
    await pickChoice(page, 'practice', 'Beat', 'Band');
    await expect.poll(async () => (await practice()).band).toBe(false);
    expectNoErrors(errors);
  });

  test('ft_1_81.AC18 accompany, then swap: the student plays a left hand made from the chords under the tune, then the tune, and a clean turn makes the next one harder', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Jingle Bells');
    interface Practice {
      transport: { evenTimeOfTick(tick: number): number | null } | null; band: { laps: { score: { job: string }[]; then: { job: string }[] }[] } | null;
      startData: { lap?: number; hand?: string; band?: boolean; turns?: { step: number } }; fullChart: { notes: { track: string; bar: number; midi: number }[] }; barRecorder: object | null;
    }
    const practice = () => page.evaluate(() => {
      const { transport, band, startData, fullChart, barRecorder } = window.__game.scene.getScene('practice') as unknown as Practice;
      const jobs = (score?: { job: string }[]) => [...new Set((score ?? []).map((n) => n.job))].sort().join();
      return {
        tempo: transport !== null, hand: startData.hand, lap: startData.lap ?? 0, step: startData.turns?.step, plays: jobs(band?.laps.at(-1)?.score), then: jobs(band?.laps.at(-1)?.then),
        marks: (window.__game.scene.getScene('practice') as unknown as { playSession: { staffView: { sectionMarksShown: string[] } | null } }).playSession.staffView?.sectionMarksShown,
        first: fullChart.notes.filter((n) => n.track === 'partner' && n.bar === 0).map((n) => n.midi), kept: barRecorder !== null,
      };
    });
    await pickChoice(page, 'practice', 'Wait', 'In turns');
    // level 6: three keys held
    await expect.poll(practice).toMatchObject({ tempo: true, hand: 'LH', lap: 0, step: 2, first: [48, 52, 55], kept: false, marks: ['✓ ✓ _ _', '⇄'] });
    await waitForScene(page, 'practice');
    await page.keyboard.press('Shift+KeyR');
    await page.keyboard.type('1');
    await page.keyboard.press('Enter');
    await page.keyboard.type('2');
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice').chart.id as string).split('#')[1])).toBe('bars-1-2');
    await page.evaluate(() => { window.__virtualDevice!.press(64, 80); window.__virtualDevice!.release(64); });
    const begins = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as Practice).transport?.evenTimeOfTick(0) ?? null);
    await expect.poll(begins).not.toBeNull();
    // the band has the tune now, and the bass after the swap
    await expect.poll(practice).toMatchObject({ plays: 'chords,tune', then: 'bass,chords' });
    // both bars' chord on their first beat, held nearly to the bar's end
    await page.evaluate(() => {
      const { transport } = window.__game.scene.getScene('practice') as unknown as Practice;
      const now = (window.__game.registry.get('context').audio as { clock: { nowMs(): number } }).clock.nowMs();
      const device = window.__virtualDevice!;
      // each key carries its meant moment, as a real MIDI message does: a timer that fires late on a busy machine makes no key late
      const at = (tick: number, send: (stamp: number) => void) => {
        const due = transport!.evenTimeOfTick(tick)! - now, stamp = performance.now() + due;
        setTimeout(() => send(stamp), Math.max(0, due - 40));
      };
      for (const bar of [0, 1]) for (const midi of [48, 52, 55]) {
        at(bar * 1920, (stamp) => device.press(midi, 80, stamp));
        at(bar * 1920 + 1800, (stamp) => device.release(midi, stamp));
      }
    });
    await expect.poll(practice, { timeout: 20_000, intervals: [50] }).toMatchObject({ hand: 'RH', lap: 1, step: 3, plays: 'bass,chords', kept: true, marks: ['A ♩88 ↻2', 'B', '⇄'] });
    await expect.poll(practice, { timeout: 20_000, intervals: [50] }).toMatchObject({ hand: 'LH', lap: 2, step: 3, plays: 'chords,tune' });
    // both hands again: the piece as written, in the student's own way to play, without the band
    await pickChoice(page, 'practice', 'In turns', 'Both hands');
    await expect.poll(practice).toMatchObject({ tempo: false, step: undefined, plays: '', first: [] });
    expect((await practice()).hand).toBeUndefined();
    expectNoErrors(errors);
  });

  test('ft_1_81.AC19 the song\'s chord names stand over the staff from the hints, in a section too, until they are switched off', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Jingle Bells');
    const names = () => page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { playSession: { staffView: { chordLineShown: string[] } | null } }).playSession.staffView?.chordLineShown ?? []);
    expect(await names()).toEqual([]);
    await pickChoice(page, 'practice', 'Hints', 'Chords');
    // the song's written chords, each named once and again only where a line begins
    await expect.poll(async () => (await names())[0]).toBe('C');
    const whole = await names();
    expect(whole).toContain('F');
    expect(whole.join()).not.toContain('?');
    await waitForScene(page, 'practice');
    await page.keyboard.press('Shift+KeyR');
    await page.keyboard.type('5');
    await page.keyboard.press('Enter');
    await page.keyboard.type('6');
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('practice').chart.id as string).split('#')[1])).toBe('bars-5-6');
    await expect.poll(async () => (await names())[0]).toBe('F');
    expect((await names()).length).toBeLessThan(whole.length);
    await pickChoice(page, 'practice', 'Hints', 'Chords');
    await expect.poll(names).toEqual([]);
    expectNoErrors(errors);
  });

  test('ft_1_81.AC18 in marked bars where the right hand rests nothing swaps, and the made left hand is kept in no record', async ({ page }) => {
    const errors = await openGame(page);
    await openPiece(page, 'Echo Giant');
    interface Practice {
      transport: { evenTimeOfTick(tick: number): number | null } | null; band: { laps: { score: object[]; then: object[] }[] } | null; barRecorder: object | null;
      startData: { lap?: number; hand?: string }; playSession: { staffView: { sectionMarksShown: string[] } | null }; scene: { restart(data: object): void };
    }
    // bars 5 and 6: the giant's, the right hand rests
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice') as unknown as Practice;
      scene.scene.restart({ ...scene.startData, section: { first: 4, last: 5 }, percent: 150, band: true, hand: 'LH', turns: { step: 0, missed: 0, alone: true } });
    });
    const practice = () => page.evaluate(() => {
      const { band, barRecorder, startData, playSession } = window.__game.scene.getScene('practice') as unknown as Practice;
      const lap = band?.laps.at(-1);
      return { hand: startData.hand, lap: startData.lap ?? 0, kept: barRecorder !== null, swap: playSession.staffView?.sectionMarksShown.includes('⇄'), same: lap ? lap.score === lap.then && lap.score.length > 0 : null };
    });
    await expect.poll(practice).toMatchObject({ hand: 'LH', lap: 0, kept: false, swap: false });
    await page.waitForTimeout(500);
    await page.evaluate(() => { window.__virtualDevice!.press(48, 80); window.__virtualDevice!.release(48); });
    await expect.poll(practice, { timeout: 20_000, intervals: [50] }).toEqual({ hand: 'LH', lap: 1, kept: false, swap: false, same: true });
    expectNoErrors(errors);
  });

  test('ft_1_81.AC17 the teacher switches the backing tracks off, and the practice screen and the stand have none', async ({ page }) => {
    const errors = await openGame(page);
    const start = (from: string, key: string, data: object = {}) => page.evaluate(({ from, key, data }) => {
      window.__game.scene.stop(from);
      window.__game.scene.start(key, data);
    }, { from, key, data });
    await openPiece(page, 'Jingle Bells');
    expect(await sceneButton(page, 'practice', 'Chords and backing track')).toBeGreaterThanOrEqual(0);
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { bandOffered: boolean }).bandOffered)).toBe(true);
    await start('practice', 'teacherGate');
    await waitForScene(page, 'teacherGate');
    await page.keyboard.type('pianor');
    await page.keyboard.press('Enter');
    await waitForScene(page, 'teacher');
    await start('teacher', 'teacherLearnHelp', { player: await page.evaluate(() => window.__game.registry.get('context').profiles.profile.id as string) });
    await waitForScene(page, 'teacherLearnHelp');
    await page.waitForFunction(() => (window.__game.scene.getScene('teacherLearnHelp') as unknown as { learnHelp: unknown }).learnHelp !== null);
    const texts = async () => (await sceneTexts(page, 'teacherLearnHelp')).join(' ');
    while (!(await texts()).includes('Playing with a band')) await clickButton(page, 'teacherLearnHelp', await sceneButton(page, 'teacherLearnHelp', 'Next'));
    await expect.poll(texts).toContain('the band under a song.');
    await clickButton(page, 'teacherLearnHelp', await lastButton(page, 'teacherLearnHelp', 'No'));
    await clickButton(page, 'teacherLearnHelp', await sceneButton(page, 'teacherLearnHelp', 'Save'));
    await expect.poll(() => page.evaluate(() => window.__game.registry.get('context').profiles.learnSettings.backing as boolean | undefined)).toBe(false);
    // left in turns with the band, the piece comes back as written
    await start('teacherLearnHelp', 'practice', { chartId: 'jingle-bells', band: true, hand: 'LH', turns: { step: 2, missed: 0, alone: true } });
    await waitForScene(page, 'practice');
    await expect.poll(() => sceneButton(page, 'practice', 'Beat')).toBeGreaterThanOrEqual(0);
    expect(await sceneButton(page, 'practice', 'Chords and backing track')).toBe(-1);
    expect(await page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { bandOffered: boolean }).bandOffered)).toBe(false);
    expect(await page.evaluate(() => {
      const { startData, fullChart } = window.__game.scene.getScene('practice') as unknown as { startData: object; fullChart: { tracks: { id: string }[] } };
      return { kept: Object.keys(startData).filter((k) => ['turns', 'hand', 'band'].includes(k)), made: fullChart.tracks.some((t) => t.id === 'partner') };
    })).toEqual({ kept: [], made: false });
    expectNoErrors(errors);
  });

  test('ft_1_81.AC21 the band is set louder or softer where its sound is chosen and beside its switch, and stays so for every track', async ({ page }) => {
    const errors = await openGame(page, '?device=virtual', 'en', 'profiles');
    await openOwnTracks(page);
    const level = () => page.evaluate(() => window.__game.registry.get('context').profiles.backings.level as number | undefined);
    const gain = () => page.evaluate(() => Math.round((window.__game.registry.get('context').audio.band as { all: GainNode }).all.gain.value * 100) / 100);
    await expect.poll(gain).toBe(1);
    const sound = (await track(page)).sound;
    await pick(page, 'The chords are played on: Nylon strings', 'Band volume 5/5');
    await expect.poll(level).toBe(5);
    await expect.poll(gain).toBe(2.5);
    // the menu stays for the ear to try another, and the instrument is the one it was
    await press(page, 'Band volume 2/5');
    await expect.poll(gain).toBe(0.63);
    expect((await track(page)).sound).toBe(sound);
    await page.keyboard.press('Escape');
    // a change taken back leaves the loudness alone
    await press(page, 'Tempo');
    await press(page, 'Faster');
    await page.keyboard.press('Escape');
    await press(page, 'Undo');
    expect(await level()).toBe(2);
    // the band under a song is as loud, and its switch has the loudness beside it
    await openGame(page);
    await openPiece(page, 'Jingle Bells');
    await pickChoice(page, 'practice', 'Beat', 'Band');
    await expect.poll(gain).toBe(0.63);
    const step = async (label: string) => {
      // it looks into the settings bar's groups for it: switched on in Wait, the band began the piece anew and closed them
      await expect.poll(() => sceneButton(page, 'practice', label), label).toBeGreaterThanOrEqual(0);
      await clickButton(page, 'practice', await sceneButton(page, 'practice', label));
    };
    await step('Band volume 2/5');
    await expect.poll(gain).toBe(1);
    // the wheel turns it both ways; a press after the loudest begins again at the softest
    const at = await buttonPoint(page, 'practice', await sceneButton(page, 'practice', 'Band volume 3/5'));
    await page.mouse.move(at.x, at.y);
    await page.mouse.wheel(0, 100);
    await expect.poll(gain).toBe(0.63);
    for (const now of [2, 3, 4, 5]) await step(`Band volume ${now}/5`);
    await expect.poll(gain).toBe(0.4);
    expect(await level()).toBe(1);
    // the Beat button pressed again closes its choices and changes none of them (ft_1_20.AC31)
    await expect.poll(() => settingOpen(page, 'practice')).not.toBeNull();
    await clickButton(page, 'practice', await sceneButton(page, 'practice', 'Beat'));
    await expect.poll(() => settingOpen(page, 'practice')).toBeNull();
    await page.waitForTimeout(300);
    expect(await settingOpen(page, 'practice')).toBeNull();
    expect(await level()).toBe(1);
    expectNoErrors(errors);
  });
});
