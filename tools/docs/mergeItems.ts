/**
 * The conflicts git leaves in a doc, taken item by item. A feature file is dense lists: one rule, criterion, table row or
 * tag is one line, and a paragraph is one line. Git calls it a conflict when two branches change lines that touch, so a
 * tag deleted next to a tag that was edited stopped a merge although nobody disagreed. Here each conflict is read again as
 * items: one that only one side changed is taken from that side, one that both changed is merged sentence by sentence, and
 * new items of both sides are both kept. Whatever the two sides really disagree on stays a conflict: the same sentence
 * changed twice, an item changed here and deleted there, one number given to two new rules or criteria.
 */

/** Merges three texts of one sentence a line; null on a conflict. */
export type CleanMerge = (base: string, ours: string, theirs: string) => string | null;

type Pair = { base: number; side: number };

/** The name an item keeps when its text changes: a criterion's id, a front matter key, a rule's number, a row's first cell. */
export function itemId(line: string): string | null {
  const criterion = /^\s*- (?:\[.\] )?\*\*((?:ft|core)_\w+\.AC\d+)\*\*/.exec(line);
  if (criterion) return criterion[1] as string;
  const key = /^(id|title|scope|effort|status|completeness|depends_on|summary|name|description):/.exec(line);
  if (key) return `${key[1] as string}:`;
  const rule = /^(\s*\d+)\. /.exec(line);
  if (rule) return `${rule[1] as string}.`;
  const row = /^\|([^|]+)\|/.exec(line);
  if (row) return `|${(row[1] as string).replace(/\(.*?\)/g, '').trim()}`;
  return null;
}

const isHeading = (line: string): boolean => /^#+ /.test(line);
/** The row of dashes under a table's head. */
const isRule = (line: string): boolean => /^\|[\s:|-]+$/.test(line);
/** A line that belongs to the item above it. */
const isBelow = (line: string): boolean => /^\s+\S/.test(line);

const words = (line: string): string[] => line.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [];

/** How much of two lines is the same words, 0 to 1. */
function likeness(a: string, b: string): number {
  const [x, y] = [words(a), words(b)];
  if (x.length + y.length === 0) return 0;
  const left = new Map<string, number>();
  for (const w of x) left.set(w, (left.get(w) ?? 0) + 1);
  let same = 0;
  for (const w of y) {
    const n = left.get(w) ?? 0;
    if (n > 0) {
      same++;
      left.set(w, n - 1);
    }
  }
  return (2 * same) / (x.length + y.length);
}

/** Two lines that are one item in two versions, and how sure that is; 0 when they are not. */
function sameItem(a: string, b: string): number {
  if (a === b) return a.trim() === '' ? 0.1 : 3;
  const [x, y] = [itemId(a), itemId(b)];
  if (x !== null || y !== null) return x === y ? 2 : 0;
  const like = likeness(a, b);
  return like >= 0.5 ? like : 0;
}

/** The items of the base found again on a side, in order (the best common sequence). */
function pairs(base: string[], side: string[]): Pair[] {
  const best = Array.from({ length: base.length + 1 }, () => new Array<number>(side.length + 1).fill(0));
  const at = (i: number, j: number): number => (best[i] as number[])[j] as number;
  const fit = (i: number, j: number): number => sameItem(base[i] as string, side[j] as string);
  for (let i = base.length - 1; i >= 0; i--) {
    for (let j = side.length - 1; j >= 0; j--) {
      const s = fit(i, j);
      (best[i] as number[])[j] = Math.max(at(i + 1, j), at(i, j + 1), s > 0 ? s + at(i + 1, j + 1) : 0);
    }
  }
  const out: Pair[] = [];
  for (let i = 0, j = 0; i < base.length && j < side.length; ) {
    const s = fit(i, j);
    if (s > 0 && at(i, j) === s + at(i + 1, j + 1)) out.push({ base: i++, side: j++ });
    else if (at(i, j) === at(i + 1, j)) i++;
    else j++;
  }
  return out;
}

/** A side as changes of the base: what each base item became (null: deleted), and what was added before each (last: at the end). */
function changes(base: string[], side: string[]): { now: (string | null)[]; added: string[][] } {
  const now = new Array<string | null>(base.length).fill(null);
  const added = Array.from({ length: base.length + 1 }, (): string[] => []);
  let from = 0;
  let gap = 0;
  for (const p of pairs(base, side)) {
    (added[gap] as string[]).push(...side.slice(from, p.side));
    now[p.base] = side[p.side] as string;
    from = p.side + 1;
    gap = p.base + 1;
  }
  (added[gap] as string[]).push(...side.slice(from));
  return { now, added };
}

/** One item both sides changed: sentence by sentence (a table row cell by cell too). The higher percent of a feature stands. */
function mergeLine(base: string, ours: string, theirs: string, merge: CleanMerge): string | null {
  const percent = [ours, theirs].map((l) => /^completeness: (\d+)$/.exec(l)?.[1]);
  if (percent[0] !== undefined && percent[1] !== undefined) return Number(percent[0]) >= Number(percent[1]) ? ours : theirs;
  const pieces = (line: string): string => `${line.split(/(?<=[.;:!?)|])(?= )/).join('\n')}\n`;
  const merged = merge(pieces(base), pieces(ours), pieces(theirs));
  return merged === null ? null : merged.replace(/\n/g, '');
}

/** The lines two sides both hold word for word, in order. */
const shared = (ours: string[], theirs: string[]): string[] =>
  pairs(ours, theirs).filter((p) => ours[p.base] === theirs[p.side]).map((p) => ours[p.base] as string);


/**
 * New lines of both sides in one place where one side at least wrote a new section: each side stays whole, a section after
 * the other side's loose items. Null when a side has loose items before its section too, or both use one heading or id.
 */
function mergeSections(ours: string[], theirs: string[]): string[] | null {
  const [a, b] = [ours, theirs].map((lines) => ({ lines, section: lines.some(isHeading), opens: isHeading(lines.find((l) => l.trim() !== '') ?? '') }));
  if (!a || !b || (a.section && !a.opens) || (b.section && !b.opens)) return null;
  const names = (lines: string[]): string[] => lines.filter((l) => isHeading(l) || /\.AC\d+$/.test(itemId(l) ?? '')).map((l) => itemId(l) ?? l);
  if (names(ours).some((n) => names(theirs).includes(n))) return null;
  return a.section && !b.section ? [...theirs, ...ours] : [...ours, ...theirs];
}

/**
 * The new items of both sides in one place, ours first, one that both wrote alike once; null when they gave one name to two
 * items, wrote one item in two ways, or hold the same line below items that may differ.
 */
function mergeAdded(ours: string[], theirs: string[], merge: CleanMerge): string[] | null {
  const text = (lines: string[]): string[] => lines.filter((l) => l.trim() !== '');
  const [a, b] = [text(ours), text(theirs)];
  if (a.length === 0) return theirs;
  if (b.length === 0 || ours.join('\n') === theirs.join('\n')) return ours;
  if ([...a, ...b].some(isHeading)) return mergeSections(ours, theirs);
  const both = shared(ours, theirs);
  if (both.some(isBelow)) return null;
  if (text(both).length > 0) return mergeItems(both, ours, theirs, merge);
  for (const x of a) for (const y of b) if (sameItem(x, y) > 0) return null;
  // Lines that belong to the item above come right after it, before the other side's new items.
  if (!isBelow(b[0] as string) || a.every(isBelow)) return [...ours, ...theirs];
  return isBelow(a[0] as string) ? null : [...theirs, ...ours];
}

/**
 * Whether a side moved an item of the base or gave its text another number: one line of the base is gone from its place,
 * and nearly the same words stand in a line that is not that item's new version. The other side's change can then not be
 * laid on it by place or number.
 */
function moved(base: string[], side: { now: (string | null)[]; added: string[][] }): boolean {
  const body = (line: string): string => line.replace(/^\s*\d+\. /, '');
  const kept = (i: number): boolean => side.now[i] !== null && likeness(body(base[i] as string), body(side.now[i] as string)) >= 0.5;
  const gone = base.filter((line, i) => words(line).length > 0 && !kept(i));
  const fresh = [...side.added.flat(), ...side.now.filter((line, i): line is string => line !== null && !kept(i))];
  return gone.some((x) => fresh.some((y) => likeness(body(x), body(y)) >= 0.8));
}

/**
 * An item both sides added at different places is kept once, where ours has it; false when the two are one item in two ways,
 * or when the line belongs to a new section or to the item above it.
 */
function onceOnly(ours: string[][], theirs: string[][]): boolean {
  const sections = [...ours, ...theirs].flat().some(isHeading);
  for (const [i, lines] of ours.entries()) {
    for (const x of lines) {
      if (x.trim() === '') continue;
      for (const [j, others] of theirs.entries()) {
        if (i === j) continue;
        if (others.some((y) => (x !== y || sections || isBelow(x)) && sameItem(x, y) > 0)) return false;
        theirs[j] = others.filter((y) => y !== x);
      }
    }
  }
  return true;
}

/** A line and the item of the base it is a version of (itself when it is new). */
type Named = { line: string; item: string };

type Places = Map<string, number>;

/** How often each item stands under which heading and which item above it. */
function places(lines: Named[]): Places {
  const out: Places = new Map();
  let [heading, above] = ['', ''];
  for (const { line, item } of lines) {
    if (line.trim() === '') continue;
    if (isHeading(line)) [heading, above] = [item, ''];
    else if (!isBelow(line)) above = item;
    const place = [heading, above, item].join('\n');
    out.set(place, (out.get(place) ?? 0) + 1);
  }
  return out;
}

/**
 * The proof of a merge: every item stands, as often as it should, under the heading and the item it had on the side that
 * wrote it. Lines are paired by likeness, which can slip on lines that repeat, so no merge is handed out without it.
 */
function inPlace(base: string[], sides: [string[], string[]], merged: Named[]): boolean {
  const named = (side: string[]): Named[] => {
    const of = new Map(pairs(base, side).map((p) => [p.side, base[p.base] as string]));
    return side.map((line, i) => ({ line, item: of.get(i) ?? line }));
  };
  const [was, x, y, now] = [named(base), named(sides[0]), named(sides[1]), merged].map(places) as [Places, Places, Places, Places];
  return [...new Set([was, x, y, now].flatMap((p) => [...p.keys()]))].every((place) => {
    const [w, a, b, n] = [was, x, y, now].map((p) => p.get(place) ?? 0) as [number, number, number, number];
    return a === w ? n === b : (b === w || a === b) && n === a;
  });
}

/** Whether two lines of one text carry the same name and the lines of that name are not the same on all three sides. */
function sharedName(texts: string[][]): boolean {
  const byName = texts.map((lines) => {
    const out = new Map<string, string[]>();
    for (const line of lines) {
      const id = isRule(line) ? null : itemId(line);
      if (id !== null) out.set(id, [...(out.get(id) ?? []), line]);
    }
    return out;
  });
  const names = byName.flatMap((m) => [...m].filter(([, lines]) => lines.length > 1).map(([id]) => id));
  return names.some((id) => new Set(byName.map((m) => (m.get(id) ?? []).join('\n'))).size > 1);
}

/** One conflict merged item by item, or null when the two sides disagree. */
export function mergeItems(base: string[], ours: string[], theirs: string[], merge: CleanMerge): string[] | null {
  if ([...base, ...ours, ...theirs].some((l) => /^\s*(```|~~~)/.test(l))) return null; // code is not a list of items
  if (sharedName([base, ours, theirs])) return null;
  const [a, b] = [changes(base, ours), changes(base, theirs)];
  // A table made on both sides is for a person.
  if ([a, b].every((side) => side.added.flat().some(isRule))) return null;
  if (moved(base, a) || moved(base, b) || !onceOnly(a.added, b.added)) return null;
  const out: Named[] = [];
  for (let i = 0; i <= base.length; i++) {
    const added = mergeAdded(a.added[i] as string[], b.added[i] as string[], merge);
    if (added === null) return null;
    out.push(...added.map((line) => ({ line, item: line })));
    if (i === base.length) break;
    const was = base[i] as string;
    // Both took the item away and both wrote something in its place: two answers to one question, not two new items.
    const wrote = (side: string[][]): string => [...(side[i] as string[]), ...(side[i + 1] as string[])].filter((l) => l.trim() !== '').join('\n');
    if (was.trim() !== '' && a.now[i] === null && b.now[i] === null && wrote(a.added) && wrote(b.added) && wrote(a.added) !== wrote(b.added)) return null;
    const [p, q] = [a.now[i] as string | null, b.now[i] as string | null];
    let line = p === was ? q : p;
    if (p !== q && p !== was && q !== was) {
      line = p === null || q === null ? null : mergeLine(was, p, q, merge);
      if (line === null) return null;
    }
    if (line !== null) out.push({ line, item: was });
  }
  return inPlace(base, [ours, theirs], out) ? out.map((n) => n.line) : null;
}

/** A merged text with git's conflict marks in diff3 style: each conflict its items can settle is settled, the others stay. */
export function settleConflicts(marked: string, merge: CleanMerge): { text: string; conflicts: boolean } {
  const lines = marked.split('\n');
  const out: string[] = [];
  let conflicts = false;
  let fenced = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] as string;
    if (!line.startsWith('<<<<<<< ')) {
      if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
      out.push(line);
      continue;
    }
    const find = (mark: string, from: number): number => lines.findIndex((l, j) => j > from && l.startsWith(mark));
    const [old, half, end] = [find('||||||| ', i), find('=======', i), find('>>>>>>> ', i)];
    const whole = old > i && half > old && end > half;
    const settled = whole && !fenced ? mergeItems(lines.slice(old + 1, half), lines.slice(i + 1, old), lines.slice(half + 1, end), merge) : null;
    if (settled === null) conflicts = true;
    const last = end > i ? end : lines.length - 1;
    out.push(...(settled ?? lines.slice(i, last + 1)));
    i = last;
  }
  return { text: out.join('\n'), conflicts };
}
