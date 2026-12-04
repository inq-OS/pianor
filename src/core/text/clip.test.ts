// Covers d088 (a long player name on the toolbar).
import { describe, expect, it } from 'vitest';
import { CUT_MARK, clipToWidth, fitToWidth, plateLabel, wholeIfCut, wrapToWidth } from './clip';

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

describe('plateLabel (d338: a sharp label on a button plate)', () => {
  it('keeps a label that fits as it is, wrapped on as many rows as the plate has', () => {
    expect(plateLabel('AB CD', measure('AB CD'), 1, measure, 0.75)).toEqual({ text: 'AB CD', scale: 1 });
    expect(plateLabel('AB CD', measure('AB'), 2, measure, 0.75)).toEqual({ text: 'AB CD', scale: 1 });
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
