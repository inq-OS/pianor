/**
 * The voices of those present (ft_1_41): the characters standing in a scene play the tune over the quiet music, phrase
 * after phrase and one at a time, so the music tells who is there. The figures are data (`content/music/voices.json`), written as
 * steps from a note of the chord sounding, so any voice fits any tune; here are their schema and whose turn it is. A
 * character with tunes of its own makes its figures up from them instead (`Hum`, ft_1_82). Pure.
 */
import { z } from 'zod';
import type { Dials } from '../character/nature';
import { pitchClass } from '../chart/pitch';
import type { SkyPhase } from '../sky/skyPhase';
import type { Wind } from '../sky/wind';
import type { Weather } from '../sky/weather';
import { habitSchema, HABITS_KEPT } from '../voices/habitNames';
import type { Rng, Tune } from './music';

/** The recorded notes of each instrument (`public/audio/<instrument>/`), by MIDI number. */
export const VOICE_SAMPLES = { harmonica: [67, 72, 76, 79, 84, 88], accordion: [54, 57, 60, 64, 67, 71, 74, 76, 79], clarinet: [50, 53, 58, 62, 65, 70, 74, 77, 82, 86], flute: [60, 64, 69, 72, 76, 81, 84, 88], fiddle: [55, 57, 60, 64, 67, 69, 72, 76, 79, 81, 84, 88, 91], trumpet: [58, 60, 63, 68, 70, 74, 77, 81], saxophone: [48, 52, 56, 60, 64, 68, 72, 76, 78], harp: [56, 60, 64, 68, 72, 76, 80], nylon: [45, 48, 50, 53, 55, 57, 59, 61, 63, 65, 67, 69, 71, 73, 75] } as const;
export type VoiceInstrument = keyof typeof VOICE_SAMPLES;
/** The instruments whose notes ring on once struck; the others hold a note only as long as they are blown or bowed. */
const RINGING = ['harp', 'nylon'] as const satisfies readonly VoiceInstrument[];
export type RingingInstrument = (typeof RINGING)[number];
export const ringsOn = (instrument: VoiceInstrument): instrument is RingingInstrument => (RINGING as readonly VoiceInstrument[]).includes(instrument);
/** Where a recorded note is, under `public/audio/`. */
export const voiceFile = (instrument: VoiceInstrument, midi: number): string => `${instrument}/${midi}.mp3`;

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
  /** What it makes up is joined out of the phrases of a jazz player (`content/solo/`), not made of its tunes' moves. */
  jazz: z.boolean().optional(),
  /** What its player does round a tune of its own (ft_1_82 rule 20). */
  habits: z.array(habitSchema).min(1).optional(),
  instrument: z.enum(Object.keys(VOICE_SAMPLES) as VoiceInstrument[]),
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

/** About how long a phrase is, in seconds: a chord somebody plays over lasts one. `AX-3 provisional:` like every number here. */
const PHRASE_S = 7;
/** Seconds into a chord its voice enters: at least, and the most added at random. */
const ENTERS = { least: 0.1, range: 0.3 } as const;
/** Seconds of breath before the next chord. */
const BREATH_S = 0.25;
/** How many phrases one plays in a row before another takes over. */
const TURN = 2;
/** How often the one whose turn is next already plays along with the last phrase before it, softly. `AX-3 provisional.` */
const TOGETHER = 0.6;
/** How much quicker and slower a written figure is played to fill its phrase. */
const FILL = { least: 0.7, most: 1.4 } as const;
/** A note held this long rests on the chord, whatever step it was written on. */
const LONG_S = 1.2;

export interface VoiceNote {
  readonly at: number;
  readonly length: number;
  readonly midi: number;
  readonly level: number;
  readonly slur: boolean;
  /** Half steps under its pitch a plucked note, or one begun with a new breath, is slid up from. */
  readonly slide: number;
}
export interface VoiceTurn {
  readonly character: string;
  readonly instrument: VoiceInstrument;
  /** The tune of its own it is playing, by id; none for notes it makes up or that were written for it. */
  readonly tune?: string;
  readonly notes: readonly VoiceNote[];
}

/** Where in its tunes a character is: the line it played last, of which tune, and the note that ended it. */
export interface TunePlace {
  readonly tune: string;
  readonly line: number;
  readonly midi: number;
}

/** The notes of a made-up phrase, when each begins and how long it is in beats: what another may answer. */
export type Phrase = readonly { readonly at: number; readonly len: number; readonly midi: number }[];

/** Who played last and how many phrases in a row, how many written figures each has played, what each that makes up its own has said and where in its tunes it is, and the last phrase if it was made up, with when its chord ended. */
export interface VoiceState {
  last: string | null;
  row: number;
  phrase: { readonly notes: Phrase; readonly until: number } | undefined;
  readonly played: Map<string, number>;
  readonly said: Map<string, string[]>;
  readonly places: Map<string, TunePlace>;
  readonly begun: Map<string, string[]>;
  /** Which habits were in each of its last phrases (ft_1_82 rule 20). */
  readonly done: Map<string, (readonly string[])[]>;
  /** Phrases played since the last pause, and phrases the pause under way still lasts. */
  run: number;
  pause: number;
}
export const startVoices = (): VoiceState => ({ last: null, row: 0, run: 0, pause: 0, phrase: undefined, played: new Map(), said: new Map(), places: new Map(), begun: new Map(), done: new Map() });

/** The hour, the wind and the weather of the place while a character plays: they turn its nature a little. */
export interface PlaceNow {
  readonly phase: SkyPhase;
  readonly wind: Wind;
  /** Clear where it is not said. */
  readonly weather?: Weather | undefined;
}

/**
 * How much of its music a character plays for this student (ft_1_82 rule 25): the lines of a tune before it ends, the phrases it
 * then leaves to the piano, the share of its tunes and of its habits it has, and whether it plays along with others.
 */
export interface Playing {
  readonly lines: number;
  readonly pause: number;
  readonly share: number;
  readonly along: boolean;
}

/** What a character is to make a figure for: the chord, all of the tune's, whether it plays alone, the seconds to fill, what it said before, the tunes it took up and where in the last of them it is, the phrase just played by the one it takes over from, and the hour and wind of the place. */
export interface HumRequest {
  readonly chord: Tune['chords'][number];
  readonly chords: Tune['chords'];
  readonly alone: boolean;
  readonly seconds: number;
  readonly heard: readonly string[];
  readonly begun: readonly string[];
  readonly after: TunePlace | undefined;
  readonly answers: Phrase | undefined;
  /** Its own phrase just before this one, for it to go on from. */
  readonly before?: Phrase | undefined;
  /** That phrase is the student's. */
  readonly asked?: boolean | undefined;
  readonly now: PlaceNow | undefined;
  /** The habits in its last phrases, the latest last: one it has just had rests. */
  readonly done?: readonly (readonly string[])[] | undefined;
  /** The dials to play by in place of the character's (a grown-up trying them, ft_1_82 rule 3). */
  readonly dials?: Dials | undefined;
  /** How much of its music it plays; all of it when absent. */
  readonly playing?: Playing | undefined;
}
/** A note of a made-up figure: slid up to only where it says so. */
export type HumNote = Omit<VoiceNote, 'slide'> & { readonly slide?: number };
/** A figure made up from the character's own tunes, its times from its start, or null where it has none to say. */
export type Hum = (voice: SceneVoice, request: HumRequest, rng: Rng) => (TunePlace & { readonly notes: readonly HumNote[]; /** What it plays instead when another joins it (absent: the same). */ readonly beside?: readonly HumNote[]; readonly said: string; readonly phrase: Phrase; /** The habits in it. */ readonly did?: readonly string[]; /** And in `beside` (absent: the same). */ readonly besideDid?: readonly string[]; /** Its tune's own notes, not made-up ones (absent: made up). */ readonly quotes?: boolean; /** Made as an answer to `answers`. */ readonly answered?: boolean; /** What another voice can play along with it, its times from the same start; null where nothing fits. */ readonly second?: (other: SceneVoice) => readonly Omit<VoiceNote, 'slide'>[] | null }) | null;
/** How many made-up figures and tunes taken up are remembered; a character forgets sooner (ft_1_82). */
const SAID_KEPT = 12;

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

/** A written figure over `chord`, played a little slower or quicker so that it fills `seconds`. */
function figureOver(voice: SceneVoice, figure: SceneVoice['figures'][number], tune: Tune, chord: Tune['chords'][number], start: number, seconds: number): VoiceNote[] {
  const pace = Math.max(FILL.least, Math.min(FILL.most, seconds / Math.max(...figure.map((n) => n.at + n.length))));
  const root = pitchClass(chord.bass);
  // the chord's plain notes: its root, third and fifth, of those the tune gives it
  const own = chord.notes.map(pitchClass);
  const triad = own.filter((pc) => [0, 3, 4, 7].includes(pitchClass(pc - root)));
  const plain = new Set(triad.length > 0 ? triad : own);
  const scale = scaleOver(tune, chord);
  const home = nearest(voice.home, voice.rooted && plain.has(root) ? new Set([root]) : plain);
  return figure.map((n) => {
    const stepped = walk(home, n.step, voice.steps === 'chord' ? plain : scale);
    return { at: start + n.at * pace, length: Math.min(n.length * pace, seconds - n.at * pace), midi: n.length * pace >= LONG_S ? restOn(stepped, plain, chord) : stepped, level: n.level, slur: n.slur ?? false, slide: n.slide ?? 0 };
  });
}

/** How long each chord of `tune` lasts while somebody plays over it: one phrase, so the harmony moves under every one. */
export const phraseSeconds = (tune: Pick<Tune, 'chordSeconds'>): number => tune.chordSeconds / Math.max(1, Math.round(tune.chordSeconds / PHRASE_S));

/** Keeps what a character has just played: its words, where in which tune it is, and the tune where it took it up. */
function remember({ said, places, begun, done }: VoiceState, character: string, own: TunePlace & Pick<NonNullable<ReturnType<Hum>>, 'said' | 'did' | 'besideDid'>, along: unknown): void {
  const after = places.get(character);
  done.set(character, [...(done.get(character) ?? []).slice(1 - HABITS_KEPT), (along ? own.besideDid : own.did) ?? []]);
  said.set(character, [...(said.get(character) ?? []).slice(1 - SAID_KEPT), own.said]);
  if (!after || own.tune !== after.tune || own.line < after.line) begun.set(character, [...(begun.get(character) ?? []).slice(1 - SAID_KEPT), own.tune]);
  places.set(character, { tune: own.tune, line: own.line, midi: own.midi });
}

/** What it plays: with another joining, it leaves room. */
const notesOf = ({ notes, beside = notes }: Pick<NonNullable<ReturnType<Hum>>, 'notes' | 'beside'>, along: unknown): readonly HumNote[] => (along ? beside : notes);

/** Whether this phrase is left to the piano: each of those `here` has said its few lines, and the student waits for no answer. Counts the pause on. */
function pauses(state: VoiceState, here: readonly SceneVoice[], playingOf: ((character: string) => Playing | undefined) | undefined, asked: boolean): boolean {
  const all = here.map((v) => playingOf?.(v.character)), least = Math.min(...all.map((p) => p?.pause ?? 0));
  if (asked) state.pause = 0;
  else if (state.pause === 0 && least > 0 && state.run >= all.reduce((sum, p) => sum + (p?.lines ?? 0), 0)) state.pause = least;
  if (state.pause === 0) return false;
  state.pause -= 1;
  state.run = 0;
  return true;
}

/** What `character` goes on from as its phrase begins at `at`: its own last phrase, or another's it may answer, and its place in its tune; after a pause another tune begins. */
function heardBefore(state: VoiceState, character: string, company: readonly SceneVoice[], at: number, playing: Playing | undefined): Pick<HumRequest, 'answers' | 'before' | 'after'> {
  const own = character === state.last;
  // what sounded before a pause, or from one who has left, is not answered
  const justNow = state.phrase !== undefined && at - state.phrase.until < BREATH_S ? state.phrase.notes : undefined;
  return {
    answers: !own && company.some((v) => v.character === state.last) ? justNow : undefined,
    before: own ? justNow : undefined,
    after: playing && state.run === 0 ? undefined : state.places.get(character),
  };
}

/**
 * What the voices of `present` play over chord number `played` of `tune`, which begins at `at` (s), and how long that chord
 * lasts. One plays the tune, a phrase to a chord and the next right after it, so it runs on; in company another takes
 * over after `TURN` phrases, and often plays along softly with the last of them (`joins`). So more characters give more
 * colours, never a crowd: two at most sound at once. The tune's first chord is the
 * piano's alone. `state` moves on. One whose recordings are not here yet (`ready`) keeps silent, and is company all the same.
 * One with tunes makes its figures up (`hum`), as the hour and the wind (`now`) let it, and may answer the one it takes over from.
 * What the student has just played (`student`) it answers before anyone else's; `answered` tells that the phrase offered was.
 */
export function planVoices(tune: Tune, played: number, at: number, present: readonly string[], voices: readonly SceneVoice[], state: VoiceState, rng: Rng, { ready = () => true, hum, now, dials, student, playingOf }: { ready?: (instrument: VoiceInstrument) => boolean; playingOf?: ((character: string) => Playing | undefined) | undefined; hum?: Hum | undefined; now?: PlaceNow | undefined; dials?: Dials | undefined; student?: Phrase | undefined } = {}): { seconds: number; turn: VoiceTurn | null; joins?: VoiceTurn; answered?: boolean } {
  const company = voices.filter((v) => present.includes(v.character));
  const here = company.filter((v) => ready(v.instrument));
  if (company.length === 0) return { seconds: tune.chordSeconds, turn: null };
  const seconds = phraseSeconds(tune);
  if (here.length === 0 || played === 0) return { seconds, turn: null };
  if (pauses(state, here, playingOf, student !== undefined)) return { seconds, turn: null };
  const chord = tune.chords[played % tune.chords.length]!;
  const last = here.findIndex((v) => v.character === state.last);
  const voice = here[last >= 0 && state.row < TURN ? last : (last + 1) % here.length]!;
  const { character, instrument } = voice;
  const start = at + ENTERS.least + rng() * ENTERS.range;
  const room = at + seconds - BREATH_S - start;
  const alone = company.length === 1;
  const said = state.said.get(character) ?? [];
  const playing = playingOf?.(character), before = heardBefore(state, character, company, at, playing);
  const own = hum?.(voice, { chord, chords: tune.chords, alone, seconds: room, playing, heard: said, begun: state.begun.get(character) ?? [], ...before, answers: student ?? before.answers, asked: student !== undefined, now, dials, done: state.done.get(character) }, rng);
  state.phrase = own ? { notes: own.phrase, until: at + seconds } : undefined;
  state.row = character === state.last ? state.row + 1 : 1;
  state.last = character;
  state.run += 1;
  if (own) {
    const heard = (notes: readonly HumNote[]) => notes.map((n) => ({ ...n, at: start + n.at, slide: n.slide ?? 0 }));
    const next = here[(here.indexOf(voice) + 1) % here.length]!;
    const along = next !== voice && state.row >= TURN && playingOf?.(next.character)?.along !== false && rng() < TOGETHER ? own.second?.(next) : null;
    // only what was heard is remembered
    remember(state, character, own, along);
    return {
      seconds,
      turn: { character, instrument, ...(own.quotes ? { tune: own.tune } : {}), notes: heard(notesOf(own, along)) },
      answered: own.answered ?? false,
      ...(along ? { joins: { character: next.character, instrument: next.instrument, notes: heard(along) } } : {}),
    };
  }
  const count = state.played.get(character) ?? 0;
  state.played.set(character, count + 1);
  const figures = alone ? voice.alone ?? voice.figures : voice.figures;
  return { seconds, turn: { character, instrument, notes: figureOver(voice, figures[count % figures.length]!, tune, chord, start, room) } };
}
