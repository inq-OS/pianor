import { describe, expect, it } from 'vitest';
import { inSharpFont } from '../../../core/text/sharpText';
import { MARK } from '../../../core/text/marks';
import { CAP_HEIGHT, glyphFor } from '../pixel/font';
import { C } from '../pixel/palette';
import { SHARP_MARKS, sharpMark } from './markShapes';
import { partBounds, shapeColours } from './shapes';

describe('the marks of play in a sharp line (d312, d338)', () => {
  it('every mark the shipped font lacks has a sharp shape: the ✓ ✗ ▲ ↻ of the chips and lines are never pixel glyphs', () => {
    const marks = Object.values(MARK).flatMap((m) => Array.from(m)).filter((ch) => !inSharpFont(ch));
    expect(marks.length).toBeGreaterThan(8);
    for (const ch of marks) expect(sharpMark(ch), ch).not.toBeNull();
    for (const ch of ['♭', '♯', '♪', '\u{1D15E}', '·']) expect(sharpMark(ch), ch).not.toBeNull();
  });

  it('each lies in its pixel glyph\'s box, so a line keeps its width, and is drawn in one colour the text maps', () => {
    for (const ch of SHARP_MARKS) {
      const shape = sharpMark(ch)!;
      expect([shape.width, shape.height], ch).toEqual([glyphFor(ch).width, CAP_HEIGHT]);
      expect([...shapeColours(shape)], ch).toEqual([C.white]);
      for (const part of shape.parts) {
        const b = partBounds(part);
        expect(b.left, ch).toBeGreaterThanOrEqual(-0.05);
        expect(b.top, ch).toBeGreaterThanOrEqual(-0.05);
        expect(b.right, ch).toBeLessThanOrEqual(shape.width + 0.05);
        expect(b.bottom, ch).toBeLessThanOrEqual(shape.height + 0.05);
      }
    }
  });

  it('a character with no sharp mark has none: the line keeps its pixel glyph', () => {
    expect(sharpMark('⇧')).toBeNull();
    expect(sharpMark('A')).toBeNull();
  });
});
