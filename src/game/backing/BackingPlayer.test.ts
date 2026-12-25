import { describe, expect, it } from 'vitest';
import { FakeTimers } from '../../../tests/helpers/fakeAudio';
import { trackFrom } from '../../core/backing/edit';
import { roundOf, type Round, type RoundNote } from '../../core/backing/round';
import type { HornSound } from '../../io/audio';
import { BackingPlayer } from './BackingPlayer';

class Recorder {
  readonly ons: { midi: number; at: number }[] = [];
  readonly offs: { midi: number; at: number }[] = [];
  silenced = 0;
  playable = true;
  noteOn(midi: number, _velocity: number, at?: number) { this.ons.push({ midi, at: Math.round(at!) }); }
  noteOff(midi: number, at?: number) { this.offs.push({ midi, at: Math.round(at!) }); }
  allNotesOff() { this.silenced++; }
}

/** A saxophone that writes down what it is told. */
class Horn {
  readonly notes: Parameters<HornSound['blow']>[0][] = [];
  playable = true;
  blow(note: Parameters<HornSound['blow']>[0]) { this.notes.push(note); }
  allNotesOff() { this.notes.length = 0; }
}

/** Hands that write down what they beat. */
class Hands {
  readonly beats: { sound: string; at: number }[] = [];
  tap(sound: string, _velocity: number, at: number) { this.beats.push({ sound, at: Math.round(at) }); }
  allNotesOff() { this.beats.length = 0; }
}

const track = trackFrom({ id: 'one', mode: 'major', step: 1, bars: 'I' });
const note = (part: RoundNote['part'], midi: number, startMs: number): RoundNote => ({ part, midi, velocity: 70, startMs, endMs: startMs + 200 });
/** Bars of one second; the bass plays its bar's number on the first beat. */
const round = (bars: number, sound: Round['sound'] = 'guitar', from = 0): Round =>
  ({ track, barMs: 1000, bars, sound, guitar: 'nylon', notes: Array.from({ length: bars }, (_, i) => note('bass', from + i, i * 1000)).concat(note('chords', 60, 500)) });

function rig() {
  const timers = new FakeTimers();
  let held = 0;
  const guitar = new Recorder();
  const players = { nylon: guitar, jazz: new Recorder(), acoustic: new Recorder(), piano: new Recorder(), bass: new Recorder(), sax: new Horn(), taps: new Hands() };
  const player = new BackingPlayer(players, { nowMs: () => timers.now + held }, timers);
  return { player, guitar, ...players, run: (ms: number) => timers.advance(ms), stall: (ms: number) => { held += ms; } };
}

describe('BackingPlayer (ft_1_81 rule 5)', () => {
  it('ft_1_81.AC5 goes round with no gap: the first bar follows the last on the beat', () => {
    const { player, bass, run } = rig();
    player.start(round(3), 1000);
    run(8000);
    expect(bass.ons.slice(0, 7)).toEqual([0, 1, 2, 0, 1, 2, 0].map((midi, i) => ({ midi, at: 1000 + i * 1000 })));
    expect(bass.offs[0]).toEqual({ midi: 0, at: 1180 });
  });

  it('ft_1_94.AC5 the hands of a style beat with the band, lap after lap, and leave with it', () => {
    const { player, taps, run } = rig();
    player.start({ ...round(1), taps: [{ sound: 'clap', velocity: 90, startMs: 250 }] }, 1000);
    run(2500);
    expect(taps.beats).toEqual([1250, 2250].map((at) => ({ sound: 'clap', at })));
    player.change(round(1));
    run(3000);
    expect(taps.beats.length).toBeLessThanOrEqual(3);
    player.stop();
    expect(taps.beats).toEqual([]);
  });

  it('ft_1_81.AC5 the chords go over to the guitar the track asks for', () => {
    const { player, nylon, jazz, run } = rig();
    player.start(round(2), 1000);
    run(1000);
    player.change({ ...round(2), guitar: 'jazz' });
    run(4000);
    expect(nylon.ons.map((n) => n.at)).toEqual([1500]);
    // a round of two bars has its chord in the first
    expect(jazz.ons.map((n) => n.at)).toEqual([3500]);
  });

  it('ft_1_81.AC5 a guitar still being fetched leaves its chords to the one before it, and takes them over once it can be heard', () => {
    const { player, nylon, jazz, run } = rig();
    jazz.playable = false;
    player.start(round(1), 1000);
    run(1000);
    player.change({ ...round(1), guitar: 'jazz' });
    run(2000);
    expect(jazz.ons).toEqual([]);
    expect(nylon.ons.map((n) => n.at)).toEqual([1500, 2500]);
    jazz.playable = true;
    run(1000);
    expect(nylon.ons).toHaveLength(2);
    expect(jazz.ons.map((n) => n.at)).toEqual([3500]);
  });

  it('ft_1_81.AC5 the piano keeps the chords while the first guitar is being fetched', () => {
    const { player, nylon, piano, run } = rig();
    nylon.playable = false;
    player.start(round(1, 'piano'), 1000);
    run(1000);
    player.change(round(1));
    run(1500);
    expect(piano.ons.map((n) => n.at)).toEqual([1500, 2500]);
    nylon.playable = true;
    run(1000);
    expect(nylon.ons.map((n) => n.at)).toEqual([3500]);
  });

  it('ft_1_81.AC3 begins at the section asked for', () => {
    const { player, bass, run } = rig();
    player.start(round(3), 1000, 2);
    run(1800);
    expect(bass.ons.map((n) => n.midi)).toEqual([2, 0]);
    expect(player.where()).toMatchObject({ ms: 2800, begun: true, waits: null });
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
      expect(player.where()).toMatchObject({ round: first, waits: 'jump', ms: 300 + i * 50 });
      run(50);
    }
    run(60);
    expect(player.where()).toMatchObject({ round: second, waits: null, ms: 3010 });
  });

  it('ft_1_81.AC10 asks a leading voice for each bar once, in order, and plays it on the instrument the chords are not on', () => {
    const { player, guitar, piano, run } = rig();
    const asked: [number, number][] = [];
    const lead = { notesAt: (bar: number, place: number) => { asked.push([bar, place]); return [{ midi: 80 + bar, velocity: 90, startMs: 0, endMs: 400 }, { midi: 90, velocity: 90, startMs: 700, endMs: 900 }]; } };
    player.start({ ...round(3), lead }, 1000, 1);
    run(3900);
    // from bar 1 of the form: the bars of the play count on from 0 while the form goes round
    expect(asked).toEqual([[0, 1], [1, 2], [2, 0], [3, 1]]);
    expect(piano.ons.filter((n) => n.midi < 90).map((n) => [n.midi, n.at])).toEqual([[80, 1000], [81, 2000], [82, 3000], [83, 4000]]);
    // the chords go over to the piano and the bars get shorter: the voice moves to the guitar and the bars count on
    player.change({ ...round(3, 'piano'), barMs: 500, lead });
    run(1000);
    expect(guitar.ons.filter((n) => n.midi >= 80 && n.midi < 90).map((n) => [n.midi, n.at])).toEqual([[84, 5000]]);
    expect(asked.slice(4)).toEqual([[4, 2]]);
  });

  it('ft_1_81.AC20 gives a blown lead to the saxophone, whole and with what it is joined to; until its recordings are there the piano has it', () => {
    const { player, piano, sax, run } = rig();
    const blown = [{ midi: 60, velocity: 90, startMs: 0, endMs: 400, blown: { intoMs: 420, scoop: 1 } }, { midi: 62, velocity: 90, startMs: 420, endMs: 800, blown: { from: 60 } }];
    sax.playable = false;
    player.start({ ...round(2), lead: { notesAt: () => blown } }, 1000);
    run(1000);
    expect(piano.ons.map((n) => n.midi)).toEqual([60]);
    sax.playable = true;
    run(1000);
    expect(sax.notes.slice(0, 2)).toEqual([{ midi: 62, velocity: 90, atMs: 1420, endMs: 1800, from: 60, scoop: 0 }, { midi: 60, velocity: 90, atMs: 2000, endMs: 2400, intoMs: 2420, scoop: 1 }]);
    expect(piano.ons).toHaveLength(1);
    player.stop();
    expect(sax.notes).toEqual([]);
  });

  it('ft_1_93.AC1 plays so many bars and no more, asks its lead nothing after them, and tells when each bar sounds', () => {
    const { player, bass, run } = rig();
    const asked: [number, number][] = [];
    const lead = { notesAt: (bar: number) => { asked.push([bar, player.msOf(bar)]); return []; } };
    player.start({ ...round(2), lead }, 1000, 0, 5);
    expect(player.endMs).toBe(6000);
    run(1500);
    player.endAt(3);
    expect(player.endMs).toBe(4000);
    run(6000);
    expect(bass.ons.map((n) => n.at)).toEqual([1000, 2000, 3000]);
    expect(asked).toEqual([[0, 1000], [1, 2000], [2, 3000]]);
    // the clock goes on, so whoever asks sees that it is over
    expect(player.barOf(4500)).toBe(3.5);
    expect(player.msOf(3.5)).toBe(4500);
  });

  it('ft_1_81.AC11 tells which bar of the play a moment is in, through a change of tempo and a jump', () => {
    const { player, run } = rig();
    expect(player.barOf(0)).toBeNull();
    player.start(round(4), 1000, 2);
    run(2500);
    expect([player.barOf(1000), player.barOf(2250), player.where()!.bar]).toEqual([0, 1.25, 1.5]);
    player.change({ ...round(4), barMs: 500 }, 0);
    run(300);
    // still the old bar, though the new round is handed over already
    expect(player.barOf(2900)).toBeCloseTo(1.9);
    run(450);
    expect(player.barOf(3250)).toBeCloseTo(2.5);
    expect(player.where()!.ms).toBeCloseTo(250);
  });

  it('ft_1_81.AC22 a piano\'s round is played whole by the keyboard while one can, a guitar\'s never, and by the computer once the keyboard is gone', () => {
    const timers = new FakeTimers();
    const computer = { nylon: new Recorder(), jazz: new Recorder(), acoustic: new Recorder(), piano: new Recorder(), bass: new Recorder() };
    const keys = { piano: new Recorder(), bass: new Recorder(), lead: new Recorder() };
    let there = true;
    const player = new BackingPlayer({ ...computer, sax: new Horn(), taps: new Hands() }, { nowMs: () => timers.now }, timers, () => (there ? keys : null));
    const lead: Round = { ...round(1, 'piano'), lead: { notesAt: () => [{ midi: 72, velocity: 70, startMs: 0, endMs: 400 }] } };
    player.start(lead, 1000);
    timers.advance(1300);
    expect([keys.piano, keys.bass, keys.lead].map((voice) => voice.ons.map((n) => n.midi))).toEqual([[60], [0], [72]]);
    expect(Object.values(computer).flatMap((voice) => voice.ons)).toEqual([]);
    there = false;
    timers.advance(2000);
    expect([computer.piano, computer.bass, computer.nylon].map((voice) => voice.ons.length > 0)).toEqual([true, true, true]);
    player.stop();

    there = true;
    const heard = keys.piano.ons.length + keys.bass.ons.length;
    player.start(round(1, 'guitar'), timers.now + 100);
    timers.advance(2000);
    expect(keys.piano.ons.length + keys.bass.ons.length).toBe(heard);
    player.stop();
    expect(keys.piano.silenced).toBeGreaterThan(0);
  });

  it('ft_1_81.AC22 the saxophone switched on or off in the middle of the music moves the band at a bar line, never within a bar', () => {
    const timers = new FakeTimers();
    const computer = { nylon: new Recorder(), jazz: new Recorder(), acoustic: new Recorder(), piano: new Recorder(), bass: new Recorder() };
    const keys = { piano: new Recorder(), bass: new Recorder(), lead: new Recorder() };
    const player = new BackingPlayer({ ...computer, sax: new Horn(), taps: new Hands() }, { nowMs: () => timers.now }, timers, () => keys);
    const heard = () => [computer, keys].map((where) => [...where.bass.ons, ...where.piano.ons].map((n) => n.at).sort((a, b) => a - b));
    const hands = new Hands();
    // the keyboard's voices play without the computer's hands (ft_1_94 rule 8)
    const alone = new BackingPlayer({ ...computer, sax: new Horn(), taps: hands }, { nowMs: () => timers.now }, timers, () => keys);
    alone.start({ ...round(1, 'piano'), taps: [{ sound: 'box', velocity: 90, startMs: 0 }] }, 100);
    expect(hands.beats).toEqual([]);
    alone.stop();
    for (const { ons } of [keys.piano, keys.bass]) ons.length = 0;
    player.start({ ...round(1, 'piano'), blown: true }, 1000);
    // the bar that begins at 1000 is on its way, its chord at 1500 not yet
    timers.advance(1000);
    player.change(round(1, 'piano'));
    timers.advance(1600);
    expect(heard()).toEqual([[1000, 1500], [2000, 2500]]);
    player.change({ ...round(1, 'piano'), blown: true });
    timers.advance(1000);
    expect(heard()).toEqual([[1000, 1500, 3000, 3500], [2000, 2500]]);
    player.stop();
    expect(keys.piano.silenced).toBeGreaterThan(0);
  });
});
