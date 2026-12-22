import { describe, expect, it } from 'vitest';
import { shippedLadders } from '../../../tests/helpers/ladders';
import type { ItemStat, PracticeRecord } from '../trainer/noteBook';
import { keepRound, kiurOffers, offered, OFFER_RULES, placingSchema, readsAbove, setWhen, takeBack, tunesWait, type PlacedRound, type Placing } from './index';

const ladders = shippedLadders('reading', 'values', 'intervals');
const scale = [48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76];
/** `notes` first met on `day`, each asked four times, the ones of `missed` wrong at first, each found in `ms`. */
const record = (notes: readonly number[], { day = () => '2000-01-01', missed = [], ms = 700 }: { day?: (i: number) => string; missed?: readonly number[]; ms?: number } = {}): PracticeRecord => ({
  items: Object.fromEntries(notes.flatMap((midi, i): [string, ItemStat][] => {
    const wrong = missed.includes(midi);
    const at = day(i);
    return [
      [`note:${midi}`, { days: { [at]: [4, wrong ? 3 : 0] }, times: [], lates: [], cold: { [at]: [wrong ? 0 : 1, null] } }],
      [`reach:${midi}`, { days: { [at]: [4, wrong ? 3 : 0] }, times: [], lates: [], cold: { [at]: [wrong ? 0 : 1, wrong ? null : ms] } }],
    ];
  })),
  drill: [],
});

describe('when Kiur brings the round (ft_1_74.AC6)', () => {
  it('ft_1_74.AC6 a student who meets many new notes in days and reads each at once reads above their levels', () => {
    expect(readsAbove(record(scale.slice(4, 14)), ladders, {})).toBe(true);
  });
  it('ft_1_74.AC6 few notes, notes missed, notes worked out and notes met over weeks are a beginner', () => {
    expect(readsAbove(record([60, 62, 64, 65, 67]), ladders, {})).toBe(false);
    expect(readsAbove(record(scale.slice(4, 14), { missed: [64, 55] }), ladders, {})).toBe(false);
    expect(readsAbove(record(scale.slice(4, 14), { ms: 2 * OFFER_RULES.quickMs }), ladders, {})).toBe(false);
    expect(readsAbove(record(scale.slice(4, 14), { day: (i) => `2000-01-${String(1 + i * 3).padStart(2, '0')}` }), ladders, {})).toBe(false);
    expect(readsAbove({ items: {}, drill: [] }, ladders, {})).toBe(false);
  });
  it('ft_1_74.AC6 notes the levels hold already say nothing', () => {
    const all = Object.fromEntries(ladders.map((l) => [l.id, l.levels.length]));
    expect(readsAbove(record(scale), ladders, all)).toBe(false);
  });
  it('ft_1_74.AC6 one who reads the treble staff alone is a reader though the bass goes wrong', () => {
    expect(readsAbove(record(scale, { missed: scale.filter((m) => m < 60) }), ladders, {})).toBe(true);
  });

  const round = (over: Partial<PlacedRound> = {}): PlacedRound => ({ day: '2000-01-02', ms: 300_000, tunes: 12, over: true, more: false, levels: { values: 5 }, ...over });
  const yes = () => true;
  it('ft_1_74.AC6 Kiur asks once, by himself only for a reader; what is put off waits in the room without his asking again', () => {
    expect(kiurOffers({}, '2000-01-01', () => false)).toBe(false);
    expect(kiurOffers({}, '2000-01-01', yes)).toBe(true);
    const put = offered({});
    expect(kiurOffers(put, '2000-01-02', yes)).toBe(false);
    expect(tunesWait(put)).toBe(true);
    const played = keepRound(put, round());
    expect(tunesWait(played)).toBe(false);
    expect(kiurOffers(played, '2000-01-09', yes)).toBe(false);
  });
  it('ft_1_74.AC6 a round that ran out of time with more to find is offered once more, on another day', () => {
    const first = keepRound(offered({}), round({ more: true }));
    expect(kiurOffers(first, '2000-01-02', yes)).toBe(false);
    expect(kiurOffers(first, '2000-01-03', () => false)).toBe(true);
    const second = keepRound(offered(first), round({ day: '2000-01-03', more: true }));
    expect(kiurOffers(second, '2000-01-04', yes)).toBe(false);
  });
  it('ft_1_74.AC6 a round left before its end keeps what it found and waits to go on', () => {
    const left = keepRound(offered({}), round({ over: false }));
    expect(left.found).toEqual({ values: 5 });
    expect(tunesWait(left)).toBe(true);
    expect(keepRound(offered({}), round({ over: false, tunes: 0, levels: {} }))).toEqual(offered({}));
  });
  it('ft_1_74.AC6 the teacher brings it on the next visit, or never', () => {
    const played = keepRound(offered({}), round());
    const next = setWhen(played, 'next');
    expect(kiurOffers(next, '2000-01-09', () => false)).toBe(true);
    expect(kiurOffers(keepRound(offered(next), round()), '2000-01-09', () => false)).toBe(false);
    const never = setWhen(offered({}), 'never');
    expect(kiurOffers(never, '2000-01-09', yes)).toBe(false);
    expect(tunesWait(never)).toBe(false);
    expect(setWhen(setWhen(played, 'next'), 'kiur')).toEqual(played);
  });
  it('ft_1_74.AC6 tunes put off or left half played come back when the teacher lets Kiur decide again', () => {
    const left = keepRound(offered({}), round({ over: false }));
    const second = keepRound(offered(keepRound(offered({}), round({ more: true }))), round({ day: '2000-01-03', over: false }));
    for (const placing of [left, second, offered({})]) for (const words of [['never'], ['next'], ['next', 'never']] as const) {
      const back = setWhen(words.reduce<Placing>(setWhen, placing), 'kiur');
      expect(back).toEqual(placing);
      expect(tunesWait(back)).toBe(true);
    }
  });
  it('ft_1_74.AC6 "next visit" has him ask once though the tunes wait, and then they wait again', () => {
    const next = setWhen(offered({}), 'next');
    expect(kiurOffers(next, '2000-01-02', () => false)).toBe(true);
    expect(offered(next)).toEqual(offered({}));
  });
  it('ft_1_74.AC7 the found levels are taken back and the last round stays known; the save reads back as written', () => {
    const played = keepRound(offered({}), round());
    expect(placingSchema.parse(played)).toEqual(played);
    expect(takeBack(played).found).toBeUndefined();
    expect(takeBack(played).last).toEqual(played.last);
  });
});
