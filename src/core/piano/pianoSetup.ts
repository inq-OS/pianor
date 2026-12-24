/**
 * What a player taught the game about a MIDI piano (ft_1_89): its keys, how it lights them, and where the game's notes and
 * click sound on it. Kept per piano on this computer, outside every player's save. Pure: the storage is in `src/io/midi`.
 */
import { z } from 'zod';
import { pitchClass } from '../chart/pitch';

export const PIANO_SETUPS_SCHEMA_VERSION = 1;
export const PIANO_SETUPS_KEY = 'pianor-admin/pianos';

const midiKey = z.number().int().min(0).max(127);
const channel = z.number().int().min(0).max(15);
/** General MIDI's drums (0-based): never tried for lights or notes. */
export const DRUMS = 9;

const setupSchema = z.object({
  /** The lowest and the highest key, as the piano sends them. */
  low: midiKey,
  high: midiKey,
  /** A note-on on this channel (0-based) at this velocity lights a key; null: it lights none. */
  light: z.object({ channel, velocity: z.number().int().min(1).max(127) }).nullable(),
  /** The channel (0-based) the game's notes sound on; null: they sound from the computer. */
  sound: z.object({ channel }).nullable(),
  /** The metronome's click sounds on its drums. */
  drums: z.boolean(),
  /** How late its keys come against the click, from the tap test, and where that click sounded; null: not measured. */
  delay: z.object({ click: z.enum(['piano', 'computer']), lateMs: z.number().int().min(-200).max(400) }).nullable().default(null),
}).refine((s) => s.low < s.high && s.light?.channel !== DRUMS && (s.light === null || s.light.channel !== s.sound?.channel));

export type PianoSetup = z.infer<typeof setupSchema>;

/** Every piano set up on this computer, by `pianoKey`. */
export interface PianoSetups {
  readonly pianos: Readonly<Record<string, PianoSetup>>;
}

export const NO_PIANOS: PianoSetups = { pianos: {} };

/** A port's name as its maker wrote it: Windows puts "2- " before the name of a device plugged into another socket. */
export const plainPortName = (name: string): string => name.trim().replace(/^\d+- ?/, '');

/**
 * What a piano is remembered by: its maker and port name. Two pianos of one maker may share a name (every Casio is "CASIO USB-MIDI").
 */
export function pianoKey(port: { name: string; manufacturer: string }): string {
  return `${port.manufacturer.trim()}|${plainPortName(port.name)}`.toLowerCase();
}

export function serializePianoSetups(setups: PianoSetups): string {
  return JSON.stringify({ schemaVersion: PIANO_SETUPS_SCHEMA_VERSION, ...setups });
}

/** The stored record; a broken or unknown one reads as empty, and a broken piano alone is left out. Never throws. */
export function parsePianoSetups(raw: string | null): PianoSetups {
  if (raw === null) return NO_PIANOS;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return NO_PIANOS;
  }
  const record = z.object({
    schemaVersion: z.literal(PIANO_SETUPS_SCHEMA_VERSION), pianos: z.record(z.string(), z.unknown()),
  }).safeParse(value);
  if (!record.success) return NO_PIANOS;
  const pianos: Record<string, PianoSetup> = {};
  for (const [key, one] of Object.entries(record.data.pianos)) {
    const setup = setupSchema.safeParse(one);
    if (setup.success) pianos[key] = setup.data;
  }
  return { pianos };
}

export function withPiano(setups: PianoSetups, key: string, setup: PianoSetup): PianoSetups {
  return { pianos: { ...setups.pianos, [key]: setup } };
}

/** The usual sizes of a keyboard (keys, black and white), each with the notes (0 is C) its lowest key may be. */
const SIZES: Readonly<Record<number, readonly number[]>> = {
  25: [0], 32: [5], 37: [0, 5], 44: [5], 49: [0], 54: [0], 61: [0], 73: [4, 0, 5], 76: [4], 88: [9],
};
/** The lowest key of the sizes that stand at one place; smaller keyboards have octave buttons and stand anywhere. */
const LOWEST: Readonly<Record<number, readonly number[]>> = { 61: [36], 76: [28], 88: [21] };

/**
 * What the two end keys say. `odd`: no keyboard has this many keys, so an end key was probably missed. `shift`: how many
 * semitones the piano's own transpose or octave button moves its notes (0: none, or not to be told).
 */
export function readEnds(low: number, high: number): { keys: number; odd: boolean; shift: number } {
  const keys = high - low + 1;
  const starts = SIZES[keys];
  if (!starts) return { keys, odd: true, shift: 0 };
  const lowest = LOWEST[keys];
  const offs = lowest ? lowest.map((l) => low - l) : starts.map((s) => ((pitchClass(low) - s + 18) % 12) - 6);
  const shift = offs.reduce((best, off) => (Math.abs(off) < Math.abs(best) ? off : best));
  return { keys, odd: false, shift };
}
