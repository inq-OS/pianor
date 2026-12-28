import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { levelDots } from '../exchange/concept';
import { MOVES } from '../exchange/moveIds';
import { conceptPlate, exchangeStrip, madeMark, tallyRings, turnBlocks } from './exchangeStrip';
import { layoutStaff } from './staff';

const PARCHMENT = { width: 1920, height: 540 };
const STRIP = exchangeStrip(PARCHMENT.height);
/** A staff laid out under the strip, as the exchange does. */
const lay = (midis: readonly number[], left = false, barsPerLine = 4) => layoutStaff(chartWith([
  ...midis.map((midi, i) => ({ tick: i * 480, dur: 480, midi })),
  ...(left ? [{ tick: 0, dur: 1920, midi: 48, track: 'lh' as const }] : []),
]), { viewport: { width: PARCHMENT.width, height: PARCHMENT.height - STRIP }, barsPerLine });
const low = [60, 60, 62, 64, 65, 64, 62, 62, 60, 62, 64, 62, 60, 60, 60, 60];
/** The first bar up on the ledger lines over the staff. */
const high = [84, 83, 81, 79, ...low.slice(4)];
const plateAt = (level: number) => conceptPlate(PARCHMENT, 'intervals', levelDots(level, 15));

describe('the strip over the exchange (ft_1_21.AC26, ft_1_52 rule 8)', () => {
  it('ft_1_52 rule 8 a dot a level: the reached ones, the next one, the ones ahead; at nothing reached the first is next, at the top none is', () => {
    const states = (level: number) => plateAt(level).dots.map((d) => d.state).map((s) => ({ reached: '●', next: '○', ahead: '·' })[s]).join('');
    expect(states(4)).toBe('●●●●○··········');
    expect(states(0)).toBe('○··············');
    expect(states(15)).toBe('●●●●●●●●●●●●●●●');
  });

  it('ft_1_21.AC26 the turn in blocks says who plays when: the student first where they lead, two answers one over the other', () => {
    const order = (move?: (typeof MOVES)[number]) => turnBlocks(PARCHMENT, move).map((b) => `${b.step}${b.who[0]}`).join(' ');
    expect(order()).toBe('0v 1s');
    expect(order('lead')).toBe('0s 1v');
    expect(order('whole')).toBe('0s 1v');
    expect(order('known')).toBe('0v 1s 1s');
    const [begun, onward] = turnBlocks(PARCHMENT, 'onward');
    expect([begun!.who, onward!.who]).toEqual(['visitor', 'student']);
    expect(onward!.w).toBeGreaterThan(2 * begun!.w);
    expect(order('closing')).toBe('0s 1v');
    const [heard, , answer] = turnBlocks(PARCHMENT, 'heard');
    expect(heard!.w).toBeCloseTo(2 * answer!.w);
  });

  it.each([undefined, ...MOVES])('ft_1_21.AC26 the blocks (%s) lie inside the strip, clear of the tally and of the longest ladder\'s plate, on a small screen too', (move) => {
    for (const parchment of [PARCHMENT, { width: 1280, height: 360 }]) {
      const blocks = turnBlocks(parchment, move);
      const from = Math.min(...blocks.map((b) => b.x)), to = Math.max(...blocks.map((b) => b.x + b.w));
      const ring = tallyRings(parchment, 3).visitor[0]!;
      expect(to).toBeLessThan(ring.x - ring.r);
      if (move === undefined) expect(from).toBeGreaterThan(conceptPlate(parchment, 'values', levelDots(9, 21)).right);
      for (const b of blocks) {
        expect(b.y).toBeGreaterThanOrEqual(0);
        expect(b.y + b.h).toBeLessThanOrEqual(exchangeStrip(parchment.height));
      }
    }
  });

  it('ft_1_52 rule 8 the dots stand still from one digit to two, and the mark is a note, a step up and a leap up', () => {
    expect(plateAt(10).dots.map((d) => d.x)).toEqual(plateAt(9).dots.map((d) => d.x));
    const { heads, lines } = plateAt(4);
    const space = lines[1]!.y - lines[0]!.y;
    expect(heads.slice(1).map((h, i) => Math.round((2 * (heads[i]!.y - h.y)) / space))).toEqual([1, 3]);
  });

  it('ft_1_52 rule 11 the mark of reading is a clef in the strip, clear of the number', () => {
    const { clef, heads, number, dots } = conceptPlate(PARCHMENT, 'reading', ['reached', 'next', 'ahead', 'next']);
    expect(heads).toEqual([]);
    expect(dots.map((d) => d.state)).toEqual(['reached', 'next', 'ahead', 'next']);
    expect(clef!.x).toBeGreaterThan(0);
    expect(clef!.x + 2.6 * clef!.space).toBeLessThan(number.x);
    expect(clef!.y).toBeGreaterThanOrEqual(0);
    expect(clef!.y + 7 * clef!.space).toBeLessThanOrEqual(STRIP);
    expect(plateAt(4).clef).toBeNull();
  });

  it('ft_1_52 rule 8 the mark of the note values is a whole, a half and a quarter note on one line, inside the small staff', () => {
    const { heads, stems, lines } = conceptPlate(PARCHMENT, 'values', levelDots(3, 21));
    expect(heads.map((h) => [h.open, stems.some((s) => s.x > h.x && s.x <= h.x + h.rx)])).toEqual([[true, false], [true, true], [false, true]]);
    expect(new Set(heads.map((h) => h.y)).size).toBe(1);
    for (const s of stems) expect(s.y2).toBeGreaterThanOrEqual(lines[0]!.y);
  });

  it('ft_1_36.AC19 the tally of a whole song keeps clear of the turn\'s blocks, on a squarer screen too', () => {
    for (const parchment of [PARCHMENT, { width: 1024, height: 384 }, { width: 1280, height: 480 }]) {
      const { visitor, student } = tallyRings(parchment, 7), blocks = turnBlocks(parchment, undefined);
      expect(visitor[0]!.x - visitor[0]!.r).toBeGreaterThan(Math.max(...blocks.map((b) => b.x + b.w)));
      expect(student.at(-1)!.x + student.at(-1)!.r).toBeLessThan(parchment.width);
    }
  });

  it.each([1, 3, 5])('ft_1_21.AC26 the level and the tally (%i tokens a side) lie inside the strip, apart, so the tally never covers a note of the staff under it', (count) => {
    const { visitor, student } = tallyRings(PARCHMENT, count);
    const plate = plateAt(4);
    expect([visitor.length, student.length]).toEqual([count, count]);
    const rings = [...visitor, ...student];
    rings.slice(1).forEach((ring, i) => expect(ring.x - ring.r).toBeGreaterThan(rings[i]!.x + rings[i]!.r));
    expect(rings[0]!.x - rings[0]!.r).toBeGreaterThan(plate.right);
    expect(rings.at(-1)!.x + rings.at(-1)!.r).toBeLessThan(PARCHMENT.width);
    const { number, lines } = plate;
    for (const [top, bottom] of [...rings.map((r) => [r.y - r.r, r.y + r.r] as const), [number.y - number.size / 2, number.y + number.size / 2] as const, [lines[0]!.y, lines[4]!.y] as const]) {
      expect(top).toBeGreaterThan(0);
      expect(bottom).toBeLessThanOrEqual(STRIP);
    }
  });

  it.each([['low notes', lay(low)], ['notes high over the staff', lay(high)], ['two staves', lay(high, true)], ['two lines', lay(low, false, 2)], ['two lines of two staves', lay(high, true, 2)]])('ft_1_52 rule 8 over %s the leaf keeps under the strip and clear of the notes', (_, layout) => {
    for (const up of [false, true]) {
      const { box, leaf, up: arrow } = madeMark(layout, PARCHMENT, up);
      const under = layout.notes.filter((n) => n.system === 0 && n.x + n.headRx >= box.x && n.x - n.headRx <= box.x + box.w);
      expect(under.length).toBeGreaterThan(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.h).toBeLessThan(Math.min(...under.map((n) => Math.min(n.y - n.headRy, n.stem?.y1 ?? n.y, n.stem?.y2 ?? n.y))));
      expect(box.x).toBeGreaterThan(layout.clefs[0]!.x);
      for (const p of leaf) expect([p.x >= box.x, p.x <= box.x + box.w, p.y >= box.y, p.y <= box.y + box.h]).toEqual([true, true, true, true]);
      expect(arrow !== null).toBe(up);
    }
  });

  it.each([['one line', lay(low)], ['two lines', lay(low, false, 2)], ['two lines of two staves', lay(high, true, 2)]])('ft_1_52 rule 4 the leaf over a changed note stands over its line, clear of it and of the line above (%s)', (_, layout) => {
    for (const note of layout.notes) {
      const { box } = madeMark(layout, PARCHMENT, false, note.index);
      const near = (system: number) => layout.notes.filter((n) => n.system === system && n.x + n.headRx >= box.x && n.x - n.headRx <= box.x + box.w).flatMap((n) => [n.y - n.headRy, n.y + n.headRy, n.stem?.y1 ?? n.y, n.stem?.y2 ?? n.y]);
      expect(Math.abs(box.x + box.w / 2 - note.x)).toBeLessThan(box.w / 2);
      expect(box.y + box.h).toBeLessThan(Math.min(layout.systems[note.system]!.topLineY, ...near(note.system)));
      if (note.system > 0) expect(box.y).toBeGreaterThanOrEqual(Math.max(layout.systems[note.system - 1]!.bottomLineY, ...near(note.system - 1)));
      expect(box.y).toBeGreaterThanOrEqual(0);
    }
  });
});
