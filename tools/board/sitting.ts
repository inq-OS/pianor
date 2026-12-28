/**
 * The two docs behind the first pages of the maintainer's board (`humanBoard.ts`): the sitting at the real keyboard
 * (`docs/hardware-test-checklist.md`) and the Estonian lines nobody has read (`docs/estonian-to-read.md`). Each doc
 * says its own format at its top; here it is read, and a line that does not fit is an error that names it.
 */
import type { HumanItem } from './humanBoard';

/** A `NEEDS-HUMAN` tag that a step or a group asks about: a piece of its file's name and some of its words. */
export interface Cover { file: string; words: string }
export interface Question { text: string; answers: string[] }
export interface Step { id: string; title: string; press: string; expect: string; frees: string; asks: Question[]; sounds: { file: string; what: string }[]; covers: Cover[] }
export interface Part { title: string; lead: string; steps: Step[] }

export interface Doubt { key: string; suggestion: string; why: string }
export interface LineGroup { id: string; title: string; where: string; keys: string[]; titles: string; covers: Cover[]; doubts: Doubt[] }
export interface Line { key: string; en: string; et: string; doubt?: Doubt }
export interface ReadGroup extends LineGroup { lines: Line[] }

const HEAD = /^### ([a-z][a-z0-9-]*): (.+)$/;
const FIELD = /^- ([A-Z][a-z]+): (.+)$/;

function fail(what: string, line: number, text: string): never {
  throw new Error(`${what}, line ${line}: ${text}`);
}

function coverOf(value: string, line: number): Cover {
  const m = /^(\S+) "(.+)"$/.exec(value);
  return m ? { file: m[1]!, words: m[2]! } : fail('Covers wants a file and words in quotes', line, value);
}

/** The parts of the sitting, up to the first heading after them that is no part (the appendix). */
export function sittingOf(markdown: string): Part[] {
  const parts: Part[] = [];
  let open = false;
  let step: Step | null = null;
  markdown.split('\n').forEach((text, i) => {
    const line = i + 1;
    if (text.startsWith('## ')) {
      const title = /^## Part: (.+)$/.exec(text)?.[1];
      open = title !== undefined;
      step = null;
      if (title !== undefined) parts.push({ title, lead: '', steps: [] });
      return;
    }
    if (!open || text.trim() === '') return;
    const part = parts.at(-1)!;
    const head = HEAD.exec(text);
    if (head) {
      step = { id: head[1]!, title: head[2]!, press: '', expect: '', frees: '', asks: [], sounds: [], covers: [] };
      part.steps.push(step);
      return;
    }
    const field = FIELD.exec(text);
    if (!step) {
      if (field || text.startsWith('#')) fail('A part starts with plain text or a step', line, text);
      part.lead = `${part.lead} ${text}`.trim();
      return;
    }
    if (!field) fail('A step holds only its list items', line, text);
    const [, name, value] = field as unknown as [string, string, string];
    if (name === 'Press') step.press = value;
    else if (name === 'Expect') step.expect = value;
    else if (name === 'Frees') step.frees = value;
    else if (name === 'Covers') step.covers.push(coverOf(value, line));
    else if (name === 'Sound') {
      const [file, what] = value.split(' | ');
      if (!file || !what) fail('Sound wants a file, a bar and what it is', line, text);
      step.sounds.push({ file, what });
    } else if (name === 'Ask') {
      const m = /^(.*?)\s*\[([^\]]+)\]$/.exec(value);
      step.asks.push(m ? { text: m[1]!, answers: m[2]!.split('/').map((a) => a.trim()) } : { text: value, answers: [] });
    } else fail(`Unknown item ${name}`, line, text);
  });
  return parts;
}

/** The groups of Estonian lines to read. */
export function lineGroupsOf(markdown: string): LineGroup[] {
  const groups: LineGroup[] = [];
  markdown.split('\n').forEach((text, i) => {
    const line = i + 1;
    const head = HEAD.exec(text);
    if (head) {
      groups.push({ id: head[1]!, title: head[2]!, where: '', keys: [], titles: '', covers: [], doubts: [] });
      return;
    }
    const group = groups.at(-1);
    if (!group || text.trim() === '') return;
    const field = FIELD.exec(text) ?? fail('A group holds only its list items', line, text);
    const name = field[1]!, value = field[2]!;
    const codes = [...value.matchAll(/`([^`]+)`/g)].map((m) => m[1]!);
    if (name === 'Where') group.where = value;
    else if (name === 'Keys') group.keys = codes;
    else if (name === 'Titles') group.titles = codes[0] ?? fail('Titles wants a file in backticks', line, text);
    else if (name === 'Covers') group.covers.push(coverOf(value, line));
    else if (name === 'Doubt') {
      const m = /^`([^`]+)` "([^"]+)" (\S.*)$/.exec(value);
      group.doubts.push(m ? { key: m[1]!, suggestion: m[2]!, why: m[3]! } : fail('Doubt wants a key, a line in quotes and a reason', line, text));
    } else fail(`Unknown item ${name}`, line, text);
  });
  return groups;
}

type Words = Readonly<Record<string, string>>;

const patternOf = (key: string) => new RegExp(`^${key.split('*').map((s) => s.replace(/[.]/g, '\\.')).join('.*')}$`);

/** Every group with its lines: a key goes to the first group that names it, and one with nothing to read is left out. */
export function linesToRead(groups: readonly LineGroup[], en: Words, et: Words, titles: (file: string) => readonly Line[] = () => []): ReadGroup[] {
  const taken = new Set<string>();
  return groups.map((g) => {
    const patterns = g.keys.map(patternOf);
    const doubted = new Map(g.doubts.map((d) => [d.key, d]));
    const lines = Object.keys(et).filter((key) => !taken.has(key) && patterns.some((p) => p.test(key))).flatMap((key): Line[] => {
      taken.add(key);
      const line = { key, en: en[key] ?? '', et: et[key]! };
      if (line.en === line.et || !/\p{L}/u.test(line.et.replace(/\{[^}]*\}/g, ''))) return doubted.has(key) ? [{ ...line, doubt: doubted.get(key)! }] : [];
      return [doubted.has(key) ? { ...line, doubt: doubted.get(key)! } : line];
    });
    return { ...g, lines: [...(g.titles === '' ? [] : titles(g.titles)), ...lines] };
  });
}

const namesIn = (s: string) => [...new Set([...s.matchAll(/\{([^}|]+)/g)].map((m) => m[1]!))].sort().join();

/** The NEEDS-HUMAN items a step or a group asks about already, so the board does not ask twice. */
export function coveredBy(covers: readonly Cover[], items: readonly HumanItem[]): Set<HumanItem> {
  return new Set(items.filter((i) => covers.some((c) => i.file.split('/').at(-1)!.includes(c.file) && i.text.includes(c.words))));
}

/** What no longer holds in the two docs: ids used twice, tags and strings that are gone, suggestions that lose a value. */
export function staleIn(parts: readonly Part[], groups: readonly ReadGroup[], items: readonly HumanItem[]): string[] {
  const steps = parts.flatMap((p) => p.steps);
  const ids = [...steps, ...groups].map((x) => x.id);
  const out = ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `${id}: the id is used twice`);
  for (const s of steps) if (s.asks.length === 0) out.push(`${s.id}: asks nothing`);
  for (const x of [...steps, ...groups]) for (const c of x.covers) if (coveredBy([c], items).size === 0) out.push(`${x.id}: no NEEDS-HUMAN tag in ${c.file} says "${c.words}"`);
  for (const g of groups) {
    if (g.lines.length === 0) out.push(`${g.id}: no line to read`);
    for (const d of g.doubts) {
      const line = g.lines.find((l) => l.key === d.key);
      if (!line) out.push(`${g.id}: ${d.key} is no line of this group`);
      else if (line.et === d.suggestion) out.push(`${g.id}: ${d.key} says that already`);
      else if (namesIn(line.et) !== namesIn(d.suggestion)) out.push(`${g.id}: the suggestion for ${d.key} has other values in braces`);
    }
  }
  return out;
}
