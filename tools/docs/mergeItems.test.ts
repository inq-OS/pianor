import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { itemId, mergeItems, settleConflicts, type CleanMerge } from './mergeItems.ts';

/** Git's merge of three texts with its conflict marks, as the command-line driver runs it. */
const dir = mkdtempSync(join(tmpdir(), 'pianor-items-'));
const git = (base: string, ours: string, theirs: string): { text: string; conflicts: boolean } => {
  const [a, o, b] = ['ours', 'base', 'theirs'].map((n) => join(dir, n)) as [string, string, string];
  writeFileSync(a, ours);
  writeFileSync(o, base);
  writeFileSync(b, theirs);
  try {
    execFileSync('git', ['merge-file', '--diff3', a, o, b], { stdio: 'ignore' });
    return { text: readFileSync(a, 'utf8'), conflicts: false };
  } catch {
    return { text: readFileSync(a, 'utf8'), conflicts: true };
  }
};
const clean: CleanMerge = (base, ours, theirs) => {
  const r = git(base, ours, theirs);
  return r.conflicts ? null : r.text;
};
const merge = (base: string[], ours: string[], theirs: string[]): string[] | null => mergeItems(base, ours, theirs, clean);

const [one, two, three] = [
  '- TODO(R2): the map shows the ear quest beside its gate.',
  '- TODO(R3): a grand staff with the arrows on is looked at. The bass arrows may meet the ledger lines.',
  '- IDEA: a second fox for the harder pieces.',
] as [string, string, string];

describe('conflicts settled item by item', () => {
  it('takes a tag deleted on one side next to a tag edited or added on the other', () => {
    const edited = two.replace('R3', 'R2');
    expect(merge([one, two], [two], [one, edited])).toEqual([edited]);
    expect(merge([one, two], [two], [one, two, three])).toEqual([two, three]);
    expect(merge([one, two], [one], [two])).toEqual([]);
  });

  it('keeps the new items of both sides, ours first, and one that both wrote alike once', () => {
    expect(merge([], [one], [three])).toEqual([one, three]);
    expect(merge([], [one, two], [one, three])).toEqual([one, two, three]);
    expect(merge([one], [two], [one, two])).toEqual([two]);
  });

  it('merges one item that both changed in different sentences, and a table row in different cells', () => {
    const [ours, theirs] = [two.replace('looked at', 'checked'), two.replace('may meet', 'meet')];
    const rule = 'One. Two. Three. Four.';
    expect(merge([rule], [rule.replace('One', 'First')], [rule.replace('Four', 'Last')])).toEqual(['First. Two. Three. Last.']);
    expect(merge(['| 1 | the core | medium | open |'], ['| 1 (built) | the core | medium | open |'], ['| 1 | the core | medium | done |'])).toEqual(['| 1 (built) | the core | medium | done |']);
    // sentences that touch: git calls that a conflict, and so do we
    expect(merge([two], [ours], [theirs])).toBeNull();
  });

  it('keeps the higher percent of a feature', () => {
    expect(merge(['completeness: 40'], ['completeness: 60'], ['completeness: 55'])).toEqual(['completeness: 60']);
    expect(merge(['completeness: 40'], ['completeness: 60'], ['completeness: 100'])).toEqual(['completeness: 100']);
  });

  it('stays a conflict when both changed the same sentence, or one changed what the other deleted', () => {
    expect(merge([one], [one.replace('ear', 'touch')], [one.replace('ear', 'mend')])).toBeNull();
    expect(merge([one], [], [one.replace('ear', 'touch')])).toBeNull();
    expect(merge(['The door is red.'], ['Nobody knocks here.'], ['A bell hangs outside.'])).toBeNull();
  });

  it('stays a conflict when one number or id went to two new items, or a new section has the same heading on both sides', () => {
    expect(merge([], ['5. **Left hand first.**'], ['5. **A slower click.**'])).toBeNull();
    expect(merge([], ['- **ft_1_99.AC3** A win is kept.'], ['- **ft_1_99.AC3** The fox sleeps.'])).toBeNull();
    expect(merge([], ['', '## d999', '', 'The door opens.'], ['', '## d999', '', 'The boat waits.'])).toBeNull();
    expect(merge([], [one], [one.replace('beside', 'under')])).toBeNull();
    expect(merge([one], ['5. **Left hand first.**', one], [one, '5. **A slower click.**'])).toBeNull();
  });

  it('keeps two new sections apart, each whole, though they share lines', () => {
    const section = (id: string, rule: string): string[] => ['', `## ${id}`, '', rule, '', 'Check: untestable: a rule of the work'];
    const [boats, names] = [section('d901', '**Boats are blue.**'), section('d902', '**Reports name the tester.**')];
    expect(merge([], boats, names)).toEqual([...boats, ...names]);
    expect(merge(['Last.'], ['Last.', ...boats], ['Last.', ...names])).toEqual(['Last.', ...boats, ...names]);
    // a new item goes before the other side's new section, not under it
    expect(merge([one], [one, ...boats], [one, three])).toEqual([one, three, ...boats]);
    const table = (row: string): string[] => ['| A | B |', '|---|---|', row];
    expect(merge([], table('| boat | blue |'), table('| door | red |'))).toBeNull();
    // the same line in two sections at different places is not one item
    expect(merge([one], [...boats, one], [one, ...names])).toBeNull();
  });

  it('stays a conflict when rules were numbered again or an item was moved, since a number then names another rule', () => {
    const [a, b, c] = ['The left hand waits for the right.', 'A slower click helps nobody here.', 'Every bar pays as a line read does.'];
    expect(merge([`1. ${a}`, `2. ${b}`, `3. ${c}`], [`1. ${a}`, `2. ${c}`], [`1. ${a}`, `2. ${b}`])).toBeNull();
    expect(merge([`1. ${a}`, `2. ${b}`], [`1. ${a}`, `2. ${c}`, `3. ${b}`], [`1. ${a}`, `2. ${b} Truly.`])).toBeNull();
    expect(merge([one, two], [two, one], [two])).toBeNull();
  });

  it('stays a conflict when a side deleted a section the other wrote in, or both made a table, or gave two items the same line below them', () => {
    const boats = ['## d901', '', '**Boats are blue.**', '', 'Check: untestable: a rule of the work'];
    expect(merge(['Last.', '', ...boats], ['Last.'], ['Last.', '', ...boats, '', 'A second coat is allowed.'])).toBeNull();
    const table = (row: string): string[] => ['| A | B |', '|---|---|', row];
    expect(merge([one], [...table('| boat | blue |'), one], [one, ...table('| door | red |')])).toBeNull();
    const below = '  - Checked by eye.';
    expect(merge([], [one, below], [three, below])).toBeNull();
    expect(merge([two], [one, below, two], [two, three, below])).toBeNull();
    expect(merge([], [one, below], [one, below])).toEqual([one, below]);
    // a line below the item above comes before the other side's new item
    expect(merge([one], [one, two], [one, below])).toEqual([one, below, two]);
  });

  it('stays a conflict when rows or rules share a name and one of them changed, since an edit could land on the other', () => {
    const row = (kind: string, level: number): string => `| Puuvaim | ${kind} | 2 | right | ${level} |`;
    expect(merge([row('greeting', 1), row('farewell', 1)], [row('long farewell', 1)], [row('greeting', 3), row('farewell', 1)])).toBeNull();
    expect(merge([row('greeting', 1), row('farewell', 1), one], [row('greeting', 1), row('farewell', 1)], [row('greeting', 1), row('farewell', 1), one, three])).toEqual([row('greeting', 1), row('farewell', 1), three]);
  });

  it('leaves every line under its own heading and item, or a conflict, for sections, items and lines below them edited at random (property)', async () => {
    type Item = { line: string; below: string[] };
    type Section = { heading: string; items: Item[] };
    const draw = fc.array(fc.nat(1 << 20), { minLength: 40, maxLength: 40 });
    await fc.assert(
      fc.property(draw, (numbers) => {
        let at = 0;
        const next = (n: number): number => (numbers[at++ % numbers.length] as number) % n;
        let made = 0;
        const line = (): string => `w${++made} x${made} y${made}`;
        const item = (): Item => ({ line: `- ${line()}`, below: next(3) > 0 ? [] : [next(2) > 0 ? `  - ${line()}` : '  - Checked by eye.'] });
        const section = (): Section => ({ heading: `## ${line()}`, items: Array.from({ length: 1 + next(3) }, item) });
        const edit = (from: Section[]): Section[] => {
          const doc = structuredClone(from);
          for (let n = 1 + next(3); n > 0; n--) {
            const items = (doc[next(doc.length)] as Section).items;
            const what = next(5);
            if (what === 0) doc.splice(1 + next(doc.length), 0, section());
            else if (what === 1 && doc.length > 1) doc.splice(1, 1);
            else if (what === 2) items.splice(next(items.length + 1), 0, item());
            else if (what === 3) items.splice(next(items.length || 1), 1);
            else items[0]?.below.push(`  - ${line()}`);
          }
          return doc;
        };
        const text = (doc: Section[]): string[] =>
          doc.flatMap((s, i) => [...(i > 0 ? ['', s.heading, ''] : []), ...s.items.flatMap((x) => [x.line, ...x.below]), '', 'Check: untestable: a rule of the work']);
        /** Every line with its heading and the item it stands below, and how often. */
        const places = (lines: string[]): Map<string, number> => {
          const out = new Map<string, number>();
          let [heading, parent] = ['', ''];
          for (const l of lines.filter((x) => x !== '')) {
            if (l.startsWith('#')) [heading, parent] = [l, ''];
            else if (!l.startsWith(' ')) parent = l;
            const key = [heading, parent, l].join(' > ');
            out.set(key, (out.get(key) ?? 0) + 1);
          }
          return out;
        };
        const base = [section(), ...(next(2) > 0 ? [section()] : [])];
        const sides = [base, edit(base), edit(base)].map(text) as [string[], string[], string[]];
        const merged = mergeItems(...sides, () => null);
        if (merged === null) return;
        const [b, o, t, m] = [...sides, merged].map(places) as [Map<string, number>, Map<string, number>, Map<string, number>, Map<string, number>];
        for (const key of new Set([...b.keys(), ...o.keys(), ...t.keys(), ...m.keys()])) {
          const [was, x, y] = [b, o, t].map((p) => p.get(key) ?? 0) as [number, number, number];
          expect([key, m.get(key) ?? 0]).toEqual([key, x === was ? y : x]);
        }
      }),
      { numRuns: 1000 },
    );
  });

  it('stays a conflict when a line was added under an item the other side deleted, or inside code', () => {
    expect(merge([one], [one, '  - its size is settled by eye.'], [])).toBeNull();
    const [boat, eye] = ['- A boat.', '  - Checked by eye.'];
    expect(merge([one, eye, boat, eye, ''], [one, eye, '', '## New', '', '- A door.', eye, ''], [one, eye, boat, eye, three, eye, ''])).toBeNull();
    expect(merge(['```'], ['```', 'a'], ['```', 'b'])).toBeNull();
    const code = '```\n<<<<<<< ours\na\n||||||| base\n=======\nb\n>>>>>>> theirs\n```';
    expect(settleConflicts(code, clean)).toEqual({ text: code, conflicts: true });
  });

  it('settles one conflict of a text and leaves the marks of another', () => {
    const doc = (first: string[], last: string): string => ['# Doc', '', ...first, '', 'Between.', '', 'Still between.', '', last, ''].join('\n');
    const marked = git(doc([one, two], 'End.'), doc([two], 'End here.'), doc([one, two.replace('R3', 'R2')], 'End there.')).text;
    const r = settleConflicts(marked, clean);
    expect(r.conflicts).toBe(true);
    expect(r.text.match(/^<<<<<<< /gm)).toHaveLength(1);
    expect(r.text).toContain(`# Doc\n\n${two.replace('R3', 'R2')}\n\nBetween.`);
    expect(settleConflicts('no marks\n', clean)).toEqual({ text: 'no marks\n', conflicts: false });
  });

  it('names a criterion, a front matter key, a rule and a table row, and nothing else', () => {
    expect(['- **core_08.AC5** x', '- [ ] **ft_1_02a.AC1** x', 'status: "a"', '  12. x', '| 3 (built) | x |', '- x', 'Text: x'].map(itemId)).toEqual(
      ['core_08.AC5', 'ft_1_02a.AC1', 'status:', '  12.', '|3', null, null],
    );
  });

  it('gives a side back whole when the other changed nothing, and never loses or doubles an item both kept (property)', async () => {
    const pool = Array.from({ length: 8 }, (_, i) => `- item ${'abcdefgh'[i] as string}${i} word${i} thing${i}`);
    const list = fc.subarray(pool);
    const run: CleanMerge = () => null;
    await fc.assert(
      fc.property(list, list, list, (base, ours, theirs) => {
        expect(mergeItems(base, ours, base, run)).toEqual(ours);
        expect(mergeItems(base, base, theirs, run)).toEqual(theirs);
        const both = mergeItems(base, ours, theirs, run);
        if (both === null) return; // both replaced one item
        for (const item of pool) {
          const kept = base.includes(item) ? ours.includes(item) && theirs.includes(item) : ours.includes(item) || theirs.includes(item);
          expect(both.filter((l) => l === item)).toHaveLength(kept ? 1 : 0);
        }
      }),
    );
  });
});
