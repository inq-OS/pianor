// Covers ft_1_83.AC4: what a host of the student's band wishes for, told in pictures: on the card beside its talk and on the band's page.
import { describe, expect, it } from 'vitest';
import { TUNE_KINDS } from '../../../core/band/tune';
import { ellipse, line, polygon, pt, rect, type SharpIcon } from '../sharp/shapes';
import { chairShape, eveningPlate, instrumentShape, kindShape } from '../sharp/wishShapes';
import { C } from './palette';
import { pixelShape } from './pixelShape';
import { wishCard } from './wishArt';

const icon = (...parts: SharpIcon['parts']): SharpIcon => ({ width: 6, height: 6, parts });
const count = (pixels: Uint8Array, colour: number): number => pixels.filter((p) => p === colour).length;

describe('a flat shape on the pixel grid', () => {
  it('gives each pixel the color at its middle, a later part over an earlier one, and leaves the rest clear', () => {
    const { width, height, pixels } = pixelShape(icon(rect(0, 0, 6, 3, C.red), rect(0, 0, 3, 3, C.blue)), 2);
    expect([width, height]).toEqual([12, 12]);
    expect([count(pixels, C.blue), count(pixels, C.red), count(pixels, 0)]).toEqual([36, 36, 72]);
  });

  it('draws lines by their width, and shapes with holes and rims', () => {
    expect(count(pixelShape(icon(line([pt(0, 3), pt(6, 3)], 2, C.ink)), 1).pixels, C.ink)).toBe(12);
    const ring = pixelShape(icon({ ...polygon([pt(0, 0), pt(6, 0), pt(6, 6), pt(0, 6)], C.gold), holes: [[pt(2, 2), pt(4, 2), pt(4, 4), pt(2, 4)]] } as SharpIcon['parts'][number]), 1);
    expect(count(ring.pixels, C.gold)).toBe(32);
    const disc = pixelShape(icon(ellipse(3, 3, 2.5, 2.5, { fill: C.gold, stroke: C.ink, width: 1 })), 4).pixels;
    // gold up to the rim's inner edge, two cells from the middle, and ink from there to three
    expect(Math.abs(count(disc, C.gold) - Math.PI * 8 ** 2)).toBeLessThan(12);
    expect(Math.abs(count(disc, C.ink) - Math.PI * (12 ** 2 - 8 ** 2))).toBeLessThan(12);
  });
});

describe('ft_1_83.AC4 the wishes of a host in pictures', () => {
  it('every kind of tune has a picture of its own', () => {
    expect(new Set(TUNE_KINDS.map((kind) => pixelShape(kindShape(kind), 1).pixels.join())).size).toBe(TUNE_KINDS.length);
  });

  it('the card grows by a picture for an instrument and a leaf for the days, and ticks only what the band brings', () => {
    const wish = { days: null, kind: 'sea', instrument: null, met: null } as const, kind = wishCard(wish), both = wishCard({ ...wish, instrument: 'flute' }), dated = wishCard({ ...wish, instrument: 'flute', days: 6 });
    expect(both.width).toBeGreaterThan(kind.width);
    expect(dated.width).toBeGreaterThan(both.width);
    const ticked = (met: { kind: boolean; with: boolean | null }) => count(wishCard({ ...wish, instrument: 'flute', met }).pixels, C.leafDark);
    expect(ticked({ kind: false, with: false })).toBe(0);
    expect(ticked({ kind: true, with: false })).toBeGreaterThan(0);
    expect(ticked({ kind: true, with: true })).toBe(2 * ticked({ kind: true, with: false }));
  });

  it('an instrument without a picture yet is left out, and its place with it', () => {
    expect(instrumentShape('saxophone')).toBeNull();
    const wish = { days: null, kind: 'sea', met: null } as const;
    expect(wishCard({ ...wish, instrument: 'saxophone' }).width).toBe(wishCard({ ...wish, instrument: null }).width);
  });

  it('ft_1_83.AC5 the plate on the band\'s page shows a chair for each musician who may come, in the color of the one who has it', () => {
    const plate = (seats: (number | null)[]) => eveningPlate({ days: 3, kind: 'quiet', instrument: null, met: { kind: false, with: null }, seats });
    const taken = (seats: (number | null)[]) => plate(seats).parts.filter((p) => p.kind === 'polygon' && p.fill === C.teal).length;
    expect([taken([null, null]), taken([C.teal, null]), taken([C.teal, C.teal])]).toEqual([0, 1, 2]);
    expect(plate([null, null]).width).toBeGreaterThan(plate([null]).width);
  });

  it('ft_1_83.AC5 a musician without a seat has a chair crossed out', () => {
    const crossed = (icon: SharpIcon) => icon.parts.some((p) => p.kind === 'line' && p.stroke === C.red);
    expect(crossed(chairShape(C.teal))).toBe(false);
    expect(crossed(chairShape(C.teal, true))).toBe(true);
  });
});
