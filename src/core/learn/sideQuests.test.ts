import { describe, expect, it } from 'vitest';
import type { SightRecord } from '../sight/log';
import type { SightRules } from '../sight/rules';
import { DEFAULT_LEARN_SETTINGS, learnProgressSchema, START_PROGRESS, startOver } from './progress';
import { afterFirstSight, firstSightQuest, firstSightStatus, SIDE_QUEST_RULES } from './sideQuests';

const rules = { up: { rightOnTime: 0.9 } } as Pick<SightRules, 'up'> as SightRules;

let n = 0;
/** A counted passage of `focus` at `level` with `right` of 20 notes right on time. */
const passage = (focus: string, level: number, right: number, baseline = false): SightRecord => ({
  at: '2000-01-01T10:00:00.000Z', day: '2000-01-01', seed: `s${n++}`, frame: { level, bars: 4, bpm: 60, climb: 0 }, focus, level, cover: 'none',
  notes: 20, rightOnTime: right, beats: 16, beatsKept: 16, slips: 0, recovered: 0, xp: 1, ...(baseline ? { baseline: true } : {}),
});
const times = (count: number, make: () => SightRecord) => Array.from({ length: count }, make);

describe('the First sight quest (ft_1_68 rule 2)', () => {
  it('ft_1_68.AC2 is won by sightPassages counted passages of the piece\'s focus at or above the player\'s own median at that level', () => {
    const own = times(5, () => passage('any', 2, 16)); // 80%
    const piece = times(SIDE_QUEST_RULES.sightPassages, () => passage('piece-minuet', 2, 17));
    const quest = firstSightQuest({ passages: [...own, ...piece] }, 'minuet', rules);
    expect(quest).toEqual({ done: 10, of: 10, median: 0.85, reference: 0.8, from: 'own', won: true });
  });

  it('ft_1_68.AC2 is not won below the player\'s own median, nor with too few passages', () => {
    const own = times(5, () => passage('any', 2, 18));
    expect(firstSightQuest({ passages: [...own, ...times(10, () => passage('piece-minuet', 2, 17))] }, 'minuet', rules).won).toBe(false);
    const few = firstSightQuest({ passages: [...own, ...times(9, () => passage('piece-minuet', 2, 19))] }, 'minuet', rules);
    expect([few.done, few.won]).toEqual([9, false]);
  });

  it('ft_1_68 rule 2: only the latest sightPassages of the piece count, and other pieces\' passages are the player\'s own', () => {
    const own = times(5, () => passage('piece-waltz', 2, 16));
    const early = times(5, () => passage('piece-minuet', 2, 10));
    const late = times(10, () => passage('piece-minuet', 2, 17));
    const quest = firstSightQuest({ passages: [...own, ...early, ...late] }, 'minuet', rules);
    expect([quest.median, quest.reference, quest.won]).toEqual([0.85, 0.8, true]);
  });

  it('ft_1_68 rule 2: the median is the player\'s at the piece passages\' level only', () => {
    const other = times(5, () => passage('any', 3, 20));
    const own = times(5, () => passage('any', 2, 14));
    const quest = firstSightQuest({ passages: [...other, ...own, ...times(10, () => passage('piece-minuet', 2, 15))] }, 'minuet', rules);
    expect([quest.reference, quest.won]).toEqual([0.7, true]);
  });

  it('ft_1_68 rule 2: AX-3 provisional: with no other passage at that level, the latest baseline there, else the staircase\'s step up', () => {
    const piece = times(10, () => passage('piece-minuet', 2, 17));
    const baselines = [{ at: '2000-01-01T00:00:00.000Z', level: 2, passages: 10, rightOnTime: 0.75, pulse: 0.9 }];
    expect(firstSightQuest({ passages: piece, baselines }, 'minuet', rules)).toMatchObject({ reference: 0.75, from: 'baseline', won: true });
    expect(firstSightQuest({ passages: piece }, 'minuet', rules)).toMatchObject({ reference: 0.9, from: 'staircase', won: false });
  });

  it('ft_1_68 rule 2: only the piece\'s passages at the latest one\'s level count, the earlier level\'s left out', () => {
    // the piece's level moved up: its five passages at level 1 neither fill the count nor pull the median down
    const own = times(5, () => passage('any', 2, 16));
    const before = times(5, () => passage('piece-minuet', 1, 4));
    const now = times(9, () => passage('piece-minuet', 2, 17));
    const quest = firstSightQuest({ passages: [...own, ...before, ...now] }, 'minuet', rules);
    expect([quest.done, quest.median, quest.won]).toEqual([9, 0.85, false]);
    const won = firstSightQuest({ passages: [...own, ...before, ...now, passage('piece-minuet', 2, 17)] }, 'minuet', rules);
    expect([won.done, won.won]).toEqual([10, true]);
  });

  it('ft_1_68.AC2 is won with the median exactly at the player\'s own', () => {
    const own = times(5, () => passage('any', 2, 17));
    const quest = firstSightQuest({ passages: [...own, ...times(10, () => passage('piece-minuet', 2, 17))] }, 'minuet', rules);
    expect([quest.median, quest.reference, quest.won]).toEqual([0.85, 0.85, true]);
  });

  it('ft_1_68 rule 2: none played gives nothing done', () => {
    expect(firstSightQuest({ passages: [] }, 'minuet', rules)).toEqual({ done: 0, of: 10, median: null, reference: 0.9, from: 'staircase', won: false });
  });

  it('ft_1_68 rule 2: once won the quest is kept, never taken away, and starting Notes over keeps it', () => {
    const won = afterFirstSight(START_PROGRESS, { won: true }, '2000-01-02');
    expect(won.quests).toEqual({ firstSight: '2000-01-02' });
    expect(afterFirstSight(won, { won: false }, '2000-01-03').quests).toEqual({ firstSight: '2000-01-02' });
    expect(afterFirstSight(START_PROGRESS, { won: false }, '2000-01-03')).toBe(START_PROGRESS);
    expect(learnProgressSchema.parse(won)).toEqual(won);
    expect(startOver(won, DEFAULT_LEARN_SETTINGS, '2000-01-04').quests).toEqual({ firstSight: '2000-01-02' });
  });

  it('ft_1_68.AC1 shows on the map its count of passages, won once kept even when later passages fall short', () => {
    const own = times(5, () => passage('any', 2, 16));
    const piece = times(4, () => passage('piece-minuet', 2, 17));
    expect(firstSightStatus({ passages: [...own, ...piece] }, 'minuet', rules, START_PROGRESS)).toEqual({ won: false, numbers: [{ kind: 'count', done: 4, of: 10 }] });
    const kept = afterFirstSight(START_PROGRESS, { won: true }, '2000-01-02');
    expect(firstSightStatus({ passages: [...own, ...piece] }, 'minuet', rules, kept).won).toBe(true);
  });
});
