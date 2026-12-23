/**
 * The voices of those present (ft_1_41): each character standing in a scene now and then plays a short figure of its own
 * over the quiet music, so the music tells who is there. The figures are data (`content/music/voices.json`), written as
 * steps from a note of the chord sounding, so any voice fits any tune; here are their schema and whose turn it is. A
 * character with tunes of its own makes its figures up from them instead (`Hum`, ft_1_82). Pure.
 */
import { z } from 'zod';
import { pitchClass } from '../chart/pitch';
import type { Rng, Tune } from './music';

/** The recorded notes of each instrument (`public/audio/<instrument>/`), by MIDI number; the guitar is the backing band's (ft_1_81). */
export const VOICE_SAMPLES = { harmonica: [67, 72, 76, 79, 84, 88], harp: [56, 60, 64, 68, 72, 76, 80], guitar: [48, 51, 54, 57, 60, 63, 66, 69, 72] } as const;
export type VoiceInstrument = keyof typeof VOICE_SAMPLES;
/** Where a recorded note is, under `public/audio/`; of the guitar's two takes a voice uses the first. */
export const voiceFile = (instrument: VoiceInstrument, midi: number): string => `${instrument}/${midi}${instrument === 'guitar' ? '-1' : ''}.mp3`;

const figureNoteSchema = z.object({
  /** Seconds from the figure's start, and how long it is held. */
  at: z.number().min(0),
  length: z.number().positive(),
  /** Steps up (or down) from the figure's home note. */
  step: z.int().min(-7).max(7),
  /** How loud, 0 to 1. */
  level: z.number().positive().max(1),
  /** Joined to the note before without a new breath. */
  slur: z.boolean().optional(),
  /** Half steps a plucked note is slid up from. */
  slide: z.int().min(1).max(3).optional(),
});

const voiceSchema = z.object({
  character: z.string().min(1),
  /** The voice (`content/voices/`) out of whose tunes it makes its figures (ft_1_82); the ones written here are for where it cannot. */
  tunes: z.string().min(1).optional(),
  instrument: z.enum(['harmonica', 'harp', 'guitar']),
  /** The key its figures start near. */
  home: z.int().min(48).max(84),
  /** Whether its figures start on the chord's root, so that they can come home to it, or on any plain note of the chord. */
  rooted: z.boolean().optional(),
  /** What a step is: the next note of the tune's scale, or the next note of the chord. */
  steps: z.enum(['scale', 'chord']),
  figures: z.array(z.array(figureNoteSchema).min(1)).min(2),
  /** Longer figures for when nobody else with a voice is there: then the character leads. */
  alone: z.array(z.array(figureNoteSchema).min(1)).min(2).optional(),
});
export type SceneVoice = z.infer<typeof voiceSchema>;

export const voicesFileSchema = z.object({
  schemaVersion: z.literal(1),
  source: z.string().min(1),
  license: z.string().min(1),
  voices: z.array(voiceSchema),
}).refine((file) => new Set(file.voices.map((v) => v.character)).size === file.voices.length, { message: 'one voice for each character' });

/** Seconds into a chord its voice enters: at least, and the most added at random. `AX-3 provisional:` like every number here. */
const ENTERS = { least: 2, range: 1.5 } as const;
/** Seconds between the last note one voice begins and the first of the next. */
const APART_S = 2;
/** Seconds before the chord's end by which a second voice has let go. */
const CLEAR_S = 0.5;
/** A note held this long rests on the chord, whatever step it was written on. */
const LONG_S = 1.2;

export interface VoiceNote {
  readonly at: number;
  readonly length: number;
  readonly midi: number;
  readonly level: number;
  readonly slur: boolean;
  readonly slide: number;
}
export interface VoiceTurn {
  readonly character: string;
  readonly instrument: VoiceInstrument;
  readonly notes: readonly VoiceNote[];
}

/** Who played last, how many written figures each has played, and what each that makes up its own has said. */
export interface VoiceState {
  last: string | null;
  readonly played: Map<string, number>;
  readonly said: Map<string, string[]>;
}
export const startVoices = (): VoiceState => ({ last: null, played: new Map(), said: new Map() });

/** What a character is to make a figure for: the chord, all of the tune's, whether it plays alone, the seconds there are, and what it said before. */
export interface HumRequest {
  readonly chord: Tune['chords'][number];
  readonly chords: Tune['chords'];
  readonly alone: boolean;
  readonly seconds: number;
  readonly heard: readonly string[];
}
/** A figure made up from the character's own tunes, its times from its start, or null where it has none to say. */
export type Hum = (voice: SceneVoice, request: HumRequest, rng: Rng) => { readonly notes: readonly Omit<VoiceNote, 'slide'>[]; readonly said: string } | null;
/** How many made-up figures back are remembered; a character forgets sooner (ft_1_82). */
const SAID_KEPT = 12;
/** The most seconds a made-up figure lasts, alone and in company. */
const HUM_S = { alone: 8, company: 6 } as const;

/** The key nearest to `near` whose pitch class is in `of`; the lower one on a tie. */
function nearest(near: number, of: ReadonlySet<number>): number {
  for (let d = 0; d < 12; d++) for (const key of [near - d, near + d]) if (of.has(pitchClass(key))) return key;
  return near;
}

/** The key `steps` places up or down from `from` among the keys whose pitch class is in `of`. */
function walk(from: number, steps: number, of: ReadonlySet<number>): number {
  let key = from;
  for (let left = Math.abs(steps); left > 0;) {
    key += Math.sign(steps);
    if (of.has(pitchClass(key))) left--;
  }
  return key;
}

/**
 * The scale a voice walks over `chord`: the chord's own notes, then the other chords' by how many hold them, but never three
 * half steps in a row. So where one chord of the tune has F and another F sharp, each chord keeps its own.
 */
export function scaleOver(tune: Pick<Tune, 'chords'>, chord: Tune['chords'][number]): ReadonlySet<number> {
  const scale = new Set(chord.notes.map(pitchClass));
  const held = tune.chords.map((c) => new Set(c.notes.map(pitchClass)));
  const count = (pc: number) => held.filter((c) => c.has(pc)).length;
  const others = [...new Set(held.flatMap((c) => [...c]))].filter((pc) => !scale.has(pc)).sort((a, b) => count(b) - count(a) || a - b);
  for (const pc of others) {
    const has = (by: number) => scale.has(pitchClass(pc + by));
    if (!((has(-1) && has(1)) || (has(-1) && has(-2)) || (has(1) && has(2)))) scale.add(pc);
  }
  return scale;
}

/** The note of `plain` nearest to `key` that no note of the chord lies a half step from: a held one would rub against it. */
function restOn(key: number, plain: ReadonlySet<number>, chord: Tune['chords'][number]): number {
  const clear = (k: number) => !chord.notes.some((n) => Math.abs(n - k) === 1);
  for (let d = 0; d < 12; d++) for (const k of [key - d, key + d]) if (plain.has(pitchClass(k)) && clear(k)) return k;
  return nearest(key, plain);
}

function figureOver(voice: SceneVoice, figure: SceneVoice['figures'][number], tune: Tune, chord: Tune['chords'][number], start: number): VoiceNote[] {
  const root = pitchClass(chord.bass);
  // the chord's plain notes: its root, third and fifth, of those the tune gives it
  const own = chord.notes.map(pitchClass);
  const triad = own.filter((pc) => [0, 3, 4, 7].includes(pitchClass(pc - root)));
  const plain = new Set(triad.length > 0 ? triad : own);
  const scale = scaleOver(tune, chord);
  const home = nearest(voice.home, voice.rooted && plain.has(root) ? new Set([root]) : plain);
  return figure.map((n) => {
    const stepped = walk(home, n.step, voice.steps === 'chord' ? plain : scale);
    return { at: start + n.at, length: n.length, midi: n.length >= LONG_S ? restOn(stepped, plain, chord) : stepped, level: n.level, slur: n.slur ?? false, slide: n.slide ?? 0 };
  });
}

/**
 * What the voices of `present` play over chord number `played` of `tune`, which begins at `at` (s). They take turns, one to a
 * chord; every second chord, where it is long enough, has room for another once the first has said its figure. The first chord of each round is the
 * piano's alone, so more characters give more colours, never more sound at once. `state` moves on.
 * One whose recordings are not here yet (`ready`) keeps silent, and is company all the same. One with tunes makes its
 * figures up (`hum`).
 */
export function planVoices(tune: Tune, played: number, at: number, present: readonly string[], voices: readonly SceneVoice[], state: VoiceState, rng: Rng, { ready = () => true, hum }: { ready?: (instrument: VoiceInstrument) => boolean; hum?: Hum | undefined } = {}): VoiceTurn[] {
  const company = voices.filter((v) => present.includes(v.character));
  const here = company.filter((v) => ready(v.instrument));
  const place = played % tune.chords.length;
  if (here.length === 0 || place === 0) return [];
  const chord = tune.chords[place]!;
  const turns: VoiceTurn[] = [];
  let start = at + ENTERS.least + rng() * ENTERS.range;
  for (const most = here.length > 1 && place % 2 === 0 ? 2 : 1; turns.length < most;) {
    const voice = here[(here.findIndex((v) => v.character === state.last) + 1) % here.length]!;
    const alone = company.length === 1;
    const ends = at + tune.chordSeconds - CLEAR_S;
    const said = state.said.get(voice.character) ?? [];
    const own = hum?.(voice, { chord, chords: tune.chords, alone, seconds: Math.min(HUM_S[alone ? 'alone' : 'company'], ends - start), heard: said }, rng);
    const count = state.played.get(voice.character) ?? 0;
    const figures = alone ? voice.alone ?? voice.figures : voice.figures;
    const notes = own ? own.notes.map((n) => ({ ...n, at: start + n.at, slide: 0 })) : figureOver(voice, figures[count % figures.length]!, tune, chord, start);
    if (Math.max(...notes.map((n) => n.at + n.length)) > ends) break;
    turns.push({ character: voice.character, instrument: voice.instrument, notes });
    state.last = voice.character;
    if (own) state.said.set(voice.character, [...said.slice(1 - SAID_KEPT), own.said]);
    else state.played.set(voice.character, count + 1);
    start = notes.at(-1)!.at + APART_S;
  }
  return turns;
}
