/**
 * The io interfaces the rest of the game may depend on. `src/game` imports only this file from `src/io`,
 * never an implementation (lint-enforced). Implementations: Web MIDI wrapper (`io/midi`), and for development
 * and tests the on-screen keyboard, QWERTY keyboard, scripted/replay keyboard and virtual EZ-220 (`io/mock`).
 */
import type { AbilityGrade, Tunable } from '../core/autoplay';
import type { NoteEvent } from '../core/judge/types';
import type { PianoSetup } from '../core/piano/pianoSetup';

export type Unsubscribe = () => void;

export interface KeyboardStatus {
  state: 'connected' | 'disconnected';
  /** Device name when known. */
  name: string | null;
}

/** The `source` of the events from a real MIDI keyboard (`WebMidiKeyboard`); the monitor leaves them silent by default. */
export const MIDI_SOURCE = 'midi';

/**
 * The `source` of the events from the virtual EZ-220 (tests, demos, the virtual player): MIDI like the real one, but pressed
 * by a machine, so a key pressed again at once is meant (`VIRTUAL_SOURCE` in the judge, ft_0_08).
 */
export { VIRTUAL_SOURCE } from '../core/judge/types';
export type { AwaitedStep } from '../core/autoplay';

/** A source of key events. Emits `NoteEvent`s only: never a Web MIDI object, never a DOM event. */
export interface KeyboardInput {
  readonly id: string;
  getStatus(): KeyboardStatus;
  /** Note events. A note-on with velocity 0 never appears: it is delivered as a note-off. */
  onNote(listener: (event: NoteEvent) => void): Unsubscribe;
  onStatus(listener: (status: KeyboardStatus) => void): Unsubscribe;
  /** Stop listening to the device and drop all listeners. Safe to call twice. */
  dispose(): void;
}

/** Lights keys to show the next note: on the on-screen keyboard, and on a real keyboard that lights keys (ft_Y_06 rule 10). */
export interface KeyLightOutput {
  /** False when lighting does nothing on this output. */
  readonly supported: boolean;
  /** Replace the set of lit keys. */
  setLitKeys(midis: readonly number[]): void;
  /** Show these keys over the lit ones, which wait under them and may change meanwhile; null shows the lit ones again. */
  showOver?(midis: readonly number[] | null): void;
  /** True while a real keyboard shows the lit keys, so a light is seen even with the on-screen keyboard hidden. */
  onDevice?(): boolean;
}

/**
 * The auto-player a power user turns on (ft_1_57): the game presses the awaited keys itself as a player of grade 1 (a first
 * week's beginner) to 5 (clean and steady). Off while no grade is set; a key a person presses on any keyboard turns it off.
 */
export interface AutoPlayControl {
  /** The grade playing now, or null when off. */
  grade(): AbilityGrade | null;
  /** Steps played since the grade was chosen. */
  played(): number;
  /** Start as a player of grade 1 to 5, or stop with null. Refused (nothing happens) for a player who is not a power user. */
  setGrade(grade: number | null): void;
  /** The dice: a player drawn inside `grade`'s ranges, with a new seed (or `seed`, to play a drawn player again). Refused like `setGrade`. */
  roll(grade: number, seed?: number): void;
  /** Play as `player`, set up on the panel (a grade, drawn by the dice, tuned by hand). Refused like `setGrade`. */
  play(player: AbilityGrade): void;
  /** The player last started, also after a stop; null before the first. */
  last(): AbilityGrade | null;
  /** Set some of the playing player's numbers by hand; nothing while off. */
  tune(changes: Partial<Record<Tunable, number>>): void;
  onChange(listener: (grade: AbilityGrade | null) => void): Unsubscribe;
}

/** The MIDI piano attached now, as the setup screen sees it (ft_1_89). */
export interface AttachedPiano {
  /** What it is remembered by. */
  readonly key: string;
  readonly name: string;
  readonly manufacturer: string;
  /** False when the computer cannot send to it: no lights, no sound. */
  readonly canSend: boolean;
  /** What its player found the last time, or null. */
  readonly setup: PianoSetup | null;
  /** The channel (0-based) known by its name to light its keys, so the game's notes are never tried there; null: none known. */
  readonly lightChannel: number | null;
  /** The game does not know it and nobody answered "not now" since the game started: the main menu offers the setup. */
  readonly offer: boolean;
}

/** Sets the attached piano up (ft_1_89): raw messages to it while its player answers, and what was found kept per piano. */
export interface PianoSetupDesk {
  attached(): AttachedPiano | null;
  /** The attached piano's lowest and highest key: as set up, or known by its name; null when nobody told the game. */
  keys(): { readonly low: number; readonly high: number } | null;
  /** Sends a raw MIDI message, at a DOM time (`performance.now()`) or at once. */
  send(data: number[], atMs?: number): void;
  /** Keeps what was found and plays by it at once. */
  save(key: string, setup: PianoSetup): Promise<void>;
  /** Not now: the main menu stops offering this piano until the game starts again. */
  notNow(key: string): void;
  /** The attached piano came, went or changed. */
  onChange(listener: () => void): Unsubscribe;
}

/** The `source` of the events the microphone listener hears from an acoustic piano (ft_Y_25); the monitor never sounds them. */
export const MICROPHONE_SOURCE = 'microphone';

/** Where the microphone stands: off, asking the browser, listening, or why it cannot (no support, refused, failed). */
export type MicrophoneState = 'off' | 'starting' | 'on' | 'unsupported' | 'denied' | 'failed';

/**
 * The microphone that hears an acoustic piano (ft_Y_25, d341). Its key events come through the merged `KeyboardInput` like
 * any keyboard's; this is the part a screen may steer: on and off with the admin page's keyboard, and the keys the judge
 * awaits, which guide the listener's ear but never decide right or wrong (rule 3).
 */
export interface MicrophoneInput {
  /** Start or stop listening. Starting asks the browser for the microphone; the answer is the state. */
  setOn(on: boolean): void;
  state(): MicrophoneState;
  onState(listener: (state: MicrophoneState) => void): Unsubscribe;
  /** The keys the game awaits now, empty for none. */
  setAwaited(midis: readonly number[]): void;
  /** How late a key event arrives after the strike it carries the time of (ms). */
  readonly lagMs: number;
}
