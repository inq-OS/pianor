// Covers core_16.AC7 (the starter's wish as the teacher sets it on the Plans page).
import { describe, expect, it } from 'vitest';
import { newStarterDraft, starterWish, stepStarter } from './starterForm';

describe('the starter\'s form (core_16 rule 7)', () => {
  it('core_16.AC7 opens with the age unknown, level 1, four weeks and reading, and an unknown age is left out of the wish', () => {
    const draft = newStarterDraft();
    expect(draft).toEqual({ age: null, level: 1, weeks: 4, goal: 'reading' });
    expect(starterWish(draft)).toEqual({ level: 1, weeks: 4, goal: 'reading' });
  });

  it('an unknown age stepped up starts at 6; the age and the level stepped below their least are unknown again', () => {
    const aged = stepStarter(newStarterDraft(), 'age', 1);
    expect(aged.age).toBe(6);
    expect(stepStarter({ ...aged, age: 4 }, 'age', -1).age).toBeNull();
    expect(stepStarter(newStarterDraft(), 'level', -1).level).toBeNull();
    expect(stepStarter({ ...newStarterDraft(), level: null }, 'level', -1).level).toBeNull();
  });

  it('the weeks stay within 1 to 52, and the level within 10', () => {
    expect(stepStarter(newStarterDraft(), 'weeks', -4).weeks).toBe(1);
    expect(stepStarter({ ...newStarterDraft(), weeks: 50 }, 'weeks', 4).weeks).toBe(52);
    expect(stepStarter({ ...newStarterDraft(), level: 10 }, 'level', 1).level).toBe(10);
  });
});
