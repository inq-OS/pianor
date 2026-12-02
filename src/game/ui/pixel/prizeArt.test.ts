// Covers ft_1_21.AC15 (a won tug gives one item of that character into the band's inventory): its picture in the band.
import { describe, expect, it } from 'vitest';
import itemsJson from '../../../../content/items/items.json';
import { parseItems } from '../../../core/item/item';
import { inkBounds, inkCount } from './bitmap';
import { ITEM_SIZE } from './itemArt';
import { acorn, ACORN_INK, BACKING_INK, BACKINGS, bagPicture, goldenLeaf, LEAF_INK, leafReach, OAK_LEAF_INK, oakLeaf, PRIZE_PICTURES, prizePicture, SEED_INK, seedOfLife } from './prizeArt';

describe('the prizes\' pictures in the band (ft_1_21.AC15, WP-13)', () => {
  it('ft_1_21.AC15 every picture key in the items file is drawn, at the size of a band item', () => {
    for (const item of parseItems(itemsJson).values()) {
      if (item.picture === undefined) continue;
      expect(PRIZE_PICTURES[item.picture], item.id).toBeDefined();
      const picture = prizePicture(item.picture)!;
      expect([picture.width, picture.height]).toEqual([ITEM_SIZE.width, ITEM_SIZE.height]);
    }
    expect(parseItems(itemsJson).get('golden-leaf')?.picture).toBe('golden-leaf');
  });

  it('an item with no picture, or an unknown key, has none (the band shows its name)', () => {
    expect(prizePicture(undefined)).toBeNull();
    expect(prizePicture('no-such-thing')).toBeNull();
  });

  it('the golden leaf is gold, lined in its own darkest tone, with a glint, and fills most of its slot', () => {
    const leaf = goldenLeaf();
    const colours = new Set(leaf.pixels);
    for (const c of [...LEAF_INK.gold, LEAF_INK.line, LEAF_INK.glint]) expect(colours.has(c)).toBe(true);
    const box = inkBounds(leaf)!;
    expect(box.right - box.left).toBeGreaterThan(ITEM_SIZE.width * 0.7);
    expect(box.bottom - box.top).toBeGreaterThan(ITEM_SIZE.height * 0.7);
    expect(inkCount(leaf)).toBeGreaterThan(500);
  });

  it('ft_1_21.AC18 the rungs look like a climb: the plain oak leaf is green with no glint, the acorn and the seed of life are drawn in their own inks', () => {
    const plain = new Set(oakLeaf().pixels);
    for (const c of [...OAK_LEAF_INK.gold, OAK_LEAF_INK.line]) expect(plain.has(c)).toBe(true);
    expect(plain.has(LEAF_INK.glint)).toBe(false);
    expect(inkCount(oakLeaf())).toBeGreaterThan(500);
    const nut = new Set(acorn().pixels);
    for (const c of [...ACORN_INK.nut, ...ACORN_INK.cup, ACORN_INK.line]) expect(nut.has(c)).toBe(true);
    const seed = new Set(seedOfLife().pixels);
    for (const c of [...SEED_INK.seed, ...SEED_INK.sprout, ...SEED_INK.light]) expect(seed.has(c)).toBe(true);
    for (const picture of [acorn(), seedOfLife()]) expect(inkCount(picture)).toBeGreaterThan(300);
  });

  it('the leaf\'s outline has lobes: its reach rises and falls along it, and it closes at the stalk and the tip', () => {
    expect(leafReach(0, 1)).toBe(0);
    expect(leafReach(1, -1)).toBe(0);
    const reach = Array.from({ length: 40 }, (_, i) => leafReach((i + 0.5) / 40, 1));
    const turns = reach.slice(1, -1).filter((r, i) => (r - reach[i]!) * (reach[i + 2]! - r) < 0).length;
    expect(turns).toBeGreaterThanOrEqual(3);
  });
});

describe('a thing in the open bag lies on a backing only where it needs one (ft_1_20)', () => {
  it('ft_1_20 a backed thing reaches over a plain box of one colour, smaller than itself; the rest lie bare', () => {
    for (const [key, kind] of Object.entries(BACKINGS)) {
      const bare = prizePicture(key)!, backed = bagPicture(key)!;
      const tile = new Set([BACKING_INK[kind]]);
      // the thing is drawn whole over its tile
      bare.pixels.forEach((p, i) => { if (p) expect(backed.pixels[i]).toBe(p); });
      // the tile peeks out beside the thing, but is smaller than it on both axes: it is no slot round it
      const shown = backed.pixels.filter((p, i) => !bare.pixels[i] && tile.has(p)).length;
      expect(shown).toBeGreaterThan(10);
      const tileOnly = { ...backed, pixels: backed.pixels.map((p) => (tile.has(p) ? p : 0)) };
      const t = inkBounds(tileOnly)!, b = inkBounds(bare)!;
      expect(t.right - t.left).toBeLessThan(b.right - b.left);
      expect(t.bottom - t.top).toBeLessThan(b.bottom - b.top);
      // one flat colour: no edge, shade or texture
      expect(new Set(backed.pixels.filter((p, i) => !bare.pixels[i] && p))).toEqual(tile);
    }
    // a thing that reads on the lining lies there bare
    for (const key of ['acorn', 'golden-leaf', 'oak-leaf', 'seed-of-life', 'glass-bead']) expect(bagPicture(key)).toBe(prizePicture(key));
  });
});
