// Covers ft_Y_25.AC1, ft_Y_25.AC2, ft_Y_25.AC4, ft_Y_25.AC5, ft_1_89.AC10 from the menu: an acoustic piano chosen on the admin page is heard through the microphone,
// and its keys play a piece in Wait mode and in Tempo mode. The microphone is a stand-in that plays synthetic piano tones into a real
// MediaStream, so the whole browser path (getUserMedia, the capture worklet, the listener) runs as it does on a laptop.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { E2E_PLAYER, LITTLE_STEPS, clickButton, clickToolbar, expectNoErrors, goToMainMenu, openAdminPage, openGame, openPiece, pickChoice, pickProfile, sceneButton, sceneTexts, waitForScene } from './helpers';

/**
 * Replaces the browser's microphone before the game starts: `getUserMedia` answers with a stream from a small audio graph of
 * its own, and `window.__fakeMic.strike(midis)` sounds piano-like tones into it (synthetic: harmonic partials falling as 1/n,
 * a 5 ms attack and a decay). Nothing reaches the speakers.
 */
const FAKE_MICROPHONE = `(() => {
  let ctx = null, out = null;
  const graph = () => {
    if (!ctx) { ctx = new AudioContext(); out = ctx.createMediaStreamDestination(); }
    return { ctx, out };
  };
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    if (!constraints || !constraints.audio) throw new DOMException('no audio asked', 'NotSupportedError');
    window.__fakeMic.asked = constraints.audio;
    const { ctx, out } = graph();
    await ctx.resume();
    return out.stream.clone(); // a new stream each time, as a browser gives: stopping one leaves the next
  };
  window.__fakeMic = {
    asked: null,
    strike(midis, inMs = 20) {
      const { ctx, out } = graph();
      const t = ctx.currentTime + inMs / 1000;
      for (const midi of midis) {
        const f0 = 440 * Math.pow(2, (midi - 69) / 12);
        for (let n = 1; n <= 10 && n * f0 < 6000; n++) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.frequency.value = n * f0;
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.08 / n, t + 0.005);
          gain.gain.setTargetAtTime(0, t + 0.005, 0.25);
          osc.connect(gain).connect(out);
          osc.start(t);
          osc.stop(t + 1.2);
        }
      }
    },
  };
})();`;

const strike = (page: Page, midis: number[]) => page.evaluate((m) => (window as unknown as { __fakeMic: { strike(m: number[]): void } }).__fakeMic.strike(m), midis);
const stepIndex = (page: Page) => page.evaluate(() => window.__game.scene.getScene('practice').playSession.controller.getState().stepIndex as number);
const microphoneState = (page: Page) => page.evaluate(() => (window.__game.registry.get('context') as { microphone: { state(): string } }).microphone.state());

test.describe('an acoustic piano through the microphone (ft_Y_25)', () => {
  test('ft_Y_25.AC1 ft_Y_25.AC2 chosen on the admin page, the microphone hears the keys and they play Little Steps in Wait mode', async ({ page }) => {
    test.slow(); // the admin page, the room and a piece, with sound running through a second audio graph
    await page.addInitScript(FAKE_MICROPHONE);
    const errors = await openGame(page);
    const heard: string[] = [];
    await page.exposeFunction('__heardKey', (line: string) => { heard.push(line); });
    await page.evaluate(() => (window.__game.registry.get('context') as { keyboard: { onNote(l: (e: { kind: string; midi: number; source: string }) => void): void } })
      .keyboard.onNote((e) => {
        (window as unknown as { __heardKey(l: string): void }).__heardKey(`${e.source} ${e.kind} ${e.midi}`);
      }));
    expect(await microphoneState(page)).toBe('off');

    // the admin page's keyboard button: EZ-220 to acoustic piano, and the page says the microphone listens
    await goToMainMenu(page);
    await openAdminPage(page);
    await clickButton(page, 'admin', await sceneButton(page, 'admin', 'Keyboard: by USB cable'));
    await expect.poll(() => sceneTexts(page, 'admin')).toContain('Listening through the microphone');
    expect(await microphoneState(page)).toBe('on');
    expect(await page.evaluate(() => (window as unknown as { __fakeMic: { asked: unknown } }).__fakeMic.asked)).toMatchObject({ echoCancellation: false, noiseSuppression: false, autoGainControl: false });
    await clickToolbar(page, 'back');
    await pickProfile(page, E2E_PLAYER);
    await openPiece(page, 'Little Steps');
    expect(await stepIndex(page)).toBe(0);

    // the first key, a wrong one, then the second: the staff moves on only for the right keys
    await strike(page, [LITTLE_STEPS[0]!]);
    await expect.poll(() => stepIndex(page), { timeout: 10_000 }).toBe(1);
    await page.waitForTimeout(600);
    await strike(page, [LITTLE_STEPS[1]! + 1]);
    await page.waitForTimeout(800);
    expect(await stepIndex(page)).toBe(1);
    await strike(page, [LITTLE_STEPS[1]!]);
    await expect.poll(() => stepIndex(page), { timeout: 10_000 }).toBe(2);
    expect(heard.filter((h) => h.includes(' on '))).toEqual([`microphone on ${LITTLE_STEPS[0]}`, `microphone on ${LITTLE_STEPS[1]! + 1}`, `microphone on ${LITTLE_STEPS[1]}`]);
    await waitForScene(page, 'practice');
    expectNoErrors(errors);
  });

  test('ft_Y_25.AC4 ft_Y_25.AC5 notes struck on the beat are right and on time in Tempo mode, and no hold is graded', async ({ page }) => {
    test.slow();
    await page.addInitScript(FAKE_MICROPHONE);
    const errors = await openGame(page);
    await goToMainMenu(page);
    await openAdminPage(page);
    await clickButton(page, 'admin', await sceneButton(page, 'admin', 'Keyboard: by USB cable'));
    await expect.poll(() => microphoneState(page)).toBe('on');
    await clickToolbar(page, 'back');
    await pickProfile(page, E2E_PLAYER);
    await openPiece(page, 'Little Steps');
    await pickChoice(page, 'practice', 'Wait', 'Tempo');
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').transport !== null)).toBe(true);
    // the first key starts the count-in; then the first four notes on their beats
    await strike(page, [LITTLE_STEPS[0]!]);
    await expect.poll(() => page.evaluate(() => window.__game.scene.getScene('practice').transport.started as boolean), { timeout: 10_000 }).toBe(true);
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('practice');
      const { clock } = (window.__game.registry.get('context') as { audio: { clock: { nowMs(): number } } }).audio;
      const fake = (window as unknown as { __fakeMic: { strike(m: number[], inMs: number): void } }).__fakeMic;
      for (const note of (scene.chart.notes as { midi: number; tick: number }[]).slice(0, 4)) fake.strike([note.midi], (scene.transport.timeOfTick(note.tick) as number) - clock.nowMs());
    });
    const state = () => page.evaluate(() => {
      const { noteProgress, timings } = window.__game.scene.getScene('practice').playSession.controller.getState() as { noteProgress: string[]; timings: ({ errorMs: number } | null)[] };
      return { progress: noteProgress.slice(0, 4), timings: timings.slice(0, 4) };
    });
    await expect.poll(async () => (await state()).progress, { timeout: 20_000 }).toEqual(['correct', 'correct', 'correct', 'correct']);
    for (const timing of (await state()).timings) {
      expect(Math.abs(timing!.errorMs)).toBeLessThan(150);
      expect(timing).not.toHaveProperty('hold');
    }
    expectNoErrors(errors);
  });

  test('ft_1_89.AC10 the setup of a piano without a cable: one key is heard, shown and kept, and leaving keeps nothing', async ({ page }) => {
    test.slow();
    await page.addInitScript(FAKE_MICROPHONE);
    const errors = await openGame(page, '?', 'en', 'profiles'); // no virtual piano: nothing on the cable
    const press = async (label: string) => {
      await expect.poll(() => sceneButton(page, 'pianoSetup', label)).toBeGreaterThanOrEqual(0);
      await clickButton(page, 'pianoSetup', await sceneButton(page, 'pianoSetup', label));
    };
    const shown = async () => (await sceneTexts(page, 'pianoSetup')).join(' ');
    const chosen = () => page.evaluate(() => (window.__game.registry.get('context') as { adminSettings: { keyboard: string } }).adminSettings.keyboard);
    await openAdminPage(page);
    await clickButton(page, 'admin', await sceneButton(page, 'admin', 'Set up the piano'));
    await waitForScene(page, 'pianoSetup');
    await press('No cable: use the microphone');
    await expect.poll(shown).toContain('Play any key on the piano');

    // the arrow ends the try: the microphone is let go and the choice stays as it was
    await clickToolbar(page, 'back');
    await expect.poll(() => microphoneState(page)).toBe('off');
    expect(await chosen()).toBe('ez-220');

    await press('No cable: use the microphone');
    await expect.poll(shown).toContain('Play any key on the piano');
    await strike(page, [62]);
    await expect.poll(shown, { timeout: 10_000 }).toContain('Heard D4');
    // a key too many does not change what is asked about
    await page.waitForTimeout(600);
    await strike(page, [69]);
    await page.waitForTimeout(800);
    expect(await shown()).toContain('Heard D4');
    await press('No');
    await expect.poll(shown).toContain('Play one key alone');
    await page.waitForTimeout(600);
    await strike(page, [67]);
    await expect.poll(shown, { timeout: 10_000 }).toContain('Heard G4');
    // a save that fails is said, and the next key starts clean
    await page.evaluate(() => {
      const { admin } = window.__game.registry.get('context') as { admin: { setKeyboard(k: string): Promise<void> } };
      const real = admin.setKeyboard;
      admin.setKeyboard = () => { admin.setKeyboard = real; return Promise.reject(new Error('full')); };
    });
    await press('Yes, save');
    await expect.poll(shown).not.toContain('The picture shows it');
    expect(await chosen()).toBe('ez-220');
    await press('Yes, save');
    await waitForScene(page, 'admin');
    expect(await chosen()).toBe('acoustic');
    expect(await microphoneState(page)).toBe('on');
    expect(await sceneButton(page, 'admin', 'Keyboard: acoustic piano')).toBeGreaterThanOrEqual(0);
    expectNoErrors(errors);
  });

  test('ft_1_89.AC10 a microphone the browser refuses is said on the setup page, and can be asked for again', async ({ page }) => {
    await page.addInitScript(FAKE_MICROPHONE);
    await page.addInitScript(() => {
      const allowed = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      let asked = 0;
      navigator.mediaDevices.getUserMedia = (constraints) => (++asked === 1 ? Promise.reject(new DOMException('refused', 'NotAllowedError')) : allowed(constraints));
    });
    const errors = await openGame(page, '?', 'en', 'profiles'); // no virtual piano: nothing on the cable
    await openAdminPage(page);
    await clickButton(page, 'admin', await sceneButton(page, 'admin', 'Set up the piano'));
    await waitForScene(page, 'pianoSetup');
    await clickButton(page, 'pianoSetup', await sceneButton(page, 'pianoSetup', 'No cable: use the microphone'));
    await expect.poll(async () => (await sceneTexts(page, 'pianoSetup')).join(' ')).toContain('refused the microphone');
    await clickButton(page, 'pianoSetup', await sceneButton(page, 'pianoSetup', 'Again'));
    await expect.poll(() => microphoneState(page)).toBe('on');
    // listening is only a try until a Yes
    expect(await page.evaluate(() => (window.__game.registry.get('context') as { adminSettings: { keyboard: string } }).adminSettings.keyboard)).toBe('ez-220');
    expectNoErrors(errors);
  });
});
