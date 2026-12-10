import { classifyWrongNote } from '../judge/classify';

/** The kinds of wrong key a player makes, as the judge names them (CLAUDE.md, music conventions). */
export type WrongKeyKind = 'wrong-octave' | 'neighbour-key' | 'wrong-letter';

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
