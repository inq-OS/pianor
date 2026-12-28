/**
 * Audio interfaces the rest of the game may depend on (`src/game` imports only this file from `src/io`).
 * One audio clock serves the whole game: song time is `AudioContext` time in milliseconds, and key events,
 * the metronome and note playback are all placed on it.
 */
import type { Heard } from '../core/island/earshot';
import type { Dials } from '../core/character/nature';
import type { TapSound } from '../core/backing/figures';
import type { Guitar } from '../core/backing/track';
import type { MeetingTune } from '../core/band/meeting';
import type { BirdNote } from '../core/sound/kiurSong';
import type { Rng } from '../core/sound/music';
import type { Unsubscribe } from './keyboard';
import type { PianoSoundKind } from '../core/sound/pianoSound';
import type { AmbienceSet } from '../core/sound/ambience';
import type { Home } from '../core/sound/leadIn';
import type { Phrase, PlaceNow, VoiceInstrument, VoiceNote } from '../core/sound/sceneVoices';

/**
 * How far ahead (ms) sounds are handed to Web Audio: the metronome places its clicks this far ahead, and a scheduled note
 * (the count-in's grace, d121) is queued no earlier, so a screen that stops or starts over leaves at most this much behind.
 */
export const SCHEDULE_LOOKAHEAD_MS = 120;

export interface SongClock {
  /** Current song time in ms on the audio clock. */
  nowMs(): number;
  /** Map a DOM timestamp (`event.timeStamp`, the `performance.now()` timeline) onto song time. */
  fromDomTime(domMs: number): number;
  /**
   * The song time up to which every key pressed has reached the game (`KeysArrived`), as a key pressed then carries it: a
   * judge that runs on time is moved to this moment, never to `nowMs`, so a key still waiting behind a slow picture is not
   * counted as missed (core_01.AC15). Ask once at every picture.
   */
  keysUntilMs(): number;
}

export interface PianoSound {
  /** True once the samples are decoded. Notes played before that are silent. */
  readonly loaded: boolean;
  /** Resolves when loading has finished (also if some samples failed; see `failed`). Never rejects. */
  readonly ready: Promise<void>;
  /** Number of samples that could not be loaded. */
  readonly failed: number;
  /** Start a note now, or at song time `atMs`. Velocity is MIDI velocity 1 to 127. */
  noteOn(midi: number, velocity: number, atMs?: number): void;
  /** Release a note (the damper comes down) now or at song time `atMs`. */
  noteOff(midi: number, atMs?: number): void;
  /** Silence every note, also one due later; `keep` leaves the key the student has just struck sounding (the game's own sound; a keyboard's stops whole). */
  allNotesOff(keep?: number): void;
  /** Master volume, 0 to 1. */
  setVolume(volume: number): void;
  /** The full recordings or the light ones (short and mono, ft_0_07.AC3). */
  readonly sound: PianoSoundKind;
  /** Switch between them while the game runs; resolves once new notes play the new sound. Never rejects. */
  setSound(sound: PianoSoundKind): Promise<void>;
}

export interface BeatInfo {
  /** Beats since the metronome started, from 0. */
  index: number;
  bar: number;
  /** 0 for the first beat of the bar. */
  beatInBar: number;
  /** Song time in ms the click sounds at. */
  atMs: number;
}

export interface MetronomeSound {
  readonly running: boolean;
  /**
   * Start clicking. The first beat is at `startAtMs` song time, or as soon as possible; with `beats`, stop after that many.
   * Beats at a time in `silentAtMs` are counted and reported but not clicked (a count-in's grace note, d121).
   * `beatQuarters` is one click's length in quarters when it is not a quarter (1.5 in 6/8, 2 in 2/2, d332); `bpm` stays quarter beats.
   * `groupBeats` are the clicks of a bar that start a group in an odd meter, clicked as high as the first but no louder than the rest (core_09.AC99).
   * With `takeOverAtMs` a click already running (one without `beats`) goes on up to that song time and this one follows it, no
   * beat lost or clicked twice (a section's next lap, core_03.AC4); without it the old click stops at once.
   * `onComputer` keeps this click on the computer's speakers even where the keyboard would sound it (ft_0_07.AC7): for a click
   * before or under music that plays from there, so the two are heard together.
   * `share` makes the click softer than its full loudness, 0 to 1 (ft_1_02f.AC14).
   * `firstBeat` numbers the first click when it joins a bar part-way (default 0, the bar's first beat, which is accented).
   */
  start(options: { bpm: number; beatsPerBar: number; beatQuarters?: number; groupBeats?: readonly number[]; startAtMs?: number; beats?: number; silentAtMs?: readonly number[]; firstBeat?: number; changes?: readonly { beat: number; beatsPerBar: number; beatQuarters: number; groupBeats?: readonly number[] }[]; tempos?: readonly { beat: number; rate: number }[]; takeOverAtMs?: number; onComputer?: boolean; share?: number }): void;
  stop(): void;
  /** Change tempo (quarter beats a minute, the click keeps its `beatQuarters`); it applies from the next beat. */
  setBpm(bpm: number): void;
  /** Called about when each beat sounds. */
  onBeat(listener: (beat: BeatInfo) => void): Unsubscribe;
}

/** The quiet sounds of a place (ft_1_40): one set plays at a time, made live, under the piano. */
export interface AmbienceSound {
  /** Fades over to `set` (`SILENCE` for none); the same set again changes nothing. */
  play(set: AmbienceSet): void;
  /** The overall loudness, 0 to 1, reached over `seconds` (a short ramp by default). */
  setLevel(level: number, seconds?: number): void;
  /** Kiur sings `notes` once, from this side of the room (-1 left to 1 right), at the loudness of the place's sounds; call what it returns to stop him (ft_1_66). */
  sing(notes: readonly BirdNote[], pan: number): () => void;
}

/** The quiet music (ft_1_41): the tunes of a time of day, one after another, under the piano. */
/** What those of the student's band among the characters `present` play together (ft_1_82 rule 17), at this hour and in this wind; `heard` are the ids of the tunes they played already. Null where there is no band. */
export type Together = (present: readonly string[], now: PlaceNow, heard: readonly string[], rng: Rng) => MeetingTune | null;

export interface MusicSound {
  /** Music of the time of day `place` reads when each tune begins, or none (null): left for a screen without music, it fades out. The characters' phrases follow the hour and the wind as they change. */
  play(place: (() => PlaceNow) | null): void;
  /**
   * Who is in the scene, each adding a voice to the music (ft_1_41.AC6); null while somebody talks there. `from` reads where they play and how that is
   * heard here (ft_1_82 rule 26), null while nobody is heard: whoever plays goes on where the student hears the same place from another; without it they are here, and new.
   */
  setPresent(present: () => readonly string[] | null, together?: Together, from?: () => Heard | null): void;
  /** The student has just played `phrase` and stopped: the next of them to play answers it (ft_1_82 rule 15). */
  answer(phrase: Phrase): void;
  /** The screen with music was left for a piece at home in `home`: two chords lead into its key in place of the fade, until the student plays (ft_1_41.AC9). */
  leadInto(home: Home): void;
  /** Something else begins to sound: what leads into a piece ends. */
  giveWay(): void;
  /** Who of them is heard at this moment, if any. */
  readonly playingNow: string | null;
  /** Whether a character is heard at this moment, also one of several who play together. */
  plays(character: string): boolean;
  /** The id of the tune of its own a character was heard playing just now (ft_1_82.AC13), or null. */
  tuneOf(character: string): string | null;
  /** The overall loudness, 0 to 1, reached over `seconds` (a short ramp by default). */
  setLevel(level: number, seconds?: number): void;
}

/** A character heard by the dials a grown-up is turning, before they are saved (ft_1_82 rule 3). */
export interface AuditionSound {
  /** Plays a few phrases of `character`'s by `dials`, in place of any still playing; `ended` is called once they have rung out, not when cut. */
  play(character: string, dials: Dials, ended: () => void): Promise<void>;
  stop(): void;
}

/** An instrument of the band: it may be fetched while another plays. */
export interface BandInstrument extends PianoSound {
  /** It has all the recordings it will get, and there are some: `loaded` stays false when a single one is missing. */
  readonly playable: boolean;
}

/** The band's players on the keyboard: `piano` for the chords and a song's tune, `lead` for the voice over them. */
export interface BandOnKeyboard {
  readonly piano: BandPlayerSound;
  readonly bass: BandPlayerSound;
  readonly lead: BandPlayerSound;
}

/** What a player of the band is asked to do. */
export type BandPlayerSound = Pick<PianoSound, 'noteOn' | 'noteOff' | 'allNotesOff'>;

/** A note blown at song time `atMs` until `endMs`. */
export interface HornNote {
  readonly midi: number;
  /** MIDI velocity, 1 to 127. */
  readonly velocity: number;
  readonly atMs: number;
  readonly endMs: number;
  /** The key it slides out of, when it is joined to the note before, and when the one joined to it begins. */
  readonly from?: number;
  readonly intoMs?: number;
  /** Half steps under its pitch it begins. */
  readonly scoop: number;
}

/** A wind instrument of the band: a note is told whole, for how it ends depends on what comes after it. */
export interface HornSound {
  /** There are recordings to play. */
  readonly playable: boolean;
  /** Fetches its recordings the first time. Never rejects. */
  load(): Promise<void>;
  blow(note: HornNote): void;
  /** Silences every note, also one due later. */
  allNotesOff(): void;
}

/** Hand percussion: each beat is struck once and rings out by itself. */
export interface TapPlayer {
  /** Fetches the recordings the first time; resolves when they can sound. Never rejects. */
  load(): Promise<void>;
  /** Beats `sound` so that its stroke is heard at `atMs`; silent while its recordings are still being fetched. */
  tap(sound: TapSound, velocity: number, atMs: number): void;
  /** Stops what sounds and drops what is still to come. */
  allNotesOff(): void;
}

/**
 * The instruments of a backing track (ft_1_81): one of its guitars or a piano for its chords, a double bass, and that piano for a song's
 * tune. They are not the student's own piano, so a note the band lets go never cuts one the student holds.
 */
export interface BandSound {
  /**
   * The band as the attached keyboard's own voices (ft_1_81 rule 22), for a track whose chords are the piano's; null while the
   * game's notes sound from the computer, or the keyboard is not known to play several voices. Ask at every note: it comes and goes.
   */
  readonly onKeyboard: BandOnKeyboard | null;
  readonly guitars: Readonly<Record<Guitar, BandInstrument>>;
  readonly piano: PianoSound;
  readonly bass: PianoSound;
  /** The border guard's saxophone, fetched when it is first asked for. */
  readonly sax: HornSound;
  /** The hands beside the band (ft_1_94), fetched when first asked for. */
  readonly taps: TapPlayer;
  /** Fetches the piano, the bass and this one guitar, each the first time it is asked for; resolves when all can play. Never rejects. */
  load(guitar: Guitar): Promise<void>;
  /** How loud the whole band is, 1 as it was balanced; heard at once, what sounds now too. */
  setVolume(volume: number): void;
}

/** The musicians of the student's band (ft_1_83): each plays the notes of its part at their exact times. */
export interface MusiciansSound {
  /** Fetches an instrument's recordings the first time; resolves when it can play. Never rejects. */
  load(instrument: VoiceInstrument): Promise<void>;
  /** Whether it has been fetched and can sound; false as well where its recordings could not be. */
  has(instrument: VoiceInstrument): boolean;
  /** Plays `notes`, their times in seconds from song time `atMs`. */
  play(instrument: VoiceInstrument, notes: readonly VoiceNote[], atMs: number): void;
  /** Everybody falls silent, and what was still to come is dropped. */
  stop(): void;
}

export interface GameAudio {
  clock: SongClock;
  piano: PianoSound;
  metronome: MetronomeSound;
  ambience: AmbienceSound;
  music: MusicSound;
  audition: AuditionSound;
  band: BandSound;
  musicians: MusiciansSound;
}
