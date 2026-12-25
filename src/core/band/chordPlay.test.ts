import { describe, expect, it } from 'vitest';
import { CHORD_RULES, ChordPlay } from './chordPlay';

/** Four places, a second each at the tune's own pace. */
const play = (kept: readonly (readonly number[])[] = []) => new ChordPlay([1000, 1000, 1000, 1000], kept);
const { settleMs, gatherMs } = CHORD_RULES;

describe('the chords as they are pressed under the tune (ft_1_83 rule 7, step 4)', () => {
  it('ft_1_83.AC9 three keys sound at once, fewer after the moment in which others may still come', () => {
    const hand = play();
    hand.press(48, 0);
    expect(hand.take(10)).toBeNull();
    hand.press(52, 15);
    hand.press(55, 20);
    expect(hand.take(20)).toMatchObject({ place: 0, first: true });
    expect(hand.keys[0]).toEqual([48, 52, 55]);
    const one = play();
    one.press(53, 0);
    expect(one.take(settleMs - 1)).toBeNull();
    expect(one.take(settleMs)).toMatchObject({ place: 0, first: true });
    expect(one.take(settleMs + 1)).toBeNull();
  });

  it('ft_1_83.AC9 a key that comes a little later joins the chord, a later one begins the next', () => {
    const hand = play();
    hand.press(48, 0);
    hand.take(settleMs);
    hand.release(48);
    hand.press(52, gatherMs);
    expect(hand.take(gatherMs)).toEqual({ place: 0, first: false, rate: 1 });
    hand.release(52);
    expect(hand.keys[0]).toEqual([48, 52]);
    hand.press(53, gatherMs + 500);
    expect(hand.take(gatherMs + 500 + settleMs)).toMatchObject({ place: 1, first: true });
    expect(hand.keys.slice(0, 2)).toEqual([[48, 52], [53]]);
    // the same key pressed again soon after is the next chord too
    const again = play();
    again.press(48, 0);
    again.take(settleMs);
    again.press(48, 300);
    expect(again.keys.slice(0, 2)).toEqual([[48], [48]]);
  });

  it('ft_1_83.AC9 a small hand may roll its chord slowly while it holds a key of it, for half the time the chord has, and a finger that bounces gives no second one', () => {
    const hand = play();
    [48, 52, 55].forEach((midi, i) => hand.press(midi, i * 240));
    expect(hand.keys.slice(0, 2)).toEqual([[48, 52, 55], []]);
    // the common note still held under the next chord does not join the two
    hand.press(57, 900);
    expect(hand.keys.slice(0, 2)).toEqual([[48, 52, 55], [57]]);
    const bounced = play();
    bounced.press(48, 0);
    bounced.release(48);
    bounced.press(48, 120);
    expect(bounced.keys.slice(0, 2)).toEqual([[48], []]);
    expect(bounced.awaited).toBe(1);
  });

  it('ft_1_83.AC9 goes back to any place, to give that chord anew and leave the others', () => {
    const hand = play();
    for (const at of [0, 1000, 2000]) { hand.press(48, at); hand.take(at + settleMs); hand.release(48); }
    hand.goTo(1);
    expect(hand.lead).toEqual({ played: null, awaited: 1 });
    hand.press(53, 9000);
    expect(hand.take(9000 + settleMs)).toMatchObject({ place: 1, first: true, rate: 1 });
    expect(hand.keys).toEqual([[48], [53], [48], []]);
  });

  it('ft_1_83.AC9 the band leans toward the pace of the chords, and a pause to think slows nothing', () => {
    const hand = play(), rates: number[] = [];
    for (const at of [0, 800, 1600, 9000]) {
      hand.press(48, at);
      rates.push(hand.take(at + settleMs)!.rate);
    }
    expect(rates[0]).toBe(1);
    expect(rates[1]!).toBeGreaterThan(1.1);
    expect(rates[2]!).toBeGreaterThan(rates[1]!);
    expect(rates[3]).toBe(rates[2]);
  });

  it('ft_1_83.AC9 what was given before stands until it is given anew, and after the last place no key is a chord', () => {
    const hand = play([[48], [50], [52]]);
    expect(hand.keys).toEqual([[48], [50], [52], []]);
    expect(hand.awaited).toBe(0);
    for (const at of [0, 1000, 2000, 3000]) hand.press(55, at);
    expect(hand.keys).toEqual([[55], [55], [55], [55]]);
    expect(hand.awaited).toBeNull();
    hand.press(60, 4000);
    expect(hand.keys).toEqual([[55], [55], [55], [55]]);
  });
});
