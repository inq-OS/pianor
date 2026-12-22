import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { conceptPlate, madeMark } from './conceptPlate';
import { layoutStaff } from './staff';

const HEIGHT = 540;
const lay = (midis: readonly number[], left = false, barsPerLine = 4) => layoutStaff(chartWith([
  ...midis.map((midi, i) => ({ tick: i * 480, dur: 480, midi })),
  ...(left ? [{ tick: 0, dur: 1920, midi: 48, track: 'lh' as const }] : []),
]), { viewport: { width: 1920, height: HEIGHT }, barsPerLine });
const low = [60, 60, 62, 64, 65, 64, 62, 62, 60, 62, 64, 62, 60, 60, 60, 60];
/** The first bar up on the ledger lines over the staff. */
const high = [84, 83, 81, 79, ...low.slice(4)];

const inkTopOf = (layout: ReturnType<typeof lay>, box: { x: number; w: number }) => Math.min(...layout.notes.filter((n) => n.system === 0 && n.x + n.headRx >= box.x && n.x - n.headRx <= box.x + box.w).map((n) => Math.min(n.y - n.headRy, n.stem?.y1 ?? n.y, n.stem?.y2 ?? n.y)));

describe('the concept character\'s level over the exchange (ft_1_52 rule 8)', () => {
  it('ft_1_52 rule 8 a dot a level: the reached ones, the next one, the ones ahead; at nothing reached the first is next, at the top none is', () => {
    const states = (level: number) => conceptPlate(lay(low), HEIGHT, 'intervals', level, 15).dots.map((d) => d.state[0]).join('');
    expect(states(4)).toBe('rrrrnaaaaaaaaaa');
    expect(states(0)).toBe('naaaaaaaaaaaaaa');
    expect(states(15)).toBe('rrrrrrrrrrrrrrr');
  });

  it('ft_1_52 rule 8 the dots stand still from one digit to two, and the mark is a note, a step up and a leap up', () => {
    const at = (level: number) => conceptPlate(lay(low), HEIGHT, 'intervals', level, 15);
    expect(at(10).dots.map((d) => d.x)).toEqual(at(9).dots.map((d) => d.x));
    const { heads, lines } = at(4);
    const space = lines[1]!.y - lines[0]!.y;
    expect(heads.slice(1).map((h, i) => Math.round((2 * (heads[i]!.y - h.y)) / space))).toEqual([1, 3]);
  });

  it.each([['low notes', lay(low)], ['notes high over the staff', lay(high)], ['two staves', lay(high, true)], ['two lines', lay(low, false, 2)], ['two lines of two staves', lay(high, true, 2)]])('ft_1_52 rule 8 over %s the plate, the clef, the leaf and the notes keep clear of each other', (_, layout) => {
    const plate = conceptPlate(layout, HEIGHT, 'intervals', 4, 15);
    expect(plate.box.y).toBeGreaterThanOrEqual(0);
    expect(plate.box.y + plate.box.h).toBeLessThan(layout.clefs[0]!.y);
    expect(plate.box.x + plate.box.w).toBeLessThan(1920 / 2);
    for (const up of [false, true]) {
      const { box, leaf, up: arrow } = madeMark(layout, HEIGHT, up);
      expect(box.y).toBeGreaterThan(plate.box.y + plate.box.h);
      expect(box.y + box.h).toBeLessThan(inkTopOf(layout, box));
      expect(box.x).toBeGreaterThan(layout.clefs[0]!.x);
      for (const p of leaf) expect([p.x >= box.x, p.x <= box.x + box.w, p.y >= box.y, p.y <= box.y + box.h]).toEqual([true, true, true, true]);
      expect(arrow !== null).toBe(up);
    }
  });

  it('ft_1_52 rule 8 the plate stays the same size and place whatever pair is asked, where there is room', () => {
    const [a, b] = [low, [67, 65, 64, 62, 60, 62, 64, 65]].map((midis) => conceptPlate(lay(midis), HEIGHT, 'intervals', 4, 15).box);
    // only its left edge follows the staff's
    expect({ ...a, x: 0 }).toEqual({ ...b, x: 0 });
  });
});
