// Covers ft_0_02.AC2.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { printedBar } from './shortBars';
import { METERS, MS_PER_MINUTE, NOTE_TICKS, PPQ, barIndexAtTick, beamStarts, beamTicks, beatQuarters, pulseTicks, pulsesPerBar, meterName, buildBars, firstPrintedBar, fullBarTicks, msPerBeat, pickupTicks, msToTick, noteLengthOf, tickToMs, ticksPerBar } from './time';

describe('ticksPerBar', () => {
  it('computes common meters at 480 ppq', () => {
    expect(ticksPerBar({ num: 4, den: 4 })).toBe(1920);
    expect(ticksPerBar({ num: 3, den: 4 })).toBe(1440);
    expect(ticksPerBar({ num: 2, den: 4 })).toBe(960);
    expect(ticksPerBar({ num: 6, den: 8 })).toBe(1440);
  });
});

describe('pulse and beam group (d332)', () => {
  it('core_09.AC68 counts the quarter in x/4, the half in 2/2, the eighth in 3/8 and the dotted quarter in compound meters', () => {
    expect(pulseTicks({ num: 4, den: 4 })).toBe(PPQ);
    expect(pulseTicks({ num: 3, den: 4 })).toBe(PPQ);
    expect(pulseTicks({ num: 2, den: 4 })).toBe(PPQ);
    expect(pulseTicks({ num: 2, den: 2 })).toBe(2 * PPQ);
    expect(pulseTicks({ num: 3, den: 8 })).toBe(PPQ / 2);
    expect(pulseTicks({ num: 6, den: 8 })).toBe(1.5 * PPQ);
    expect(pulseTicks({ num: 9, den: 8 })).toBe(1.5 * PPQ);
    expect(pulseTicks({ num: 12, den: 8 })).toBe(1.5 * PPQ);
    expect([2, 3, 2, 3, 4].map((_, i) => pulsesPerBar([{ num: 2, den: 2 }, { num: 3, den: 8 }, { num: 6, den: 8 }, { num: 9, den: 8 }, { num: 12, den: 8 }][i]!))).toEqual([2, 3, 2, 3, 4]);
    expect(beatQuarters({ num: 6, den: 8 })).toBe(1.5);
    expect(beatQuarters({ num: 4, den: 4 })).toBe(1);
  });

  it('core_09.AC68 beams by the quarter in x/4 and 2/2 and by three eighths in x/8', () => {
    expect(beamTicks({ num: 4, den: 4 })).toBe(PPQ);
    expect(beamTicks({ num: 2, den: 2 })).toBe(PPQ);
    for (const num of [3, 6, 9, 12]) expect(beamTicks({ num, den: 8 })).toBe(1.5 * PPQ);
  });

  it('core_09.AC68 every supported meter holds a whole number of pulses and beam groups in a bar', () => {
    expect(METERS.map(meterName)).toEqual(['4/4', '3/4', '2/4', '2/2', '3/8', '6/8', '9/8', '12/8', '5/4', '5/8', '7/8', '2/8', '4/8', '3/2', '1/4', '4/2', '6/4', '9/4', '6/16', '9/16', '12/16']);
    for (const meter of METERS) {
      expect(Number.isInteger(ticksPerBar(meter) / pulseTicks(meter))).toBe(true);
      expect(beamStarts(meter)?.every((at) => at < ticksPerBar(meter)) ?? Number.isInteger(ticksPerBar(meter) / beamTicks(meter))).toBe(true);
      expect(Number.isInteger(pulseTicks(meter) / (PPQ / 8))).toBe(true);
    }
  });
});

describe('buildBars and barIndexAtTick', () => {
  it('builds contiguous bars and follows a meter change', () => {
    const bars = buildBars([{ tick: 0, num: 4, den: 4 }, { tick: 3840, num: 3, den: 4 }], 4);
    expect(bars.map((b) => b.endTick - b.startTick)).toEqual([1920, 1920, 1440, 1440]);
    expect(bars[3]!.endTick).toBe(3840 + 2880);
  });

  it('finds the bar for a tick, treating endTick as exclusive', () => {
    const bars = buildBars([{ tick: 0, num: 4, den: 4 }], 3);
    expect(barIndexAtTick(bars, 0)).toBe(0);
    expect(barIndexAtTick(bars, 1919)).toBe(0);
    expect(barIndexAtTick(bars, 1920)).toBe(1);
    expect(barIndexAtTick(bars, 5760)).toBe(-1);
  });

  it('every tick inside the piece maps to a bar that contains it (property)', async () => {
    const bars = buildBars([{ tick: 0, num: 4, den: 4 }, { tick: 3840, num: 3, den: 4 }], 8);
    const total = bars[7]!.endTick;
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: total - 1 }), (tick) => {
        const bar = bars[barIndexAtTick(bars, tick)]!;
        expect(tick).toBeGreaterThanOrEqual(bar.startTick);
        expect(tick).toBeLessThan(bar.endTick);
      }),
    );
  });
});

describe('empty maps', () => {
  it('refuse to guess a tempo or meter', () => {
    expect(() => tickToMs([], 10)).toThrow(/tempoMap/);
    expect(() => msToTick([], 10)).toThrow(/tempoMap/);
    expect(() => buildBars([], 2)).toThrow(/meterMap/);
  });
});

describe('tick and millisecond conversion', () => {
  it('120 bpm: a quarter note is 500 ms', () => {
    expect(tickToMs([{ tick: 0, bpm: 120 }], 480)).toBe(500);
    expect(msToTick([{ tick: 0, bpm: 120 }], 500)).toBe(480);
  });

  it('follows tempo changes', () => {
    const map = [{ tick: 0, bpm: 120 }, { tick: 960, bpm: 60 }];
    expect(tickToMs(map, 960)).toBe(1000);
    expect(tickToMs(map, 1440)).toBe(2000);
    expect(msToTick(map, 2000)).toBe(1440);
  });

  it('round-trips ticks through milliseconds (property)', async () => {
    const map = [{ tick: 0, bpm: 70 }, { tick: 1920, bpm: 95 }, { tick: 5000, bpm: 50 }];
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 20000 }), (tick) => {
        expect(msToTick(map, tickToMs(map, tick))).toBe(tick);
      }),
    );
  });

  it('is monotonic (property)', async () => {
    const map = [{ tick: 0, bpm: 70 }, { tick: 1920, bpm: 95 }];
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 20000 }), fc.integer({ min: 1, max: 500 }), (tick, d) => {
        expect(tickToMs(map, tick + d)).toBeGreaterThan(tickToMs(map, tick));
      }),
    );
  });
});

describe('msPerBeat', () => {
  it('is a minute divided by the beats in it', () => {
    expect(MS_PER_MINUTE).toBe(60_000);
    expect(msPerBeat(60)).toBe(1000);
    expect(msPerBeat(120)).toBe(500);
  });
});

describe('note lengths', () => {
  it('names a length among all or among the allowed ones', () => {
    expect(noteLengthOf(PPQ)).toBe('quarter');
    expect(noteLengthOf(1.5 * PPQ)).toBe('dottedQuarter');
    expect(noteLengthOf(1.5 * PPQ, ['quarter', 'half'])).toBeUndefined();
    expect(noteLengthOf(100)).toBeUndefined();
    expect(NOTE_TICKS.whole).toBe(4 * PPQ);
  });
});

describe('fullBarTicks and pickupTicks (core_09.AC22)', () => {
  const meter = [{ tick: 0, num: 3, den: 4 }];
  it('core_09.AC22 a whole bar comes from the meter, and a short first bar is the pick-up', () => {
    expect(fullBarTicks(meter)).toBe(1440);
    const withPickup = [{ index: 0, startTick: 0, endTick: 480 }, { index: 1, startTick: 480, endTick: 1920 }, { index: 2, startTick: 1920, endTick: 2880 }];
    expect(pickupTicks(withPickup, meter)).toBe(480);
    expect(pickupTicks(buildBars(meter, 3), meter)).toBe(0);
    // one short bar alone is no pick-up: nothing follows it
    expect(pickupTicks([{ index: 0, startTick: 0, endTick: 480 }], meter)).toBe(0);
    expect(() => fullBarTicks([])).toThrow();
  });
});

describe('printed bar numbers (core_09.AC25, d120)', () => {
  const meter = [{ tick: 0, num: 4, den: 4 }];
  const withPickup = [{ index: 0, startTick: 0, endTick: 480 }, { index: 1, startTick: 480, endTick: 2400 }, { index: 2, startTick: 2400, endTick: 3840 }];

  it('core_09.AC25 a pick-up is printed as bar 0 and the first full bar as 1; without one the first bar is 1', () => {
    expect(firstPrintedBar({ bars: withPickup, meterMap: meter })).toBe(0);
    expect([0, 1, 2].map((i) => printedBar({ bars: withPickup, meterMap: meter }, i))).toEqual([0, 1, 2]);
    const plain = buildBars(meter, 3);
    expect(firstPrintedBar({ bars: plain, meterMap: meter })).toBe(1);
    expect([0, 1, 2].map((i) => printedBar({ bars: plain, meterMap: meter }, i))).toEqual([1, 2, 3]);
  });
});
