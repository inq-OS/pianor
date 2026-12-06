/**
 * Finger marks on the on-screen keyboard (ft_1_44): where each finger of a chord rests on its key, and how the
 * marks of the chords before it fade. Pure: a view only draws it. A white key has five slots along its length (0 at the front
 * edge, 4 deep between the black keys) and a black key three, so one note can rest at different depths for the hand's position; a
 * mark takes the slot its author chose (the front one when none). Marks carry the finger's number and the chord's
 * place in the progression (symbols, d312); a tie joins the same finger's marks in two chords that follow each other.
 */
import { isBlackKey } from '../chart/pitch';

export const WHITE_SLOTS = 5;
export const BLACK_SLOTS = 3;

/** How bright a chord's marks are, by how many chords ago it was the focus (0 is the one in focus). */
export const FADE_BY_AGE: readonly number[] = [1, 0.7, 0.5, 0.35];

/** A tie joins two positions at most this many semitones apart; a longer move is a jump and gets no line through other marks. */
export const MAX_TIE_SEMITONES = 5;

export type Hand = 'R' | 'L';

/**
 * A finger's colour (rule 9: one meaning in every lesson), by finger 1 to 5: the Okabe-Ito colours, safe for colour-blind
 * eyes, and the number is always drawn too, so colour is never the only cue (index 0 unused).
 */
export const FINGER_COLOURS: readonly number[] = [0, 0xd55e00, 0xf0e442, 0x009e73, 0x0072b2, 0xcc79a7];


/** How a step treats the marks of the steps before it (rule 6): `fade` dims them, `add` keeps them bright, `replace` draws none of them. */
export type MarksMode = 'add' | 'replace' | 'fade';

export interface FingerPlacement {
  midi: number;
  /** The hand; the right one when left out. */
  hand?: Hand;
  /** 1 (thumb) to 5. */
  finger: number;
  /** The slot along the key, 0 at the front edge; the first one no earlier mark on the key holds when left out. */
  slot?: number;
}

export interface FingerMark {
  midi: number;
  hand: Hand;
  finger: number;
  slot: number;
  slotCount: number;
  /** The chord's place in the progression, from 1. */
  chord: number;
  /** 0 to 1; 0 means not shown yet. */
  opacity: number;
}

export interface FingerTie {
  finger: number;
  from: FingerMark;
  to: FingerMark;
  opacity: number;
}

export interface FingerView {
  marks: FingerMark[];
  ties: FingerTie[];
  /** Marks whose finger of the same hand stays on its key from the step before: drawn as a ring, not a tie. */
  rings: FingerMark[];
  /** The step in focus, from 1 (0 with no steps): shown as a numeral over the group. */
  step: number;
}

export function slotCount(midi: number): number {
  return isBlackKey(midi) ? BLACK_SLOTS : WHITE_SLOTS;
}

/** The slot nearest the front that no earlier mark on the key holds (AX-3 provisional: the front one when all are taken). */
function freeSlot(count: number, taken: readonly number[]): number {
  for (let slot = 0; slot < count; slot++) if (!taken.includes(slot)) return slot;
  return 0;
}

/**
 * The marks of chords 1 to `focus` (1 based) of `chords`, the ties between neighbours and the rings of fingers that stay. In `fade`
 * (the default) older chords are fainter; in `add` they stay at full strength; in `replace` only the chord in focus is drawn.
 */
export function fingerView(chords: readonly (readonly FingerPlacement[])[], focus: number, mode: MarksMode = 'fade'): FingerView {
  const last = Math.min(Math.max(Math.floor(focus), 0), chords.length);
  const byChord: FingerMark[][] = [];
  for (let c = mode === 'replace' ? Math.max(last, 1) : 1; c <= last; c++) {
    const age = last - c;
    const opacity = mode === 'add' ? 1 : FADE_BY_AGE[Math.min(age, FADE_BY_AGE.length - 1)]!;
    byChord.push(
      chords[c - 1]!.map((p) => {
        const count = slotCount(p.midi);
        const taken = byChord.flat().filter((m) => m.midi === p.midi).map((m) => m.slot);
        const slot = Math.min(Math.max(p.slot ?? freeSlot(count, taken), 0), count - 1);
        return { midi: p.midi, hand: p.hand ?? 'R', finger: p.finger, slot, slotCount: count, chord: c, opacity };
      }),
    );
  }
  const ties: FingerTie[] = [];
  const rings: FingerMark[] = [];
  for (let c = 1; c < byChord.length; c++) {
    for (const to of byChord[c]!) {
      const from = byChord[c - 1]!.find((m) => m.finger === to.finger && m.hand === to.hand);
      if (!from) continue;
      if (from.midi === to.midi) {
        rings.push(to);
      } else if (Math.abs(from.midi - to.midi) <= MAX_TIE_SEMITONES) {
        ties.push({ finger: to.finger, from, to, opacity: Math.min(from.opacity, to.opacity) });
      }
    }
  }
  return { marks: byChord.flat(), ties, rings, step: last };
}

/** How much keyboard to show: C4 and an octave each way (the default), as much as the marks need (auto), or the player's own range. */
export type KeyboardRange = 'default' | 'auto' | { low: number; high: number };

export const DEFAULT_RANGE = { low: 48, high: 72 } as const;

/** The first and last key (MIDI, both white) to draw. Only `auto` follows the marks; the others keep the range asked for. */
export function keyboardRangeFor(chords: readonly (readonly FingerPlacement[])[], range: KeyboardRange): { low: number; high: number } {
  const midis = chords.flat().map((p) => p.midi);
  let low: number = typeof range === 'object' ? range.low : DEFAULT_RANGE.low;
  let high: number = typeof range === 'object' ? range.high : DEFAULT_RANGE.high;
  if (range === 'auto') {
    if (midis.length === 0) return { ...DEFAULT_RANGE };
    low = Math.min(...midis) - 1;
    high = Math.max(...midis) + 1;
  }
  while (isBlackKey(low)) low -= 1;
  while (isBlackKey(high)) high += 1;
  return { low, high };
}

/** The marks that fall off the keyboard, below and above it: drawn as an arrow at that edge with their finger numbers (symbolic warning, d312). */
export function marksOffKeyboard(marks: readonly FingerMark[], range: { low: number; high: number }): { below: FingerMark[]; above: FingerMark[] } {
  return { below: marks.filter((m) => m.midi < range.low), above: marks.filter((m) => m.midi > range.high) };
}

/** The keys the hand in focus covers: from the lowest to the highest mark of the newest chord, or null with no marks (the grey shadow, a toggle). */
export function handSpan(view: FingerView): { low: number; high: number } | null {
  const newest = Math.max(0, ...view.marks.map((m) => m.chord));
  const midis = view.marks.filter((m) => m.chord === newest).map((m) => m.midi);
  return midis.length === 0 ? null : { low: Math.min(...midis), high: Math.max(...midis) };
}
