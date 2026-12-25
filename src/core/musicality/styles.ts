/**
 * What a style holds without resolving it (core_25 rule 10): the notes beside a chord's own that may stay, the notes beside
 * the key's own, and where its tunes may end. The jazz and blues ones are counted (docs/knowledge/theory/what-sounds-good.md); those of styles
 * nobody has counted rest on practice. Pure.
 */
import type { ChordSuffix } from '../backing/degree.ts';
import type { KeyMode } from '../editor/key.ts';

/** Chords that take the same colours. */
type Family = 'major' | 'dominant' | 'minor' | 'half' | 'diminished';

const FAMILIES: Readonly<Record<ChordSuffix, Family>> = {
  '': 'major', maj7: 'major', 6: 'major', '+': 'dominant', 7: 'dominant', m: 'minor', m7: 'minor', m6: 'minor', m7b5: 'half', dim: 'diminished', dim7: 'diminished',
};

export interface StyleRules {
  /** The style whose counted rates stand for this one (`content/bank/musicality-rates.json`). */
  readonly rates: string;
  /** Half steps over the root that may stay with no step after them, chord by chord; absent where only a chord's own notes may. */
  readonly colours?: Readonly<Partial<Record<Family, readonly number[]>>>;
  /** Half steps over the home note that belong to the style beside the key's own notes. */
  readonly own?: Readonly<Partial<Record<KeyMode, readonly number[]>>>;
  /** In a minor key's signature its tunes come to rest on the fourth or the fifth step as well: old modes written that way. */
  readonly restsOffHome?: boolean;
}

/**
 * Sixths, sevenths and ninths. The fourth over a major chord is none: 6 in 100 of a solo's notes, under 1 in 100 of those a
 * beat long. Over a minor one it is, in solos and in written tunes.
 */
const JAZZ = { major: [2, 9, 11], dominant: [2, 9], minor: [2, 5, 9, 10], half: [5, 8], diminished: [2, 5, 8, 11] } as const;
/** A minor chord at rest with its major seventh. */
const DARK = { ...JAZZ, minor: [2, 5, 9, 10, 11] } as const;

/** `AX-3 provisional:` tango, noir, manouche, bossa, choro, musette, chanson and flamenco are practice; no notes of theirs with chords were found to count. */
export const STYLES: Readonly<Record<string, StyleRules>> = {
  jazz: { rates: 'jazz', colours: JAZZ },
  // improvised: the fourth stays over a dominant as often as the ninth
  solo: { rates: 'solo', colours: { ...JAZZ, dominant: [2, 5, 9] } },
  cool: { rates: 'jazz', colours: JAZZ },
  bossa: { rates: 'jazz', colours: JAZZ },
  manouche: { rates: 'jazz', colours: DARK },
  noir: { rates: 'jazz', colours: DARK },
  tango: { rates: 'jazz', colours: { major: [9], dominant: [2, 9], minor: [2, 9, 10, 11] } },
  chanson: { rates: 'jazz', colours: { major: [2, 9], dominant: [2, 9], minor: [2, 9, 10] } },
  musette: { rates: 'jazz', colours: { major: [9], dominant: [2, 9], minor: [2, 9, 10] } },
  choro: { rates: 'ragtime', colours: { major: [9], dominant: [2, 9], minor: [2, 9, 10] } },
  ragtime: { rates: 'ragtime' },
  blues: { rates: 'blues', colours: { ...JAZZ, major: [2, 3, 9, 10], dominant: [2, 3, 5, 9] }, own: { major: [3, 6, 10], minor: [6] } },
  klezmer: { rates: 'klezmer', own: { major: [10], minor: [6] }, restsOffHome: true },
  flamenco: { rates: 'klezmer', restsOffHome: true },
};

/** A style's rules; for one with none of its own, those of the old books under its name. */
export const rulesOf = (style = 'book'): StyleRules => (Object.hasOwn(STYLES, style) ? STYLES[style]! : { rates: style });

/**
 * The colours of a chord, as half steps over its root. A dominant takes its flat ninth and flat thirteenth too where they are
 * notes of the key, as in a minor one, and a plain major chord its flat seventh, for a lead sheet writes G where G7 is played:
 * `inKey` tells it of half steps over the root.
 */
export function coloursOf(rules: StyleRules, suffix: ChordSuffix, inKey: (half: number) => boolean): readonly number[] {
  const family = FAMILIES[suffix];
  const own = rules.colours?.[family] ?? [];
  if (!rules.colours) return own;
  if (suffix === '') return [...own, ...[10].filter(inKey)];
  return family === 'dominant' ? [...own, ...[1, 8].filter(inKey)] : own;
}
