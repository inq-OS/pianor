import { describe, expect, it } from 'vitest';
import { emptyBook, errandBookSchema } from './errands';
import { MAX_WEEK_PIECES, withWeek, type Week } from './week';

const week = (player: string, minutes = [10, 0, 25, 0, 0, 0, 0]): Week => ({
  player, written: '2026-03-04T17:00:00.000Z', minutes, today: 2, level: 3, progress: 0.4,
  pieces: [{ title: 'Polka', deadline: '2026-03-14', level: 62, expected: 85 }],
});

describe('each player\'s week for the phone page (ft_Y_18)', () => {
  it('ft_Y_18.AC6 a player\'s week goes in the book, in place of the older one, and the book keeps its shape', () => {
    const once = withWeek(emptyBook(), week('mia'));
    const twice = withWeek(withWeek(once, week('ott')), week('mia', [0, 0, 0, 0, 0, 0, 5]));
    expect(twice.weeks?.map((w) => [w.player, w.minutes[6]])).toEqual([['ott', 0], ['mia', 5]]);
    expect(errandBookSchema.safeParse(twice).success).toBe(true);
    // a book written before weeks existed reads as it was
    expect(errandBookSchema.parse(emptyBook()).weeks).toBeUndefined();
  });

  it('a week that does not keep to its shape is left out', () => {
    const book = emptyBook();
    expect(withWeek(book, { ...week('mia'), minutes: [1, 2] })).toBe(book);
    expect(withWeek(book, { ...week('mia'), progress: 2 })).toBe(book);
    const many = Array.from({ length: MAX_WEEK_PIECES + 1 }, (_, i) => ({ title: `P${i}`, deadline: '2026-03-14', level: null, expected: 80 }));
    expect(withWeek(book, { ...week('mia'), pieces: many })).toBe(book);
  });
});
