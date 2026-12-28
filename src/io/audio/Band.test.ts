import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FakeContext } from '../../../tests/helpers/fakeAudio';
import { ARCHTOP, Band, BASS_MIDIS, NYLON } from './Band';
import type { Recordings } from './SamplerPiano';

describe('Band (ft_1_81 rule 5)', () => {
  const filesOf = (folder: string, of: Recordings) => of.midis
    .flatMap((m) => [...(of.strokes ?? [0]).flatMap((_, stroke) => of.names(m, stroke)), ...(of.stopped?.names(m) ?? [])]).map((name) => `${folder}/${name}.mp3`);
  const bass = BASS_MIDIS.flatMap((m) => [`bass/${m}-1.mp3`, `bass/${m}-2.mp3`]);
  const guitars = { nylon: filesOf('nylon', NYLON), jazz: filesOf('jazz', ARCHTOP), acoustic: filesOf('acoustic', ARCHTOP) };
  const files = [...bass, ...Object.values(guitars).flat()];

  it('ft_1_81.AC5 every recording it asks for is in the game', () => {
    expect(files.filter((f) => !existsSync(`public/audio/${f}`))).toEqual([]);
  });

  it('ft_1_81.AC5 fetches nothing before it is asked, then the bass, the piano and the one guitar, and takes turns among a note\'s takes', async () => {
    const context = new FakeContext();
    const asked: string[] = [];
    const fetchFn = ((url: string) => {
      asked.push(url);
      const take = Number(/-(\d)\.mp3$/.exec(url)?.[1] ?? 1);
      return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(take)) });
    }) as unknown as typeof fetch;
    const band = new Band(context as unknown as AudioContext, { baseUrl: '/audio/', pianoUrl: '/piano/', output: context.createGain() as unknown as AudioNode, fetchFn });
    expect(asked).toEqual([]);
    await band.load('jazz');
    expect(asked).toEqual(expect.arrayContaining([...bass, ...guitars.jazz].map((f) => `/audio/${f}`)));
    expect(asked.filter((url) => url.includes('/nylon/') || url.includes('/acoustic/'))).toEqual([]);
    expect(asked.some((url) => url.startsWith('/piano/'))).toBe(true);
    for (const player of [band.guitars.jazz, band.piano, band.bass]) expect(player.loaded).toBe(true);
    for (let i = 0; i < 3; i++) band.guitars.jazz.noteOn(60, 80);
    expect(context.sources.map((s) => (s.buffer as { id: number }).id)).toEqual([1, 2, 3]);
  });

  it('ft_1_81.AC5 a bass note recorded flat is played as much sharper', async () => {
    const context = new FakeContext();
    const fetchFn = (() => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(1)) })) as unknown as typeof fetch;
    const band = new Band(context as unknown as AudioContext, { baseUrl: '/audio/', pianoUrl: '/piano/', output: context.createGain() as unknown as AudioNode, fetchFn });
    await band.load('nylon');
    // its lowest E is played from the flat E flat, its low F from an F sharp in tune
    for (const midi of [28, 29]) band.bass.noteOn(midi, 80);
    const cents = context.sources.map((s) => 1200 * Math.log2(s.playbackRate.value));
    expect(cents[0]).toBeCloseTo(100 + 17);
    expect(cents[1]).toBeCloseTo(-100);
  });

  it('ft_1_81.AC20 the saxophone is fetched only when it is asked for, and stops with every note still to come', async () => {
    const context = new FakeContext();
    const asked: string[] = [];
    const fetchFn = ((url: string) => { asked.push(url); return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(1)) }); }) as unknown as typeof fetch;
    const band = new Band(context as unknown as AudioContext, { baseUrl: '/audio/', pianoUrl: '/piano/', output: context.createGain() as unknown as AudioNode, fetchFn });
    await band.load('nylon');
    expect([asked.some((url) => url.includes('saxophone')), band.sax.playable]).toEqual([false, false]);
    await band.sax.load();
    expect(band.sax.playable).toBe(true);
    band.sax.blow({ midi: 60, velocity: 90, atMs: 1000, endMs: 1300, scoop: 0 });
    band.sax.blow({ midi: 62, velocity: 90, atMs: 1300, endMs: 1600, from: 60, scoop: 0 });
    expect(context.sources).toHaveLength(2);
    band.sax.allNotesOff();
    expect(context.sources.every((s) => s.stoppedAt! < 0.1)).toBe(true);
  });

  it('ft_1_81.AC13 a soft, a middle and a hard stroke of the guitar are three recordings, and the two instruments stand apart', async () => {
    const context = new FakeContext();
    // the fake knows a recording by its length
    const length = (url: string) => ['-soft-', '-mid-', '-hard-', '-stop-'].findIndex((kind) => url.includes(kind)) + 1;
    const fetchFn = ((url: string) => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(length(url))) })) as unknown as typeof fetch;
    const band = new Band(context as unknown as AudioContext, { baseUrl: '/audio/', pianoUrl: '/piano/', output: context.createGain() as unknown as AudioNode, fetchFn });
    await band.load('jazz');
    for (const velocity of [30, 72, 100]) band.guitars.jazz.noteOn(60, velocity);
    expect(context.sources.map((s) => (s.buffer as { id: number }).id)).toEqual([1, 2, 3]);
    const places = context.panners.map((p) => p.pan.value);
    expect(Math.min(...places)).toBeLessThan(0);
    expect(Math.max(...places)).toBeGreaterThan(0);
  });

  it('ft_1_81.AC13 the nylon guitar, recorded once at one loudness, is duller struck softly and borrows its neighbour\'s recording struck again', async () => {
    const context = new FakeContext();
    const fetchFn = ((url: string) => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(Number(/(\d+)\.mp3$/.exec(url)?.[1] ?? 1))) })) as unknown as typeof fetch;
    const band = new Band(context as unknown as AudioContext, { baseUrl: '/audio/', pianoUrl: '/piano/', output: context.createGain() as unknown as AudioNode, fetchFn });
    Object.assign(context, { sampleRate: 48000 });
    await band.load('nylon');
    for (const velocity of [30, 80, 80]) band.guitars.nylon.noteOn(60, velocity);
    expect(context.sources.map((s) => (s.buffer as { id: number }).id)).toEqual([60, 59, 60]);
    const [soft, hard] = context.filters.map((f) => f.frequency.value);
    expect(soft).toBeLessThan(hard!);
  });

  it('ft_1_81.AC21 its loudness is one volume that every instrument passes, glided to so it does not click', () => {
    const context = new FakeContext();
    const speakers = context.createGain();
    const band = new Band(context as unknown as AudioContext, { baseUrl: '/audio/', pianoUrl: '/piano/', output: speakers as unknown as AudioNode });
    band.setVolume(1.6);
    const all = context.gains.filter((gain) => gain.connections.includes(speakers));
    expect(all).toHaveLength(1);
    expect(all[0]!.gain.calls.map(({ type, args }) => [type, args[0]])).toEqual([['target', 1.6]]);
    // nothing else of the band reaches the speakers
    expect([...context.panners, ...context.filters].filter((node) => node.connections.includes(speakers))).toEqual([]);
  });
});
