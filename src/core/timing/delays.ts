/**
 * The delay tests' numbers (ft_Y_27): one test's result from its repeats, what the three microphone tests add up to, and the
 * results kept on this device. Pure.
 *
 * The three microphone tests, each a sum of delays (song clock; the microphone's own delay and the room cancel out below):
 * - speakers: a click scheduled on the speakers, heard by the microphone = audio out + room + microphone in;
 * - keyboardOut: a note sent to the keyboard, heard = MIDI out + the keyboard's sound + room + microphone in;
 * - keyIn: a key pressed, its MIDI time minus when the microphone heard the keyboard sound it = MIDI in − the keyboard's
 *   sound − room − microphone in. The press's own time cancels, so the player's timing is not in it.
 * Then keyboardOut − speakers = how much later the keyboard sounds than the speakers; keyboardOut + keyIn = MIDI there and
 * back; speakers + keyIn = audio out + MIDI in − the keyboard's sound: the delay a player perfectly on the click is judged
 * late by (low by the keyboard's own key-to-sound time, which no test here can see).
 */
import { z } from 'zod';
import { median } from '../median';
import { spread } from './logFile';

export const DELAY_KINDS = ['speakers', 'keyboardOut', 'keyIn', 'metronome', 'metronomeHeard', 'keyboardVsSpeakers'] as const;
export type DelayKind = (typeof DELAY_KINDS)[number];

/** One test's result: the median of its repeats, their spread, and how many of how many tries gave a value. */
export interface Measurement {
  valueMs: number;
  spreadMs: number | null;
  found: number;
  tried: number;
}

/** The share of tries that must give a value for a result to stand. `AX-3 provisional:` TODO(R2) in ft_Y_27. */
export const MIN_FOUND_SHARE = 0.6;

/** A result from each try's value (null where nothing was heard), or null when too few tries gave one. */
export function measure(values: readonly (number | null)[]): Measurement | null {
  const found = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (found.length === 0 || found.length < MIN_FOUND_SHARE * values.length) return null;
  return { valueMs: median(found)!, spreadMs: spread(found), found: found.length, tried: values.length };
}

export interface DerivedDelays {
  keyboardAfterSpeakersMs: number | null;
  midiRoundTripMs: number | null;
  judgedLateByMs: number | null;
}

export function deriveDelays(m: Partial<Record<'speakers' | 'keyboardOut' | 'keyIn', number>>): DerivedDelays {
  const { speakers, keyboardOut, keyIn } = m;
  return {
    keyboardAfterSpeakersMs: keyboardOut !== undefined && speakers !== undefined ? keyboardOut - speakers : null,
    midiRoundTripMs: keyboardOut !== undefined && keyIn !== undefined ? keyboardOut + keyIn : null,
    judgedLateByMs: speakers !== undefined && keyIn !== undefined ? speakers + keyIn : null,
  };
}

/** A result kept on this device. */
export interface DelayRun {
  kind: DelayKind;
  valueMs: number;
  spreadMs: number | null;
  found: number;
  tried: number;
  /** Wall-clock time, ms since the epoch. */
  at: number;
}

/** Results kept, newest last. */
export const KEPT_RUNS = 50;

/** Version of the stored results; a change needs a migration step here. */
export const DELAY_RUNS_SCHEMA_VERSION = 1;

/** Not under `pianor/`, so profile saves and their move never touch it. */
export const DELAY_RUNS_KEY = 'pianor-admin/timing-runs';

const runSchema = z.object({
  kind: z.enum(DELAY_KINDS), valueMs: z.number(), spreadMs: z.number().nullable(), found: z.number(), tried: z.number(), at: z.number(),
});
const storedRuns = z.object({ schemaVersion: z.literal(DELAY_RUNS_SCHEMA_VERSION), runs: z.array(z.unknown()) });

export function serializeDelayRuns(runs: readonly DelayRun[]): string {
  return JSON.stringify({ schemaVersion: DELAY_RUNS_SCHEMA_VERSION, runs: runs.slice(-KEPT_RUNS) });
}

/** The stored results; a broken record or another version reads as none, and a broken run alone is dropped. */
export function parseDelayRuns(text: string | null): DelayRun[] {
  if (text === null) return [];
  try {
    const stored = storedRuns.safeParse(JSON.parse(text));
    if (!stored.success) return [];
    return stored.data.runs.flatMap((r) => {
      const run = runSchema.safeParse(r);
      return run.success ? [run.data] : [];
    });
  } catch {
    return [];
  }
}

/** The newest result of each kind. */
export function latestRuns(runs: readonly DelayRun[]): Partial<Record<DelayKind, DelayRun>> {
  const out: Partial<Record<DelayKind, DelayRun>> = {};
  for (const run of runs) if (!out[run.kind] || out[run.kind]!.at <= run.at) out[run.kind] = run;
  return out;
}

/**
 * The offset the judge could take off every press in Tempo mode (core_01 slice d), proposed and never applied by itself:
 * the newest microphone results (speakers + keyIn), else the newest metronome match, else none.
 */
export function proposedOffset(runs: readonly DelayRun[]): { ms: number; from: 'microphone' | 'metronome' } | null {
  const latest = latestRuns(runs);
  if (latest.speakers && latest.keyIn) return { ms: latest.speakers.valueMs + latest.keyIn.valueMs, from: 'microphone' };
  if (latest.metronome) return { ms: latest.metronome.valueMs, from: 'metronome' };
  return null;
}

/** A nudged match (the metronome or the keyboard against the speakers) and its check after a random shift. */
export interface MatchResult {
  valueMs: number;
  /** How far the two alignments lie apart: the check passes within `MATCH_AGREE_MS`. */
  disagreementMs: number;
  agrees: boolean;
}

/** Two alignments of one match agree within this (ms). `AX-3 provisional:` TODO(R2) in ft_Y_27. */
export const MATCH_AGREE_MS = 10;

export function matchResult(first: number, check: number): MatchResult {
  const disagreementMs = Math.abs(first - check);
  return { valueMs: (first + check) / 2, disagreementMs, agrees: disagreementMs <= MATCH_AGREE_MS };
}
