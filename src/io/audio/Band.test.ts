import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FakeContext } from '../../../tests/helpers/fakeAudio';
import { Band, BASS_MIDIS, GUITAR_MIDIS } from './Band';

describe('Band (ft_1_81 rule 5)', () => {
  const files = [...GUITAR_MIDIS.map((m) => `guitar/${m}`), ...BASS_MIDIS.map((m) => `bass/${m}`)].flatMap((f) => [`${f}-1.mp3`, `${f}-2.mp3`]);

  it('ft_1_81.AC5 every recording it asks for is in the game', () => {
    expect(files.filter((f) => !existsSync(`public/audio/${f}`))).toEqual([]);
  });

  it('fetches nothing before it is asked, then both instruments and the piano, and takes turns among a note\'s takes', async () => {
    const context = new FakeContext();
    const asked: string[] = [];
    const fetchFn = ((url: string) => {
      asked.push(url);
      const take = url.endsWith('-2.mp3') ? 2 : 1;
      return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(take)) });
    }) as unknown as typeof fetch;
    const band = new Band(context as unknown as AudioContext, { baseUrl: '/audio/', pianoUrl: '/piano/', output: context.createGain() as unknown as AudioNode, fetchFn });
    expect(asked).toEqual([]);
    await band.load();
    expect(asked).toEqual(expect.arrayContaining(files.map((f) => `/audio/${f}`)));
    expect(asked.some((url) => url.startsWith('/piano/'))).toBe(true);
    for (const player of [band.guitar, band.piano, band.bass]) expect(player.loaded).toBe(true);
    for (let i = 0; i < 3; i++) band.guitar.noteOn(60, 80);
    expect(context.sources.map((s) => (s.buffer as { id: number }).id)).toEqual([1, 2, 1]);
  });

  it('ft_1_81.AC13 a soft stroke of the guitar is darker than a hard one, and the two instruments stand apart', async () => {
    const context = new FakeContext();
    const fetchFn = (() => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(1)) })) as unknown as typeof fetch;
    const band = new Band(context as unknown as AudioContext, { baseUrl: '/audio/', pianoUrl: '/piano/', output: context.createGain() as unknown as AudioNode, fetchFn });
    await band.load();
    band.guitar.noteOn(60, 30);
    band.guitar.noteOn(64, 100);
    band.bass.noteOn(36, 72);
    const [soft, hard] = context.filters.map((f) => f.frequency.value);
    expect(soft).toBeLessThan(hard!);
    // the bass and the piano are heard as they were recorded
    expect(context.filters).toHaveLength(2);
    const [left, right] = context.panners.map((p) => p.pan.value).sort((a, b) => a - b);
    expect(left).toBeLessThan(0);
    expect(right).toBeGreaterThan(0);
  });
});
