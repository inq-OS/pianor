import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('the music theory reference (docs/knowledge/theory)', () => {
  it('ft_1_28.AC4 has a circle-of-fifths page that the knowledge index links', () => {
    expect(existsSync('docs/knowledge/theory/circle-of-fifths.md')).toBe(true);
    expect(readFileSync('docs/knowledge/README.md', 'utf8')).toContain('(theory/circle-of-fifths.md)');
  });
});
