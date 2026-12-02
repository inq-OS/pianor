import { describe, expect, it } from 'vitest';
import { lchOf } from './lab';
import { PARCHMENT_SCROLL_PALETTE, paintParchmentScroll, parchmentScrollFrame } from './parchmentScroll';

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
      const painted = paintParchmentScroll(w, h, undefined, 300), frame = parchmentScrollFrame(w, h, 300);
      expect(frame.box).toEqual(painted.box);
      expect(frame.size).toEqual({ w: painted.picture.width, h: painted.picture.height });
    }
  });

  it('shrinks its roll and curl to keep to the rows it is given', () => {
    const free = paintParchmentScroll(160, 154).picture.height, kept = paintParchmentScroll(160, 154, undefined, 330).picture.height;
    expect(free).toBeGreaterThan(330);
    expect(kept).toBeLessThanOrEqual(330);
  });

  it('throws its shadow to the lower left, never to the right', () => {
    const { picture } = paintParchmentScroll(146, 150);
    const shadow = PARCHMENT_SCROLL_PALETTE.indexOf(0x1c1850);
    let left = 0, right = 0;
    picture.pixels.forEach((p, i) => {
      if (p !== shadow) return;
      if (i % picture.width < picture.width / 2) left++;
      else right++;
    });
    expect(left).toBeGreaterThan(right * 2);
  });
});
