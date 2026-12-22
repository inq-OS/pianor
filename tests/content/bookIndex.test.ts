// Covers ft_1_59.AC2: the book index holds the points the scorer gives today.
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pointsOf } from '../../src/core/difficulty';
import { BOOK_INDEX_FILE, readBookIndex } from '../../tools/corpus/bookCheck';

describe('the stored book index (ft_1_59.AC2)', () => {
  it('ft_1_59.AC2 gives each number the points of its score by the limits in the game', () => {
    const index = readBookIndex(join(__dirname, '../../content/corpus', BOOK_INDEX_FILE));
    // the stored score is rounded, so a number on a limit may stand one point off
    const stale = index.numbers.filter((n) => n.profile && Math.abs(pointsOf(n.profile.score) - n.profile.points) > 1).map((n) => n.id);
    expect(stale, 'run `npm run books:check`, then `npx tsx tools/analysis/found-loads-cli.ts`').toEqual([]);
  });
});
