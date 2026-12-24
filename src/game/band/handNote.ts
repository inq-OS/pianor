import type { PianoSound } from '../../io/audio';

/** An instrument of the band, as the players that keep the beat use it. */
export type Instrument = Pick<PianoSound, 'noteOn' | 'noteOff' | 'allNotesOff'>;

/** How far ahead notes are handed to the instruments, and how often: a main thread held up for less than this is never heard. */
export const LOOKAHEAD_MS = 300;
export const TICK_MS = 50;
/** Times this close are one: a bar line reached by adding bars and one reached by multiplying them differ in the last digits. */
export const SAME_MS = 0.01;
/** A note lets go this much before its end at most (a tenth of a short one), so the same string can sound again. */
const RELEASE_MS = 60;

/** Hands an instrument one note ahead of its time, from `startMs` to `endMs` on the song clock. */
export function handNote(player: Instrument, note: { readonly midi: number; readonly velocity: number }, startMs: number, endMs: number): void {
  player.noteOn(note.midi, note.velocity, startMs);
  player.noteOff(note.midi, endMs - Math.min(RELEASE_MS, (endMs - startMs) * 0.1));
}
