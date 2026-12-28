/**
 * More questions asked by a name or a sign of their own (ft_1_39 slice 4): a phrase moved to another key, taken on by step or
 * answered, the keys the thumb takes, chords from outside the key, the chord that fits a bar of melody, and ninth chords; and
 * whether a staff's notes are what a mark of one of these says. Pure: no DOM, no engine.
 */
import { diatonicIndex, isWhiteKey, midiToSpelling, noteName, spellingToMidi, type Spelling } from '../chart/pitch';
import { MARK } from '../text/marks';
import { scaleSpellings } from '../trainer/scaleChart';
import type { LessonItem, LessonItems } from './lesson';
import { ALTERED, type AlteredKind, CHORD_SYMBOL, type IdeaKind, isAltered, isIdea, type MarkKind, NUMERALS, type NinthKind, type ThumbFigure } from './parts';
import { above, chordLetters, chordOfKey, CHORDS, HIGHEST_READ, KEYS_NAMED, letterOf, sameName, signOnWhite } from './writing';

/** The kinds asked here. */
export const KEY_KINDS = ['transpose', 'sequence', 'reply', 'thumbs', 'altered', 'harmonize', 'ninth'] as const;
export type KeyItems = Extract<LessonItems, { kind: (typeof KEY_KINDS)[number] }>;
export const isKeyItems = (items: LessonItems): items is KeyItems => (KEY_KINDS as readonly string[]).includes(items.kind);

const midis = (notes: readonly Spelling[]): number[] => notes.map(spellingToMidi);
const octaves = (note: Spelling, by: number): Spelling => ({ ...note, octave: note.octave + by });
/** The note at a place of a major key: 1 its first note, 8 the one an octave over it, 0 the one just under it. */
function atPlace(scale: readonly Spelling[], place: number): Spelling {
  const at = place - 1, octave = Math.floor(at / 7);
  return octaves(scale[at - 7 * octave]!, octave);
}

/** `AX-3 provisional:` the moves asked, from one major key to another by their signs, up or down. */
const MOVES = [[0, 1, 1], [0, 2, 1], [0, -1, 1], [-1, 1, 1], [1, 3, 1], [1, -1, -1], [-1, 0, -1], [2, 0, -1]] as const;
/** Four notes by their places in the key, which stay as they are. */
const PHRASES = [[1, 2, 3, 1], [1, 3, 5, 3], [5, 4, 3, 1], [3, 4, 5, 3], [3, 2, 1, 2], [5, 6, 5, 3]] as const;
/** Four notes in one key, then the same places in another, whose signature is written before them. */
function transposeQuestions([from, to, way]: (typeof MOVES)[number]): LessonItem[] {
  const old = scaleSpellings(from, 'major'), fresh = scaleSpellings(to, 'major');
  const up = spellingToMidi(fresh[0]!) > spellingToMidi(old[0]!) ? 0 : 1, by = way > 0 ? up : up - 1;
  return PHRASES.map((places) => {
    const shown = places.map((place) => atPlace(old, place)), answer = places.map((place) => octaves(atPlace(fresh, place), by));
    const sign = `${letterOf(old[0]!)}${MARK.to}${letterOf(fresh[0]!)}${way > 0 ? MARK.up : MARK.down}`;
    return { shown: midis(shown), answer: midis(answer), spelled: { shown, answer }, fifths: from, change: [0, to], sign, helped: `${sign}: ${places.join(' ')}` };
  });
}

/** Motifs of three notes, by the letters from their first one. */
const MOTIFS = [[0, 1, 2], [0, 2, 1], [2, 1, 0], [0, 1, -1], [0, 2, 0], [2, 0, 1]] as const;
/** How many letters each copy goes on by. */
const COPIES = [1, -1, 2, -2] as const;
/** `AX-3 provisional:` a motif and its first copy on white keys, middle C to A5, and the copy after that asked. */
function sequenceQuestions(by: (typeof COPIES)[number]): LessonItem[] {
  const white = Array.from({ length: 22 }, (_, i) => 60 + i).filter(isWhiteKey);
  return MOTIFS.flatMap((motif) => white.flatMap((_, start): LessonItem[] => {
    const keys = [0, 1, 2].map((copy) => motif.map((letters) => white[start + letters + copy * by]));
    if (keys.flat().some((key) => key === undefined)) return [];
    const [first, second, next] = keys as number[][];
    return [{ shown: [...first!, ...second!], answer: next!, measure: 'three', sign: `${MARK.to}?`, helped: `${MARK.to}${stepSign(by)}` }];
  }));
}
/** How far a copy goes on from the one before, by the interval's number and the way ("2▲"). */
const stepSign = (letters: number): string => `${Math.abs(letters) + 1}${letters > 0 ? MARK.up : MARK.down}`;

/** Questions of four notes by their places, each ending off the key's first note, and that note as the place that brings it home. */
const ASKING = [[[1, 2, 3, 2], 1], [[3, 4, 3, 2], 1], [[5, 4, 3, 2], 1], [[1, 3, 2, 0], 1], [[3, 2, 1, 0], 1], [[5, 6, 5, 7], 8]] as const;
/** The answer to a phrase that ends as a question: the same notes, but the last one goes home to the key's first note. */
const replyQuestions = ([places, home]: (typeof ASKING)[number]): LessonItem[] => KEYS_NAMED.flatMap((fifths): LessonItem[] => {
  const scale = scaleSpellings(fifths, 'major'), shown = places.map((place) => atPlace(scale, place)), answer = [...shown.slice(0, -1), atPlace(scale, home)];
  // the question stays in the right hand, from middle C up
  if (midis(shown).some((midi) => midi < 60)) return [];
  return [{ shown: midis(shown), answer: midis(answer), spelled: { shown, answer }, fifths, sign: '= = = 1', helped: `= = = ${places.at(-1) === 0 ? 7 : places.at(-1)}${MARK.to}1` }];
});

/** The fingers of a major scale over an octave from its first note up, by the hand: the usual ones, for the keys by their signs. */
const SCALE_FINGERS = {
  R: { 0: '12312345', 1: '12312345', 2: '12312345', 3: '12312345', 4: '12312345', [-1]: '12341234', [-3]: '31234123', [-4]: '34123123', [-5]: '23123412' },
  L: { 0: '54321321', 1: '54321321', 2: '54321321', 3: '54321321', 4: '54321321', [-1]: '54321321', [-3]: '32143213', [-4]: '32143213', [-5]: '32143213' },
} as const;
const FINGERED_KEYS = [0, 1, 2, 3, 4, -1, -3, -4, -5] as const;
/** Fingers told by the hand's places: a gap where the thumb goes under, or a finger over it, and the thumb's keys, which are asked, in brackets ("123 [1]"). */
const inPlaces = (fingers: string, hand: 'R' | 'L'): string => (hand === 'R' ? fingers.replace(/(?!^)1/g, ' [1]') : fingers.replace(/1(?!$)/g, '[1] ').replace(/1$/, '[1]'));

/** The arpeggios asked, by their first note and kind, with their fingers up to the octave in each hand. */
const ARPEGGIOS = [
  ...(['C', 'F', 'G'] as const).map((root) => [root, 'major', '1231', '5421'] as const),
  ...(['D', 'E', 'A'] as const).map((root) => [root, 'major', '1231', '5321'] as const),
  ...(['A', 'D', 'E'] as const).map((root) => [root, 'minor', '1231', '5421'] as const),
  ...(['Eb', 'Ab', 'Db'] as const).map((root) => [root, 'major', '2124', '2142'] as const),
  ...(['C#', 'F#'] as const).map((root) => [root, 'minor', '2124', '2142'] as const),
] as const;
/** How a scale's or an arpeggio's first note lies for each hand: the right from middle C, the left two octaves lower. */
const HAND_OCTAVES = { R: 0, L: -2 } as const;

/** The keys the thumb takes after the first note of a scale or an arpeggio, going up an octave (an arpeggio from the thumb goes on, so its octave is the thumb's again); `black`, from a black key, where the hand cannot begin with it. */
function thumbQuestions(figure: ThumbFigure, hand: 'R' | 'L', black: boolean): LessonItem[] {
  const asked = (notes: readonly Spelling[], fingers: string, key: string): LessonItem[] => {
    const at = [...fingers].flatMap((finger, i) => (i > 0 && finger === '1' ? [i] : [])), placed = notes.map((note) => octaves(note, HAND_OCTAVES[hand])), shown = placed.slice(0, 1), answer = at.map((i) => placed[i]!);
    if (isWhiteKey(spellingToMidi(shown[0]!)) === black) return [];
    return [{ shown: midis(shown), answer: midis(answer), spelled: { shown, answer }, fingers: { shown: [Number(fingers[0])], answer: at.map(() => 1) }, hand, named: `${figure}Thumbs`, sign: key, helped: inPlaces(fingers.slice(0, at.at(-1)! + 1), hand) }];
  };
  if (figure === 'scale') return FINGERED_KEYS.flatMap((fifths) => { const scale = scaleSpellings(fifths, 'major'); return asked(scale, SCALE_FINGERS[hand][fifths], letterOf(scale[0]!)); });
  return ARPEGGIOS.flatMap(([name, kind, right, left]) => {
    const root: Spelling = { step: name[0] as Spelling['step'], alter: name.endsWith('b') ? -1 : name.endsWith('#') ? 1 : 0, octave: 4 }, triad = [root, ...CHORDS[kind].map((keys, i) => above(root, 2 * (i + 1), keys))];
    return asked([...triad, octaves(root, 1)], hand === 'R' ? right : left, `${letterOf(root)}${CHORD_SYMBOL[kind]}`);
  });
}

/** The notes of a chord from outside the key, over the key's first note. */
const alteredChord = (tonic: Spelling, kind: AlteredKind): Spelling[] => ALTERED[kind].notes.map(([letters, keys]) => above(tonic, letters, keys));
/** A chord from outside the key by its sign, in each major key where none of its notes is a sharp or a flat on a white key. A sixth is named by its lowest note, so it is asked as it stands, in any octave; the others in any inversion too. */
const alteredQuestions = (kind: AlteredKind): LessonItem[] => KEYS_NAMED.flatMap((fifths): LessonItem[] => {
  const tonic = scaleSpellings(fifths, 'major')[0]!, { sign, tells, stands } = ALTERED[kind], high = alteredChord(tonic, kind);
  // a sixth that would leave the staff lies an octave lower, around the key's first note
  const written = stands && Math.max(...midis(high)) > HIGHEST_READ ? high.map((note) => octaves(note, -1)) : high;
  if (written.some((note) => signOnWhite(note) || spellingToMidi(note) > HIGHEST_READ)) return [];
  return [{ shown: midis([tonic]), answer: midis(written), spelled: { shown: [tonic], answer: written }, chords: [written.length], turns: stands ? 'octaves' : 'anywhere', fifths, sign: `${letterOf(tonic)}: ${sign}`, helped: `${letterOf(tonic)}: ${sign} = ${tells}` }];
});

/** Bars of melody by their places in the key: on the strong beats, one and three, two notes that only one of I, IV and V has together. */
const HARMONIZED = { one: [[1, 2, 3, 5], [5, 3, 1, 3], [3, 4, 5, 3]], four: [[4, 6, 8, 6], [6, 5, 4, 6], [4, 5, 6, 8]], five: [[5, 7, 9, 7], [2, 1, 0, 2], [0, 1, 2, 5]] } as const;
/** The places of the key in each of the three chords. */
const HARMONY_PLACES = { one: '1 3 5', four: '4 6 1', five: '5 7 2' } as const;
/** Which of I, IV and V goes with a bar of melody: the bar is shown, the chord played under its first note in any place of the keyboard. */
const harmonizeQuestions = (numeral: keyof typeof HARMONIZED): LessonItem[] => KEYS_NAMED.flatMap((fifths) => HARMONIZED[numeral].map((places): LessonItem => {
  const scale = scaleSpellings(fifths, 'major'), key = letterOf(scale[0]!), low = places.map((place) => atPlace(scale, place));
  // the melody is the right hand's, from middle C up
  const shown = midis(low).some((midi) => midi < 60) ? low.map((note) => octaves(note, 1)) : low;
  const answer = chordOfKey(scale[0]!, numeral).map((note) => ({ ...note, octave: 3 })).sort((a, b) => spellingToMidi(a) - spellingToMidi(b));
  return { shown: midis(shown), answer: midis(answer), spelled: { shown, answer }, chords: [3], turns: 'anywhere', under: true, fifths, sign: `${key}: I IV V?`, helped: `${key}: ${NUMERALS[numeral]} = ${HARMONY_PLACES[numeral]}` };
}));

/** `AX-3 provisional:` the lowest notes of the ninth chords asked, white keys all, F2 to E3, in the left hand. */
const NINTH_ROOTS = [48, 50, 52, 41, 43, 45] as const;
/** What each ninth chord says of the major key on its root. */
const NINTH_TELLS: Readonly<Record<NinthKind, string>> = { dominantNinth: '1 | 3 5 7▼½ 9', majorNinth: '1 | 3 5 7 9', minorNinth: '1 | 3▼½ 5 7▼½ 9' };
/** A ninth chord over its root, which is the left hand's; the other four notes, a chord of their own, are the right hand's. */
const ninthQuestions = (kind: NinthKind): LessonItem[] => NINTH_ROOTS.flatMap((low): LessonItem[] => {
  const root = midiToSpelling(low), over = octaves(root, low + 16 < 60 ? 2 : 1), written = [root, ...CHORDS[kind].map((keys, i) => above(over, chordLetters(kind)[i]!, keys))];
  if (written.some(signOnWhite)) return [];
  const sign = `${letterOf(root)}${CHORD_SYMBOL[kind]}`;
  return [{ shown: [low], answer: midis(written), spelled: { shown: [root], answer: written }, chords: [5], turns: 'overBass', sign, helped: `${sign} = ${NINTH_TELLS[kind]}` }];
});

/** The questions of these kinds in the groups a draw goes round in turn: every move, way, ending, hand and chord. */
export function keyGroups(items: KeyItems): LessonItem[][] {
  switch (items.kind) {
    case 'transpose':
      return MOVES.map(transposeQuestions);
    case 'sequence':
      return COPIES.map(sequenceQuestions);
    case 'reply':
      return ASKING.map(replyQuestions);
    case 'thumbs':
      return items.hands.flatMap((hand) => [false, true].map((black) => thumbQuestions(items.of, hand, black)));
    case 'altered':
      return items.of.map(alteredQuestions);
    case 'harmonize':
      return (['one', 'four', 'five'] as const).map(harmonizeQuestions);
    case 'ninth':
      return items.kinds.map(ninthQuestions);
  }
}

/** Whether these notes are the chord from outside the key that its name says, in any order; a sixth's lowest note must be its own. */
function isAlteredChord(kind: AlteredKind, notes: readonly Spelling[], fifths: number): boolean {
  const chord = alteredChord(scaleSpellings(fifths, 'major')[0]!, kind);
  return notes.length === chord.length && chord.every((note) => notes.some((other) => sameName(note, other))) && (!ALTERED[kind].stands || sameName(notes[0]!, chord[0]!));
}

/** How many letters the notes from `to` go on from the ones from `from`, note for note; null when they are no copy, or on the same letters. */
function copiedBy(written: readonly Spelling[], from: number, to: number, count: number): number | null {
  if (from < 0 || to + count > written.length) return null;
  const by = Array.from({ length: count }, (_, i) => diatonicIndex(written[to + i]!) - diatonicIndex(written[from + i]!));
  return by[0] !== 0 && by.every((letters) => letters === by[0]) ? by[0]! : null;
}
/** How far the copy of a motif from note `from` to `to` lies from the notes just before it ("2▲"); null when it is no copy of them. */
export function copyStep(written: readonly Spelling[], from: number, to: number): string | null {
  const by = copiedBy(written, 2 * from - to - 1, from, to - from + 1);
  return by === null ? null : stepSign(by);
}
/** Whether the notes from `from` to `to` come again later as they are. */
const comesBack = (written: readonly Spelling[], from: number, to: number): boolean => {
  const names = written.map(noteName), says = names.slice(from, to + 1).join(' ');
  return names.some((_, i) => i > to && names.slice(i, i + to - from + 1).join(' ') === says);
};
/** The marks told here. */
export const isKeyMark = (kind: MarkKind): kind is AlteredKind | IdeaKind => isAltered(kind) || isIdea(kind);
/** Whether the notes under a mark are the chord from outside the key it names, a motif that the next ones copy or that comes again, such a copy, or a phrase that ends off the key's first note or on it. */
export function keyMarkRight(kind: AlteredKind | IdeaKind, from: number, to: number, written: readonly Spelling[], fifths: number): boolean {
  if (isAltered(kind)) return isAlteredChord(kind, written.slice(from, to + 1), fifths);
  if (kind === 'motif') return to > from && (copiedBy(written, from, to + 1, to - from + 1) !== null || comesBack(written, from, to));
  if (kind === 'sequence') return to > from && copyStep(written, from, to) !== null;
  return to - from >= 2 && sameName(written[to]!, scaleSpellings(fifths, 'major')[0]!) === (kind === 'reply');
}
