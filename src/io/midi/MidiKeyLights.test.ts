import { describe, expect, it } from 'vitest';
import type { NoteOutput } from './KeyboardPiano';
import { EZ220_PROFILE, UNKNOWN_PROFILE, YDP166_PROFILE } from './keyboardProfiles';
import { bothKeyLights, MidiKeyLights } from './MidiKeyLights';

class FakeOut implements NoteOutput {
  readonly sent: number[][] = [];
  send(data: number[]) {
    this.sent.push([...data]);
  }
}

function lit() {
  const lights = new MidiKeyLights();
  const out = new FakeOut();
  lights.attach(out, EZ220_PROFILE);
  return { lights, out };
}

describe('the real key lights (ft_Y_06 rule 10)', () => {
  it('ft_Y_06.AC4 lights a key on the EZ-220 as a note-on on channel 0 at velocity 1, which lights with no sound', () => {
    const { lights, out } = lit();
    lights.setLitKeys([60, 64]);
    expect(out.sent).toEqual([[0x90, 60, 1], [0x90, 64, 1]]);
    expect(lights.onDevice()).toBe(true);
  });

  it('ft_Y_06.AC4 never lights on channel 1, the channel the game\'s own piano notes play on', () => {
    expect(EZ220_PROFILE.light?.channel).toBe(0);
    expect(EZ220_PROFILE.soundChannel).toBe(1);
  });

  it('sends nothing for a key that stays lit while nothing goes dark', () => {
    const { lights, out } = lit();
    lights.setLitKeys([60]);
    lights.setLitKeys([60, 64]);
    expect(out.sent).toEqual([[0x90, 60, 1], [0x90, 64, 1]]);
  });

  it('darkens a key with a note-off on the light channel and leaves the keys that stay lit alone', () => {
    const { lights, out } = lit();
    lights.setLitKeys([60, 64]);
    out.sent.length = 0;
    lights.setLitKeys([64, 67]);
    expect(out.sent).toEqual([[0x80, 60, 0], [0x90, 67, 1]]);
  });

  it('ft_Y_06.AC12 darkens every lit key when the lights are cleared or the keyboard goes', () => {
    const { lights, out } = lit();
    lights.setLitKeys([60, 64]);
    lights.setLitKeys([]);
    expect(out.sent.slice(2)).toEqual([[0x80, 60, 0], [0x80, 64, 0]]);
    lights.setLitKeys([62]);
    out.sent.length = 0;
    lights.attach(null, null);
    expect(out.sent).toEqual([[0x80, 62, 0]]);
    expect(lights.onDevice()).toBe(false);
  });

  it('ft_Y_06.AC12 lights the wanted keys again on a keyboard that comes back, and none that were cleared meanwhile', () => {
    const { lights, out } = lit();
    lights.setLitKeys([60, 64]);
    lights.attach(null, null);
    lights.setLitKeys([62]);
    out.sent.length = 0;
    lights.attach(out, EZ220_PROFILE);
    expect(out.sent).toEqual([[0x90, 62, 1]]);
  });

  it('ft_Y_06.AC10 sends nothing to a keyboard whose lights are not known', () => {
    for (const profile of [UNKNOWN_PROFILE, YDP166_PROFILE]) {
      const lights = new MidiKeyLights();
      const out = new FakeOut();
      lights.attach(out, profile);
      lights.setLitKeys([60]);
      expect(out.sent).toEqual([]);
      expect(lights.onDevice()).toBe(false);
    }
  });

  it('a send to a keyboard just unplugged does not throw', () => {
    const lights = new MidiKeyLights();
    lights.attach({ send: () => { throw new Error('InvalidStateError'); } }, EZ220_PROFILE);
    expect(() => lights.setLitKeys([60])).not.toThrow();
  });

  it('ft_1_90.AC8 lights shown over the lit keys give them back afterwards, as they are by then', () => {
    const { lights, out } = lit();
    let screen: readonly number[] = [];
    const both = bothKeyLights({ supported: true, setLitKeys: (midis) => { screen = midis; } }, lights);
    both.setLitKeys([60]);
    both.showOver!([36, 72]);
    expect(screen).toEqual([36, 72]);
    both.setLitKeys([64]);
    expect(screen).toEqual([36, 72]);
    out.sent.length = 0;
    both.showOver!(null);
    expect(screen).toEqual([64]);
    expect(out.sent).toEqual([[0x80, 36, 0], [0x80, 72, 0], [0x90, 64, 1]]);
  });
});
