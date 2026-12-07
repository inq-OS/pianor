import { describe, expect, it } from 'vitest';
import { emptyBook, errandBookSchema } from './errands';
import { GO_ON_MS, LIVE_MS, addBars, goOnOrStart, nowShown, startNow, withNow, type NowPlaying } from './nowPlaying';

const book = () => ({ ...emptyBook(), players: [{ id: 'mia', name: 'M' }] });
const start = (): NowPlaying => startNow({ player: 'mia', title: 'Polka', mode: 'wait', at: 1_000_000 });

describe('playing now on the phone page (ft_Y_18 step 10)', () => {
  it('ft_Y_18.AC11 the bars played add up: notes, notes right first try and bars, with the time of the last', () => {
    const now = addBars(addBars(start(), [{ notes: 4, firstTry: 3 }], 1_010_000), [{ notes: 5, firstTry: 5 }, { notes: 2, firstTry: 0 }], 1_020_000);
    expect(now).toMatchObject({ notes: 11, firstTry: 8, bars: 3, since: 1_000_000, at: 1_020_000 });
  });

  it('ft_Y_18.AC11 the same piece started again soon after goes on as one play; another piece, player or a long break starts anew', () => {
    const last = { ...addBars(start(), [{ notes: 4, firstTry: 3 }], 1_010_000), ended: true as const };
    const again = goOnOrStart(last, { player: 'mia', title: 'Polka', mode: 'tempo', at: 1_030_000 });
    expect(again).toEqual({ player: 'mia', title: 'Polka', mode: 'tempo', since: 1_000_000, at: 1_030_000, bars: 1, notes: 4, firstTry: 3 });
    expect(goOnOrStart(last, { player: 'mia', title: 'Waltz', mode: 'wait', at: 1_030_000 }).bars).toBe(0);
    expect(goOnOrStart(last, { player: 'mia', title: 'Polka', mode: 'wait', at: 1_010_000 + GO_ON_MS + 1 }).since).toBe(1_010_000 + GO_ON_MS + 1);
    expect(goOnOrStart(null, { player: 'mia', title: 'Polka', mode: 'wait', at: 5 }).since).toBe(5);
  });

  it('ft_Y_18.AC11 the player\'s record goes in the book in place of the older one, only for a player the book lists', () => {
    const once = withNow(book(), start());
    const twice = withNow(once, { ...start(), title: 'Waltz' });
    expect(twice.now?.map((n) => n.title)).toEqual(['Waltz']);
    expect(errandBookSchema.safeParse(twice).success).toBe(true);
    const other = book();
    expect(withNow(other, { ...start(), player: 'eve' })).toBe(other);
    expect(errandBookSchema.parse(emptyBook()).now).toBeUndefined();
  });

  it('ft_Y_18.AC11 the phone shows it as playing now while it was written lately and not ended, else as the last play', () => {
    const now = start();
    expect(nowShown(now, now.at + LIVE_MS - 1)).toBe('live');
    expect(nowShown(now, now.at + LIVE_MS + 1)).toBe('last');
    expect(nowShown({ ...now, ended: true }, now.at + 1)).toBe('last');
    // a phone clock a little behind the laptop's still reads it as live
    expect(nowShown(now, now.at - 30_000)).toBe('live');
  });
});
