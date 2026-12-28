import { describe, expect, it } from 'vitest';
import { ailmentPictureSchema } from '../../../core/ailment/ailment';
import { ailmentPicture, ailmentThought, THOUGHT_SIZE } from './ailmentArt';
import { AILMENT_PICTURE, PAINTED_AILMENTS } from './paint/ailmentPictures';
import type { RgbaArt } from './PixelObjects';

const same = (a: RgbaArt, b: RgbaArt) => a.rgba.every((v, i) => v === b.rgba[i]);
const brightness = ({ rgba }: RgbaArt) => {
  let sum = 0, n = 0;
  for (let i = 0; i < rgba.length; i += 4) if (rgba[i + 3]! > 0) { sum += rgba[i]! + rgba[i + 1]! + rgba[i + 2]!; n++; }
  return sum / n;
};
/** How much of a picture no longer looks the same once it is well, 0 to 1. */
const changed = (a: RgbaArt, b: RgbaArt) => {
  let n = 0;
  for (let i = 0; i < a.rgba.length; i += 4) if ([0, 1, 2].some((c) => Math.abs(a.rgba[i + c]! - b.rgba[i + c]!) > 16)) n++;
  return n / (a.width * a.height);
};

describe('ft_1_73: the pictures of what ails a character', () => {
  it('has one for everything a character may be unwell with', () => {
    expect(PAINTED_AILMENTS).toEqual(expect.arrayContaining([...ailmentPictureSchema.options]));
  });

  it.each(PAINTED_AILMENTS)('%s is told from itself made well, at the size a panel leaves it', (id) => {
    const ill = ailmentPicture(id), well = ailmentPicture(id, true);
    for (const art of [ill, well]) expect([art.width, art.height]).toEqual([AILMENT_PICTURE.w, AILMENT_PICTURE.h]);
    expect(changed(ill, well)).toBeGreaterThan(0.05);
  });

  it('no two are the same picture', () => {
    const all = PAINTED_AILMENTS.flatMap((id) => [ailmentPicture(id), ailmentPicture(id, true)]);
    all.forEach((a, i) => { for (const b of all.slice(i + 1)) expect(same(a, b)).toBe(false); });
  });

  it('a thought is softer at night than by day, and still brighter than half of it', () => {
    for (const id of ailmentPictureSchema.options) {
      const day = ailmentThought(id, false, 'day'), night = ailmentThought(id, false, 'night');
      expect([day.width, day.height]).toEqual([THOUGHT_SIZE.w, THOUGHT_SIZE.h]);
      expect(brightness(night)).toBeLessThan(brightness(day) * 0.85);
      expect(brightness(night)).toBeGreaterThan(brightness(day) * 0.5);
    }
  });
});
