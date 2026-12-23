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

const isHeading = (line: string): boolean => /^#+ /.test(line);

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
 * items, wrote one item in two ways, or each made a table.
 */
function mergeAdded(ours: string[], theirs: string[], merge: CleanMerge): string[] | null {
  const text = (lines: string[]): string[] => lines.filter((l) => l.trim() !== '');
  const [a, b] = [text(ours), text(theirs)];
  if (a.length === 0) return theirs;
  if (b.length === 0 || ours.join('\n') === theirs.join('\n')) return ours;
  if ([...a, ...b].some(isHeading)) return mergeSections(ours, theirs);
  if ([a, b].every((lines) => lines.some((l) => /^\|[\s:|-]+$/.test(l)))) return null;
  const both = shared(ours, theirs);
  if (text(both).length > 0) return mergeItems(both, ours, theirs, merge);
  for (const x of a) for (const y of b) if (sameItem(x, y) > 0) return null;
  return [...ours, ...theirs];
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
 * or when a side wrote a new section, whose lines are its own.
 */
function onceOnly(ours: string[][], theirs: string[][]): boolean {
  const sections = [...ours, ...theirs].flat().some(isHeading);
  for (const [i, lines] of ours.entries()) {
    for (const x of lines) {
      if (x.trim() === '') continue;
      for (const [j, others] of theirs.entries()) {
        if (i === j) continue;
        if (others.some((y) => (x !== y || sections) && sameItem(x, y) > 0)) return false;
        theirs[j] = others.filter((y) => y !== x);
      }
    }
  }
  return true;
}

/** One conflict merged item by item, or null when the two sides disagree. */
export function mergeItems(base: string[], ours: string[], theirs: string[], merge: CleanMerge): string[] | null {
  if ([...base, ...ours, ...theirs].some((l) => /^\s*(```|~~~)/.test(l))) return null; // code is not a list of items
  const [a, b] = [changes(base, ours), changes(base, theirs)];
  if (moved(base, a) || moved(base, b) || !onceOnly(a.added, b.added)) return null;
  const out: string[] = [];
  for (let i = 0; i <= base.length; i++) {
    const [x, y] = [a.added[i] as string[], b.added[i] as string[]];
    const added = mergeAdded(x, y, merge);
    if (added === null) return null;
    // A line added under an item (indented) that the other side deleted has lost its parent.
    const orphan = (lines: string[], other: (string | null)[]): boolean => i > 0 && other[i - 1] === null && lines.some((l) => /^\s+\S/.test(l));
    if (orphan(x, b.now) || orphan(y, a.now)) return null;
    out.push(...added);
    if (i === base.length) break;
    const was = base[i] as string;
    // Both took the item away and both wrote something in its place: two answers to one question, not two new items.
    const wrote = (side: string[][]): string => [...(side[i] as string[]), ...(side[i + 1] as string[])].filter((l) => l.trim() !== '').join('\n');
    if (was.trim() !== '' && a.now[i] === null && b.now[i] === null && wrote(a.added) && wrote(b.added) && wrote(a.added) !== wrote(b.added)) return null;
    const [p, q] = [a.now[i] as string | null, b.now[i] as string | null];
    if (p === q || q === was) {
      if (p !== null) out.push(p);
    } else if (p === was) {
      if (q !== null) out.push(q);
    } else {
      const both = p === null || q === null ? null : mergeLine(was, p, q, merge);
      if (both === null) return null;
      out.push(both);
    }
  }
  return out;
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
