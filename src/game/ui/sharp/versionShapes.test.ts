import { describe, expect, it } from 'vitest';
import { versionsLookAlike, versionRowWidth } from './versionShapes';

describe('the choice of a song\'s versions', () => {
  it('ft_1_80.AC4 versions that would look the same are found, so their note counts tell them apart', () => {
    const easy = { points: 10, shortest: 1, bars: 32 };
    expect(versionsLookAlike([easy, { ...easy, shortest: 0.5 }])).toBe(false);
    expect(versionsLookAlike([easy, { ...easy, bars: 16 }])).toBe(false);
    expect(versionsLookAlike([easy, { ...easy }])).toBe(true);
    expect(versionRowWidth({ ...easy, notes: 96 })).toBeGreaterThan(versionRowWidth(easy));
  });
});
