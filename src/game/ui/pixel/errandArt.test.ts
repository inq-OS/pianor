// Covers ft_Y_17 (the painter's pictures: the folded list, the list sheet and its box states, the errand pictures, the errand coin, the tokens).
import { describe, expect, it } from 'vitest';
import { errandSheetLayout } from '../../../core/layout/errandSheet';
import { inkBounds, inkCount } from './bitmap';
import { ERRAND_PICTURES as CORE_ERRAND_PICTURES } from '../../../core/errands/errands';
import { coinPicture, coinStacks, ERRAND_IDS, ERRAND_ITEM_PICTURES, ERRAND_PICTURES, ERRAND_SIZE, errandSheet, ringed, snippetPicture, playBox, ticketPicture, TICK_BOX_SIZE, TICK_STATES, tickBox, TOKEN_IDS } from './errandArt';
import { ITEM_SIZE } from './itemArt';
import { C } from './palette';

const key = (pixels: Uint8Array) => Buffer.from(pixels).toString('base64');

describe('the pictures of errands from home (ft_Y_17)', () => {
  it('ft_Y_21 draws the snippet mission its own picture, a staff with notes and the section bracket, unlike any chore', () => {
    const picture = snippetPicture();
    expect([picture.width, picture.height]).toEqual([ERRAND_SIZE, ERRAND_SIZE]);
    expect(inkCount(picture)).toBeGreaterThan(300);
    expect(picture.pixels.includes(C.orangeDark)).toBe(true);
    for (const id of ERRAND_IDS) expect(key(ERRAND_PICTURES[id]().pixels), id).not.toBe(key(picture.pixels));
  });

  it('draws every errand the parent can pick, each its own picture filling most of its 24-pixel square', () => {
    const seen = new Set<string>();
    for (const id of ERRAND_IDS) {
      const picture = ERRAND_PICTURES[id]();
      expect([picture.width, picture.height], id).toEqual([ERRAND_SIZE, ERRAND_SIZE]);
      const box = inkBounds(picture)!;
      expect(Math.max(box.right - box.left, box.bottom - box.top), id).toBeGreaterThanOrEqual(ERRAND_SIZE * 0.75);
      expect(inkCount(picture), id).toBeGreaterThan(120);
      seen.add(key(picture.pixels));
    }
    expect(seen.size).toBe(ERRAND_IDS.length);
    // one picture for every errand picture the rules know, by the same ids
    expect([...ERRAND_IDS]).toEqual([...CORE_ERRAND_PICTURES]);
  });

  it('draws the folded list, the errand coin and every token at the size of a backpack slot, each different', () => {
    const ids = ['errand-list', 'errand-coin', ...TOKEN_IDS];
    expect(Object.keys(ERRAND_ITEM_PICTURES).sort()).toEqual([...ids].sort());
    const seen = new Set<string>();
    for (const id of ids) {
      const picture = ERRAND_ITEM_PICTURES[id]!();
      expect([picture.width, picture.height], id).toEqual([ITEM_SIZE.width, ITEM_SIZE.height]);
      expect(inkCount(picture), id).toBeGreaterThan(400);
      seen.add(key(picture.pixels));
    }
    expect(seen.size).toBe(ids.length);
  });

  it('makes the errand coin big and gold: it fills the slot\'s height, so it is never taken for a small copper keepsake', () => {
    const coin = ERRAND_ITEM_PICTURES['errand-coin']!();
    const box = inkBounds(coin)!;
    expect(box.bottom - box.top).toBeGreaterThanOrEqual(ITEM_SIZE.height * 0.85);
    const colours = new Set(coin.pixels);
    for (const c of [C.gold, C.goldLight, C.goldDark]) expect(colours.has(c)).toBe(true);
  });

  it('piles coins as they are counted: one stands alone, more grow a stack, then two and three stacks; the errand coin is the bigger', () => {
    expect(coinStacks('errand', 1)).toEqual([1]);
    expect(coinStacks('errand', 4)).toEqual([4]);
    expect(coinStacks('errand', 9)).toEqual([5, 4]);
    expect(coinStacks('errand', 40)).toHaveLength(3);
    for (const kind of ['errand', 'copper'] as const) {
      let last = 0;
      for (const n of [1, 2, 4, 8, 14, 24]) {
        const ink = inkCount(coinPicture(kind, n));
        if (n > 2) expect(ink, `${kind} ${n}`).toBeGreaterThanOrEqual(last);
        last = ink;
        expect(coinStacks(kind, n).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(n);
      }
    }
    const width = (b: ReturnType<typeof coinPicture>) => { const box = inkBounds(b)!; return box.right - box.left; };
    expect(width(coinPicture('errand'))).toBeGreaterThan(width(coinPicture('copper')) * 1.5);
    expect(width(coinPicture('errand', 3))).toBeGreaterThan(width(coinPicture('copper', 3)) * 1.25);
  });

  it('shows the four states of a box apart: open empty, ticked, confirmed with its seal, sent back marked as come back', () => {
    const boxes = TICK_STATES.map((s) => tickBox(s));
    for (const b of boxes) expect([b.width, b.height]).toEqual([TICK_BOX_SIZE, TICK_BOX_SIZE]);
    expect(new Set(boxes.map((b) => key(b.pixels))).size).toBe(4);
    const [open, ticked, confirmed, sentBack] = boxes.map((b) => new Set(b.pixels));
    expect(open!.has(C.duskDark)).toBe(false);
    expect(ticked!.has(C.duskDark)).toBe(true);
    expect(confirmed!.has(C.red)).toBe(true);
    expect(ticked!.has(C.red)).toBe(false);
    // sent back: empty of the pencil tick, its orange mark on the corner
    expect(sentBack!.has(C.duskDark)).toBe(false);
    expect(sentBack!.has(C.orange)).toBe(true);
  });

  it('ft_Y_17.AC22 a box the student cannot tick yet holds a padlock; a confirmed one never does', () => {
    const open = tickBox('open'), locked = tickBox('open', true);
    expect(key(locked.pixels)).not.toBe(key(open.pixels));
    expect(new Set(locked.pixels).has(C.umber)).toBe(true);
    expect(key(tickBox('confirmed', true).pixels)).toBe(key(tickBox('confirmed').pixels));
  });

  it('ft_Y_17.AC37 the ring round a box that asks shrinks as the time to press again runs out', () => {
    const gold = (left: number) => ringed(tickBox('open'), left).pixels.filter((p) => p === C.gold).length;
    const whole = gold(1);
    expect(gold(0.5)).toBeGreaterThan(whole * 0.4);
    expect(gold(0.5)).toBeLessThan(whole * 0.6);
    expect(gold(0)).toBe(0);
  });

  it('ft_Y_21 a snippet\'s box to play holds a play arrow, sent back the arrow turning back too, and once ticked is the tick box', () => {
    const play = playBox('open');
    expect([play.width, play.height]).toEqual([TICK_BOX_SIZE, TICK_BOX_SIZE]);
    expect(new Set(play.pixels).has(C.orange)).toBe(true);
    expect(key(play.pixels)).not.toBe(key(tickBox('open').pixels));
    expect(key(playBox('sentBack').pixels)).not.toBe(key(play.pixels));
    for (const s of ['ticked', 'confirmed'] as const) expect(key(playBox(s).pixels)).toBe(key(tickBox(s).pixels));
  });

  it('paints the opened list at its layout\'s size for every length of list', () => {
    for (let n = 1; n <= 8; n++) {
      const layout = errandSheetLayout(n);
      const sheet = errandSheet(n);
      expect([sheet.width, sheet.height]).toEqual([layout.width * 2, layout.height * 2]);
    }
  });

  it('leaves the ticket blank where the parent\'s words go, at any size', () => {
    for (const [w, h] of [[56, 40], [200, 96]] as const) {
      const { picture, words } = ticketPicture(w, h);
      expect(words.w).toBeGreaterThanOrEqual(w * 0.5);
      for (let y = words.y; y < words.y + words.h; y++) for (let x = words.x; x < words.x + words.w; x++) expect(picture.pixels[y * w + x]).toBe(C.cream);
    }
  });
});
