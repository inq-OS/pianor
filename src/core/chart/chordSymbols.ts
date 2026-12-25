import type { Direction } from './directions.ts';
import type { Chart } from './schema.ts';
import type { Step } from './pitch.ts';
import { noteLabel, type NoteNaming } from '../text/noteName.ts';

/**
 * Chord symbols over a melody, as a lead sheet prints them (core_09.AC104): directions of the kind `chord` whose `text` is the
 * chord's name (`Am7`, `C/E`, `Bb`), in English letters whatever the player reads. The student plays what they like of it, so
 * the judge awaits nothing for them.
 */
export const isChordSymbol = (d: Pick<Direction, 'kind'>): boolean => d.kind === 'chord';

/** No chord: the hand that plays the chords is silent until the next symbol. */
export const NO_CHORD = 'N.C.';

/** What may stand after the root, longest first where one begins another, with the other ways books write each. */
const SUFFIXES: Readonly<Record<string, readonly string[]>> = {
  '': ['maj', 'M'], m: ['min', 'mi', '-'], 7: ['dom7'], maj7: ['M7', 'ma7', 'Maj7', 'Δ', 'Δ7'], m7: ['min7', 'mi7', '-7'], 6: ['maj6', 'M6'], m6: ['min6', '-6'],
  dim: ['o', '°'], dim7: ['o7', '°7'], m7b5: ['ø', 'ø7', 'min7b5', '-7b5'], '+': ['aug', '+5'], '7+': ['aug7', '+7', '7#5'], sus4: ['sus'], sus2: [], '7sus4': ['7sus'], 5: [],
  9: [], maj9: ['M9'], m9: ['min9', '-9'], add9: ['add2'], mmaj7: ['mM7', 'minmaj7', 'm(maj7)'], '7b9': ['7(b9)'], '7#9': ['7(#9)'], 11: [], m11: ['min11'], 13: [], m13: [], '6/9': ['69'],
};
const SUFFIX_OF = new Map(Object.entries(SUFFIXES).flatMap(([suffix, others]) => [suffix, ...others].map((s) => [s, suffix] as const)));
/** The suffixes the game prints, for a message. */
export const CHORD_SUFFIXES = Object.keys(SUFFIXES).filter(Boolean);

const ALTERS: Readonly<Record<string, number>> = { b: -1, '♭': -1, '#': 1, '♯': 1, '': 0 };
const NAME = /^([A-G])([b#♭♯]?)(.*?)(?:\/([A-G])([b#♭♯]?))?$/;

interface ChordName {
  root: { step: Step; alter: number };
  suffix: string;
  bass?: { step: Step; alter: number };
}

/** A chord's name taken apart, or undefined where it is none the game prints. */
function partsOf(text: string): ChordName | undefined {
  const [, step, sign, rest, bass, bassSign] = NAME.exec(text) ?? [], suffix = SUFFIX_OF.get((rest ?? '').replaceAll('♭', 'b').replaceAll('♯', '#'));
  if (step === undefined || suffix === undefined) return undefined;
  return { root: { step: step as Step, alter: ALTERS[sign!]! }, suffix, ...(bass ? { bass: { step: bass as Step, alter: ALTERS[bassSign!]! } } : {}) };
}

const letterOf = ({ step, alter }: ChordName['root']) => step + (alter < 0 ? 'b' : alter > 0 ? '#' : '');

/** A chord's name as the chart keeps it (`Amin7` is `Am7`), or undefined where it is none. */
export function chordNameOf(written: string): string | undefined {
  const text = written.trim();
  if (/^(n\.?c\.?|no chord)$/i.test(text)) return NO_CHORD;
  const name = partsOf(text);
  return name && `${letterOf(name.root)}${name.suffix}${name.bass ? `/${letterOf(name.bass)}` : ''}`;
}

/** A chord's name in the letters the player reads, with printed signs. */
export function chordNameText(name: string, naming: NoteNaming): string {
  const parts = partsOf(name);
  if (!parts) return name;
  const label = (at: ChordName['root']) => noteLabel({ ...at, octave: 4 }, naming).replace('b', '♭').replace('#', '♯');
  return `${label(parts.root)}${parts.suffix.replace('b', '♭').replace('#', '♯').replace('dim', '°')}${parts.bass ? `/${label(parts.bass)}` : ''}`;
}

/** The chord symbols of a chart in time order, one at a place though both staves write it. */
export function chordSymbols(chart: Pick<Chart, 'directions'>): { tick: number; name: string }[] {
  const at = new Map<number, string>();
  for (const d of chart.directions ?? []) if (isChordSymbol(d) && !at.has(d.startTick)) at.set(d.startTick, d.text!);
  return [...at].map(([tick, name]) => ({ tick, name })).sort((a, b) => a.tick - b.tick);
}

/** The directions of the piece without its chord symbols, for a tune moved to another key, whose chords would be wrong. */
export const withoutChordSymbols = <D extends Pick<Direction, 'kind'>>(directions: readonly D[]): D[] => directions.filter((d) => !isChordSymbol(d));

/** A chart without its chord symbols. */
export function chartWithoutSymbols<C extends Pick<Chart, 'directions'>>(chart: C): C {
  const { directions, ...rest } = chart, kept = withoutChordSymbols(directions ?? []);
  return { ...rest, ...(kept.length > 0 ? { directions: kept } : {}) } as C;
}

/** The symbol in force at the start of a stretch that begins inside a chord, so a section says which chord it starts in. */
export function chordInForce(directions: readonly Direction[], from: number): Direction[] {
  const symbols = directions.filter((d) => isChordSymbol(d) && d.startTick <= from), last = symbols.sort((a, b) => a.startTick - b.startTick).at(-1);
  return last && last.startTick < from ? [{ ...last, startTick: from, endTick: from }] : [];
}
