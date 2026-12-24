// Covers ft_1_41.AC6 (how a voice's instrument is played).
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FakeContext, FakeNode } from '../../../../tests/helpers/fakeAudio';
import { mulberry32 } from '../../../core/random';
import { VOICE_SAMPLES, voiceFile, type VoiceInstrument } from '../../../core/sound/sceneVoices';
import { ScenePlayers } from './ScenePlayers';

describe('the players of the voices (ft_1_41)', () => {
  it('every recorded note of an instrument is a file of the game', () => {
    for (const instrument of Object.keys(VOICE_SAMPLES) as VoiceInstrument[]) {
      for (const midi of VOICE_SAMPLES[instrument]) expect(existsSync(`public/audio/${voiceFile(instrument, midi)}`), voiceFile(instrument, midi)).toBe(true);
    }
  });

  it('ft_1_41.AC6 the guitar slides up into a note from the half steps written, and plucks the others in place', async () => {
    const context = new FakeContext();
    const players = new ScenePlayers(context as unknown as BaseAudioContext, new FakeNode() as unknown as AudioNode, () => Promise.resolve(new ArrayBuffer(8)), mulberry32(1));
    await players.load('guitar');
    const note = { length: 1, level: 0.4, slur: false };
    players.play({ character: 'traveller', instrument: 'guitar', notes: [{ ...note, at: 1, midi: 60, slide: 2 }, { ...note, at: 2, midi: 57, slide: 0 }] });
    const [slid, plain] = context.sources;
    expect(slid!.detune.calls.map((c) => c.args[0])).toEqual([-200, -200, 0]);
    expect(plain!.detune.calls).toEqual([]);
    expect(plain!.playbackRate.value).toBe(1);
  });

  it('ft_1_24.AC12 tells whose figure sounds now: nobody before it, after it, while the voices are silent, or once they stop', async () => {
    const context = new FakeContext();
    const players = new ScenePlayers(context as unknown as BaseAudioContext, new FakeNode() as unknown as AudioNode, () => Promise.resolve(new ArrayBuffer(8)), mulberry32(1));
    await players.load('guitar');
    const note = { length: 1, level: 0.4, slur: false, midi: 60, slide: 0 };
    players.play({ character: 'traveller', instrument: 'guitar', notes: [{ ...note, at: 1 }, { ...note, at: 2 }] });
    players.play({ character: 'puuvaim', instrument: 'guitar', notes: [{ ...note, at: 4 }] });
    const at = (time: number) => { context.currentTime = time; return players.sounding; };
    expect([0.5, 1, 2.5, 3.5, 4.5, 6].map(at)).toEqual([null, 'traveller', 'traveller', null, 'puuvaim', null]);
    context.currentTime = 4.5;
    players.hush(true);
    expect(players.sounding).toBeNull();
    players.hush(false);
    expect(players.sounding).toBe('puuvaim');
    players.stop(0.1);
    expect(players.sounding).toBeNull();
  });
});
