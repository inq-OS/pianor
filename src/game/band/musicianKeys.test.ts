import { describe, expect, it, vi } from 'vitest';
import { musicianKeys } from './musicianKeys';

describe('a musician in the piano\'s place (ft_1_83)', () => {
  it('ft_1_83.AC1 a note is played at its time for its whole length once its end is known, and a stop silences it', () => {
    const play = vi.fn(), stop = vi.fn(), keys = musicianKeys({ play, stop }, 'flute');
    keys.noteOn(67, 127, 1000);
    expect(play).not.toHaveBeenCalled();
    keys.noteOff(67, 1500);
    expect(play).toHaveBeenCalledWith('flute', [{ midi: 67, at: 0, length: 0.5, level: 1, slur: false, slide: 0 }], 1000);
    keys.noteOn(64, 80, 1500);
    keys.allNotesOff();
    keys.noteOff(64, 2000);
    expect(play).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalledTimes(1);
  });
});
