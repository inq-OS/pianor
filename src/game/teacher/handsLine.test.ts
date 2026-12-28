import { afterEach, describe, expect, it } from 'vitest';
import { registerLayout } from '../../core/layout/register';
import { SMALLEST_BUTTON_SCALE } from '../../core/text/fitText';
import { language, setLanguage } from '../../core/text/language';
import { sharpMeasure } from '../ui/pixel/font';
import { handsLine } from './handsLine';

const was = language();
afterEach(() => setLanguage(was));

describe('how each hand does, on one line (ft_1_26.AC5)', () => {
  it('leaves out a hand with no notes and the time without a play in Tempo', () => {
    setLanguage('en');
    expect(handsLine({ right: { right: 95, onTime: null } })).toBe('Right first time: RH 95%');
    expect(handsLine({ right: { right: 95, onTime: 80 }, left: { right: 35, onTime: 50 } })).toBe('Right first time: RH 95%, LH 35%   On time: RH 80%, LH 50%');
    expect(handsLine({})).toBe('');
  });

  for (const lang of ['en', 'et'] as const) {
    it(`fits the page with every number at its widest in ${lang}`, () => {
      setLanguage(lang);
      const { left, right } = registerLayout(320, 180);
      const full = { right: 100, onTime: 100 };
      expect(sharpMeasure(handsLine({ right: full, left: full })) * SMALLEST_BUTTON_SCALE).toBeLessThanOrEqual(right.x + right.w - left.x);
    });
  }
});
