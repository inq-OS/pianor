import { describe, expect, it } from 'vitest';
import { cloudTones, DECKS, DECK_WIDTH, deckSlide, deckTile, rainClouds } from './overcast';

describe('the closed sky of a day of rain (ft_1_14.AC10)', () => {
  const SKY = 240, TONES = [0x505870, 0x8890a8, 0xc8d0e0];
  const tiles = DECKS.map((_, k) => deckTile(k, SKY, TONES, 7));
  /** How many rows of column `x` a deck covers, from its second row down. */
  const depth = (k: number, x: number): number => {
    const { rgba, height } = tiles[k]!;
    let n = 0;
    while (n + 1 < height && rgba[((n + 1) * DECK_WIDTH + x) * 4 + 3]) n++;
    return n;
  };

  it('ft_1_14.AC10 is closed from the top down however far the decks have drifted, and leaves a strip open over the sea', () => {
    // the shallowest each deck hangs still reaches the next one's top, so no drift opens a gap
    const reach = DECKS.map((deck, k) => { let least = Infinity, most = 0; for (let x = 0; x < DECK_WIDTH; x++) { const d = depth(k, x); least = Math.min(least, d); most = Math.max(most, d); } const top = Math.round(deck.y * SKY); return { top, least: top + least, most: top + most }; });
    expect(reach.at(-1)!.top).toBe(0);
    for (let k = DECKS.length - 1; k > 0; k--) expect(reach[k]!.least, `deck ${k}`).toBeGreaterThanOrEqual(reach[k - 1]!.top);
    expect(Math.max(...reach.map(({ most }) => most))).toBeLessThan(SKY * 0.88);
  });

  it('repeats without a seam: its last column meets its first', () => {
    DECKS.forEach((_, k) => expect(Math.abs(depth(k, DECK_WIDTH - 1) - depth(k, 0)), `deck ${k}`).toBeLessThanOrEqual(6));
  });

  it('is clear in its first row, which a wrapping tile would show under it', () => {
    for (const { rgba } of tiles) for (let x = 0; x < DECK_WIDTH; x++) expect(rgba[x * 4 + 3]).toBe(0);
  });

  it('is laid in few flat tones, none darker or lighter than the picture\'s own clouds', () => {
    for (const { rgba } of tiles) {
      const used = new Set<number>();
      for (let i = 0; i < rgba.length; i += 4) if (rgba[i + 3]) used.add(rgba[i]!);
      expect(used.size).toBeLessThanOrEqual(5);
      expect(Math.min(...used)).toBeGreaterThanOrEqual(0x50);
      expect(Math.max(...used)).toBeLessThanOrEqual(0xc8);
    }
  });

  it('drifts the nearer the faster, and faster in more wind', () => {
    for (let k = 1; k < DECKS.length; k++) expect(deckSlide(k, 1, 1000)).toBeGreaterThan(deckSlide(k - 1, 1, 1000));
    expect(deckSlide(0, 3, 1000)).toBeGreaterThan(deckSlide(0, 0, 1000));
  });

  it('takes its tones from the picture\'s painted clouds, dark to light, without the clear', () => {
    expect(cloudTones([{ bitmap: { width: 2, height: 2, pixels: new Uint8Array([0, 2, 1, 2]) } }], [0, 0xffffff, 0x101010])).toEqual([0x101010, 0xffffff]);
  });

  it('draws a sunset cloud toward grey, as light as it was, and touches no other place of the palette', () => {
    const palette = [0, 0xc04080, 0xe0b080, 0x208040], clouds = [{ bitmap: { width: 2, height: 1, pixels: new Uint8Array([1, 2]) } }], wet = rainClouds(clouds, palette);
    const spread = (c: number): number => { const rgb = [c >> 16, (c >> 8) & 255, c & 255]; return Math.max(...rgb) - Math.min(...rgb); };
    const light = (c: number): number => 0.3 * (c >> 16) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255);
    expect([wet[0], wet[3]]).toEqual([palette[0], palette[3]]);
    expect(spread(wet[1]!)).toBeLessThan(spread(palette[1]!));
    for (const i of [1, 2]) expect(Math.abs(light(wet[i]!) - light(palette[i]!))).toBeLessThan(8);
  });
});
