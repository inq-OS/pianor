/**
 * The story as a DepDoodle chart (github.com/Fulviuus/depdoodle, file format 2) to sketch on, and what was changed in a saved one.
 * The `.story` files stay the master copy: nothing here writes them. The format is written from scratch, no DepDoodle code.
 */
import { thingsOf, type Story, type Thing } from '../../src/core/story';
import { columns } from './chart';

interface ChartNode {
  id: string; title: string; note: string; kind: 'puzzle' | 'gate' | 'reward'; color: string; prerequisiteMode: 'all' | 'any';
  narrativeReferences: string[]; x: number; y: number; width: number; height: number;
}
interface ChartEdge { id: string; from: string; to: string; label: string; tokenType: string; consumesToken?: boolean }
interface ChartTab {
  id: string; name: string; description: string; world: { width: number; height: number };
  nodes: ChartNode[]; edges: ChartEdge[]; groups: { id: string; name: string; color: string; nodeIds: string[]; hidden: boolean }[]; references: unknown[];
}
export interface ChartDoc { format: 'depdoodle.graph'; version: 2; title: string; description?: string; tabs: ChartTab[] }

/** DepDoodle's own box size and grid. */
const BOX = { width: 216, height: 120, right: 144, down: 48, edge: 96 } as const;
const HELP = 'A sketch of Pianor\'s puzzles. A box is a puzzle, a gate is where the story waits, an arrow means "comes after". '
  + 'Change boxes, arrows and memos as you like, save, and give the file back. The game is not changed by this file.';

const titleOf = (id: string): string => id.charAt(0).toUpperCase() + id.slice(1).replace(/-/g, ' ');

/** The thing's own lines in its file, without `after`, which the arrows say. */
function memo(thing: Thing, texts: ReadonlyMap<string, string>): string {
  const [file, line] = thing.from.split(':') as [string, string];
  const out: string[] = [];
  for (const raw of texts.get(file)!.split(/\r?\n/).slice(Number(line))) {
    const text = raw.replace(/(^|\s)#.*$/, '').trim();
    if (text.startsWith('[')) break;
    const pair = /^([^=\s]+)\s*=\s*(.*)$/.exec(text);
    if (pair && pair[1] !== 'after') out.push(`${pair[1]} = ${pair[2]}`);
  }
  // the box shows the first lines: what is played and with what before where it stands
  const rank = ['play', 'tool', 'meter', 'clue.en', 'done.en', 'clue.et', 'done.et', 'at'];
  return out.sort((a, b) => rank.indexOf(a.split(' ')[0]!) - rank.indexOf(b.split(' ')[0]!)).join('\n');
}

export function storyChart(story: Story, texts: ReadonlyMap<string, string>): ChartDoc {
  const things = thingsOf(story), column = new Map(columns(things)), rows = new Map<number, number>();
  // a thing that waits for nothing stands just left of what it leads to, so its arrow is short
  for (const { id, after } of things) {
    const next = things.filter((thing) => thing.after.includes(id)).map((thing) => column.get(thing.id)!);
    if (after.length === 0 && next.length > 0) column.set(id, Math.min(...next) - 1);
  }
  const nodes = things.map((thing): ChartNode => {
    const across = column.get(thing.id)!, row = rows.get(across) ?? 0, wait = thing.kind === 'wait';
    rows.set(across, row + 1);
    return {
      id: thing.id, title: titleOf(thing.id), note: memo(thing, texts), kind: wait ? 'gate' : 'puzzle', color: wait ? '#5b7c99' : '#8264b4',
      prerequisiteMode: 'all', narrativeReferences: [], x: BOX.edge + across * (BOX.width + BOX.right), y: BOX.edge + row * (BOX.height + BOX.down),
      width: BOX.width, height: BOX.height,
    };
  });
  const edges = things.flatMap((thing) => thing.after.map((up) => ({ id: `${up}--${thing.id}`, from: up, to: thing.id, label: '', tokenType: 'access' })));
  const groups = story.parts.map((part) => ({
    id: `part-${part.id}`, name: `Part ${part.id}${part.open ? '' : ' (power users only)'}`, color: '#8a8f98', nodeIds: part.things.map((t) => t.id), hidden: false,
  }));
  const world = {
    width: Math.max(1680, ...nodes.map((n) => n.x + n.width + BOX.edge)),
    height: Math.max(1040, ...nodes.map((n) => n.y + n.height + BOX.edge)),
  };
  return {
    format: 'depdoodle.graph', version: 2, title: 'Pianor puzzles', description: HELP,
    tabs: [{ id: 'story', name: 'Story', description: HELP, world, nodes, edges, groups, references: [] }],
  };
}

const lines = (note: string): string[] => note.split('\n').map((l) => l.trim()).filter(Boolean);

/** What differs between the chart made from today's files and a saved one, in plain words; where boxes stand does not count. */
export function chartChanges(made: ChartDoc, saved: ChartDoc): string[] {
  if (saved.format !== 'depdoodle.graph' || saved.version !== 2) throw new Error('not a DepDoodle chart of format version 2');
  const out: string[] = [];
  const all = <T>(doc: ChartDoc, of: (tab: ChartTab) => T[]): T[] => doc.tabs.flatMap(of);
  const before = new Map(all(made, (t) => t.nodes).map((n) => [n.id, n]));
  // a box in another tab may carry the same id, so what is new there is told under its own title
  const now = new Map(saved.tabs.flatMap((tab, i) => tab.nodes.map((n) => [i === 0 ? n.id : `${tab.id}/${n.id}`, n] as const)));
  const name = (id: string): string => `"${(now.get(id) ?? before.get(id))?.title ?? id}"`;
  for (const [id, node] of now) {
    const was = before.get(id);
    if (!was) out.push(`new: ${name(id)} (${node.kind})`, ...lines(node.note).map((l) => `    + ${l}`));
    else {
      if (was.title !== node.title) out.push(`renamed: "${was.title}" is now "${node.title}"`);
      if (was.kind !== node.kind) out.push(`${name(id)} was a ${was.kind} and is now a ${node.kind}`);
      const old = lines(was.note), next = lines(node.note);
      const gone = old.filter((l) => !next.includes(l)), added = next.filter((l) => !old.includes(l));
      if (gone.length + added.length > 0) out.push(`memo of ${name(id)}:`, ...gone.map((l) => `    - ${l}`), ...added.map((l) => `    + ${l}`));
    }
    if (node.prerequisiteMode === 'any') out.push(`${name(id)} is set to any-of: the story cannot say "any one of", only all of them`);
    if (node.narrativeReferences?.length) out.push(`${name(id)} has narrative references: the story does not keep them`);
  }
  for (const id of before.keys()) if (!now.has(id)) out.push(`taken away: ${name(id)}`);
  const arrows = (doc: ChartDoc) => new Map(doc.tabs.flatMap((tab, i) => tab.edges.map((e) => {
    const full = (id: string) => (i === 0 ? id : `${tab.id}/${id}`);
    return [`${full(e.from)} ${full(e.to)}`, { ...e, from: full(e.from), to: full(e.to) }] as const;
  })));
  const oldArrows = arrows(made), newArrows = arrows(saved);
  for (const [key, e] of newArrows) {
    if (!oldArrows.has(key)) out.push(`${name(e.to)} now comes after ${name(e.from)}`);
    if (e.consumesToken) out.push(`the arrow ${name(e.from)} to ${name(e.to)} is used up: the story cannot use a thing up`);
    if (e.label) out.push(`the arrow ${name(e.from)} to ${name(e.to)} is named "${e.label}": the story does not keep arrow names`);
  }
  for (const [key, e] of oldArrows) if (!newArrows.has(key)) out.push(`${name(e.to)} no longer comes after ${name(e.from)}`);
  if (saved.tabs.length > 1) out.push(`there are ${saved.tabs.length} tabs: the story has no tabs, only parts`);
  if (all(saved, (t) => t.references).length > 0) out.push('there are links between tabs: they are not "comes after" and the story does not keep them');
  // a box added or taken away is told above, so a group differs only over the boxes both have
  const both = new Set([...before.keys()].filter((id) => now.has(id)));
  const groupsOf = (doc: ChartDoc) => all(doc, (t) => t.groups).map((g) => `${g.name}: ${g.nodeIds.filter((id) => both.has(id)).sort().join(', ')}`).sort().join('; ');
  if (groupsOf(made) !== groupsOf(saved)) out.push(`groups are now: ${groupsOf(saved) || 'none'}`);
  return out;
}
