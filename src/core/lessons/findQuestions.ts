/**
 * Questions answered from notes on the staff itself, but not from the first to the last (ft_1_39 slice 4): four notes played in the
 * order of their loudness signs or of the tempo words over them, and a place found in a written tune. Pure: no DOM, no engine.
 */
import { DYNAMICS } from '../chart/dynamics';
import { midiToSpelling, spellingToMidi } from '../chart/pitch';
import { voiceLengths } from './form';
import type { LessonItem, LessonItems } from './lesson';
import { placesNamed, spelledNotes } from './parts';
import { motifAgain } from './phrase';

/** Four different notes on the treble staff. */
const LOUD_NOTES = [[60, 64, 67, 65], [67, 64, 69, 65], [62, 65, 60, 69], [71, 67, 72, 69], [65, 72, 67, 64], [64, 60, 65, 62]] as const;
/** The four signs of a question by their places among the six from pp to ff, in the order written: never from soft to loud or back. */
const LOUD_ORDERS = [[1, 4, 0, 5], [4, 1, 5, 3], [2, 0, 4, 1], [3, 5, 2, 4], [5, 2, 3, 0], [0, 3, 1, 2]] as const;

/** The words asked by their speed, slowest first. `AX-3 provisional:` these six, each far enough from the next to have one place in the order. */
export const TEMPOS_ASKED = ['Largo', 'Adagio', 'Andante', 'Moderato', 'Allegro', 'Presto'] as const;

/** The questions of four notes put in order by a sign each has: `made`, how the four signs, by their places in that order, are written. */
const inOrder = (names: readonly [LessonItem['named'], LessonItem['named']], made: (order: readonly number[]) => Pick<LessonItem, 'signs' | 'words'>): LessonItem[][] => names.map((named, way) => LOUD_NOTES.flatMap((notes, i) => LOUD_ORDERS.flatMap((order, k): LessonItem[] => {
  // three of the orders for each four notes, so all come and none always with the same notes
  if ((i + k) % 2 !== 0) return [];
  const path = [0, 1, 2, 3].sort((a, b) => (order[a]! - order[b]!) * (way === 0 ? 1 : -1)), shown = [...notes], written = shown.map((midi) => midiToSpelling(midi));
  return [{ shown, answer: path.map((at) => shown[at]!), spelled: { shown: written, answer: path.map((at) => written[at]!) }, read: true, path, beats: [2, 2, 2, 2], ...made(order), ...(named ? { named } : {}), sign: '' }];
})));
/** Four notes, each with its loudness, to be played from the softest to the loudest; and from the loudest to the softest. */
const loudGroups = (): LessonItem[][] => inOrder(['softToLoud', 'loudToSoft'], (order) => ({ signs: order.map((l, at) => [at, DYNAMICS[l]!] as const) }));
/** Four notes, each under its tempo word, to be played from the slowest to the fastest; and from the fastest to the slowest. */
const tempoGroups = (): LessonItem[][] => inOrder(['slowToFast', 'fastToSlow'], (order) => ({ words: order.map((l, at) => [at, TEMPOS_ASKED[l]!] as const) }));

/** What is asked of each tune: the bar where its motif comes back, or its second phrase to the end. */
const foundGroups = ({ of }: Extract<LessonItems, { kind: 'find' }>): LessonItem[][] => of.map((tune) => {
  const { notes, beats, fifths, measure, second, words, pedals, chords, lower, asks } = tune;
  const written = spelledNotes(notes), shown = written.map(spellingToMidi);
  const path = asks !== undefined ? placesNamed(tune, asks) : second === undefined ? motifAgain({ notes, beats, ...(measure ? { measure } : {}) })! : shown.map((_, i) => i).slice(second);
  return [{ shown, answer: path.map((at) => shown[at]!), spelled: { shown: written, answer: path.map((at) => written[at]!) }, read: true, path, beats, ...(fifths === undefined ? {} : { fifths }), ...(measure ? { measure } : {}), ...(words ? { words } : {}), ...(pedals ? { pedals } : {}), ...(lower && chords ? { lower, given: chords, lengths: path.map((at) => voiceLengths(shown.length, { beats, chords, lower })[at]!) } : {}), named: asks ?? (second === undefined ? 'motifAgain' : 'secondPhrase'), sign: '' }];
});

type PlacedItems = Extract<LessonItems, { kind: 'dynamics' | 'tempos' | 'find' }>;
export const isPlaced = (items: LessonItems): items is PlacedItems => items.kind === 'dynamics' || items.kind === 'tempos' || items.kind === 'find';
/** The questions answered by the places of notes on the staff, in the groups a draw goes round. */
export const placedGroups = (items: PlacedItems): LessonItem[][] => (items.kind === 'dynamics' ? loudGroups() : items.kind === 'tempos' ? tempoGroups() : foundGroups(items));
