import { describe, expect, it } from 'vitest';
import { findOnset, findOnsets, rmsBetween } from './onset';
import { mulberry32 } from '../random';

const RATE = 48_000;

/** A synthetic recording (synthetic): low noise, then a sound starting at `atMs` — a click, or a piano-like decaying tone. */
function recording(atMs: number, kind: 'click' | 'tone', noise = 0.002, startMs = 1000) {
  const random = mulberry32(7);
  const samples = new Float32Array(RATE); // one second
  for (let i = 0; i < samples.length; i++) {
    const t = (startMs + (i * 1000) / RATE - atMs) / 1000;
    const n = (random() * 2 - 1) * noise;
    const s = t < 0 ? 0 : kind === 'click' ? 0.6 * Math.sin(2 * Math.PI * 2000 * t) * Math.exp(-t / 0.003) : 0.4 * Math.sin(2 * Math.PI * 262 * t) * Math.exp(-t / 0.4) * Math.min(1, t / 0.002);
    samples[i] = s + n;
  }
  return { samples, sampleRate: RATE, startMs };
}

describe('finding where a sound starts', () => {
  it('ft_Y_27.AC5 finds a click to within half a millisecond', () => {
    const rec = recording(1400, 'click');
    const at = findOnset(rec, { noiseFromMs: 1200, noiseToMs: 1350, fromMs: 1350, toMs: 1700 })!;
    expect(Math.abs(at - 1400)).toBeLessThan(0.5);
  });

  it('ft_Y_27.AC5 finds a piano-like note with a soft attack to within two milliseconds', () => {
    const rec = recording(1523.7, 'tone');
    const at = findOnset(rec, { noiseFromMs: 1300, noiseToMs: 1450, fromMs: 1450, toMs: 1900 })!;
    expect(Math.abs(at - 1523.7)).toBeLessThan(2);
  });

  it('ft_Y_27.AC5 hears nothing in noise alone, or where the recording has no samples', () => {
    const rec = recording(5000, 'click', 0.01);
    expect(findOnset(rec, { noiseFromMs: 1100, noiseToMs: 1300, fromMs: 1300, toMs: 1900 })).toBeNull();
    expect(findOnset(rec, { noiseFromMs: 3000, noiseToMs: 3100, fromMs: 3100, toMs: 3200 })).toBeNull();
    expect(rmsBetween(rec, 500, 600)).toBeNull();
  });
});

describe('a metronome heard through the microphone', () => {
  it('ft_Y_27.AC3 finds every click of a metronome, and its beat', async () => {
    const { fitBeat } = await import('./beat');
    const random = mulberry32(3);
    const samples = new Float32Array(RATE * 8);
    const clicks = Array.from({ length: 13 }, (_, k) => 2200 + k * 500);
    for (let i = 0; i < samples.length; i++) {
      const ms = 2000 + (i * 1000) / RATE;
      let s = (random() * 2 - 1) * 0.002;
      for (const c of clicks) if (ms >= c && ms < c + 30) s += 0.5 * Math.sin(2 * Math.PI * 1500 * (ms - c) / 1000) * Math.exp(-(ms - c) / 4);
      samples[i] = s;
    }
    const onsets = findOnsets({ samples, sampleRate: RATE, startMs: 2000 }, 150);
    expect(onsets).toHaveLength(13);
    onsets.forEach((o, k) => expect(Math.abs(o - clicks[k]!)).toBeLessThan(0.5));
    const beat = fitBeat(onsets)!;
    expect(beat.bpm).toBe(120);
    expect(Math.abs(beat.phaseMs - 2200)).toBeLessThan(0.5);
    expect(findOnsets({ samples: new Float32Array(0), sampleRate: RATE, startMs: 0 }, 150)).toEqual([]);
  });
});
