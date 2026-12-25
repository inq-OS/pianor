/**
 * What a lesson's staff writes beside its notes (ft_1_39 slice 4): how long each strike lasts, the signs on the notes (a dot, an
 * accent, a fermata, how loud) and the bars played twice; and what the
 * repeats make of the notes: the order they are played in. How it all sounds: `sounds.ts`. Pure: no DOM, no engine. Never saved.
 */
import { z } from 'zod';
import { DYNAMICS, type Dynamic } from '../chart/dynamics';
import type { LessonItem } from './lesson';
import type { StaffWriting } from './parts';

/** How long a strike may last, in quarters. */
const LENGTHS: readonly number[] = [0.5, 1, 1.5, 2, 3, 4];
/** The signs a note may carry: how it is touched, and how loud it is from there on. */
export const STAFF_SIGNS = ['staccato', 'accent', 'fermata', ...DYNAMICS] as const;
export type StaffSign = (typeof STAFF_SIGNS)[number];
export const isLoudness = (sign: StaffSign): sign is Dynamic => (DYNAMICS as readonly string[]).includes(sign);

export const beatsSchema = z.array(z.number().refine((length) => LENGTHS.includes(length), { message: 'a length the staff does not write' })).min(1);
export const signsSchema = z.array(z.tuple([z.number().int().min(0), z.enum(STAFF_SIGNS)])).min(1);
/** Bars played twice, by their places from 0; with `endings` the last of them the first time only, and the bar after it in its place the second time. */
export const repeatsSchema = z.array(z.object({ from: z.number().int().min(0), to: z.number().int().min(0), endings: z.literal(true).exactOptional() }).strict()).min(1);
export type BarsTwice = z.infer<typeof repeatsSchema>[number];

type Written = Pick<StaffWriting, 'beats' | 'signs' | 'repeats' | 'chords' | 'ties' | 'rhythm' | 'measure' | 'change'>;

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
/** The lengths of the strikes, a quarter each where none are written. */
const lengthsOf = (count: number, { beats, chords }: Pick<Written, 'beats' | 'chords'>): readonly number[] => beats ?? Array.from({ length: chords?.length ?? count }, () => 1);

function wrongLengths(count: number, { beats, chords, ties, rhythm, measure, change }: Written): string | null {
  if (!beats) return null;
  if (ties || rhythm || change || measure === 'whole') return 'lengths go over plain notes';
  if (beats.length !== (chords?.length ?? count)) return 'other than one length for each strike';
  let at = 0;
  const bar = beatsInBar(measure);
  for (const length of beats) {
    if ((at % bar) + length > bar) return 'a length over a bar line';
    at += length;
  }
  return at % bar === 0 ? null : 'a last bar that is not full';
}
function wrongSigns(count: number, { signs, rhythm }: Written): string | null {
  if (!signs) return null;
  if (rhythm) return 'signs on a rhythm';
  const said = signs.map(([at, sign]) => `${at} ${isLoudness(sign) ? 'loudness' : sign}`);
  if (signs.some(([at], i) => at < (signs[i - 1]?.[0] ?? 0))) return 'signs out of the order of their notes';
  return signs.some(([at]) => at >= count) || new Set(said).size !== said.length ? 'a sign past its notes, or one written twice' : null;
}
function wrongRepeats(count: number, { repeats, chords, ties, rhythm, change, measure, ...staff }: Written): string | null {
  if (!repeats) return null;
  if (chords || ties || rhythm || change || measure === 'whole') return 'repeats go over notes struck one by one';
  const beats = lengthsOf(count, staff), total = beats.reduce((sum, n) => sum + n, 0), bars = total / beatsInBar(measure);
  if (!Number.isInteger(bars)) return 'a repeat in bars that are not full';
  const last = ({ to, endings }: BarsTwice) => (endings ? to + 1 : to);
  const wrong = repeats.some((r, i) => r.to < r.from || (r.endings && r.to === r.from) || last(r) >= bars || (i > 0 && r.from <= last(repeats[i - 1]!)));
  return wrong ? 'a repeat that is not over its bars, or meets another' : null;
}
/** What is wrong with the lengths, the signs or the repeats written over `count` notes, or null. */
export const wrongPhrase = (count: number, staff: Written): string | null => wrongLengths(count, staff) ?? wrongSigns(count, staff) ?? wrongRepeats(count, staff);

/** The notes of a staff with repeats by their places, in the order they are played; undefined where they are played as they stand. */
export function playedPath(count: number, { repeats, beats, measure }: Pick<Written, 'repeats' | 'beats' | 'measure'>): number[] | undefined {
  if (!repeats) return undefined;
  const bars = startBars(lengthsOf(count, { ...(beats ? { beats } : {}) }), beatsInBar(measure)), last = bars.at(-1)!;
  const order: number[] = [];
  for (let bar = 0; bar <= last; bar++) {
    order.push(bar);
    const twice = repeats.find((r) => r.to === bar);
    if (twice) for (let again = twice.from; again <= (twice.endings ? bar - 1 : bar); again++) order.push(again);
  }
  return order.flatMap((bar) => bars.flatMap((b, i) => (b === bar ? [i] : [])));
}

/** The place on the staff of the answer's note `at`. */
export const headOf = ({ path }: Pick<LessonItem, 'path'>, at: number): number => path?.[at] ?? at;
/**
 * Which of a staff's notes are done once `played` of the answer's are: each note the answer comes to, until the student has gone back
 * over it to play it again.
 */
export function doneHeads({ path = [] }: Pick<LessonItem, 'path'>, played: number): ReadonlySet<number> {
  const last = new Map(path.slice(0, played).map((head, i) => [head, i]));
  // the last place where the way went back: what lies after it on the staff, and comes again, is still to be played
  const back = path.reduce((at, head, i) => (i > 0 && i < played && head < path[i - 1]! ? i : at), -1);
  return new Set([...last].flatMap(([head, i]) => (back < 0 || i >= back || !path.includes(head, played) ? [head] : [])));
}
/** Whether a slur joins this note to the next one written. */
export const isJoined = ({ slurs = [] }: Pick<LessonItem, 'slurs'>, head: number): boolean => slurs.some(([from, to]) => head >= from && head < to);
export const hasSign = ({ signs = [] }: Pick<LessonItem, 'signs'>, head: number, sign: StaffSign): boolean => signs.some(([at, s]) => at === head && s === sign);

/** The notes of the one later bar that says the first one again, note for note and as long, by their places; null when none does, or two do. */
export function motifAgain({ notes, beats, measure }: { notes: string; beats: readonly number[]; measure?: StaffWriting['measure'] }): number[] | null {
  const names = notes.split(' '), bars = startBars(beats, beatsInBar(measure));
  const inBar = (bar: number) => bars.flatMap((b, i) => (b === bar ? [i] : [])), says = (at: readonly number[]) => at.map((i) => `${names[i]}:${beats[i]}`).join(' ');
  const same = Array.from({ length: bars.at(-1)! }, (_, i) => inBar(i + 1)).filter((bar) => says(bar) === says(inBar(0)));
  return same.length === 1 ? same[0]! : null;
}
