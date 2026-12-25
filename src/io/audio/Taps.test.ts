import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FakeContext, fakeFetch } from '../../../tests/helpers/fakeAudio';
import { TAP_SOUNDS } from '../../core/backing/figures';
import { TAKES, Taps, beatIn } from './Taps';

const made = (options: Parameters<typeof fakeFetch>[0] = {}) => {
  const context = new FakeContext();
  return { context, taps: new Taps(context.asAudioContext(), context.createGain() as unknown as AudioNode, '/taps/', fakeFetch(options)) };
};

describe('Taps: the hands beside the band (ft_1_94)', () => {
  it('ft_1_94.AC5 every recording it asks for is in the game', () => {
    for (const sound of TAP_SOUNDS) for (let take = 1; take <= TAKES[sound]; take++) expect(existsSync(`public/audio/taps/${sound}-${take}.mp3`), `${sound}-${take}`).toBe(true);
  });

  it('ft_1_94.AC5 the beat is where a recording comes to its loudness, not where it begins', () => {
    const rising = Float32Array.from({ length: 100 }, (_, i) => (i < 50 ? i / 50 : (100 - i) / 50));
    expect(beatIn(rising, 1000)).toBeCloseTo(0.036, 3);
    expect(beatIn(new Float32Array(10), 1000)).toBe(0);
  });

  it('ft_1_94.AC5 a beat is struck so that it is heard on its time, each with the next take', async () => {
    const { context, taps } = made();
    context.quietStartMs = 40;
    await taps.load();
    taps.tap('clap', 90, 1000);
    taps.tap('clap', 90, 2000);
    expect(context.sources.map((s) => s.startedAt)).toEqual([expect.closeTo(0.96, 5), expect.closeTo(1.96, 5)]);
    expect(context.sources[0]!.buffer).not.toBe(context.sources[1]!.buffer);
    // handed over late, it begins inside the recording and keeps its place
    context.currentTime = 2.98;
    taps.tap('clap', 90, 3000);
    expect(context.sources[2]).toMatchObject({ startedAt: expect.closeTo(2.98, 5), startedFrom: expect.closeTo(0.02, 5) });
  });

  it('ft_1_94.AC5 it is silent before it is fetched and where a file is missing, and stops with every beat still to come', async () => {
    const { context, taps } = made({ failFor: (url) => url.includes('shaker') });
    taps.tap('clap', 90, 1000);
    await taps.load();
    taps.tap('shaker', 90, 1000);
    expect(context.sources).toHaveLength(0);
    taps.tap('box', 90, 1000);
    taps.allNotesOff();
    expect(context.sources[0]!.stoppedAt).toBeLessThan(0.1);
  });
});
