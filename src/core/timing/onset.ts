/**
 * Where a sound starts in a microphone recording (ft_Y_27 rule 5): for the automatic delay tests, which know roughly when a
 * sound will come and need its start to well under a millisecond. Pure: samples in, a time out.
 *
 * The quiet before the search window sets the noise floor (its RMS). The first sample in the window louder than `rise` times
 * that floor (and than `minLevel`) is the sound; the start is then moved back over the samples just before it that already
 * stand above `edge` times the floor, the first edge of the wave.
 */

/** `AX-3 provisional:` TODO(R2) in ft_Y_27: settle on the maintainer's recordings. */
export const ONSET_RULES = {
  /** The sound must be this many times the noise floor's RMS. */
  rise: 8,
  /** And at least this loud (full scale 1), so a silent room's floor of almost nothing does not trip on a breath. */
  minLevel: 0.01,
  /** The start is moved back over samples above this many times the floor... */
  edge: 3,
  /** ...at most this far (ms). */
  backMs: 5,
} as const;

/** A stretch of recording: its samples and the song time of the first one. */
export interface Recording {
  samples: Float32Array;
  sampleRate: number;
  startMs: number;
}

export interface OnsetWindow {
  /** Where the quiet is read (ms, song clock). */
  noiseFromMs: number;
  noiseToMs: number;
  /** Where the sound is searched (ms, song clock). */
  fromMs: number;
  toMs: number;
}

const index = (rec: Recording, ms: number) => Math.round(((ms - rec.startMs) * rec.sampleRate) / 1000);
const clampIndex = (rec: Recording, i: number) => Math.min(rec.samples.length, Math.max(0, i));

/** RMS of the samples between two song times, or null when the recording has none there. */
export function rmsBetween(rec: Recording, fromMs: number, toMs: number): number | null {
  const a = clampIndex(rec, index(rec, fromMs));
  const b = clampIndex(rec, index(rec, toMs));
  if (b <= a) return null;
  let sum = 0;
  for (let i = a; i < b; i++) sum += rec.samples[i]! ** 2;
  return Math.sqrt(sum / (b - a));
}

/** Song time where the sound starts, or null when nothing rises above the floor in the window. */
export function findOnset(rec: Recording, window: OnsetWindow, rules: typeof ONSET_RULES = ONSET_RULES): number | null {
  const floor = rmsBetween(rec, window.noiseFromMs, window.noiseToMs);
  if (floor === null) return null;
  const level = Math.max(rules.rise * floor, rules.minLevel);
  const from = clampIndex(rec, index(rec, window.fromMs));
  const to = clampIndex(rec, index(rec, window.toMs));
  for (let i = from; i < to; i++) {
    if (Math.abs(rec.samples[i]!) < level) continue;
    const back = Math.max(from, i - Math.round((rules.backMs * rec.sampleRate) / 1000));
    const edge = rules.edge * floor;
    let start = i;
    for (let j = i - 1; j >= back; j--) if (Math.abs(rec.samples[j]!) > edge) start = j;
    return rec.startMs + (start * 1000) / rec.sampleRate;
  }
  return null;
}

/** Every sound start in a recording (a metronome heard through the microphone), at least `minGapMs` apart. */
export function findOnsets(rec: Recording, minGapMs: number, rules: typeof ONSET_RULES = ONSET_RULES): number[] {
  // the noise floor: the quietest fifth of 5 ms blocks
  const block = Math.max(1, Math.round(rec.sampleRate / 200));
  const levels: number[] = [];
  for (let i = 0; i + block <= rec.samples.length; i += block) {
    let sum = 0;
    for (let j = i; j < i + block; j++) sum += rec.samples[j]! ** 2;
    levels.push(Math.sqrt(sum / block));
  }
  if (levels.length === 0) return [];
  levels.sort((a, b) => a - b);
  const floor = levels[Math.floor(levels.length / 5)]!;
  const level = Math.max(rules.rise * floor, rules.minLevel);
  const edge = rules.edge * floor;
  const back = Math.round((rules.backMs * rec.sampleRate) / 1000);
  const gap = Math.round((minGapMs * rec.sampleRate) / 1000);
  const out: number[] = [];
  let i = 0;
  while (i < rec.samples.length) {
    if (Math.abs(rec.samples[i]!) < level) {
      i++;
      continue;
    }
    let start = i;
    for (let j = i - 1; j >= Math.max(0, i - back); j--) if (Math.abs(rec.samples[j]!) > edge) start = j;
    out.push(rec.startMs + (start * 1000) / rec.sampleRate);
    i += gap;
  }
  return out;
}
