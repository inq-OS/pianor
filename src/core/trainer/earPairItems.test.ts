import { describe, expect, it } from 'vitest';
import { practiceRecordSchema } from './noteBook';
import { ItemTally } from './practiceRecord';
import { earPairItem, earPairOf, earItemOf, quizItem, quizItemOf } from './trainerItems';

describe('ft_1_10.AC19 the interval from each first note', () => {
  it('keeps the pair item beside the pooled interval', () => {
    expect(earPairItem([60, 64])).toBe('eari:60:up4');
    expect(earPairItem([64, 60])).toBe('eari:64:down4');
    expect(earPairItem([60])).toBeNull();
    expect(earPairOf('eari:64:down4')).toEqual({ midi: 64, semitones: -4 });
    expect(earPairOf('ear:up4')).toBeNull();
    // the pair kind is not the ear drill's
    expect(earItemOf('eari:60:up4')).toBeNull();
  });
  it('a save keeps the answers of an interval from its first note, beside every other kind of item', () => {
    const stat = { days: { '2000-01-02': [1, 0] }, times: [], lates: [] };
    const items = Object.fromEntries([earPairItem([60, 67])!, earPairItem([64, 60])!, 'ear:up7', quizItem(-3), 'note:65', 'chord:Bb-minor'].map((item) => [item, stat]));
    expect(practiceRecordSchema.parse({ items, drill: [] }).items).toEqual(items);
  });
  it('a save still refuses a key that is no item', () => {
    for (const key of ['note', 'note:', 'eari:60:', 'eari::up4', 'a:b:c:d', 'note:6 5']) {
      expect(practiceRecordSchema.safeParse({ items: { [key]: { days: {}, times: [], lates: [] } }, drill: [] }).success, key).toBe(false);
    }
  });
  it('names the quiz item by its interval', () => {
    expect(quizItem(-3)).toBe('eaq:down3');
    expect(quizItemOf('eaq:up7')).toBe(7);
    expect(quizItemOf('eaq:down3')).toBe(-3);
    expect(quizItemOf('ear:up7')).toBeNull();
  });
  it('a tally counts one answer for each item shown with it', () => {
    const tally = new ItemTally();
    tally.show('ear:up4', 0, ['eari:60:up4']);
    tally.right(900);
    expect(tally.take()).toEqual([
      { item: 'ear:up4', firstTry: true, latencyMs: 900 },
      { item: 'eari:60:up4', firstTry: true, latencyMs: 900 },
    ]);
    tally.show('ear:up4', 0, ['eari:60:up4']);
    tally.miss();
    tally.miss();
    expect(tally.take().map((a) => a.item)).toEqual(['ear:up4', 'eari:60:up4']);
  });
});
