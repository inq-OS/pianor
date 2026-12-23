/**
 * The photo tool's fixes for what the reading of a photo most often gets wrong (ft_Y_04 slice 5, AC18): a key signature
 * missed or misread, and a staff read in the wrong clef. They are made before the piece opens in the piece maker, from
 * what the person sees on the sheet. Pure.
 */
import { keyAlters, type Alter } from '../chart/key';
import { STEPS, type Step } from '../chart/pitch';
import { KEY_HIGH, KEY_LOW, handsOf, soundingMidi, type EditorHand, type EditorNote, type EditorPiece } from './model';
import type { KeyMode } from './key';

/** A treble staff read as bass, or the other way round: the same line is twelve letters apart (E4 and G2 on the bottom line). */
export const CLEF_STEPS = 12;

type Pitch = Pick<EditorNote, 'step' | 'octave' | 'alter'>;

/** `change` on every note `takes` picks, and on its grace. */
function changed(notes: readonly EditorNote[], change: <P extends Pitch>(p: P) => P, takes: (n: EditorNote) => boolean = () => true): EditorNote[] {
  return notes.map((n) => (takes(n) ? { ...change(n), ...(n.grace ? { grace: change(n.grace) } : {}) } : n));
}

/**
 * The piece in another key, as if the signature had been read right: every note that took the old key's sharp, flat or
 * natural takes the new key's, and a note with an accidental of its own keeps it. An accidental that says what the misread
 * key says (a natural printed before an F of a G major sheet read as C) cannot be told from a note without one here, so it
 * takes the new key too (the TODO in ft_Y_04).
 */
export function rekey(piece: EditorPiece, fifths: number, mode: KeyMode): EditorPiece {
  const from = keyAlters(piece.fifths);
  const to = keyAlters(fifths);
  return { ...piece, fifths, mode, notes: changed(piece.notes, (p) => (p.alter === from[p.step] ? { ...p, alter: to[p.step] } : p)) };
}

/** A pitch moved by whole letters: an accidental of its own goes with it as the same sign, else the new line's key alter. */
function moved<P extends Pitch>(p: P, steps: number, key: Record<Step, Alter>): P {
  const index = STEPS.indexOf(p.step) + p.octave * STEPS.length + steps;
  const step = STEPS[((index % STEPS.length) + STEPS.length) % STEPS.length]!;
  return { ...p, step, octave: Math.floor(index / STEPS.length), alter: p.alter === key[p.step] ? key[step] : p.alter };
}

/**
 * One hand's notes as if its staff had been read in the other clef: up (`1`: a treble staff read as bass, its notes came
 * out too low) or down (`-1`: a bass staff read as treble) by twelve letters. Null when a note would leave the keyboard.
 */
export function reclef(piece: EditorPiece, hand: EditorHand, direction: 1 | -1): EditorPiece | null {
  const key = keyAlters(piece.fifths);
  const notes = changed(piece.notes, (p) => moved(p, direction * CLEF_STEPS, key), (n) => n.hand === hand);
  const out = notes.some((n) => n.hand === hand && (soundingMidi(n) < KEY_LOW || soundingMidi(n) > KEY_HIGH));
  return out ? null : { ...piece, notes };
}

/** What the person put right against the sheet: the key signature (null: as read) and how often each hand moved a clef. */
export interface PhotoFixes {
  readonly fifths: number | null;
  readonly clefs: Readonly<Record<EditorHand, number>>;
}

/**
 * The piece as read with the person's fixes. Always made anew from the reading: a fix on top of a fix would take an
 * accidental for the key's own, so a key passed on the way to the right one would wipe it out. `offKeys`: a move left the keyboard and
 * was not made.
 */
export function withFixes(read: EditorPiece, fixes: PhotoFixes): { piece: EditorPiece; offKeys: boolean } {
  // the clefs first, while the key is still the one the reading spelled the notes in: it tells which accidentals are their own
  let piece = read;
  let offKeys = false;
  for (const hand of ['RH', 'LH'] as const) {
    const moves = fixes.clefs[hand];
    for (let k = 0; k < Math.abs(moves); k++) {
      const next = reclef(piece, hand, moves > 0 ? 1 : -1);
      if (next) piece = next;
      else offKeys = true;
    }
  }
  return { piece: fixes.fifths === null ? piece : rekey(piece, fixes.fifths, piece.mode), offKeys };
}

/** Each hand's lowest and highest note, for the hands that have notes: a hand read in the wrong clef sits far off. */
export function handRanges(piece: EditorPiece): { hand: EditorHand; low: Pitch; high: Pitch }[] {
  return handsOf(piece).flatMap((hand) => {
    const notes = piece.notes.filter((n) => n.hand === hand).sort((a, b) => soundingMidi(a) - soundingMidi(b));
    const low = notes[0];
    const high = notes[notes.length - 1];
    return low && high ? [{ hand, low: pitchOf(low), high: pitchOf(high) }] : [];
  });
}

function pitchOf(n: Pitch): Pitch {
  return { step: n.step, octave: n.octave, alter: n.alter };
}
