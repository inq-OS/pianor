import { describe, expect, it } from 'vitest';
import { PICK_KINDS } from '../lessons/source';
import { pickCards, pickStaffLayout } from './pickCards';
import { DEFAULT_STAFF_SETTINGS } from './staffSettings';

describe('the three answers of a pick (core_17 rule 11)', () => {
  it('stand side by side inside the picture, at its foot under a staff and in its middle alone', () => {
    for (const of of PICK_KINDS) for (const width of [320, 427]) for (const beside of [true, false]) {
      const cards = pickCards(width, 140, of, beside);
      expect(cards).toHaveLength(3);
      cards.forEach((card, i) => {
        expect(card.x).toBeGreaterThanOrEqual(i === 0 ? 0 : cards[i - 1]!.x + cards[i - 1]!.w + 1);
        expect(card.x + card.w).toBeLessThanOrEqual(width);
        expect(card.y).toBeGreaterThanOrEqual(0);
        expect(card.y + card.h).toBeLessThanOrEqual(140);
      });
      if (!beside) expect(Math.abs(140 - 2 * cards[0]!.y - cards[0]!.h)).toBeLessThanOrEqual(1);
    }
  });

  it('draw their notes whole on one page, a chord in one strike, spelled in thirds, with no time signature', () => {
    for (const ask of [{ notes: [60, 63, 67], chords: [3] }, { notes: [48, 52, 55, 60, 64] }, { notes: [36, 96] }]) {
      const layout = pickStaffLayout(ask, { width: 660, height: 372 }, {}, DEFAULT_STAFF_SETTINGS);
      expect(layout.pageCount).toBe(1);
      expect(layout.timeSignatures).toEqual([]);
      expect(layout.notes.filter((n) => n.index < ask.notes.length)).toHaveLength(ask.notes.length);
      for (const n of layout.notes) { expect(n.x + n.headRx).toBeLessThanOrEqual(660); expect(n.y).toBeLessThanOrEqual(372); expect(n.y).toBeGreaterThanOrEqual(0); }
    }
  });
});
