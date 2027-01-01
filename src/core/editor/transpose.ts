/**
 * A whole piece moved to another key (ft_1_36 rule 4): every note, pre-note included, by one interval, spelled in the new
 * key. Pure.
 */
import type { Alter } from '../chart/key.ts';
import { keysPerBar, withKeysPerBar, type EditorKey } from './changes.ts';
import { gracesOf, KEY_HIGH, KEY_LOW, mapGraces, midiOf, pieceProblem, soundingMidi, type EditorNote, type EditorPiece } from './model.ts';
import type { KeyMode } from './key.ts';

type Step = EditorNote['step'];
type Pitch = Pick<EditorNote, 'step' | 'octave' | 'alter'>;
const LETTERS: readonly Step[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

/**
 * Where a signature's major tonic stands from C, -7 to 7 fifths: letters and half steps, the nearest one to C (from B
 * below it to F sharp over it). A move is the difference of two of these, so to a key and back a piece is where it was,
 * unless the keyboard's end sent it to the other octave (`transposePiece`).
 */
const FROM_C: readonly { letters: number; halfSteps: number }[] = [
  { letters: 0, halfSteps: -1 }, { letters: 4, halfSteps: 6 }, { letters: 1, halfSteps: 1 }, { letters: -2, halfSteps: -4 }, { letters: 2, halfSteps: 3 },
  { letters: -1, halfSteps: -2 }, { letters: 3, halfSteps: 5 }, { letters: 0, halfSteps: 0 }, { letters: -3, halfSteps: -5 }, { letters: 1, halfSteps: 2 },
  { letters: -2, halfSteps: -3 }, { letters: 2, halfSteps: 4 }, { letters: -1, halfSteps: -1 }, { letters: 3, halfSteps: 6 }, { letters: 0, halfSteps: 1 },
];

/** A piece in another key, or the bar (from 0) of the first note that has no key on the keyboard (C2 to C7) or no place on the staff there. */
export type Transposed = { ok: true; piece: EditorPiece } | { ok: false; bar: number };

/** The pitch `letters` staff steps and `halfSteps` away; one that would need a double sharp or flat takes the next letter, or the one after it (E sharp from C flat to C sharp major is G). */
function moved(pitch: Pitch, letters: number, halfSteps: number): Pitch {
  const target = soundingMidi(pitch) + halfSteps;
  const at = (place: number): Pitch | null => {
    const step = LETTERS[((place % 7) + 7) % 7]!;
    const octave = Math.floor(place / 7);
    const alter = target - midiOf(step, octave);
    return Math.abs(alter) <= 1 ? { step, octave, alter: alter as Alter } : null;
  };
  const place = pitch.octave * 7 + LETTERS.indexOf(pitch.step) + letters;
  return at(place) ?? at(place + 1) ?? at(place - 1) ?? at(place + 2) ?? at(place - 2)!;
}

/**
 * The piece in the key of `fifths` and `mode`. The interval is that between the two signatures, so the tune keeps its
 * sound (`AX-3 provisional:` from C major to A minor no note moves; a tune is never turned from major to minor).
 */
export function transposePiece(piece: EditorPiece, fifths: number, mode: KeyMode): Transposed {
  const from = FROM_C[piece.fifths + 7]!, to = FROM_C[fifths + 7]!;
  // F to G is a step up, never a seventh down: a move of more than a fifth goes the other way round the octave
  const far = to.halfSteps - from.halfSteps, turn = Math.abs(far) > 7 ? -Math.sign(far) : 0;
  const near = movedBy(piece, to.letters - from.letters + 7 * turn, far + 12 * turn, fifths, mode);
  if (near.ok) return near;
  // off the keyboard that way: the octave on the other side may hold it
  const other = far + 12 * turn > 0 ? -1 : 1;
  const across = movedBy(piece, to.letters - from.letters + 7 * (turn + other), far + 12 * (turn + other), fifths, mode);
  return across.ok ? across : near;
}

function movedBy(piece: EditorPiece, letters: number, halfSteps: number, fifths: number, mode: KeyMode): Transposed {
  // a later key moves as far round the circle; past seven sharps or flats it is the same key by its other name, a letter on for each turn (core_09.AC107)
  const keyed = keysPerBar(piece).map((k, bar): { key: EditorKey; letters: number } => {
    if (bar === 0) return { key: { fifths, mode }, letters };
    const far = k.fifths + fifths - piece.fifths;
    let turn = 0;
    while (Math.abs(far + 12 * turn) > 7) turn -= Math.sign(far);
    return { key: { fifths: far + 12 * turn, mode: k.mode === piece.mode ? mode : k.mode }, letters: letters - turn };
  });
  const notes = piece.notes.map((note): EditorNote => {
    const move = (p: Pitch): Pitch => moved(p, keyed[note.bar]?.letters ?? letters, halfSteps);
    return mapGraces({ ...note, ...move(note) }, move);
  });
  const off = (pitch: Pitch) => soundingMidi(pitch) < KEY_LOW || soundingMidi(pitch) > KEY_HIGH;
  const out = notes.filter((n) => off(n) || gracesOf(n).some(off));
  if (out.length > 0) return { ok: false, bar: Math.min(...out.map((n) => n.bar)) };
  const next = withKeysPerBar({ ...piece, notes }, keyed.map((k) => k.key));
  // two notes of a chord may ask for one letter once a double sharp is spelled anew: it has no place on the staff
  if (pieceProblem(next) !== null && pieceProblem(piece) === null) return { ok: false, bar: notes.find((_, i) => pieceProblem({ ...next, notes: notes.slice(0, i + 1), slurs: undefined }) !== null)?.bar ?? 0 };
  return { ok: true, piece: next };
}
