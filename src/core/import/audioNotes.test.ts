import { describe, expect, it } from 'vitest';
import {
  frameTime, joinWindows, LOWEST_MIDI, OVERLAP_FRAMES, PITCHES, pickNotes, WINDOW_FRAMES, WINDOW_SAMPLES, windowAudio, FFT_HOP, SAMPLE_RATE,
  type Posteriors,
} from './audioNotes';

const grid = (frames: number): Posteriors => ({ frames, data: new Float32Array(frames * PITCHES) });

/** A lit note of one pitch: frames from `a` to `b` at `level`, and an onset peak at `a` (its neighbours a little). */
function light(frames: Posteriors, onsets: Posteriors, pitch: number, a: number, b: number, onset = 0.9, level = 0.8): void {
  for (let t = a; t < b; t++) frames.data[t * PITCHES + pitch] = level;
  if (onset > 0) {
    onsets.data[a * PITCHES + pitch] = onset;
    onsets.data[(a - 1) * PITCHES + pitch] = onset * 0.4;
    onsets.data[(a + 1) * PITCHES + pitch] = onset * 0.4;
  }
}

/** The same matrix as the one the expected notes below were made from by Basic Pitch's own `output_to_notes_polyphonic` (synthetic). */
function matrix(): { frames: Posteriors; onsets: Posteriors } {
  const frames = grid(120);
  const onsets = grid(120);
  light(frames, onsets, 39, 10, 40);
  light(frames, onsets, 43, 30, 35); // five frames: too short
  light(frames, onsets, 39, 60, 90);
  light(frames, onsets, 44, 50, 100);
  for (let t = 85; t < 100; t++) frames.data[t * PITCHES + 44] = 0.1; // the lit frames fade out
  light(frames, onsets, 50, 20, 60, 0.3); // a predicted onset below the threshold: only the rise of its frames starts it
  light(frames, onsets, 60, 70, 80, 0); // ten frames, no onset: too short even when inferred
  return { frames, onsets };
}

const asFrames = (notes: ReturnType<typeof pickNotes>) => notes.map((n) => [n.midi, n.start, n.end, n.strength]);

describe('the notes of a recording (ft_Y_23)', () => {
  it('ft_Y_23.AC1 picks the notes Basic Pitch picks from the same answers (inferred onsets on, melodia pass off)', () => {
    const { frames, onsets } = matrix();
    const notes = pickNotes(frames, onsets);
    // expected from Basic Pitch 0.4: [(10, 40, 60), (20, 60, 71), (50, 85, 65), (60, 90, 60)] as (start frame, end frame, MIDI)
    expect(notes.map((n) => [n.midi, n.start, n.end])).toEqual([
      [60, frameTime(10), frameTime(40)],
      [71, frameTime(20), frameTime(60)],
      [65, frameTime(50), frameTime(85)],
      [60, frameTime(60), frameTime(90)],
    ]);
    for (const n of notes) expect(n.strength).toBeCloseTo(0.8, 4);
    expect(asFrames(notes)).toHaveLength(4);
  });

  it('ft_Y_23.AC1 leaves out a note with only a weak onset when no onset is inferred from the frames, as Basic Pitch does', () => {
    const { frames, onsets } = matrix();
    // a frame matrix whose rises are all gone has nothing to infer: the weak onset stays below the threshold
    const flat = grid(120);
    flat.data.set(onsets.data);
    for (let t = 0; t < 120; t++) flat.data[t * PITCHES + 50] = 0.8;
    const notes = pickNotes(flat, onsets);
    expect(notes.some((n) => n.midi === 71)).toBe(false);
    expect(frames.frames).toBe(120);
  });

  it('ft_Y_23.AC1 keeps only the pitches asked for', () => {
    const { frames, onsets } = matrix();
    const notes = pickNotes(frames, onsets, { lowMidi: 62, highMidi: 70 });
    expect(notes.map((n) => n.midi)).toEqual([65]);
  });

  it('ft_Y_23.AC1 the later note cuts the earlier one of the same pitch', () => {
    const frames = grid(80);
    const onsets = grid(80);
    light(frames, onsets, 30, 5, 70);
    onsets.data[40 * PITCHES + 30] = 0.9;
    onsets.data[39 * PITCHES + 30] = 0.2;
    onsets.data[41 * PITCHES + 30] = 0.2;
    const notes = pickNotes(frames, onsets);
    expect(notes.map((n) => [n.midi, n.start, n.end])).toEqual([
      [51, frameTime(5), frameTime(40)],
      [51, frameTime(40), frameTime(70)],
    ]);
  });

  it('ft_Y_23.AC2 cuts the audio into windows that overlap and start after half the overlap of silence', () => {
    const audio = Float32Array.from({ length: 100000 }, (_, i) => (i % 7) + 1);
    const windows = windowAudio(audio);
    const hop = WINDOW_SAMPLES - OVERLAP_FRAMES * FFT_HOP;
    expect(windows.length).toBe(Math.ceil((audio.length + (OVERLAP_FRAMES * FFT_HOP) / 2) / hop));
    expect(windows.every((w) => w.length === WINDOW_SAMPLES)).toBe(true);
    const lead = (OVERLAP_FRAMES * FFT_HOP) / 2;
    expect(windows[0]!.slice(0, lead).every((v) => v === 0)).toBe(true);
    expect(windows[0]![lead]).toBe(audio[0]);
    expect(windows[1]![0]).toBe(audio[hop - lead]);
  });

  it('ft_Y_23.AC2 joins the windows by dropping the frames at their edges, cut to the audio', () => {
    const windows = [0, 1, 2].map((w) => Float32Array.from({ length: WINDOW_FRAMES * PITCHES }, (_, i) => w * 1000 + Math.floor(i / PITCHES)));
    const seconds = 3.5;
    const joined = joinWindows(windows, Math.round(seconds * SAMPLE_RATE));
    expect(joined.frames).toBe(Math.floor(seconds * (SAMPLE_RATE / FFT_HOP)));
    const kept = WINDOW_FRAMES - OVERLAP_FRAMES;
    expect(joined.data[0]).toBe(OVERLAP_FRAMES / 2); // the first frame of window 0 that is kept
    expect(joined.data[kept * PITCHES]).toBe(1000 + OVERLAP_FRAMES / 2); // window 1 follows
    expect(frameTime(0)).toBe(0);
    expect(frameTime(kept)).toBeCloseTo((WINDOW_SAMPLES - OVERLAP_FRAMES * FFT_HOP) / SAMPLE_RATE, 9);
    expect(LOWEST_MIDI).toBe(21);
  });
});
