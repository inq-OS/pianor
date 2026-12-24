/**
 * The notes of a lesson struck together (ft_1_39 slice 4): an item's or a staff's notes are one list, and `chords` says how many
 * of them each strike holds. The keys of a chord may go down in any order: a key that is not the first one awaited is brought
 * forward, so what is played is always the front of the list. Pure: no DOM, no engine. Never saved.
 */
import type { Spelling } from '../chart/pitch';
import type { LessonItem } from './lesson';
import { KEY_RANGE } from './parts';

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

/** Whether some but not all keys of the chord awaited are down: its "?" then stands at the notes already struck, not in a column of its own. */
export function strikeBegun({ answer, chords, played }: Pick<LessonItem, 'answer' | 'chords'> & { played: number }): boolean {
  return strikesOf(answer.length, chords).some((strike) => strike[0]! < played && strike.at(-1)! >= played);
}

const moved = <T>(list: readonly T[], from: number, to: number): T[] => {
  const out = [...list];
  out.splice(to, 0, ...out.splice(from, 1));
  return out;
};

/** Whether what is asked begins with the note shown, struck alone (a scale's tonic, a figure's first note, not a chord's root): it is one note, drawn once. */
export const startsShown = ({ shown, answer, chords }: Pick<LessonItem, 'shown' | 'answer' | 'chords'>): boolean => (chords?.[0] ?? 1) === 1 && answer[0] === shown[0];

/** The notes as they are written, whatever order a chord's keys were struck in: each strike from its lowest up. */
export function asWritten(notes: readonly number[], chords?: readonly number[]): number[] {
  return strikesOf(notes.length, chords).flatMap((strike) => strike.map((i) => notes[i]!).sort((a, b) => a - b));
}

/** `AX-3 provisional:` the lowest key of a slash chord's right hand (G3). */
const OVER_BASS_FROM = 55;
const OCTAVES = [0, 1, -1] as const;

/**
 * The chord struck now turned to an inversion that holds `midi` and every key of it struck so far, all within an octave and none
 * under the shown note, the item's other chords as they are; the one that moves the fewest notes, or null when there is none.
 */
function turnedTo(item: LessonItem, played: number, midi: number): LessonItem | null {
  const low = item.turns === 'anywhere' ? KEY_RANGE.low : item.shown[0]!, bass = item.turns === 'overBass', now = strikesOf(item.answer.length, item.chords).find((strike) => strike.includes(played)) ?? [];
  let ways: (readonly number[])[] = [[]];
  for (let i = 0; i < item.answer.length; i++) ways = ways.flatMap((way) => (i < played || !now.includes(i) ? [0] : OCTAVES).map((by) => [...way, by]));
  const moves = (way: readonly number[]) => way.filter((by) => by !== 0).length;
  const [best] = ways.filter((way) => {
    const keys = item.answer.map((key, i) => key + 12 * way[i]!);
    const struck = now.map((i) => keys[i]!);
    if (!struck.some((key, i) => key === midi && now[i]! >= played)) return false;
    // a slash chord's bass, its lowest note as it is written, is a hand of its own: any octave under the chord
    if (bass) {
      const order = struck.map((_, i) => i).sort((a, b) => item.answer[now[a]!]! - item.answer[now[b]!]!);
      const under = struck[order[0]!]!, over = order.slice(1).map((i) => struck[i]!);
      return under >= KEY_RANGE.low && under < Math.min(...over) && Math.min(...over) >= OVER_BASS_FROM && Math.max(...over) - Math.min(...over) < 12;
    }
    return (item.turns === 'overRoot' ? Math.min(...struck) === low : Math.min(...struck) >= low) && Math.max(...struck) - Math.min(...struck) < 12;
  }).sort((a, b) => moves(a) - moves(b));
  if (!best) return null;
  const { spelled } = item;
  const shift = (note: Spelling, i: number): Spelling => ({ ...note, octave: note.octave + best[i]! });
  return { ...item, answer: item.answer.map((key, i) => key + 12 * best[i]!), ...(spelled ? { spelled: { ...spelled, answer: spelled.answer.map(shift) } } : {}) };
}

/** The item once `midi` is struck as its next key, or null when that key is not awaited: a chord's later key comes to the front, and a chord that may turn takes the inversion the key belongs to. */
export function takeKey(item: LessonItem, played: number, midi: number): LessonItem | null {
  const at = strikeLeft(item.answer.length, item.chords, played).find((i) => item.answer[i] === midi);
  if (at === undefined) {
    const turned = item.turns ? turnedTo(item, played, midi) : null;
    return turned && takeKey(turned, played, midi);
  }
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
