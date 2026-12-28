// Covers ft_1_89.AC1, ft_1_89.AC3, ft_1_89.AC4, ft_1_89.AC5, ft_1_89.AC6, ft_1_89.AC8, ft_1_89.AC9, ft_1_89.AC10, ft_1_89.AC11, ft_1_90.AC18.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { LITTLE_STEPS, clickButton, clickToolbar, expectNoErrors, openAdminPage, openGame, openPiece, sceneButton, sceneTexts, waitForScene } from './helpers';

/** A simulated piano behind the browser's own Web MIDI: what it is sent, keys to press on it, and whether it sends notes back. */
interface FakePiano {
  sent: number[][];
  /** A press, stamped now or at `at` (DOM time). */
  press(midi: number, at?: number): void;
  /** Told of each drum it is sent, with the time it sounds. */
  onDrum?: (at: number) => void;
  /** The cable out, or in again: its way in is announced before its way out, as a real one's. */
  plug(into: boolean): void;
}

/** How much later than its stamp a note that comes back is heard, as on a machine that is busy: longer than `ECHO_RULES` waits. */
const HEARD_LATE_MS = 200;

async function attachPiano(page: Page, name: string, options: { echo?: boolean } = {}): Promise<void> {
  await page.addInitScript(({ portName, echo, HEARD_LATE_MS }) => {
    const port = (type: string) => ({ id: type, type, name: portName, manufacturer: 'Maker', state: 'connected' });
    const input = { ...port('input'), onmidimessage: null as ((e: unknown) => void) | null };
    const sent: number[][] = [];
    const deliver = (data: number[], at = performance.now()) => input.onmidimessage?.({ data: new Uint8Array(data), timeStamp: at });
    const output = {
      ...port('output'),
      send(data: number[], at?: number) {
        sent.push([...data]);
        if (data[0] === 0x99) piano.onDrum?.(at ?? performance.now());
        // stamped as it reaches the computer; a busy game hears of it only later
        const back = Math.max(at ?? 0, performance.now()) + 2;
        if (echo) setTimeout(() => deliver(data, back), back + HEARD_LATE_MS - performance.now());
      },
    };
    const access = { inputs: new Map([['input', input]]), outputs: new Map([['output', output]]), onstatechange: null as (() => void) | null };
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: () => Promise.resolve(access) });
    const plug = (into: boolean) => {
      if (into) access.inputs.set('input', input);
      else access.inputs.delete('input');
      access.onstatechange?.();
      if (into) access.outputs.set('output', output);
      else access.outputs.delete('output');
      access.onstatechange?.();
    };
    const piano: FakePiano = { sent, plug, press: (midi, at) => { deliver([0x90, midi, 70], at); deliver([0x90, midi, 0], at); } };
    Object.assign(window, { __piano: piano });
  }, { portName: name, echo: options.echo ?? false, HEARD_LATE_MS });
}

const sent = (page: Page) => page.evaluate(() => (window as unknown as { __piano: FakePiano }).__piano.sent);
/** A person's press: later than a piano would send our own note back (`ECHO_RULES`). */
const play = (page: Page, midi: number) => page.waitForTimeout(250).then(() => page.evaluate((m) => (window as unknown as { __piano: FakePiano }).__piano.press(m), midi));
const step = (page: Page) => page.evaluate(() => (window.__game.scene.getScene('pianoSetup') as unknown as { shownStep: string }).shownStep);
const plug = (page: Page, into: boolean) => page.evaluate((i) => (window as unknown as { __piano: FakePiano }).__piano.plug(i), into);
/** The answers wait until what the piano plays has been heard. */
const asked = (page: Page) => expect.poll(() => page.evaluate(() => (window.__game.scene.getScene('pianoSetup') as unknown as { asksNow: boolean }).asksNow)).toBe(true);
const answer = async (page: Page, label: string, scene = 'pianoSetup') => {
  if (scene === 'pianoSetup') await asked(page);
  await expect.poll(() => sceneButton(page, scene, label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, scene, await sceneButton(page, scene, label));
};
/** The keys lit by the last messages: note-ons not yet released, with their channels. */
const lit = async (page: Page) => {
  const on = new Map<string, { midi: number; channel: number }>();
  for (const [status, midi] of await sent(page)) {
    const channel = status! & 0x0f;
    if ((status! & 0xf0) === 0x90) on.set(`${channel}/${midi}`, { midi: midi!, channel });
    if ((status! & 0xf0) === 0x80) on.delete(`${channel}/${midi}`);
  }
  return [...on.values()];
};

for (const lang of ['en', 'et'] as const) test(`ft_1_89.AC1 the offer stands under the word that a player is open in another window, never over it (${lang})`, async ({ page }) => {
  await attachPiano(page, 'Some Synth');
  const errors = await openGame(page, '?', lang, 'profiles');
  const boxes = await page.evaluate(async () => {
    const scene = window.__game.scene.getScene('profiles') as unknown as { busy: boolean; redraw(): void; sky?: unknown; root: { list: { text?: string; y: number; letterBox?: { top: number; bottom: number } }[] } };
    scene.busy = true;
    scene.redraw();
    const texts = scene.root.list.filter((o) => o.text && o.letterBox).map((o) => ({ text: o.text!, top: o.y + o.letterBox!.top, bottom: o.y + o.letterBox!.bottom }));
    return { notice: texts.reduce((a, b) => (b.bottom - b.top > a.bottom - a.top ? b : a)), offer: texts.find((o) => o.text.includes('Some Synth'))! };
  });
  expect(boxes.offer.top).toBeGreaterThan(boxes.notice.bottom + 2);
  expect(boxes.offer.top).toBeLessThan(150);
  expectNoErrors(errors);
});

test('ft_1_89.AC1 ft_1_89.AC5 a new piano is offered on the main menu, set up on its own keys, and played by what was found', async ({ page }) => {
  await attachPiano(page, 'Some Synth');
  const errors = await openGame(page, '?', 'en', 'profiles');
  await answer(page, 'Set it up', 'profiles');
  await waitForScene(page, 'pianoSetup');
  await play(page, 36);
  await expect.poll(() => step(page)).toBe('high');
  await play(page, 96);
  await expect.poll(() => step(page)).toBe('hasLights');
  await answer(page, 'Yes');
  // a piano that lights the notes of channel 3
  const lightOf = async () => (await lit(page)).find((k) => k.channel === 3)!.midi;
  await expect.poll(async () => (await lit(page)).length).toBe(15);
  await play(page, await lightOf());
  await expect.poll(() => step(page)).toBe('lightsCheck');
  await play(page, await lightOf());
  await expect.poll(() => step(page)).toBe('sound');
  expect(await lit(page)).toEqual([]);
  await answer(page, 'Yes');
  await expect.poll(() => step(page)).toBe('click');
  expect((await sent(page)).filter((d) => d[0] === 0x99)).toHaveLength(4);
  await answer(page, 'Yes');
  await expect.poll(() => step(page)).toBe('tap');
  await answer(page, 'Skip');
  await expect.poll(async () => (await sceneTexts(page, 'pianoSetup')).join(' ')).toContain('61 (C2 to C7)');
  await answer(page, 'Save');
  await waitForScene(page, 'profiles');
  expect(await sceneButton(page, 'profiles', 'Set it up')).toBe(-1);
  const playing = await page.evaluate(() => {
    const context = window.__game.registry.get('context');
    return { onPiano: context.audio.piano.playsOnKeyboard as boolean, clicks: context.audio.piano.clicksOnKeyboard as boolean, lights: context.connectedLights() as boolean };
  });
  expect(playing).toEqual({ onPiano: true, clicks: true, lights: true });
  expectNoErrors(errors);
});

test('ft_1_90.AC18 once its end keys are known, the answers of the setup stand on notes without the call, none of its lights is touched, and its lowest key goes back', async ({ page }) => {
  await attachPiano(page, 'Some Synth');
  const errors = await openGame(page, '?', 'en', 'profiles');
  await answer(page, 'Set it up', 'profiles');
  await waitForScene(page, 'pianoSetup');
  const notes = () => page.evaluate(() => (window.__game.scene.getScene('pianoSetup') as unknown as { pianoNavigator: { now: { open: boolean; on: Record<number, string> } } }).pianoNavigator.now);
  const choose = async (label: string) => {
    await expect.poll(async () => Object.values((await notes()).on)).toContain(label);
    await play(page, Number(Object.entries((await notes()).on).find(([, name]) => name === label)![0]));
  };
  // the end keys themselves are answers, not choices
  expect((await notes()).open).toBe(false);
  await play(page, 28);
  await expect.poll(() => step(page)).toBe('high');
  expect((await notes()).open).toBe(false);
  await play(page, 103);
  await expect.poll(() => step(page)).toBe('hasLights');
  await expect.poll(async () => (await notes()).open).toBe(true);
  expect(await lit(page)).toEqual([]);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/60-setup.png` });
  await play(page, 28);
  await expect.poll(() => step(page)).toBe('high');
  await play(page, 103);
  await expect.poll(() => step(page)).toBe('hasLights');
  await choose('No');
  await expect.poll(() => step(page)).toBe('sound');
  await choose('Yes');
  await expect.poll(() => step(page)).toBe('click');
  await choose('No');
  await expect.poll(() => step(page)).toBe('tap');
  // the tap test is played: no key chooses there
  expect((await notes()).open).toBe(false);
  await clickButton(page, 'pianoSetup', await sceneButton(page, 'pianoSetup', 'Skip'));
  await expect.poll(() => step(page)).toBe('review');
  await choose('Save');
  await waitForScene(page, 'profiles');
  expectNoErrors(errors);
});

test('ft_1_90.AC18 where the setup hears the keys itself, the highest one says that no light is seen and skips the taps, and the lowest goes back', async ({ page }) => {
  await attachPiano(page, 'Some Synth');
  const errors = await openGame(page, '?', 'en', 'profiles');
  await answer(page, 'Set it up', 'profiles');
  await waitForScene(page, 'pianoSetup');
  await play(page, 36);
  await play(page, 96);
  await expect.poll(() => step(page)).toBe('hasLights');
  await answer(page, 'Yes');
  await expect.poll(() => step(page)).toBe('lights');
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/66-setup-lights.png` });
  await play(page, 36);
  await expect.poll(() => step(page)).toBe('hasLights');
  await answer(page, 'Yes');
  await expect.poll(() => step(page)).toBe('lights');
  // not seen, tried louder, and not seen again
  await play(page, 96);
  expect(await step(page)).toBe('lights');
  await play(page, 96);
  await expect.poll(() => step(page)).toBe('sound');
  await answer(page, 'Yes');
  await expect.poll(() => step(page)).toBe('click');
  await answer(page, 'Yes');
  await expect.poll(() => step(page)).toBe('tap');
  // a key too many of the question before does not skip it
  await play(page, 96);
  expect(await step(page)).toBe('tap');
  await page.waitForTimeout(1500);
  await play(page, 96);
  await expect.poll(() => step(page)).toBe('review');
  expectNoErrors(errors);
});

test('ft_1_89.AC4 a piano that sends our notes back is found out, and gets nothing', async ({ page }) => {
  await attachPiano(page, 'Echo Piano', { echo: true });
  const errors = await openGame(page, '?', 'en', 'profiles');
  await answer(page, 'Set it up', 'profiles');
  await waitForScene(page, 'pianoSetup');
  await play(page, 21);
  await expect.poll(() => step(page)).toBe('high');
  await play(page, 108);
  // the sound falls behind, as on a machine too busy to fill it: a note sent and its echo stand further apart on that clock
  await page.evaluate(() => {
    const { clock } = window.__game.registry.get('context').audio as { clock: { fromDomTime(domMs: number): number } };
    const real = clock.fromDomTime.bind(clock), from = performance.now();
    clock.fromDomTime = (domMs) => real(domMs) - (performance.now() - from) / 2;
  });
  await answer(page, 'No');
  await expect.poll(() => step(page)).toBe('review');
  await answer(page, 'Save');
  await waitForScene(page, 'profiles');
  expect(await page.evaluate(() => window.__game.registry.get('context').audio.piano.playsOnKeyboard as boolean)).toBe(false);
  expectNoErrors(errors);
});

test('ft_1_89.AC6 an EZ-220 is never asked about; its setup stands on the admin page', async ({ page }) => {
  await attachPiano(page, 'Digital Keyboard');
  const errors = await openGame(page, '?', 'en', 'profiles');
  expect(await sceneButton(page, 'profiles', 'Set it up')).toBe(-1);
  await openAdminPage(page);
  await answer(page, 'Set up the piano', 'admin');
  await waitForScene(page, 'pianoSetup');
  expect((await sceneTexts(page, 'pianoSetup')).join(' ')).toContain('Play the lowest key');
  expectNoErrors(errors);
});

test('ft_1_89.AC1 a piano switched on while the setup is open, and one whose cable comes out half way', async ({ page }) => {
  await attachPiano(page, 'Digital Keyboard');
  const errors = await openGame(page, '?', 'en', 'profiles');
  await openAdminPage(page);
  await plug(page, false);
  await answer(page, 'Set up the piano', 'admin');
  await waitForScene(page, 'pianoSetup');
  expect(await step(page)).toBe('none');
  await plug(page, true);
  await play(page, 36);
  await expect.poll(() => step(page)).toBe('high');
  await play(page, 96);
  // it can be sent to, though its way in was announced first
  await expect.poll(() => step(page)).toBe('hasLights');
  await answer(page, 'Yes');
  await expect.poll(async () => (await lit(page)).length).toBe(15);
  await plug(page, false);
  await expect.poll(() => step(page)).toBe('none');
  await plug(page, true);
  await expect.poll(() => step(page)).toBe('lights');
  // the arrow goes one question back, and the lit keys go dark
  await page.keyboard.press('Escape');
  await expect.poll(() => step(page)).toBe('hasLights');
  expect(await lit(page)).toEqual([]);
  expectNoErrors(errors);
});

test('ft_1_89.AC3 an answer, and the arrow back, wait until the notes sent have sounded', async ({ page }) => {
  await attachPiano(page, 'Some Synth');
  const errors = await openGame(page, '?', 'en', 'profiles');
  await answer(page, 'Set it up', 'profiles');
  await waitForScene(page, 'pianoSetup');
  await play(page, 36);
  await expect.poll(() => step(page)).toBe('high');
  await play(page, 96);
  await expect.poll(() => step(page)).toBe('hasLights');
  await answer(page, 'No');
  // the first try's notes sound: Yes does nothing yet
  await clickButton(page, 'pianoSetup', await sceneButton(page, 'pianoSetup', 'Yes'));
  expect(await step(page)).toBe('sound');
  const tries = async () => (await sceneTexts(page, 'pianoSetup')).join(' ');
  await answer(page, 'No');
  await expect.poll(tries).toContain('Try 2/3');
  await page.keyboard.press('Escape');
  expect(await tries()).toContain('Try 2/3');
  await expect.poll(tries).toContain('Try 1/3');
  expectNoErrors(errors);
});

test('ft_1_89.AC8 the tap test: a key starts it, taps along with the clicks give the delay, and it can be done again alone', { tag: '@alone' }, async ({ page }) => {
  test.slow();
  await attachPiano(page, 'Some Synth');
  const errors = await openGame(page, '?', 'en', 'profiles');
  await answer(page, 'Set it up', 'profiles');
  await waitForScene(page, 'pianoSetup');
  await play(page, 36);
  await expect.poll(() => step(page)).toBe('high');
  await play(page, 96);
  for (const say of ['No', 'Yes', 'Yes']) await answer(page, say);
  await expect.poll(() => step(page)).toBe('tap');
  // the player hears each drum and plays 60 ms after it; the stamp is the moment meant, whenever this page gets to it
  await page.evaluate(() => {
    const { __piano: piano } = window as unknown as { __piano: FakePiano };
    piano.onDrum = (at) => setTimeout(() => piano.press(60, at + 60), Math.max(0, at + 60 - performance.now()));
  });
  // a key too soon after the question before starts nothing, so the first one here may have to be played again
  const startTaps = () => expect.poll(async () => { if (!(await taps())) await play(page, 60); return taps(); }, { intervals: [600] }).toBe(true);
  const taps = async () => (await texts()).includes('then play along');
  const texts = async () => (await sceneTexts(page, 'pianoSetup')).join(' ');
  await startTaps();
  await expect.poll(() => step(page), { timeout: 40_000 }).toBe('review');
  const found = Number(/(\d+) ms/.exec(await texts())![1]);
  expect(Math.abs(found - 60)).toBeLessThan(15);
  await answer(page, 'Save');
  await waitForScene(page, 'profiles');
  await openAdminPage(page);
  await answer(page, 'Set up the piano', 'admin');
  await waitForScene(page, 'pianoSetup');
  // set up before: what was found is shown, and the tap test alone can be asked for
  expect(await texts()).toContain(`${found} ms`);
  await answer(page, 'Delay test');
  await expect.poll(() => step(page)).toBe('tap');
  await answer(page, 'Keep the old one');
  expect(await texts()).toContain(`${found} ms`);
  // measured again with the delay in use, all of it is found again, and not what is left of it
  await answer(page, 'Delay test');
  await startTaps();
  await expect.poll(() => step(page), { timeout: 40_000 }).toBe('review');
  expect(Math.abs(Number(/(\d+) ms/.exec(await texts())![1]) - 60)).toBeLessThan(15);
  // a page that stood still while the clicks ran: refused, whatever the taps
  await answer(page, 'Delay test');
  await startTaps();
  await page.evaluate(() => { const until = performance.now() + 2500; while (performance.now() < until); });
  await expect.poll(texts).toContain('too uneven or too few');
  // a key too many of that run does not start the next one, so the words stay to be read
  await play(page, 60);
  expect(await texts()).toContain('too uneven or too few');
  expectNoErrors(errors);
});

test('ft_1_89.AC9 on a short piano the notes it lacks are marked and played on the same letter an octave away', async ({ page }) => {
  await attachPiano(page, 'Mini Keys');
  const errors = await openGame(page, '?');
  // 25 keys from C5: the piece lies under them and is played an octave higher, said once on each line of the staff
  await page.evaluate(async () => {
    const { pianos } = window.__game.registry.get('context');
    await pianos!.save(pianos!.attached()!.key, { low: 72, high: 96, light: { channel: 0, velocity: 1 }, sound: null, drums: false, delay: null });
  });
  await openPiece(page, 'Little Steps');
  const practice = () => page.evaluate(() => {
    const { playSession } = window.__game.scene.getScene('practice') as unknown as { playSession: { chart: { notes: { midi: number }[] }; staffView: { standInsShown: number }; controller: { getState(): { stepIndex: number } } } };
    return { notes: playSession.chart.notes.map((n) => n.midi), marked: playSession.staffView.standInsShown, at: playSession.controller.getState().stepIndex };
  });
  const { notes, marked } = await practice();
  expect(marked).toBeGreaterThan(0);
  expect(marked).toBeLessThan(notes.length);
  for (const [i, midi] of notes.slice(0, 3).entries()) {
    await play(page, midi + 12);
    await expect.poll(async () => (await practice()).at).toBe(i + 1);
  }
  expectNoErrors(errors);
});

/** A microphone that hears nothing. */
const silentMicrophone = (page: Page) => page.addInitScript(() => {
  navigator.mediaDevices.getUserMedia = () => Promise.resolve(new AudioContext().createMediaStreamDestination().stream);
});
const microphone = (page: Page) => page.evaluate(() => {
  const context = window.__game.registry.get('context') as { microphone: { state(): string }; adminSettings: { keyboard: string } };
  return `${context.microphone.state()} ${context.adminSettings.keyboard}`;
});

test('ft_1_89.AC10 a piano set up by its cable turns the microphone off, so no key is heard twice', async ({ page }) => {
  await attachPiano(page, 'Some Synth', { echo: true });
  await silentMicrophone(page);
  const errors = await openGame(page, '?', 'en', 'profiles');
  await openAdminPage(page);
  await answer(page, 'Keyboard: by USB cable', 'admin');
  await expect.poll(() => microphone(page)).toBe('on acoustic');
  await answer(page, 'Set up the piano', 'admin');
  await waitForScene(page, 'pianoSetup');
  await play(page, 21);
  await expect.poll(() => step(page)).toBe('high');
  await play(page, 108);
  await answer(page, 'No');
  await expect.poll(() => step(page)).toBe('review');
  await answer(page, 'Save');
  await waitForScene(page, 'admin');
  expect(await microphone(page)).toBe('off ez-220');
  expectNoErrors(errors);
});

test('ft_1_89.AC10 a cable put back while the microphone is tried ends the try and goes on where it was', async ({ page }) => {
  await attachPiano(page, 'Some Synth');
  await silentMicrophone(page);
  const errors = await openGame(page, '?', 'en', 'profiles');
  await openAdminPage(page);
  await answer(page, 'Set up the piano', 'admin');
  await waitForScene(page, 'pianoSetup');
  await play(page, 36);
  await expect.poll(() => step(page)).toBe('high');
  await plug(page, false);
  await expect.poll(() => step(page)).toBe('none');
  await clickButton(page, 'pianoSetup', await sceneButton(page, 'pianoSetup', 'No cable: use the microphone'));
  await expect.poll(() => microphone(page)).toBe('on ez-220');
  await plug(page, true);
  await expect.poll(() => step(page)).toBe('high');
  expect(await microphone(page)).toBe('off ez-220');
  await clickToolbar(page, 'back');
  await expect.poll(() => step(page)).toBe('low');
  expectNoErrors(errors);
});

test('ft_1_89.AC11 a piano left on Transpose is noticed while a piece is played, and the sign goes when the keys come right', async ({ page }) => {
  await attachPiano(page, 'Digital Keyboard');
  const errors = await openGame(page, '?');
  await openPiece(page, 'Little Steps');
  const practice = () => page.evaluate(() => {
    const { playSession } = window.__game.scene.getScene('practice') as unknown as { playSession: { staffView: { pianoShiftShown: number }; controller: { getState(): { stepIndex: number } } } };
    return { shift: playSession.staffView.pianoShiftShown, at: playSession.controller.getState().stepIndex };
  });
  // the player presses the right key, the piano sends the note above, and the player looks for the one that goes on
  for (const [i, midi] of LITTLE_STEPS.slice(0, 5).entries()) {
    expect((await practice()).shift).toBe(0);
    await play(page, midi + 1);
    if (i < 4) {
      await play(page, midi);
      await expect.poll(async () => (await practice()).at).toBe(i + 1);
    }
  }
  await expect.poll(async () => (await practice()).shift).toBe(1);
  await play(page, LITTLE_STEPS[4]!);
  await expect.poll(async () => (await practice()).at).toBe(5);
  expect((await practice()).shift).toBe(1);
  // Transpose set back to 0
  for (const midi of LITTLE_STEPS.slice(5, 8)) await play(page, midi);
  await expect.poll(async () => (await practice()).shift).toBe(0);
  expectNoErrors(errors);
});

test('ft_1_89.AC6 "not now" is remembered', async ({ page }) => {
  await attachPiano(page, 'Some Synth');
  const errors = await openGame(page, '?', 'en', 'profiles');
  await answer(page, 'Not now', 'profiles');
  await expect.poll(() => sceneButton(page, 'profiles', 'Set it up')).toBe(-1);
  expectNoErrors(errors);
});
