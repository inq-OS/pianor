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
});
