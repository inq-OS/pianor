/**
 * What a lesson's staff writes along its notes beside their touch and their tempo (ft_1_39 slice 4): the pedal's line, the words
 * that say how to play or with which hand, *simile*, and chord symbols, whose chord the left hand plays under the tune.
 * Pure: no DOM, no engine. Never saved.
 */
import { midiToSpelling, spellingToMidi, type Spelling } from '../chart/pitch';
import { wordKind } from '../chart/words';
import type { LessonItem } from './lesson';
import { KEY_RANGE } from './keyRange';
import type { StaffWriting } from './parts';
import type { Performed } from './ornament';
import { beatsInBar, startsOf, strikesOf } from './strikes';
import { above } from './writing';

/** Each word a mark names, and a question asks for by what it means: what is written over the note. */
export const WORD_MARKS = {
  dolce: 'dolce', cantabile: 'cantabile', leggiero: 'leggiero', maestoso: 'maestoso', agitato: 'agitato', tranquillo: 'tranquillo',
  unaCorda: 'una corda', treCorde: 'tre corde', leftHand: 'm.s.', rightHand: 'm.d.',
} as const;
export type WordMark = keyof typeof WORD_MARKS;
export const isWordMark = (kind: string): kind is WordMark => kind in WORD_MARKS;
/** What a question may ask to find along a tune: the notes a word is meant for, or those with the pedal down or up. */
export const ALONG_ASKED = [...(Object.keys(WORD_MARKS) as WordMark[]), 'pedalDown', 'pedalUp'] as const;
export type AlongAsked = (typeof ALONG_ASKED)[number];

type Along = Pick<StaffWriting, 'words' | 'pedals'>;
/** Whether the pedal is down at the note `at`. */
export const isPedalled = ({ pedals = [] }: { pedals?: readonly (readonly [number, number])[] }, at: number): boolean => pedals.some(([from, to]) => at >= from && at <= to);
/** The word of `kind`'s sort that holds at the note `at`: a word holds to the next of its sort, and *simile* goes on with it. */
export const wordAt = (words: readonly (readonly [number, string])[], sort: ReturnType<typeof wordKind>, at: number): string | undefined => words.filter(([from, text]) => from <= at && wordKind(text) === sort && !isSimile(text)).at(-1)?.[1];

/** The places of the notes asked for by `asked`, in order. */
export function placesAsked(count: number, asked: AlongAsked, staff: Along): number[] {
  const places = Array.from({ length: count }, (_, i) => i);
  if (asked === 'pedalDown' || asked === 'pedalUp') return staff.pedals ? places.filter((at) => isPedalled(staff, at) === (asked === 'pedalDown')) : [];
  const text = WORD_MARKS[asked];
  return places.filter((at) => wordAt(staff.words ?? [], wordKind(text), at) === text);
}

/** `AX-3 provisional:` how Kiur plays the notes a word is meant for: how loud as a share of the plain notes, how long against them, and how much of its length each key is held where that is not the usual. */
export const WORD_PLAYED: Readonly<Partial<Record<WordMark, { readonly loud?: number; readonly slow?: number; readonly hold?: number }>>> = {
  dolce: { loud: 0.7, hold: 1 }, cantabile: { loud: 1.1, slow: 1.1, hold: 1 }, leggiero: { loud: 0.75, slow: 0.85, hold: 0.45 }, maestoso: { loud: 1.35, slow: 1.35 },
  agitato: { loud: 1.2, slow: 0.7 }, tranquillo: { loud: 0.75, slow: 1.35, hold: 1 }, unaCorda: { loud: 0.6 },
};
/** What the words over a staff do to the note `at` as Kiur plays it. */
export function wordPlay(words: readonly (readonly [number, string])[], at: number): { loud: number; slow: number; hold: number | null } {
  const own = (Object.keys(WORD_PLAYED) as WordMark[]).filter((mark) => wordAt(words, wordKind(WORD_MARKS[mark]), at) === WORD_MARKS[mark]).map((mark) => WORD_PLAYED[mark]!);
  return { loud: own.reduce((all, { loud = 1 }) => all * loud, 1), slow: own.reduce((all, { slow = 1 }) => all * slow, 1), hold: own.find(({ hold }) => hold !== undefined)?.hold ?? null };
}

export const isSimile = (text: string): boolean => ['sim.', 'simile'].includes(text);
/** The signs of how a note is touched that *simile* goes on with. */
const GOES_ON: readonly string[] = ['staccatissimo', 'staccato', 'tenuto', 'accent', 'marcato'];
type Signed = Pick<LessonItem, 'signs' | 'words' | 'beats' | 'measure'>;
/** An item with the signs that each *simile* leaves out written in: from there to the next one each note has those of the note before it on the same beat of its bar, or the one sign all the notes before it have. */
export function withSimile<T extends Signed>(item: T, count: number): T {
  const { words = [], beats, measure } = item, from = words.filter(([at, text]) => isSimile(text) && at < count).map(([at]) => at);
  if (from.length === 0) return item;
  const starts = beats ? startsOf(beats) : Array.from({ length: count }, (_, i) => i), bar = beatsInBar(measure), range = (first: number, end: number) => Array.from({ length: end - first }, (_, i) => first + i);
  let signs = item.signs ?? [];
  from.forEach((start, s) => {
    const own = (at: number) => signs.filter(([on, sign]) => on === at && GOES_ON.includes(sign)).map(([, sign]) => sign);
    // after one *simile* the next goes on from the signs written since
    const since = from[s - 1] ?? 0, again = s === 0 ? undefined : item.signs?.find(([on, sign]) => on > since && on < start && GOES_ON.includes(sign))?.[0];
    const before = range(again ?? since, start), first = own(before[0] ?? 0), alike = before.every((at) => String(own(at)) === String(first));
    const more = range(start, from[s + 1] ?? count).flatMap((at) => {
      if (own(at).length > 0) return [];
      const like = before.filter((b) => starts[b]! % bar === starts[at]! % bar).at(-1);
      return (alike ? first : like === undefined ? [] : own(like)).map((sign) => [at, sign] as const);
    });
    signs = [...signs, ...more];
  });
  return { ...item, signs: [...signs].sort((a, b) => a[0] - b[0]) };
}
/** Whether a *simile* has signs before it to go on with. */
export const saysSimile = (item: Signed): boolean => (item.words ?? []).every(([at, text]) => !isSimile(text) || (item.signs ?? []).some(([on, sign]) => on < at && GOES_ON.includes(sign)));

/** The chords a lesson's lead sheet names, by what stands after the root: each note's letters and half steps over it. */
const LEAD_CHORDS: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  '': [[2, 4], [4, 7]], m: [[2, 3], [4, 7]], 7: [[2, 4], [4, 7], [6, 10]], m7: [[2, 3], [4, 7], [6, 10]], maj7: [[2, 4], [4, 7], [6, 11]],
};
const SYMBOL = /^([A-G])([b#]?)(|m|7|m7|maj7)$/;
export const isLeadSymbol = (text: string): boolean => SYMBOL.test(text);
/** The chord of a symbol as a left hand finds it nearest under a tune: its notes in the octave from C3, or where the tune `tune` is as low, in the one below, whichever of them is lowest. */
export function chordUnder(symbol: string, tune: number): Spelling[] {
  const [, step, sign, suffix] = SYMBOL.exec(symbol)!;
  const root: Spelling = { step: step as Spelling['step'], alter: sign === 'b' ? -1 : sign === '#' ? 1 : 0, octave: 3 };
  const chord = [root, ...LEAD_CHORDS[suffix!]!.map(([letters, keys]) => ({ ...above(root, letters, keys), octave: 3 }))].sort((a, b) => spellingToMidi(a) - spellingToMidi(b));
  return spellingToMidi(chord.at(-1)!) < tune ? chord : chord.map((note) => ({ ...note, octave: 2 }));
}

/** A chord symbol moved with the notes under it by `by` half steps; under its root's plainer name where the moved one cannot be written. */
export function movedSymbol(symbol: string, by: number, move: (note: Spelling) => Spelling | null): string {
  const [, step, sign, suffix] = SYMBOL.exec(symbol)!, root: Spelling = { step: step as Spelling['step'], alter: sign === 'b' ? -1 : sign === '#' ? 1 : 0, octave: 4 };
  const moved = move(root), { step: letter, alter } = moved && Math.abs(moved.alter) < 2 ? moved : midiToSpelling(spellingToMidi(root) + by);
  return `${letter}${alter < 0 ? 'b' : alter > 0 ? '#' : ''}${suffix}`;
}

/** The keys of a tune with its chord symbols, each chord struck under the tune's note it stands over; undefined where no symbol is over a note alone (a chord written out is played as it stands). */
export function ledBy(written: readonly Spelling[], { symbols = [], chords, beats }: Pick<StaffWriting, 'symbols' | 'chords' | 'beats'>): Performed | undefined {
  const strikes = strikesOf(written.length, chords), over = new Map(symbols);
  if (!strikes.some((strike) => strike.length === 1 && over.has(strike[0]!))) return undefined;
  const struck = strikes.map((strike) => {
    const at = strike[0]!, symbol = strike.length === 1 ? over.get(at) : undefined, under = symbol === undefined ? [] : chordUnder(symbol, spellingToMidi(written[at]!));
    return [...under.map((note) => ({ at, note })), ...strike.map((place) => ({ at: place, note: written[place]! }))];
  });
  return { path: struck.flat().map((key) => key.at), written: struck.flat().map((key) => key.note), lengths: strikes.map((_, s) => beats?.[s] ?? 1), chords: struck.map((strike) => strike.length) };
}
/** What is wrong with the chord symbols over `count` notes, or null. */
export function wrongSymbols(count: number, { symbols, chords, ties, rhythm, repeats, road, change, signs = [], graces, measure }: StaffWriting): string | null {
  if (!symbols) return null;
  if (ties || rhythm || repeats || road || change || graces || measure === 'whole' || signs.length > 0) return 'chord symbols go over plain notes written once';
  const firsts = strikesOf(count, chords).map((strike) => strike[0]!);
  // a chord is either written out everywhere or left to its symbol
  const alone = firsts.filter((at, s) => (firsts[s + 1] ?? count) === at + 1);
  if (alone.length < firsts.length && symbols.some(([at]) => alone.includes(at))) return 'chord symbols over notes alone beside chords written out';
  return symbols.some(([at, text], i) => !firsts.includes(at) || at <= (symbols[i - 1]?.[0] ?? -1) || !isLeadSymbol(text)) ? 'a chord symbol that is none, or over no strike' : null;
}
/** What is wrong with the chords the symbols ask for under the tune `written`, or null: one the keyboard has no room for under its note. */
export function wrongLead(written: readonly Spelling[], { symbols = [], chords }: Pick<StaffWriting, 'symbols' | 'chords'>): string | null {
  const alone = strikesOf(written.length, chords).filter((strike) => strike.length === 1).map(([at]) => at!), over = new Map(symbols);
  const fits = (at: number) => { const tune = spellingToMidi(written[at]!); return chordUnder(over.get(at)!, tune).map(spellingToMidi).every((key) => key < tune && key >= KEY_RANGE.low); };
  return alone.every((at) => !over.has(at) || fits(at)) ? null : 'a chord with no room under its note';
}
/** What is wrong with the pedal's line, or null: over two notes at least, each stretch after the one before. */
export function wrongPedals(count: number, { pedals, rhythm, ties }: StaffWriting): string | null {
  if (!pedals) return null;
  return rhythm || ties || pedals.some(([from, to], i) => to <= from || to >= count || from <= (pedals[i - 1]?.[1] ?? -1)) ? 'a pedal over no two of its notes, or two at once' : null;
}
