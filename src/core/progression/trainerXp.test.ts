import { describe, expect, it } from 'vitest';
import progressionJson from '../../../content/curriculum/progression.json';
import { parseProgressionConfig } from './config';
import { lineXp } from './playXp';
import { addTrainerSession, addTrainerXp, throughBuffer, deriveProgress, emptyProfile, payLine, payTrainerRun, profileSchema, TRAINER_SESSIONS_KEPT } from './profile';

const config = parseProgressionConfig(progressionJson);
const profile = () => emptyProfile('p1', 'Test', '1998-10-27T09:00:00.000Z');

// Covers ft_0_17.AC3: the note-name trainer's XP is saved to the profile, counts towards the level, and is never taken away.
describe('trainer XP (ft_0_17.AC3)', () => {
  it('adds the XP to the total and the level', () => {
    const outcome = addTrainerXp(profile(), 30, config);
    expect(outcome.before.totalXp).toBe(0);
    expect(outcome.after.totalXp).toBe(30);
    expect(deriveProgress(outcome.profile, config).totalXp).toBe(30);
  });

  it('adds up over several right names and never lowers the total', () => {
    let current = profile();
    for (let i = 0; i < 5; i++) current = addTrainerXp(current, 10, config).profile;
    expect(deriveProgress(current, config).totalXp).toBe(50);
    expect(addTrainerXp(current, 0, config).after.totalXp).toBe(50);
  });

  it('ft_0_17.AC12: reports the new player level when the XP reaches it, else none', () => {
    const toLevel2 = config.levels[1]!;
    const below = addTrainerXp(profile(), toLevel2 - 1, config);
    expect(below.levelUp).toBeNull();
    const reached = addTrainerXp(below.profile, 1, config);
    expect(reached.levelUp).toBe(2);
    expect(addTrainerXp(reached.profile, 1, config).levelUp).toBeNull();
  });

  it('ignores negative amounts: XP is never taken away', () => {
    const outcome = addTrainerXp(profile(), -5, config);
    expect(outcome.after.totalXp).toBe(0);
    expect(outcome.paid).toBe(0);
  });
});

describe('trainer XP goes through a buffer that keeps fractions (ft_0_10.AC8)', () => {
  it('ft_0_10.AC8 a fraction waits in the buffer and whole XP moves to the player', () => {
    const a = addTrainerXp(profile(), 10.6, config);
    expect(a.paid).toBe(10);
    expect(a.after.totalXp).toBe(10);
    expect(a.profile.xpCarry).toBeCloseTo(0.6);
    const b = addTrainerXp(a.profile, 0.5, config);
    expect(b.paid).toBe(1);
    expect(b.after.totalXp).toBe(11);
    expect(b.profile.xpCarry).toBeCloseTo(0.1);
  });

  it('ft_0_10.AC8 four quarters make one whole XP, and nothing is lost on the way', () => {
    let p = profile();
    const paid: number[] = [];
    for (let i = 0; i < 4; i++) {
      const out = addTrainerXp(p, 0.25, config);
      paid.push(out.paid);
      p = out.profile;
    }
    expect(paid).toEqual([0, 0, 0, 1]);
    expect(deriveProgress(p, config).totalXp).toBe(1);
    expect(p.xpCarry ?? 0).toBeCloseTo(0);
  });

  it('ft_0_10.AC8 a rest a hair below one whole XP moves on as one, never dropped', () => {
    expect(throughBuffer(0.9999998, 0)).toEqual({ paid: 1, carry: 0 });
    expect(throughBuffer(0.5, 0.25)).toEqual({ paid: 0, carry: 0.75 });
  });

  it('ft_0_10.AC8 the buffer is saved with the profile and an old save without it reads as empty', () => {
    const out = addTrainerXp(profile(), 0.75, config);
    expect(profileSchema.parse(out.profile).xpCarry).toBeCloseTo(0.75);
    expect(addTrainerXp(profile(), 0.25, config).profile.xpCarry).toBeCloseTo(0.25);
  });
});

describe('a finished lesson line is paid once by its line and how new or due its item is (ft_0_10.AC10)', () => {
  const DAY = '1998-10-27';
  const leaps = { notes: [60, 67, 64, 72, 55, 65, 59, 71], ms: [0, 1000, 2000, 3000, 4000, 5000, 6000, 7000], misses: 0 };
  const steps = { notes: [60, 62, 64, 62], ms: [0, 1000, 2000, 3000], misses: 0 };

  it('ft_0_10.AC10 records the item and adds the line\'s XP; a line read again and again the same day pays less each time', () => {
    const first = payLine(profile(), 'lesson:x:leaps', leaps, DAY, config);
    expect(first.xp).toBe(Math.floor(lineXp(leaps)));
    expect(first.profile.trainerItems?.['lesson:x:leaps']).toEqual({ n: 1, day: DAY, today: 1 });
    let p = first.profile;
    const paid: number[] = [first.xp];
    for (let i = 0; i < 5; i++) {
      const out = payLine(p, 'lesson:x:leaps', leaps, DAY, config);
      paid.push(out.xp);
      p = out.profile;
    }
    expect(paid[5]!).toBeLessThan(paid[0]! / 4);
    expect(deriveProgress(p, config).totalXp).toBe(paid.reduce((a, b) => a + b, 0));
  });

  it('ft_0_10.AC10 thirty reads of an easy line pay little, never per note', () => {
    let p = profile();
    for (let i = 0; i < 30; i++) p = payLine(p, 'lesson:x:steps', steps, DAY, config).profile;
    expect(deriveProgress(p, config).totalXp).toBeLessThan(15); // one XP a note paid 120
  });
});

describe('a scale or triad round is paid once, by how new or due its shape is (ft_1_29.AC9)', () => {
  const DAY = '1998-10-27';

  it('records the shape and adds its XP: three full runs while it is new, then less', () => {
    let p = profile();
    const paid: number[] = [];
    for (let i = 0; i < 4; i++) {
      const out = payTrainerRun(p, { key: 'shape:0:major:scale:RH', base: 10.4 }, DAY, config);
      paid.push(out.xp);
      p = out.profile;
    }
    expect(paid).toEqual([10, 10, 11, 2]);
    expect(p.trainerItems?.['shape:0:major:scale:RH']).toMatchObject({ n: 4, day: DAY, today: 4 });
    expect(deriveProgress(p, config).totalXp).toBe(33);
    expect(p.xpCarry).toBeCloseTo(0.8);
  });

  it('two clean C major scales no longer reach level 2 (the level needs 100 XP)', () => {
    let p = profile();
    for (let i = 0; i < 2; i++) p = payTrainerRun(p, { key: 'shape:0:major:scale:RH', base: 10 }, DAY, config).profile;
    expect(deriveProgress(p, config).level.level).toBe(1);
  });
});

describe('finished trainer sessions are kept on the profile (no save version bump)', () => {
  const record = { trainer: 'note', at: '1998-10-27T10:00:00.000Z', ms: 1000, items: 9, firstTry: 8, xp: 20, best: 6 } as const;

  it('keeps the latest last and drops the oldest past the limit', () => {
    let p = profile();
    for (let i = 0; i < TRAINER_SESSIONS_KEPT + 3; i++) p = addTrainerSession(p, { ...record, xp: i });
    expect(p.trainerSessions).toHaveLength(TRAINER_SESSIONS_KEPT);
    expect(p.trainerSessions!.at(-1)!.xp).toBe(TRAINER_SESSIONS_KEPT + 2);
    expect(p.trainerSessions![0]!.xp).toBe(3);
  });

  it('a profile without sessions is valid, and one with them survives the profile schema', () => {
    expect(profileSchema.safeParse(profile()).success).toBe(true);
    expect(profileSchema.safeParse(addTrainerSession(profile(), record)).success).toBe(true);
  });
});
