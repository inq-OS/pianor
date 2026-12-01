import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SILENCE, ambienceOf, type AmbienceSet } from '../core/sound/ambience';
import type { SceneLook } from '../core/sky/sceneLook';
import { PlaceSounds } from './placeSounds';

const LOOK: SceneLook = { phase: 'day', season: null, weather: null, wind: 1, holidays: [] };

function setup(volume: 0 | 1 | 2 | 3 = 2) {
  const played: AmbienceSet[] = [];
  const levels: number[] = [];
  const sounds = new PlaceSounds({ play: (s) => played.push(s), setLevel: (l) => levels.push(l) }, { volume: () => volume, look: () => LOOK });
  return { sounds, played, levels };
}

describe('which place sounds play (ft_1_40)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('ft_1_40.AC1 the knoll and the room play their sets; practice is silent', () => {
    const { sounds, played } = setup();
    sounds.enter('knoll');
    sounds.enter('practice');
    sounds.enter('profile');
    expect(played).toEqual([ambienceOf('knoll', 1, 'day'), SILENCE, ambienceOf('room', 1, 'day')]);
  });

  it('ft_1_40.AC3 a tug silences the knoll, and its end brings it back', () => {
    const { sounds, levels } = setup();
    sounds.enter('knoll');
    const before = levels.at(-1)!;
    sounds.setPlaying(true);
    expect(levels.at(-1)).toBe(0);
    sounds.setPlaying(false);
    expect(levels.at(-1)).toBe(before);
  });

  it('ft_1_40.AC3 an overlay over a tug closing again keeps the place silent', () => {
    const { sounds, levels } = setup();
    sounds.enter('knoll');
    sounds.setPlaying(true);
    sounds.enter('knoll');
    expect(levels.at(-1)).toBe(0);
    sounds.enter('practice');
    sounds.enter('knoll');
    expect(levels.at(-1)).toBeGreaterThan(0);
  });

  it('ft_1_40.AC3 notes keep the sounds down until the playing has stopped a while', () => {
    const { sounds, levels } = setup();
    sounds.enter('profile');
    const full = levels.at(-1)!;
    sounds.noteHeard();
    expect(levels.at(-1)).toBeLessThan(full);
    vi.advanceTimersByTime(3000);
    sounds.noteHeard();
    vi.advanceTimersByTime(3000);
    expect(levels.at(-1)).toBeLessThan(full);
    vi.advanceTimersByTime(2000);
    expect(levels.at(-1)).toBe(full);
  });

  it('ft_1_40.AC4 the player\'s step off is silent', () => {
    const { sounds, levels } = setup(0);
    sounds.enter('knoll');
    expect(levels.at(-1)).toBe(0);
  });
});
