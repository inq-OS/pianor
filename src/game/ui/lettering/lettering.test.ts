import { describe, expect, it } from 'vitest';
import { PARCHMENT_SCROLL_TURN } from '../pixel/paint/parchmentScroll';
import { LETTERING_CHARS, hasLetteringGlyph, letteringGlyph, X_HEIGHT } from './glyphs';
import { canLetter, INKS, letteringAdvance, letteringCoverage, renderLettering, SETS as SET_STYLES, SMALL_CAPS, type LetteringSet } from './lettering';

const SETS_PENS = { front: SET_STYLES.front.pen, angled: SET_STYLES.angled.pen } as const;

const SETS: readonly LetteringSet[] = ['front', 'angled'];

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

/** How many separate blots of ink (4-connected, a few pixels or more) lie in the rows `from` to `to`. */
function blots(c: { width: number; height: number; coverage: Float32Array }, from: number, to: number): number {
  const seen = new Uint8Array(c.width * c.height);
  const inked = (x: number, y: number) => x >= 0 && x < c.width && y >= from && y <= to && c.coverage[y * c.width + x]! > 0.5;
  let n = 0;
  for (let y = from; y <= to; y++)
    for (let x = 0; x < c.width; x++) {
      if (!inked(x, y) || seen[y * c.width + x]) continue;
      let size = 0;
      const stack: [number, number][] = [[x, y]];
      seen[y * c.width + x] = 1;
      while (stack.length > 0) {
        const [px, py] = stack.pop()!;
        size++;
        for (const [qx, qy] of [[px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]] as const)
          if (inked(qx, qy) && !seen[qy * c.width + qx]) {
            seen[qy * c.width + qx] = 1;
            stack.push([qx, qy]);
          }
      }
      if (size >= 4) n++;
    }
  return n;
}

/** The left edge of the ink in each row that has ink, top to bottom. */
function leftEdges(c: { width: number; height: number; coverage: Float32Array }): number[] {
  const rows: number[] = [];
  for (let y = 0; y < c.height; y++) {
    let x = 0;
    while (x < c.width && c.coverage[y * c.width + x]! < 0.5) x++;
    if (x < c.width) rows.push(x);
  }
  return rows;
}

describe('the display lettering (d321)', () => {
  it('draws every letter of both languages in both sets, Estonian ones with their mark above', () => {
    const letters = 'abcdefghijklmnopqrstuvwxyzõäöüšžABCDEFGHIJKLMNOPQRSTUVWXYZÕÄÖÜŠŽ0123456789';
    for (const ch of letters) expect(hasLetteringGlyph(ch), ch).toBe(true);
    expect(canLetter('Õie-Liis, lk 12/48!')).toBe(true);
    const pairs = [
      ['õ', 'o'],
      ['ä', 'a'],
      ['ö', 'o'],
      ['ü', 'u'],
      ['š', 's'],
      ['ž', 'z'],
      ['Ä', 'A'],
      ['Ž', 'Z'],
    ] as const;
    for (const set of SETS)
      for (const [marked, base] of pairs) {
        const opts = { set, xHeight: 30 } as const;
        const la = letteringCoverage(marked, opts),
          lb = letteringCoverage(base, opts);
        const a = ink(la),
          b = ink(lb);
        expect(a.n, `${set} ${marked}`).toBeGreaterThan(b.n);
        // the mark stands above the letter: the marked letter's ink starts higher above its line
        expect(la.origin.y - a.top, `${set} ${marked}`).toBeGreaterThan(lb.origin.y - b.top);
      }
    // the dots over ö and the tilde over õ differ, so the two read apart
    const o1 = renderLettering('ö', { set: 'front', xHeight: 30, ink: INKS.book }).rgba;
    const o2 = renderLettering('õ', { set: 'front', xHeight: 30, ink: INKS.book }).rgba;
    expect(o1).not.toEqual(o2);
  });

  it('the two dots of ä ö ü and their capitals stay apart by more than the pen is wide, in both sets, and stand as two blots', () => {
    for (const set of SETS) {
      const { hand, pen } = { hand: set === 'front' ? 'uncial' : 'italic', pen: SETS_PENS[set] } as const;
      for (const ch of ['ä', 'ö', 'ü', 'Ä', 'Ö', 'Ü']) {
        const strokes = letteringGlyph(ch, hand)!.strokes;
        const [left, right] = strokes.slice(-2).map((st) => {
          const xs = st.pts.map(([x]) => x);
          // the pen's own reach round the dot's path: half its nib, as thin as the dot's stroke writes it
          const reach = (pen.width * (st.weight ?? 1)) / 2;
          return { from: Math.min(...xs) - reach, to: Math.max(...xs) + reach };
        }) as [{ from: number; to: number }, { from: number; to: number }];
        expect(right.from - left.to, `${set} ${ch}`).toBeGreaterThan(pen.width);
        // painted at a name's size, the band over the letter holds two separate blots, not one stroke
        const c = letteringCoverage(ch, { set, xHeight: 24 });
        const top = ink(c).top;
        expect(blots(c, top, top + Math.ceil((24 / X_HEIGHT) * 0.9)), `${set} ${ch}`).toBe(2);
      }
    }
  });

  it('every glyph has ink in both sets and moves the pen on', () => {
    for (const ch of LETTERING_CHARS) {
      for (const hand of ['italic', 'uncial'] as const) expect(letteringGlyph(ch, hand)!.advance, `${hand} ${ch}`).toBeGreaterThan(0);
      for (const set of SETS) expect(ink(letteringCoverage(ch, { set, xHeight: 20 })).n, `${set} ${ch}`).toBeGreaterThan(0);
    }
  });

  it("the angled set's line rises with the scroll's lines", () => {
    const front = letteringCoverage('Kaspar', { set: 'front', xHeight: 30 });
    expect(front.end.y).toBeCloseTo(front.origin.y, 5);
    const angled = letteringCoverage('Kaspar', { set: 'angled', xHeight: 30 });
    const rise = Math.atan2(angled.origin.y - angled.end.y, angled.end.x - angled.origin.x) * (180 / Math.PI);
    expect(rise).toBeCloseTo(PARCHMENT_SCROLL_TURN, 5);
  });

  it("the angled set's stems lean right on the screen, the front set's stand upright", () => {
    const front = leftEdges(letteringCoverage('l', { set: 'front', xHeight: 40 })).slice(6, -6);
    expect(Math.max(...front) - Math.min(...front)).toBeLessThan(8);
    const angled = leftEdges(letteringCoverage('l', { set: 'angled', xHeight: 40 })).slice(6, -6);
    // even after the line's turn the stem's top stands right of its foot
    expect(angled[0]!).toBeGreaterThan(angled[angled.length - 1]! + 10);
  });

  it("is sized by the small letters' height in screen pixels", () => {
    const pic = letteringCoverage('x', { set: 'front', xHeight: 20 });
    const small = ink(pic);
    // the pen's half width rises a little over the line's top
    expect(pic.origin.y - small.top).toBeGreaterThan(20 - 2);
    expect(pic.origin.y - small.top).toBeLessThan(20 + (20 / X_HEIGHT) * 1.0);
  });

  it("in capitals each word's first letter stands full height and the rest smaller, in both sets", () => {
    for (const set of SETS) {
      const opts = { set, xHeight: 30, caps: true } as const;
      const tall = ink(letteringCoverage('L', opts)),
        word = letteringCoverage('lae', opts);
      // the word is written in capitals: its first letter is the capital L, as tall as one written alone
      expect(word.origin.y - ink(word).top, set).toBeCloseTo(letteringCoverage('L', opts).origin.y - tall.top, -1);
      // the letters after it are smaller capitals: 'lae' is narrower than 'LAE' set full size, wider than 'Lae'
      const small = letteringAdvance('lae', set, true);
      expect(small, set).toBeLessThan(letteringAdvance('LAE', set));
      // the room between letters (`tracking`) stays the same whatever a letter's size
      const smaller = (text: string) => SMALL_CAPS * (letteringAdvance(text, set) - text.length * SET_STYLES[set].tracking) + text.length * SET_STYLES[set].tracking;
      expect(small, set).toBeCloseTo(letteringAdvance('L', set) + smaller('AE'), 5);
      // a new word starts full height again, after a space or a hyphen
      expect(letteringAdvance('õie-liis', set, true)).toBeCloseTo(letteringAdvance('Õ-L', set) + smaller('IEIIS'), 5);
    }
  });

  it('paints a word on a clear background, standing on a darker shadow', () => {
    const pic = renderLettering('Mari', { set: 'angled', xHeight: 24, ink: INKS.scroll });
    expect(pic.rgba[3]).toBe(0);
    let opaque = 0,
      dark = 0;
    for (let i = 0; i < pic.rgba.length; i += 4) {
      if (pic.rgba[i + 3]! < 200) continue;
      opaque++;
      if (pic.rgba[i]! < 70) dark++;
    }
    expect(opaque).toBeGreaterThan(100);
    expect(dark).toBeGreaterThan(20);
  });
});
