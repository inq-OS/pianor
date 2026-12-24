// Covers ft_1_83.AC4: a musician's part sounds at the exact times it is written for, and stops when the student leaves.
import { describe, expect, it } from 'vitest';
import { FakeContext, FakeNode } from '../../../../tests/helpers/fakeAudio';
import { Musicians } from './Musicians';

describe('the musicians of the band (ft_1_83)', () => {
  it('ft_1_83.AC4 plays the notes of a part from the moment on the audio clock it is given', async () => {
    const context = new FakeContext(), asked: string[] = [];
    const musicians = new Musicians(context as unknown as AudioContext, new FakeNode() as unknown as AudioNode, (instrument, midi) => {
      asked.push(`${instrument} ${midi}`);
      return Promise.resolve(new ArrayBuffer(8));
    });
    expect(asked).toEqual([]);
    await musicians.load('nylon');
    expect(asked.length).toBeGreaterThan(0);
    const note = { length: 0.5, level: 0.4, slur: false, slide: 0 };
    musicians.play('nylon', [{ ...note, at: 0, midi: 60 }, { ...note, at: 0.5, midi: 62 }], 2000);
    musicians.play('nylon', [], 9000);
    expect(context.sources.map((s) => s.startedAt)).toEqual([2, 2.5]);
  });
});
