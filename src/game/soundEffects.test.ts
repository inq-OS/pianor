// Covers ft_1_42.AC3, ft_1_42.AC4 (the effects on the piano: never over the student's playing, off when the player says).
import { describe, expect, it } from 'vitest';
import { EFFECTS } from '../core/sound/effects';
import type { PianoSound, SongClock } from '../io/audio';
import { SoundEffects } from './soundEffects';

function setup(volume: 0 | 1 | 2 | 3 = 2, quiet = false) {
  const played: { midi: number; velocity: number; at: number }[] = [];
  const piano = { noteOn: (midi: number, velocity: number, at?: number) => played.push({ midi, velocity, at: at ?? 0 }), noteOff: () => undefined } as unknown as PianoSound;
  const clock = { nowMs: () => 1000 } as unknown as SongClock;
  return { effects: new SoundEffects(piano, clock, { volume: () => volume, quiet: () => quiet }), played };
}

describe('the sound effects on the piano (ft_1_42)', () => {
  it('ft_1_42.AC1 plays the figure\'s notes in their order, on the song clock', () => {
    const { effects, played } = setup();
    expect(effects.play('carrierArrives')).toBe(true);
    expect(played.map((p) => p.midi)).toEqual(EFFECTS.carrierArrives.map((n) => n.midi));
    expect(played[1]!.at - played[0]!.at).toBeCloseTo(EFFECTS.carrierArrives[1]!.at * 1000);
    expect(played[0]!.at).toBeGreaterThanOrEqual(1000);
  });

  it('ft_1_42.AC3 plays nothing while the student plays or a tug or a teaching is on', () => {
    const { effects, played } = setup(2, true);
    expect(effects.play('phoneRings')).toBe(false);
    expect(played).toEqual([]);
  });

  it('ft_1_42.AC4 plays nothing when the player has the effects off', () => {
    const { effects, played } = setup(0);
    expect(effects.play('prize')).toBe(false);
    expect(played).toEqual([]);
  });
});
