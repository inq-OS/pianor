/**
 * Questions answered from notes on the staff itself, but not from the first to the last (ft_1_39 slice 4): four notes played in the
 * order of their loudness signs, and a place found in a written tune. Pure: no DOM, no engine.
 */
import { DYNAMICS } from '../chart/dynamics';
import { midiToSpelling, spellingToMidi } from '../chart/pitch';
import type { LessonItem, LessonItems } from './lesson';
import { spelledNotes } from './parts';
import { motifAgain } from './phrase';

/** Four different notes on the treble staff. */
const LOUD_NOTES = [[60, 64, 67, 65], [67, 64, 69, 65], [62, 65, 60, 69], [71, 67, 72, 69], [65, 72, 67, 64], [64, 60, 65, 62]] as const;
/** The four signs of a question by their places among the six from pp to ff, in the order written: never from soft to loud or back. */
const LOUD_ORDERS = [[1, 4, 0, 5], [4, 1, 5, 3], [2, 0, 4, 1], [3, 5, 2, 4], [5, 2, 3, 0], [0, 3, 1, 2]] as const;

/** Four notes, each with its loudness, to be played from the softest to the loudest; and from the loudest to the softest. */
export const loudGroups = (): LessonItem[][] => (['softToLoud', 'loudToSoft'] as const).map((named) => LOUD_NOTES.flatMap((notes, i) => LOUD_ORDERS.flatMap((loud, k): LessonItem[] => {
  // three of the orders for each four notes, so all come and none always with the same notes
  if ((i + k) % 2 !== 0) return [];
  const path = [0, 1, 2, 3].sort((a, b) => (loud[a]! - loud[b]!) * (named === 'softToLoud' ? 1 : -1)), shown = [...notes], written = shown.map((midi) => midiToSpelling(midi));
  return [{ shown, answer: path.map((at) => shown[at]!), spelled: { shown: written, answer: path.map((at) => written[at]!) }, read: true, path, beats: [2, 2, 2, 2], signs: loud.map((l, at) => [at, DYNAMICS[l]!] as const), named, sign: '' }];
})));

/** What is asked of each tune: the bar where its motif comes back, or its second phrase to the end. */
export const foundGroups = ({ of }: Extract<LessonItems, { kind: 'find' }>): LessonItem[][] => of.map(({ notes, beats, fifths, measure, second }) => {
  const written = spelledNotes(notes), shown = written.map(spellingToMidi);
  const path = second === undefined ? motifAgain({ notes, beats, ...(measure ? { measure } : {}) })! : shown.map((_, i) => i).slice(second);
  return [{ shown, answer: path.map((at) => shown[at]!), spelled: { shown: written, answer: path.map((at) => written[at]!) }, read: true, path, beats, ...(fifths === undefined ? {} : { fifths }), ...(measure ? { measure } : {}), named: second === undefined ? 'motifAgain' : 'secondPhrase', sign: '' }];
});
