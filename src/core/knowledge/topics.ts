/**
 * The topic graph (core_14 rule 1, contract in `docs/architect/program-curriculum.md` section 3): every topic the store can
 * hold (the learning catalog's ids; a teacher's own `t-<slug>` topics come with the studio, core_17), joined by `needs` (from
 * the lessons and, later, the plans) and by `encompasses` with a weight (practising `from` exercises `to`). Neither kind of
 * link may form a loop, and every id must be a known topic; content loading fails with the ids named (core_14.AC1). Pure: no
 * DOM, no engine. Never saved.
 */

/** A learning-catalog id (`G1`), or a teacher's own topic (`t-<slug>`). */
export type TopicId = string;

/** Practising `from` exercises `to`, by `weight` (0..1). */
export interface Encompasses {
  readonly from: TopicId;
  readonly to: TopicId;
  readonly weight: number;
}

export interface TopicGraph {
  readonly topics: ReadonlySet<TopicId>;
  /** The topics each topic needs, as its sources name them; a topic that needs nothing has no entry. */
  readonly needs: ReadonlyMap<TopicId, readonly TopicId[]>;
  readonly encompasses: readonly Encompasses[];
}

/**
 * Builds the graph and checks it: an unknown id anywhere, a weight outside 0..1, or a loop of needs or of encompassing links
 * throws, naming the ids. `needs` may name a topic more than once (a lesson and a plan); its needs are joined.
 */
export function topicGraph(
  topics: readonly TopicId[],
  needs: readonly { readonly topic: TopicId; readonly needs: readonly TopicId[] }[],
  encompasses: readonly Encompasses[],
): TopicGraph {
  const known = new Set(topics);
  const unknown: TopicId[] = [];
  const check = (id: TopicId) => {
    if (!known.has(id) && !unknown.includes(id)) unknown.push(id);
  };
  for (const n of needs) [n.topic, ...n.needs].forEach(check);
  for (const e of encompasses) [e.from, e.to].forEach(check);
  if (unknown.length > 0) throw new Error(`unknown topics: ${unknown.join(', ')}`);
  for (const e of encompasses) {
    if (!(e.weight >= 0 && e.weight <= 1)) throw new Error(`the encompassing link ${e.from} → ${e.to} has a weight outside 0 to 1: ${e.weight}`);
  }

  const needsOf = new Map<TopicId, TopicId[]>();
  for (const n of needs) {
    const list = needsOf.get(n.topic) ?? [];
    for (const id of n.needs) if (!list.includes(id)) list.push(id);
    needsOf.set(n.topic, list);
  }
  const encompassed = new Map<TopicId, TopicId[]>();
  for (const e of encompasses) encompassed.set(e.from, [...(encompassed.get(e.from) ?? []), e.to]);

  const needLoop = findLoop(topics, needsOf);
  if (needLoop) throw new Error(`a loop of needs: ${needLoop.join(' → ')}`);
  const encompassLoop = findLoop(topics, encompassed);
  if (encompassLoop) throw new Error(`a loop of encompassing links: ${encompassLoop.join(' → ')}`);
  return { topics: known, needs: needsOf, encompasses: [...encompasses] };
}

/**
 * The first loop found walking the links from each id in the order given, as its ids with the first repeated at the end; null
 * when there is none. Any graph of string ids: the topic graph here, a plan's needs (core_16).
 */
export function findLoop(ids: readonly string[], links: ReadonlyMap<string, readonly string[]>): string[] | null {
  const done = new Set<string>();
  const path: string[] = [];
  const walk = (id: string): string[] | null => {
    const at = path.indexOf(id);
    if (at >= 0) return [...path.slice(at), id];
    if (done.has(id)) return null;
    path.push(id);
    for (const next of links.get(id) ?? []) {
      const loop = walk(next);
      if (loop) return loop;
    }
    path.pop();
    done.add(id);
    return null;
  };
  for (const id of ids) {
    const loop = walk(id);
    if (loop) return loop;
  }
  return null;
}
