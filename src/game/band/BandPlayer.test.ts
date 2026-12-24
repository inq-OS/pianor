import { describe, expect, it } from 'vitest';
import { FakeTimers } from '../../../tests/helpers/fakeAudio';
import { chartFromAbc } from '../../../tests/helpers/charts';
import type { BandScore, Job } from '../../core/band/score';
import { Transport } from '../../core/transport';
import { BandPlayer } from './BandPlayer';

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
  const players: Record<Job, Recorder> = { tune: new Recorder(), chords: new Recorder(), bass: new Recorder() };
  const band = new BandPlayer(players, { nowMs: () => timers.now + held }, timers);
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
