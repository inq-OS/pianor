import { describe, expect, it } from 'vitest';
import { plan, pullOf } from './takeMain.ts';

const main = [
  { sha: 'a1', subject: 'A red door (#11)' },
  { sha: 'b2', subject: 'A direct commit' },
  { sha: 'c3', subject: 'A blue boat (#12)' },
];

describe('taking main into a branch', () => {
  it('reads the pull request of a squash from the end of its subject only', () => {
    expect(['A door (#11)', 'Undo "A door (#11)"', 'A door #11', ''].map(pullOf)).toEqual([11, null, null, null]);
  });

  it('is one ordinary merge when main holds nothing of the branch', () => {
    expect(plan(main, () => false, 'origin/main')).toEqual([{ merge: 'origin/main', keepOurs: false }]);
  });

  it('merges main up to a squash of the branch\'s own work, records the squash with our files, then goes on, oldest first', () => {
    expect(plan(main, (_, n) => n === 12, 'origin/main')).toEqual([
      { merge: 'c3^', keepOurs: false },
      { merge: 'c3', keepOurs: true },
      { merge: 'origin/main', keepOurs: false },
    ]);
    expect(plan(main, () => true, 'origin/main').map((s) => s.merge)).toEqual(['a1^', 'a1', 'c3^', 'c3', 'origin/main']);
  });
});
