import { describe, expect, it } from 'vitest';
import { skillStandings } from '../progression/skillLevels';
import { endMarks, gained, trainedMost } from './gained';

describe('what a game with a character gave (ft_1_22.AC24)', () => {
  it('ft_1_22.AC24 counts the XP paid and names the thing won last', () => {
    expect(gained({ xp: 100, items: ['leaf'] }, { xp: 135, items: ['leaf', 'acorn'] })).toEqual({ xp: 35, item: 'acorn' });
  });

  it('ft_1_22.AC24 names nothing where nothing was won or paid', () => {
    expect(gained({ xp: 100, items: ['leaf'] }, { xp: 100, items: ['leaf'] })).toEqual({ xp: 0, item: null });
  });

  it('ft_1_22.AC24 says the end in marks: the count, then the XP, and nothing with neither', () => {
    expect(endMarks({ right: 3, of: 5 }, '+35 XP')).toBe('✓3/5  +35 XP');
    expect(endMarks({ right: 0, of: 0 }, '+5 XP')).toBe('+5 XP');
    expect(endMarks({ right: 1, of: 3 }, null)).toBe('✓1/3');
    expect(endMarks(null, null)).toBeNull();
  });

  it('ft_1_22.AC25 names the skill most of the XP went into, and none where nothing was paid', () => {
    const xp = { reading: 40, rhythm: 10, technique: 0, ear: 0, theory: 0, repertoire: 90 };
    const before = skillStandings(xp);
    expect(trainedMost(before, skillStandings({ ...xp, rhythm: 30, repertoire: 95 }))).toBe('rhythm');
    expect(trainedMost(before, before)).toBeNull();
  });
});
