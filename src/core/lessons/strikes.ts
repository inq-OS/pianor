/**
 * The notes of a lesson struck together (ft_1_39 slice 4): an item's or a staff's notes are one list, and `chords` says how many
 * of them each strike holds. The keys of a chord may go down in any order: a key that is not the first one awaited is brought
 * forward, so what is played is always the front of the list. Pure: no DOM, no engine. Never saved.
 */
import type { LessonItem } from './lesson';

/** The places of `count` notes by strike, a chord's together; with no `chords`, or ones that do not add up, each note alone. */
export function strikesOf(count: number, chords?: readonly number[]): number[][] {
  const sizes = chords && chords.reduce((sum, n) => sum + n, 0) === count ? chords : Array.from({ length: count }, () => 1);
  let at = 0;
  return sizes.map((size) => Array.from({ length: size }, () => at++));
}

/** The places still to be struck in the strike that place `played` is in; empty once every note is played. */
export function strikeLeft(count: number, chords: readonly number[] | undefined, played: number): number[] {
  return (strikesOf(count, chords).find((strike) => strike.includes(played)) ?? []).filter((at) => at >= played);
}

const moved = <T>(list: readonly T[], from: number, to: number): T[] => {
  const out = [...list];
  out.splice(to, 0, ...out.splice(from, 1));
  return out;
};

/** The notes as they are written, whatever order a chord's keys were struck in: each strike from its lowest up. */
export function asWritten(notes: readonly number[], chords?: readonly number[]): number[] {
  return strikesOf(notes.length, chords).flatMap((strike) => strike.map((i) => notes[i]!).sort((a, b) => a - b));
}

/** The item once `midi` is struck as its next key, or null when that key is not awaited: a chord's later key comes to the front. */
export function takeKey(item: LessonItem, played: number, midi: number): LessonItem | null {
  const at = strikeLeft(item.answer.length, item.chords, played).find((i) => item.answer[i] === midi);
  if (at === undefined) return null;
  if (at === played) return item;
  const turn = <T>(list: readonly T[]) => moved(list, at, played);
  const { spelled, fingers } = item;
  // notes played as they stand on the staff are drawn from `shown`, so they turn along
  const own = item.shown.length === item.answer.length && item.shown.every((note, i) => note === item.answer[i]);
  return {
    ...item,
    answer: turn(item.answer),
    ...(own ? { shown: turn(item.shown) } : {}),
    ...(spelled ? { spelled: { shown: own ? turn(spelled.shown) : spelled.shown, answer: turn(spelled.answer) } } : {}),
    ...(fingers ? { fingers: { shown: own ? turn(fingers.shown) : fingers.shown, answer: turn(fingers.answer) } } : {}),
  };
}
