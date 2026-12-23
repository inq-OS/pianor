import { describe, expect, it } from 'vitest';
import progressionJson from '../../../content/curriculum/progression.json';
import { parseProgressionConfig } from './config';
import { lineXp } from './playXp';
import type { ExerciseAnswer } from './exercisePay';
import { addTrainerSession, addTrainerXp, addTugRecord, payExercise, throughBuffer, deriveProgress, emptyProfile, payLine, profileSchema, TRAINER_SESSIONS_KEPT } from './profile';

const config = parseProgressionConfig(progressionJson);
const profile = () => emptyProfile('p1', 'Test', '1998-10-27T09:00:00.000Z');

// Covers ft_0_17.AC3: the note-name trainer's XP is saved to the profile, counts towards the level, and is never taken away.
describe('trainer XP (ft_0_17.AC3)', () => {
  it('adds the XP to the total and the level', () => {
    const outcome = addTrainerXp(profile(), 'reading', 30, config);
    expect(outcome.before.totalXp).toBe(0);
    expect(outcome.after.totalXp).toBe(30);
    expect(deriveProgress(outcome.profile, config).totalXp).toBe(30);
  });

  it('adds up over several right names and never lowers the total', () => {
    let current = profile();
    for (let i = 0; i < 5; i++) current = addTrainerXp(current, 'reading', 10, config).profile;
    expect(deriveProgress(current, config).totalXp).toBe(50);
    expect(addTrainerXp(current, 'reading', 0, config).after.totalXp).toBe(50);
  });

  it('ft_0_17.AC12: reports the new player level when the XP reaches it, else none', () => {
    const toLevel2 = config.levels[1]!;
    const below = addTrainerXp(profile(), 'reading', toLevel2 - 1, config);
    expect(below.levelUp).toBeNull();
    const reached = addTrainerXp(below.profile, 'reading', 1, config);
    expect(reached.levelUp).toBe(2);
    expect(addTrainerXp(reached.profile, 'reading', 1, config).levelUp).toBeNull();
  });

  it('ignores negative amounts: XP is never taken away', () => {
    const outcome = addTrainerXp(profile(), 'reading', -5, config);
    expect(outcome.after.totalXp).toBe(0);
    expect(outcome.paid).toBe(0);
  });
});

describe('trainer XP goes through a buffer that keeps fractions (ft_0_10.AC8)', () => {
  it('ft_0_10.AC8 a fraction waits in the buffer and whole XP moves to the player', () => {
    const a = addTrainerXp(profile(), 'reading', 10.6, config);
    expect(a.paid).toBe(10);
    expect(a.after.totalXp).toBe(10);
    expect(a.profile.xpCarry).toBeCloseTo(0.6);
    const b = addTrainerXp(a.profile, 'reading', 0.5, config);
    expect(b.paid).toBe(1);
    expect(b.after.totalXp).toBe(11);
    expect(b.profile.xpCarry).toBeCloseTo(0.1);
  });

  it('ft_0_10.AC8 four quarters make one whole XP, and nothing is lost on the way', () => {
    let p = profile();
    const paid: number[] = [];
    for (let i = 0; i < 4; i++) {
      const out = addTrainerXp(p, 'reading', 0.25, config);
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
    const out = addTrainerXp(profile(), 'reading', 0.75, config);
    expect(profileSchema.parse(out.profile).xpCarry).toBeCloseTo(0.75);
    expect(addTrainerXp(profile(), 'reading', 0.25, config).profile.xpCarry).toBeCloseTo(0.25);
  });
});

describe('a finished lesson line is paid once by its line and how new or due its item is (ft_0_10.AC10)', () => {
  const DAY = '1998-10-27';
  const leaps = { notes: [60, 67, 64, 72, 55, 65, 59, 71], ms: [0, 1000, 2000, 3000, 4000, 5000, 6000, 7000], misses: 0 };
  const steps = { notes: [60, 62, 64, 62], ms: [0, 1000, 2000, 3000], misses: 0 };

  it('ft_0_10.AC10 records the item and adds the line\'s XP; a question asked again and again the same day pays less each time', () => {
    const first = payLine(profile(), 'recall:leaps', leaps, DAY, config);
    expect(first.xp).toBe(Math.floor(lineXp(leaps)));
    expect(first.profile.trainerItems?.['recall:leaps']).toEqual({ n: 1, day: DAY, today: 1 });
    let p = first.profile;
    const paid: number[] = [first.xp];
    for (let i = 0; i < 5; i++) {
      const out = payLine(p, 'recall:leaps', leaps, DAY, config);
      paid.push(out.xp);
      p = out.profile;
    }
    expect(paid[5]!).toBeLessThan(paid[0]! / 4);
    expect(deriveProgress(p, config).totalXp).toBe(paid.reduce((a, b) => a + b, 0));
  });

  it('ft_0_10.AC17 a line of a lesson or of the test pays once: read again on any day, only what it is better by', () => {
    for (const key of ['lesson:x:leaps', 'test:x:0']) {
      let p = payLine(profile(), key, { ...leaps, misses: 1 }, DAY, config).profile;
      p = payLine(p, key, leaps, DAY, config).profile;
      const once = deriveProgress(p, config).totalXp;
      expect(once).toBe(Math.floor(lineXp(leaps)));
      for (const day of [DAY, '1998-10-28', '1999-03-01']) p = payLine(p, key, { ...leaps, misses: day === DAY ? 2 : 0 }, day, config).profile;
      expect(deriveProgress(p, config).totalXp).toBe(once);
    }
  });

  it('ft_0_10.AC10 thirty reads of an easy line pay little, never per note', () => {
    let p = profile();
    for (let i = 0; i < 30; i++) p = payLine(p, 'lesson:x:steps', steps, DAY, config).profile;
    expect(deriveProgress(p, config).totalXp).toBeLessThan(15); // one XP a note paid 120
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

  it('a trainer\'s newest sessions stay however much another is used, so a plan that counted them still does', () => {
    let p = profile();
    for (let i = 0; i < 3; i++) p = addTrainerSession(p, { ...record, trainer: 'ear' });
    for (let i = 0; i < TRAINER_SESSIONS_KEPT * 2; i++) p = addTrainerSession(p, record);
    expect(p.trainerSessions).toHaveLength(TRAINER_SESSIONS_KEPT);
    expect(p.trainerSessions!.filter((s) => s.trainer === 'ear')).toHaveLength(3);
  });

  it('a profile without sessions is valid, and one with them survives the profile schema', () => {
    expect(profileSchema.safeParse(profile()).success).toBe(true);
    expect(profileSchema.safeParse(addTrainerSession(profile(), record)).success).toBe(true);
  });
});

describe('an exercise is paid for doing better than before, through the buffer (ft_0_10.AC11)', () => {
  const DAY = '1998-10-27';
  const RIGHT: ExerciseAnswer = { how: 'right', full: 10 };
  const play = (answers: number, keys: number, from = profile()) => {
    let p = from;
    for (let i = 0; i < answers; i++) p = payExercise(p, `note:${48 + (i % keys)}`, RIGHT, Math.min(1, (i + 1) / 10), DAY, config).profile;
    return p;
  };
  const xpOf = (p: ReturnType<typeof profile>) => deriveProgress(p, config).totalXp;

  it('ft_0_10.AC11 five keys answered all day pay fifty XP in all, however long, and nothing the days after', () => {
    const p = play(500, 5);
    expect(xpOf(p)).toBe(50); // unguarded: 5000
    expect(payExercise(p, 'note:48', RIGHT, 1, '1998-10-28', config).paid).toBe(0);
  });

  it('ft_0_10.AC11 more keys hold more, so the next step pays again', () => {
    expect(xpOf(play(500, 25))).toBe(250);
    expect(xpOf(play(500, 7, play(500, 5)))).toBe(70);
  });

  it('ft_0_10.AC11 the item is saved with what it has paid, fractions wait in the buffer, and the save stays valid', () => {
    let p = profile();
    for (const midi of [60, 62, 64, 65]) p = payExercise(p, `ear:${midi}`, { ...RIGHT, how: 'missed' }, 0.025, DAY, config).profile;
    expect(xpOf(p)).toBe(1);
    expect(p.trainerItems?.['ear:60']).toEqual({ n: 1, day: DAY, today: 1, paid: 0.25 });
    expect(profileSchema.parse(p)).toEqual(p);
  });
});

describe('a character tug won again the same day pays less (ft_0_10.AC11)', () => {
  const NOW = new Date('1998-10-27T12:00:00.000Z');
  const won = { characterId: 'puuvaim', pieceId: 'p', won: true, potentialXp: 60, exchanges: 4, xp: 60 };

  it('ft_0_10.AC11 the first wins of a day pay the prize while the tug is new, later ones fall fast', () => {
    let p = profile();
    const paid: number[] = [];
    for (let i = 0; i < 4; i++) {
      const out = addTugRecord(p, won, config, NOW);
      paid.push(out.tug.xp);
      p = out.profile;
    }
    expect(paid).toEqual([60, 60, 60, 15]);
    expect(addTugRecord(p, won, config, new Date('1998-10-28T12:00:00.000Z')).tug.xp).toBe(60);
  });

  it('ft_0_10.AC11 the day is the player\'s own, as for every other item; a lost tug uses up nothing', () => {
    let p = profile();
    // late evening in a time zone east of UTC: the UTC day is the day before
    for (let i = 0; i < 4; i++) p = addTugRecord(p, won, config, new Date('1998-10-26T23:30:00.000Z'), '1998-10-27').profile;
    expect(addTugRecord(p, won, config, new Date('1998-10-27T00:30:00.000Z'), '1998-10-27').tug.xp).toBeLessThan(60);
    const lost = addTugRecord(profile(), { ...won, won: false, xp: 10 }, config, NOW);
    expect(lost.tug.xp).toBe(10);
    expect(lost.profile.trainerItems?.['tug:puuvaim:p']).toBeUndefined();
  });
});
