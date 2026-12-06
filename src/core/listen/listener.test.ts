// Covers ft_Y_25.AC1, ft_Y_25.AC2 for a stream of synthetic piano sound (testTones.ts), fed in chunks as the microphone does.
import { describe, expect, it } from 'vitest';
import { NoteListener, type HeardNote } from './listener';
import { renderTones, type ToneNote } from './testTones';

const RATE = 48_000;
const CHUNK = 1024;

/** Feed `notes` through a listener in chunks, the first sample at `startMs`, with `awaited` given before each strike. */
function listen(notes: ToneNote[], seconds: number, awaited: (ms: number) => number[] = () => [], startMs = 1000): HeardNote[] {
  const sound = renderTones(notes, seconds, RATE);
  const listener = new NoteListener({ sampleRate: RATE });
  const heard: HeardNote[] = [];
  for (let i = 0; i < sound.length; i += CHUNK) {
    const ms = startMs + (i / RATE) * 1000;
    listener.setAwaited(awaited(ms - startMs));
    heard.push(...listener.push(sound.subarray(i, i + CHUNK), ms));
  }
  return heard;
}

const ons = (heard: HeardNote[]) => heard.filter((n) => n.kind === 'on');

describe('the listener on a stream of sound (ft_Y_25)', () => {
  it('ft_Y_25.AC1 reports each struck key as a note-on timed within 15 ms of the strike', () => {
    const strikes = [{ midi: 60, at: 0.3 }, { midi: 64, at: 0.8 }, { midi: 67, at: 1.3 }, { midi: 48, at: 1.8 }];
    const heard = ons(listen(strikes, 2.4));
    expect(heard.map((n) => n.midi)).toEqual([60, 64, 67, 48]);
    heard.forEach((n, i) => expect(Math.abs(n.timeMs - (1000 + strikes[i]!.at * 1000))).toBeLessThan(15));
    heard.forEach((n) => expect(n.velocity).toBeGreaterThan(0));
  });

  it('reports a chord as its keys at one time', () => {
    const heard = ons(listen([60, 64, 67].map((midi) => ({ midi, at: 0.4 })), 1, () => [60, 64, 67]));
    expect(heard.map((n) => n.midi)).toEqual([60, 64, 67]);
    expect(new Set(heard.map((n) => n.timeMs)).size).toBe(1);
  });

  it('ft_Y_25.AC2 reports nothing in a quiet room, whatever is awaited', () => {
    expect(listen([], 1.5, () => [60, 64, 67])).toEqual([]);
  });

  it('lets go of a key struck again before striking it anew, as a keyboard would', () => {
    const heard = listen([{ midi: 62, at: 0.3 }, { midi: 62, at: 0.9 }], 1.5).filter((n) => n.midi === 62);
    expect(heard.map((n) => n.kind)).toEqual(['on', 'off', 'on']);
  });

  it('lets go of a key whose sound was cut by its damper', () => {
    const heard = listen([{ midi: 72, at: 0.3, length: 0.3 }], 1.5);
    expect(heard.map((n) => [n.kind, n.midi])).toEqual([['on', 72], ['off', 72]]);
    expect(heard[1]!.timeMs).toBeGreaterThan(1000 + 600);
  });

  it('says how late its notes arrive: the pitch frame and one onset frame', () => {
    const listener = new NoteListener({ sampleRate: RATE });
    expect(listener.lagMs).toBeGreaterThan(80);
    expect(listener.lagMs).toBeLessThan(130);
  });
});
