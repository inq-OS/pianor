// Covers ft_1_32.AC30 (when a new piece is played to the student before it is learned).
import { describe, expect, it } from 'vitest';
import { hearsFirst, type HearFirstFacts } from './hearFirst';
import { START_PROGRESS } from './progress';

const facts = (over: Partial<HearFirstFacts> = {}): HearFirstFacts => ({ piece: 'fern-path', settings: {}, progress: START_PROGRESS, heard: [], completions: 0, ...over });

describe('the whole piece heard before it is learned (ft_1_32 rule 25)', () => {
  it('ft_1_32.AC30 sounds the first time a piece is opened, and never again', () => {
    expect(hearsFirst(facts())).toBe(true);
    expect(hearsFirst(facts({ heard: ['pebble-hop'] }))).toBe(true);
    expect(hearsFirst(facts({ heard: ['pebble-hop', 'fern-path'] }))).toBe(false);
  });

  it('ft_1_32.AC30 is silent for a piece whose learning began before, was started over, or that was played to its end', () => {
    expect(hearsFirst(facts({ progress: { ...START_PROGRESS, lastDay: '2000-01-02' } }))).toBe(false);
    expect(hearsFirst(facts({ progress: { ...START_PROGRESS, step: 3 } }))).toBe(false);
    expect(hearsFirst(facts({ progress: { ...START_PROGRESS, learnedAt: '2000-01-02T10:00:00.000Z' } }))).toBe(false);
    expect(hearsFirst(facts({ completions: 1 }))).toBe(false);
  });

  it('ft_1_32.AC30 is silent once the teacher switched it off for the player', () => {
    expect(hearsFirst(facts({ settings: { hearFirst: false } }))).toBe(false);
    expect(hearsFirst(facts({ settings: { hearFirst: true } }))).toBe(true);
  });
});
