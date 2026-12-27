import { describe, expect, it } from 'vitest';
import { FakeTimers } from '../../../tests/helpers/fakeAudio';
import { chartFromAbc } from '../../../tests/helpers/charts';
import type { BandScore } from '../../core/band/score';
import { ChordPlay } from '../../core/band/chordPlay';
import { LEAD_RULES } from '../../core/band/following';
import { TempoMode } from '../../core/judge/tempo';
import { Transport } from '../../core/transport';
import { BandPlayer, byJob } from './BandPlayer';

class Recorder {
  readonly ons: [midi: number, at: number][] = [];
  readonly offs: [midi: number, at: number][] = [];
  silenced = 0;
  noteOn(midi: number, _velocity: number, at?: number) { this.ons.push([midi, Math.round(at!)]); }
  noteOff(midi: number, at?: number) { this.offs.push([midi, Math.round(at!)]); }
  allNotesOff() { this.silenced++; }
}

/** Two bars of 4/4 at 60: a beat is a second, a bar four. */
const chart = { ...chartFromAbc('C D E F | G4 |]'), tempoMap: [{ tick: 0, bpm: 60 }] };
/** The bass on each bar line, a chord on its third beat. */
const score: BandScore = [0, 1].flatMap((bar) => [
  { job: 'bass' as const, midi: 36 + bar, velocity: 70, tick: bar * 1920, end: bar * 1920 + 480 },
  { job: 'chords' as const, midi: 60 + bar, velocity: 70, tick: bar * 1920 + 960, end: bar * 1920 + 1440 },
]);

function rig(countInBars = 1, tempoPercent = 100) {
  const timers = new FakeTimers();
  let held = 0;
  const players = { tune: new Recorder(), chords: new Recorder(), bass: new Recorder() };
  const band = new BandPlayer(byJob(players), { nowMs: () => timers.now + held }, timers);
  return { band, ...players, transport: new Transport(chart, { countInBars, tempoPercent }), run: (ms: number) => timers.advance(ms), stall: (ms: number) => { held += ms; } };
}

describe('BandPlayer (ft_1_81 rule 16)', () => {
  it('ft_1_81.AC15 waits for the student\'s start, then comes in after the count, each job by its own player, and ends with the piece', () => {
    const { band, bass, chords, tune, transport, run } = rig();
    band.play(score, transport, false);
    run(2000);
    expect(bass.ons).toEqual([]);
    transport.start(2000);
    run(20000);
    expect(bass.ons).toEqual([[36, 6000], [37, 10000]]);
    expect(chords.ons).toEqual([[60, 8000], [61, 12000]]);
    expect(bass.offs[0]).toEqual([36, 6940]);
    expect(tune.ons).toEqual([]);
  });

  it('core_09.AC110 waits at a fermata until the student plays on, and goes on with that note', () => {
    const timers = new FakeTimers(), bass = new Recorder(), held = { ...chartFromAbc('C D E !fermata!F | G4 |]'), tempoMap: chart.tempoMap };
    const transport = new Transport(held, { countInBars: 0 }), mode = new TempoMode(held, transport);
    transport.start(0);
    new BandPlayer(byJob({ bass }), { nowMs: () => timers.now }, timers).play(score, transport, false);
    const press = (midi: number) => mode.handle({ kind: 'on', midi, velocity: 80, timeMs: timers.now, source: 'test' });
    for (const midi of [60, 62, 64, 65]) {
      press(midi);
      timers.advance(1000);
    }
    timers.advance(5000);
    expect(bass.ons.map(([midi]) => midi)).toEqual([36]);
    press(67);
    timers.advance(100);
    expect(bass.ons[1]![0]).toBe(37);
    expect(bass.ons[1]![1]).toBeGreaterThanOrEqual(9000);
    expect(bass.ons[1]![1]).toBeLessThan(9100);
  });

  it('ft_1_81.AC15 a piece begun by its own first note has the band with it at once', () => {
    const { band, bass, transport, run } = rig(0);
    band.play(score, transport, false);
    run(1010);
    transport.start(1000);
    run(100);
    expect(bass.ons).toEqual([[36, 1050]]);
  });

  it('ft_1_81.AC15 leads into the next lap on the beat, each note once, also at another tempo and while the screen is drawn anew', () => {
    const { band, bass, transport, run } = rig(0);
    transport.start(1000);
    band.play(score, transport, true);
    run(9100);
    // the lap ended at 9000: its first note was handed over before the screen came to it
    const lap = new Transport(chart, { countInBars: 0, tempoPercent: 200 });
    lap.start(9000);
    band.play(score, lap, true);
    run(6000);
    expect(bass.ons).toEqual([[36, 1000], [37, 5000], [36, 9000], [37, 11000], [36, 13000], [37, 15000]]);
    expect(bass.silenced).toBe(0);
  });

  it('ft_1_81.AC15 plays a lap to the end of its bars when the next one is handed over beats before', () => {
    const { band, bass, chords, transport, run } = rig(0);
    transport.start(0);
    band.play(score, transport, true);
    // nothing more to judge in the second bar: the screen is on the next lap already
    run(4400);
    const lap = new Transport(chart, { countInBars: 0 });
    lap.start(8000);
    band.play(score, lap, true);
    run(8000);
    expect(bass.ons).toEqual([[36, 0], [37, 4000], [36, 8000], [37, 12000]]);
    expect(chords.ons).toEqual([[60, 2000], [61, 6000], [60, 10000]]);
  });

  it('ft_1_81.AC18 leads into the other part where student and band swap theirs, each note once', () => {
    const { band, bass, tune, transport, run } = rig(0);
    const other: BandScore = [{ job: 'tune', midi: 72, velocity: 70, tick: 0, end: 480 }, { job: 'tune', midi: 74, velocity: 70, tick: 480, end: 960 }, { job: 'tune', midi: 76, velocity: 70, tick: 3360, end: 3840 }];
    transport.start(0);
    band.play(score, transport, true, other);
    run(7950);
    const lap = new Transport(chart, { countInBars: 0 });
    lap.start(8000);
    band.play(other, lap, true, score);
    run(9000);
    expect(bass.ons).toEqual([[36, 0], [37, 4000], [36, 16000]]);
    expect(tune.ons).toEqual([[72, 8000], [74, 9000], [76, 15000]]);
  });

  it('ft_1_81.AC15 joins a play under way at its next note, and leaves out what a held-up screen missed', () => {
    const { band, bass, chords, transport, run, stall } = rig(0);
    transport.start(0);
    run(1000);
    band.play(score, transport, false);
    run(100);
    expect(bass.ons).toEqual([]);
    stall(1500);
    run(5000);
    expect(chords.ons).toEqual([[61, 6000]]);
    expect(bass.ons).toEqual([[37, 4000]]);
  });

  it('ft_1_81.AC15 is silent at once when stopped, and starts anew with a play that does not follow on', () => {
    const { band, bass, transport, run } = rig(0);
    transport.start(0);
    band.play(score, transport, true);
    run(500);
    const again = new Transport(chart, { countInBars: 0 });
    again.start(700);
    band.play(score, again, true);
    expect(bass.silenced).toBe(1);
    run(300);
    expect(bass.ons).toEqual([[36, 0], [36, 700]]);
    band.stop();
    run(9000);
    expect(bass.ons).toHaveLength(2);
    expect(bass.silenced).toBe(2);
  });
});

describe('BandPlayer under a student who gives the beat (ft_1_83 rule 7, step 3)', () => {
  /** The tune of `chart`, and a bass on every half beat of it. */
  const TICKS = [0, 480, 960, 1440, 1920], halves: BandScore = Array.from({ length: 16 }, (_, i) => ({ job: 'bass' as const, midi: i, velocity: 70, tick: i * 240, end: i * 240 + 240 }));
  /** Plays the tune with the keys down at `presses`, the clock the student's; when each bass note sounded. */
  function led(presses: readonly number[], loops = false) {
    const { band, bass, transport, run } = rig(0), timers = { now: 0 }, mode = new TempoMode(chart, transport, { start: 'firstNote', follow: LEAD_RULES });
    const at = () => mode.getState().stepIndex;
    band.play(halves, transport, loops, halves, () => ({ played: TICKS[at() - 1] ?? null, awaited: TICKS[at()] ?? null }));
    const until = (ms: number) => { for (; timers.now < ms; timers.now += 10) { run(10); mode.advance(timers.now + 10); } };
    presses.forEach((ms, i) => {
      until(ms);
      mode.handle({ kind: 'on', midi: chart.notes[i]!.midi, velocity: 80, timeMs: ms, source: 'test' });
      band.beat();
    });
    until(presses.at(-1)! + 6000);
    return new Map(bass.ons);
  }

  it('ft_1_83.AC8 sounds with the student\'s key, however late or early it comes, and waits for it as long as it takes', () => {
    const presses = [1000, 1900, 3100, 7000, 7700], heard = led(presses);
    presses.forEach((ms, i) => expect(Math.abs(heard.get(i * 2)! - ms)).toBeLessThanOrEqual(20));
    // the half beat before the long wait is played, nothing after it
    expect(heard.get(5)!).toBeLessThan(4000);
  });

  it('ft_1_83.AC8 takes up the pace of the student between the keys, and plays on by itself after the last', () => {
    const presses = [1000, 1700, 2400, 3100, 3800], heard = led(presses);
    // half of the gap just played, 350 ms; the tune's own tempo would give 500
    expect(heard.get(7)! - presses[3]!).toBeLessThan(400);
    expect(heard.get(7)! - presses[3]!).toBeGreaterThan(300);
    expect([...heard.keys()]).toEqual(Array.from({ length: 16 }, (_, i) => i));
  });

  it('ft_1_83.AC8 leaves out what the student has gone past', () => {
    expect(led([1000, 1100, 2100, 3100, 4100]).has(1)).toBe(false);
  });

  it('ft_1_83.AC9 goes on with other notes from where it is, and plays none of what it handed over again', () => {
    const { band, bass, chords, transport, run } = rig(0), other = score.map((n) => ('job' in n ? { ...n, midi: n.midi + 12 } : n));
    band.play(score, transport, false);
    transport.start(0);
    run(100);
    expect(bass.ons.map(([midi]) => midi)).toEqual([36]);
    band.revise(other, 0);
    run(20000);
    expect(bass.ons.map(([midi]) => midi)).toEqual([36, 49]);
    expect(chords.ons.map(([midi]) => midi)).toEqual([72, 73]);
  });

  it.each([['long after its time', 5000], ['a little late', 2100], ['a little early', 1950]])('ft_1_83.AC9 a chord of one finger, given %s, has the band with it once and on the new chord, though it waits for more fingers first', (_, second) => {
    const { band, bass, transport, run } = rig(0), hand = new ChordPlay([2000, 2000]), from = [0, 960], timers = { now: 0 };
    const under = () => [0, 480, 960, 1440].map((tick) => ({ job: 'bass' as const, midi: tick / 480 + (hand.keys[tick < 960 ? 0 : 1]![0] ?? 100), velocity: 70, tick, end: tick + 480 }));
    const at = (place: number | null) => (place === null ? null : from[place]!);
    band.play(under(), transport, false, under(), () => ({ played: at(hand.lead.played), awaited: at(hand.lead.awaited) }));
    const step = (ms: number) => {
      for (; timers.now < ms; timers.now += 10) {
        run(10);
        const taken = hand.take(timers.now + 10);
        if (!taken) continue;
        if (!transport.started) transport.startAtTick(from[taken.place]!, timers.now + 10);
        transport.follow(from[taken.place]!, timers.now + 10, taken.rate);
        band.revise(under(), from[taken.place]!);
        band.beat();
      }
    };
    hand.press(36, 0);
    step(second);
    hand.press(48, second);
    step(second + 4000);
    expect(bass.ons.map(([midi]) => midi)).toEqual([36, 37, 50, 51]);
    expect(bass.ons[2]![1] - second).toBeLessThanOrEqual(90);
  });

  it('ft_1_83.AC8 begins no new lap before the student does', () => {
    expect([...led([1000, 2000, 3000, 4000, 5000], true).entries()].filter(([, ms]) => ms > 9000)).toEqual([]);
  });
});
