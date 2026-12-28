import { mulberry32 } from '../random.ts';
import type { Motif } from './kiurMotifs.ts';

/**
 * Kiur's song as notes in time (ft_1_66 rule 9), after the real tree pipit's: a phrase or two of the same quick note over and
 * over, a rattle, and the slow falling "seea seea seea" that ends it. In some songs he begins with a few notes of a classical piece
 * instead (`kiurMotifs.ts`), as a bird does that has heard them often. Pure data from a seed: the sound (`io/audio/ambience/`)
 * and his bill (`kiurMotion.ts`) both read it, so he opens it on every note that is heard.
 */
export interface BirdNote {
  /** When it starts and how long it lasts, in seconds from the song's start. */
  readonly at: number;
  readonly lasts: number;
  /** Its pitch as it starts, a third of the way in, and as it ends, in Hz. */
  readonly hz: readonly [number, number, number];
  /** 0 to 1. */
  readonly loud: number;
}

/** His voice, a little under the real bird's 4 to 7 kHz, which is sharp to sit beside. AX-3 provisional. */
export const VOICE = { low: 2600, high: 5600 } as const;

type Rng = () => number;
interface Phrase { notes: BirdNote[]; ends: number }

const within = (rng: Rng, low: number, high: number): number => low + (high - low) * rng();

/** The same note again and again: `count` of them `every` seconds, swelling in, each sliding between its three pitches. */
function repeat(rng: Rng, at: number, count: number, every: number, lasts: number, hz: BirdNote['hz'], loud: number, slowing = 1): Phrase {
  const notes: BirdNote[] = [];
  for (let i = 0; i < count; i++) {
    const sway = 1 + (rng() - 0.5) * 0.015;
    notes.push({ at, lasts, hz: [hz[0] * sway, hz[1] * sway, hz[2] * sway], loud: loud * (0.55 + 0.45 * Math.min(1, i / 3)) * (0.9 + 0.1 * rng()) });
    at += every;
    every *= slowing;
  }
  return { notes, ends: at };
}

/** "Tsip tsip tsip": short falling notes, five to eight a second. */
function chips(rng: Rng, at: number): Phrase {
  const top = within(rng, 4600, VOICE.high);
  return repeat(rng, at, 4 + Math.floor(rng() * 4), within(rng, 0.13, 0.19), 0.06, [top, top * 0.86, top * 0.72], 0.6);
}

/** A rattle: very short notes, fourteen or so a second, on one pitch. */
function rattle(rng: Rng, at: number): Phrase {
  const hz = within(rng, 3600, 4600);
  return repeat(rng, at, 8 + Math.floor(rng() * 6), within(rng, 0.062, 0.078), 0.04, [hz * 1.1, hz, hz * 0.94], 0.42);
}

/** A canary's double note, up and over, four a second. */
function doubles(rng: Rng, at: number): Phrase {
  const hz = within(rng, 3400, 4200);
  return repeat(rng, at, 3 + Math.floor(rng() * 3), within(rng, 0.21, 0.27), 0.13, [hz, hz * 1.24, hz * 0.92], 0.6);
}

/** "Seea seea seea": long notes sliding down, each a little later than the one before. */
function seea(rng: Rng, at: number, count: number): Phrase {
  const top = within(rng, 4300, 5000);
  return repeat(rng, at, count, 0.33, 0.24, [top * 0.94, top, Math.max(VOICE.low, top * 0.6)], 0.8, 1.07);
}

/** How many of his songs begin with a motif, when there is time for one. AX-3 provisional. */
const QUOTES = 0.45;

/** A motif as he whistles it: each note clear and level, scooped into from just below, the long ones held; no note runs into the next. */
function whistled(motif: Motif, at: number): Phrase {
  const notes = motif.notes.map((note): BirdNote => ({ at: at + note.at, lasts: Math.min(0.62, note.lasts * 0.86), hz: [note.hz * 0.965, note.hz, note.hz * 0.998], loud: 0.75 }));
  return { notes, ends: at + motif.seconds };
}

/** His song, never longer than `seconds`: quick phrases first, or one of `motifs` that fits, then the slow falling end. */
export function kiurSong(seed: number, seconds: number, motifs: readonly Motif[] = []): BirdNote[] {
  // which motif, and whether any, is drawn apart, so the songs without one are the same with and without the list
  const quote = mulberry32(seed ^ 0x5eed), quotes = quote() < QUOTES, fitting = motifs.filter((motif) => motif.seconds < seconds - 1.35);
  if (quotes && fitting.length > 0) {
    const { notes, ends } = whistled(fitting[Math.floor(quote() * fitting.length)]!, 0.15);
    const count = Math.min(3, Math.floor((seconds - ends - 0.15) / 0.38));
    return [...notes, ...seea(quote, ends + 0.12, count).notes].filter((note) => note.at + note.lasts < seconds);
  }
  const rng = mulberry32(seed);
  const notes: BirdNote[] = [];
  const last = Math.min(6, Math.max(2, Math.round(seconds * 0.55 / 0.38)));
  const slow = last * 0.42;
  let at = 0.15, before = -1;
  while (at < seconds - slow - 0.9) {
    let kind = Math.floor(rng() * 3);
    if (kind === before) kind = (kind + 1) % 3;
    before = kind;
    const phrase = [chips, rattle, doubles][kind]!(rng, at);
    if (phrase.ends > seconds - slow) break;
    notes.push(...phrase.notes);
    at = phrase.ends + within(rng, 0.05, 0.16);
  }
  notes.push(...seea(rng, at, last).notes);
  return notes.filter((note) => note.at + note.lasts < seconds);
}

/** The one or two soft notes he gives now and then as he lands. */
export function kiurCall(seed: number): BirdNote[] {
  const rng = mulberry32(seed), top = within(rng, 4400, 5000);
  return repeat(rng, 0, 1 + Math.floor(rng() * 2), 0.16, 0.09, [top, top * 0.95, top * 0.7], 0.6).notes;
}

/** Whether one of `notes` sounds at `t` seconds, his bill open a moment longer than the note so that a short one is seen. */
export function singsAt(notes: readonly BirdNote[], t: number): boolean {
  return notes.some((note) => t >= note.at && t < note.at + Math.max(0.09, note.lasts));
}
