import { describe, expect, it } from 'vitest';
import { lintTags } from './tags';
import { makeRepo } from './testRepo';

const run = (files: Record<string, string>) => lintTags(makeRepo(files)).map((i) => `${i.file}:${i.line}`);

describe('work tags (d116)', () => {
  it('takes a tag of the right form in a doc and an example in a code span or a fenced block', () => {
    expect(run({ 'docs/a.md': '- TODO(R2): x\n- IDEA(painter): y\n- TODO(painter, Later): w\n`TODO(<who>, R2)`\n```\nTODO(who, when)\n```' })).toEqual([]);
  });

  it('fails a tag that names anyone but the painter, or a made-up release', () => {
    expect(run({ 'docs/a.md': '- TODO(architect, R2): x\n- TODO(painter, soon): y\n- TODO(soon): z' })).toEqual(['docs/a.md:1', 'docs/a.md:2', 'docs/a.md:3']);
  });

  it('lets code only point at the doc that holds the tag', () => {
    expect(run({ 'docs/features/ft_1_30-a.md': '- TODO(R3): x', 'docs/features/ft_1_31-a.md': '- TODO(painter): x', 'src/a.ts': '// first guesses (TODO(R3) in ft_1_30)\n// (`TODO(painter)` in ft_1_31)\n// TODO(R3): fit them' })).toEqual(['src/a.ts:3']);
  });

  it('fails a comment that points at a feature whose file holds no tag any more', () => {
    expect(run({ 'docs/features/ft_1_30-a.md': '- NEEDS-HUMAN: x', 'src/a.ts': '// TODO(R3) in ft_1_30' })).toEqual(['src/a.ts:1']);
  });
});
