// Covers the end-of-session summary (ft_0_10 reward signals): what a session keeps and how it compares with the average.
import { describe, expect, it } from 'vitest';
import { accuracyOf, SESSION_RULES, summarise, TrainerSession, trainerSessionSchema, type TrainerSessionRecord } from './session';

const AT = '1999-12-07T12:00:00.000Z';

describe('TrainerSession', () => {
  it('counts items, first tries, XP and the longest run of first tries in a row', () => {
    const s = new TrainerSession('note', 1000);
    for (let i = 0; i < 4; i++) s.right(i + 1);
    s.miss();
    s.miss(); // a second wrong press of the same item is still one item
    s.right(0); // found after the miss: not a first try
    for (let i = 0; i < 2; i++) s.right(1);
    expect(s.record(AT, 61_000)).toEqual({ trainer: 'note', at: AT, ms: 60_000, items: 7, firstTry: 6, xp: 12, best: 4 });
  });

  it('ft_0_10.AC7, ft_0_17.AC8 a wrong key taken back by the right one pressed with it does not end the run; a real miss does', () => {
    const play = (firstTry: boolean) => {
      const s = new TrainerSession('note', 0);
      for (let i = 0; i < 3; i++) s.right(1);
      s.miss();
      s.right(1, firstTry);
      for (let i = 0; i < 2; i++) s.right(1);
      return s.record(AT, 1000);
    };
    expect(play(true)).toMatchObject({ items: 6, firstTry: 6, best: 6 });
    expect(play(false)).toMatchObject({ items: 6, firstTry: 5, best: 3 });
  });

  it('an item missed and left open still counts, once', () => {
    const s = new TrainerSession('chord', 0);
    for (let i = 0; i < 5; i++) s.right(1);
    s.miss();
    s.nextItem();
    s.miss();
    expect(s.record(AT, 10)!.items).toBe(7);
  });

  it('keys pressed together can take a miss back: the first try is given, not read from the misses', () => {
    const s = new TrainerSession('note', 0);
    s.miss();
    s.right(1, true);
    for (let i = 0; i < 4; i++) s.right(1);
    const record = s.record(AT, 10)!;
    expect(record.firstTry).toBe(5);
    expect(record.items).toBe(5);
  });

  it('is no session under the least items, so nothing is kept or shown', () => {
    const s = new TrainerSession('ear', 0);
    for (let i = 0; i < SESSION_RULES.minItems - 1; i++) s.right(1);
    expect(s.record(AT, 10)).toBeNull();
    s.right(1);
    expect(s.record(AT, 10)).not.toBeNull();
  });

  it('adds XP paid for the whole round and averages the tempo evenness of its rounds', () => {
    const s = new TrainerSession('shape', 0);
    for (let i = 0; i < 6; i++) s.right(0);
    s.pay(10);
    s.even(80);
    s.even(null);
    s.even(90);
    s.pay(-4);
    expect(s.record(AT, 10)).toMatchObject({ xp: 10, even: 85 });
  });

  it('never lowers XP: a negative amount adds nothing', () => {
    const s = new TrainerSession('ear', 0);
    for (let i = 0; i < 5; i++) s.right(-3);
    expect(s.record(AT, 0)!.xp).toBe(0);
  });
});

const record = (over: Partial<TrainerSessionRecord> = {}): TrainerSessionRecord => ({ trainer: 'note', at: AT, ms: 60_000, items: 20, firstTry: 16, xp: 100, best: 8, ...over });

describe('summarise', () => {
  it('has nothing to compare with until two earlier sessions of the same trainer', () => {
    expect(summarise(record(), []).against).toBeNull();
    expect(summarise(record(), [record()]).against).toBeNull();
    expect(summarise(record(), [record(), record({ trainer: 'ear' })]).against).toBeNull();
    expect(summarise(record(), [record(), record()]).against).not.toBeNull();
    expect(summarise(record(), []).accuracy).toBe(80);
  });

  it('says up, down or same against the average of the earlier sessions', () => {
    const earlier = [record({ firstTry: 10, xp: 60, best: 4 }), record({ firstTry: 14, xp: 100, best: 6 }), record({ firstTry: 12, xp: 80, best: 5 })];
    const { against } = summarise(record({ firstTry: 18, xp: 150, best: 9 }), earlier);
    expect(against!.accuracy).toEqual({ value: 90, average: 60, trend: 'up' });
    expect(against!.best).toEqual({ value: 9, average: 5, trend: 'up' });
    const worse = summarise(record({ firstTry: 4, xp: 20, best: 1 }), earlier).against!;
    expect([worse.accuracy.trend, worse.best.trend]).toEqual(['down', 'down']);
    const level = summarise(record({ firstTry: 12, xp: 80, best: 5 }), earlier).against!;
    expect([level.accuracy.trend, level.best.trend]).toEqual(['same', 'same']);
  });

  it('ft_0_10.AC7 compares no XP: an exercise the student knows pays less, which is no worse a session', () => {
    const earlier = [record({ xp: 100 }), record({ xp: 100 })];
    expect(Object.keys(summarise(record({ xp: 0 }), earlier).against!)).toEqual(['accuracy', 'best']);
  });

  it('reads only the latest sessions in the window', () => {
    const old = Array.from({ length: 5 }, () => record({ best: 100 }));
    const recent = Array.from({ length: SESSION_RULES.window }, () => record({ best: 5 }));
    expect(summarise(record({ best: 5 }), [...old, ...recent]).against!.best).toEqual({ value: 5, average: 5, trend: 'same' });
  });

  it('compares the tempo evenness of scales only against sessions that have one', () => {
    const earlier = [record({ trainer: 'shape', even: 60 }), record({ trainer: 'shape', even: 70 }), record({ trainer: 'shape' })];
    expect(summarise(record({ trainer: 'shape', even: 90 }), earlier).against!.even).toEqual({ value: 90, average: 65, trend: 'up' });
    expect(summarise(record({ trainer: 'shape' }), earlier).against!.even).toBeUndefined();
    expect(summarise(record({ trainer: 'shape', even: 90 }), earlier.slice(1)).against!.even).toBeUndefined();
  });
});

describe('trainerSessionSchema', () => {
  it('accepts a record and rejects a made-up trainer or a negative count', () => {
    expect(trainerSessionSchema.safeParse(record()).success).toBe(true);
    expect(trainerSessionSchema.safeParse(record({ even: 85 })).success).toBe(true);
    expect(trainerSessionSchema.safeParse({ ...record(), trainer: 'drums' }).success).toBe(false);
    expect(trainerSessionSchema.safeParse(record({ xp: -1 })).success).toBe(false);
    expect(accuracyOf(record({ items: 0, firstTry: 0 }))).toBe(0);
  });
});
