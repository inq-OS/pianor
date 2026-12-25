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
    await players.load('nylon');
    const note = { length: 1, level: 0.4, slur: false };
    players.play({ character: 'traveller', instrument: 'nylon', notes: [{ ...note, at: 1, midi: 60, slide: 2 }, { ...note, at: 2, midi: 57, slide: 0 }] });
    const [slid, plain] = context.sources;
    expect(slid!.detune.calls.map((c) => c.args[0])).toEqual([-200, -200, 0]);
    expect(plain!.detune.calls).toEqual([]);
    expect(plain!.playbackRate.value).toBe(1);
  });

  it('ft_1_41.AC6 a harmonica bends into its notes and shakes a long one; a saxophone bends less into a breath and further in a slur; an accordion, whose buttons have one pitch each, does neither', async () => {
    const bends = async (instrument: VoiceInstrument) => {
      const context = new FakeContext();
      const players = new ScenePlayers(context as unknown as BaseAudioContext, new FakeNode() as unknown as AudioNode, () => Promise.resolve(new ArrayBuffer(8)), mulberry32(1));
      await players.load(instrument);
      const note = { level: 0.4, slide: 0 };
      players.play({ character: 'somebody', instrument, notes: [{ ...note, at: 1, length: 1, midi: 76, slur: false }, { ...note, at: 2, length: 2, midi: 74, slur: true }] });
      return { starts: context.sources.map((s) => s.detune.calls[0]!.args[0]! + 0), shakes: context.oscillators.length };
    };
    expect(await bends('harmonica')).toEqual({ starts: [-22, 90], shakes: 2 });
    expect(await bends('saxophone')).toEqual({ starts: [-15, 100], shakes: 2 });
    expect(await bends('accordion')).toEqual({ starts: [0, 0], shakes: 0 });
  });

  it('ft_1_41.AC6 the accordion stands in a nearer hall than the others, and falls silent with them', async () => {
    const context = new FakeContext(), halls: { buffer: { duration: number } | null }[] = [], make = context.createConvolver.bind(context);
    context.createConvolver = () => { const made = make(); halls.push(made); return made; };
    const players = new ScenePlayers(context as unknown as BaseAudioContext, new FakeNode() as unknown as AudioNode, () => Promise.resolve(new ArrayBuffer(8)), mulberry32(1));
    for (const instrument of ['fiddle', 'accordion'] as const) {
      await players.load(instrument);
      for (const at of [1, 3]) players.play({ character: instrument, instrument, notes: [{ at, length: 1, level: 0.4, midi: 69, slur: false, slide: 0 }] });
    }
    const seconds = halls.map((h) => h.buffer!.duration);
    expect(seconds).toHaveLength(2);
    expect(seconds[1]!).toBeLessThan(seconds[0]! / 3);
    players.hush(true);
    expect(context.gains.slice(0, 2).map((g) => g.gain.calls.at(-1)?.args[0])).toEqual([0, 0]);
  });

  it('ft_1_41.AC6 a blown or bowed note goes on for as long as it is written, longer than its recording; a plucked one rings out', async () => {
    const heard = async (instrument: VoiceInstrument) => {
      const context = new FakeContext();
      const players = new ScenePlayers(context as unknown as BaseAudioContext, new FakeNode() as unknown as AudioNode, () => Promise.resolve(new ArrayBuffer(8)), mulberry32(1));
      await players.load(instrument);
      players.play({ character: 'somebody', instrument, notes: [{ at: 1, length: 7, midi: 76, level: 0.4, slur: false, slide: 0 }] });
      return context.sources[0]!;
    };
    const bowed = await heard('fiddle');
    expect(bowed.loop).toBe(true);
    // the fake's recordings last 4 seconds
    expect(bowed.loopEnd).toBeLessThan(4);
    expect(bowed.loopEnd - bowed.loopStart).toBeGreaterThan(1.5);
    expect(bowed.stoppedAt).toBeGreaterThan(8);
    expect((await heard('nylon')).loop).toBe(false);
  });

  it('ft_1_24.AC12 tells whose figure sounds now: nobody before it, after it, while the voices are silent, or once they stop', async () => {
    const context = new FakeContext();
    const players = new ScenePlayers(context as unknown as BaseAudioContext, new FakeNode() as unknown as AudioNode, () => Promise.resolve(new ArrayBuffer(8)), mulberry32(1));
    await players.load('nylon');
    const note = { length: 1, level: 0.4, slur: false, midi: 60, slide: 0 };
    players.play({ character: 'traveller', instrument: 'nylon', notes: [{ ...note, at: 1 }, { ...note, at: 2 }] });
    players.play({ character: 'puuvaim', instrument: 'nylon', notes: [{ ...note, at: 4 }] });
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
