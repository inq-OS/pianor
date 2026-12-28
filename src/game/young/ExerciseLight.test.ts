import type Phaser from 'phaser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keyFor } from '../../core/piano/standIn';
import type { LightWait } from '../../core/young/lightWait';
import { ExerciseLight } from './ExerciseLight';

const FRAME_MS = 100;
const WAIT_S = 2;

/** A scene of frames only, its player young or not, with what was lit and what wait was kept. */
async function exercise({ young = true, auto = false } = {}) {
  const handlers = new Map<string, () => void>();
  const lit: (readonly number[])[] = [];
  const kept: LightWait[] = [];
  const start: LightWait = { startS: WAIT_S, waitS: WAIT_S, recent: '' };
  const context = {
    profiles: {
      profile: { id: 'p' },
      keyLights: { enabled: true, afterPresses: 2 },
      curriculumOf: () => Promise.resolve({ base: 85, pieces: [], calendar: [], ...(young ? { young: { lightAfterS: WAIT_S } } : {}) }),
      lightWaitOf: () => start,
      keepLightWait: (wait: LightWait) => { kept.push(wait); return Promise.resolve(); },
    },
    adminSettings: { keyboard: 'ez-220' },
    keyboardSwitch: { shown: () => true },
    lights: { setLitKeys: (keys: readonly number[]) => { lit.push(keys); } },
    autoPlay: { grade: () => (auto ? 'steady' : null) },
  };
  const scene = {
    registry: { get: () => context },
    events: { on: (name: string, run: () => void) => handlers.set(name, run), off: (name: string) => handlers.delete(name) },
  } as unknown as Phaser.Scene;
  const light = new ExerciseLight(scene, { showWait: () => undefined });
  await Promise.resolve();
  await Promise.resolve();
  const frames = (seconds: number) => {
    for (let ms = 0; ms < seconds * 1000; ms += FRAME_MS) {
      vi.advanceTimersByTime(FRAME_MS);
      handlers.get('postupdate')?.();
    }
  };
  /** The screen stands still under the piano's notes or an overlay: no frame comes, but the clock goes on. */
  const stopped = (seconds: number) => {
    handlers.get('pause')?.();
    vi.advanceTimersByTime(seconds * 1000);
    handlers.get('resume')?.();
  };
  return { light, frames, stopped, kept, lit: () => lit.at(-1) ?? [] };
}

describe('the key light of an exercise (ft_1_61 rule 20)', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['performance'] }); });
  afterEach(() => { vi.useRealTimers(); });

  it('ft_1_61.AC25 lights the keys asked after the wait and darkens them with the answer; for a player who is not young never', async () => {
    const young = await exercise();
    young.light.ask({ id: 1, keys: [60] });
    young.frames(WAIT_S - 0.5);
    expect(young.lit()).toEqual([]);
    young.frames(1);
    expect(young.lit()).toEqual([60]);
    expect(young.light.given).toBe(true);
    young.light.ask({ id: 2, keys: [62] });
    expect(young.lit()).toEqual([]);

    const other = await exercise({ young: false });
    other.light.ask({ id: 1, keys: [60] });
    other.frames(60);
    expect(other.lit()).toEqual([]);
    expect(other.light.given).toBe(false);
  });

  it('ft_1_90.AC10 the wait stands still while the screen is stopped, and a lit key is dark meanwhile', async () => {
    const { light, frames, stopped, lit } = await exercise();
    light.ask({ id: 1, keys: [60] });
    frames(1);
    stopped(30);
    frames(0.5);
    expect(lit()).toEqual([]);
    expect(light.given).toBe(false);
    frames(1);
    expect(lit()).toEqual([60]);
    stopped(1);
    expect(lit()).toEqual([]);
    frames(0.1);
    expect(lit()).toEqual([60]);
  });

  it('ft_1_61.AC26 a single note read before the light counts as beating it, one after the light or a wrong key does not, and the wait is kept on leaving', async () => {
    const { light, frames, kept } = await exercise();
    light.ask({ id: 1, keys: [60] });
    frames(1);
    light.noteRead(true);
    light.ask({ id: 2, keys: [62] });
    frames(WAIT_S + 1);
    light.noteRead(true);
    light.ask({ id: 3, keys: [64] });
    frames(1);
    light.noteRead(false);
    light.stop();
    expect(kept.map((w) => w.recent)).toEqual(['100']);
  });

  it('ft_1_61.AC26 a chord and the auto-player do not move the wait', async () => {
    const chord = await exercise();
    chord.light.ask({ id: 1, keys: [60, 64, 67] });
    chord.frames(1);
    chord.light.noteRead(true);
    chord.light.stop();
    const auto = await exercise({ auto: true });
    auto.light.ask({ id: 1, keys: [60] });
    auto.frames(1);
    auto.light.noteRead(true);
    auto.light.stop();
    expect([...chord.kept, ...auto.kept]).toEqual([]);
  });

  it('ft_1_61.AC25 lights the key that plays a note on a piano too short for it, once for two notes on one key', async () => {
    const { light, frames, lit } = await exercise();
    light.ask({ id: 1, keys: [36, 48, 64] }, (midi) => keyFor(midi, { low: 48, high: 72 }));
    frames(WAIT_S + 1);
    expect(lit()).toEqual([48, 64]);
  });
});
