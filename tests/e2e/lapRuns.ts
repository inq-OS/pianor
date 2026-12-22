// The runs of a director on the practice screen (the Tempo layer, ft_1_35; the grind, ft_1_67), played by the end-to-end tests.
import { type Page } from '@playwright/test';
import type { TempoProbe } from '../../src/game/PracticeScene';
import { expect } from './fixtures';
import { clickButton, sceneButton } from './helpers';

/** Press the button `label` in scene `key` once it is drawn. */
export async function press(page: Page, key: string, label: string): Promise<void> {
  await expect.poll(() => sceneButton(page, key, label)).toBeGreaterThanOrEqual(0);
  await clickButton(page, key, await sceneButton(page, key, label));
}

/** The director's run on the practice screen now, the Tempo layer's or the grind's, through the screen's test hook (`tempoProbe`). */
export async function probe(page: Page): Promise<TempoProbe> {
  return page.evaluate(() => (window.__game.scene.getScene('practice') as unknown as { tempoProbe(): TempoProbe }).tempoProbe());
}

/** The run on the practice screen now: its kind, bars, tempo and keys (each at its written time in quarters). */
export async function runNow(page: Page): Promise<TempoProbe['run'] & Pick<TempoProbe, 'quarterMs' | 'keys'>> {
  const p = await probe(page);
  return { ...p.run, quarterMs: p.quarterMs, keys: p.keys };
}

/** Play keys through the virtual EZ-220 at their written times, each stamped with its meant moment; `wrongBefore` presses a key a semitone up first; `late` moves each key (by index) that many ms later. */
export async function playInTime(page: Page, run: { quarterMs: number; keys: { midi: number; at: number }[] }, options: { wrongBefore?: number; upTo?: number; late?: Record<number, number> } = {}): Promise<void> {
  const keys = run.keys.slice(0, options.upTo ?? run.keys.length);
  const times = keys.map((k, i) => (k.at - keys[0]!.at) * run.quarterMs + (options.late?.[i] ?? 0));
  await page.evaluate(async ({ keys, times, wrongBefore }) => {
    const start = performance.now();
    for (const [i, key] of keys.entries()) {
      const wait = start + times[i]! - performance.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      const stamp = start + times[i]!;
      if (i === wrongBefore) {
        window.__virtualDevice!.press(key.midi + 1, 80, stamp - 1);
        window.__virtualDevice!.release(key.midi + 1);
      }
      window.__virtualDevice!.press(key.midi, 80, stamp);
      window.__virtualDevice!.release(key.midi);
    }
  }, { keys, times, wrongBefore: options.wrongBefore ?? -1 });
}

/** Play the run now with `options`, and wait until the screen has started the next run. */
export async function playThrough(page: Page, options: Parameters<typeof playInTime>[2] = {}, timeout = 15_000): Promise<void> {
  const before = (await probe(page)).starts;
  await playInTime(page, await runNow(page), options);
  await expect.poll(async () => {
    const p = await probe(page);
    return p.starts > before && p.going;
  }, { timeout }).toBe(true);
}
