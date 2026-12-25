import { describe, expect, it } from 'vitest';
import { colourToday, moodSchema } from './mood';

const days = Array.from({ length: 400 }, (_, i) => `day-${i}`);
describe('the mood of the day (ft_1_73 rule 6)', () => {
  it('stays all day, stands near the usual place most, and never past the character\'s reach', () => {
    const who = { id: 'fisherman', mood: { colour: 1 } };
    const places = days.map((d) => colourToday(who, d, 'p'));
    expect(days.map((d) => colourToday(who, d, 'p'))).toEqual(places);
    const at = (n: number) => places.filter((p) => p === n).length;
    expect(at(-1) + at(0) + at(1)).toBe(days.length);
    expect(at(0)).toBeGreaterThan(at(-1) + 40);
    expect(at(0)).toBeGreaterThan(at(1) + 40);
    expect(Math.min(at(-1), at(1))).toBeGreaterThan(60);
  });

  it('a character with no mood of its own stands at its usual place every day', () => {
    expect(days.some((d) => colourToday({ id: 'fisherman' }, d, 'p') !== 0)).toBe(false);
    expect(moodSchema.safeParse({ colour: 'minor' }).success).toBe(false);
  });
});
