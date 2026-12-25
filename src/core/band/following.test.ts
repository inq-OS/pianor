// Covers ft_1_83.AC8: a band that follows the beat of the student who leads it.
import { describe, expect, it } from 'vitest';
import { cueOf } from './following';

describe('a note of the band under a student who gives the beat (ft_1_83 rule 7, step 3)', () => {
  it('ft_1_83.AC8 waits for the key it falls together with, and for all after it', () => {
    expect(cueOf(480, { played: 0, awaited: 480 })).toBe('wait');
    expect(cueOf(720, { played: 0, awaited: 480 })).toBe('wait');
    expect(cueOf(0, { played: null, awaited: 0 })).toBe('wait');
  });

  it('ft_1_83.AC8 plays between two keys and with the one just pressed, and is silent once it was gone past', () => {
    expect(cueOf(480, { played: 480, awaited: 960 })).toBe('play');
    expect(cueOf(720, { played: 480, awaited: 960 })).toBe('play');
    expect(cueOf(240, { played: 480, awaited: 960 })).toBe('skip');
  });

  it('ft_1_83.AC8 plays on to the end after the student\'s last note', () => {
    expect(cueOf(2000, { played: 960, awaited: null })).toBe('play');
  });
});
