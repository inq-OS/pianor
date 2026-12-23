// Covers d088 (a long player name on the toolbar).
import { describe, expect, it } from 'vitest';
import { CUT_MARK, TITLE_SCALES, clipToWidth, fitToWidth, plateLabel, titleLines, wholeIfCut, wrapToWidth } from './clip';

/** Every letter and the ellipsis 5 art pixels wide with a 1-pixel gap: like the pixel font's capitals. */
const measure = (text: string) => Math.max(0, Array.from(text).reduce((w) => w + 5 + 1, 0) - 1);

describe('clipToWidth', () => {
  it('leaves a text that fits as it is', () => {
    expect(clipToWidth('TUVI', 23, measure)).toBe('TUVI');
  });

  it('cuts a text that is too wide and ends it with an ellipsis, never a full stop that reads as a whole title, still no wider than the room', () => {
    const name = 'A'.repeat(40);
    const clipped = clipToWidth(name, 72, measure);
    expect(clipped.endsWith(CUT_MARK)).toBe(true);
    expect(CUT_MARK).toBe('…');
    expect(measure(clipped)).toBeLessThanOrEqual(72);
    expect(measure(clipToWidth(name, 72, measure).slice(0, -1) + `A${CUT_MARK}`)).toBeGreaterThan(72); // as many letters as fit
  });

  it('cuts at whole letters, never in the middle of one written with two code units', () => {
    expect(clipToWidth('😀😀😀😀😀', 17, measure)).toBe('😀😀…');
  });

  it('puts the ellipsis on the last letter, never after a space', () => {
    const cut = clipToWidth('AB CDEF', measure('AB C…') - 1, measure);
    expect(cut).toBe('AB…');
  });

  it('gives an empty text when not even one letter and the ellipsis fit', () => {
    expect(clipToWidth('TUVI', 3, measure)).toBe('');
  });

  it('gives a cut text its whole words as a tooltip, and a whole one none', () => {
    expect(wholeIfCut('Twinkle Twinkle Littl…', 'Twinkle Twinkle Little Star')).toEqual({ tooltip: 'Twinkle Twinkle Little Star' });
    expect(wholeIfCut('Little Steps', 'Little Steps')).toEqual({});
  });
});

describe('wrapToWidth', () => {
  it('breaks a text at spaces into lines no wider than the room, by whatever measure it is given', () => {
    expect(wrapToWidth('AB CD EF', measure(`AB CD`), measure)).toEqual(['AB CD', 'EF']);
    expect(wrapToWidth('AB CD EF', 1000, measure)).toEqual(['AB CD EF']);
  });

  it('keeps a word wider than the room whole on its own line, and starts a new line at every line break', () => {
    expect(wrapToWidth('ABCDEFGH IJ', measure('ABC'), measure)).toEqual(['ABCDEFGH', 'IJ']);
    expect(wrapToWidth('AB\nCD', 1000, measure)).toEqual(['AB', 'CD']);
  });
});

describe('fitToWidth', () => {
  it('takes the first text that fits on one line', () => {
    expect(fitToWidth(['ABCDEF', 'ABC'], measure('ABCD'), measure)).toBe('ABC');
  });

  it('cuts the last one short with three dots when none fits, and gives nothing when not even a letter does', () => {
    const cut = fitToWidth(['ABCDEFGH'], measure('ABC...'), measure);
    expect(cut).toBe('ABC...');
    expect(fitToWidth(['ABCDEFGH'], 2, measure)).toBe('');
  });
});

describe('a book number on a card (ft_1_12.AC14)', () => {
  const measure = (text: string) => text.length;
  it('keeps an opus and a number with their figures when the title breaks', () => {
    expect(titleLines('Beyer, Op. 101 No. 5', 9, measure, { height: 20, cap: 7, line: 9 }, [0.6]).lines).toEqual(['Beyer,', 'Op. 101 No. 5']);
  });
  it('breaks inside them only where the lines would not fit', () => {
    expect(titleLines('Beyer, Op. 101 No. 5', 7, measure, { height: 20, cap: 7, line: 9 }, [0.6]).lines).toEqual(['Beyer, Op.', '101 No. 5']);
  });
});

describe('plateLabel (d338: a sharp label on a button plate)', () => {
  it('keeps a label that fits as it is, wrapped on as many rows as the plate has', () => {
    expect(plateLabel('AB CD', measure('AB CD'), 1, measure, 0.75)).toEqual({ text: 'AB CD', scale: 1 });
    expect(plateLabel('AB CD', measure('AB'), 2, measure, 0.75)).toEqual({ text: 'AB CD', scale: 1 });
  });

  it('never cuts a label it shrank to just fit, whatever the widths round to', () => {
    for (let width = 30; width < 60; width++) for (const text of ['Be 1-3', 'Be 9-10', 'Li-Lo']) {
      const wide = (t: string) => t.length * 9.6;
      const fit = plateLabel(text, width, 1, wide, 0.4);
      expect([fit.text, wide(text) * fit.scale <= width + 0.001], `${text} on ${width}`).toEqual([text, true]);
    }
  });

  it('shrinks onto one line a label that would wrap past the plate\'s rows, never spilling out of it', () => {
    const room = measure('ABCDEFGH');
    const fit = plateLabel('ABCD EFGHI', room, 1, measure, 0.75);
    expect(fit.text).toBe('ABCD EFGHI');
    expect(fit.scale).toBeLessThan(1);
    expect(measure(fit.text) * fit.scale).toBeLessThanOrEqual(room);
  });

  it('shrinks a single word wider than the plate, which a wrap cannot break', () => {
    const fit = plateLabel('ABCDEFGHI', measure('ABCDEFGH'), 2, measure, 0.75);
    expect(fit.scale).toBeLessThan(1);
    expect(measure(fit.text) * fit.scale).toBeLessThanOrEqual(measure('ABCDEFGH'));
  });

  it('shrinks no further than the smallest scale, and cuts the rest with the ellipsis', () => {
    const room = measure('ABCD');
    const fit = plateLabel('ABCDEFGHIJKL', room, 1, measure, 0.75);
    expect(fit.scale).toBe(0.75);
    expect(fit.text.endsWith(CUT_MARK)).toBe(true);
    expect(measure(fit.text) * fit.scale).toBeLessThanOrEqual(room);
  });

  it('never cuts a label to nothing: one too short to cut (a lone ? on a small square) stays whole at the smallest scale', () => {
    expect(plateLabel('?', 3, 1, measure, 0.75)).toEqual({ text: '?', scale: 0.75 });
    expect(plateLabel('AB', 4, 1, measure, 0.75)).toEqual({ text: 'AB', scale: 0.75 });
  });

  it('leaves a label written on two lines on purpose as it is', () => {
    expect(plateLabel('AB\nCD', measure('AB'), 1, measure, 0.75)).toEqual({ text: 'AB\nCD', scale: 1 });
  });
});

describe('titleLines (ft_1_12.AC14: a title fits its field on one line or two smaller ones)', () => {
  /** A field as the book's: 17 high for letters 7 high on lines 11 apart. */
  const field = { height: 17, cap: 7, line: 11 };
  /** Three small sizes, to see the largest that fits taken (the book itself has one, `TITLE_SCALES`). */
  const scales = [0.8, 0.7, 0.6];

  it('ft_1_12.AC14 keeps a title that fits at full size on one full-size line', () => {
    expect(titleLines('PEBBLE HOP', 100, measure, field)).toEqual({ lines: ['PEBBLE HOP'], scale: 1 });
  });

  it('ft_1_12.AC14 the book writes titles at two sizes only: full, or its one small size', () => {
    expect(TITLE_SCALES).toHaveLength(1);
    expect(titleLines('ROW ROW ROW YOUR BO', 100, measure, field).scale).toBe(TITLE_SCALES[0]);
  });

  it('ft_1_12.AC14 writes a title too long for one line smaller, on two lines at the largest scale where it fits', () => {
    // 27 letters: 161 wide, over 100; at 0.8 the room is 125, so it wraps onto two lines 14.4 high
    const fit = titleLines('TWINKLE TWINKLE LITTLE STAR', 100, measure, field, scales);
    expect(fit.scale).toBe(0.8);
    expect(fit.lines).toEqual(['TWINKLE TWINKLE', 'LITTLE STAR']);
    for (const line of fit.lines) expect(measure(line) * fit.scale).toBeLessThanOrEqual(100);
  });

  it('ft_1_12.AC14 breaks two lines where they come out most even, never leaving one short word alone', () => {
    const fit = titleLines('LA CANDEUR OP 100 NO 1', 60, measure, field);
    expect(fit.lines).toEqual(['LA CANDEUR', 'OP 100 NO 1']);
    for (const line of fit.lines) expect(measure(line) * fit.scale).toBeLessThanOrEqual(100);
  });

  it('ft_1_12.AC14 takes a smaller scale for two lines in a lower field (one with the composer under it)', () => {
    // 35 letters, 209 wide: two lines 14.4 high at 0.8 and 12.6 at 0.7 are too high for 12; 10.8 at 0.6 fit
    const fit = titleLines('TWINKLE TWINKLE LITTLE STAR UP HIGH', 100, measure, { ...field, height: 12 }, scales);
    expect(fit.scale).toBe(0.6);
    expect(fit.lines).toHaveLength(2);
  });

  it('ft_1_12.AC14 takes one smaller line when the title fits on one at a smaller scale', () => {
    // 19 letters, 113 wide: one line at 0.8 (room 125)
    expect(titleLines('ROW ROW ROW YOUR BO', 100, measure, field, scales)).toEqual({ lines: ['ROW ROW ROW YOUR BO'], scale: 0.8 });
  });

  it('ft_1_12.AC14 cuts the second line with an ellipsis at the smallest scale when two lines are not enough, never wider than the field', () => {
    const title = 'TWO PART INVENTION NO 8 IN F MAJOR BWV 779 FROM THE CLAVIERBUECHLEIN';
    const fit = titleLines(title, 100, measure, field);
    expect(fit.scale).toBe(TITLE_SCALES[TITLE_SCALES.length - 1]);
    expect(fit.lines).toHaveLength(2);
    expect(fit.lines[1]!.endsWith(CUT_MARK)).toBe(true);
    for (const line of fit.lines) expect(measure(line) * fit.scale).toBeLessThanOrEqual(100);
    expect(title.startsWith(fit.lines[0]!)).toBe(true);
  });

  it('ft_1_12.AC14 cuts one word wider than the field on its own line', () => {
    const fit = titleLines('A'.repeat(60), 100, measure, field);
    expect(fit.lines).toHaveLength(1);
    expect(fit.lines[0]!.endsWith(CUT_MARK)).toBe(true);
    expect(measure(fit.lines[0]!) * fit.scale).toBeLessThanOrEqual(100);
  });
});
