/**
 * The notes of a staff block edited as written notes (ft_1_43 rule 3): put before a strike or into its chord, taken off, given a
 * sign, moved by lines and spaces. What the block says of its notes stays with them: spellings (`names`), chords, finger numbers
 * and marks. An edit that cannot be (a key off the keyboard, a key twice in a chord, the last note taken off) gives the same
 * block back. Pure: no DOM.
 */
import { keyAlters } from '../chart/key';
import { diatonicIndex, midiToSpelling, noteName, spellingToMidi, STEPS, type Spelling } from '../chart/pitch';
import { spellingsOf } from '../lessons/lesson';
import { KEY_RANGE } from '../lessons/parts';
import type { Block } from '../lessons/source';
import { strikesOf } from '../lessons/strikes';

export type StaffBlock = Extract<Block, { type: 'staff' }>;
/** A block after an edit, and where the note touched stands in it now. */
export interface Edited { block: StaffBlock; at: number }

/** The most notes one hand strikes together (`staffWriting.chords`). */
const CHORD_MOST = 5;
const FINGERS = 5;

interface Written { spelling: Spelling; finger: number | undefined; was: number | null }

const midiOf = (note: Written): number => spellingToMidi(note.spelling);
const onKeyboard = (spelling: Spelling): boolean => spellingToMidi(spelling) >= KEY_RANGE.low && spellingToMidi(spelling) <= KEY_RANGE.high;

/** A staff's notes as written, by strike. */
function written(block: StaffBlock): Written[][] {
  const names = spellingsOf(block.notes, block.names) ?? block.notes.map((midi) => midiToSpelling(midi));
  return strikesOf(block.notes.length, block.chords).map((strike) => strike.map((i) => ({ spelling: names[i]!, finger: block.fingers?.[i], was: i })));
}

/** `block` with the notes of `strikes`, each chord from its lowest up; `block` itself where they cannot be. */
function rewritten(block: StaffBlock, strikes: readonly (readonly Written[])[], touched: Written | null, at: number): Edited {
  const kept = strikes.filter((strike) => strike.length > 0).map((strike) => [...strike].sort((a, b) => midiOf(a) - midiOf(b)));
  const flat = kept.flat(), notes = flat.map(midiOf);
  const twice = kept.some((strike) => strike.length > CHORD_MOST || new Set(strike.map(midiOf)).size < strike.length);
  if (flat.length === 0 || twice || !flat.every((note) => onKeyboard(note.spelling))) return { block, at };
  const next: StaffBlock = {
    ...block, notes,
    marks: block.marks.flatMap((mark) => {
      const from = flat.findIndex((note) => note.was === mark.from), to = flat.findIndex((note) => note.was === mark.to);
      return from < 0 || to < 0 ? [] : [{ ...mark, from, to }];
    }),
  };
  delete next.names;
  delete next.chords;
  const names = flat.map((note) => noteName(note.spelling)).join(' ');
  if (names !== notes.map((midi) => noteName(midiToSpelling(midi))).join(' ')) next.names = names;
  if (kept.some((strike) => strike.length > 1)) next.chords = kept.map((strike) => strike.length);
  if (block.fingers) next.fingers = flat.map((note) => note.finger ?? 1);
  return { block: next, at: touched ? flat.indexOf(touched) : Math.min(at, flat.length - 1) };
}

/** `block` with note `at` changed to `spelling`. */
function respelled(block: StaffBlock, at: number, change: (spelling: Spelling) => Spelling): Edited {
  const strikes = written(block), note = strikes.flat()[at];
  if (!note) return { block, at };
  note.spelling = change(note.spelling);
  return rewritten(block, strikes, note, at);
}

/** A line or space of the staff as the key signature writes it. */
export const keyedPitch = ({ step, octave }: Pick<Spelling, 'step' | 'octave'>, fifths: number): Spelling => ({ step, octave, alter: keyAlters(fifths)[step] });

/** A new note as a strike of its own before strike `before` (after the last when there are no more), or in the chord of strike `with`. */
export function addNote(block: StaffBlock, place: { before: number } | { with: number }, spelling: Spelling): Edited {
  const strikes = written(block);
  // a finger number like its nearest neighbour's, a finger further for each letter between them
  const near = strikes['with' in place ? place.with : Math.max(0, place.before - 1)]?.[0];
  const finger = near?.finger === undefined ? undefined : Math.min(FINGERS, Math.max(1, near.finger + diatonicIndex(spelling) - diatonicIndex(near.spelling)));
  const note: Written = { spelling, finger, was: null };
  if ('with' in place) strikes[place.with]?.push(note); else strikes.splice(place.before, 0, [note]);
  const made = rewritten(block, strikes, note, 0);
  return made.block === block ? { block, at: Math.max(0, block.notes.indexOf(spellingToMidi(spelling))) } : made;
}

/** Note `at` taken off; the one before it is chosen then. The last note stays. */
export function removeNote(block: StaffBlock, at: number): Edited {
  const strikes = written(block), note = strikes.flat()[at];
  return rewritten(block, strikes.map((strike) => strike.filter((other) => other !== note)), null, Math.max(0, at - 1));
}

/** Note `at` with a sign: 1 a sharp, -1 a flat, 0 neither, on the same line or space. */
export const alterNote = (block: StaffBlock, at: number, alter: number): Edited => respelled(block, at, (spelling) => ({ ...spelling, alter }));

/** Note `at` moved `by` lines and spaces up or down, with the key's own sign there; by an octave it keeps the one it has. */
export const moveNote = (block: StaffBlock, at: number, by: number): Edited => respelled(block, at, (spelling) => {
  const index = diatonicIndex(spelling) + by, to = { step: STEPS[((index % 7) + 7) % 7]!, octave: Math.floor(index / 7) };
  return by % 7 === 0 ? { ...to, alter: spelling.alter } : keyedPitch(to, block.fifths ?? 0);
});

/** Note `at` played with `finger`, on a staff that has finger numbers. */
export const fingerNote = (block: StaffBlock, at: number, finger: number): Edited =>
  ({ block: block.fingers ? { ...block, fingers: block.fingers.map((f, i) => (i === at ? finger : f)) } : block, at });

/** The key signature set: every sound stays, and a black key of the new signature is written as the signature has it. */
export function setSignature(block: StaffBlock, fifths: number): Edited {
  const alters = keyAlters(fifths);
  const strikes = written(block);
  for (const note of strikes.flat()) {
    const midi = midiOf(note), usual = noteName(note.spelling) === noteName(midiToSpelling(midi));
    if (note.spelling.alter === 0 || !usual) continue;
    const own = [midiToSpelling(midi), midiToSpelling(midi, true)].find((s) => alters[s.step] === s.alter);
    if (own) note.spelling = own;
  }
  const { block: made } = rewritten(block, strikes, null, 0);
  const next: StaffBlock = { ...made, fifths };
  if (fifths === 0) delete next.fifths;
  return { block: next, at: 0 };
}
