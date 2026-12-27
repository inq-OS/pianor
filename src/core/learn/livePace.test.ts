// Covers core_13.AC1, core_13.AC5, core_13.AC6.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { swingOf, tickToMs } from '../chart';
import { WaitMode } from '../judge/wait';
import type { JudgeEvent } from '../judge/types';
import { learnPace, paceClick, waveQuarterMs } from './livePace';

// two bars of quarter notes at 120 BPM: C D E F | G A B C
const midis = [60, 62, 64, 65, 67, 69, 71, 72];
const chart = chartWith(midis.map((midi, i) => ({ tick: i * 480, dur: 480, midi })), { tempoMap: [{ tick: 0, bpm: 120 }] });

function played(times: readonly number[]): JudgeEvent[] {
  const mode = new WaitMode(chart);
  return times.flatMap((timeMs, i) => mode.handle({ kind: 'on', midi: midis[i]!, velocity: 80, timeMs, source: 'test' }));
}

describe('learnPace', () => {
  it('has the last key\'s place in the bar but no pace before three keys and no baseline', () => {
    expect(learnPace(chart, [], null)).toEqual({ beats: 4, beatMs: null, press: null });
    const pace = learnPace(chart, played([1000, 2000]), null);
    expect(pace.beatMs).toBeNull();
    expect(pace.press).toMatchObject({ tick: 480, place: 1, atMs: 2000 });
  });

  it('core_13.AC5 takes the piece\'s baseline before the run has a pace of its own', () => {
    // a baseline of 60 BPM: a quarter a second; the second key came after 400 ms, 60% short: early, far off
    const pace = learnPace(chart, played([1000, 1400]), 60);
    expect(pace.beatMs).toBe(1000);
    expect(pace.press!.mark).toMatchObject({ side: 'early', far: true });
    expect(pace.press!.mark!.at).toBeCloseTo(0.4); // the hand was not yet halfway to the dot
  });

  it('core_13.AC5 a beat follows the tempo written where the student plays: in a song\'s slower part it is as much longer', () => {
    // a bar at 168, then a bar at 84, each key at its written time: the student is right in the tempo all along
    const song = chartWith(midis.map((midi, i) => ({ tick: i * 480, dur: 480, midi })), { tempoMap: [{ tick: 0, bpm: 168 }, { tick: 1920, bpm: 84 }] });
    const events = (keys: number) => {
      const mode = new WaitMode(song);
      return midis.slice(0, keys).flatMap((midi, i) => mode.handle({ kind: 'on', midi, velocity: 80, timeMs: 1000 + tickToMs(song.tempoMap, i * 480, 480), source: 'test' }));
    };
    const fast = learnPace(song, events(3), null), slow = learnPace(song, events(6), null);
    expect(fast.beatMs).toBeCloseTo(60000 / 168);
    expect(slow.beatMs).toBeCloseTo(60000 / 84);
    expect(slow.press!.mark).toMatchObject({ side: 'even' });
    expect(paceClick(slow)!.bpm).toBe(84);
    // the baseline, before the run has a pace of its own, is a pace at the first tempo
    expect(learnPace(song, events(1), 84).beatMs).toBeCloseTo(60000 / 84);
  });

  it('core_13.AC5 core_13.AC6 a key just before a change of tempo still has the beat of its own tempo, and the click its next beat', () => {
    // eighths at 90, back to 168 after a bar; the latest key is the last eighth before the change
    const song = chartWith(Array.from({ length: 10 }, (_, i) => ({ tick: i * 240, dur: 240, midi: 60 })), { tempoMap: [{ tick: 0, bpm: 90 }, { tick: 1920, bpm: 168 }] });
    const mode = new WaitMode(song);
    const events = Array.from({ length: 8 }, (_, i) => mode.handle({ kind: 'on', midi: 60, velocity: 80, timeMs: 1000 + tickToMs(song.tempoMap, i * 240, 480), source: 'test' })).flat();
    const pace = learnPace(song, events, null);
    expect(pace.beatMs).toBeCloseTo(60000 / 90);
    expect(paceClick(pace)!.startAtMs).toBeCloseTo(1000 + tickToMs(song.tempoMap, 1920, 480));
  });

  it('core_13.AC5 gives no mark to a key whose gap held a wrong key: the time a slip takes to put right is no pace', () => {
    const mode = new WaitMode(chart);
    const press = (midi: number, timeMs: number) => mode.handle({ kind: 'on', midi, velocity: 80, timeMs, source: 'test' });
    const slipped = [...press(60, 1000), ...press(62, 2000), ...press(64, 3000), ...press(66, 4000), ...press(65, 7000)];
    expect(learnPace(chart, slipped, null)).toMatchObject({ beatMs: 1000, press: { atMs: 7000, mark: null } });
    // the next key is held against the pace again
    expect(learnPace(chart, [...slipped, ...press(67, 8000)], null).press!.mark).toMatchObject({ side: 'even' });
  });

  it('core_13.AC5 follows the student\'s own pace once three keys are played, and marks a key late against it', () => {
    // a quarter a second, then a gap of 1300 ms: 30% late against the run's own pace of 60 BPM, not far off
    const pace = learnPace(chart, played([1000, 2000, 3000, 4000, 5300]), 120);
    expect(pace.beatMs).toBe(1000);
    expect(pace.press).toMatchObject({ place: 0, atMs: 5300, mark: { side: 'late', far: false } }); // the next bar's first beat
    expect(pace.press!.mark!.at).toBeCloseTo(0.3);
    expect(learnPace(chart, played([1000, 2000, 3000, 4000]), null).press!.mark).toMatchObject({ side: 'even', at: 3 });
  });

  it('core_13.AC5 marks a swing piece\'s keys even at any steady pace, its eighths swung or even (core_09.AC80)', () => {
    const ticks = [0, 480, 960, 1200, 1440, 1680, 1920, 2160, 2400, 2880];
    const swing = chartWith(ticks.map((tick, i) => ({ tick, dur: (ticks[i + 1] ?? 3360) - tick, midi: 60 + i })), { swing: true, tempoMap: [{ tick: 0, bpm: 120 }] });
    const heard = swingOf(swing)!;
    for (const speed of [0.7, 1, 1.3]) {
      for (const place of [heard, (tick: number) => tick]) {
        const mode = new WaitMode(swing);
        const events: JudgeEvent[] = [];
        const sides = ticks.map((tick, i) => {
          events.push(...mode.handle({ kind: 'on', midi: 60 + i, velocity: 80, timeMs: 1000 + tickToMs(swing.tempoMap, place(tick), swing.ppq) / speed, source: 'test' }));
          return learnPace(swing, events, null).press!.mark?.side;
        });
        expect([speed, ...sides.slice(2)]).toEqual([speed, ...ticks.slice(2).map(() => 'even')]);
      }
    }
  });

  it('keeps a mark of a long pause within one beat of its dot', () => {
    const pace = learnPace(chart, played([1000, 2000, 3000, 7000]), null);
    expect(pace.press!.mark).toMatchObject({ side: 'late', far: true });
    expect(pace.press!.mark!.at).toBeCloseTo(4); // place 3, one beat late at most
  });
});

describe('paceClick', () => {
  it('core_13.AC6 clicks on at the student\'s pace from the next beat after the key, on the bar\'s grid', () => {
    expect(paceClick(learnPace(chart, played([1000, 2000, 3000]), null))).toEqual({ bpm: 60, beatsPerBar: 4, startAtMs: 4000, firstBeat: 3 });
    expect(paceClick(learnPace(chart, played([1000, 2000, 3000, 4000]), null))).toMatchObject({ startAtMs: 5000, firstBeat: 0 });
  });

  it('core_13.AC6 has no click before a pace is known', () => {
    expect(paceClick(learnPace(chart, played([1000, 2000]), null))).toBeNull();
  });
});

describe('waveQuarterMs', () => {
  it('core_13.AC1 runs the wave at the click\'s tempo while it clicks', () => {
    expect(waveQuarterMs(120, learnPace(chart, played([1000, 2000, 3000]), null))).toBe(500);
  });

  it('core_13.AC1 runs the wave at the student\'s own pace with the click off, and none before a pace is known', () => {
    expect(waveQuarterMs(null, learnPace(chart, played([1000, 2000, 3000]), null))).toBe(1000);
    expect(waveQuarterMs(null, learnPace(chart, played([1000, 2000]), 90))).toBeCloseTo(666.67, 1);
    expect(waveQuarterMs(null, learnPace(chart, played([1000, 2000]), null))).toBeNull();
    expect(waveQuarterMs(null, null)).toBeNull();
  });
});

describe('the pulse of the meter (core_09.AC69, d332)', () => {
  // two bars of 6/8 in eighths at quarter 90 (a dotted quarter a second): C D E F G A | B c d e f g
  const eighths = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79];
  const sixEight = chartWith(eighths.map((midi, i) => ({ tick: i * 240, dur: 240, midi })), { tempoMap: [{ tick: 0, bpm: 90 }], meterMap: [{ tick: 0, num: 6, den: 8 }] });
  const keys = (times: readonly number[]): JudgeEvent[] => {
    const mode = new WaitMode(sixEight);
    return times.flatMap((timeMs, i) => mode.handle({ kind: 'on', midi: eighths[i]!, velocity: 80, timeMs, source: 'test' }));
  };

  it('core_09.AC69 counts a 6/8 bar in two dotted-quarter beats and places a key in them', () => {
    const pace = learnPace(sixEight, keys([0, 333, 667, 1000]), null);
    expect(pace).toMatchObject({ beats: 2, beatQuarters: 1.5 });
    expect(pace.press!.place).toBeCloseTo(1); // the fourth eighth is the second beat
    expect(pace.beatMs).toBeCloseTo(666.7, 0); // a quarter at the student's pace: an eighth every 333 ms
  });

  it('core_09.AC69 the learning click at the student\'s pace clicks dotted quarters from the next one', () => {
    const plan = paceClick(learnPace(sixEight, keys([0, 333, 667, 1000, 1333]), null))!;
    expect(plan).toMatchObject({ beatsPerBar: 2, beatQuarters: 1.5, firstBeat: 0 });
    expect(plan.startAtMs).toBeCloseTo(2000, -1); // the next bar's first beat
  });
});
