// Covers ft_1_43 rule 5 (the board laid out by what comes after what).
import { describe, expect, it } from 'vitest';
import type { Plan } from '../core/plans/plan';
import { addBox, joinBoxes } from '../core/studio/planBoard';
import { SHIPPED_PLANS } from '../game/road/shippedPlans';
import { layoutBoard, middleOf, nextBox, outlineOf, type Board, type OutlineRow } from './planLayout';

const empty: Plan = { schemaVersion: 1, id: 'my-plan', nodes: [], links: [] };
const add = (plan: Plan, ref: string, after: string | null) => addBox(plan, { kind: 'lesson', ref }, after === null ? null : { after, branch: true }).plan;
const at = (board: Board, id: string) => board.boxes.find((b) => b.id === id)!;

describe('the plans desk\'s board (ft_1_43 rule 5)', () => {
  it('a box stands under what it comes after, and those after the same one side by side', () => {
    const board = layoutBoard(add(add(add(empty, 'a', null), 'b', 'a'), 'c', 'a'));
    expect(at(board, 'b').y).toBeGreaterThan(at(board, 'a').y + at(board, 'a').h);
    expect(at(board, 'c').y).toBe(at(board, 'b').y);
    expect(at(board, 'c').x).toBeGreaterThan(at(board, 'b').x);
    expect(board.ways.map((w) => [w.link.from, w.link.to])).toEqual([['a', 'b'], ['a', 'c']]);
    expect([nextBox(board, 'a', 'ArrowDown'), nextBox(board, 'b', 'ArrowUp'), nextBox(board, 'b', 'ArrowRight'), nextBox(board, 'a', 'ArrowUp')]).toEqual(['b', 'a', 'c', null]);
  });

  it('rule 9: the outline lists the boxes as the board reads, each once, a unit with its own under it', () => {
    let plan = addBox(empty, { kind: 'group' }, null).plan;
    plan = joinBoxes(add(add(add(plan, 'a', 'unit'), 'b', 'a'), 'c', null), 'unit', 'c').plan;
    expect(outlineOf(plan)).toEqual([{ id: 'unit', inside: [{ id: 'a', inside: [] }, { id: 'b', inside: [] }] }, { id: 'c', inside: [] }]);
    for (const shipped of SHIPPED_PLANS.values()) {
      const all = (rows: readonly OutlineRow[]): string[] => rows.flatMap((r) => [r.id, ...all(r.inside)]);
      expect(all(outlineOf(shipped)).sort(), shipped.id).toEqual(shipped.nodes.map((n) => n.id).sort());
    }
  });

  it('a unit frames its boxes, one with none yet is a box, and a way from a unit leaves its frame', () => {
    let plan = addBox(empty, { kind: 'group' }, null).plan;
    expect(at(layoutBoard(plan), 'unit').unit).toBe(false);
    plan = add(add(add(plan, 'a', 'unit'), 'b', 'a'), 'c', null);
    const board = layoutBoard(joinBoxes(plan, 'unit', 'c').plan), unit = at(board, 'unit');
    for (const id of ['a', 'b']) {
      const box = at(board, id);
      expect(box.x > unit.x && box.y > unit.y + 20 && box.x + box.w < unit.x + unit.w && box.y + box.h < unit.y + unit.h, id).toBe(true);
    }
    expect(at(board, 'c').y).toBeGreaterThan(unit.y + unit.h);
    expect(board.ways.find((w) => w.link.from === 'unit')!.points[0]!.y).toBe(unit.y + unit.h);
  });

  it('every shipped plan is laid out with no box over another', () => {
    for (const plan of SHIPPED_PLANS.values()) {
      const boxes = layoutBoard(plan).boxes.filter((b) => !b.unit);
      for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) {
        expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${plan.id}: ${a.id}, ${b.id}`).toBe(true);
      }
    }
  });

  it('the plus of a way stands halfway along it, whatever its corners', () => {
    expect(middleOf([{ x: 0, y: 0 }, { x: 0, y: 10 }, { x: 30, y: 10 }])).toEqual({ x: 10, y: 10 });
    expect(middleOf([{ x: 0, y: 0 }, { x: 0, y: 8 }])).toEqual({ x: 0, y: 4 });
  });
});
