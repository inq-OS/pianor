// Covers ft_1_59.AC17: the number of an old book a lesson's end offers, for the player.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../tests/helpers/charts';
import { DEFAULT_LEARN_SETTINGS, START_PROGRESS } from '../core/learn/progress';
import { numberForLesson } from './bookNumber';
import { ORIGINAL_BOOKS } from './originalBooks';
import type { Piece } from './pieceList';

const piece = (id: string) => ({ chart: { ...chartWith([{ tick: 0, dur: 480, midi: 60 }]), id }, status: 'approved' }) as unknown as Piece;
const book = ORIGINAL_BOOKS[1]!, NUMBERS = new Map([[1, [piece('one')]], [2, ['a', 'b', 'c'].map((p) => piece(`two-${p}`))]]);

/** The piece the end of a lesson on P2, which every number here trains, offers; `from`: the number it was opened from. */
function offered({ learned = [], off = [], from, topic = 'P2' }: { learned?: string[]; off?: string[]; from?: number; topic?: string }) {
  const player = {
    pieces: { bookNumbers: (of: string) => (of === book.id ? NUMBERS : new Map()), lessonsOf: () => [{ topic: 'P2', new: false, share: 1 }] },
    profiles: {
      learnSettings: DEFAULT_LEARN_SETTINGS, ladderLevels: {}, isPieceOn: (p: string) => !off.includes(p), recordFor: () => null,
      learnProgressOf: (p: string) => (learned.includes(p) ? { ...START_PROGRESS, learnedAt: '2000-01-01T10:00:00.000Z' } : START_PROGRESS),
    },
  } as unknown as Parameters<typeof numberForLesson>[0];
  return numberForLesson(player, topic, from === undefined ? null : { original: book.id, number: from })?.piece.chart.id ?? null;
}

describe('the number at a lesson\'s end (ft_1_59.AC17)', () => {
  it('ft_1_59.AC17 is the one the lesson was opened from, of one in parts the first part not learned', () => {
    expect(offered({ from: 2 })).toBe('two-a');
    expect(offered({ from: 2, learned: ['two-a', 'two-b'] })).toBe('two-c');
  });

  it('ft_1_59.AC17 is the first not learned from anywhere else, never one turned off, and none for a lesson no number practises', () => {
    expect(offered({ learned: ['one'] })).toBe('two-a');
    expect(offered({ off: ['one', 'two-a'] })).toBe('two-b');
    expect(offered({ from: 1, off: ['one'] })).toBe('two-a');
    expect(offered({ topic: 'C2' })).toBeNull();
  });
});
