// Covers ft_1_41.AC6 (how a voice's instrument is played).
import { describe, expect, it } from 'vitest';
import { FakeContext, FakeNode, FakeParam } from '../../../../tests/helpers/fakeAudio';
import { mulberry32 } from '../../../core/random';
import { ScenePlayers } from './ScenePlayers';

class VoiceContext extends FakeContext {
  readonly sampleRate = 100;
  createBiquadFilter() { return Object.assign(new FakeNode(), { type: 'lowpass', frequency: new FakeParam(), Q: new FakeParam() }); }
  createConvolver() { return Object.assign(new FakeNode(), { buffer: null }); }
}

describe('the players of the voices (ft_1_41)', () => {
  it('ft_1_41.AC6 the guitar slides up into a note from the half steps written, and plucks the others in place', async () => {
    const context = new VoiceContext();
    const players = new ScenePlayers(context as unknown as BaseAudioContext, new FakeNode() as unknown as AudioNode, () => Promise.resolve(new ArrayBuffer(8)), mulberry32(1));
    await players.load('guitar');
    const note = { length: 1, level: 0.4, slur: false };
    players.play({ character: 'traveller', instrument: 'guitar', notes: [{ ...note, at: 1, midi: 60, slide: 2 }, { ...note, at: 2, midi: 57, slide: 0 }] });
    const [slid, plain] = context.sources;
    expect(slid!.detune.calls.map((c) => c.args[0])).toEqual([-200, -200, 0]);
    expect(plain!.detune.calls).toEqual([]);
    expect(plain!.playbackRate.value).toBe(1);
  });
});
