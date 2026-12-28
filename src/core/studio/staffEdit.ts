/**
 * The notes of a staff block edited as written notes (ft_1_43 rule 3): put before a strike or into its chord, taken off, given a
 * sign, moved by lines and spaces. What the block says of its notes stays with them: spellings (`names`), chords, finger numbers,
 * marks, ties and slurs (a new key stays at its bar); what no longer can be written goes. An edit that cannot be (a key off the keyboard, a key twice in a chord, the last note taken off) gives the same
 * block back. Pure: no DOM.
 */
import { keyAlters } from '../chart/key';
import { diatonicIndex, midiToSpelling, noteName, spellingToMidi, STEPS, type Spelling } from '../chart/pitch';
import { fifthsAt, spellingsOf } from '../lessons/lesson';
import { KEY_RANGE, wrongArcs, wrongChange } from '../lessons/parts';
import { wrongVoices } from '../lessons/form';
import { wrongLead, wrongSymbols } from '../lessons/along';
import { keptOrnaments, wrongOrnamentKeys, wrongOrnaments } from '../lessons/ornament';
import { PHRASE_FIELDS, wrongPhrase } from '../lessons/phrase';
import type { Block } from '../lessons/source';
import { strikesOf } from '../lessons/strikes';

export type StaffBlock = Extract<Block, { type: 'staff' }>;
/** A block after an edit, and where the note touched stands in it now. */
export interface Edited { block: StaffBlock; at: number }

/** The most notes one hand strikes together (`staffWriting.chords`). */
const CHORD_MOST = 5;
const FINGERS = 5;

/** For a block an edit here made: the block it was made from, and for each of its notes the place it had there (null: a new one). */
const madeFrom = new WeakMap<StaffBlock, { of: StaffBlock; places: readonly (number | null)[] }>();

/** For each note of `after`, its place in `before`, null for a new one: as the edit that made it says, else what is alike at both ends. */
export function notesBefore(before: StaffBlock, after: StaffBlock): readonly (number | null)[] {
  const made = madeFrom.get(after);
  if (made?.of === before) return made.places;
  const a = before.notes, b = after.notes, more = b.length - a.length;
  if (more === 0) return b.map((_, i) => i);
  let front = 0, back = 0;
  while (front < Math.min(a.length, b.length) && a[front] === b[front]) front++;
  while (back < Math.min(a.length, b.length) - front && a[a.length - 1 - back] === b[b.length - 1 - back]) back++;
  return b.map((_, i) => (i < front ? i : i >= b.length - back ? i - more : null));
}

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
  const now = (was: number) => flat.findIndex((note) => note.was === was);
  const over = (was: { from: number; to: number }) => { const from = now(was.from), to = now(was.to); return from < 0 || to < 0 ? [] : [{ from, to }]; };
  const next: StaffBlock = { ...block, notes, marks: block.marks.flatMap((mark) => over(mark).map((span) => ({ ...mark, ...span }))) };
  delete next.names;
  delete next.chords;
  const names = flat.map((note) => noteName(note.spelling)).join(' ');
  if (names !== notes.map((midi) => noteName(midiToSpelling(midi))).join(' ')) next.names = names;
  if (kept.some((strike) => strike.length > 1)) next.chords = kept.map((strike) => strike.length);
  if (block.fingers) next.fingers = flat.map((note) => note.finger ?? 1);
  if (block.ties) next.ties = block.ties.map(now).filter((tie) => tie >= 0);
  if (block.slurs) next.slurs = block.slurs.flatMap(([from, to]) => over({ from, to }).map((slur): [number, number] => [slur.from, slur.to]));
  // what goes along the notes goes with them: a hairpin or an octave line while both its ends are there, a word and a clef to the next note left when theirs is taken off
  const along = <T>(spans: readonly (readonly [number, number, T])[]) => spans.flatMap(([from, to, kind]) => over({ from, to }).map((span): [number, number, T] => [span.from, span.to, kind]));
  const placed = <T>(signs: readonly (readonly [number, T])[]) => signs.flatMap(([was, sign]): [number, T][] => (now(was) < 0 ? [] : [[now(was), sign]]));
  if (block.hairpins) next.hairpins = along(block.hairpins);
  if (block.octaves) next.octaves = along(block.octaves);
  // a chord is still rolled when its lowest note, which has the sign, is taken off
  const rolls = strikesOf(block.notes.length, block.chords), left = (was: number) => (rolls.find((strike) => strike[0] === was) ?? []).find((i) => now(i) >= 0) ?? was;
  if (block.signs) next.signs = placed(block.signs.map(([was, sign]) => [sign === 'rolled' ? left(was) : was, sign]));
  if (block.graces) next.graces = placed(block.graces);
  if (block.lower) next.lower = block.lower.map(now).filter((at) => at >= 0).sort((a, b) => a - b);
  const moved = <T>(signs: readonly (readonly [number, T])[]) => [...new Map(signs.flatMap(([was, sign]): [number, T][] => {
    const to = flat.findIndex((note) => note.was !== null && note.was >= was);
    return to < 0 ? [] : [[to, sign]];
  }))];
  if (block.words) next.words = moved(block.words);
  // a chord symbol and the pedal's line go by whole strikes
  const struck = strikesOf(flat.length, next.chords), firstOf = (at: number) => struck.find((strike) => strike.includes(at))![0]!;
  if (block.pedals) next.pedals = block.pedals.flatMap(([from, to]) => over({ from, to }).map((span): [number, number] => [firstOf(Math.min(span.from, span.to)), Math.max(span.from, span.to)]));
  if (block.symbols) next.symbols = [...new Map(moved(block.symbols).map(([at, text]): [number, string] => [firstOf(at), text]))];
  if (block.clefChanges) next.clefChanges = realChanges(moved(block.clefChanges), block.clefChanges[0]?.[1] === 'bass' ? 'treble' : 'bass');
  const made = writable(next);
  madeFrom.set(made, { of: block, places: flat.map((note) => note.was) });
  return { block: made, at: touched ? flat.indexOf(touched) : Math.min(at, flat.length - 1) };
}

type ClefChanges = NonNullable<StaffBlock['clefChanges']>;
/** The changes that change the clef, on a staff that opens with `opening`; one that came to stand at the first note is its opening clef. */
function realChanges(changes: ClefChanges, opening: ClefChanges[number][1]): ClefChanges {
  let clef = opening;
  return changes.filter(([at, to]) => {
    const changed = to !== clef;
    clef = to;
    return changed && at > 0;
  });
}

/** `block` without the ties, slurs, new key, lengths, signs, repeats or what goes along its notes that they no longer have a place for. */
function writable(block: StaffBlock): StaffBlock {
  const next = { ...block }, count = block.notes.length;
  if (next.ties?.length === 0) delete next.ties;
  if (next.slurs?.length === 0) delete next.slurs;
  if (wrongArcs(count, next) !== null) { delete next.ties; delete next.slurs; }
  if (wrongChange(count, next) !== null) delete next.change;
  for (const field of PHRASE_FIELDS) if (next[field]?.length === 0) delete next[field];
  const spelled = spellingsOf(block.notes, block.names) ?? block.notes.map((midi) => midiToSpelling(midi));
  // an ornament the notes no longer go with goes alone
  if (wrongOrnaments(count, next) !== null || wrongOrnamentKeys(spelled, next) !== null) Object.assign(next, keptOrnaments(spelled, next));
  for (const field of ['signs', 'graces'] as const) if (next[field]?.length === 0) delete next[field];
  if (wrongSymbols(count, next) !== null || wrongLead(spelled, next) !== null) delete next.symbols;
  if (wrongVoices(count, next, next.notes) !== null) delete next.lower;
  if (wrongPhrase(count, next, next.notes) !== null) for (const field of PHRASE_FIELDS) delete next[field];
  return next;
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
  return rewritten(block, strikes, note, 0);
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
  return by % 7 === 0 ? { ...to, alter: spelling.alter } : keyedPitch(to, fifthsAt(block, at));
});

/** Note `at` played with `finger`, on a staff that has finger numbers. */
export const fingerNote = (block: StaffBlock, at: number, finger: number): Edited =>
  ({ block: block.fingers ? { ...block, fingers: block.fingers.map((f, i) => (i === at ? finger : f)) } : block, at });

/** A black key as the signature itself writes it; undefined when it has no sign for it. */
const ownSpelling = (midi: number, alters: ReturnType<typeof keyAlters>): Spelling | undefined => [midiToSpelling(midi), midiToSpelling(midi, true)].find((s) => alters[s.step] === s.alter);

/** Key `midi` played on the piano and written as a strike after the one note `after` is in (null, after the last), or with `joins` into that chord. */
export function playNote(block: StaffBlock, midi: number, after: number | null, joins: boolean): Edited {
  const strikes = strikesOf(block.notes.length, block.chords), found = strikes.findIndex((places) => after !== null && places.includes(after));
  const at = found < 0 ? strikes.length - 1 : found, fifths = fifthsAt(block, strikes[at]!.at(-1)!);
  return addNote(block, joins ? { with: at } : { before: at + 1 }, ownSpelling(midi, keyAlters(fifths)) ?? midiToSpelling(midi, fifths < 0));
}

/** The staff the notes stand on; null, as the notes need. */
export function setClefs(block: StaffBlock, clefs: StaffBlock['clefs'] | null): StaffBlock {
  const next = { ...block };
  if (clefs) next.clefs = clefs; else delete next.clefs;
  return next;
}

/** The key signature set: every sound stays, and a black key of the new signature is written as the signature has it. */
export function setSignature(block: StaffBlock, fifths: number): Edited {
  const alters = keyAlters(fifths);
  const strikes = written(block);
  // the notes after a new key stand under that one
  for (const note of strikes.flat().slice(0, block.change?.[0])) {
    const midi = midiOf(note);
    if (note.spelling.alter === 0) continue;
    note.spelling = ownSpelling(midi, alters) ?? note.spelling;
  }
  const { block: made } = rewritten(block, strikes, null, 0);
  const next: StaffBlock = { ...made, fifths };
  if (fifths === 0) delete next.fifths;
  return { block: writable(next), at: 0 };
}

/** How long the notes last: `three` in 3/4, `whole` a strike a bar, null quarters in 4/4. A new key stands only among those quarters and goes with the others. */
export function setMeasure(block: StaffBlock, measure: StaffBlock['measure'] | null): StaffBlock {
  const next = { ...block };
  if (measure) next.measure = measure; else delete next.measure;
  return writable(next);
}
