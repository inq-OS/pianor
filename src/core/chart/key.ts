import { STEPS, type Step } from './pitch.ts';

/** Sharps in the order a key signature adds them (MusicXML fifths 1..7). */
const SHARP_ORDER: readonly Step[] = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
/** Flats in the order a key signature adds them (fifths -1..-7). */
const FLAT_ORDER: readonly Step[] = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];

export type Alter = -1 | 0 | 1;

/**
 * Which letters a key signature alters, by the MusicXML `fifths` count (-7 = seven flats, 7 = seven sharps).
 * The mode (major or minor) does not change the signature, so it is not an input.
 * Pure table lookup: docs/notation.md section 5.
 */
export function keyAlters(fifths: number): Record<Step, Alter> {
  if (!Number.isInteger(fifths) || fifths < -7 || fifths > 7) {
    throw new RangeError(`key fifths must be an integer from -7 to 7: ${fifths}`);
  }
  const out = Object.fromEntries(STEPS.map((step) => [step, 0])) as Record<Step, Alter>;
  const n = Math.abs(fifths);
  const order = fifths > 0 ? SHARP_ORDER : FLAT_ORDER;
  const alter: Alter = fifths > 0 ? 1 : -1;
  for (const step of order.slice(0, n)) out[step] = alter;
  return out;
}

/** An entry of a chart's key map: the key from `tick` on (core_09.AC56). */
export interface KeyEntry {
  tick: number;
  fifths: number;
}

/** The entry of `keyMap` in force at `tick`: the last one at or before it (the first when the tick comes before all). */
export function keyAt<T extends KeyEntry>(keyMap: readonly T[], tick: number): T {
  let found = keyMap[0]!;
  for (const entry of keyMap) if (entry.tick <= tick) found = entry;
  return found;
}

/** The modes by their colour, brightest first: how many flats the signature has more than the major's on the same home note. */
export const MODE_COLOURS = { lydian: -1, major: 0, mixolydian: 1, dorian: 2, minor: 3, phrygian: 4, locrian: 5 } as const;
export type ModeName = keyof typeof MODE_COLOURS;
/** The modes that are neither plain major nor plain minor, each with the one of the two that has its third. */
export const OLD_MODES = { lydian: 'major', mixolydian: 'major', dorian: 'minor', phrygian: 'minor', locrian: 'minor' } as const satisfies Partial<Record<ModeName, 'major' | 'minor'>>;
export type OldMode = keyof typeof OLD_MODES;
/** The degree that tells each old mode from the plain mode with its third, in letters over the home note. */
export const TELLING_DEGREE: Readonly<Record<OldMode, number>> = { lydian: 3, mixolydian: 6, dorian: 5, phrygian: 1, locrian: 4 };

/** A key: its signature, major or minor by its third, and the old mode it is in where it is neither of the two plain ones. */
export interface KeyName {
  readonly fifths: number;
  readonly mode: 'major' | 'minor';
  readonly colour?: OldMode | undefined;
}

/** The mode of a key by its one name. */
export const modeOf = (key: Pick<KeyName, 'mode' | 'colour'>): ModeName => key.colour ?? key.mode;

/** What a key says of a mode: `{ mode: 'minor', colour: 'dorian' }`, or `{ mode: 'minor' }` for the plain minor. */
export function inMode(name: ModeName): Pick<KeyName, 'mode' | 'colour'> {
  return name === 'major' || name === 'minor' ? { mode: name } : { mode: OLD_MODES[name], colour: name };
}

/** Whether two keys are the same: signature and mode. */
export const sameKey = (a: KeyName, b: KeyName): boolean => a.fifths === b.fifths && modeOf(a) === modeOf(b);

/** The signature the major on the key's home note has: the home note is this many fifths from C. */
const homeFifths = (key: KeyName): number => key.fifths + MODE_COLOURS[modeOf(key)];

/** The letter of a key's home note: F for one flat major, D for one flat minor, G for one flat Dorian. */
export const homeStep = (key: KeyName): Step => STEPS[(((homeFifths(key) * 4) % 7) + 7) % 7]!; // each fifth up is four letters up

/** The pitch class of a key's home note. */
export const homeClass = (key: KeyName): number => (((homeFifths(key) * 7) % 12) + 12) % 12;

/** The major or minor key on the same home note, for what knows only those two: D minor for D Dorian. A plain key is its own. */
export const plainKey = (key: KeyName): { fifths: number; mode: 'major' | 'minor' } => ({ fifths: homeFifths(key) - MODE_COLOURS[key.mode], mode: key.mode });

/** The letter of the home note of a plain major or minor key. */
export const tonicStep = (fifths: number, mode: 'major' | 'minor'): Step => homeStep({ fifths, mode });

export interface PrintableNote {
  step: Step;
  octave: number;
  alter: number;
  tick: number;
  /** Bar number; when it changes between consecutive notes the bar line forgets accidentals. Absent: one bar. */
  bar?: number;
  /** The note is tied to the next note of the same pitch: that note carries this accidental across a bar line (core_09.AC11). */
  tieNext?: boolean;
}

/**
 * Which accidental to print for each note of one staff, in time order (docs/notation.md section 4).
 * A number (-2..2, 0 = natural) is printed; null prints nothing because the signature or an earlier
 * accidental on the same pitch (step and octave) in the same bar already gives that alter. The key is one `fifths` for
 * the whole staff, or a key map whose entry at each note's tick gives its signature (core_09.AC56).
 */
export function printedAccidentals(notes: readonly PrintableNote[], keyOrMap: number | readonly KeyEntry[]): (number | null)[] {
  const keyMap = typeof keyOrMap === 'number' ? [{ tick: 0, fifths: keyOrMap }] : keyOrMap;
  const signatures = new Map(keyMap.map((entry) => [entry.fifths, keyAlters(entry.fifths)]));
  let seen = new Map<string, number>();
  /** Pitches whose latest note is tied on: their accidental holds across the bar line into the tied-to note. */
  const tiedOut = new Set<string>();
  /** Pitches a tie carried an accidental to in this bar: it is the tied note's alone, so the next note there prints its own. */
  let carriedIn = new Set<string>();
  let bar: number | undefined;
  return notes.map((note, i) => {
    const key = `${note.step}${note.octave}`;
    if (i > 0 && note.bar !== bar) {
      const carried = new Map<string, number>();
      for (const k of tiedOut) if (seen.has(k)) carried.set(k, seen.get(k)!);
      seen = carried;
      carriedIn = new Set(carried.keys());
    }
    bar = note.bar;
    const current = seen.get(key) ?? signatures.get(keyAt(keyMap, note.tick).fifths)![note.step];
    const tiedTo = tiedOut.has(key);
    if (note.tieNext) tiedOut.add(key);
    else tiedOut.delete(key);
    // the first note after a tied one starts from the signature again
    const again = !tiedTo && carriedIn.delete(key) && note.alter !== signatures.get(keyAt(keyMap, note.tick).fifths)![note.step];
    if (note.alter === current && !again) return null;
    seen.set(key, note.alter);
    return note.alter;
  });
}

/**
 * `printed` with the signs a beginner forgets put in (ft_1_39.AC9): a chord's own sharp or flat though the bar has it already,
 * and the sign of a note that stood otherwise at its last place in the bar before, a natural too. No sign says anything new.
 */
export function remindedAccidentals(notes: readonly PrintableNote[], printed: readonly (number | null)[], keyMap: readonly KeyEntry[]): (number | null)[] {
  const pitch = (note: PrintableNote) => `${note.step}${note.octave}`;
  return notes.map((note, i) => {
    if (printed[i] !== null) return printed[i]!;
    const inChord = notes.some((other, j) => j !== i && other.tick === note.tick);
    const first = !notes.slice(0, i).some((other) => pitch(other) === pitch(note) && other.bar === note.bar);
    const before = first ? notes.filter((other) => pitch(other) === pitch(note) && other.bar === (note.bar ?? 0) - 1).at(-1) : undefined;
    const again = inChord && note.alter !== keyAlters(keyAt(keyMap, note.tick).fifths)[note.step];
    return again || (before !== undefined && before.alter !== note.alter) ? note.alter : null;
  });
}
