/**
 * The notes of a lesson struck together (ft_1_39 slice 4): an item's or a staff's notes are one list, and `chords` says how many
 * of them each strike holds. The keys of a chord may go down in any order: a key that is not the first one awaited is brought
 * forward, so what is played is always the front of the list. Pure: no DOM, no engine. Never saved.
 */
import type { LessonItem } from './lesson';
import { KEY_RANGE } from './keyRange';
import type { StaffWriting } from './parts';

/** The places of `count` notes by strike, a chord's together; with no `chords`, or ones that do not add up, each note alone. */
export function strikesOf(count: number, chords?: readonly number[]): number[][] {
  const sizes = chords && chords.reduce((sum, n) => sum + n, 0) === count ? chords : Array.from({ length: count }, () => 1);
  let at = 0;
  return sizes.map((size) => Array.from({ length: size }, () => at++));
}

/** The beats each strike lasts: two for a note tied into a second one, else one. */
export const beatsOf = (strikes: readonly (readonly number[])[], ties: readonly number[] = []): number[] => strikes.map((strike) => (strike.some((at) => ties.includes(at)) ? 2 : 1));
/** The beat each strike of notes, tied or not, begins on. */
export const startsOf = (beats: readonly number[]): number[] => beats.map((_, i) => beats.slice(0, i).reduce((sum, n) => sum + n, 0));

/** The quarters in a bar of a lesson's staff. */
export const beatsInBar = (measure: StaffWriting['measure']): number => (measure === 'three' ? 3 : 4);
/** The bar each strike stands in, `beats` long one after another, `inBar` of them a bar. */
export function startBars(beats: readonly number[], inBar: number): number[] {
  let at = 0;
  return beats.map((length) => {
    const bar = Math.floor(at / inBar);
    at += length;
    return bar;
  });
}

/** The places still to be struck in the strike that place `played` is in; empty once every note is played. */
export function strikeLeft(count: number, chords: readonly number[] | undefined, played: number): number[] {
  return (strikesOf(count, chords).find((strike) => strike.includes(played)) ?? []).filter((at) => at >= played);
}

/** The other keys of the chord awaited that may come first, for the keys of a short piano that stand in for them (ft_1_89 rule 7). */
export function strikeOthers({ answer, chords, played }: Pick<LessonItem, 'answer' | 'chords'> & { played: number }): number[] {
  return strikeLeft(answer.length, chords, played).filter((at) => at !== played).map((at) => answer[at]!);
}

/** The places on the staff of the `played` notes struck so far and of those awaited, the keys of a strike in whatever order they came: in two voices the staff keeps its notes' places. */
export function struckPlaces({ shown, answer, chords, played }: Pick<LessonItem, 'shown' | 'chords'> & { answer?: readonly number[]; played: number }): { struck: number[]; awaited: number[] } {
  const strikes = strikesOf(shown.length, chords), turned = answer?.length === shown.length ? answer : shown;
  const struck = strikes.flatMap((strike) => strike.filter((i) => i < played).map((i) => strike.find((at) => shown[at] === turned[i]) ?? i));
  return { struck, awaited: (strikes.find((strike) => strike.includes(played)) ?? []).filter((at) => !struck.includes(at)) };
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

/** Whether what is asked begins with the one note shown, struck alone (a scale's tonic, a figure's first note, not a chord's root): it is one note, drawn once. What is found by ear may begin with that note struck again. */
export const startsShown = ({ shown, answer, chords, heard }: Pick<LessonItem, 'shown' | 'answer' | 'chords' | 'heard'>): boolean => !heard && shown.length === 1 && (chords?.[0] ?? 1) === 1 && answer[0] === shown[0];

/** The notes as they are written, whatever order a chord's keys were struck in: each strike from its lowest up. */
export function asWritten(notes: readonly number[], chords?: readonly number[]): number[] {
  return strikesOf(notes.length, chords).flatMap((strike) => strike.map((i) => notes[i]!).sort((a, b) => a - b));
}

/** `AX-3 provisional:` the lowest key of the right hand over a bass (E3). */
const OVER_BASS_FROM = 52;
/** Every octave of a key on the keyboard. */
const octavesOf = (key: number): number[] => Array.from({ length: 11 }, (_, i) => (key % 12) + 12 * i).filter((midi) => midi >= KEY_RANGE.low && midi <= KEY_RANGE.high);

/** Whether a chord's keys, its bass first when it is a slash chord, stand as the item lets them turn. */
function mayStand(keys: readonly number[], turns: LessonItem['turns'], low: number, tune: number): boolean {
  // under a tune only the chord turns
  if (turns === 'underTune') return keys.at(-1) === tune && (keys.length === 1 || (keys.at(-2)! < tune && mayStand([...keys.slice(0, -1)].sort((a, b) => a - b), 'anywhere', low, tune)));
  // a slash chord's bass is a hand of its own: any octave under the chord
  const over = turns === 'overBass' ? keys.slice(1) : keys, lowest = Math.min(...over), span = Math.max(...over) - lowest;
  if (turns === 'open') return lowest === low && span > 12 && span < 24;
  if (span >= 12) return false;
  if (turns === 'overBass') return keys[0]! < lowest && lowest >= OVER_BASS_FROM;
  if (turns === 'octaves') return (lowest - keys[0]!) % 12 === 0;
  return turns === 'anywhere' || (turns === 'overRoot' ? lowest === low : lowest >= low);
}

/**
 * The chord struck now turned to a voicing that holds `midi` and every key of it struck so far, whichever of its notes each
 * turns out to be (the C of Am/C may be the bass or the chord's own), the item's other chords as they are; the one that keeps
 * the most keys and moves the others least, or null when there is none.
 */
function turnedTo(item: LessonItem, played: number, midi: number): LessonItem | null {
  const now = strikesOf(item.answer.length, item.chords).find((strike) => strike.includes(played)) ?? [];
  const before = now.filter((i) => i < played).map((i) => item.answer[i]!), struck = [...before, midi];
  if (before.includes(midi)) return null;
  // the notes from the lowest up: a slash chord's bass comes first
  const notes = [...now].sort((a, b) => item.answer[a]! - item.answer[b]!);
  let ways: (readonly number[])[] = [[]];
  for (const i of notes) ways = ways.flatMap((way) => octavesOf(item.answer[i]!).map((key) => [...way, key]));
  const moves = (way: readonly number[]) => way.reduce((sum, key, i) => sum + (key === item.answer[notes[i]!] ? 0 : 100 + Math.abs(key - item.answer[notes[i]!]!)), 0);
  const [best] = ways.filter((way) => struck.every((key) => way.includes(key)) && mayStand(way, item.turns, item.shown[0]!, item.answer[notes.at(-1)!]!)).sort((a, b) => moves(a) - moves(b));
  if (!best) return null;
  // the keys struck keep their places, the others follow
  const order = [...struck.map((key) => best.indexOf(key)), ...best.flatMap((key, i) => (struck.includes(key) ? [] : [i]))];
  const placed = <T>(list: readonly T[], at: (from: number, key: number) => T): T[] => list.map((value, i) => (now.includes(i) ? at(notes[order[now.indexOf(i)]!]!, best[order[now.indexOf(i)]!]!) : value));
  const { spelled } = item;
  return {
    ...item,
    answer: placed(item.answer, (_, key) => key),
    ...(spelled ? { spelled: { ...spelled, answer: placed(spelled.answer, (from, key) => ({ ...spelled.answer[from]!, octave: spelled.answer[from]!.octave + (key - item.answer[from]!) / 12 })) } } : {}),
  };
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
  // but in two voices the staff keeps them: which note is the lower voice's is told by its place
  const own = !item.lower && item.shown.length === item.answer.length && item.shown.every((note, i) => note === item.answer[i]);
  return {
    ...item,
    answer: turn(item.answer),
    // beside an ornament each key says its own place on the staff
    ...(item.path && item.lengths ? { path: turn(item.path) } : {}),
    ...(own ? { shown: turn(item.shown) } : {}),
    ...(spelled ? { spelled: { shown: own ? turn(spelled.shown) : spelled.shown, answer: turn(spelled.answer) } } : {}),
    ...(fingers ? { fingers: { shown: own ? turn(fingers.shown) : fingers.shown, answer: turn(fingers.answer) } } : {}),
  };
}
