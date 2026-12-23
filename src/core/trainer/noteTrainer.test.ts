// Covers ft_0_17.AC2 (a wrong press costs a life and gives a reason), ft_0_17.AC3 (three lives; the third loss ends the round; XP kept).
import { describe, expect, it } from 'vitest';
import { Random } from '../random';
import { NOTE_TRAINER_CHORD_WINDOW_MS, NOTE_TRAINER_LIVES, createDrillRound, createRound, noteWorth, pickTarget, pressKey } from './noteTrainer';
import { NOTE_RULES } from './noteDrill';

const RANGE = { low: 60, high: 72 };

describe('note-name trainer rules', () => {
  it('starts with three lives, no XP and a target inside the range', () => {
    const round = createRound(RANGE, 'seed-1');
    expect(NOTE_TRAINER_LIVES).toBe(3);
    expect(round.lives).toBe(3);
    expect(round.xp).toBe(0);
    expect(round.over).toBe(false);
    expect(round.target).toBeGreaterThanOrEqual(RANGE.low);
    expect(round.target).toBeLessThanOrEqual(RANGE.high);
  });

  it('the same seed gives the same targets', () => {
    expect(createRound(RANGE, 'x').target).toBe(createRound(RANGE, 'x').target);
    expect(pickTarget(new Random('x'), RANGE, null)).toBe(pickTarget(new Random('x'), RANGE, null));
  });

  it('a new target never repeats the previous one when the range allows it', () => {
    const random = new Random('repeat');
    for (let i = 0; i < 200; i++) {
      expect(pickTarget(random, RANGE, 66)).not.toBe(66);
    }
  });

  it('a right press gives XP and moves on to a new target', () => {
    const round = createRound(RANGE, 'seed-2');
    const result = pressKey(round, round.target);
    expect(result.verdict).toBe('correct');
    expect(result.round.xp).toBeGreaterThan(0);
    expect(result.round.lives).toBe(3);
    expect(result.round.target).not.toBe(round.target);
  });

  it('a wrong press costs one life and says why (AC2)', () => {
    const round = createRound(RANGE, 'seed-3');
    const result = pressKey(round, round.target + 12);
    expect(result.verdict).toBe('wrong');
    expect(result.reason).toBe('wrong-octave');
    expect(result.round.lives).toBe(2);
    expect(result.round.target).toBe(round.target);
    expect(result.round.over).toBe(false);
  });

  it('the third lost life ends the round and keeps the XP earned', () => {
    let round = createRound(RANGE, 'seed-4');
    round = pressKey(round, round.target).round;
    const earned = round.xp;
    const wrongKey = (r: typeof round): typeof round => pressKey(r, r.target === 60 ? 61 : 60).round;
    round = wrongKey(round);
    round = wrongKey(round);
    expect(round.over).toBe(false);
    round = wrongKey(round);
    expect(round.lives).toBe(0);
    expect(round.over).toBe(true);
    expect(round.xp).toBe(earned);
  });

  it('a press after the round is over changes nothing', () => {
    let round = createRound({ low: 60, high: 60 }, 'seed-5');
    for (let i = 0; i < 3; i++) round = pressKey(round, 61).round;
    const after = pressKey(round, 60);
    expect(after.verdict).toBe('over');
    expect(after.round).toEqual(round);
  });

  it('rejects a range outside the EZ-220 keys or an empty one', () => {
    expect(() => createRound({ low: 20, high: 72 }, 'bad')).toThrow(RangeError);
    expect(() => createRound({ low: 60, high: 128 }, 'bad')).toThrow(RangeError);
    expect(() => createRound({ low: 72, high: 60 }, 'bad')).toThrow(RangeError);
  });
});

// Covers ft_0_17.AC2: a wrong press says whether the key is higher or lower than the note shown.
describe('pressKey direction (ft_0_17.AC2)', () => {
  it('reports higher and lower for a wrong key', () => {
    const round = createRound({ low: 60, high: 72 }, 'dir');
    const up = pressKey(round, round.target + 2);
    const down = pressKey(round, round.target - 2);
    expect(up.verdict).toBe('wrong');
    expect(up.direction).toBe('higher');
    expect(down.direction).toBe('lower');
  });
});

// Covers ft_0_17.AC8: keys pressed together (a slipped finger, a chord) are one press.
describe('a slipped chord is one press (ft_0_17.AC8)', () => {
  const wrongOf = (target: number) => (target === 60 ? 61 : 60);

  it('ft_0_17.AC8: a right key with a wrong one at the same moment is a right press, with no life lost', () => {
    const round = createRound(RANGE, 'chord-1');
    const first = pressKey(round, wrongOf(round.target), 1000);
    expect(first.verdict).toBe('wrong');
    const second = pressKey(first.round, round.target, 1000 + NOTE_TRAINER_CHORD_WINDOW_MS);
    expect(second.verdict).toBe('correct');
    expect(second.round.lives).toBe(3);
    expect(second.round.xp).toBe(1);
    expect(second.earned).toBe(1);
    expect(second.round.found).toBe(1);
  });

  it('ft_0_17.AC13: a right name is paid by the pay of the round, by its place in a run of names read right', () => {
    const asked: number[] = [];
    let round = createRound(RANGE, 'pay-1', (_key, { xp }) => { asked.push(xp); return xp + 100; });
    const right = pressKey(round, round.target);
    expect(asked).toEqual([1]);
    expect(right.earned).toBe(101);
    expect(right.round.xp).toBe(101);
    round = right.round;
    expect(round.streak).toBe(1);
  });

  it('ft_0_10.AC15 the notes of a step hold ten XP each', () => {
    expect(noteWorth({ low: 60, high: 67, whiteKeys: true })).toEqual({ 'note:60': 10, 'note:62': 10, 'note:64': 10, 'note:65': 10, 'note:67': 10 });
  });

  it('ft_0_17.AC13: the run pays 1 XP, then 2, and so on up to 10, and stays at 10', () => {
    let round = createRound(RANGE, 'streak-1');
    const earned: number[] = [];
    for (let i = 0; i < 13; i++) {
      const press = pressKey(round, round.target);
      earned.push(press.earned);
      round = press.round;
    }
    expect(earned).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 10, 10]);
    expect(round.xp).toBe(45 + 40);
  });

  it('ft_0_17.AC13: a wrong press ends the run: the name given away pays 0 and the next one pays 1 again', () => {
    let round = createRound(RANGE, 'streak-2');
    for (let i = 0; i < 4; i++) round = pressKey(round, round.target).round; // 1 + 2 + 3 + 4
    const wrong = pressKey(round, wrongOf(round.target));
    expect(wrong.round.streak).toBe(0);
    const given = pressKey(wrong.round, round.target);
    expect(given.earned).toBe(0);
    const next = pressKey(given.round, given.round.target);
    expect(next.earned).toBe(1);
    expect(pressKey(next.round, next.round.target).earned).toBe(2);
    expect(round.xp).toBe(10);
    expect(next.round.xp).toBe(10 + 1);
  });

  it('ft_0_17.AC13: keys pressed together that take a wrong key back keep the run (AC8)', () => {
    let round = createRound(RANGE, 'streak-3');
    for (let i = 0; i < 3; i++) round = pressKey(round, round.target, 1000 * (i + 1)).round;
    const first = pressKey(round, wrongOf(round.target), 5000);
    const second = pressKey(first.round, round.target, 5000 + NOTE_TRAINER_CHORD_WINDOW_MS);
    expect(second.earned).toBe(4);
    expect(second.round.streak).toBe(4);
  });

  it('a right name read without help is a first try even when its pay is 0 XP', () => {
    const round = createRound(RANGE, 'first-1', () => 0);
    const right = pressKey(round, round.target);
    expect(right.earned).toBe(0);
    expect(right.firstTry).toBe(true);
    const wrong = pressKey(right.round, wrongOf(right.round.target));
    expect(wrong.firstTry).toBe(false);
    expect(pressKey(wrong.round, right.round.target).firstTry).toBe(false);
  });

  it('ft_0_17.AC8: two wrong keys together cost one life', () => {
    const round = createRound({ low: 60, high: 60 }, 'chord-2');
    const first = pressKey(round, 62, 500);
    const second = pressKey(first.round, 64, 510);
    expect(second.verdict).toBe('joined');
    expect(second.round.lives).toBe(2);
  });

  it('ft_0_17.AC8: a key with a right one is not judged again', () => {
    const round = createRound(RANGE, 'chord-3');
    const first = pressKey(round, round.target, 0);
    const second = pressKey(first.round, wrongOf(first.round.target), 20);
    expect(second.verdict).toBe('joined');
    expect(second.round).toEqual(first.round);
  });

  it('ft_0_17.AC8: a key after the window is a press of its own', () => {
    const round = createRound({ low: 60, high: 60 }, 'chord-4');
    const first = pressKey(round, 62, 0);
    const second = pressKey(first.round, 64, NOTE_TRAINER_CHORD_WINDOW_MS + 1);
    expect(second.verdict).toBe('wrong');
    expect(second.round.lives).toBe(1);
  });

  it('ft_0_17.AC8: the right key slipped with the last life\'s wrong one keeps the round going', () => {
    let round = createRound({ low: 60, high: 61 }, 'chord-5');
    round = pressKey(round, 70, 0).round;
    round = pressKey(round, 70, 1000).round;
    const last = pressKey(round, 70, 2000);
    expect(last.round.over).toBe(true);
    const saved = pressKey(last.round, round.target, 2010);
    expect(saved.verdict).toBe('correct');
    expect(saved.round.over).toBe(false);
    expect(saved.round.lives).toBe(1);
  });

  it('ft_0_17.AC8: presses without a time are never joined', () => {
    const round = createRound({ low: 60, high: 60 }, 'chord-6');
    const first = pressKey(round, 62);
    expect(pressKey(first.round, 64).verdict).toBe('wrong');
  });
});

// Covers ft_0_17.AC9: a right press after the name was shown earns no XP (AX-1), but the note counts as found.
describe('a named note earns no XP (ft_0_17.AC9)', () => {
  it('ft_0_17.AC9: a right press after a wrong one moves on with 0 XP', () => {
    const round = createRound(RANGE, 'named-1');
    const wrong = pressKey(round, round.target + 12, 0);
    expect(wrong.round.named).toBe(true);
    const right = pressKey(wrong.round, round.target, 1000);
    expect(right.verdict).toBe('correct');
    expect(right.earned).toBe(0);
    expect(right.round.xp).toBe(0);
    expect(right.round.found).toBe(1);
    expect(right.round.named).toBe(false);
    expect(right.round.target).not.toBe(round.target);
  });

  it('ft_0_17.AC9: the next note, read without help, earns XP again', () => {
    let round = createRound(RANGE, 'named-2');
    round = pressKey(round, round.target + 12, 0).round;
    round = pressKey(round, round.target, 1000).round;
    const next = pressKey(round, round.target, 2000);
    expect(next.earned).toBe(1);
    expect(next.round.xp).toBe(1);
    expect(next.round.found).toBe(2);
  });
});

// Covers ft_0_17.AC10: a step can ask white keys only.
describe('white keys only (ft_0_17.AC10)', () => {
  const WHITE = [0, 2, 4, 5, 7, 9, 11];

  it('ft_0_17.AC10: a white-key step never asks a black key', () => {
    const range = { low: 60, high: 72, whiteKeys: true };
    const random = new Random('white');
    let previous: number | null = null;
    const seen = new Set<number>();
    for (let i = 0; i < 300; i++) {
      const key = pickTarget(random, range, previous);
      expect(WHITE).toContain(key % 12);
      expect(key).not.toBe(previous);
      seen.add(key);
      previous = key;
    }
    expect(seen.size).toBe(8);
  });

  it('ft_0_17.AC10: a white-key round starts on a white key', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e']) {
      expect(WHITE).toContain(createRound({ low: 60, high: 67, whiteKeys: true }, seed).target % 12);
    }
  });

  it('ft_0_17.AC10: a white-key range with no white key is rejected', () => {
    expect(() => createRound({ low: 61, high: 61, whiteKeys: true }, 'x')).toThrow(RangeError);
  });

  it('ft_1_51.AC4: a drill asks its queue in order, a wrong press costs no life and the missed note comes back', () => {
    let round = createDrillRound({ low: 48, high: 72 }, { queue: [60, 62, 64, 65, 67], returns: {} });
    expect(round.target).toBe(60);
    const wrong = pressKey(round, 61);
    expect(wrong.verdict).toBe('wrong');
    expect(wrong.round.lives).toBe(NOTE_TRAINER_LIVES);
    round = pressKey(wrong.round, 60).round;
    expect(round.target).toBe(62);
    expect(round.drill!.queue).toEqual([62, 64, 65, 60, 67]);
    for (const m of [62, 64, 65]) round = pressKey(round, m).round;
    expect(round.target).toBe(60);
    for (const m of [60, 67]) round = pressKey(round, m).round;
    expect(round.over).toBe(true);
    expect(round.found).toBe(6);
  });

  it('ft_1_51.AC4: many wrong presses never end a drill; it ends when every note has left the queue', () => {
    let round = createDrillRound({ low: 48, high: 72 }, { queue: [60], returns: {} });
    for (let i = 0; i <= NOTE_RULES.maxReturns; i++) {
      for (let w = 0; w < 5; w++) round = pressKey(round, 61).round;
      expect(round.over).toBe(false);
      round = pressKey(round, 60).round;
    }
    expect(round.over).toBe(true);
  });

  it('ft_1_51.AC4: a right key slipped with a wrong one in a drill is right at once (ft_0_17.AC8)', () => {
    const round = createDrillRound({ low: 48, high: 72 }, { queue: [60, 62], returns: {} });
    const after = pressKey(pressKey(round, 61, 1000).round, 60, 1010);
    expect(after.firstTry).toBe(true);
    expect(after.round.drill!.queue).toEqual([62]);
  });
});
