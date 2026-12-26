/**
 * The parts a tune is made of (ft_1_39 slice 4): A and B and the A that comes back, a theme and its variation, a verse and a
 * chorus, the themes of a sonata's movement, told by the notes alone; and the two voices one hand plays on one staff. Pure: no DOM, no engine. Never saved.
 */
import { noteName, spellingToMidi, type Spelling } from '../chart/pitch';
import type { StaffWriting } from './parts';
import { beatsInBar, startsOf, strikesOf } from './strikes';

/** What a mark may call a part of a tune. */
export const FORM_MARKS = ['partA', 'partB', 'partC', 'partAgain', 'theme', 'variation', 'verse', 'chorus', 'newNote', 'exposition', 'development', 'recapitulation', 'firstTheme', 'secondAway', 'secondHome'] as const;
export type FormMark = (typeof FORM_MARKS)[number];
export const isFormMark = (kind: string): kind is FormMark => (FORM_MARKS as readonly string[]).includes(kind);
/** The part of a tune a question asks for: one by its letter, the first come back, what is sung between, what a sonata's movement does with its themes and how its second one comes home, or the notes a variation adds to its theme. */
export const FORM_ASKED = ['partB', 'partC', 'partAgain', 'chorus', 'verseTwo', 'newNotes', 'development', 'recapitulation', 'secondAway', 'secondHome'] as const;
export type FormAsked = (typeof FORM_ASKED)[number];
export const isFormAsked = (asked: string): asked is FormAsked => (FORM_ASKED as readonly string[]).includes(asked);

interface Tune { readonly written: readonly Spelling[]; readonly beats: readonly number[] }
/** Notes `from` to `to` as one text: their names and lengths. */
const said = ({ written, beats }: Tune, from: number, to: number): string => written.slice(from, to + 1).map((note, i) => `${noteName(note)}:${beats[from + i]}`).join(' ');
const lasts = (beats: readonly number[], from: number, to: number): number => beats.slice(from, to + 1).reduce((sum, n) => sum + n, 0);
/** The notes of the variation from `from` to `to` that are the theme's own, each on its beat; null where one is missing. */
function themeIn({ written, beats }: Tune, end: number, from: number): number[] | null {
  const starts = startsOf(beats), found = written.slice(0, end + 1).map((note, i) => written.findIndex((own, at) => at >= from && starts[at] === starts[from]! + starts[i]! && spellingToMidi(own) === spellingToMidi(note)));
  return found.includes(-1) ? null : found;
}

/** Whether a note is one a variation adds: the variation is the tune's second half, on the beats of the first. */
function isNew(tune: Tune, at: number): boolean {
  const starts = startsOf(tune.beats), from = starts.indexOf(lasts(tune.beats, 0, tune.beats.length - 1) / 2), theme = from > 0 ? themeIn(tune, from - 1, from) : null;
  return theme !== null && at >= from && !theme.includes(at);
}

/** Whether the notes from `away` are the `count` notes from `home` a fifth higher or a fourth lower, in the same lengths: the second theme in the key it is first heard in. */
function isAway({ written, beats }: Tune, home: number, away: number, count: number): boolean {
  if (count < 2 || Math.min(home, away) < 0 || Math.max(home, away) + count > written.length) return false;
  const apart = Array.from({ length: count }, (_, i) => spellingToMidi(written[away + i]!) - spellingToMidi(written[home + i]!));
  return (apart[0] === 7 || apart[0] === -5) && apart.every((keys, i) => keys === apart[0] && beats[away + i] === beats[home + i]);
}
/** Whether the first `count` notes, two themes, come back from `at`: the first theme as it was, the second in the first one's key. */
const comesHome = (tune: Tune, count: number, at: number): boolean =>
  at > count && at + count <= tune.written.length && Array.from({ length: count }, (_, first) => first).some((first) => first > 1 && said(tune, 0, first - 1) === said(tune, at, at + first - 1) && isAway(tune, at + first, first, count - first));

/** Whether the notes from `from` to `to` are what a mark of a sonata's movement calls them. */
function sonataMarkRight(kind: 'exposition' | 'development' | 'recapitulation' | 'firstTheme' | 'secondAway' | 'secondHome', from: number, to: number, tune: Tune): boolean {
  const count = to - from + 1, starts = tune.written.map((_, at) => at);
  switch (kind) {
    case 'exposition': return from === 0 && starts.some((at) => comesHome(tune, count, at));
    case 'development': return from > 0 && comesHome(tune, from, to + 1);
    case 'recapitulation': return comesHome(tune, count, from);
    case 'firstTheme': return from === 0 || (from >= count && said(tune, from, to) === said(tune, 0, count - 1));
    case 'secondAway': return starts.some((at) => at > to && isAway(tune, at, from, count));
    case 'secondHome': return starts.some((at) => at + count <= from && isAway(tune, from, at, count));
  }
}

/** Whether the notes from `from` to `to` are the part a mark calls them. */
export function formMarkRight(kind: FormMark, from: number, to: number, tune: Tune): boolean {
  const own = said(tune, from, to), again = own === said(tune, 0, to - from);
  if (kind === 'newNote') return from === to && isNew(tune, from);
  if (to <= from) return false;
  if (kind === 'exposition' || kind === 'development' || kind === 'recapitulation' || kind === 'firstTheme' || kind === 'secondAway' || kind === 'secondHome') return sonataMarkRight(kind, from, to, tune);
  if (kind === 'partA' || kind === 'theme') return from === 0;
  if (kind === 'partAgain') return from > to - from && again;
  if (kind === 'verse' || kind === 'chorus') return tune.written.some((_, at) => Math.abs(at - from) > to - from && said(tune, at, at + to - from) === own) === (kind === 'chorus');
  if (kind !== 'variation') return from > 0 && !again;
  const end = tune.written.findIndex((_, i) => lasts(tune.beats, 0, i) === lasts(tune.beats, from, to));
  return from > 0 && !again && end >= 0 && end < from && themeIn(tune, end, from) !== null;
}

/** The places of the part asked for in a tune whose later parts start at `parts`; null where it has none. */
export function partAsked(asked: FormAsked, tune: Tune, parts: readonly number[]): number[] | null {
  const from = [0, ...parts], spans = from.map((at, i) => [at, (from[i + 1] ?? tune.written.length) - 1] as const), texts = spans.map(([first, last]) => said(tune, first, last));
  if (asked === 'development' || asked === 'recapitulation' || asked === 'secondAway' || asked === 'secondHome') {
    // two themes, what is made of them, and the two again
    if (spans.length !== 5 || texts[0] !== texts[3] || spans[4]![1] - spans[4]![0] !== spans[1]![1] - spans[1]![0] || !comesHome(tune, spans[2]![0], spans[3]![0]) || !isAway(tune, spans[4]![0], spans[1]![0], spans[2]![0] - spans[1]![0])) return null;
    const [begins, ends] = { secondAway: [1, 1], development: [2, 2], recapitulation: [3, 4], secondHome: [4, 4] }[asked] as [number, number], first = spans[begins]![0], last = spans[ends]![1];
    return Array.from({ length: last - first + 1 }, (_, i) => first + i);
  }
  const letters = [...new Set(texts)], first = (letter: number) => (letter < letters.length ? texts.indexOf(letters[letter]!) : -1);
  if (asked === 'newNotes') {
    const added = spans.length === 2 ? tune.written.flatMap((_, i) => (i >= parts[0]! && isNew(tune, i) ? [i] : [])) : [];
    return added.length > 0 ? added : null;
  }
  const again = letters.filter((text) => texts.indexOf(text) !== texts.lastIndexOf(text));
  const at = {
    partB: first(1), partC: first(2), partAgain: texts.indexOf(texts[0]!, 1),
    // the chorus is the one part that comes back; the second verse has other notes than the first
    chorus: again.length === 1 ? texts.indexOf(again[0]!) : -1,
    verseTwo: texts.length > 3 && texts[1] === texts[3] && texts[0] !== texts[2] ? 2 : -1,
  }[asked];
  return at < 0 ? null : Array.from({ length: spans[at]![1] - spans[at]![0] + 1 }, (_, i) => spans[at]![0] + i);
}
/** What is wrong with where the parts start, or null: each at the start of a bar, one after the other. */
export function wrongParts(parts: readonly number[], beats: readonly number[], measure: StaffWriting['measure']): string | null {
  const starts = startsOf(beats);
  return parts.some((at, i) => at <= (parts[i - 1] ?? 0) || at >= beats.length || starts[at]! % beatsInBar(measure) !== 0) ? 'a part that starts at no bar line' : null;
}

/** The marks and questions of two voices on one staff. */
export const VOICE_ASKED = ['upperVoice', 'lowerVoice'] as const;
export type VoiceAsked = (typeof VOICE_ASKED)[number];
export const isVoiceAsked = (asked: string): asked is VoiceAsked => (VOICE_ASKED as readonly string[]).includes(asked);
type Voiced = Pick<StaffWriting, 'beats' | 'chords' | 'lower'>;
/** The places of one voice's notes. */
export const voicePlaces = (count: number, asked: VoiceAsked, { lower = [] }: { readonly lower?: readonly number[] }): number[] => Array.from({ length: count }, (_, i) => i).filter((i) => lower.includes(i) === (asked === 'lowerVoice'));
/** How long each note lasts where two voices go together, in quarters: to the next note of its own voice, or to the end. */
export function voiceLengths(count: number, { beats, chords, lower = [] }: { readonly beats?: readonly number[]; readonly chords?: readonly number[]; readonly lower?: readonly number[] }): number[] {
  const strikes = strikesOf(count, chords), lengths = beats ?? strikes.map(() => 1), starts = startsOf(lengths), end = lengths.reduce((sum, n) => sum + n, 0);
  const at = strikes.flatMap((strike, s) => strike.map(() => starts[s]!));
  return at.map((start, i) => (at.find((later, k) => k > i && later > start && lower.includes(k) === lower.includes(i)) ?? end) - start);
}
/** The lengths one note head writes, in quarters. */
const ONE_HEAD: readonly number[] = [0.5, 1, 1.5, 2, 3, 4];
/** What is wrong with the lower voice's notes, or null: both voices begin together, one note at a time each, the lower one under the other all along (`midis`, the notes' keys), and no note goes over a bar line. */
export function wrongVoices(count: number, staff: Voiced & Pick<StaffWriting, 'ties' | 'rhythm' | 'slurs' | 'measure' | 'signs' | 'graces' | 'symbols' | 'pedals'>, midis?: readonly number[]): string | null {
  const { lower, beats, chords } = staff;
  if (!lower) return null;
  if (!beats || staff.ties || staff.slurs || staff.rhythm || staff.signs || staff.graces || staff.symbols || staff.pedals || staff.measure === 'whole') return 'two voices go over plain notes with their lengths';
  if (lower.some((at, i) => at >= count || at <= (lower[i - 1] ?? -1))) return 'a lower voice past its notes, or out of their order';
  const strikes = strikesOf(count, chords);
  if (strikes[0]?.length !== 2 || strikes.some((strike) => strike.length > 2 || (strike.length === 2 && !(lower.includes(strike[0]!) && !lower.includes(strike[1]!))))) return 'two voices that do not begin together, or a chord in one of them';
  const lengths = voiceLengths(count, staff), bar = beatsInBar(staff.measure), starts = startsOf(beats);
  const at = strikes.flatMap((strike, s) => strike.map(() => starts[s]!)), together = (i: number, k: number) => at[i]! < at[k]! + lengths[k]! && at[k]! < at[i]! + lengths[i]!;
  if (midis && lower.some((low) => midis.some((midi, k) => !lower.includes(k) && together(low, k) && midi <= midis[low]!))) return 'a lower voice that is not under the other';
  return strikes.some((strike, s) => strike.some((i) => !ONE_HEAD.includes(lengths[i]!) || (starts[s]! % bar) + lengths[i]! > bar)) ? 'a voice with a note over a bar line, or of a length no one head writes' : null;
}
