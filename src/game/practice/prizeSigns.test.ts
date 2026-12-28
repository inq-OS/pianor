// Covers ft_1_59.AC15: which signs a piece shows of what was won on it, and whether it was ever touched.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { DEFAULT_LEARN_SETTINGS, START_PROGRESS, type LearnProgress } from '../../core/learn/progress';
import type { GameContext } from '../context';
import type { Piece } from '../pieceList';
import { everPlayed, prizeSigns } from './prizeSigns';

const piece = { chart: { ...chartWith([{ tick: 0, dur: 480, midi: 60 }]), id: 'one' } } as unknown as Piece;
const DAY = '1998-11-18';

function player({ progress = {}, record, sight = [], learn = true }: { progress?: Partial<LearnProgress>; record?: object; sight?: string[]; learn?: boolean } = {}): GameContext {
  return {
    flags: { learn },
    profiles: {
      learnSettings: DEFAULT_LEARN_SETTINGS, learnProgressOf: () => ({ ...START_PROGRESS, ...progress }), practiceFor: () => [], recordFor: () => record,
      sightLog: { passages: sight.map((focus) => ({ focus })) },
    },
  } as unknown as GameContext;
}
const names = (over: Parameters<typeof player>[0]) => prizeSigns(player(over), piece).map((s) => s.name);

describe('the prizes of a piece (ft_1_59)', () => {
  it('ft_1_59.AC15 a piece never touched has only the empty clef, and counts as never played', () => {
    expect(names({})).toEqual(['clefPrize:empty']);
    expect(everPlayed(player(), piece)).toBe(false);
  });

  it('ft_1_59.AC15 a play, a begun learning, or a passage read at sight alone counts as touched', () => {
    expect(everPlayed(player({ record: {} }), piece)).toBe(true);
    expect(everPlayed(player({ progress: { lastDay: DAY } }), piece)).toBe(true);
    expect(everPlayed(player({ sight: ['piece-one'] }), piece)).toBe(true);
    expect(everPlayed(player({ sight: ['piece-other'] }), piece)).toBe(false);
    expect(everPlayed(player({ progress: { quests: { firstSight: DAY } } }), piece)).toBe(true);
  });

  it('ft_1_59.AC15 the quests stand before the clef; a prize on its way shows the one before; none with learning off', () => {
    const won = { clef: 'gold', learnedAt: `${DAY}T10:00:00.000Z`, quests: { firstSight: DAY }, ear: { cleared: [], row: 0, rounds: 1 } } as unknown as Partial<LearnProgress>;
    expect(names({ progress: won })).toEqual(['foxPrize:empty', 'eyePrize:won', 'clefPrize:gold']);
    expect(prizeSigns(player({ progress: won }), piece, { kind: 'clef', before: 'silver' }).at(-1)!.name).toBe('clefPrize:silver');
    expect(names({ progress: won, learn: false })).toEqual([]);
  });
});
