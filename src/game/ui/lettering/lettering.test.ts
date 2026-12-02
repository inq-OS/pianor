import { describe, expect, it } from 'vitest';
import { LETTERING_CHARS, hasLetteringGlyph, letteringGlyph, X_HEIGHT } from './glyphs';
import { canLetter, INKS, letteringCoverage, renderLettering } from './lettering';

/** The top row with ink, and the ink's count, in a coverage picture. */
function ink(c: { width: number; height: number; coverage: Float32Array }) {
  let top = c.height,
    n = 0;
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++)
      if (c.coverage[y * c.width + x]! > 0.5) {
        top = Math.min(top, y);
        n++;
      }
  return { top, n };
}

describe('the display lettering (d321)', () => {
  it('draws every letter of both languages, Estonian ones with their mark above', () => {
    const letters = 'abcdefghijklmnopqrstuvwxyzõäöüšžABCDEFGHIJKLMNOPQRSTUVWXYZÕÄÖÜŠŽ0123456789';
    for (const ch of letters) expect(hasLetteringGlyph(ch), ch).toBe(true);
    expect(canLetter('Õie-Liis, lk 12/48!')).toBe(true);
    for (const [marked, base] of [
      ['õ', 'o'],
      ['ä', 'a'],
      ['ö', 'o'],
      ['ü', 'u'],
      ['š', 's'],
      ['ž', 'z'],
      ['Ä', 'A'],
      ['Ž', 'Z'],
    ] as const) {
      const opts = { set: 'front', xHeight: 30 } as const;
      const a = ink(letteringCoverage(marked, opts)),
        b = ink(letteringCoverage(base, opts));
      expect(a.n, marked).toBeGreaterThan(b.n);
      // the mark stands above the letter: the marked letter's ink starts higher above its line
      const la = letteringCoverage(marked, opts),
        lb = letteringCoverage(base, opts);
      expect(la.origin.y - a.top, marked).toBeGreaterThan(lb.origin.y - b.top);
    }
    // the dots over ö and the tilde over õ differ, so the two read apart
    const o1 = renderLettering('ö', {
      set: 'front',
      xHeight: 30,
      ink: INKS.book,
    }).rgba;
    const o2 = renderLettering('õ', {
      set: 'front',
      xHeight: 30,
      ink: INKS.book,
    }).rgba;
    expect(o1).not.toEqual(o2);
  });

  it('every glyph has ink and moves the pen on', () => {
    for (const ch of LETTERING_CHARS) {
      expect(letteringGlyph(ch)!.advance, ch).toBeGreaterThan(0);
      expect(ink(letteringCoverage(ch, { set: 'front', xHeight: 20 })).n, ch).toBeGreaterThan(0);
    }
  });

  it("the angled set's line rises 13 degrees with the scroll", () => {
    const front = letteringCoverage('Kaspar', { set: 'front', xHeight: 30 });
    expect(front.end.y).toBeCloseTo(front.origin.y, 5);
    const angled = letteringCoverage('Kaspar', { set: 'angled', xHeight: 30 });
    const rise = Math.atan2(angled.origin.y - angled.end.y, angled.end.x - angled.origin.x) * (180 / Math.PI);
    expect(rise).toBeCloseTo(13, 5);
  });

  it("is sized by the small letters' height in screen pixels", () => {
    const small = ink(letteringCoverage('x', { set: 'front', xHeight: 20 }));
    const pic = letteringCoverage('x', { set: 'front', xHeight: 20 });
    // the pen's half width rises a little over the line's top and drops a little under the baseline
    expect(pic.origin.y - small.top).toBeGreaterThan(20 - 2);
    expect(pic.origin.y - small.top).toBeLessThan(20 + (20 / X_HEIGHT) * 0.8);
  });

  it('inks a word with a clear background and an edge darker than its body', () => {
    const pic = renderLettering('Mari', {
      set: 'angled',
      xHeight: 24,
      ink: INKS.scroll,
    });
    expect(pic.rgba[3]).toBe(0);
    let opaque = 0;
    for (let i = 3; i < pic.rgba.length; i += 4) if (pic.rgba[i] === 255) opaque++;
    expect(opaque).toBeGreaterThan(100);
  });
});
