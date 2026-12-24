import { describe, expect, it } from 'vitest';
import { KeyboardBand } from './KeyboardBand';
import { EZ220_PROFILE, UNKNOWN_PROFILE, YDP166_PROFILE } from './keyboardProfiles';

function rig(plays = () => true) {
  const sent: number[][] = [];
  const band = new KeyboardBand({ toDomTime: (ms) => ms, domNowMs: () => 0 }, plays);
  return { band, sent, out: { send: (data: number[]) => { sent.push([...data]); } } };
}

/** The channel volume each channel was given last. */
const volumes = (sent: number[][]) => Object.fromEntries(sent.filter((d) => (d[0]! & 0xf0) === 0xb0 && d[1] === 7).map((d) => [d[0]! & 0x0f, d[2]]));

describe('the band on the keyboard (ft_1_81 rule 22)', () => {
  it('ft_1_81.AC22 piano, bass and lead each have a channel and a voice of their own, none of them the lights\', the game\'s or the drums\'', () => {
    const { band, sent, out } = rig();
    band.attach(out, EZ220_PROFILE);
    const channels = sent.filter((d) => (d[0]! & 0xf0) === 0xc0).map((d) => d[0]! & 0x0f);
    expect(new Set(channels).size).toBe(3);
    for (const taken of [EZ220_PROFILE.light!.channel, EZ220_PROFILE.soundChannel, EZ220_PROFILE.drumChannel]) expect(channels).not.toContain(taken);
    sent.length = 0;
    band.players!.bass.noteOn(36, 80);
    band.players!.piano.noteOn(36, 80);
    // the same key on two channels is two notes: letting one go leaves the other
    band.players!.bass.noteOff(36);
    expect(sent).toEqual([[0x93, 36, 80], [0x92, 36, 80], [0x83, 36, 0]]);
  });

  it('ft_1_81.AC22 stays on the computer without a keyboard, with one not known to play several voices, and while the game\'s notes sound there', () => {
    let plays = true;
    const { band, sent, out } = rig(() => plays);
    expect(band.players).toBeNull();
    for (const profile of [YDP166_PROFILE, UNKNOWN_PROFILE]) {
      band.attach(out, profile);
      expect(band.players).toBeNull();
    }
    expect(sent).toEqual([]);
    band.attach(out, EZ220_PROFILE);
    expect(band.players).not.toBeNull();
    plays = false;
    expect(band.players).toBeNull();
    plays = true;
    band.attach(null);
    expect(band.players).toBeNull();
  });

  it('ft_1_81.AC21 ft_1_81.AC22 a step of the band\'s loudness is as many decibels on the keyboard, up to all it has', () => {
    const { band, sent, out } = rig();
    band.setVolume(0.4);
    band.attach(out, EZ220_PROFILE);
    expect(volumes(sent)).toEqual({ 2: 51, 3: 51, 4: 51 });
    band.setVolume(1);
    expect(volumes(sent)).toEqual({ 2: 80, 3: 80, 4: 80 });
    band.setVolume(2.5);
    expect(volumes(sent)).toEqual({ 2: 126, 3: 126, 4: 126 });
  });
});
