import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deadPointers, itemsIn, netChange, oddTags, tally, waitsOn } from './todo';

const texts = (md: string) => itemsIn('docs/a.md', md).map((i) => `${i.kind}|${i.who}|${i.release}|${i.text}`);

describe('the list of work tags (d116)', () => {
  it('reads each tag of a doc with its kind, painter and release', () => {
    expect(texts('- TODO(R2): one\n- TODO(painter, R3): two\n- TODO: three\n* NEEDS-HUMAN: four\n- IDEA(Later): five\n- KERI-TODO: six')).toEqual([
      'TODO||R2|one',
      'TODO|painter|R3|two',
      'TODO|||three',
      'NEEDS-HUMAN|||four',
      'IDEA||Later|five',
      'KERI-TODO|||six',
    ]);
  });

  it('reads a tag inside a paragraph or a table cell, up to the next tag on its line', () => {
    expect(texts('Built. TODO(R2): a rule. NEEDS-HUMAN: a try.\n| x | TODO(R3): a cell | y |')).toEqual(['TODO||R2|a rule.', 'NEEDS-HUMAN|||a try.', 'TODO||R3|a cell']);
  });

  it('leaves out examples in code spans and fences, and a mention with no text of its own', () => {
    expect(texts('`TODO(R2): x`\n```\n- TODO(R2): y\n```\nsee the TODO(R2) in core_01, a `TODO` tag')).toEqual([]);
  });

  it('says which lines hold a tag it cannot read, never a pointer to a tag kept elsewhere', () => {
    expect(oddTags('x (TODO(R2), a slice)\n- `TODO(painter, R2)`: a look\n- TODO(R2): fine\nsee `TODO(R3)` in core_01\nthe TODO(R2) below\nthe tags `TODO(R2)`, `TODO(R3)` and the like\n1. `IDEA(Later)` **A thing**')).toEqual([1, 2, 7]);
  });

  it('names the features a tag waits on, never its own', () => {
    const [a, b] = itemsIn('docs/features/ft_1_32-x.md', '- TODO(R2): waits on core_08 and ft_1_32.\n- TODO(R2): as ft_1_20 does.');
    expect(waitsOn(a!)).toEqual(['core_08']);
    expect(waitsOn(b!)).toEqual([]);
  });

  it('counts by kind and release', () => {
    expect(tally(itemsIn('docs/a.md', '- TODO(R2): a\n- TODO(R2): b\n- TODO(painter, R2): c\n- IDEA: d'))).toEqual([
      ['TODO(R2)', 2],
      ['IDEA', 1],
      ['TODO(painter, R2)', 1],
    ]);
  });

  it('tells what was added and what went between two states, a moved line being neither', () => {
    const before = itemsIn('docs/a.md', '- TODO(R2): a\n- TODO(R2): b');
    const after = [...itemsIn('docs/b.md', '- TODO(R3): a'), ...itemsIn('docs/a.md', '- TODO(R2): c')];
    const net = netChange(before, after);
    expect(net.added.map((i) => i.text)).toEqual(['c']);
    expect(net.gone.map((i) => i.text)).toEqual(['b']);
  });

  it('finds a comment in the code that points at a doc holding no tag', () => {
    const items = itemsIn('docs/features/core_01-x.md', '- TODO(R2): a');
    const sources = new Map([['src/a.ts', '// TODO(R2) in core_01\n// TODO(R2) in core_02: gone']]);
    expect(deadPointers(sources, items)).toEqual([{ file: 'src/a.ts', line: 2, id: 'core_02' }]);
  });

  it('counts the change from main as it stood that day, not from a branch merged later', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pianor-todo-'));
    const run = (command: string, args: string[], day = 1): string => {
      const at = `2000-01-${String(day).padStart(2, '0')}T12:00:00Z`;
      const who = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com' };
      const r = spawnSync(command, args, { cwd: dir, encoding: 'utf8', env: { ...process.env, ...who, GIT_AUTHOR_DATE: at, GIT_COMMITTER_DATE: at } });
      if (r.status !== 0) throw new Error(r.stderr);
      return r.stdout;
    };
    const write = (name: string, text: string, day: number): void => {
      writeFileSync(join(dir, 'docs', name), text);
      run('git', ['add', '-A']);
      run('git', ['commit', '-qm', name], day);
    };
    try {
      run('git', ['init', '-q', '-b', 'main']);
      mkdirSync(join(dir, 'docs'));
      write('a.md', '- TODO(R2): a red door.\n', 1);
      run('git', ['checkout', '-q', '-b', 'side']);
      write('b.md', '- TODO(R2): a blue boat.\n', 5);
      run('git', ['checkout', '-q', 'main']);
      write('c.md', 'No tag here.\n', 3);
      run('git', ['merge', '-q', '--no-ff', '--no-edit', 'side'], 10);
      const out = run(process.execPath, [join(process.cwd(), 'node_modules/tsx/dist/cli.mjs'), join(process.cwd(), 'tools/docs/todo-cli.ts'), '--since', '2000-01-07']);
      expect(out).toContain('1 then, 1 new or reworded, 0 gone');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
