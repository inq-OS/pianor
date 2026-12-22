/**
 * The student's road laid out (ft_1_45 rules 2, 3 and 6): each node of a plan placed in a column one further than the
 * furthest node it waits on, the nodes of a column spread down it in the plan's order, and the links between the nodes
 * shown. A group still open draws the nodes it holds; a closed group (done) is one node with its count done. A plan wider
 * than the box is paged by columns, opening at the page of the step suggested next. Every value is in art pixels. Pure: no
 * engine, no DOM.
 */
import { dependencies, type NodeKind, type Plan } from '../plans/plan';
import type { LinkTestState, Road, RoadState } from '../plans/road';

/** The distance between two columns, and the most between two nodes of a column. */
export const ROAD_COLUMN = 44;
export const ROAD_ROW = 30;
/** A node's radius. */
export const ROAD_NODE = 9;
/** The side of the square a press on a link's test gate may land in: the widest that stays clear of the nodes at its ends. */
export const ROAD_GATE = 22;
/** The room kept free at each side of the box. */
const MARGIN = 14;

export interface RoadLayoutNode {
  readonly id: string;
  readonly kind: NodeKind;
  readonly ref?: string;
  readonly state: RoadState;
  /** The node's centre. */
  readonly x: number;
  readonly y: number;
  /** A closed group's nodes: how many are done, of how many. */
  readonly count?: { readonly done: number; readonly of: number };
}

export interface RoadLayoutLink {
  readonly from: string;
  readonly to: string;
  readonly kind: 'needs' | 'suggests';
  /** The test the link carries, by its state. */
  readonly test?: LinkTestState;
}

export interface RoadLayout {
  readonly nodes: readonly RoadLayoutNode[];
  readonly links: readonly RoadLayoutLink[];
  /** The page shown and how many there are. */
  readonly page: number;
  readonly pages: number;
}

/** The layout of `plan`'s road in a box of `box.w` by `box.h`; with no `page`, the page of the step suggested next. */
export function roadLayout(plan: Plan, road: Road, box: { readonly w: number; readonly h: number }, page?: number): RoadLayout {
  const stateOf = new Map(road.nodes.map((n) => [n.id, n.state]));
  const groupOf = new Map(plan.nodes.map((n) => [n.id, n.group]));
  const closed = (id: string) => plan.nodes.some((n) => n.group === id) && stateOf.get(id) === 'done';
  // the node a node is drawn as: its outermost closed group, itself, or none (an open group, which draws what it holds)
  const shownAs = (id: string): string | null => {
    let shown: string | null = null;
    for (let at = groupOf.get(id); at !== undefined; at = groupOf.get(at)) if (closed(at)) shown = at;
    if (shown !== null) return shown;
    const node = plan.nodes.find((n) => n.id === id)!;
    return node.kind === 'group' && !closed(id) ? null : id;
  };
  const drawn = plan.nodes.filter((n) => shownAs(n.id) === n.id);

  // a column one further than the furthest node it waits on (its needs, and for a group the nodes it holds)
  const deps = dependencies(plan);
  const depth = new Map<string, number>();
  const depthOf = (id: string): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    const value = Math.max(-1, ...deps.get(id)!.map(depthOf)) + 1;
    depth.set(id, value);
    return value;
  };
  const columns = [...new Set(drawn.map((n) => depthOf(n.id)))].sort((a, b) => a - b);
  const columnOf = (id: string) => columns.indexOf(depthOf(id));

  const perPage = Math.max(1, Math.floor((box.w - 2 * MARGIN) / ROAD_COLUMN));
  const pages = Math.max(1, Math.ceil(columns.length / perPage));
  const next = road.suggested ?? road.suggestedTest?.to ?? null;
  const nextShown = next === null ? null : shownAs(next);
  const opening = nextShown === null ? 0 : Math.floor(columnOf(nextShown) / perPage);
  const at = Math.min(pages - 1, Math.max(0, page ?? opening));
  const first = at * perPage;
  const used = Math.min(perPage, columns.length - first);
  const left = Math.round((box.w - used * ROAD_COLUMN) / 2 + ROAD_COLUMN / 2);

  const nodes: RoadLayoutNode[] = [];
  for (let c = first; c < first + used; c++) {
    const inColumn = drawn.filter((n) => columnOf(n.id) === c);
    const row = Math.min(ROAD_ROW, (box.h - 2 * MARGIN) / Math.max(1, inColumn.length));
    const top = box.h / 2 - (row * (inColumn.length - 1)) / 2;
    inColumn.forEach((n, i) => {
      const held = plan.nodes.filter((m) => m.kind !== 'group' && shownAs(m.id) === n.id && m.id !== n.id);
      nodes.push({
        id: n.id, kind: n.kind, ...(n.ref === undefined ? {} : { ref: n.ref }), state: stateOf.get(n.id)!,
        x: left + (c - first) * ROAD_COLUMN, y: Math.round(top + i * row),
        ...(n.kind === 'group' ? { count: { done: held.filter((m) => stateOf.get(m.id) === 'done').length, of: held.length } } : {}),
      });
    });
  }

  // in the plan's order, as the keyboard steps through them
  const order = new Map(plan.nodes.map((n, i) => [n.id, i]));
  nodes.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  const onPage = new Set(nodes.map((n) => n.id));
  const links: RoadLayoutLink[] = [];
  for (const link of plan.links) {
    const from = shownAs(link.from), to = shownAs(link.to);
    if (from === null || to === null || from === to || !onPage.has(from) || !onPage.has(to)) continue;
    if (links.some((l) => l.from === from && l.to === to)) continue;
    const test = link.test === undefined ? undefined : road.tests.find((t) => t.from === link.from && t.to === link.to && t.test === link.test)?.state;
    links.push({ from, to, kind: link.kind, ...(test === undefined ? {} : { test }) });
  }
  return { nodes, links, page: at, pages };
}
