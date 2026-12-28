// Covers ft_Y_25.AC1, ft_Y_25.AC2, ft_Y_25.AC3 for a stream of synthetic piano sound (testTones.ts), fed in chunks as the microphone does.
import { describe, expect, it } from 'vitest';
import { NoteListener, type HeardNote } from './listener';
import { renderTones, type ToneNote } from './testTones';

const RATE = 48_000;
const CHUNK = 1024;

/** Feed `notes` through a listener in chunks, the first sample at `startMs`, with `awaited` given before each strike. */
function listen(notes: ToneNote[], seconds: number, awaited: (ms: number) => number[] = () => [], startMs = 1000): HeardNote[] {
  return hear(renderTones(notes, seconds, RATE), awaited, startMs);
}

function hear(sound: Float32Array, awaited: (ms: number) => number[] = () => [], startMs = 1000, rate = RATE): HeardNote[] {
  const listener = new NoteListener({ sampleRate: rate });
  const heard: HeardNote[] = [];
  for (let i = 0; i < sound.length; i += CHUNK) {
    const ms = startMs + (i / rate) * 1000;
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

  it('ft_Y_25.AC2 reports the chord played, never the awaited one', () => {
    const heard = ons(listen([60, 65, 69].map((midi) => ({ midi, at: 0.4 })), 1, () => [60, 64, 67]));
    expect(heard.map((n) => n.midi)).toEqual([60, 65, 69]);
  });

  // sound cards run at these rates; the detector was trained at 48 kHz
  it.each([44_100, 48_000, 96_000, 192_000])('ft_Y_25.AC1 hears every key by itself, timed within 15 ms, at %i samples a second', (rate) => {
    [36, 43, 48, 55, 60, 64, 69, 76, 81, 88, 96].forEach((midi, i) => {
      const at = 0.4 + i * 0.004;
      const heard = ons(hear(renderTones([{ midi, at }], 0.8, rate), () => [], 0, rate));
      expect(heard.map((n) => n.midi)).toEqual([midi]);
      expect(Math.abs(heard[0]!.timeMs - at * 1000), `key ${midi}`).toBeLessThan(15);
    });
  });

  it.each([[59, 60], [61, 60]])('key %i beside the awaited %i is heard as itself', (played, asked) => {
    expect(ons(listen([{ midi: played, at: 0.4 }], 1, () => [asked])).map((n) => n.midi)).toEqual([played]);
  });

  it('hears a bass note under a chord that holds its octave', () => {
    const keys = [48, 60, 64, 67];
    expect(ons(listen(keys.map((midi) => ({ midi, at: 0.4 })), 1, () => keys)).map((n) => n.midi)).toEqual(keys);
  });

  it('hears a soft note and a piano tuned a little sharp', () => {
    const sound = renderTones([{ midi: 67, at: 0.5, level: 0.01 }, { midi: 52, at: 0.5, level: 0.03 }], 1, RATE, 0.0005, 443);
    expect(ons(hear(sound)).map((n) => n.midi)).toEqual([52, 67]);
  });

  it('hears only the new key while another still rings', () => {
    const heard = ons(listen([{ midi: 60, at: 0.3 }, { midi: 64, at: 0.8 }], 1.4, (ms) => (ms < 600 ? [60] : [64])));
    expect(heard.map((n) => n.midi)).toEqual([60, 64]);
  });

  it('ft_Y_25.AC2 invents no awaited key in the noise of a room', () => {
    expect(ons(hear(renderTones([], 1.5, RATE, 0.01), () => [60, 64, 67]))).toEqual([]);
  });

  it.each([[48, 60], [72, 60], [60, 72], [79, 60]])('ft_Y_25.AC3 key %i played while %i is awaited is heard as itself', (played, asked) => {
    expect(ons(listen([{ midi: played, at: 0.4 }], 1, () => [asked])).map((n) => n.midi)).toEqual([played]);
  });

  it('a thump of the piano\'s action or a metronome click is no key', () => {
    const sound = renderTones([], 2, RATE);
    let seed = 5;
    for (let i = 0; i < 0.08 * RATE; i++) {
      const t = i / RATE;
      seed = (seed * 16_807) % 2_147_483_647;
      sound[0.5 * RATE + i]! += 0.1 * Math.exp(-t / 0.02) * (Math.sin(2 * Math.PI * 95 * t) + (seed / 2_147_483_647 - 0.5) * 0.4);
      // the game's own two clicks (src/io/audio/Metronome.ts)
      sound[1 * RATE + i]! += 0.1 * Math.exp(-t / 0.009) * Math.sign(Math.sin(2 * Math.PI * 1600 * t));
      sound[1.5 * RATE + i]! += 0.1 * Math.exp(-t / 0.009) * Math.sign(Math.sin(2 * Math.PI * 1000 * t));
    }
    expect(ons(hear(sound, () => [60, 64, 67]))).toEqual([]);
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

  it('says how late its notes arrive, at most, not counting their chunk: well under the 400 ms a note is waited for in Tempo mode', () => {
    const { lagMs } = new NoteListener({ sampleRate: RATE });
    expect(lagMs).toBeLessThan(200);
    const listener = new NoteListener({ sampleRate: RATE });
    const sound = renderTones([36, 60, 96].map((midi, i) => ({ midi, at: 0.3 + i * 0.507 })), 1.8, RATE);
    let heard = 0;
    for (let i = 0; i < sound.length; i += CHUNK) {
      for (const note of ons(listener.push(sound.subarray(i, i + CHUNK), (i / RATE) * 1000))) {
        heard++;
        expect((i / RATE) * 1000 - note.timeMs).toBeLessThanOrEqual(lagMs);
      }
    }
    expect(heard).toBe(3);
  });
});

/** `sound` with exact zeros in `[at, at + ms)`, as the browser gives them when it has no samples ready. */
function silenced(sound: Float32Array, atMs: number, ms: number): Float32Array {
  const out = sound.slice();
  out.fill(0, Math.round((atMs / 1000) * RATE), Math.round(((atMs + ms) / 1000) * RATE));
  return out;
}

describe('a hole in the sound, on a machine that cannot keep up (ft_Y_25)', () => {
  const PLACES = Array.from({ length: 14 }, (_, i) => 330 + i * 73.7);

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

  it('zeros behind a sound that has faded are silence, so a quiet input misses no strike', () => {
    // 16-bit samples of a very quiet room: mostly exact zeros between the notes
    const sound = renderTones([0.3, 1, 1.7].map((at) => ({ midi: 60, at, length: 0.3 })), 2.4, RATE, 0.00002).map((v) => Math.round(v * 32768) / 32768);
    expect(ons(hear(sound)).map((n) => n.midi)).toEqual([60, 60, 60]);
    // repeated quiet notes with a quick damper, exact zeros between them
    const notes = new Float32Array(2 * RATE);
    const note = renderTones([{ midi: 60, at: 0, level: 0.003 }], 0.3, RATE, 0).map((v, i) => v * Math.min(1, Math.exp((0.25 - i / RATE) / 0.01)));
    for (const at of [0.2, 0.7, 1.2]) notes.set(note, at * RATE);
    expect(ons(hear(notes)).map((n) => n.midi)).toEqual([60, 60, 60]);
  });

  it('a single smallest sample now and then does not keep a key sounding', () => {
    for (const every of [480, 2000, 9000]) {
      const sound = new Float32Array(3 * RATE);
      sound.set(renderTones([{ midi: 60, at: 0 }], 0.5, RATE, 0), 0.2 * RATE);
      for (let i = 0.7 * RATE; i < sound.length; i += every) sound[Math.round(i)] = 1 / 32768;
      const heard = hear(sound);
      expect(heard.map((n) => n.kind), `every ${every}`).toEqual(['on', 'off']);
      expect(heard[1]!.timeMs).toBeLessThan(2000);
    }
  });

  it.each([250, 1000])('the same key struck as the sound returns after %i ms of true silence is a strike', (ms) => {
    for (const late of [0, 5]) {
      const sound = new Float32Array(2 * RATE);
      const note = renderTones([{ midi: 60, at: 0 }], 0.1, RATE, 0);
      sound.set(note, 0.3 * RATE);
      sound.set(renderTones([{ midi: 60, at: 0 }], 0.4, RATE, 0), Math.round((0.4 + (ms + late) / 1000) * RATE));
      expect(ons(hear(sound)).map((n) => n.midi), `${late} ms late`).toEqual([60, 60]);
      // the same with the silent chunks never sent
      const listener = new NoteListener({ sampleRate: RATE });
      const heard: HeardNote[] = [];
      for (let i = 0; i < sound.length; i += CHUNK) {
        const chunk = sound.subarray(i, i + CHUNK);
        if (i < 0.3 * RATE || chunk.some((v) => v !== 0)) heard.push(...listener.push(chunk, (i / RATE) * 1000));
      }
      expect(ons(heard).map((n) => n.midi), `${late} ms late, chunks missing`).toEqual([60, 60]);
    }
  });
});
