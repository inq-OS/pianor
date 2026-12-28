// Covers ft_0_07.AC2.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { FakeContext, FakeTimers } from '../../../tests/helpers/fakeAudio';
import type { BeatInfo } from '../audio';
import { CLICK, Metronome } from './Metronome';

function setup(options: { lookaheadMs?: number; tickMs?: number } = {}) {
  const ctx = new FakeContext();
  const timers = new FakeTimers();
  const metronome = new Metronome(ctx.asAudioContext(), { timers, ...options });
  const beats: BeatInfo[] = [];
  metronome.onBeat((b) => beats.push(b));
  /** Run time forward with the audio clock following the timers. */
  const run = (ms: number) => timers.advance(ms, (now) => { ctx.currentTime = now / 1000; });
  return { ctx, timers, metronome, beats, run };
}

describe('Metronome', () => {
  it('clicks on a perfect grid of beats at the tempo, starting where asked', () => {
    const { ctx, metronome, run } = setup();
    metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 1000 });
    run(4000);
    const times = ctx.oscillators.map((o) => o.startedAt! * 1000);
    // beats up to the look-ahead horizon are scheduled: 120 ms past 4000 ms reaches the beat at 4000 but not 4500
    expect(times).toEqual([1000, 1500, 2000, 2500, 3000, 3500, 4000]);
  });

  it('core_09.AC69 clicks the pulse of the meter: a dotted quarter in 6/8 at quarter 90 is a click every 1000 ms, and a tempo change keeps it', () => {
    const { ctx, metronome, run } = setup();
    metronome.start({ bpm: 90, beatsPerBar: 2, beatQuarters: 1.5, startAtMs: 0 });
    run(2800);
    expect(ctx.oscillators.map((o) => Math.round(o.startedAt! * 1000))).toEqual([0, 1000, 2000]);
    expect(ctx.oscillators.map((o) => o.frequency.value)).toEqual([1600, 1000, 1600]);
    metronome.setBpm(45);
    run(2300); // to 5100 ms
    expect(ctx.oscillators.slice(3).map((o) => Math.round(o.startedAt! * 1000))).toEqual([3000, 5000]);
  });

  it('core_09.AC78 changes its bar and pulse where the meter changes: one 2/4 bar, then 6/8 in dotted quarters', () => {
    const { ctx, metronome, beats, run } = setup();
    metronome.start({ bpm: 120, beatsPerBar: 2, startAtMs: 0, changes: [{ beat: 2, beatsPerBar: 2, beatQuarters: 1.5 }] });
    run(4000);
    expect(ctx.oscillators.map((o) => Math.round(o.startedAt! * 1000))).toEqual([0, 500, 1000, 1750, 2500, 3250, 4000]);
    expect(ctx.oscillators.map((o) => o.frequency.value)).toEqual([1600, 1000, 1600, 1000, 1600, 1000, 1600]);
    expect(beats.slice(0, 4).map((b) => [b.bar, b.beatInBar])).toEqual([[0, 0], [0, 1], [1, 0], [1, 1]]);
  });

  it('core_09.AC99 clicks high where a group starts: 2+2+3 in 7/8, then 3+2 in 5/4', () => {
    const { ctx, metronome, run } = setup();
    metronome.start({ bpm: 120, beatsPerBar: 7, beatQuarters: 0.5, groupBeats: [2, 4], startAtMs: 0, changes: [{ beat: 7, beatsPerBar: 5, beatQuarters: 1, groupBeats: [3] }] });
    run(4000);
    expect(ctx.oscillators.slice(0, 12).map((o) => o.frequency.value)).toEqual([1600, 1000, 1600, 1000, 1600, 1000, 1000, 1600, 1000, 1000, 1600, 1000]);
  });

  it('core_09.AC99 tells the keyboard where a group starts too', () => {
    const { metronome, run } = setup(), clicks: [boolean, boolean][] = [];
    metronome.keyboardClick = (accent, _at, _share, group) => clicks.push([accent, group]) > 0;
    metronome.start({ bpm: 120, beatsPerBar: 5, groupBeats: [3], startAtMs: 0, beats: 5 });
    run(4000);
    expect(clicks).toEqual([[true, false], [false, false], [false, false], [false, true], [false, false]]);
  });

  describe('core_03.AC4 a click that takes over from the one running', () => {
    /** 120 bpm from 1000; at `toldMs` (the page stood still since `stillFromMs`) the next lap's click is asked for from 3000. */
    function lap(toldMs: number, bpm = 120, stillFromMs = toldMs) {
      const { ctx, metronome, beats, run } = setup();
      metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 1000 });
      run(stillFromMs);
      ctx.currentTime = toldMs / 1000;
      metronome.start({ bpm, beatsPerBar: 4, startAtMs: 3000, takeOverAtMs: 3000 });
      run(4200 - stillFromMs);
      return { times: ctx.oscillators.map((o) => Math.round(o.startedAt! * 1000)), beats, metronome };
    }

    it('loses no beat and doubles none, told of long before the lap\'s end or just before it', () => {
      for (const told of [1600, 2100, 2700, 2890, 2990]) expect(lap(told).times).toEqual([1000, 1500, 2000, 2500, 3000, 3500, 4000]);
      expect(lap(1600).beats.map((b) => b.beatInBar)).toEqual([0, 1, 2, 3, 0, 1, 2]);
    });

    it('told of after the end, goes on from the first beat not placed yet', () => {
      expect(lap(3130, 120, 2950).times).toEqual([1000, 1500, 2000, 2500, 3000, 3500, 4000]);
      expect(lap(3450).times).toEqual([1000, 1500, 2000, 2500, 3000, 3500, 4000]);
    });

    it('a ramp or another meter keeps the lap\'s first beat once, then its own beats', () => {
      expect(lap(2950, 200).times).toEqual([1000, 1500, 2000, 2500, 3000, 3300, 3600, 3900, 4200]);
      expect(lap(2950, 60).times).toEqual([1000, 1500, 2000, 2500, 3000, 4000]);
    });

    it('a lap that starts off the beat with a pick-up has no click of the lap before in it', () => {
      const { ctx, metronome, run } = setup();
      metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 1000 });
      run(1600);
      // the lap starts at 3000 with half a beat of pick-up: its own first click is at 3250
      metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 3250, takeOverAtMs: 3000 });
      run(2200);
      expect(ctx.oscillators.map((o) => Math.round(o.startedAt! * 1000))).toEqual([1000, 1500, 2000, 2500, 3250, 3750]);
    });

    it('stops whole, the click to come too', () => {
      const { ctx, metronome, run } = setup();
      metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 1000 });
      run(1600);
      metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 3000, takeOverAtMs: 3000 });
      metronome.stop();
      run(4000);
      expect(ctx.oscillators).toHaveLength(2);
    });
  });

  it('accents the first beat of each bar with a higher click', () => {
    const { ctx, metronome, run } = setup();
    metronome.start({ bpm: 120, beatsPerBar: 3, startAtMs: 500 });
    run(3000);
    const freqs = ctx.oscillators.slice(0, 6).map((o) => o.frequency.value);
    expect(freqs).toEqual([1600, 1000, 1000, 1600, 1000, 1000]);
  });

  it('core_01.AC10 joins a bar part-way: the first click is the beat it is given, and the next bar is accented', () => {
    const { ctx, metronome, beats, run } = setup();
    metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 500, firstBeat: 3 });
    run(2000);
    expect(ctx.oscillators.slice(0, 3).map((o) => o.frequency.value)).toEqual([1000, 1600, 1000]);
    expect(beats[0]).toMatchObject({ index: 3, bar: 0, beatInBar: 3, atMs: 500 });
  });

  it('tells of each click it gives the speakers, its time and its frequency, and of none the keyboard sounds', () => {
    const { metronome, run } = setup();
    const told: [number, number][] = [];
    metronome.clicked = (atMs, hz) => told.push([Math.round(atMs), hz]);
    metronome.start({ bpm: 60, beatsPerBar: 2, startAtMs: 0 });
    run(1500);
    expect(told).toEqual([[0, 1600], [1000, 1000]]);
    metronome.keyboardClick = () => true;
    run(3000);
    expect(told).toHaveLength(2);
  });

  it('reports each beat about when it sounds, with bar and beat numbers', () => {
    const { metronome, beats, run } = setup();
    metronome.start({ bpm: 60, beatsPerBar: 2, startAtMs: 0 });
    run(3100);
    expect(beats.map((b) => [b.index, b.bar, b.beatInBar, b.atMs])).toEqual([[0, 0, 0, 0], [1, 0, 1, 1000], [2, 1, 0, 2000], [3, 1, 1, 3000]]);
  });

  // Covers core_09.AC34.
  it('core_09.AC34 leaves a silent beat unclicked but still counts and reports it (a count-in grace, d121)', () => {
    const { ctx, metronome, beats, run } = setup();
    metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 1000, beats: 4, silentAtMs: [2500] });
    run(4000);
    expect(ctx.oscillators.map((o) => o.startedAt! * 1000)).toEqual([1000, 1500, 2000]);
    expect(beats.map((b) => b.atMs)).toEqual([1000, 1500, 2000, 2500]);
  });

  it('keeps the grid exact however long it runs: no drift against the song clock (property)', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 40, max: 200 }), fc.integer({ min: 1, max: 6 }), fc.integer({ min: 0, max: 5000 }), (bpm, beatsPerBar, start) => {
        const { ctx, metronome, run } = setup();
        metronome.start({ bpm, beatsPerBar, startAtMs: start });
        run(60000);
        const interval = 60000 / bpm;
        ctx.oscillators.forEach((o, i) => {
          expect(Math.abs(o.startedAt! * 1000 - (start + i * interval))).toBeLessThan(1e-6);
        });
        expect(ctx.oscillators.length).toBeGreaterThanOrEqual(Math.floor((60000 - start) / interval));
      }),
    );
  });

  it('schedules ahead of time so a late timer does not move a beat', () => {
    const { ctx, timers, metronome } = setup({ lookaheadMs: 120, tickMs: 25 });
    metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 200 });
    expect(ctx.oscillators).toHaveLength(0); // the beat at 200 ms is beyond the 120 ms look-ahead
    ctx.currentTime = 0.15; // the timer was late: 150 ms have passed
    timers.advance(25, () => undefined);
    expect(ctx.oscillators.map((o) => o.startedAt! * 1000)).toEqual([200]);
    ctx.currentTime = 0.65; // late again
    timers.advance(25, () => undefined);
    expect(ctx.oscillators.map((o) => o.startedAt! * 1000)).toEqual([200, 700]); // still exactly on the grid
  });

  it('changes tempo from the next beat on without breaking the grid', () => {
    const { ctx, metronome, run } = setup();
    metronome.start({ bpm: 60, beatsPerBar: 4, startAtMs: 0 });
    run(2100);
    metronome.setBpm(120);
    run(3000);
    const times = ctx.oscillators.map((o) => o.startedAt! * 1000);
    expect(times.slice(0, 3)).toEqual([0, 1000, 2000]);
    const gaps = times.slice(3).map((t, i) => t - times[i + 2]!);
    expect(gaps.slice(1, 5).every((g) => Math.abs(g - 500) < 1e-9)).toBe(true);
  });

  it('stops: no more clicks, no more timers, no late beat callbacks', () => {
    const { ctx, timers, metronome, beats, run } = setup();
    metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 100 });
    run(1000);
    metronome.stop();
    const clicks = ctx.oscillators.length;
    const reported = beats.length;
    expect(metronome.running).toBe(false);
    expect(timers.pending).toBe(0);
    run(5000);
    expect(ctx.oscillators).toHaveLength(clicks);
    expect(beats).toHaveLength(reported);
  });

  it('restarting starts a fresh count from beat 0', () => {
    const { beats, metronome, run } = setup();
    metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 0 });
    run(1200);
    metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 2000 });
    run(900);
    expect(beats.at(-1)).toMatchObject({ index: 0, atMs: 2000 });
  });

  it('starts shortly after now when no start time is given, and clamps silly tempos and bar sizes', () => {
    const { ctx, timers, metronome, run } = setup();
    ctx.currentTime = 10;
    timers.now = 10000;
    metronome.start({ bpm: 5000, beatsPerBar: 0 });
    run(500);
    expect(ctx.oscillators[0]!.startedAt! * 1000).toBeGreaterThan(10000);
    expect(ctx.oscillators[1]!.startedAt! * 1000 - ctx.oscillators[0]!.startedAt! * 1000).toBeCloseTo(60, 6); // 1000 bpm max (METRONOME_BPM)
    expect(ctx.oscillators.every((o) => o.frequency.value === 1600)).toBe(true); // 1 beat per bar: always the accent
  });

  it('frees click nodes when they finish', () => {
    const { ctx, metronome, run } = setup();
    metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 0 });
    run(100);
    const osc = ctx.oscillators[0]!;
    osc.onended?.();
    expect(osc.disconnected).toBe(true);
  });

  it('connects clicks to the destination through a gain', () => {
    const { ctx, metronome, run } = setup();
    metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 0 });
    run(100);
    const gain = ctx.gains[0]!;
    expect(ctx.oscillators[0]!.connections).toContain(gain);
    expect(gain.connections).toContain(ctx.destination);
  });

  it('ft_1_02f.AC14 a share makes the click softer, and the next start is full again', () => {
    const { ctx, metronome, run } = setup();
    const peak = (i: number) => ctx.gains[i]!.gain.calls.find((c) => c.type === 'linear')!.args[0];
    metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 0, share: 0.5 });
    run(50);
    metronome.stop();
    const next = ctx.gains.length;
    metronome.start({ bpm: 120, beatsPerBar: 4 });
    run(100);
    expect(peak(0)).toBeCloseTo(CLICK.accentGain / 2);
    expect(peak(next)).toBeCloseTo(CLICK.accentGain);
  });

  it('clicks only `beats` times when asked, then stops by itself (a count-in with no click after it)', () => {
    const { ctx, timers, metronome, beats, run } = setup();
    metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 100, beats: 4 });
    run(5000);
    expect(ctx.oscillators.map((o) => o.startedAt! * 1000)).toEqual([100, 600, 1100, 1600]);
    expect(beats).toHaveLength(4);
    expect(metronome.running).toBe(false);
    expect(timers.pending).toBe(0);
  });

  describe('ft_0_07.AC7 a click on the keyboard', () => {
    /** The keyboard's clicks as [ms, accent]; `there` says whether it takes them. */
    function withKeyboard() {
      const all = setup();
      const keyboard = { there: true, clicks: [] as [number, boolean][] };
      all.metronome.keyboardClick = (accent, atMs) => {
        if (keyboard.there) keyboard.clicks.push([atMs, accent]);
        return keyboard.there;
      };
      return { ...all, keyboard, speakers: () => all.ctx.oscillators.map((o) => Math.round(o.startedAt! * 1000)) };
    }

    it('sounds there and not on the speakers, on the same beats, the first of the bar accented', () => {
      const { metronome, beats, run, keyboard, speakers } = withKeyboard();
      metronome.start({ bpm: 120, beatsPerBar: 3, startAtMs: 100, beats: 4 });
      run(3000);
      expect(keyboard.clicks).toEqual([[100, true], [600, false], [1100, false], [1600, true]]);
      expect(speakers()).toEqual([]);
      expect(beats).toHaveLength(4);
    });

    it('moves to the speakers when the keyboard goes and back when it returns, no beat lost or clicked twice', () => {
      const { metronome, run, keyboard, speakers } = withKeyboard();
      metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 0 });
      run(700);
      keyboard.there = false;
      run(1000);
      keyboard.there = true;
      run(1000);
      expect(keyboard.clicks.map(([ms]) => ms)).toEqual([0, 500, 2000, 2500]);
      expect(speakers()).toEqual([1000, 1500]);
    });

    it('stays on the speakers when asked, for music that plays from the computer, and the next start is free again', () => {
      const { metronome, run, keyboard, speakers } = withKeyboard();
      metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 0, beats: 2, onComputer: true });
      run(1000);
      expect([speakers(), keyboard.clicks]).toEqual([[0, 500], []]);
      metronome.start({ bpm: 120, beatsPerBar: 4, startAtMs: 1200, beats: 1 });
      run(500);
      expect(keyboard.clicks).toEqual([[1200, true]]);
    });
  });
});
