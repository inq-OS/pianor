import { describe, expect, it } from 'vitest';
import type { KeyLightSettings } from '../judge/keyLightHint';
import { AwaitedLight, LONGEST_FRAME_MS } from './awaitedLight';

const after = (seconds: number, enabled = true): KeyLightSettings => ({ enabled, afterWrong: Number.POSITIVE_INFINITY, afterSeconds: seconds });
/** Frames of 100 ms from `from` for `ms`; the time of the last one. */
function run(light: AwaitedLight, from: number, ms: number, settings = after(3), offered = true): number {
  let now = from;
  for (; now < from + ms; now += 100) light.tick(now, settings, offered);
  light.tick(now, settings, offered);
  return now;
}

describe('the awaited key\'s light in an exercise (ft_1_61 rule 20)', () => {
  it('ft_1_61.AC25 lights the keys once they have waited, and starts again with the next question', () => {
    const light = new AwaitedLight();
    light.ask({ id: 'a', keys: [60] });
    let now = run(light, 0, 2900);
    expect(light.litKeys).toEqual([]);
    expect(light.fraction).toBeCloseTo(2.9 / 3);
    now = run(light, now, 100);
    expect(light.litKeys).toEqual([60]);
    expect(light.fraction).toBeNull();
    expect(light.given).toBe(true);
    light.ask({ id: 'b', keys: [64] });
    expect(light.litKeys).toEqual([]);
    expect(light.given).toBe(false);
    run(light, now, 2900);
    expect(light.litKeys).toEqual([]);
  });

  it('the same question told again keeps its wait, and its keys follow', () => {
    const light = new AwaitedLight();
    light.ask({ id: 'a', keys: [60, 64] });
    const now = run(light, 0, 2000);
    light.ask({ id: 'a', keys: [64] });
    // the chord's last key is still a chord's
    expect(light.single).toBe(false);
    run(light, now, 1000);
    expect(light.litKeys).toEqual([64]);
  });

  it('the wait stands still while the screen is covered or paused: no frames, or a pause, count no time', () => {
    const light = new AwaitedLight();
    light.ask({ id: 'a', keys: [60] });
    let now = run(light, 0, 1000);
    // a minute under an overlay: one long gap between two frames
    now = run(light, now + 60_000, 0);
    expect(light.waited(now)).toBe(1000 + LONGEST_FRAME_MS);
    light.pause();
    now = run(light, now, 10_000);
    expect(light.litKeys).toEqual([]);
    expect(light.fraction).toBeNull();
    light.resume();
    now = run(light, now, 1000);
    expect(light.waited(now)).toBe(2000 + LONGEST_FRAME_MS);
  });

  it('a key lit before a pause is dark during it and lit after it', () => {
    const light = new AwaitedLight();
    light.ask({ id: 'a', keys: [60] });
    run(light, 0, 3000);
    light.pause();
    expect(light.litKeys).toEqual([]);
    expect(light.given).toBe(true);
    light.resume();
    expect(light.litKeys).toEqual([60]);
  });

  it('nothing lights where the light is not offered, switched off, or gone off for good', () => {
    for (const [settings, offered] of [[after(3), false], [after(3, false), true], [after(Number.POSITIVE_INFINITY), true]] as const) {
      const light = new AwaitedLight();
      light.ask({ id: 'a', keys: [60] });
      run(light, 0, 9000, settings, offered);
      expect(light.litKeys).toEqual([]);
      expect(light.given).toBe(false);
      expect(light.fraction).toBeNull();
    }
  });

  it('switched off while lit, the key goes dark but stays given', () => {
    const light = new AwaitedLight();
    light.ask({ id: 'a', keys: [60] });
    const now = run(light, 0, 3000);
    light.tick(now + 100, after(3, false), true);
    expect(light.litKeys).toEqual([]);
    expect(light.given).toBe(true);
  });

  it('with nothing asked nothing waits', () => {
    const light = new AwaitedLight();
    run(light, 0, 9000);
    expect(light.litKeys).toEqual([]);
    expect(light.waited(9000)).toBe(0);
  });

  it('ft_1_61.AC31 the wait starts once the note before is over, and no ring shows until then', () => {
    const light = new AwaitedLight();
    light.ask({ id: 'a', keys: [60], gapMs: 2000 });
    let now = run(light, 0, 1500);
    expect(light.fraction).toBeNull();
    now = run(light, now, 2000);
    expect(light.fraction).toBeCloseTo(0.5);
    expect(light.litKeys).toEqual([]);
    run(light, now, 1500);
    expect(light.litKeys).toEqual([60]);
  });
});
