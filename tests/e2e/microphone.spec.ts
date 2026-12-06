// Covers ft_Y_25.AC1, ft_Y_25.AC2 from the menu: an acoustic piano chosen on the admin page is heard through the microphone,
// and its keys play a piece in Wait mode. The microphone is a stand-in that plays synthetic piano tones into a real
// MediaStream, so the whole browser path (getUserMedia, the capture worklet, the listener) runs as it does on a laptop.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { E2E_PLAYER, LITTLE_STEPS, clickButton, clickToolbar, expectNoErrors, goToMainMenu, openAdminPage, openGame, openPiece, pickProfile, sceneButton, sceneTexts, waitForScene } from './helpers';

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
    return out.stream;
  };
  window.__fakeMic = {
    asked: null,
    strike(midis) {
      const { ctx, out } = graph();
      const t = ctx.currentTime + 0.02;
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
    await clickButton(page, 'admin', await sceneButton(page, 'admin', 'Keyboard: Yamaha EZ-220'));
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
});
