import { isWhiteKey } from '../chart/pitch';
import { classifyWrongNote } from '../judge/classify';

/** The kinds of wrong key a player makes, as the judge names them (CLAUDE.md, music conventions). */
export type WrongKeyKind = 'wrong-octave' | 'neighbour-key' | 'wrong-letter';

/**
 * Every kind of slip a wrong key comes from: the judge's three, and two misreadings of the staff, a note read a step (line for the
 * next space) or a third (line for the next line) away, which land on the white key one or two letters off.
 */
export type MistakeKind = WrongKeyKind | 'misread-step' | 'misread-skip';

export const MISTAKE_KINDS: readonly MistakeKind[] = ['neighbour-key', 'wrong-octave', 'wrong-letter', 'misread-step', 'misread-skip'];

/**
 * How young pupils go wrong when they read a new piece: 35 pupils of 6 to 13 in their second year, three easy pieces each
 * (Gudmundsdottir 2010, https://doi.org/10.1177/0255761409351342). A pupil made 12.14 wrong notes, struck 6.77 right notes
 * again while they looked for the next, and left out 1.03.
 */
export const PUPIL_MISTAKES = {
  /** Of the steps that go wrong, the share where the last right key is struck again in place of a wrong one. */
  repeated: 0.34,
  /** The share where the note is left out: only where the game goes on without it. */
  leftOut: 0.05,
  /** Of the wrong notes, the share the pupil puts right; after the others they play on, where the game does not wait. */
  putRight: 0.3,
  /** Of the wrong notes, the share on the side of the last note where the right one lies: the tune's shape is kept. */
  shapeKept: 0.76,
} as const;

/** The white key `letters` letters from `midi` (from the white key at or below a black one). */
function whiteKeyAway(midi: number, letters: number): number {
  let key = midi;
  while (!isWhiteKey(key)) key--;
  const direction = Math.sign(letters);
  for (let left = Math.abs(letters); left > 0; left--) {
    key += direction;
    while (!isWhiteKey(key)) key += direction;
  }
  return key;
}

/**
 * A key the player presses by mistake of `kind` for the awaited keys: never an awaited key, always on the keyboard, and
 * for the judge's kinds one it gives that reason; null when no such key lies near.
 */
export function mistakeKey(kind: MistakeKind, awaiting: readonly number[], attempt = 0, range: KeyRange = EZ220_RANGE): number | null {
  if (kind !== 'misread-step' && kind !== 'misread-skip') return wrongKey(kind, awaiting, attempt, range);
  const base = awaiting[0];
  if (base === undefined) return null;
  const letters = kind === 'misread-step' ? 1 : 2;
  const valid = [whiteKeyAway(base, letters), whiteKeyAway(base, -letters)].filter((m) => m >= range.low && m <= range.high && !awaiting.includes(m));
  return valid.length === 0 ? null : valid[attempt % valid.length]!;
}

/** The keys a player may press: the EZ-220's 61 by default (MIDI 36 to 96). */
export interface KeyRange {
  low: number;
  high: number;
}

export const EZ220_RANGE: KeyRange = { low: 36, high: 96 };

/**
 * A wrong key of `kind` for the awaited keys: really wrong (the judge gives it that reason) and on the keyboard, or null when
 * no such key lies near. `attempt` picks among the candidates, so repeated mistakes need not be the same key.
 */
export function wrongKey(kind: WrongKeyKind, awaiting: readonly number[], attempt = 0, range: KeyRange = EZ220_RANGE): number | null {
  const base = awaiting[0];
  if (base === undefined) return null;
  const candidates: Record<WrongKeyKind, number[]> = {
    'wrong-octave': [base + 12, base - 12, base + 24, base - 24],
    'neighbour-key': [base + 1, base - 1, base + 2, base - 2],
    'wrong-letter': [base + 7, base + 4, base - 5, base - 7, base + 9, base - 9],
  };
  const valid = candidates[kind].filter((m) => m >= range.low && m <= range.high && !awaiting.includes(m) && classifyWrongNote(m, awaiting).reason === kind);
  return valid.length === 0 ? null : valid[attempt % valid.length]!;
}
