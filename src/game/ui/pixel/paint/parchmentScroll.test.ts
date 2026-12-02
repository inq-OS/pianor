import { describe, expect, it } from 'vitest';
import { lchOf } from './lab';
import { PARCHMENT_SHADOW, paintParchmentScroll, parchmentScrollFrame } from './parchmentScroll';

describe('the parchment scroll every menu is written on', () => {
  const sizes = [[146, 150], [160, 154], [320, 154], [120, 90], [176, 260]] as const;

  it.each(sizes)('lays a %i x %i box wholly on pale paper, where ink reads', (w, h) => {
    const { picture, box, palette } = paintParchmentScroll(w, h);
    expect(box.x).toBeGreaterThan(0);
    expect(box.y).toBeGreaterThan(0);
    expect(box.x + box.w).toBeLessThan(picture.width);
    expect(box.y + box.h).toBeLessThan(picture.height);
    let dim = 0;
    for (let y = box.y; y < box.y + box.h; y++) for (let x = box.x; x < box.x + box.w; x++) {
      const index = picture.pixels[y * picture.width + x]!;
      expect(index, `(${x}, ${y}) is not paper`).toBeGreaterThan(0);
      if (lchOf(palette[index]!).l < 70) dim++;
    }
    // the odd stroke of ink at an edge, never a dark patch
    expect(dim / (box.w * box.h)).toBeLessThan(0.01);
  });

  it('says where the box lies and how large the picture is, as it paints it', () => {
    for (const [w, h] of sizes) {
      const painted = paintParchmentScroll(w, h, undefined, { above: 70, below: 90 }), frame = parchmentScrollFrame(w, h, { above: 70, below: 90 });
      expect(frame.box).toEqual(painted.box);
      expect(frame.size).toEqual({ w: painted.picture.width, h: painted.picture.height });
    }
  });

  it('shrinks its roll and curl to keep to the rows it is given over and under its box', () => {
    const free = paintParchmentScroll(160, 154), kept = paintParchmentScroll(160, 154, undefined, { above: 60, below: 90 });
    expect(free.box.y).toBeGreaterThan(60);
    expect(free.picture.height - free.box.y - free.box.h).toBeGreaterThan(90);
    expect(kept.box.y).toBeLessThanOrEqual(60);
    expect(kept.picture.height - kept.box.y - kept.box.h).toBeLessThanOrEqual(90);
  });

  it('throws its shadow to the lower left, never to the right', () => {
    const { shadow: picture } = paintParchmentScroll(146, 150);
    let left = 0, right = 0;
    picture.pixels.forEach((p, i) => {
      if (p === 0) return;
      if (i % picture.width < picture.width / 2) left++;
      else right++;
    });
    expect(left).toBeGreaterThan(right * 2);
  });

  it('lays its shadow apart from the scroll, never under the paper, so the scenery shows dimly through it', () => {
    const { picture, shadow } = paintParchmentScroll(160, 154);
    let shade = 0;
    shadow.pixels.forEach((p, i) => {
      if (!p) return;
      shade++;
      expect(picture.pixels[i]).toBe(0);
    });
    expect(shade).toBeGreaterThan(1000);
    expect(PARCHMENT_SHADOW.alpha).toBeGreaterThan(0.5);
    expect(PARCHMENT_SHADOW.alpha).toBeLessThan(1);
  });
});
