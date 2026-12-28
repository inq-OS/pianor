/**
 * A backing track (ft_1_81): a key, a meter, a tempo, a feel and one or more sections, each a row of bars with their chords,
 * played in the order of its form (A A B A). A song's own chords fill one in (`songBacking.ts`), a progression from
 * the library another. Pure; its text form for bars is the one content and saves hold.
 */
import { z } from 'zod';
import { METERS, PIECE_BPM, pulsesPerBar } from '../chart/time.ts';
import { FIGURES, FIGURE_NAMES } from './figures.ts';
import { numeralOf, parseNumeral, type DegreeChord } from './degree.ts';

export const BACKING_SCHEMA_VERSION = 1;
/** Held chords; bass and chord in turn; a broken chord; the swing guitars of jazz manouche; a walking bass under short chords; then the styles written as figures (`figures.ts`). */
export const FEELS = ['held', 'turns', 'broken', 'pompe', 'walk', ...FIGURE_NAMES] as const;
export type Feel = (typeof FEELS)[number];
/** What plays the chords; the bass is a double bass with either. */
export const SOUNDS = ['guitar', 'piano'] as const;
export type BackingInstrument = (typeof SOUNDS)[number];
/** The guitars there are to choose from; the first is the one a track has that names none. */
export const GUITARS = ['nylon', 'jazz', 'acoustic'] as const;
export type Guitar = (typeof GUITARS)[number];
export const guitarOf = (track: { readonly guitar?: Guitar | undefined }): Guitar => track.guitar ?? GUITARS[0];
/** `AX-3 provisional:` how much a track may hold. */
export const BACKING_LIMITS = { sections: 6, bars: 64, form: 16 } as const;

/** One chord of a bar and the beats it lasts. */
export interface BarChord {
  readonly chord: DegreeChord;
  readonly beats: number;
}
export type BackingBar = readonly BarChord[];

/**
 * Bars as text, `I | IV V | %`: a bar's chords share its beats evenly, the first ones taking what is left over, a chord may name its beats (`I:3 V:1`), and
 * `%` is the bar before again. `chordOf` reads one word. Null where a word is no chord or a bar's beats do not add up.
 */
export function readBars(text: string, beats: number, chordOf: (word: string) => DegreeChord | null): BackingBar[] | null {
  const bars: BackingBar[] = [];
  for (const bar of text.split('|')) {
    const words = bar.trim().split(/\s+/).filter(Boolean);
    if (words.length === 1 && words[0] === '%' && bars.length > 0) {
      bars.push(bars.at(-1)!);
      continue;
    }
    if (words.length === 0 || words.length > beats) return null;
    const chords = words.map((word, i): BarChord | null => {
      const [name, own] = word.split(':') as [string, string | undefined];
      const chord = chordOf(name);
      const share = Math.floor(beats / words.length) + (i < beats % words.length ? 1 : 0);
      return chord && { chord, beats: own === undefined ? share : Number(own) };
    });
    if (chords.some((c) => c === null || !Number.isInteger(c.beats) || c.beats < 1)) return null;
    if (chords.reduce((sum, c) => sum + c!.beats, 0) !== beats) return null;
    bars.push(chords as BarChord[]);
  }
  return bars;
}

/** Bars of numerals, as a track's sections and the library's progressions hold them. */
export const parseBars = (text: string, beats: number): BackingBar[] | null => readBars(text, beats, parseNumeral);

export function barsText(bars: readonly BackingBar[]): string {
  return bars.map((bar) => {
    const total = bar.reduce((sum, c) => sum + c.beats, 0);
    const even = bar.every((c, i) => c.beats === Math.floor(total / bar.length) + (i < total % bar.length ? 1 : 0));
    return bar.map((c) => numeralOf(c.chord) + (even ? '' : `:${c.beats}`)).join(' ');
  }).join(' | ');
}

const sectionSchema = z.object({
  /** Its letter in the form. */
  name: z.string().regex(/^[A-Z]$/),
  bars: z.string().min(1),
  /** The library's progression it was filled from, while its bars are still that one's. */
  from: z.string().optional(),
});

export const backingTrackSchema = z.object({
  schemaVersion: z.literal(BACKING_SCHEMA_VERSION),
  fifths: z.int().min(-7).max(7),
  mode: z.enum(['major', 'minor']),
  meter: z.object({ num: z.int(), den: z.int() }),
  /** Quarter notes a minute, as a chart counts them. */
  bpm: z.number().min(PIECE_BPM.min).max(PIECE_BPM.max),
  feel: z.enum(FEELS),
  /** Eighths long and short, as a chart's (`chart/swing.ts`); in a meter that cannot swing they stay even. */
  swing: z.boolean(),
  sound: z.enum(SOUNDS),
  /** Which guitar, where the sound is one (`guitarOf`). */
  guitar: z.enum(GUITARS).optional(),
  sections: z.array(sectionSchema).min(1).max(BACKING_LIMITS.sections),
  /** The sections in the order they are played, by name. */
  form: z.array(z.string()).min(1).max(BACKING_LIMITS.form),
}).superRefine((track, ctx) => {
  const issue = (message: string, path: (string | number)[]) => ctx.addIssue({ code: 'custom', message, path });
  if (!METERS.some((m) => m.num === track.meter.num && m.den === track.meter.den)) return issue('a meter the game does not play', ['meter']);
  const names = track.sections.map((s) => s.name);
  if (new Set(names).size !== names.length) issue('section names must be unique', ['sections']);
  track.sections.forEach((s, i) => {
    const bars = parseBars(s.bars, pulsesPerBar(track.meter));
    if (!bars) issue('bars that cannot be read', ['sections', i, 'bars']);
    else if (bars.length > BACKING_LIMITS.bars) issue('too many bars', ['sections', i, 'bars']);
  });
  track.form.forEach((name, i) => names.includes(name) || issue(`no section ${name}`, ['form', i]));
});
export type BackingTrack = z.infer<typeof backingTrackSchema>;
export type BackingSection = BackingTrack['sections'][number];

/** A bar of a track as it is played: its section, its place in it and in the form, and its chords. */
export interface PlayedBar {
  readonly section: string;
  readonly turn: number;
  readonly bar: number;
  readonly chords: BackingBar;
}

/** Every bar of one round of the form, in the order played. */
export function playedBars(track: BackingTrack): PlayedBar[] {
  const beats = pulsesPerBar(track.meter);
  const read = new Map(track.sections.map((s) => [s.name, parseBars(s.bars, beats)!]));
  return track.form.flatMap((section, turn) => read.get(section)!.map((chords, bar) => ({ section, turn, bar, chords })));
}

export const progressionsSchema = z.object({
  schemaVersion: z.literal(1),
  progressions: z.array(z.object({
    id: z.string().min(1),
    /** Its string key, for a name nobody reads from the numerals (the blues). */
    nameKey: z.string().optional(),
    mode: z.enum(['major', 'minor']),
    /** The least it asks of a listener: 1 for two or three plain chords, up to 3 for sevenths and borrowed chords. */
    step: z.int().min(1).max(3),
    bars: z.string().min(1),
    /** The style whose own chords these are: offered only to a track played in it, and written for its meter. */
    feel: z.enum(FIGURE_NAMES).optional(),
  })).min(1),
}).superRefine((file, ctx) => {
  file.progressions.forEach((p, i) => {
    // written so that every meter has room for a bar's chords; a style's own only for that one's
    if (!parseBars(p.bars, p.feel ? pulsesPerBar(FIGURES[p.feel].meter) : 2)) ctx.addIssue({ code: 'custom', message: 'bars that cannot be read in the beats they are for', path: ['progressions', i, 'bars'] });
  });
  if (new Set(file.progressions.map((p) => p.id)).size !== file.progressions.length) ctx.addIssue({ code: 'custom', message: 'ids must be unique', path: ['progressions'] });
});
export type Progression = z.infer<typeof progressionsSchema>['progressions'][number];

/** The library of progressions (`content/backing/progressions.json`). */
export function loadProgressions(json: unknown): Progression[] {
  return progressionsSchema.parse(json).progressions;
}

/** What a phrase over a track is made for: a change of anything else (tempo, way of playing, sound) leaves it as it is. */
export const chordsShape = ({ fifths, mode, meter, sections, form }: BackingTrack): string => JSON.stringify([fifths, mode, meter, sections.map((s) => [s.name, s.bars]), form]);
