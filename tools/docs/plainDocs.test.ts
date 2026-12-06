import { describe, expect, it } from 'vitest';
import { lintPlainDocs } from './plainDocs';
import { makeRepo } from './testRepo';

const fm = (lines: string[]): string => `---\n${lines.join('\n')}\n---\n# Doc\n`;

describe('lintPlainDocs', () => {
  it('takes a title in a plain doc\'s front matter and complains about anything else', () => {
    const repo = makeRepo({
      'docs/ok.md': fm(['title: "T"']),
      'docs/none.md': '# plain',
      'docs/unknown.md': fm(['colour: "red"']),
      'docs/covers.md': fm(['covers: ["src/"]']),
      'docs/broken.md': '---\nnot front matter\n---\n',
      'docs/features/ft_0_01-a.md': '---\nid: "ft_0_01"\n---\n',
    });
    const issues = lintPlainDocs(repo);
    expect(issues.map((i) => i.file)).toEqual(['docs/unknown.md', 'docs/covers.md', 'docs/broken.md']);
  });
});
