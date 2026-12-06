/**
 * The notes of a recording (ft_Y_23, experimental): the pure half of reading audio with the Basic Pitch model (Spotify,
 * Apache-2.0). The model takes 22.05 kHz mono audio in windows of 43844 samples and answers, for every 256-sample frame,
 * how strongly each of the 88 piano pitches sounds (`note`) and starts (`onset`). The browser side (`src/io/audio/`) runs the
 * model; this file cuts the audio into windows, joins the answers, and turns them into notes in seconds. No DOM, no model.
 *
 * The note picking follows Basic Pitch's own (peaks of the onset curve, a note lasts while its frames stay lit, onsets also
 * inferred from jumps in the frames), without its second "melodia" pass that adds weak sustained notes: for a melody draft an
 * extra note costs the student more than a missing one (AX-0). AX-3 provisional.
 */

export const SAMPLE_RATE = 22050;
export const FFT_HOP = 256;
/** The samples one model window takes (two seconds less one hop). */
export const WINDOW_SAMPLES = 2 * SAMPLE_RATE - FFT_HOP;
/** Frames the model answers for one window. */
export const WINDOW_FRAMES = 2 * Math.floor(SAMPLE_RATE / FFT_HOP);
/** Frames of overlap between neighbouring windows; half of it is dropped at each edge of each window. */
export const OVERLAP_FRAMES = 30;
const HOP_SAMPLES = WINDOW_SAMPLES - OVERLAP_FRAMES * FFT_HOP;
const KEPT_FRAMES = WINDOW_FRAMES - OVERLAP_FRAMES;
/** The pitches of the model: the 88 keys of a piano, from MIDI 21. */
export const PITCHES = 88;
export const LOWEST_MIDI = 21;

/** The audio cut into the windows the model takes, in order; the audio starts after half the overlap of silence. */
export function windowAudio(samples: Float32Array): Float32Array[] {
  const padded = new Float32Array(samples.length + (OVERLAP_FRAMES * FFT_HOP) / 2);
  padded.set(samples, (OVERLAP_FRAMES * FFT_HOP) / 2);
  const windows: Float32Array[] = [];
  for (let start = 0; start < padded.length; start += HOP_SAMPLES) {
    const window = new Float32Array(WINDOW_SAMPLES);
    window.set(padded.subarray(start, start + WINDOW_SAMPLES));
    windows.push(window);
  }
  return windows;
}

/** Frames, one row of 88 pitch strengths each, row after row. */
export interface Posteriors {
  frames: number;
  data: Float32Array;
}

/**
 * The model's answers for the windows (each `WINDOW_FRAMES` rows of 88) as one run of frames: the frames at the edges of each
 * window are dropped, and the run is cut to the length of the audio.
 */
export function joinWindows(answers: readonly Float32Array[], audioSamples: number): Posteriors {
  const edge = OVERLAP_FRAMES / 2;
  const total = Math.floor((audioSamples * (SAMPLE_RATE / FFT_HOP)) / SAMPLE_RATE);
  const frames = Math.min(total, answers.length * KEPT_FRAMES);
  const data = new Float32Array(frames * PITCHES);
  for (let w = 0; w < answers.length; w++) {
    const kept = Math.min(KEPT_FRAMES, frames - w * KEPT_FRAMES);
    if (kept <= 0) break;
    data.set(answers[w]!.subarray(edge * PITCHES, (edge + kept) * PITCHES), w * KEPT_FRAMES * PITCHES);
  }
  return { frames, data };
}

/** The second at which a joined frame starts: each window's frames count from the window's own start. */
export function frameTime(frame: number): number {
  const window = Math.floor(frame / KEPT_FRAMES);
  return (window * HOP_SAMPLES + (frame - window * KEPT_FRAMES) * FFT_HOP) / SAMPLE_RATE;
}

export interface AudioNote {
  /** Seconds. */
  start: number;
  end: number;
  midi: number;
  /** The mean strength of the note's frames, 0 to 1. */
  strength: number;
}

export interface PickOptions {
  /** The lowest onset strength that starts a note. */
  onsetThreshold: number;
  /** A note lasts while its frames stay at or above this. */
  frameThreshold: number;
  /** Notes this many frames long or shorter are dropped. */
  minFrames: number;
  /** Only pitches from here to there are kept (MIDI numbers, inclusive). */
  lowMidi: number;
  highMidi: number;
}

/** AX-3 provisional: Basic Pitch's own defaults (0.5, 0.3, 11 frames), all 88 keys. */
export const PICK_DEFAULTS: Readonly<PickOptions> = { onsetThreshold: 0.5, frameThreshold: 0.3, minFrames: 11, lowMidi: 21, highMidi: 108 };

/** Frames below this many in a row after a note's last lit frame end it (Basic Pitch's `energy_tol`). */
const ENERGY_TOLERANCE = 11;

/** Onsets also inferred from the rise of the frames over one and two frames, scaled to the strongest predicted onset. */
function withInferredOnsets(onsets: Float32Array, frames: Float32Array, rows: number): Float32Array {
  const rise = new Float32Array(frames.length);
  let top = 0;
  for (let t = 2; t < rows; t++) {
    for (let p = 0; p < PITCHES; p++) {
      const here = frames[t * PITCHES + p]!;
      const d = Math.max(0, Math.min(here - frames[(t - 1) * PITCHES + p]!, here - frames[(t - 2) * PITCHES + p]!));
      rise[t * PITCHES + p] = d;
      if (d > top) top = d;
    }
  }
  let strongest = 0;
  for (const v of onsets) if (v > strongest) strongest = v;
  const out = new Float32Array(onsets.length);
  for (let i = 0; i < out.length; i++) out[i] = Math.max(onsets[i]!, top > 0 ? (strongest * rise[i]!) / top : 0);
  return out;
}

/**
 * The notes in the answers, in order of start. A note starts at a peak of a pitch's onset curve and lasts while that pitch's
 * frames stay lit; the neighbouring pitches' frames over it are cleared, so a wobble does not become a second note. Notes
 * are made from the end of the audio backwards, as Basic Pitch does, so a later note cuts the one before it at the same pitch.
 */
export function pickNotes(note: Posteriors, onset: Posteriors, options: Partial<PickOptions> = {}): AudioNote[] {
  const o = { ...PICK_DEFAULTS, ...options };
  const rows = Math.min(note.frames, onset.frames);
  const energy = note.data.slice(0, rows * PITCHES);
  const low = Math.max(0, o.lowMidi - LOWEST_MIDI);
  const high = Math.min(PITCHES - 1, o.highMidi - LOWEST_MIDI);
  const shown = (data: Float32Array): Float32Array => {
    const out = data.slice(0, rows * PITCHES);
    for (let t = 0; t < rows; t++) for (let p = 0; p < PITCHES; p++) if (p < low || p > high) out[t * PITCHES + p] = 0;
    return out;
  };
  const frames = shown(energy);
  const onsets = withInferredOnsets(shown(onset.data), frames, rows);
  const remaining = frames.slice();
  const found: AudioNote[] = [];
  const at = (t: number, p: number) => t * PITCHES + p;
  for (let t = rows - 2; t >= 1; t--) {
    for (let p = PITCHES - 1; p >= 0; p--) {
      const v = onsets[at(t, p)]!;
      if (v < o.onsetThreshold || !(v > onsets[at(t - 1, p)]! && v > onsets[at(t + 1, p)]!)) continue;
      let i = t + 1;
      let quiet = 0;
      while (i < rows - 1 && quiet < ENERGY_TOLERANCE) {
        quiet = remaining[at(i, p)]! < o.frameThreshold ? quiet + 1 : 0;
        i++;
      }
      i -= quiet;
      if (i - t <= o.minFrames) continue;
      for (let k = t; k < i; k++) {
        remaining[at(k, p)] = 0;
        if (p < PITCHES - 1) remaining[at(k, p + 1)] = 0;
        if (p > 0) remaining[at(k, p - 1)] = 0;
      }
      let sum = 0;
      for (let k = t; k < i; k++) sum += frames[at(k, p)]!;
      found.push({ start: frameTime(t), end: frameTime(i), midi: p + LOWEST_MIDI, strength: sum / (i - t) });
    }
  }
  return found.sort((a, b) => a.start - b.start || a.midi - b.midi);
}
