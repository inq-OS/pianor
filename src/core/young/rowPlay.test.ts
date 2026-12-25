// Covers ft_1_61.AC7 (playing the colour row: the dot's colour in any octave, wrong keys shown and waited past) and
// ft_1_61.AC9 (each bubble fills while its key is held) and ft_1_61.AC12 (notes first) and ft_1_61.AC14 (the row's one octave of on-screen keys).
import { describe, expect, it } from 'vitest';
import { PAIR_PRESS, pointedKey, RowPlay, rowKeyOf, rowKeys, ROW_KEYS, staffKeys, tuneClean } from './rowPlay';
import type { RowTune } from './rowTunes';

const tune: RowTune = {
  id: 't@0', piece: 't', bar: 0, colours: 3,
  dots: [{ letter: 'C', midi: 60, beats: 1 }, { letter: 'D', midi: 62, beats: 2 }, { letter: 'E', midi: 64, beats: 1 }],
};
const rules = { beatMs: 1000, fullAt: 0.8 };

describe('playing the colour row (ft_1_61)', () => {
  it('ft_1_61.AC7 the dot\'s colour in any octave is right; the time to it counts from the dot being awaited', () => {
    const play = new RowPlay(tune, true, 1000, rules);
    expect(play.press(48, 1800)).toEqual({ verdict: 'right', dot: 0, reachMs: 800 });
    expect(play.awaiting).toBe(1);
    expect(play.press(74, 2300)).toEqual({ verdict: 'right', dot: 1, reachMs: 500 });
  });

  it('ft_1_61.AC7 a wrong key is shown and waited past; the dot then keeps no time and is not right at first try', () => {
    const play = new RowPlay(tune, true, 0, rules);
    expect(play.press(62, 100).verdict).toBe('wrong');
    expect(play.wrong).toEqual({ letter: 'D' });
    expect(play.press(61, 150).verdict).toBe('wrong');
    expect(play.wrong).toEqual({ letter: null });
    expect(play.awaiting).toBe(0);
    expect(play.press(60, 400)).toEqual({ verdict: 'right', dot: 0, reachMs: null });
    expect(play.wrong).toBeNull();
    expect(play.rightAtFirst(0)).toBe(false);
  });

  it('ft_1_61.AC15 a palm on the keys is no try: three wrong keys at once leave the dot at its first try, a slip before them stays', () => {
    const play = new RowPlay(tune, true, 0, rules);
    expect([62, 64, 65].map((midi, i) => play.press(midi, 100 + i * 20).verdict)).toEqual(['wrong', 'wrong', 'splash']);
    expect(play.press(60, 900)).toMatchObject({ verdict: 'right' });
    expect(play.rightAtFirst(0)).toBe(true);
    const rolled = new RowPlay(tune, true, 0, rules);
    [62, 64, 65, 67, 69].forEach((midi, i) => rolled.press(midi, 100 + i * 120));
    rolled.press(60, 2000);
    expect(rolled.rightAtFirst(0)).toBe(true);
    const slipped = new RowPlay(tune, true, 0, rules);
    slipped.press(62, 0);
    for (const [i, midi] of [62, 64, 65].entries()) slipped.press(midi, 1000 + i * 20);
    slipped.press(60, 2000);
    expect(slipped.rightAtFirst(0)).toBe(false);
  });

  it('ft_1_61.AC9 each bubble fills while its key is held, by its own length; let go early it stays short', () => {
    const play = new RowPlay(tune, true, 0, rules);
    play.press(60, 0);
    expect(play.fill(0, 400)).toBeCloseTo(0.5);
    play.release(60, 1000);
    expect(play.holdOf(0, 1000)).toBe('full');
    play.press(62, 1000);
    // a two-beat dot fills half as fast
    expect(play.fill(1, 1800)).toBeCloseTo(0.5);
    play.release(62, 1800);
    expect(play.holdOf(1, 5000)).toBe('short');
    expect(play.fill(1, 5000)).toBeCloseTo(0.5);
  });

  it('ft_1_61.AC9 the tune is over once every dot is played and the last one\'s hold is known; its summary counts them', () => {
    const play = new RowPlay(tune, true, 0, rules);
    play.press(60, 0); play.release(60, 900);
    play.press(65, 1000);
    play.press(62, 1100); play.release(62, 3100);
    play.press(64, 3200);
    expect(play.finished(3300)).toBe(false);
    play.release(64, 3400);
    expect(play.finished(3400)).toBe(true);
    expect(play.summary(3400)).toEqual({ right: 2, full: 2, notes: 3 });
    expect(play.press(60, 4000).verdict).toBe('ignored');
  });

  it('ft_1_61.AC9 with the holds off every played bubble is full and the tune is over with its last key', () => {
    const play = new RowPlay(tune, false, 0, rules);
    play.press(60, 0);
    expect(play.fill(0, 1)).toBe(1);
    play.press(62, 10); play.press(64, 20);
    expect(play.finished(20)).toBe(true);
    expect(play.summary(20)).toEqual({ right: 3, full: null, notes: 3 });
  });

  it('a repeated letter needs the key again: the second dot holds from its own press', () => {
    const again: RowTune = { ...tune, dots: [{ letter: 'C', midi: 60, beats: 1 }, { letter: 'C', midi: 60, beats: 1 }] };
    const play = new RowPlay(again, true, 0, rules);
    play.press(60, 0); play.release(60, 1000);
    play.press(60, 1200);
    expect(play.fill(1, 1600)).toBeCloseTo(0.5);
    play.release(60, 1500);
    expect(play.holdOf(0, 2000)).toBe('full');
    expect(play.holdOf(1, 2000)).toBe('short');
  });

  it('ft_1_61.AC7 a tune is clean when every dot was right at first try and every asked bubble full', () => {
    expect(tuneClean({ right: 3, full: 3, notes: 3 })).toBe(true);
    expect(tuneClean({ right: 3, full: null, notes: 3 })).toBe(true);
    expect(tuneClean({ right: 2, full: 3, notes: 3 })).toBe(false);
    expect(tuneClean({ right: 3, full: 2, notes: 3 })).toBe(false);
  });

  it('ft_1_61.AC12 notes first: with the holds off a dot right at first try shines at its key and its bubble is full at once', () => {
    const play = new RowPlay(tune, false, 0, rules);
    play.press(60, 300);
    expect(play.fill(0, 300)).toBe(1);
    expect(play.shoneAtMs(0, 300)).toBe(300);
    expect(play.press(64, 400).verdict).toBe('wrong');
    play.press(62, 500);
    expect(play.shoneAtMs(1, 500)).toBeNull();
    expect(play.finished(500)).toBe(false);
    play.press(64, 600);
    expect(play.finished(600)).toBe(true);
  });

  it('ft_1_61.AC11 with the holds on a dot shines once its bubble is full, at the moment it filled; one let go short never shines', () => {
    const play = new RowPlay(tune, true, 0, rules);
    play.press(60, 0);
    expect(play.shoneAtMs(0, 500)).toBeNull();
    expect(play.shoneAtMs(0, 900)).toBe(800);
    play.release(60, 900);
    play.press(62, 1000);
    play.release(62, 1500);
    expect(play.shoneAtMs(1, 3000)).toBeNull();
  });
});

describe('the row\'s octave of keys', () => {
  it('ft_1_61.AC14 finds every dot\'s key in the one octave shown, middle C up to its B', () => {
    expect(ROW_KEYS).toEqual({ low: 60, high: 71 });
    expect(rowKeyOf(60, 'right')).toBe(60);
    expect(rowKeyOf(71, 'right')).toBe(71);
    expect(rowKeyOf(48, 'right')).toBe(60); // C3
    expect(rowKeyOf(76, 'right')).toBe(64); // E5
    expect(rowKeyOf(59, 'right')).toBe(71); // B3
  });

  it('ft_1_61.AC17 Kiur points at a low G where the big staff writes it, and at the row\'s one G on the row', () => {
    expect(pointedKey(55, true, 'right')).toBe(55);
    expect(pointedKey(55, false, 'right')).toBe(67);
  });
});

describe('the left hand\'s keys (ft_1_61 rule 18)', () => {
  it('ft_1_61.AC23 shows the octave under middle C, and Kiur points there', () => {
    expect(rowKeys('left')).toEqual({ low: 48, high: 59 });
    expect(rowKeyOf(43, 'left')).toBe(55);
    expect(pointedKey(43, true, 'left')).toBe(43);
    expect(staffKeys([{ midi: 43 }, { midi: 52 }], 'left')).toEqual({ low: 41, high: 59 });
  });
});

describe('the big staff\'s keys (ft_1_61 rule 14)', () => {
  it('ft_1_61.AC17 shows the row\'s octave, and on to the note a song needs under or over it', () => {
    const keys = (...midi: number[]) => staffKeys(midi.map((m) => ({ midi: m })), 'right');
    expect(keys(60, 67)).toEqual(ROW_KEYS);
    expect(keys(55, 60)).toEqual({ low: 53, high: 71 }); // G3: from F3
    expect(keys(50)).toEqual({ low: 48, high: 71 }); // D3: from C3
    expect(keys(60, 74)).toEqual({ low: 60, high: 76 }); // D5: to E5
    expect(keys(79)).toEqual({ low: 60, high: 83 });
  });

  describe('two notes at once (ft_1_61.AC24)', () => {
    const pair: RowTune = { ...tune, dots: [{ letter: 'E', midi: 64, beats: 1, under: { letter: 'C', midi: 60 } }, { letter: 'D', midi: 62, beats: 1 }] };

    it('ft_1_61.AC24 both keys down together play the dot, in either order and any octave; the first shows as half', () => {
      for (const [first, second, half] of [[64, 60, 'E'], [48, 76, 'C']] as const) {
        const play = new RowPlay(pair, false, 0, rules);
        expect(play.press(first, 500)).toEqual({ verdict: 'half', dot: 0, reachMs: null });
        expect(play.half(600)).toBe(half);
        expect(play.awaiting).toBe(0);
        expect(play.fill(0, 600)).toBe(0);
        expect(play.press(second, 700)).toEqual({ verdict: 'right', dot: 0, reachMs: 700 });
        expect(play.half(700)).toBeNull();
        expect(play.rightAtFirst(0)).toBe(true);
        expect(play.fill(0, 700)).toBe(1);
        expect(play.pressedMs).toEqual([700]);
      }
    });

    it('ft_1_61.AC24 a first key let go counts a moment longer, then its bubble empties; never a mistake', () => {
      const play = new RowPlay(pair, false, 0, rules);
      play.press(64, 100);
      play.release(64, 200);
      expect(play.half(200 + PAIR_PRESS.keepMs)).toBe('E');
      expect(play.half(201 + PAIR_PRESS.keepMs)).toBeNull();
      expect(play.press(60, 2000).verdict).toBe('half');
      expect(play.half(2000)).toBe('C');
      expect(play.press(64, 2100).verdict).toBe('right');
      expect(play.rightAtFirst(0)).toBe(true);
      const quick = new RowPlay(pair, false, 0, rules);
      quick.press(64, 100);
      quick.release(64, 200);
      expect(quick.press(60, 400).verdict).toBe('right');
    });

    it('ft_1_61.AC24 a first key held down has begun the tune, however long: the game does not play it again over it', () => {
      const play = new RowPlay(pair, false, 0, rules);
      expect(play.untouched(5000)).toBe(true);
      play.press(64, 5000);
      expect(play.untouched(60_000)).toBe(false);
      play.release(64, 60_000);
      expect(play.untouched(61_000)).toBe(true);
      play.press(64, 62_000);
      play.press(60, 62_100);
      expect(play.untouched(62_200)).toBe(false);
    });

    it('ft_1_61.AC24 on the on-screen keys a mouse, with its one finger, has time to find the second key', () => {
      const play = new RowPlay(pair, false, 0, rules);
      play.press(64, 100);
      play.release(64, 200, true);
      expect(play.press(60, 4000).verdict).toBe('right');
      expect(play.rightAtFirst(0)).toBe(true);
    });

    it('ft_1_61.AC24 a wrong key is a slip, and the key held still counts; the same key again changes nothing', () => {
      const play = new RowPlay(pair, false, 0, rules);
      play.press(64, 100);
      expect(play.press(64, 150).verdict).toBe('half');
      expect(play.press(62, 200).verdict).toBe('wrong');
      expect(play.half(250)).toBe('E');
      expect(play.press(60, 300)).toEqual({ verdict: 'right', dot: 0, reachMs: null });
      expect(play.rightAtFirst(0)).toBe(false);
    });

    it('ft_1_61.AC24 holding to fill, the pair fills while both are down', () => {
      const play = new RowPlay(pair, true, 0, rules);
      play.press(64, 0);
      play.press(60, 1000);
      expect(play.fill(0, 1400)).toBeCloseTo(0.5);
      play.release(64, 1400);
      expect(play.holdOf(0, 5000)).toBe('short');
      play.release(60, 1900);
      expect(play.fill(0, 5000)).toBeCloseTo(0.5);
    });
  });

  it('ft_1_61.AC31 with the holds on the light waits until the bubble before could be full; notes first, it does not', () => {
    for (const holds of [true, false]) {
      const play = new RowPlay(tune, holds, 0, rules);
      expect(play.heldBeforeMs).toBe(0);
      play.press(60, 100);
      expect(play.heldBeforeMs).toBe(holds ? tune.dots[0]!.beats * rules.beatMs : 0);
    }
  });
});
