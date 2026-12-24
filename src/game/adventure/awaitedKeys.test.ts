import { afterEach, describe, expect, it, vi } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { PIANO_KEYS } from '../../core/piano/standIn';
import type { StaffView } from '../ui/staff/StaffView';
import { markStandIns } from './awaitedKeys';

const marksOf = (phrases: Parameters<typeof markStandIns>[1]) => {
  const setStandIns = vi.fn();
  markStandIns({ setStandIns } as unknown as StaffView, phrases);
  return setStandIns.mock.calls[0] as [number[], boolean];
};

describe('ft_1_89.AC12 the marks of a short piano on a staff of several phrases', () => {
  afterEach(() => { PIANO_KEYS.now = null; });
  const high = chartFromAbc('c2 d2 | e4 |]'), low = chartFromAbc('C2 D2 | E4 |]');

  it('a phrase moved whole is said once, by the clef', () => {
    PIANO_KEYS.now = { low: 48, high: 71 };
    expect(marksOf([{ chart: high }])).toEqual([[-1, -1, -1], true]);
  });

  it('beside a phrase that lies on the piano each note says it itself, at its place on the staff', () => {
    PIANO_KEYS.now = { low: 48, high: 71 };
    expect(marksOf([{ chart: low, onStaff: [0, 1, 2] }, { chart: high, onStaff: [3, -1, 5] }])).toEqual([[0, 0, 0, -1, 0, -1], false]);
  });

  it('a piano with all the keys gets no mark', () => {
    PIANO_KEYS.now = { low: 21, high: 108 };
    expect(marksOf([{ chart: high }])).toEqual([[], false]);
  });
});
