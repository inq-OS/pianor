import { describe, expect, it } from 'vitest';
import { FakeTimers } from '../../../tests/helpers/fakeAudio';
import { trackFrom } from '../../core/backing/edit';
import { roundOf, type Round, type RoundNote } from '../../core/backing/round';
import { BackingPlayer } from './BackingPlayer';

class Recorder {
  readonly ons: { midi: number; at: number }[] = [];
  readonly offs: { midi: number; at: number }[] = [];
  silenced = 0;
  noteOn(midi: number, _velocity: number, at?: number) { this.ons.push({ midi, at: Math.round(at!) }); }
  noteOff(midi: number, at?: number) { this.offs.push({ midi, at: Math.round(at!) }); }
  allNotesOff() { this.silenced++; }
}

const track = trackFrom({ id: 'one', mode: 'major', step: 1, bars: 'I' });
const note = (part: RoundNote['part'], midi: number, startMs: number): RoundNote => ({ part, midi, velocity: 70, startMs, endMs: startMs + 200 });
/** Bars of one second; the bass plays its bar's number on the first beat. */
const round = (bars: number, sound: Round['sound'] = 'guitar', from = 0): Round =>
  ({ track, barMs: 1000, bars, sound, notes: Array.from({ length: bars }, (_, i) => note('bass', from + i, i * 1000)).concat(note('chords', 60, 500)) });

function rig() {
  const timers = new FakeTimers();
  let held = 0;
  const players = { guitar: new Recorder(), piano: new Recorder(), bass: new Recorder() };
  const player = new BackingPlayer(players, { nowMs: () => timers.now + held }, timers);
  return { player, ...players, run: (ms: number) => timers.advance(ms), stall: (ms: number) => { held += ms; } };
}

describe('BackingPlayer (ft_1_81 rule 5)', () => {
  it('ft_1_81.AC5 goes round with no gap: the first bar follows the last on the beat', () => {
    const { player, bass, run } = rig();
    player.start(round(3), 1000);
    run(8000);
    expect(bass.ons.slice(0, 7)).toEqual([0, 1, 2, 0, 1, 2, 0].map((midi, i) => ({ midi, at: 1000 + i * 1000 })));
    expect(bass.offs[0]).toEqual({ midi: 0, at: 1180 });
  });

  it('ft_1_81.AC3 begins at the section asked for', () => {
    const { player, bass, run } = rig();
    player.start(round(3), 1000, 2);
    run(1800);
    expect(bass.ons.map((n) => n.midi)).toEqual([2, 0]);
    expect(player.where()).toMatchObject({ ms: 2800, begun: true, pending: false });
  });

  it('ft_1_81.AC4 a change is heard from the next bar, on the beat, on the same bar of the form', () => {
    const { player, bass, guitar, piano, run } = rig();
    player.start(round(4), 1000);
    run(1300);
    player.change(round(4, 'piano', 10));
    run(3000);
    expect(bass.ons.map((n) => [n.midi, n.at])).toEqual([[0, 1000], [11, 2000], [12, 3000], [13, 4000]]);
    expect(guitar.ons).toEqual([{ midi: 60, at: 1500 }]);
    expect(piano.ons).toEqual([]);
    run(2000);
    expect(piano.ons).toEqual([{ midi: 60, at: 5500 }]);
  });

  it('a change of tempo or length keeps the beat, and a change can name the bar to go to', () => {
    const { player, bass, run } = rig();
    player.start(round(4), 1000);
    run(3300);
    player.change({ ...round(2, 'guitar', 20), barMs: 500, notes: [note('bass', 20, 0), note('bass', 21, 500)] });
    run(1000);
    expect(bass.ons.filter((n) => n.at >= 4000).map((n) => [n.midi, n.at])).toEqual([[21, 4000], [20, 4500]]);
    player.change(round(4), 2);
    run(1000);
    // 21 was handed over already; the new round begins on its third bar
    expect(bass.ons.filter((n) => n.at >= 5000).map((n) => [n.midi, n.at])).toEqual([[2, 5000]]);
  });

  it('after a stall the music waits and goes on, no note handed over late', () => {
    const { player, bass, run, stall } = rig();
    player.start(round(3), 1000);
    run(1100);
    stall(5000);
    run(2000);
    expect(bass.ons.map((n) => n.midi)).toEqual([0, 1, 2]);
    expect(bass.ons[2]!.at - bass.ons[1]!.at).toBe(1000);
  });

  it('stops at once, and only what plays is silenced', () => {
    const { player, bass, run } = rig();
    player.stop();
    expect(bass.silenced).toBe(0);
    player.start(round(3), 0);
    player.stop();
    run(5000);
    expect(bass.silenced).toBe(1);
    expect(player.isPlaying).toBe(false);
    expect(player.where()).toBeNull();
    player.change(round(2));
    expect(player.isPlaying).toBe(false);
  });

  it('ft_1_81.AC5 no downbeat is lost at a tempo whose bars are no whole milliseconds, wherever it begins and changes', () => {
    for (let bpm = 41; bpm < 240; bpm += 7) {
      const real = roundOf({ ...trackFrom({ id: 'four', mode: 'major', step: 1, bars: 'I | IV | V | I' }), bpm });
      for (const from of [0, 1, 2, 3]) {
        const { player, bass, run } = rig();
        player.start(real, 1000.37, from);
        run(1000 + real.barMs * 1.3);
        player.change(real, 3);
        run(real.barMs * 3);
        // a downbeat every bar: the first note of the bass there, once
        for (let bar = 0; bar < 4; bar++) {
          const at = Math.round(1000.37 + bar * real.barMs);
          expect(bass.ons.filter((n) => Math.abs(n.at - at) <= 1), `${bpm} from ${from} bar ${bar}`).toHaveLength(1);
        }
      }
    }
  });

  it('ft_1_81.AC4 a second change before the bar line keeps the bar the first one asked for', () => {
    const { player, bass, run } = rig();
    player.start(round(4), 1000);
    run(1300);
    player.change(round(4, 'guitar', 10), 3);
    player.change(round(4, 'guitar', 20));
    run(1300);
    expect(bass.ons.map((n) => n.midi)).toEqual([0, 23]);
  });

  it('ft_1_81.AC4 says what sounds now: the round before until the bar line, though the next one is handed over', () => {
    const { player, run } = rig();
    const first = round(4), second = round(4, 'guitar', 10);
    player.start(first, 1000);
    expect(player.where()).toMatchObject({ round: first, begun: false });
    run(1300);
    player.change(second, 3);
    for (let i = 0; i < 13; i++) {
      expect(player.where()).toMatchObject({ round: first, pending: true, ms: 300 + i * 50 });
      run(50);
    }
    run(60);
    expect(player.where()).toMatchObject({ round: second, pending: false, ms: 3010 });
  });
});
