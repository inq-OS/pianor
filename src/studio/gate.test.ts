// Covers ft_1_43.AC1, ft_1_43 rule 2.
import { describe, expect, it } from 'vitest';
import { STUDIO_MINUTES, markStudioOpen, studioOpen } from './gate';

const storage = () => {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
};
const minute = 60 * 1000;

describe('the studio\'s gate (ft_1_43 rule 2)', () => {
  it('ft_1_43.AC1 a tab the game never marked keeps the studio shut', () => {
    expect(studioOpen(storage(), 0)).toBe(false);
  });

  it('a marked tab is open for 30 minutes, and an edit renews the window', () => {
    const tab = storage();
    markStudioOpen(tab, 0);
    expect(studioOpen(tab, (STUDIO_MINUTES - 1) * minute)).toBe(true);
    expect(studioOpen(tab, STUDIO_MINUTES * minute)).toBe(false);
    markStudioOpen(tab, 20 * minute);
    expect(studioOpen(tab, 45 * minute)).toBe(true);
  });

  it('a mark written further ahead than one window is refused', () => {
    const tab = storage();
    tab.setItem('pianor.studio.open', String(10 * STUDIO_MINUTES * minute));
    expect(studioOpen(tab, 0)).toBe(false);
  });
});
