import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickButton, expectNoErrors, openGame, openPiece, pickChoice, pressPracticeButton as press, sceneButton, waitForScene } from './helpers';

/** A simulated EZ-220 behind the browser's own Web MIDI (not `?device=virtual`), named as the real port is, keeping what it is sent. */
interface FakeKeyboard {
  sent: number[][];
  plug(connected: boolean): void;
}

async function attachKeyboard(page: Page, name: string): Promise<void> {
  await page.addInitScript((portName) => {
    const port = (type: string) => ({ id: type, type, name: portName, manufacturer: '', state: 'connected', onmidimessage: null });
    const sent: number[][] = [];
    const input = port('input');
    const output = {
      ...port('output'),
      send(data: number[]) {
        if (output.state !== 'connected') throw new Error('InvalidStateError');
        sent.push([...data]);
      },
    };
    const access = { inputs: new Map([['input', input]]), outputs: new Map([['output', output]]), onstatechange: null as (() => void) | null };
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: () => Promise.resolve(access) });
    const keyboard: FakeKeyboard = {
      sent,
      plug: (connected) => {
        for (const p of [input, output]) {
          p.state = connected ? 'connected' : 'disconnected';
          access.onstatechange?.();
        }
      },
    };
    Object.assign(window, { __keyboard: keyboard });
  }, name);
}

/** Drum hits the keyboard was sent, and clicks made on the computer's speakers (square waves started). */
const clicks = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { __keyboard: FakeKeyboard; __speakerClicks: number };
  return { keyboard: w.__keyboard.sent.filter((d) => d[0] === 0x99).length, speakers: w.__speakerClicks };
});

const countSpeakerClicks = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { __speakerClicks: number };
  w.__speakerClicks = 0;
  const start = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (this: OscillatorNode, when?: number) {
    if (this.type === 'square') w.__speakerClicks += 1; // the click's wave; the place sounds use others
    start.call(this, when);
  };
});

test('ft_0_07.AC6 ft_0_07.AC7 the click and the game\'s notes go to an EZ-220 by themselves, to the computer when it leaves, and back', async ({ page }) => {
  await attachKeyboard(page, 'Digital Keyboard');
  await countSpeakerClicks(page);
  const errors = await openGame(page, '?');
  await openPiece(page, 'Little Steps');
  await press(page, 'Click');
  await expect.poll(async () => (await clicks(page)).keyboard).toBeGreaterThan(1);
  expect((await clicks(page)).speakers).toBe(0);
  // a note of the game's own sounds there too, and nothing was sent on channel 0, which lights the keys
  const sent = await page.evaluate(() => {
    window.__game.registry.get('context').audio.piano.noteOn(67, 80);
    return (window as unknown as { __keyboard: FakeKeyboard }).__keyboard.sent;
  });
  expect(sent).toContainEqual([0x91, 67, 80]);
  expect(sent.filter((d) => (d[0]! & 0x0f) === 0)).toEqual([]);

  await page.evaluate(() => (window as unknown as { __keyboard: FakeKeyboard }).__keyboard.plug(false));
  await expect.poll(async () => (await clicks(page)).speakers).toBeGreaterThan(1);
  await page.evaluate(() => (window as unknown as { __keyboard: FakeKeyboard }).__keyboard.plug(true));
  const back = await clicks(page);
  await expect.poll(async () => (await clicks(page)).keyboard).toBeGreaterThan(back.keyboard + 1);
  expect((await clicks(page)).speakers).toBe(back.speakers);
  expectNoErrors(errors);
});

test('ft_0_07.AC6 a keyboard the game does not know gets neither: the computer plays', async ({ page }) => {
  await attachKeyboard(page, 'Some Synth');
  await countSpeakerClicks(page);
  const errors = await openGame(page, '?');
  await openPiece(page, 'Little Steps');
  await press(page, 'Click');
  await expect.poll(async () => (await clicks(page)).speakers).toBeGreaterThan(1);
  expect((await clicks(page)).keyboard).toBe(0);
  expectNoErrors(errors);
});

test('ft_0_07.AC7 the clicks before a backing track stay on the computer, where its band plays', async ({ page }) => {
  await attachKeyboard(page, 'Digital Keyboard');
  await countSpeakerClicks(page);
  const errors = await openGame(page, '?');
  await openPiece(page, 'Jingle Bells');
  await press(page, 'Chords and backing track');
  await waitForScene(page, 'backing');
  await expect.poll(() => sceneButton(page, 'backing', 'Play')).toBeGreaterThanOrEqual(0);
  await clickButton(page, 'backing', await sceneButton(page, 'backing', 'Play'));
  await expect.poll(async () => (await clicks(page)).speakers).toBeGreaterThan(1);
  expect((await clicks(page)).keyboard).toBe(0);
  expectNoErrors(errors);
});

test('ft_1_81.AC22 a band whose chords are the piano\'s plays on the EZ-220, count-in and all, each part on its own channel, and on the computer when it leaves', async ({ page }) => {
  await attachKeyboard(page, 'Digital Keyboard');
  await countSpeakerClicks(page);
  const errors = await openGame(page, '?');
  await openPiece(page, 'Jingle Bells');
  await press(page, 'Chords and backing track');
  await waitForScene(page, 'backing');
  const struck = () => page.evaluate(() => {
    const { sent } = (window as unknown as { __keyboard: FakeKeyboard }).__keyboard;
    const on = (channel: number) => sent.filter((d) => d[0] === (0x90 | channel) && d[2]! > 0).length;
    return { lights: on(0), piano: on(2), bass: on(3) };
  });
  const volumes = () => page.evaluate(() => (window as unknown as { __keyboard: FakeKeyboard }).__keyboard.sent.filter((d) => d[0] === 0xb2 && d[1] === 7).map((d) => d[2]));
  await pickChoice(page, 'backing', 'The chords are played on: Nylon strings', 'Piano');
  await clickButton(page, 'backing', await sceneButton(page, 'backing', 'Play'));
  await expect.poll(async () => (await struck()).piano).toBeGreaterThan(2);
  expect((await struck()).bass).toBeGreaterThan(0);
  expect((await struck()).lights).toBe(0);
  const counted = await clicks(page);
  expect(counted.keyboard).toBeGreaterThan(1);
  expect(counted.speakers).toBe(0);
  // the band's loudness is its channels' volume
  await pickChoice(page, 'backing', 'The chords are played on: Piano', 'Band volume 1/5');
  await expect.poll(async () => (await volumes()).at(-1)).toBeLessThan((await volumes())[0]!);

  // unplugged, the band goes on from the computer
  const voices = () => page.evaluate(() => (window.__game.registry.get('context').audio.band.piano as { voiceCount: number }).voiceCount);
  expect(await voices()).toBe(0);
  await page.evaluate(() => (window as unknown as { __keyboard: FakeKeyboard }).__keyboard.plug(false));
  await expect.poll(voices).toBeGreaterThan(0);
  await page.evaluate(() => (window as unknown as { __keyboard: FakeKeyboard }).__keyboard.plug(true));
  const strip = async (label: string) => {
    await expect.poll(() => sceneButton(page, 'backing', label), label).toBeGreaterThanOrEqual(0);
    await clickButton(page, 'backing', await sceneButton(page, 'backing', label));
  };
  await strip('Stop');
  // the saxophone is a recording, so a band with one is on the computer whole, its count-in too
  await strip('Swing');
  await strip('A saxophone plays over the band');
  const alone = { struck: await struck(), clicks: await clicks(page) };
  await strip('Play');
  await expect.poll(voices).toBeGreaterThan(0);
  expect(await struck()).toEqual(alone.struck);
  expect((await clicks(page)).keyboard).toBe(alone.clicks.keyboard);
  await strip('Stop');

  // under the song itself it is the same band
  await clickButton(page, 'backing', await sceneButton(page, 'backing', 'Back'));
  await waitForScene(page, 'practice');
  const before = await struck();
  await pickChoice(page, 'practice', 'Beat', 'Band');
  await page.keyboard.press('Space');
  await expect.poll(async () => (await struck()).bass).toBeGreaterThan(before.bass);
  expect((await struck()).lights).toBe(0);
  expectNoErrors(errors);
});
