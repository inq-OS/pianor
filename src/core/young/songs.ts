/**
 * The songs of the colour row (ft_1_61 rule 12, `content/young/songs.json`): tunes a child knows, each cut into phrases of a
 * few notes, one phrase to a page of bubbles. A line of notes is written as ABC writes them on the white keys from G3 to B4
 * (`C` is middle C, `G,` the G under it, `E2` two beats, `D/` half a beat, `C3/2` one and a half). Pure.
 */
import { z } from 'zod';
import { chordInKey, type BackingKey } from '../backing/degree';
import { writtenBars } from '../backing/chordNames';
import type { PlaybackNote } from '../chart/playback';
import { spellingToMidi } from '../chart/pitch';
import type { Hand } from '../contracts';
import type { Letter } from './colours';
import { ROW_RULES, rowNotes, type RowDot, type RowTune } from './rowTunes';

/** The pictures a song's card can show; each is drawn in `game/ui/young/songPictures.ts`. */
export const SONG_PICTURES = ['rain', 'bun', 'moon', 'lamb', 'barn', 'star', 'hat', 'bell', 'sun', 'bridge', 'bed'] as const;
export type SongPicture = (typeof SONG_PICTURES)[number];

const TOKEN = /^([A-G])(,?)(\d*)(?:(\/)(\d*))?$/;

/** The dots of one written note, or null when it is none. */
function dotOf(word: string): RowDot | null {
  const found = TOKEN.exec(word);
  if (!found) return null;
  const [, letter, low, whole, slash, under] = found;
  const beats = Number(whole === '' ? 1 : whole) / (slash === undefined ? 1 : under === '' || under === undefined ? 2 : Number(under));
  if (!(beats > 0) || !Number.isFinite(beats)) return null;
  return { letter: letter as Letter, midi: spellingToMidi({ step: letter as Letter, alter: 0, octave: low === ',' ? 3 : 4 }), beats };
}

/** The bars of a written line, or null when a note of it cannot be read. */
export function readSongLine(line: string): RowDot[][] | null {
  const bars = line.split('|').map((bar) => bar.trim().split(/\s+/).filter(Boolean).map(dotOf));
  return bars.some((bar) => bar.length === 0 || bar.includes(null)) ? null : (bars as RowDot[][]);
}

const HOME: BackingKey = { fifths: 0, mode: 'major' };

const songSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  titles: z.object({ et: z.string().min(1) }).strict(),
  picture: z.enum(SONG_PICTURES),
  beats: z.int().min(2).max(4),
  bpm: z.int().min(60).max(140),
  /** Each phrase's notes, a page of the row. */
  phrases: z.array(z.string().min(1)).min(1),
  /** The chords of each bar, for the whole song played back. */
  chords: z.string().min(1),
  source: z.string().min(1),
  license: z.string().min(1),
}).strict().superRefine((song, ctx) => {
  let bars = 0;
  song.phrases.forEach((line, i) => {
    const read = readSongLine(line);
    if (read === null) { ctx.addIssue({ code: 'custom', message: `phrase ${i + 1} has a note that cannot be read`, path: ['phrases', i] }); return; }
    bars += read.length;
    const notes = read.flat().length;
    if (notes > SONG_PHRASE_NOTES) ctx.addIssue({ code: 'custom', message: `phrase ${i + 1} has ${notes} notes, more than one page holds`, path: ['phrases', i] });
    read.forEach((bar, b) => {
      if (Math.abs(bar.reduce((sum, d) => sum + d.beats, 0) - song.beats) > 1e-9) ctx.addIssue({ code: 'custom', message: `bar ${b + 1} of phrase ${i + 1} does not add up to ${song.beats} beats`, path: ['phrases', i] });
      if (bar.some((d) => d.beats < ROW_RULES.shortestBeats)) ctx.addIssue({ code: 'custom', message: `phrase ${i + 1} has a note too short to see`, path: ['phrases', i] });
    });
  });
  const chords = writtenBars(HOME, song.chords, song.beats);
  if (chords === null) ctx.addIssue({ code: 'custom', message: 'the chords cannot be read', path: ['chords'] });
  else if (chords.length !== bars) ctx.addIssue({ code: 'custom', message: `${chords.length} bars of chords for ${bars} bars of notes`, path: ['chords'] });
});

/** The most notes of a phrase: what one page of the row shows. */
export const SONG_PHRASE_NOTES = 8;

export const songsFileSchema = z.object({ schemaVersion: z.literal(1), songs: z.array(songSchema).min(1) }).strict().superRefine((file, ctx) => {
  for (const key of ['id', 'picture'] as const) if (new Set(file.songs.map((s) => s[key])).size !== file.songs.length) ctx.addIssue({ code: 'custom', message: `two songs share a ${key}`, path: ['songs'] });
});

export interface YoungSong {
  readonly id: string;
  readonly title: string;
  readonly titles: { readonly et: string };
  readonly picture: SongPicture;
  readonly beats: number;
  readonly bpm: number;
  /** Its phrases as tunes of the row, in order. */
  readonly phrases: readonly RowTune[];
  /** The letters it uses, in the order they first come. */
  readonly letters: readonly Letter[];
  readonly chords: string;
  /** The hand its notes lie under (rule 18). */
  readonly hand: Hand;
}

/** A left hand plays this much lower than the right (rule 18): C3 up to B3, on the staff of the bass clef from its second space up. */
export const LEFT_HAND_DOWN = 12;

const lower = (tune: RowTune, by: number): RowTune => (by === 0 ? tune : { ...tune, dots: tune.dots.map((dot) => ({ ...dot, midi: dot.midi - by, ...(dot.under ? { under: { ...dot.under, midi: dot.under.midi - by } } : {}) })) });

export const tuneForHand = (tune: RowTune, hand: Hand): RowTune => lower(tune, hand === 'right' ? 0 : LEFT_HAND_DOWN);

/**
 * A tune of the mix for one hand (rule 18). It comes from a piece's right hand, which may lie high, so for the left it goes
 * down by the whole octaves that bring its notes nearest to the left hand's own (C3 to B3): the note farthest out first,
 * then all of them together.
 */
export function mixTuneForHand(tune: RowTune, hand: Hand): RowTune {
  if (hand === 'right') return tune;
  const [low, high] = [60 - LEFT_HAND_DOWN, 71 - LEFT_HAND_DOWN];
  const places = [0, 12, 24, 36].map((by) => {
    const outside = tune.dots.map(({ midi }) => Math.max(0, low - (midi - by), midi - by - high));
    return { by, farthest: Math.max(0, ...outside), all: outside.reduce((sum, o) => sum + o, 0) };
  });
  return lower(tune, places.reduce((best, p) => (p.farthest < best.farthest || (p.farthest === best.farthest && p.all < best.all) ? p : best)).by);
}

/** A tune of the mix sticks out of the left hand's place by at most half an octave. */
const LEFT_HAND_OVER = 7;

/** The tunes of the mix for one hand (rule 18): for the left without those that stick out too far wherever they lie. */
export function mixForHand(tunes: readonly RowTune[], hand: Hand): RowTune[] {
  if (hand === 'right') return [...tunes];
  const [low, high] = [60 - LEFT_HAND_DOWN - LEFT_HAND_OVER, 71 - LEFT_HAND_DOWN + LEFT_HAND_OVER];
  return tunes.map((tune) => mixTuneForHand(tune, hand)).filter(({ dots }) => dots.every(({ midi }) => midi >= low && midi <= high));
}

/** The song for one hand (rule 18): for the left the same letters an octave lower, its chords then over the tune. */
export const songForHand = (song: YoungSong, hand: Hand): YoungSong => ({ ...song, hand, phrases: song.phrases.map((p) => tuneForHand(p, hand)) });

/**
 * `AX-3 provisional:` a pair (rule 19) stands on a note of at least a beat, its second note a third under it (semitones): in
 * reach of a small hand, and full where a bare fourth sounds hollow.
 */
const PAIRS = { leastBeats: 1, third: [3, 4] } as const;

/**
 * The song with two notes at once (rule 19): in each bar the longest note that has another note of its chord a third under it, both
 * among the song's own notes, the earliest of equals, gets that second note, so the tune stays on top and no key is new. A bar with none
 * stays as it is.
 */
export function songWithPairs(song: YoungSong): YoungSong {
  const own = [...new Map(rowNotes(song.phrases.flatMap((p) => p.dots)).map(({ letter, midi }) => [midi, { letter, midi }])).values()].sort((a, b) => b.midi - a.midi);
  const chords = writtenBars(HOME, song.chords, song.beats)!;
  const under = (dot: RowDot, bar: number, beat: number): RowDot['under'] => {
    let from = 0;
    const { chord } = chords[bar]!.find(({ beats }) => (from += beats) > beat)!;
    const tones = new Set(chordInKey(HOME, chord).tones.map((pc) => ((pc % 12) + 12) % 12));
    if (dot.beats < PAIRS.leastBeats || !tones.has(dot.midi % 12)) return undefined;
    return own.find(({ midi }) => PAIRS.third.some((third) => dot.midi - midi === third) && tones.has(midi % 12));
  };
  return {
    ...song,
    phrases: song.phrases.map((phrase) => {
      const best = new Map<number, { dot: number; beats: number; under: NonNullable<RowDot['under']> }>();
      let at = phrase.bar * song.beats;
      phrase.dots.forEach((dot, i) => {
        const bar = Math.floor(at / song.beats + 1e-9);
        const found = under(dot, bar, at - bar * song.beats);
        if (found && dot.beats > (best.get(bar)?.beats ?? 0)) best.set(bar, { dot: i, beats: dot.beats, under: found });
        at += dot.beats;
      });
      const pairs = new Map([...best.values()].map((b) => [b.dot, b.under]));
      return { ...phrase, dots: phrase.dots.map((dot, i) => (pairs.has(i) ? { ...dot, under: pairs.get(i)! } : dot)) };
    }),
  };
}

/** The songs of the content file; throws on a file that breaks a rule. */
export function parseSongs(json: unknown): YoungSong[] {
  return songsFileSchema.parse(json).songs.map((song) => {
    let bar = 0;
    const phrases = song.phrases.map((line, i): RowTune => {
      const bars = readSongLine(line)!;
      const dots = bars.flat();
      const tune = { id: `${song.id}#${i}`, piece: song.id, bar, dots, colours: new Set(dots.map((d) => d.letter)).size };
      bar += bars.length;
      return tune;
    });
    const letters = [...new Set(phrases.flatMap((p) => p.dots.map((d) => d.letter)))];
    return { id: song.id, title: song.title, titles: song.titles, picture: song.picture, beats: song.beats, bpm: song.bpm, phrases, letters, chords: song.chords, hand: 'right' };
  });
}

/** How hard the game plays the tune, the second note of a pair, and the chords under a whole song (MIDI velocity). `AX-3 provisional.` */
export const SONG_TOUCH = { tune: 84, under: 66, chords: 46 } as const;

/** The notes of one phrase in time, each naming its dot (`noteIndexes`), from 0 ms. */
export function phraseNotes(song: Pick<YoungSong, 'bpm'>, phrase: RowTune): { notes: PlaybackNote[]; lengthMs: number } {
  const beatMs = 60_000 / song.bpm;
  let beat = 0;
  const notes = phrase.dots.flatMap((dot, i): PlaybackNote[] => {
    const note = { midi: dot.midi, startMs: beat * beatMs, endMs: (beat + dot.beats) * beatMs, velocity: SONG_TOUCH.tune, noteIndexes: [i] };
    beat += dot.beats;
    return dot.under ? [note, { ...note, midi: dot.under.midi, velocity: SONG_TOUCH.under }] : [note];
  });
  return { notes, lengthMs: beat * beatMs };
}

/**
 * The song's chords from the G under the low C, or for the left hand from middle C, over its tune: the root on the chord's
 * first beat, its other notes softly on the next.
 */
function chordNotes(song: Pick<YoungSong, 'chords' | 'beats' | 'bpm' | 'hand'>): PlaybackNote[] {
  const [rootFrom, restFrom] = song.hand === 'left' ? [60, 64] : [43, 48];
  const beatMs = 60_000 / song.bpm;
  const low = (pc: number, from: number): number => from + ((((pc - from) % 12) + 12) % 12);
  const notes: PlaybackNote[] = [];
  let beat = 0;
  for (const bar of writtenBars(HOME, song.chords, song.beats)!) {
    for (const { chord, beats } of bar) {
      const [root, ...rest] = chordInKey(HOME, chord).tones;
      const end = (beat + beats) * beatMs;
      notes.push({ midi: low(root!, rootFrom), startMs: beat * beatMs, endMs: end, velocity: SONG_TOUCH.chords, noteIndexes: [] });
      if (beats > 1) for (const pc of rest) notes.push({ midi: low(pc, restFrom), startMs: (beat + 1) * beatMs, endMs: end, velocity: SONG_TOUCH.chords - 8, noteIndexes: [] });
      beat += beats;
    }
  }
  return notes;
}

/** The whole song in time with its chords: a note of the tune names its dot counted through the song, a chord's names none. */
export function wholeSong(song: YoungSong): { notes: PlaybackNote[]; lengthMs: number } {
  const notes: PlaybackNote[] = [];
  let at = 0;
  let first = 0;
  for (const phrase of song.phrases) {
    const { notes: own, lengthMs } = phraseNotes(song, phrase);
    const shift = at;
    const before = first;
    notes.push(...own.map((n) => ({ ...n, startMs: n.startMs + shift, endMs: n.endMs + shift, noteIndexes: n.noteIndexes.map((i) => i + before) })));
    at += lengthMs;
    first += phrase.dots.length;
  }
  return { notes: [...notes, ...chordNotes(song)].sort((a, b) => a.startMs - b.startMs || b.midi - a.midi), lengthMs: at };
}

/** The phrase and the dot in it of dot `index` counted through the song. */
export function dotInSong(song: YoungSong, index: number): { phrase: number; dot: number } {
  let left = index;
  for (const [phrase, { dots }] of song.phrases.entries()) {
    if (left < dots.length) return { phrase, dot: left };
    left -= dots.length;
  }
  const last = song.phrases.length - 1;
  return { phrase: last, dot: song.phrases[last]!.dots.length - 1 };
}
