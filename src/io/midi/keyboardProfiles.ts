/**
 * What the game must know about a MIDI keyboard to send its own notes to it (ft_0_06.AC5, ft_0_07.AC4), told apart by the
 * name of its port. Only `src/io` reads this: input is the same for every keyboard (`KeyboardInput`, `NoteEvent`), so
 * nothing above `src/io/keyboard.ts` knows which keyboard is attached.
 *
 * What is verified on hardware is in `docs/hardware-notes.md`; the rest of each profile is an assumption marked below.
 */
import { plainPortName } from '../../core/piano/pianoSetup';
import type { KeyboardModel } from '../../core/velocity/velocity';

/** A voice picked by bank select and program change (program sent 0-based). */
export interface KeyboardVoice {
  msb: number;
  lsb: number;
  program: number;
}

/**
 * How a keyboard lights a key from the computer (ft_Y_06 rule 10): a note-on on `channel` at `velocity` lights it, a note-off
 * darkens it. Channels here are 0-based (the status byte's low nibble); a keyboard's menu shows channel 0 as "channel 1".
 */
export interface KeyLightNotes {
  readonly channel: number;
  readonly velocity: number;
}

/** One player of the band on the keyboard: its channel (0-based) and its voice. */
export interface BandVoice {
  readonly channel: number;
  readonly voice: KeyboardVoice;
}

export interface KeyboardProfile {
  /** The model; its softest and hardest press are in `KEYBOARD_VELOCITY` (core_23). */
  readonly id: KeyboardModel;
  /** True when the game knows this piano, by its name or because a player set it up (ft_1_89); false: everything here is a safe guess. */
  readonly known: boolean;
  /** True when a note the computer sends on the light channel may light a key, which would give the answer away (AX-0). */
  readonly lightsKeys: boolean;
  /** How the game lights a key on this keyboard, or null where it never does. */
  readonly light: KeyLightNotes | null;
  /** The channel (0-based, the low nibble of a status byte) the game's own notes go out on. */
  readonly soundChannel: number;
  /** The voice to pick before the first note, or null to keep the one chosen on the keyboard's panel. */
  readonly voice: KeyboardVoice | null;
  /** The channel (0-based) of its drums, for the click (ft_0_07.AC7), or null where it is not known to have any. */
  readonly drumChannel: number | null;
  /** True when the game's notes and click go to it by themselves (`auto`, ft_0_07.AC6): only where its sound is verified. */
  readonly autoSound: boolean;
  /** The voices of the band (ft_1_81 rule 22), each on a channel of its own, never the light's or the drums'; null where it is not known to play several at once. */
  readonly band: { readonly piano: BandVoice; readonly bass: BandVoice; readonly lead: BandVoice } | null;
}

/**
 * Yamaha EZ-220. Port "Digital Keyboard" on Windows (verified). Channel 0 lights keys and its velocity is the lit note's
 * volume: velocity 1 lights a key with no sound, velocity 0 is a release and lights nothing (verified by the maintainer); the game's own notes go on channel 1, the
 * plain piano. Grand Piano 1 is bank 0/112, program 1 per Yamaha's manual (`docs/hardware/ez-220-reference.md`); channel 9
 * plays drums (verified). The band: channels 2 and 3 sound and light nothing (verified), 4 is taken to do the same; the bass is
 * the manual's Acoustic Bass (bank 0/0, program 33), the lead General MIDI's nylon guitar (program 25), not heard yet.
 */
export const EZ220_PROFILE: KeyboardProfile = {
  id: 'ez-220', known: true, lightsKeys: true, light: { channel: 0, velocity: 1 }, soundChannel: 1, voice: { msb: 0, lsb: 112, program: 0 }, drumChannel: 9, autoSound: true,
  band: {
    piano: { channel: 2, voice: { msb: 0, lsb: 112, program: 0 } },
    bass: { channel: 3, voice: { msb: 0, lsb: 0, program: 32 } },
    lead: { channel: 4, voice: { msb: 0, lsb: 0, program: 24 } },
  },
};

/**
 * Yamaha YDP-166 (Arius), 88 keys, no key lights. Assumptions until a person runs the spike on it: the port is named like
 * Yamaha's other digital pianos ("Digital Piano") or carries the model; channel 0 plays the panel's voice. No voice is sent,
 * because its bank numbers are not checked against its MIDI reference: whatever voice is set on the panel plays.
 */
export const YDP166_PROFILE: KeyboardProfile = { id: 'ydp-166', known: true, lightsKeys: false, light: null, soundChannel: 0, voice: null, drumChannel: null, autoSound: false, band: null };

/** Any other keyboard: lights are never assumed (ft_Y_06 rule 8), so none; its notes go on channel 1 (0-based) all the same, and no voice is sent, since its bank numbers are unknown. */
export const UNKNOWN_PROFILE: KeyboardProfile = { id: 'unknown', known: false, lightsKeys: false, light: null, soundChannel: 1, voice: null, drumChannel: null, autoSound: false, band: null };

const BY_NAME: readonly [RegExp, KeyboardProfile][] = [
  [/EZ-?220|^Digital Keyboard/i, EZ220_PROFILE],
  [/YDP-?166|^Digital Piano/i, YDP166_PROFILE],
];

/** The profile of the keyboard whose port has this name; `UNKNOWN_PROFILE` for any other or no name. */
export function profileOfPort(name: string | null | undefined): KeyboardProfile {
  const port = plainPortName(name ?? '');
  return BY_NAME.find(([pattern]) => pattern.test(port))?.[1] ?? UNKNOWN_PROFILE;
}

/** Ports the automatic choice prefers over others: a keyboard Pianor knows. */
export const KNOWN_KEYBOARD_NAME = /EZ-?220|YDP-?166|^(\d+- ?)?Digital (Keyboard|Piano)|Yamaha/i;
