/**
 * Questions answered by ear (ft_1_39 slice 4): the first notes stand on the staff, and what sounds after them does not; the student
 * plays what followed, and only then is it written. Pure: no DOM, no engine.
 */
import { spellingToMidi } from '../chart/pitch';
import type { LessonItem, LessonItems } from './lesson';
import { spelledNotes } from './parts';
import type { Heard } from './sounds';
import { strikesOf } from './strikes';

/** Each written example as a question: its first `given` strikes shown, the rest to be found. */
export const heardGroups = ({ of }: Extract<LessonItems, { kind: 'heard' }>): LessonItem[][] => of.map(({ notes, chords, given, fifths }) => {
  const written = spelledNotes(notes), strikes = strikesOf(written.length, chords), from = strikes[given]![0]!, sizes = strikes.map((strike) => strike.length);
  const shown = written.slice(0, from), answer = written.slice(from), some = (list: number[]) => list.some((size) => size > 1);
  return [{
    shown: shown.map(spellingToMidi), answer: answer.map(spellingToMidi), spelled: { shown, answer }, heard: true, sign: '',
    ...(some(sizes.slice(0, given)) ? { given: sizes.slice(0, given) } : {}), ...(some(sizes.slice(given)) ? { chords: sizes.slice(given) } : {}), ...(fifths === undefined ? {} : { fifths }),
  }];
});

/** A chord sounds this many beats, so all its notes are heard. */
const CHORD_BEATS = 2;
/** What sounds of such a question: the notes shown and what follows them, in the order they are written whatever keys were struck since. */
export function heardWhole({ shown, answer, given, chords }: LessonItem): Heard {
  const before = strikesOf(shown.length, given), after = strikesOf(answer.length, chords), sizes = [...before, ...after].map((strike) => strike.length);
  return { answer: [...shown, ...answer], chords: sizes, beats: sizes.map((size) => (size > 1 ? CHORD_BEATS : 1)) };
}

/**
 * Where such a question stands on the staff while strike `at` of it sounds (null: none): `later`, how many keys each strike after the one asked now has; `sounding`, whose
 * box is lit (0 the one asked now, -1 none); `shown`, the notes on the staff that sound, as places in what is drawn.
 */
export function heardPlaces({ shown, answer, given, chords, played }: LessonItem & { played: number }, at: number | null): { later: number[]; sounding: number; shown: number[] } {
  const before = strikesOf(shown.length, given), after = strikesOf(answer.length, chords), done = after.filter((strike) => strike.at(-1)! < played).length;
  const drawn = [...before, ...after.slice(0, done).map((strike) => strike.map((i) => i + shown.length))];
  return { later: after.slice(done + 1).map((strike) => strike.length), sounding: at === null ? -1 : Math.max(-1, at - drawn.length), shown: at === null ? [] : drawn[at] ?? [] };
}
