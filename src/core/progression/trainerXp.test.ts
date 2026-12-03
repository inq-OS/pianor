import { describe, expect, it } from 'vitest';
import progressionJson from '../../../content/curriculum/progression.json';
import { parseProgressionConfig } from './config';
import { addTrainerXp, deriveProgress, emptyProfile, payTrainerAnswer } from './profile';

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

  it('ignores negative and fractional amounts: the XP is whole and never taken away', () => {
    const outcome = addTrainerXp(profile(), -5, config);
    expect(outcome.after.totalXp).toBe(0);
    expect(addTrainerXp(profile(), 10.6, config).after.totalXp).toBe(11);
  });
});

describe('a right answer is paid by difficulty and how new or due its item is (ft_0_10 reward signals)', () => {
  const DAY = '1998-10-27';

  it('records the item and adds its XP: a new note of the hardest step pays 10, of the easiest 3', () => {
    const hard = payTrainerAnswer(profile(), { key: 'note:60', notes: 1, difficulty: 1 }, DAY, config);
    expect(hard.xp).toBe(10);
    expect(hard.profile.trainerItems?.['note:60']).toEqual({ n: 1, day: DAY, today: 1 });
    expect(deriveProgress(hard.profile, config).totalXp).toBe(10);
    expect(payTrainerAnswer(profile(), { key: 'note:60', notes: 1, difficulty: 0.3 }, DAY, config).xp).toBe(3);
  });

  it('three right names of the easiest step no longer pay a won tug: thirty names of one note pay under 15', () => {
    let p = profile();
    for (let i = 0; i < 30; i++) p = payTrainerAnswer(p, { key: 'note:60', notes: 1, difficulty: 0.3 }, DAY, config).profile;
    expect(deriveProgress(p, config).totalXp).toBeLessThan(15);
  });
});
