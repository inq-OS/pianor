import { describe, expect, it } from 'vitest';
import { emptyBook, errandBookSchema } from './errands';
import { MAX_WEEK_PIECES, weekWanted, withWeek, type Week } from './week';

const week = (player: string, minutes = [10, 0, 25, 0, 0, 0, 0]): Week => ({
  player, written: 4_000_000_000_000, minutes, today: 2, level: 3, progress: 0.4,
  pieces: [{ title: 'Polka', deadline: '2000-03-14', level: 62, expected: 85 }],
});

describe('each player\'s week for the phone page (ft_Y_18)', () => {
  it('ft_Y_18.AC6 a player\'s week goes in the book, in place of the older one, and the book keeps its shape', () => {
    const named = { ...emptyBook(), players: [{ id: 'mia', name: 'M' }, { id: 'ott', name: 'O' }] };
    const once = withWeek(named, week('mia'));
    const twice = withWeek(withWeek(once, week('ott')), week('mia', [0, 0, 0, 0, 0, 0, 5]));
    expect(twice.weeks?.map((w) => [w.player, w.minutes[6]])).toEqual([['ott', 0], ['mia', 5]]);
    expect(errandBookSchema.safeParse(twice).success).toBe(true);
    // a book written before weeks existed reads as it was
    expect(errandBookSchema.parse(emptyBook()).weeks).toBeUndefined();
  });

  it('a week of a player the phone page does not list (not among the book\'s players) is left out', () => {
    const book = { ...emptyBook(), players: [{ id: 'ott', name: 'O' }] };
    expect(withWeek(book, week('mia'))).toBe(book);
    expect(weekWanted(book, 'mia')).toBe(false);
    expect(weekWanted(book, 'ott')).toBe(true);
  });

  it('a week that does not keep to its shape is left out', () => {
    const book = { ...emptyBook(), players: [{ id: 'mia', name: 'M' }] };
    expect(withWeek(book, { ...week('mia'), minutes: [1, 2] })).toBe(book);
    expect(withWeek(book, { ...week('mia'), progress: 2 })).toBe(book);
    const many = Array.from({ length: MAX_WEEK_PIECES + 1 }, (_, i) => ({ title: `P${i}`, deadline: '2000-03-14', level: null, expected: 80 }));
    expect(withWeek(book, { ...week('mia'), pieces: many })).toBe(book);
  });
});
