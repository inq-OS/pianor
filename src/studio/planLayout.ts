/**
 * Where the boxes of a plan stand on the plans desk (ft_1_43 rule 5): laid out by what comes after what, from the top down,
 * each unit a frame round its boxes (dagre, d328). The desk never keeps places: the order alone decides them, so a board is
 * always tidy. Pure: no DOM.
 */
import dagre from '@dagrejs/dagre';
import type { Plan, PlanLink } from '../core/plans/plan';

export const BOX = { w: 200, h: 48 } as const;
const FRAME_HEAD = 26;
const MARGIN = 20;

export interface BoardBox { readonly id: string; readonly unit: boolean; readonly x: number; readonly y: number; readonly w: number; readonly h: number }
export interface BoardWay { readonly link: PlanLink; readonly points: readonly { readonly x: number; readonly y: number }[] }
export interface Board { readonly boxes: readonly BoardBox[]; readonly ways: readonly BoardWay[]; readonly w: number; readonly h: number }

export function layoutBoard(plan: Plan): Board {
  const graph = new dagre.graphlib.Graph({ compound: true, multigraph: true });
  graph.setGraph({ rankdir: 'TB', ranksep: 46, nodesep: 28, marginx: MARGIN, marginy: MARGIN + FRAME_HEAD });
  const held = (id: string) => plan.nodes.filter((n) => n.group === id).map((n) => n.id);
  const frame = new Set(plan.nodes.filter((n) => n.kind === 'group' && held(n.id).length > 0).map((n) => n.id));
  // put in last first: the layout then sets boxes side by side in the plan's order from the left
  const last = [...plan.nodes].reverse();
  for (const { id } of last) graph.setNode(id, frame.has(id) ? {} : { width: BOX.w, height: BOX.h });
  for (const { id, group } of last) if (group !== undefined && frame.has(group)) graph.setParent(id, group);
  // a way to or from a unit is laid as the ways of the boxes it begins or ends with: the layout joins boxes, not frames
  const ends = (id: string, side: 'from' | 'to'): string[] => {
    if (!frame.has(id)) return [id];
    const inside = held(id), other = side === 'from' ? 'from' : 'to';
    const at = inside.filter((m) => !plan.links.some((l) => l[other] === m && inside.includes(side === 'from' ? l.to : l.from)));
    return (at.length > 0 ? at : inside).flatMap((m) => ends(m, side));
  };
  for (const { from, to } of [...plan.links].reverse()) for (const a of ends(from, 'from')) for (const b of ends(to, 'to')) if (a !== b) graph.setEdge(a, b, { minlen: frame.has(from) || frame.has(to) ? 2 : 1 });
  dagre.layout(graph);
  const boxes = plan.nodes.map(({ id }): BoardBox => {
    const { x, y, width, height } = graph.node(id) as { x: number; y: number; width: number; height: number };
    const head = frame.has(id) ? FRAME_HEAD : 0;
    return { id, unit: frame.has(id), x: x - width / 2, y: y - height / 2 - head / 2, w: width, h: height + head / 2 };
  });
  const at = new Map(boxes.map((b) => [b.id, b]));
  const ways = plan.links.flatMap((link): BoardWay[] => {
    const a = at.get(link.from), b = at.get(link.to);
    if (!a || !b) return [];
    const from = { x: a.x + a.w / 2, y: a.y + a.h }, to = { x: b.x + b.w / 2, y: b.y };
    const between = a.unit || b.unit ? [] : ((graph.edge(link.from, link.to) as { points?: { x: number; y: number }[] } | undefined)?.points ?? []).slice(1, -1);
    return [{ link, points: [from, ...between, to] }];
  });
  const { width = 0, height = 0 } = graph.graph() as { width?: number; height?: number };
  return { boxes, ways, w: Math.max(width, BOX.w + 2 * MARGIN), h: Math.max(height, BOX.h + 2 * MARGIN) };
}

export interface OutlineRow { readonly id: string; readonly inside: readonly OutlineRow[] }

/** The plan as a list, in the order the board reads: from the top down, side by side from the left, a unit with its boxes under it. */
export function outlineOf(plan: Plan): OutlineRow[] {
  const at = new Map(layoutBoard(plan).boxes.map((b) => [b.id, b])), units = new Set(plan.nodes.filter((n) => n.kind === 'group').map((n) => n.id));
  const rows = (group: string | null): OutlineRow[] => plan.nodes
    .filter((n) => (n.group !== undefined && units.has(n.group) ? n.group : null) === group)
    .sort((a, b) => at.get(a.id)!.y - at.get(b.id)!.y || at.get(a.id)!.x - at.get(b.id)!.x)
    .map(({ id }) => ({ id, inside: units.has(id) ? rows(id) : [] }));
  return rows(null);
}

/** The point halfway along a way. */
export function middleOf(points: BoardWay['points']): { x: number; y: number } {
  const parts = points.slice(1).map((to, i) => ({ from: points[i]!, to, long: Math.hypot(to.x - points[i]!.x, to.y - points[i]!.y) }));
  let left = parts.reduce((sum, p) => sum + p.long, 0) / 2;
  for (const { from, to, long } of parts) {
    if (left <= long && long > 0) return { x: from.x + ((to.x - from.x) * left) / long, y: from.y + ((to.y - from.y) * left) / long };
    left -= long;
  }
  return points[0]!;
}

/** The box an arrow key goes to from `id`: the nearest that way, the left one of two as near; null at the edge. */
export function nextBox(board: Board, id: string, key: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'): string | null {
  const middle = (b: BoardBox) => ({ x: b.x + b.w / 2, y: b.unit ? b.y : b.y + b.h / 2 });
  const from = board.boxes.find((b) => b.id === id);
  if (!from) return board.boxes[0]?.id ?? null;
  const at = middle(from), upright = key === 'ArrowUp' || key === 'ArrowDown', sign = key === 'ArrowDown' || key === 'ArrowRight' ? 1 : -1;
  const far = board.boxes.filter((b) => b.id !== id).map((b) => {
    const to = middle(b), along = sign * (upright ? to.y - at.y : to.x - at.x), aside = Math.abs(upright ? to.x - at.x : to.y - at.y);
    return { id: b.id, along, cost: Math.round(along + 2 * aside), x: to.x };
  }).filter((b) => b.along > 1);
  return far.sort((a, b) => a.cost - b.cost || a.x - b.x)[0]?.id ?? null;
}
