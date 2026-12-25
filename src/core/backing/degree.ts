/**
 * A chord written by its place in the key (ft_1_81): `V7`, `ii`, `bVII`, `iiø7`. A backing track holds these, so another key
 * moves every chord at once and each is spelled as that key writes it. Pure.
 */
import { spellingToMidi, pitchClass, type Spelling } from '../chart/pitch.ts';
import { plainKey, type OldMode } from '../chart/key.ts';
import type { KeyMode } from '../editor/key.ts';
import { scaleSpellings } from '../trainer/scaleChart.ts';

/** The chord kinds a backing plays, by their suffix after a root's name (`content/trainer/chords.json`), as half steps over the root. */
export const CHORD_TONES = {
  '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9],
  dim: [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], '+': [0, 4, 8],
} as const satisfies Record<string, readonly number[]>;
export type ChordSuffix = `${keyof typeof CHORD_TONES}`;

/** Major or minor; an old mode a chart's key names (`colour`) is read as the one of the two on its home note. */
export interface BackingKey {
  readonly fifths: number;
  readonly mode: KeyMode;
  readonly colour?: OldMode | undefined;
}

/** The steps of the key's scale from its home note. */
const scaleOf = (key: BackingKey) => {
  const { fifths, mode } = plainKey(key);
  return scaleSpellings(fifths, mode);
};

export interface DegreeChord {
  /** The step of the key's own scale the root stands on, 1 for the home note to 7 (the natural minor's in a minor key). */
  readonly degree: number;
  /** The half step the root is moved from that scale note: -1, 0 or 1. */
  readonly alter: number;
  readonly suffix: ChordSuffix;
}

/** A chord in a key: its root as the key spells it and its notes' pitch classes, root first. */
export interface KeyedChord {
  readonly root: Pick<Spelling, 'step' | 'alter'>;
  readonly suffix: ChordSuffix;
  readonly tones: readonly number[];
}

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] as const;
/** What stands after a small numeral (a minor third over the root) and after a capital one, for each chord kind. */
const SMALL: Readonly<Partial<Record<ChordSuffix, string>>> = { m: '', m7: '7', m6: '6', dim: '°', dim7: '°7', m7b5: 'ø7' };
const CAPITAL: Readonly<Partial<Record<ChordSuffix, string>>> = { '': '', 7: '7', maj7: 'maj7', 6: '6', '+': '+' };

export function numeralOf(chord: DegreeChord): string {
  const sign = chord.alter < 0 ? 'b' : chord.alter > 0 ? '#' : '';
  const numeral = NUMERALS[chord.degree - 1]!;
  const small = SMALL[chord.suffix];
  return sign + (small === undefined ? numeral + CAPITAL[chord.suffix]! : numeral.toLowerCase() + small);
}

const suffixOf = (table: Readonly<Partial<Record<ChordSuffix, string>>>, sign: string) =>
  (Object.keys(table) as ChordSuffix[]).find((k) => table[k] === sign);

/** The chord a numeral names, or null when it names none. */
export function parseNumeral(text: string): DegreeChord | null {
  const found = /^([b#]?)([IV]+|[iv]+)(.*)$/.exec(text);
  if (!found) return null;
  const [, sign, numeral, rest] = found as unknown as [string, string, string, string];
  const degree = (NUMERALS as readonly string[]).indexOf(numeral.toUpperCase()) + 1;
  const suffix = suffixOf(numeral === numeral.toUpperCase() ? CAPITAL : SMALL, rest);
  return degree === 0 || suffix === undefined ? null : { degree, alter: sign === 'b' ? -1 : sign === '#' ? 1 : 0, suffix };
}

export function chordInKey(key: BackingKey, chord: DegreeChord): KeyedChord {
  const home = scaleOf(key)[chord.degree - 1]!;
  const root = { step: home.step, alter: home.alter + chord.alter };
  const pc = pitchClass(spellingToMidi({ ...root, octave: 4 }));
  return { root, suffix: chord.suffix, tones: CHORD_TONES[chord.suffix].map((t) => pitchClass(pc + t)) };
}

/** The place in the key of a chord known by its root's pitch class, on the scale's own note where one has it. */
export function degreeIn(key: BackingKey, root: number, suffix: ChordSuffix): DegreeChord {
  const scale = scaleOf(key).slice(0, NUMERALS.length).map((s) => pitchClass(spellingToMidi(s)));
  const own = scale.indexOf(pitchClass(root));
  if (own >= 0) return { degree: own + 1, alter: 0, suffix };
  // off the scale: the raised seventh and fourth lead up, every other root is the note above, lowered
  const raised = scale.findIndex((pc) => pitchClass(pc + 1) === pitchClass(root));
  if (raised === 6 || raised === 3) return { degree: raised + 1, alter: 1, suffix };
  return { degree: scale.findIndex((pc) => pitchClass(pc - 1) === pitchClass(root)) + 1, alter: -1, suffix };
}

/** The key's own chord on each step, plain and with its seventh; a minor key's fifth is the major chord songs lead home with. */
const OWN: Readonly<Record<KeyMode, { plain: readonly ChordSuffix[]; seventh: readonly ChordSuffix[] }>> = {
  major: { plain: ['', 'm', 'm', '', '', 'm', 'dim'], seventh: ['maj7', 'm7', 'm7', 'maj7', '7', 'm7', 'm7b5'] },
  minor: { plain: ['m', 'dim', '', 'm', '', '', ''], seventh: ['m7', 'm7b5', 'maj7', 'm7', '7', 'maj7', '7'] },
};
/** The steps that lie a half step lower in a minor key. */
const LOWERED: readonly number[] = [3, 6, 7];

/**
 * `AX-3 provisional:` the chords from outside the key songs use most: those borrowed, most of them from the key's other mode
 * on the same home note, then the ones that pass or lead (a sixth on home, chords in minor thirds and raised fifths between two steps, sevenths a half step over their goal).
 */
const OUTSIDE: Readonly<Record<KeyMode, { borrowed: readonly string[]; passing: readonly string[] }>> = {
  major: { borrowed: ['iv', 'iv6', 'bIII', 'bVI', 'bVII', 'bVII7', 'iiø7'], passing: ['I6', 'V+', '#i°7', '#ii°7', '#iv°7', 'bII7', 'bVI7'] },
  minor: { borrowed: ['I', 'ii', 'ii7', 'IV', 'v', 'v7', 'bII'], passing: ['i6', 'iv6', 'V+', '#iv°7', '#vii°7', 'bII7', 'III+'] },
};

/** The chords to choose from in a key, a row of seven each: its own, its own with a seventh, a dominant seventh on every step, the borrowed ones and the passing ones. */
export function chordChoices(mode: KeyMode): DegreeChord[][] {
  const row = (suffixes: readonly ChordSuffix[]) => suffixes.map((suffix, i): DegreeChord => ({ degree: i + 1, alter: 0, suffix }));
  const { borrowed, passing } = OUTSIDE[mode];
  return [row(OWN[mode].plain), row(OWN[mode].seventh), row(NUMERALS.map(() => '7' as const)), ...[borrowed, passing].map((numerals) => numerals.map((n) => parseNumeral(n)!))];
}

/** The chord that does in a key of the other mode what this one does in its own: I IV V7 of a major key is i iv V7 of a minor one. */
export function inOtherMode(chord: DegreeChord, to: KeyMode): DegreeChord {
  const { degree, alter, suffix } = chord;
  if (alter !== 0) {
    // the major key's lowered step is the minor key's own, and the minor key's raised one the major key's own
    const own = LOWERED.includes(degree) && alter === (to === 'minor' ? -1 : 1);
    return own ? { degree, alter: 0, suffix } : chord;
  }
  if (to === 'major' && suffix === '+' && LOWERED.includes(degree)) return { degree, alter: -1, suffix };
  const from = OWN[to === 'minor' ? 'major' : 'minor'];
  const home = degree === 1 || degree === 4;
  if (home && (suffix === '6' || suffix === 'm6')) return { degree, alter, suffix: to === 'minor' ? 'm6' : '6' };
  if (degree === 5 && (suffix === 'm' || suffix === 'm7')) return { degree, alter, suffix: suffix === 'm' ? '' : '7' };
  if (suffix === from.plain[degree - 1]) return { degree, alter, suffix: OWN[to].plain[degree - 1]! };
  // the blues's sevenths on home and on the fourth step
  if (suffix === from.seventh[degree - 1] || (home && suffix === '7')) return { degree, alter, suffix: OWN[to].seventh[degree - 1]! };
  return chord;
}
