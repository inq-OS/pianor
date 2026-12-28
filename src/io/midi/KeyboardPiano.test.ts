import { describe, expect, it } from 'vitest';
import { FakeTimers } from '../../../tests/helpers/fakeAudio';
import { KEYBOARD_CLICK } from '../../core/sound/keyboardClick';
import { KeyboardPiano, type NoteOutput } from './KeyboardPiano';
import { UNKNOWN_PROFILE, YDP166_PROFILE } from './keyboardProfiles';

class FakeOut implements NoteOutput {
  readonly sent: { data: number[]; at: number | undefined }[] = [];
  broken = false;
  send(data: number[], timeStamp?: number) {
    if (this.broken) throw new Error('InvalidStateError');
    this.sent.push({ data: [...data], at: timeStamp });
  }
}

function setup(songNow = 1000, domNow = 50_000) {
  const timers = new FakeTimers();
  const piano = new KeyboardPiano({ toDomTime: (ms) => ms - songNow + timers.now + domNow, domNowMs: () => domNow + timers.now, timers });
  const out = new FakeOut();
  piano.attach(out);
  out.sent.length = 0;
  return { piano, out, timers };
}

describe('the game\'s notes on the EZ-220 (ft_0_07.AC4)', () => {
  it('ft_0_07.AC4 picks the grand piano on channel 1 (0-based) and sets its volume when attached', () => {
    const piano = new KeyboardPiano({ toDomTime: (ms) => ms });
    const out = new FakeOut();
    piano.setVolume(0.5);
    piano.attach(out);
    expect(out.sent.map((m) => m.data)).toEqual([[0xb1, 123, 0], [0xb1, 0, 0], [0xb1, 32, 112], [0xc1, 0], [0xb1, 7, 64]]);
  });

  it('ft_0_07.AC4 plays notes on channel 1 (0-based), never on channel 0 that lights the keys', () => {
    const { piano, out } = setup();
    piano.noteOn(60, 90);
    piano.noteOff(60);
    expect(out.sent).toEqual([{ data: [0x91, 60, 90], at: undefined }, { data: [0x81, 60, 0], at: undefined }]);
    expect(out.sent.every((m) => (m.data[0]! & 0x0f) === 1)).toBe(true);
  });

  it('ft_0_07.AC4 places a later note at the same moment on the MIDI clock, and a past one at once', () => {
    const { piano, out } = setup(1000, 50_000);
    piano.noteOn(64, 70, 1100);
    piano.noteOff(64, 1120);
    piano.noteOn(65, 70, 900);
    expect(out.sent.map((m) => m.at)).toEqual([50_100, 50_120, undefined]);
  });

  it('ft_0_07.AC6 a stop drops the notes due later, and lets go of one already handed over as it starts', () => {
    const timers = new FakeTimers();
    const piano = new KeyboardPiano({ toDomTime: (ms) => ms, domNowMs: () => timers.now, timers });
    const out = new FakeOut();
    piano.attach(out);
    out.sent.length = 0;
    piano.noteOn(60, 80);
    piano.noteOff(60, 4000); // a long note, its end far ahead
    piano.noteOn(62, 80, 100);
    piano.noteOn(64, 80, 1000);
    expect(out.sent).toEqual([{ data: [0x91, 60, 80], at: undefined }, { data: [0x91, 62, 80], at: 100 }]);
    out.sent.length = 0;
    piano.allNotesOff();
    expect(out.sent).toEqual([{ data: [0x81, 60, 0], at: undefined }, { data: [0x81, 62, 0], at: 101 }, { data: [0xb1, 123, 0], at: undefined }]);
    timers.advance(5000);
    expect(out.sent).toHaveLength(3);
  });

  it('ft_0_07.AC6 a key struck again before its note was to end sounds its full length', () => {
    const timers = new FakeTimers();
    const piano = new KeyboardPiano({ toDomTime: (ms) => ms, domNowMs: () => timers.now, timers });
    const out = new FakeOut();
    piano.attach(out);
    out.sent.length = 0;
    piano.noteOn(67, 80, 30);
    piano.noteOff(67, 230);
    piano.noteOn(67, 80, 210);
    piano.noteOff(67, 410);
    piano.noteOn(67, 80, 350);
    piano.noteOff(67, 600);
    timers.advance(1000);
    expect(out.sent.map((m) => [m.data[0], m.at])).toEqual([[0x91, 30], [0x81, 210], [0x91, 210], [0x81, 350], [0x91, 350], [0x81, 600]]);
  });

  it('ft_0_07.AC6 a live strike of a key whose later note waits, or is handed over already, leaves none hanging', () => {
    for (const laterAt of [300, 100]) {
      for (const letGo of [20, 150, 900]) {
        const timers = new FakeTimers();
        const piano = new KeyboardPiano({ toDomTime: (ms) => ms, domNowMs: () => timers.now, timers });
        const out = new FakeOut();
        piano.attach(out);
        out.sent.length = 0;
        piano.noteOn(67, 80, laterAt);
        piano.noteOff(67, laterAt + 450);
        piano.noteOn(67, 80);
        timers.advance(letGo);
        piano.noteOff(67);
        timers.advance(2000);
        const last = out.sent.map((m, i) => ({ on: m.data[0] === 0x91, at: m.at ?? 0, i })).filter((m) => m.on || out.sent[m.i]!.data[0] === 0x81);
        expect(last.at(-1)!.on, `${laterAt} ${letGo}`).toBe(false);
        expect(last.filter((m) => m.on)).toHaveLength(2);
      }
    }
  });

  it('ft_0_07.AC6 hands a note due later to the keyboard shortly before its time, stamped with it', () => {
    const timers = new FakeTimers();
    const piano = new KeyboardPiano({ toDomTime: (ms) => ms, domNowMs: () => timers.now, timers });
    const out = new FakeOut();
    piano.attach(out);
    out.sent.length = 0;
    piano.noteOn(60, 80, 1000);
    timers.advance(800);
    expect(out.sent).toEqual([]);
    timers.advance(100);
    expect(out.sent).toEqual([{ data: [0x91, 60, 80], at: 1000 }]);
  });

  it('ft_0_07.AC7 clicks on the drums at the beat, the first of the bar on its own drum, and lights no key', () => {
    const { piano, out } = setup();
    expect(piano.click(true, 1100)).toBe(true);
    expect(piano.click(false, 1110)).toBe(true);
    expect(out.sent).toEqual([
      { data: [0x99, KEYBOARD_CLICK.accentNote, KEYBOARD_CLICK.accentVelocity], at: 50_100 }, { data: [0x89, KEYBOARD_CLICK.accentNote, 0], at: 50_150 },
      { data: [0x99, KEYBOARD_CLICK.beatNote, KEYBOARD_CLICK.beatVelocity], at: 50_110 }, { data: [0x89, KEYBOARD_CLICK.beatNote, 0], at: 50_160 },
    ]);
  });

  it('core_09.AC99 clicks where a group starts on the first beat\'s drum, no harder than the others', () => {
    const { piano, out } = setup();
    expect(piano.click(false, 1100, 1, true)).toBe(true);
    expect(out.sent[0]).toEqual({ data: [0x99, KEYBOARD_CLICK.accentNote, KEYBOARD_CLICK.beatVelocity], at: 50_100 });
  });

  it('ft_1_02f.AC14 strikes a softer click softer', () => {
    const { piano, out } = setup();
    out.sent.length = 0;
    piano.click(true, 1100, 0.25);
    expect(out.sent[0]).toEqual({ data: [0x99, KEYBOARD_CLICK.accentNote, KEYBOARD_CLICK.accentVelocity / 4], at: 50_100 });
  });

  it('ft_0_07.AC7 does not click without a keyboard, or on one whose drums are not known', () => {
    const { piano, out } = setup();
    piano.attach(out, UNKNOWN_PROFILE);
    out.sent.length = 0;
    expect(piano.click(true, 1100)).toBe(false);
    piano.attach(null);
    expect(piano.click(true, 1100)).toBe(false);
    expect(out.sent.filter((m) => (m.data[0]! & 0x0f) === 9)).toEqual([]);
  });

  it('ft_0_07.AC4 keeps velocity inside 1 to 127', () => {
    const { piano, out } = setup();
    piano.noteOn(60, 300);
    piano.noteOn(61, 0);
    expect(out.sent.map((m) => m.data[2])).toEqual([127, 1]);
  });

  it('ft_0_07.AC4 releases what sounds on allNotesOff and when the keyboard goes away', () => {
    const { piano, out } = setup();
    piano.noteOn(60, 80);
    piano.noteOn(64, 80);
    piano.noteOff(60);
    out.sent.length = 0;
    piano.attach(null);
    expect(out.sent.map((m) => m.data)).toEqual([[0x81, 64, 0], [0xb1, 123, 0]]);
    expect(piano.attached).toBe(false);
    piano.noteOn(60, 80);
    piano.allNotesOff();
    expect(out.sent).toHaveLength(2);
  });

  it('ft_0_07.AC4 survives a send to a keyboard pulled out mid-note', () => {
    const { piano, out } = setup();
    out.broken = true;
    expect(() => piano.noteOn(60, 80)).not.toThrow();
    expect(() => piano.attach(null)).not.toThrow();
  });
});

describe('the game\'s notes on a keyboard other than the EZ-220 (ft_0_06.AC5)', () => {
  it('ft_0_06.AC5 plays on channel 0 of the YDP-166, which has no key lights, and keeps the voice set on its panel', () => {
    const piano = new KeyboardPiano({ toDomTime: (ms) => ms });
    const out = new FakeOut();
    piano.setVolume(1);
    piano.attach(out, YDP166_PROFILE);
    piano.noteOn(21, 80);
    piano.noteOff(108);
    expect(out.sent.map((m) => m.data)).toEqual([[0xb0, 123, 0], [0xb0, 7, 127], [0x90, 21, 80], [0x80, 108, 0]]);
  });

  it('ft_0_06.AC5 plays on channel 1 (0-based) of an unknown keyboard and sends it no voice', () => {
    const piano = new KeyboardPiano({ toDomTime: (ms) => ms });
    const out = new FakeOut();
    piano.attach(out, UNKNOWN_PROFILE);
    piano.noteOn(60, 80);
    expect(out.sent.map((m) => m.data)).toEqual([[0xb1, 123, 0], [0xb1, 7, 127], [0x91, 60, 80]]);
  });

  it('ft_0_06.AC5 moves to the new channel when the same output changes profile, releasing notes on the old one', () => {
    const piano = new KeyboardPiano({ toDomTime: (ms) => ms });
    const out = new FakeOut();
    piano.attach(out, UNKNOWN_PROFILE);
    piano.noteOn(60, 80);
    out.sent.length = 0;
    piano.attach(out, YDP166_PROFILE);
    expect(out.sent.map((m) => m.data)).toEqual([[0x81, 60, 0], [0xb1, 123, 0], [0xb0, 123, 0], [0xb0, 7, 127]]);
  });
});
