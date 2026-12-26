// Covers ft_1_61.AC19 (the page of key stickers).
import { describe, expect, it } from 'vitest';
import { COLOUR_SETS, LETTERS, noteColour } from '../young/colours';
import { STICKER_SHEET, stickerLetters, stickerSheet } from './stickerSheet';

const words = { title: 'Key stickers', size: 'Print at 100 % <now>', where: 'C is left of two black keys' };
const count = (text: string, part: string) => text.split(part).length - 1;

describe('the page of key stickers (ft_1_61 rule 15)', () => {
  it('ft_1_61.AC19 holds a sticker for each white key of a 61-key piano', () => {
    expect(stickerLetters()).toHaveLength(36);
    expect(stickerLetters().at(-1)).toBe('C');
    expect(count(stickerSheet({ set: 'classroom', letters: 'B', language: 'en' }, words), 'class="sticker"')).toBe(36);
  });

  it('ft_1_61.AC19 paints each letter in the colour its bubble has, in both sets', () => {
    for (const set of COLOUR_SETS) {
      const page = stickerSheet({ set, letters: 'B', language: 'en' }, words);
      for (const letter of LETTERS) {
        const fill = `#${noteColour(letter, set).fill.toString(16).padStart(6, '0')}`;
        // each octave's sticker and the one on the drawn keys; the C once more for the piano's last key
        expect(count(page, `fill="${fill}"`), `${set} ${letter}`).toBe(letter === 'C' ? 7 : 6);
      }
    }
  });

  it('ft_1_61.AC19 leaves the letters out where the teacher switched them off', () => {
    expect(stickerSheet({ set: 'blind', letters: 'B', language: 'en' }, words)).toContain('>G</text>');
    // a player who reads H gets an H on the sticker of the B key (d087)
    const german = stickerSheet({ set: 'classroom', letters: 'H', language: 'et' }, words);
    expect(count(german, '>H</text>')).toBe(6);
    expect(german).not.toContain('>B</text>');
    expect(stickerSheet({ set: 'blind', letters: null, language: 'en' }, words)).not.toContain('</text>');
  });

  it('ft_1_61.AC19 is measured in millimetres and fits an A4 page; its words cannot break the page', () => {
    const page = stickerSheet({ set: 'classroom', letters: 'B', language: 'et' }, words);
    expect(page).toContain(`width="${LETTERS.length * STICKER_SHEET.sticker + 1}mm"`);
    expect(page).toContain(`width="${STICKER_SHEET.ruler + 1}mm"`);
    expect(LETTERS.length * STICKER_SHEET.sticker).toBeLessThanOrEqual(STICKER_SHEET.width);
    // the heading, two lines of words, the ruler, the drawn octave and six rows, inside 297 mm less the margins
    expect(10 + 4 * 6 + 5 + 10 + STICKER_SHEET.key.height + (STICKER_SHEET.octaves + 1) * STICKER_SHEET.sticker).toBeLessThan(297 - 24);
    expect(page).toContain('100 % &lt;now&gt;');
    expect(page).toContain('<html lang="et">');
  });
});
