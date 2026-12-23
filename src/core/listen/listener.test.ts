// Covers ft_Y_25.AC1, ft_Y_25.AC2 for a stream of synthetic piano sound (testTones.ts), fed in chunks as the microphone does.
import { describe, expect, it } from 'vitest';
import { NoteListener, type HeardNote } from './listener';
import { renderTones, type ToneNote } from './testTones';

const RATE = 48_000;
const CHUNK = 1024;

/** Feed `notes` through a listener in chunks, the first sample at `startMs`, with `awaited` given before each strike. */
function listen(notes: ToneNote[], seconds: number, awaited: (ms: number) => number[] = () => [], startMs = 1000): HeardNote[] {
  return hear(renderTones(notes, seconds, RATE), awaited, startMs);
}

function hear(sound: Float32Array, awaited: (ms: number) => number[] = () => [], startMs = 1000): HeardNote[] {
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

/** `sound` with exact zeros in `[at, at + ms)`, as the browser gives them when it has no samples ready. */
function silenced(sound: Float32Array, atMs: number, ms: number): Float32Array {
  const out = sound.slice();
  out.fill(0, Math.round((atMs / 1000) * RATE), Math.round(((atMs + ms) / 1000) * RATE));
  return out;
}

describe('a hole in the sound, on a machine that cannot keep up (ft_Y_25)', () => {
  const PLACES = Array.from({ length: 44 }, (_, i) => 330 + i * 23.7);

  it.each([3, 11, 40, 150])('%i ms of silence inside a sounding note is no strike, wherever it falls', (ms) => {
    const sound = renderTones([{ midi: 60, at: 0.3 }], 1.8, RATE);
    const wrong = PLACES.filter((at) => ons(hear(silenced(sound, at, ms))).map((n) => n.midi).join() !== '60');
    expect(wrong).toEqual([]);
  });

  it('holes one after another over a held chord add no key', () => {
    let sound = renderTones([52, 60, 67].map((midi) => ({ midi, at: 0.3 })), 2, RATE);
    expect(ons(hear(sound)).map((n) => n.midi)).toEqual([52, 60, 67]);
    for (let at = 450; at < 1900; at += 130) sound = silenced(sound, at, 17);
    expect(ons(hear(sound)).map((n) => n.midi)).toEqual([52, 60, 67]);
  });

  it('a key struck after a hole, or while the last one still rings behind it, is heard at its own time', () => {
    const sound = renderTones([{ midi: 60, at: 0.3 }, { midi: 65, at: 1 }], 1.8, RATE);
    for (const at of [500, 700, 850, 930, 970]) {
      const heard = ons(hear(silenced(sound, at, 11)));
      expect(heard.map((n) => n.midi), `hole at ${at}`).toEqual([60, 65]);
      expect(Math.abs(heard[1]!.timeMs - 2000), `hole at ${at}`).toBeLessThan(15);
    }
  });

  it('samples lost with no silence in their place are no strike in a held note', () => {
    const sound = renderTones([{ midi: 60, at: 0.3 }], 1.8, RATE);
    for (let lost = 18; lost < 80; lost += 3) {
      const listener = new NoteListener({ sampleRate: RATE });
      const heard: HeardNote[] = [];
      for (let i = 0; i < sound.length; i += CHUNK) if (i / CHUNK !== lost) heard.push(...listener.push(sound.subarray(i, i + CHUNK), (i / RATE) * 1000));
      expect(ons(heard).map((n) => n.midi), `chunk ${lost} lost`).toEqual([60]);
    }
  });

  it('samples lost with no silence in their place shift no later strike', () => {
    const sound = renderTones([{ midi: 60, at: 0.3 }, { midi: 65, at: 1 }], 1.8, RATE);
    const listener = new NoteListener({ sampleRate: RATE });
    const heard: HeardNote[] = [];
    for (let i = 0; i < sound.length; i += CHUNK) if (i / CHUNK !== 30) heard.push(...listener.push(sound.subarray(i, i + CHUNK), (i / RATE) * 1000));
    expect(ons(heard).map((n) => n.midi)).toEqual([60, 65]);
    expect(Math.abs(ons(heard)[1]!.timeMs - 1000)).toBeLessThan(15);
  });

  it('true silence, as of an input that gives nothing between notes, lets the key go and does not hide the next strike', () => {
    // the damper takes the sound down over the last 0.1 s, as on a piano; only then does the input give nothing
    const note = (midi: number): Float32Array => renderTones([{ midi, at: 0 }], 0.5, RATE, 0).map((v, i) => v * Math.min(1, Math.exp((0.4 - i / RATE) / 0.02)));
    const sound = new Float32Array(3 * RATE);
    [60, 60, 62].forEach((midi, i) => sound.set(note(midi), Math.round((0.2 + i) * RATE)));
    const heard = hear(sound);
    expect(heard.map((n) => `${n.kind} ${n.midi}`)).toEqual(['on 60', 'off 60', 'on 60', 'off 60', 'on 62', 'off 62']);
    [0, 2, 4].forEach((n, i) => expect(Math.abs(heard[n]!.timeMs - (1200 + i * 1000))).toBeLessThan(15));
    [1, 3, 5].forEach((n, i) => expect(Math.abs(heard[n]!.timeMs - (1700 + i * 1000))).toBeLessThan(120));
  });

  it('a short note followed by true silence is still heard', () => {
    const sound = new Float32Array(RATE);
    sound.set(renderTones([{ midi: 64, at: 0, length: 0.05 }], 0.05, RATE, 0), 0.3 * RATE);
    expect(hear(sound).map((n) => `${n.kind} ${n.midi}`)).toEqual(['on 64', 'off 64']);
  });
});
