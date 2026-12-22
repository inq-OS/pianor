// Covers ft_1_45.AC1, ft_1_45.AC2 (the road's layout: every node placed, the suggested node's page first).
import { describe, expect, it } from 'vitest';
import { checkPlan, type Plan, type PlanNode } from '../plans/plan.ts';
import { road, type RoadProgress } from '../plans/road.ts';
import { ROAD_COLUMN, ROAD_GATE, ROAD_NODE, roadLayout } from './road.ts';

const lesson = (id: string, group?: string): PlanNode => ({ id, kind: 'lesson', ref: id, ...(group ? { group } : {}) });
const needs = (from: string, to: string, test?: string) => ({ from, to, kind: 'needs' as const, ...(test ? { test } : {}) });
const plan = (nodes: readonly PlanNode[], links: Plan['links']): Plan => checkPlan({ schemaVersion: 1, id: 'fixture', nodes, links });
const layoutOf = (p: Plan, progress: RoadProgress = {}, w = 320, h = 160, page?: number) => roadLayout(p, road(p, progress), { w, h }, page);

const chain = plan(
  [lesson('a'), lesson('b'), { id: 'm', kind: 'milestone', prize: 'lantern' }, { id: 'tune', kind: 'piece', ref: 'fern-path' }],
  [needs('a', 'b', 'steps-test'), needs('b', 'm'), { from: 'tune', to: 'b', kind: 'suggests' }],
);

describe('the road\'s layout (ft_1_45)', () => {
  it('ft_1_45.AC1 places every node with its kind and state, a column further for each need', () => {
    const layout = layoutOf(chain, { medals: { a: 'gold' } });
    expect(layout.nodes.map((n) => [n.id, n.kind, n.state])).toEqual([['a', 'lesson', 'done'], ['b', 'lesson', 'open'], ['m', 'milestone', 'open'], ['tune', 'piece', 'ready']]);
    const x = Object.fromEntries(layout.nodes.map((n) => [n.id, n.x]));
    expect(x.b! - x.a!).toBe(ROAD_COLUMN);
    expect(x.m! - x.b!).toBe(ROAD_COLUMN);
    expect(x.tune).toBe(x.a);
    for (const n of layout.nodes) {
      expect(n.x).toBeGreaterThan(0);
      expect(n.x).toBeLessThan(320);
      expect(n.y).toBeGreaterThan(0);
      expect(n.y).toBeLessThan(160);
    }
  });

  it('ft_1_45.AC1 draws a needs link solid and a suggests link dotted, a test on a link with its state', () => {
    const layout = layoutOf(chain, { medals: { a: 'gold' } });
    expect(layout.links.map((l) => [l.from, l.to, l.kind, l.test ?? null])).toEqual([['a', 'b', 'needs', 'suggested'], ['b', 'm', 'needs', null], ['tune', 'b', 'suggests', null]]);
    expect(layoutOf(chain, { medals: { a: 'gold' }, tests: new Set(['steps-test']) }).links[0]!.test).toBe('passed');
  });

  it('ft_1_45.AC1 a test\'s gate takes a press at least as large as a node\'s and never over the nodes at its ends', () => {
    const node = 2 * ROAD_NODE + 2;
    expect(ROAD_GATE).toBeGreaterThanOrEqual(node);
    expect(ROAD_GATE).toBeLessThanOrEqual(ROAD_COLUMN - node);
  });

  it('ft_1_45.AC1 an open group draws the nodes it holds, a closed group is one node with its count done', () => {
    const grouped = plan([{ id: 's1', kind: 'group' }, lesson('a', 's1'), lesson('b', 's1'), lesson('c')], [needs('a', 'b'), needs('s1', 'c')]);
    expect(layoutOf(grouped).nodes.map((n) => n.id)).toEqual(['a', 'b', 'c']);
    const closed = layoutOf(grouped, { medals: { a: 'gold', b: 'gold' } });
    expect(closed.nodes.map((n) => [n.id, n.kind, n.count ?? null])).toEqual([['s1', 'group', { done: 2, of: 2 }], ['c', 'lesson', null]]);
    expect(closed.links.map((l) => [l.from, l.to])).toEqual([['s1', 'c']]);
  });

  it('ft_1_45.AC2 a long plan is paged by columns, and opens at the suggested node\'s page', () => {
    const ids = Array.from({ length: 12 }, (_, i) => `n${i}`);
    const long = plan(ids.map((id) => lesson(id)), ids.slice(1).map((id, i) => needs(ids[i]!, id)));
    const medals = Object.fromEntries(ids.slice(0, 9).map((id) => [id, 'gold']));
    const layout = layoutOf(long, { medals });
    expect(layout.pages).toBeGreaterThan(1);
    expect(layout.nodes.map((n) => n.id)).toContain('n9');
    expect(layout.nodes.find((n) => n.id === 'n9')!.state).toBe('suggested');
    // every node is on some page, once
    const seen = Array.from({ length: layout.pages }, (_, p) => layoutOf(long, { medals }, 320, 160, p).nodes.map((n) => n.id)).flat();
    expect(seen.sort()).toEqual([...ids].sort());
    // a page past the last shows the last
    expect(layoutOf(long, { medals }, 320, 160, 99).page).toBe(layout.pages - 1);
  });

  it('ft_1_45.AC2 a link to a node on another page is left out of this page', () => {
    const ids = Array.from({ length: 12 }, (_, i) => `n${i}`);
    const long = plan(ids.map((id) => lesson(id)), ids.slice(1).map((id, i) => needs(ids[i]!, id)));
    const layout = layoutOf(long, {}, 320, 160, 0);
    const shown = new Set(layout.nodes.map((n) => n.id));
    for (const l of layout.links) expect(shown.has(l.from) && shown.has(l.to)).toBe(true);
  });
});
