// Covers ft_1_87.AC3: the glow the page shows.
import { describe, expect, it } from 'vitest';
import { EMBER_RULES } from '../../../core/ember';
import { inkCount, toRgba, type Bitmap } from './bitmap';
import { EMBER_PICTURES } from './emberArt';

/** The light a picture gives: the brightness of all its pixels together. */
const light = (picture: Bitmap) => toRgba(picture).reduce((sum, v, i) => (i % 4 === 3 ? sum : sum + v), 0);

describe('the ember\'s pictures (ft_1_87)', () => {
  it('ft_1_87.AC3 there is one for each glow, all of one size, each giving clearly more light than the one before', () => {
    expect(EMBER_PICTURES).toHaveLength(EMBER_RULES.glow.most + 1);
    EMBER_PICTURES.slice(1).forEach((picture, i) => {
      const dimmer = EMBER_PICTURES[i]!;
      expect([picture.width, picture.height]).toEqual([dimmer.width, dimmer.height]);
      expect(light(picture)).toBeGreaterThan(light(dimmer) * 1.12);
      expect(inkCount(picture)).toBeGreaterThanOrEqual(inkCount(dimmer));
    });
  });
});
