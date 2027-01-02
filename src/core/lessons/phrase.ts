/**
 * What a lesson's staff writes beside its notes (ft_1_39 slice 4): how long each strike lasts, the signs on the notes (a dot, an
 * accent, a fermata, how loud), the hairpins, words, octave lines and clefs along them, the bars played twice and the signs that send
 * the player round the piece; and what the last two make of the notes: the order they are played in. How it all sounds: `sounds.ts`.
 * Pure: no DOM, no engine. Never saved.
 */
import { z } from 'zod';
import { opposedMark, type Articulation } from '../chart/articulations';
import { HAIRPINS } from '../chart/directions';
import { DYNAMICS, SUDDENS, type Dynamic, type Sudden } from '../chart/dynamics';
import { OCTAVE_LINES } from '../chart/octaveLines';
import { playedRanges, ROAD_SIGNS, roadProblem } from '../chart/roadMap';
import type { Chart } from '../chart/schema';
import { tempoFromWords, wordKind, type WordKind } from '../chart/words';
import type { LessonItem } from './lesson';
import { wrongVoices } from './form';
import { isLeadSymbol, saysSimile, wrongPedals, wrongSymbols } from './along';
import { isOrnamentSign, ORNAMENT_SIGNS, wrongOrnaments } from './ornament';
import type { StaffWriting } from './parts';
import { beatsInBar, startBars } from './strikes';

/** How long a strike may last, in quarters. */
const LENGTHS: readonly number[] = [0.5, 1, 1.5, 2, 3, 4];
/** The signs a note may carry: how it is touched, how hard it alone is struck, how loud it is from there on, and its ornament (`ornament.ts`). */
export const STAFF_SIGNS = ['staccatissimo', 'staccato', 'tenuto', 'accent', 'marcato', 'fermata', ...SUDDENS, ...DYNAMICS, ...ORNAMENT_SIGNS] as const;
export type StaffSign = (typeof STAFF_SIGNS)[number];
export const isSuddenSign = (sign: StaffSign): sign is Sudden => (SUDDENS as readonly string[]).includes(sign);
/** The signs that ask a note to stand out from the ones beside it. */
const STRONG: readonly StaffSign[] = ['accent', 'marcato', ...SUDDENS];
export const isStrong = (sign: StaffSign): boolean => STRONG.includes(sign);
export const isLoudness = (sign: StaffSign): sign is Dynamic => (DYNAMICS as readonly string[]).includes(sign);

export const beatsSchema = z.array(z.number().refine((length) => LENGTHS.includes(length), { message: 'a length the staff does not write' })).min(1);
export const signsSchema = z.array(z.tuple([z.number().int().min(0), z.enum(STAFF_SIGNS)])).min(1);
/** Bars played twice, by their places from 0; with `endings` the last of them the first time only, and the bar after it in its place the second time. */
export const repeatsSchema = z.array(z.object({ from: z.number().int().min(0), to: z.number().int().min(0), endings: z.literal(true).exactOptional() }).strict()).min(1);
export type BarsTwice = z.infer<typeof repeatsSchema>[number];
const place = z.number().int().min(0);
/** The first and the last note of each hairpin, and which way it goes. */
export const hairpinsSchema = z.array(z.tuple([place, place, z.enum(HAIRPINS)])).min(1);
/** The first and the last note of each stretch the pedal is held down. */
export const pedalsSchema = z.array(z.tuple([place, place])).min(1);
/** The notes of the lower of two voices on one staff. */
export const lowerSchema = z.array(place).min(1);
/** The chord symbols over the notes ("C", "G7"). */
export const symbolsSchema = z.array(z.tuple([place, z.string().refine(isLeadSymbol, { message: 'a chord symbol a lesson does not know' })])).min(1);
/** The words over a note: how fast from there on, or what the tempo does; how to play, with which hand, the left pedal. */
export const wordsSchema = z.array(z.tuple([place, z.string()])).min(1);
/** The signs that send the player round the piece, by their bars from 0 (`chart/roadMap.ts`). */
export const roadSchema = z.array(z.object({ sign: z.enum(ROAD_SIGNS), bar: place }).strict()).min(1);
/** The note each new clef stands before; the staff begins in the other one. */
export const clefChangesSchema = z.array(z.tuple([place, z.enum(['treble', 'bass'])])).min(1);
/** The first and the last note under each octave line; the notes are named as they sound. */
export const octavesSchema = z.array(z.tuple([place, place, z.enum(OCTAVE_LINES)])).min(1);

/** The small notes before a note, by their names, played quickly before it. */
export const gracesSchema = (names: z.ZodType<string>) => z.array(z.tuple([place, names])).min(1);

/** What is written over a phrase's notes, by its fields. */
export const PHRASE_FIELDS = ['beats', 'signs', 'repeats', 'hairpins', 'words', 'road', 'clefChanges', 'octaves', 'graces', 'pedals', 'symbols', 'lower'] as const;
type PhraseField = (typeof PHRASE_FIELDS)[number];
/** Only what is written over the notes, and of that only what is there. */
export const phraseWriting = <T extends object>(staff: T): Pick<T, PhraseField & keyof T> =>
  Object.fromEntries(PHRASE_FIELDS.flatMap((field) => { const value = (staff as Record<string, unknown>)[field]; return value === undefined ? [] : [[field, value]]; })) as Pick<T, PhraseField & keyof T>;
/** Whether something is written over the notes. */
export const hasPhraseWriting = (staff: object): boolean => Object.keys(phraseWriting(staff)).length > 0;

type Written = Pick<StaffWriting, PhraseField | 'chords' | 'ties' | 'rhythm' | 'measure' | 'change' | 'clefs' | 'fifths'>;
/** What the words over a staff may say: its tempo, how to play, which hand, the left pedal. */
const WORD_KINDS: readonly (WordKind | undefined)[] = ['tempo', 'slower', 'faster', 'held', 'quicker', 'back', 'first', 'character', 'loudness', 'hand', 'pedal'];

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
  const said = signs.map(([at, sign]) => `${at} ${isLoudness(sign) || isSuddenSign(sign) ? 'loudness' : sign}`);
  if (signs.some(([at], i) => at < (signs[i - 1]?.[0] ?? 0))) return 'signs out of the order of their notes';
  const touches = (at: number) => new Set(signs.flatMap(([on, sign]) => (on === at && !isLoudness(sign) && !isSuddenSign(sign) && !isOrnamentSign(sign) ? [sign] : [])));
  if (signs.some(([at, sign]) => opposedMark(sign as Articulation, touches(at)))) return 'two signs on one note that say opposite things';
  return signs.some(([at]) => at >= count) || new Set(said).size !== said.length ? 'a sign past its notes, or one written twice' : null;
}
/** What is wrong with the hairpins, words, octave lines and clefs along the notes. */
function wrongAlong(count: number, { hairpins, signs, words, octaves, clefChanges, chords, ties, rhythm, clefs }: Written): string | null {
  if (!hairpins && !words && !octaves && !clefChanges) return null;
  if (chords || ties || rhythm) return 'hairpins, words, octave lines and clefs go along notes struck one by one';
  for (const spans of [hairpins, octaves]) if (spans?.some(([from, to], i) => to <= from || to >= count || from < (spans[i - 1]?.[1] ?? 0) || (spans === octaves && from === spans[i - 1]?.[1]))) return 'a hairpin or an octave line that is over no two of its notes, or meets another';
  // the staff draws a loudness after its hairpin, and none fits inside one
  if (hairpins?.some(([from, to]) => signs?.some(([at, sign]) => at > from && at <= to && (isLoudness(sign) || isSuddenSign(sign))))) return 'a loudness inside a hairpin: write it on the note after';
  if (words?.some(([at, text], i) => at >= count || at <= (words[i - 1]?.[0] ?? -1) || (metronomeOf(text) === null && !WORD_KINDS.includes(wordKind(text))))) return 'words the game does not know, past their notes or out of their order';
  if (clefChanges && (clefs || octaves)) return 'a staff whose clef changes names its clefs itself';
  return clefChanges?.some(([at, clef], i) => at >= count || at <= (clefChanges[i - 1]?.[0] ?? 0) || clef === clefChanges[i - 1]?.[1]) ? 'a clef that does not change, or not before one of its later notes' : null;
}
/** The bars played twice, and their two endings, as a chart has them. */
export const chartRepeats = (repeats: readonly BarsTwice[]): NonNullable<Chart['repeats']> => repeats.map(({ from, to, endings }) => ({ startBar: from, endBar: to, ...(endings ? { endings: { first: { startBar: to, endBar: to }, second: { startBar: to + 1, endBar: to + 1 } } } : {}) }));

function wrongRepeats(count: number, { repeats, road, chords, ties, rhythm, change, measure, ...staff }: Written): string | null {
  if (!repeats && !road) return null;
  if (chords || ties || rhythm || change || measure === 'whole') return 'repeats go over notes struck one by one';
  const beats = lengthsOf(count, staff), total = beats.reduce((sum, n) => sum + n, 0), bars = total / beatsInBar(measure);
  if (!Number.isInteger(bars)) return 'a repeat in bars that are not full';
  if (road?.some(({ bar }) => bar >= bars)) return 'a sign past its bars';
  return (repeats ? wrongTwice(repeats, bars) : null) ?? (road ? roadProblem(road, repeats && chartRepeats(repeats), bars) ?? null : null);
}
function wrongTwice(repeats: readonly BarsTwice[], bars: number): string | null {
  const last = ({ to, endings }: BarsTwice) => (endings ? to + 1 : to);
  const wrong = repeats.some((r, i) => r.to < r.from || (r.endings && r.to === r.from) || last(r) >= bars || (i > 0 && r.from <= last(repeats[i - 1]!)));
  return wrong ? 'a repeat that is not over its bars, or meets another' : null;
}
/** What is wrong with the lengths, the signs or the repeats written over `count` notes (`midis`, their keys), or null. */
export const wrongPhrase = (count: number, staff: Written, midis?: readonly number[]): string | null => wrongLengths(count, staff) ?? wrongSigns(count, staff) ?? wrongAlong(count, staff) ?? wrongRepeats(count, staff) ?? wrongOrnaments(count, staff) ?? wrongPedals(count, staff) ?? wrongSymbols(count, staff) ?? wrongVoices(count, staff, midis);

/** The notes of a staff with repeats or with signs that send the player round it by their places, in the order they are played; undefined where they are played as they stand. */
export function playedPath(count: number, { repeats, road, beats, measure }: Pick<Written, 'repeats' | 'road' | 'beats' | 'measure'>): number[] | undefined {
  if (!repeats && !road) return undefined;
  const starts = startBars(lengthsOf(count, { ...(beats ? { beats } : {}) }), beatsInBar(measure));
  const bars = Array.from({ length: starts.at(-1)! + 1 }, (_, index) => ({ index, startTick: index, endTick: index + 1 }));
  return playedRanges({ bars, repeats: chartRepeats(repeats ?? []), roadMap: road }).flatMap(([from, to]) => bars.slice(from, to + 1)).flatMap(({ index }) => starts.flatMap((bar, i) => (bar === index ? [i] : [])));
}

/** The quarters a minute a metronome mark says ("♩ = 80"); null for other words. */
export const metronomeOf = (text: string): number | null => { const said = /^♩ = (\d{2,3})$/.exec(text)?.[1]; return said === undefined ? null : Number(said); };
/** The tempo a word or a metronome mark names, in quarters a minute. */
export const tempoOf = (text: string): number | undefined => metronomeOf(text) ?? tempoFromWords(text);
/** Of the words over a staff the ones that say how fast it goes, or what it does to its tempo. */
export const paceWords = <T extends readonly [number, string]>(words: readonly T[]): T[] => words.filter(([, text]) => metronomeOf(text) !== null || !['character', 'loudness', 'hand', 'pedal'].includes(wordKind(text) ?? ''));
/** `AX-3 provisional:` the fewest notes a change of loudness or of pace is told by, and a pace before it. */
const FEWEST_TOLD = 3;
/** What of the writing over `count` notes a judge of touch could not tell, or null: a hairpin, a change of pace, the pace before it or one a metronome mark says over too few notes. */
export function untoldTouch(count: number, { hairpins = [], words: written = [], signs = [], graces, symbols }: Pick<Written, 'hairpins' | 'words' | 'signs' | 'graces' | 'symbols'>): string | null {
  const words = paceWords(written);
  if (symbols) return 'chords under a tune';
  if (!saysSimile({ signs, words: written })) return 'a simile with nothing before it to go on with';
  if (words.length > 0 && (graces || signs.some(([, sign]) => isOrnamentSign(sign) && sign !== 'courtesy'))) return 'an ornament beside a change of pace, by which it is told';
  if (hairpins.some(([from, to]) => to - from < FEWEST_TOLD)) return 'a hairpin over too few notes to be heard';
  if (words.length === 0) return null;
  const from = [0, ...words.map(([at]) => at), count];
  if (words.some(([, text]) => metronomeOf(text) !== null)) return words[0]![0] > 0 || words.some(([, text]) => metronomeOf(text) === null) || from.slice(2).some((at, i) => at - from[i + 1]! <= FEWEST_TOLD) ? 'a metronome mark beside other words, or over too few notes' : null;
  return words.some(([, text]) => wordKind(text) === 'tempo' || wordKind(text) === 'held' || wordKind(text) === 'quicker') || from.slice(1).some((at, i) => at - from[i]! < FEWEST_TOLD) ? 'a pace that cannot be told: three notes at least before each word and after it, and no tempo by name' : null;
}

/** The place on the staff of the answer's note `at`. */
export const headOf = ({ path }: Pick<LessonItem, 'path'>, at: number): number => path?.[at] ?? at;
/**
 * Which of a staff's notes are done once `played` of the answer's are: each note the answer comes to, until the student has gone back
 * over it: then all from there on wait again, also those that do not come again, or the colours would tell the way.
 */
export function doneHeads({ path = [], lengths }: Pick<LessonItem, 'path' | 'lengths'>, played: number): ReadonlySet<number> {
  // an ornament's note is done with the last of its keys
  if (lengths) return new Set(path.slice(0, played).filter((head) => head !== path[played]));
  // the last place where the way went back to a note played before
  const back = played < path.length ? path.reduce((at, head, i) => (i > 0 && i < played && head < path[i - 1]! && path.indexOf(head) < i ? i : at), 0) : 0;
  return new Set(path.slice(0, played).filter((head, i) => i >= back || head < path[back]!));
}
/** Whether a slur joins this note to the next one written. */
export const isJoined = ({ slurs = [] }: Pick<LessonItem, 'slurs'>, head: number): boolean => slurs.some(([from, to]) => head >= from && head < to);
export const hasSign = ({ signs = [] }: Pick<LessonItem, 'signs'>, head: number, sign: StaffSign): boolean => signs.some(([at, s]) => at === head && s === sign);

/** Whether a note is played portato: a dot with a line, or on a note under a slur. */
export const isPortato = (item: Pick<LessonItem, 'slurs' | 'signs'>, head: number): boolean => hasSign(item, head, 'staccato') && (hasSign(item, head, 'tenuto') || (item.slurs ?? []).some(([from, to]) => head >= from && head <= to));

/** The notes of the one later bar that says the first one again, note for note and as long, by their places; null when none does, or two do. */
export function motifAgain({ notes, beats, measure }: { notes: string; beats: readonly number[]; measure?: StaffWriting['measure'] }): number[] | null {
  const names = notes.split(' '), bars = startBars(beats, beatsInBar(measure));
  const inBar = (bar: number) => bars.flatMap((b, i) => (b === bar ? [i] : [])), says = (at: readonly number[]) => at.map((i) => `${names[i]}:${beats[i]}`).join(' ');
  const same = Array.from({ length: bars.at(-1)! }, (_, i) => inBar(i + 1)).filter((bar) => says(bar) === says(inBar(0)));
  return same.length === 1 ? same[0]! : null;
}
