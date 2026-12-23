/**
 * The way a walker takes over the island (ft_1_24.AC5): the shortest one along the paths, stepping on at the place nearest
 * to where it starts and off at the one nearest to where it goes. Pure; any plane with paths will do (the measured island
 * or the map's drawn one).
 */
import { distance, type WorldPoint } from './world.ts';

export interface Path { readonly points: readonly WorldPoint[] }

/** A path's end this near another path (metres) meets it, over the yard or the grass it ends at. */
export const END_METRES = 50;

/** A place on a path: its segment and how far along it (0 to 1). */
interface Foot { readonly path: number; readonly segment: number; readonly along: number; readonly at: WorldPoint }

function nearestOn(points: readonly WorldPoint[], path: number, p: WorldPoint): Foot {
  let best: Foot | null = null;
  for (let segment = 0; segment + 1 < points.length; segment++) {
    const a = points[segment]!, b = points[segment + 1]!, dx = b.x - a.x, dy = b.y - a.y, long = dx * dx + dy * dy;
    const along = long === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / long));
    const at = { x: a.x + along * dx, y: a.y + along * dy };
    if (!best || distance(p, at) < distance(p, best.at)) best = { path, segment, along, at };
  }
  if (!best) throw new Error('a path needs two points');
  return best;
}

/** Where two paths cross between their points: the place on each. */
function crossings(a: readonly WorldPoint[], i: number, b: readonly WorldPoint[], j: number): [Foot, Foot][] {
  const out: [Foot, Foot][] = [];
  for (let m = 0; m + 1 < a.length; m++) for (let n = 0; n + 1 < b.length; n++) {
    const p = a[m]!, q = b[n]!, px = a[m + 1]!.x - p.x, py = a[m + 1]!.y - p.y, qx = b[n + 1]!.x - q.x, qy = b[n + 1]!.y - q.y, turn = px * qy - py * qx;
    const s = ((q.x - p.x) * qy - (q.y - p.y) * qx) / turn, t = ((q.x - p.x) * py - (q.y - p.y) * px) / turn;
    if (!(s >= 0 && s <= 1 && t >= 0 && t <= 1)) continue;
    const at = { x: p.x + s * px, y: p.y + s * py };
    out.push([{ path: i, segment: m, along: s, at }, { path: j, segment: n, along: t, at }]);
  }
  return out;
}

/** Every place where one can step from path to path or on and off them, with the ways between them. */
class Graph {
  readonly at: WorldPoint[] = [];
  private readonly next: { readonly to: number; readonly metres: number }[][] = [];

  add(p: WorldPoint): number {
    this.next.push([]);
    return this.at.push(p) - 1;
  }

  link(a: number, b: number): void {
    const metres = distance(this.at[a]!, this.at[b]!);
    this.next[a]!.push({ to: b, metres });
    this.next[b]!.push({ to: a, metres });
  }

  /** The shortest way from `a` to `b` as places (Dijkstra; a graph of some hundred places needs no queue); null when there is none. */
  shortest(a: number, b: number): number[] | null {
    const far = this.at.map(() => Infinity), from = this.at.map(() => -1), open = new Set([a]);
    far[a] = 0;
    while (open.size > 0) {
      const here = [...open].reduce((m, n) => (far[n]! < far[m]! ? n : m));
      if (here === b) break;
      open.delete(here);
      for (const { to, metres } of this.next[here]!) {
        if (far[here]! + metres >= far[to]!) continue;
        far[to] = far[here]! + metres;
        from[to] = here;
        open.add(to);
      }
    }
    if (far[b] === Infinity) return null;
    const way: number[] = [];
    for (let n = b; n !== -1; n = from[n]!) way.unshift(n);
    return way;
  }
}

/** The way from `from` to `to` over `paths`, its ends included; straight when no path leads there. A path's end within `join` of another path meets it. */
export function wayBetween(paths: readonly Path[], from: WorldPoint, to: WorldPoint, join = END_METRES): WorldPoint[] {
  const graph = new Graph(), stops: { foot: Foot; node: number }[] = [];
  const stepOn = (p: WorldPoint, foot: Foot): void => {
    const node = graph.add(foot.at);
    stops.push({ foot, node });
    graph.link(graph.add(p), node);
  };
  const nearest = (p: WorldPoint): Foot | undefined => paths.map((w, i) => nearestOn(w.points, i, p)).sort((a, b) => distance(p, a.at) - distance(p, b.at))[0];
  const start = nearest(from), end = nearest(to);
  if (!start || !end) return [from, to];
  stepOn(from, start);
  const begin = graph.at.length - 1;
  stepOn(to, end);
  const goal = graph.at.length - 1;
  const meet = (a: Foot, b: Foot): void => {
    const here = graph.add(a.at), there = graph.add(b.at);
    stops.push({ foot: a, node: here }, { foot: b, node: there });
    graph.link(here, there);
  };
  paths.forEach((path, i) => paths.slice(0, i).forEach((other, j) => crossings(path.points, i, other.points, j).forEach(([a, b]) => meet(a, b))));
  paths.forEach((path, i) => {
    const ends: Foot[] = [{ path: i, segment: 0, along: 0, at: path.points[0]! }, { path: i, segment: path.points.length - 2, along: 1, at: path.points.at(-1)! }];
    for (const end of ends) paths.forEach((other, j) => {
      const foot = nearestOn(other.points, j, end.at);
      if (i !== j && distance(end.at, foot.at) <= join) meet(end, foot);
    });
  });
  paths.forEach((path, i) => {
    let last = -1;
    path.points.forEach((p, k) => {
      const point = graph.add(p);
      if (last >= 0) {
        for (const { node } of stops.filter((s) => s.foot.path === i && s.foot.segment === k - 1).sort((a, b) => a.foot.along - b.foot.along)) {
          graph.link(last, node);
          last = node;
        }
        graph.link(last, point);
      }
      last = point;
    });
  });
  const way = graph.shortest(begin, goal)?.map((n) => graph.at[n]!) ?? [from, to];
  return way.filter((p, i) => i === 0 || distance(p, way[i - 1]!) > 0);
}

/** The place `metres` along `way` (its end when it is shorter), and whether it goes east there. */
export function alongWay(way: readonly WorldPoint[], metres: number): { readonly at: WorldPoint; readonly east: boolean } {
  let left = metres;
  for (let i = 0; i + 1 < way.length; i++) {
    const a = way[i]!, b = way[i + 1]!, long = distance(a, b);
    if (left <= long || i + 2 === way.length) {
      const part = long === 0 ? 1 : Math.min(1, Math.max(0, left) / long);
      return { at: { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part }, east: b.x >= a.x };
    }
    left -= long;
  }
  return { at: way[0]!, east: true };
}

/** How long a way is, in metres. */
export function wayLength(way: readonly WorldPoint[]): number {
  return way.reduce((sum, p, i) => (i === 0 ? 0 : sum + distance(way[i - 1]!, p)), 0);
}
