import { describe, expect, it } from 'vitest';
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
  const piano = new KeyboardPiano({ songNowMs: () => songNow, domNowMs: () => domNow });
  const out = new FakeOut();
  piano.attach(out);
  out.sent.length = 0;
  return { piano, out };
}

describe('the game\'s notes on the EZ-220 (ft_0_07.AC4)', () => {
  it('ft_0_07.AC4 picks the grand piano on channel 1 (0-based) and sets its volume when attached', () => {
    const piano = new KeyboardPiano({ songNowMs: () => 0 });
    const out = new FakeOut();
    piano.setVolume(0.5);
    piano.attach(out);
    expect(out.sent.map((m) => m.data)).toEqual([[0xb1, 0, 0], [0xb1, 32, 112], [0xc1, 0], [0xb1, 7, 64]]);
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
    piano.noteOn(64, 70, 1250);
    piano.noteOff(64, 1500);
    piano.noteOn(65, 70, 900);
    expect(out.sent.map((m) => m.at)).toEqual([50_250, 50_500, undefined]);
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

  it('ft_0_07.AC4 releases a note sent ahead of its time at that time, not before it, so it cannot hang', () => {
    const { piano, out } = setup(1000, 50_000);
    piano.noteOn(60, 80, 1030);
    piano.noteOn(64, 80, 990);
    out.sent.length = 0;
    piano.allNotesOff();
    expect(out.sent.slice(0, 2)).toEqual([{ data: [0x81, 60, 0], at: 50_030 }, { data: [0x81, 64, 0], at: undefined }]);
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
    const piano = new KeyboardPiano({ songNowMs: () => 0 });
    const out = new FakeOut();
    piano.setVolume(1);
    piano.attach(out, YDP166_PROFILE);
    piano.noteOn(21, 80);
    piano.noteOff(108);
    expect(out.sent.map((m) => m.data)).toEqual([[0xb0, 7, 127], [0x90, 21, 80], [0x80, 108, 0]]);
  });

  it('ft_0_06.AC5 plays on channel 1 (0-based) of an unknown keyboard and sends it no voice', () => {
    const piano = new KeyboardPiano({ songNowMs: () => 0 });
    const out = new FakeOut();
    piano.attach(out, UNKNOWN_PROFILE);
    piano.noteOn(60, 80);
    expect(out.sent.map((m) => m.data)).toEqual([[0xb1, 7, 127], [0x91, 60, 80]]);
  });

  it('ft_0_06.AC5 moves to the new channel when the same output changes profile, releasing notes on the old one', () => {
    const piano = new KeyboardPiano({ songNowMs: () => 0 });
    const out = new FakeOut();
    piano.attach(out, UNKNOWN_PROFILE);
    piano.noteOn(60, 80);
    out.sent.length = 0;
    piano.attach(out, YDP166_PROFILE);
    expect(out.sent.map((m) => m.data)).toEqual([[0x81, 60, 0], [0xb1, 123, 0], [0xb0, 7, 127]]);
  });
});
