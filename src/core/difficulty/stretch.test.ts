// Covers core_22.AC13.
import { describe, expect, it } from 'vitest';
import { stretch } from './index';

describe('where a passage is above a student (core_22.AC13)', () => {
  it('core_22.AC13 lists each ladder whose demand is above the level of the student there, by how many levels, the widest first', () => {
    expect(stretch({ reading: 12, values: 3, intervals: 5 }, { reading: 4, values: 3, intervals: 2 })).toEqual([
      { ladder: 'reading', by: 8 },
      { ladder: 'intervals', by: 3 },
    ]);
  });

  it('core_22.AC13 nothing above the student stretches nothing, and a ladder the passage holds nothing of never does', () => {
    expect(stretch({ reading: 3, values: 0 }, { reading: 5, values: 0 })).toEqual([]);
    expect(stretch({ values: 0 }, {})).toEqual([]);
  });

  it('core_22.AC13 a ladder the student has no level on counts from level 0', () => {
    expect(stretch({ intervals: 2 }, {})).toEqual([{ ladder: 'intervals', by: 2 }]);
  });

  it('core_22.AC13 equal gaps keep the order of the demand', () => {
    expect(stretch({ values: 4, reading: 4 }, { values: 1, reading: 1 })).toEqual([
      { ladder: 'values', by: 3 },
      { ladder: 'reading', by: 3 },
    ]);
  });
});
