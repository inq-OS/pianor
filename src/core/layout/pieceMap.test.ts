// Covers ft_1_62.AC5, ft_1_62.AC12, ft_1_62.AC14, ft_1_68.AC1, ft_1_67.AC6 (the pins' places).
import { describe, expect, it } from 'vitest';
import { barMeter, barPips, mapLayout, MAP, MAX_BAR_PIPS, MISTAKE_PIN, pinPlace, QUEST, questPlace, ROOM_MAP, roomMapLayout, roomMapPaper, stagesAhead, TRINKET, TUCKED, tuckedLayout, tuckedPin } from './pieceMap';
import type { Rect } from './rect';
import { offTable, onTable, paperOnTable, tableOf } from './table';
import { roomPlan, roomView } from './room';

const SCREEN = { w: 320, h: 180 };
const inside = (inner: Rect, outer: Rect) => inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const whole = { x: 0, y: 0, ...SCREEN };

describe('the tucked map at the room\'s lower left (ft_1_62 rule 5)', () => {
  it('ft_1_62.AC5 holds its title and its gates on the screen\'s lower left, apart, for one to all seven layers', () => {
    for (let n = 1; n <= 7; n++) {
      const layout = tuckedLayout(SCREEN, n);
      layout.gates.slice(1).forEach((g, i) => expect(overlap(g, layout.gates[i]!)).toBe(false));
      for (const g of layout.gates) {
        expect(g.x).toBeGreaterThanOrEqual(0);
        expect(g.x + g.w).toBeLessThan(SCREEN.w / 3);
        expect(g.y + g.h).toBeLessThan(SCREEN.h);
      }
      // the title starts on the screen and rises to the corner
      const from = onTable(layout.table, layout.title.from.x, layout.title.from.y), to = onTable(layout.table, layout.title.to.x, layout.title.to.y);
      expect(from.x).toBeGreaterThanOrEqual(0);
      expect(to.y).toBeLessThan(from.y);
    }
  });

  it('ft_1_62.AC5 is the big map\'s sheet swung down about its far left corner: its right edge runs down to the right off the foot, its top edge down to the left off the side', () => {
    const { flat, table } = tuckedLayout(SCREEN, 2);
    expect(flat.w).toBeGreaterThan(SCREEN.w / 2);
    const right = (k: number) => onTable(table, flat.x + k, flat.y), top = (k: number) => onTable(table, flat.x, flat.y + k);
    let k = 0;
    while (right(k).y < SCREEN.h) k++;
    expect(right(k).x).toBeGreaterThan(right(0).x);
    expect(right(k).x).toBeLessThan(SCREEN.w / 2);
    k = 0;
    while (top(k).x > 0) k++;
    expect(top(k).y).toBeGreaterThan(top(0).y);
    expect(top(k).y).toBeLessThan(SCREEN.h);
    // the corner lies over the big map's top edge, on the screen's left part
    expect(right(0).y).toBeLessThan(onTable(tableOf(roomMapPaper(SCREEN)), roomMapPaper(SCREEN).x, roomMapPaper(SCREEN).y).y);
  });

  it('ft_1_62.AC5 covers the screen\'s lower left corner with no floor showing', () => {
    const { flat, table } = tuckedLayout(SCREEN, 2);
    const onSheet = (x: number, y: number) => {
      const p = offTable(table, x, y);
      return p.x > flat.x && p.y > flat.y && p.x < flat.x + flat.w;
    };
    for (let x = 0; x <= 60; x += 5) expect(onSheet(x, SCREEN.h - 0.5)).toBe(true);
    for (let y = 130; y < SCREEN.h; y += 5) expect(onSheet(0.5, y)).toBe(true);
  });

  it('ft_1_62.AC5 leaves every button of the room free: the piano, the door, the stand, the telephone and the desk', () => {
    const plan = roomPlan();
    const view = roomView(SCREEN, 0).picture;
    const box = (r: Rect): Rect => ({ x: view.x + r.x, y: view.y + r.y, w: r.w, h: r.h });
    const buttons = [...Object.values(plan.objects), plan.phone, plan.desk].map(box);
    for (let n = 1; n <= 7; n++) {
      const { box: press } = tuckedLayout(SCREEN, n);
      for (const b of buttons) expect(overlap(press, b)).toBe(false);
    }
  });

  it('ft_1_62.AC5 a press on the middle of what is written opens the map, not a gate', () => {
    for (let n = 1; n <= 3; n++) {
      const { box, gates } = tuckedLayout(SCREEN, n, 3 - n);
      const middle = { x: box.x + box.w / 2 - 2, y: box.y + box.h / 2 - 2, w: 4, h: 4 };
      for (const g of gates) expect(overlap(middle, { x: g.x - 2, y: g.y - 2, w: g.w + 4, h: g.h + 4 })).toBe(false);
    }
  });

  it('a gate mark is big enough to press on a tablet', () => {
    expect(TUCKED.gate).toBeGreaterThanOrEqual(12);
    for (let n = 1; n <= 3; n++) expect(tuckedLayout(SCREEN, n).gates.every((g) => g.w === TUCKED.gate)).toBe(true);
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
  it('draws one dot per bar, the done ones filled, in one row, centred; a long piece keeps its number', () => {
    const four = barPips(3, 4, { x: 0, y: 10, w: 40 })!;
    expect(four.map((p) => p.filled)).toEqual([true, true, true, false]);
    expect(four.every((p) => p.cy === four[0]!.cy)).toBe(true);
    expect((four[0]!.cx + four[3]!.cx) / 2).toBe(20);
    const twelve = barPips(0, 12, { x: 0, y: 10, w: 40 })!;
    expect(new Set(twelve.map((p) => p.cy)).size).toBe(1);
    expect(twelve.every((p, i) => i === 0 || p.cx - p.r >= twelve[i - 1]!.cx + p.r)).toBe(true);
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
  it('ft_1_62.AC7 the pulled-out map spans the lower screen, its far left corner on it, its stages and words on its paper, clear of the title and swap', () => {
    const paper = roomMapPaper(SCREEN);
    const table = tableOf(paper);
    expect(paper.y + paper.h).toBe(SCREEN.h);
    // laid on the table it is drawn under the screen's middle, across its whole width, its far left corner on the screen
    expect(paperOnTable(paper).y).toBeGreaterThan(SCREEN.h / 2);
    // its left edge reaches the foot by the screen's left side, its right edge off the screen
    expect(onTable(table, paper.x, SCREEN.h).x).toBeLessThan(MAP.gate);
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

  it('ft_1_62.AC12 under every stage its name, its bars and one number more end on the screen, also with the settings bar shown', () => {
    for (const screen of [SCREEN, { w: 320, h: 166 }, { w: 400, h: 225 }]) {
      const paper = roomMapPaper(screen), table = tableOf(paper);
      const { gates } = roomMapLayout(paper, 4, 0, screen.w);
      for (const { under } of gates) {
        const at = onTable(table, under.x + under.w / 2, under.y);
        // a line of the sharp text is 11 cells, 9 of them letters; the bars' row with its gaps takes 7
        const size = ROOM_MAP.words.scale * at.scale;
        expect(at.y + (11 + 9) * size + 7).toBeLessThanOrEqual(screen.h);
      }
    }
  });

  it('ft_1_62.AC14 the days practised stand on the screen, also with the settings bar shown, clear of the stages, their side quests and the legend', () => {
    for (const screen of [SCREEN, { w: 320, h: 166 }, { w: 400, h: 225 }]) {
      const paper = roomMapPaper(screen), table = tableOf(paper);
      const { days, gates, legend } = roomMapLayout(paper, 4, 0, screen.w);
      const taken = [legend!.box, ...gates.flatMap((g, i) => [g.gate, g.under, ...Object.values(questPlace(g, i % 2 === 0, 0))])];
      for (const box of [days!.leaf, days!.count]) {
        for (const other of taken) expect(overlap(box, other)).toBe(false);
        const foot = onTable(table, box.x + box.w, box.y + box.h);
        expect(foot.x).toBeLessThanOrEqual(screen.w);
        // the number stands upright from its line: 9 cells of letters
        expect(onTable(table, box.x, box.y).y + 9 * foot.scale).toBeLessThanOrEqual(screen.h);
        expect(foot.y).toBeLessThanOrEqual(screen.h);
      }
    }
  });

  it('ft_1_62.AC15 the trinkets of the side quests won stand on the screen, also with the settings bar shown, clear of each other, the days, the stages, their side quests and the legend', () => {
    for (const screen of [SCREEN, { w: 320, h: 166 }, { w: 400, h: 225 }]) {
      const paper = roomMapPaper(screen), table = tableOf(paper);
      const { days, gates, legend, trinkets } = roomMapLayout(paper, 4, 0, screen.w);
      const taken = [legend!.box, days!.leaf, days!.count, ...gates.flatMap((g, i) => [g.gate, g.under, ...Object.values(questPlace(g, i % 2 === 0, 0))])];
      expect(trinkets).toHaveLength(TRINKET.places);
      trinkets!.forEach((box, i) => {
        for (const other of [...taken, ...trinkets!.slice(i + 1)]) expect(overlap(box, other)).toBe(false);
        // each stands square on, as painted, on its place's foot
        const foot = onTable(table, box.x + box.w / 2, box.y + box.h);
        expect(foot.y).toBeLessThanOrEqual(screen.h);
        expect(foot.x - box.w / 2).toBeGreaterThanOrEqual(0);
        expect(foot.x + box.w / 2).toBeLessThanOrEqual(screen.w);
      });
    }
  });

  it('ft_1_62.AC8 the map\'s legend lies in its top right corner, on the screen, clear of the title and the stages; its first row is the swap', () => {
    for (const screen of [SCREEN, { w: 400, h: 225 }])
    for (let n = 1; n <= 3; n++) {
      const paper = roomMapPaper(screen), table = tableOf(paper);
      const m = roomMapLayout(paper, n, 3 - n, screen.w);
      const legend = m.legend!;
      expect(inside(legend.box, paper)).toBe(true);
      expect(legend.rows).toHaveLength(ROOM_MAP.legend.rows);
      expect(m.swap).toEqual(legend.rows[0]);
      for (const row of legend.rows) expect(inside(row, legend.box)).toBe(true);
      expect(overlap(legend.box, m.title)).toBe(false);
      for (const { gate, under } of m.gates) { expect(overlap(legend.box, gate)).toBe(false); expect(overlap(legend.box, under)).toBe(false); }
      // right of the screen's middle, its foot on the screen
      expect(onTable(table, legend.box.x, legend.box.y).x).toBeGreaterThan(screen.w / 2);
      const foot = onTable(table, legend.box.x + legend.box.w, legend.box.y + legend.box.h);
      expect(foot.x).toBeLessThanOrEqual(screen.w - ROOM_MAP.legend.screen);
      expect(foot.y).toBeLessThan(screen.h);
      // in the corner: as far right as the frame lets it, or as the screen's side does
      const right = legend.box.x + legend.box.w;
      expect(right === paper.x + paper.w - ROOM_MAP.legend.side || onTable(table, right + 1, legend.box.y + legend.box.h).x > screen.w - ROOM_MAP.legend.screen).toBe(true);
    }
  });

  it('ft_1_62.AC7 shows three places in all, the layers still ahead after the built ones', () => {
    expect(stagesAhead(2, 7)).toBe(1);
    expect(stagesAhead(3, 7)).toBe(0);
    expect(stagesAhead(0, 2)).toBe(2);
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

describe('a side quest on the room\'s map (ft_1_68 rule 1)', () => {
  it('ft_1_68.AC1 lies off the path beside its stage, smaller than a gate, its count under it, clear of every stage, the words under them and the title', () => {
    const paper = roomMapPaper(SCREEN);
    const layout = roomMapLayout(paper, 4);
    expect(QUEST.size).toBeLessThan(MAP.gate);
    layout.gates.forEach((stage, i) => {
      const { mark, count } = questPlace(stage, i % 2 === 0, 0);
      for (const box of [mark, count]) {
        expect(inside(box, paper)).toBe(true);
        // clear of the title's letters down to their tails, however long the title is
        expect(overlap(box, { ...layout.title, h: ROOM_MAP.title.foot })).toBe(false);
        for (const [j, other] of layout.gates.entries()) {
          expect(overlap(box, other.gate)).toBe(false);
          // another stage's gate keeps its distance, so the count is never read as that stage's (ergonomics review)
          if (j !== i) expect(overlap(box, { x: other.gate.x - QUEST.clear, y: other.gate.y - QUEST.clear, w: other.gate.w + 2 * QUEST.clear, h: other.gate.h + 2 * QUEST.clear })).toBe(false);
          // the words under the stage it stands beside are its own neighbours; under a high stage it starts where they end
          expect(overlap(box, other.under)).toBe(false);
        }
      }
    });
    // two quests beside one stage stand side by side
    const [one, two] = [0, 1].map((k) => questPlace(layout.gates[0]!, true, k));
    expect(overlap(one!.mark, two!.mark) || overlap(one!.count, two!.count)).toBe(false);
    // the count sits under its own counter, as wide as the counter or wider, at a low stage and at a high one
    for (const { mark, count } of [one!, questPlace(layout.gates[1]!, false, 0)]) {
      expect(count.y).toBe(mark.y + mark.h);
      expect(count.x + count.w / 2).toBe(mark.x + mark.w / 2);
      expect(count.w).toBeGreaterThanOrEqual(mark.w);
    }
  });
});

describe('the pins with the counted mistakes (ft_1_67 rule 10)', () => {
  it('ft_1_67.AC6 a stage\'s pin and its count stand beside its own gate, clear of the quests, the totem, the other stages and their names', () => {
    const paper = roomMapPaper(SCREEN);
    const layout = roomMapLayout(paper, 4);
    layout.gates.forEach((stage, i) => {
      const { pin, count } = pinPlace(stage);
      const quests = layout.gates.flatMap((g, j) => Object.values(questPlace(g, j % 2 === 0, 0)));
      for (const box of [pin, count]) {
        expect(inside(box, paper)).toBe(true);
        for (const quest of quests) expect(overlap(box, quest)).toBe(false);
        for (const [j, other] of layout.gates.entries()) {
          if (j !== i) expect(overlap(box, other.gate)).toBe(false);
          // the first line under a gate is its name, as wide as the box under it
          expect(overlap(box, { ...other.under, h: MISTAKE_PIN.line })).toBe(false);
        }
      }
      // beside its own gate, nearer to it than to the next one
      const next = layout.gates[i + 1]?.gate.x ?? Infinity;
      expect(pin.x - (stage.gate.x + stage.gate.w)).toBeLessThan(next - (pin.x + pin.w));
      // the totem stands left of the gate's middle, the pin right of it
      expect(pin.x).toBeGreaterThan(stage.gate.x + stage.gate.w / 2);
    });
  });

  it('ft_1_67.AC6 on the tucked map a small pin stands on each stage\'s own mark, apart from the others', () => {
    const { gates } = tuckedLayout(SCREEN, 4);
    gates.forEach((mark, i) => {
      const tip = tuckedPin(mark);
      gates.forEach((other, j) => expect(tip.x >= other.x && tip.x <= other.x + other.w + 2 && tip.y >= other.y && tip.y <= other.y + other.h).toBe(i === j));
    });
  });
});
