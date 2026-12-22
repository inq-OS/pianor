// Covers d288 and d338: the application layer's words in the shipped clear font, laid out in the pixel font's rows.
import { describe, expect, it } from 'vitest';
import { inSharpFont, SHARP_FONT, sharpFontSize, sharpLineWidth, sharpMetrics, sharpRuns, sharpRunWidth } from './sharpText';

/** A pixel symbol 7 wide, as a glyph of the pixel font with its gap. */
const symbols = (run: string) => Array.from(run).length * 7;

describe('the sharp text (d338)', () => {
  it('has capitals as tall as the pixel font asks: the font size from the cap height of JetBrains Mono', () => {
    expect(sharpFontSize(7) * SHARP_FONT.capHeight).toBeCloseTo(7, 9);
    expect(sharpFontSize(14)).toBeCloseTo(2 * sharpFontSize(7), 9);
  });

  it('measures a word by its letters: every letter of the monospaced font is as wide, rounded up to a whole art pixel', () => {
    const one = sharpFontSize(7) * SHARP_FONT.advance;
    expect(sharpRunWidth('', 7)).toBe(0);
    expect(sharpRunWidth('i', 7)).toBe(Math.ceil(one));
    expect(sharpRunWidth('Settings', 7)).toBe(Math.ceil(8 * one));
    // an Estonian letter with its mark is one letter, whether typed as one or as a letter and its mark
    expect(sharpRunWidth('õäöüšž', 7)).toBe(sharpRunWidth('abcdef', 7));
    expect(sharpRunWidth('õ', 7)).toBe(sharpRunWidth('õ', 7));
  });

  it('has every Estonian letter and the plain marks of a sentence, but none of the pixel font\'s music and judging symbols', () => {
    for (const ch of 'AZaz09õäöüšžÕÄÖÜŠŽ.,:;!?()°½…–—\'"#&') expect(inSharpFont(ch), ch).toBe(true);
    for (const ch of '♭♯✓✗▲▼◀▶↻→⇧♩♪≥\u{1D15E}') expect(inSharpFont(ch), ch).toBe(false);
  });

  it('cuts a text into runs of letters and runs of symbols, in order, so a symbol keeps its pixel glyph inside a sharp line', () => {
    expect(sharpRuns('')).toEqual([]);
    expect(sharpRuns('C major')).toEqual([{ text: 'C major', sharp: true }]);
    expect(sharpRuns('G♭ major')).toEqual([{ text: 'G', sharp: true }, { text: '♭', sharp: false }, { text: ' major', sharp: true }]);
    expect(sharpRuns('E✓ F✗')).toEqual([{ text: 'E', sharp: true }, { text: '✓', sharp: false }, { text: ' F', sharp: true }, { text: '✗', sharp: false }]);
    expect(sharpRuns('♭♭')).toEqual([{ text: '♭♭', sharp: false }]);
  });

  it('keeps a half note one symbol (the tempo of a piece in 2/2), and composes a letter with its mark', () => {
    expect(sharpRuns('\u{1D15E}84')).toEqual([{ text: '\u{1D15E}', sharp: false }, { text: '84', sharp: true }]);
    expect(sharpRuns('o\u0303')).toEqual([{ text: 'õ', sharp: true }]);
  });

  it('measures a line of runs: the letters, the symbols by their pixel width, a pixel between two runs', () => {
    expect(sharpLineWidth('C major', 7, symbols)).toBe(sharpRunWidth('C major', 7));
    expect(sharpLineWidth('G♭ major', 7, symbols)).toBe(sharpRunWidth('G', 7) + 1 + 7 + 1 + sharpRunWidth(' major', 7));
    expect(sharpLineWidth('', 7, symbols)).toBe(0);
  });

  it('lays its lines on the pixel font\'s rows: capitals 7 tall from the top, lines 11 apart, room above for a capital\'s mark and below for a tail', () => {
    const m = sharpMetrics(7, 11);
    // whole art pixels, so a line's baseline is on the grid
    for (const v of [m.ascent, m.descent, m.capTop]) expect(Number.isInteger(v)).toBe(true);
    expect(m.ascent - m.capTop).toBe(7);
    expect(m.ascent).toBeGreaterThanOrEqual(SHARP_FONT.ascent * m.fontSize);
    expect(m.descent).toBeGreaterThanOrEqual(SHARP_FONT.descent * m.fontSize);
    expect(m.fontSize).toBeCloseTo(sharpFontSize(7), 9);
  });
});
