// Covers ft_1_62.AC5.
import { describe, expect, it } from 'vitest';
import { barMeter, barPips, mapLayout, MAP, MAX_BAR_PIPS, ROOM_MAP, roomMapLayout, roomMapPaper, STRIP, stripLayout, stripPaper } from './pieceMap';
import type { Rect } from './rect';
import { onTable, paperOnTable, tableOf } from './table';
import { roomPlan, roomView } from './room';

const SCREEN = { w: 320, h: 180 };
const inside = (inner: Rect, outer: Rect) => inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const whole = { x: 0, y: 0, ...SCREEN };

describe('the strip at the room\'s foot (ft_1_62 rule 5)', () => {
  it('ft_1_62.AC5 lies at the foot, its gates inside it, for one to all seven layers', () => {
    for (let n = 1; n <= 7; n++) {
      const s = stripLayout(SCREEN, n);
      expect(inside(s.box, whole)).toBe(true);
      expect(s.box.y + s.box.h).toBe(SCREEN.h - STRIP.foot);
      for (const g of s.gates) expect(inside(g, s.box)).toBe(true);
      s.gates.slice(1).forEach((g, i) => expect(overlap(g, s.gates[i]!)).toBe(false));
      expect(s.box.w).toBeLessThanOrEqual(STRIP.maxWidth);
    }
  });

  it('ft_1_62.AC5 grows to hold its title, and cuts a long one at the widest strip', () => {
    expect(stripLayout(SCREEN, 1, 80).box.w).toBe(80 + 2 * STRIP.pad);
    expect(stripLayout(SCREEN, 1, 400).box.w).toBe(STRIP.maxWidth);
    expect(stripLayout(SCREEN, 1, 400).title.w).toBe(STRIP.maxWidth - 2 * STRIP.pad);
  });

  it('ft_1_62.AC5 leaves every button of the room free: the piano, the door, the stand, the telephone and the desk', () => {
    const plan = roomPlan();
    const at = roomView(SCREEN, 0).picture;
    const box = (r: Rect): Rect => ({ x: at.x + r.x, y: at.y + r.y, w: r.w, h: r.h });
    const buttons = [...Object.values(plan.objects), plan.phone, plan.desk].map(box);
    for (let n = 1; n <= 7; n++) for (const b of buttons) expect(overlap(stripLayout(SCREEN, n, 400).box, b)).toBe(false);
  });

  it('a gate mark is big enough to press on a tablet', () => {
    expect(STRIP.gate).toBeGreaterThanOrEqual(12);
  });
});

describe('the map pulled out (ft_1_62 rule 6)', () => {
  it('keeps the gates and their numbers on the screen, apart, and clear of the title, prizes and swap', () => {
    for (let n = 1; n <= 7; n++) {
      const m = mapLayout(SCREEN, 16, 28, n);
      const fixed = [m.title, ...m.prizes, m.swap];
      m.gates.forEach(({ gate, under }, i) => {
        expect(inside(gate, whole)).toBe(true);
        expect(inside(under, whole)).toBe(true);
        for (const f of fixed) expect(overlap(gate, f)).toBe(false);
        if (i > 0) expect(overlap(gate, m.gates[i - 1]!.gate)).toBe(false);
      });
      expect(m.prizes).toHaveLength(n);
      expect(m.gates[0]!.gate.w).toBe(MAP.gate);
    }
  });
});

describe('a gate\'s bars as pips (ft_1_62 rule 4)', () => {
  it('draws one dot per bar, the done ones filled, eight to a row, centred; a long piece keeps its number', () => {
    const four = barPips(3, 4, { x: 0, y: 10, w: 40 })!;
    expect(four.map((p) => p.filled)).toEqual([true, true, true, false]);
    expect(four.every((p) => p.cy === four[0]!.cy)).toBe(true);
    expect((four[0]!.cx + four[3]!.cx) / 2).toBe(20);
    const twelve = barPips(0, 12, { x: 0, y: 10, w: 40 })!;
    expect(new Set(twelve.map((p) => p.cy)).size).toBe(2);
    expect(twelve.every((p) => p.cx - p.r >= 0 && p.cx + p.r <= 40)).toBe(true);
    expect(barPips(1, MAX_BAR_PIPS + 1, { x: 0, y: 0, w: 40 })).toBeNull();
  });
});

describe('a long piece\'s bars as one bar (ft_1_62 rule 4)', () => {
  it('fills the share of bars done, centred and never wider than its box', () => {
    const m = barMeter(6, 24, { x: 10, y: 4, w: 100 });
    expect(m.w).toBe(32);
    expect(m.x).toBe(10 + 34);
    expect(m.fillW).toBe(8);
    expect(barMeter(30, 24, { x: 0, y: 0, w: 20 }).fillW).toBe(20);
  });
});

describe('the one map in the room: tucked and pulled out (ft_1_62, the maintainer\'s two states)', () => {
  it('ft_1_62.AC5 the tucked map\'s paper holds the strip and runs off the screen\'s foot, clear of the room\'s buttons', () => {
    const plan = roomPlan();
    const at = roomView(SCREEN, 0).picture;
    const box = (r: Rect): Rect => ({ x: at.x + r.x, y: at.y + r.y, w: r.w, h: r.h });
    const buttons = [...Object.values(plan.objects), plan.phone, plan.desk].map(box);
    for (let n = 1; n <= 7; n++) {
      const strip = stripLayout(SCREEN, n, 400);
      const paper = stripPaper(strip, SCREEN);
      expect(inside(strip.box, paper)).toBe(true);
      expect(paper.y + paper.h).toBe(SCREEN.h);
      for (const b of buttons) expect(overlap(paper, b)).toBe(false);
    }
  });

  it('ft_1_62.AC7 the pulled-out map spans the lower screen, its far left corner on it, its stages and words on its paper, clear of the title and swap', () => {
    const paper = roomMapPaper(SCREEN);
    const table = tableOf(paper);
    expect(paper.y + paper.h).toBe(SCREEN.h);
    // laid on the table it is drawn under the screen's middle, across its whole width, its far left corner on the screen
    expect(paperOnTable(paper).y).toBeGreaterThan(SCREEN.h / 2);
    expect(paper.x).toBeLessThan(0);
    expect(paper.x + paper.w).toBeGreaterThan(SCREEN.w);
    const corner = onTable(table, paper.x, paper.y);
    expect(corner.x).toBeGreaterThan(8);
    expect(corner.x).toBeLessThan(SCREEN.w / 4);
    expect(onTable(table, paper.x + paper.w, paper.y).x).toBeGreaterThan(SCREEN.w - 8);
    for (let n = 1; n <= 3; n++) {
      const m = roomMapLayout(paper, n, 3 - n);
      expect(m.prizes).toHaveLength(0);
      for (const f of [m.title, m.swap]) expect(inside(f, paper)).toBe(true);
      expect(overlap(m.title, m.swap)).toBe(false);
      m.gates.forEach(({ gate, under }, i) => {
        expect(inside(gate, paper)).toBe(true);
        expect(inside(under, paper)).toBe(true);
        for (const f of [m.title, m.swap]) expect(overlap(gate, f)).toBe(false);
        // on the screen, laid on the table
        const seen = onTable(table, gate.x + gate.w / 2, gate.y + gate.h / 2);
        expect(seen.x).toBeGreaterThan(MAP.gate);
        expect(seen.x).toBeLessThan(SCREEN.w - MAP.gate);
        if (i > 0) expect(overlap(gate, m.gates[i - 1]!.gate)).toBe(false);
      });
    }
  });

  it('ft_1_62.AC7 lays the three stages on a strong zig-zag, low, high, low, the stages still ahead after the built ones', () => {
    const m = roomMapLayout(roomMapPaper(SCREEN), 2, 1);
    expect(m.gates).toHaveLength(3);
    const ys = m.gates.map((g) => g.gate.y);
    expect(ys[0]! - ys[1]!).toBe(ROOM_MAP.swing);
    expect(ys[2]).toBe(ys[0]);
    m.gates.forEach(({ gate }, i) => { if (i > 0) expect(gate.x).toBeGreaterThan(m.gates[i - 1]!.gate.x); });
  });
});
