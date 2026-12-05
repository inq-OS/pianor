/**
 * Where the lessons desk's stage draws a step (ft_1_43 rule 3): the notes of a staff block on a treble staff, and the
 * keyboard with the keys block's keys lit, in the stage's own units (a 320 by 180 picture, as the lesson screen's layout
 * cells). A click on the staff is read back as the natural note at that line or space. Pure: no DOM.
 * `AX-3 provisional:` a plain treble staff of its own; the core's staff layout (`src/core/layout/`) takes over when the stage
 * also draws marks (ft_1_44) and the bass clef. TODO(R3) in ft_1_43.
 */
import { isBlackKey, midiToSpelling } from '../core/chart/pitch';
import { DEFAULT_RANGE } from '../core/layout/fingerMarks';

export const STAGE = { width: 320, height: 180 } as const;
/** The staff: its top line, the room between lines, where the notes start and how far apart they stand. */
export const STAFF = { top: 52, gap: 8, left: 40, right: 300, firstNote: 92, step: 24 } as const;
/** The keyboard's place on the stage, under the staff. */
export const KEYS = { x: 20, y: 120, w: 280 } as const;
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
const NATURAL = [0, 2, 4, 5, 7, 9, 11] as const;
/** E4, the treble staff's bottom line, as a count of letters from C-1. */
const BOTTOM_LINE = 5 * 7 + 2;
const bottomY = STAFF.top + 4 * STAFF.gap;

const diatonic = (midi: number) => {
  const s = midiToSpelling(midi);
  return (s.octave + 1) * 7 + LETTERS.indexOf(s.step as (typeof LETTERS)[number]);
};

export interface StagedNote { midi: number; x: number; y: number; sharp: boolean; ledgers: number[] }

/** The notes of a staff block, left to right in the order they were placed, each with its ledger lines; a long row closes up to stay on the staff. */
export function stagedNotes(notes: readonly number[]): StagedNote[] {
  const step = Math.min(STAFF.step, (STAFF.right - 8 - STAFF.firstNote) / Math.max(1, notes.length - 1));
  return notes.map((midi, i) => {
    const d = diatonic(midi) - BOTTOM_LINE;
    const y = bottomY - (d * STAFF.gap) / 2;
    const ledgers: number[] = [];
    for (let line = -2; line >= d; line -= 2) ledgers.push(bottomY - (line * STAFF.gap) / 2);
    for (let line = 10; line <= d; line += 2) ledgers.push(bottomY - (line * STAFF.gap) / 2);
    return { midi, x: STAFF.firstNote + i * step, y, sharp: midiToSpelling(midi).alter > 0, ledgers };
  });
}

/** The natural note at height `y` on the staff (the nearest line or space). */
export function noteAt(y: number): number {
  const d = Math.round(((bottomY - y) * 2) / STAFF.gap) + BOTTOM_LINE;
  return (Math.floor(d / 7)) * 12 + NATURAL[((d % 7) + 7) % 7]!;
}

export interface StagedKey { midi: number; x: number; w: number; black: boolean; lit: boolean }

/** The keyboard at the foot of the stage: C3 to C5 by default (ft_1_44 rule 10), widened to every lit key. */
export function stagedKeys(lit: readonly number[], area = KEYS): StagedKey[] {
  const low = Math.min(DEFAULT_RANGE.low, ...lit.map((m) => m - (m % 12)));
  const high = Math.max(DEFAULT_RANGE.high, ...lit.map((m) => m - (m % 12) + 12));
  const whites: number[] = [];
  for (let m = low; m <= high; m++) if (!isBlackKey(m)) whites.push(m);
  const w = area.w / whites.length;
  const keys: StagedKey[] = whites.map((midi, i) => ({ midi, x: area.x + i * w, w, black: false, lit: lit.includes(midi) }));
  for (let m = low; m <= high; m++) {
    if (!isBlackKey(m)) continue;
    const left = keys.find((k) => k.midi === m - 1)!;
    keys.push({ midi: m, x: left.x + w * 0.65, w: w * 0.7, black: true, lit: lit.includes(m) });
  }
  return keys;
}
