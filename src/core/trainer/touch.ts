/**
 * Touch (articulation) from key timing (ft_1_60): how long each key was held against the student's own time to the next
 * note, read from note-on and note-off alone. The held share of a note is its key's hold over its slot, the time from its
 * press to the next note's press (over 1: the next key went down before this one came up, an overlap). Each touch is a band
 * of held share, with a gap in ms where a share alone cannot tell (a fast portato needs an audible gap, a tenuto a small
 * one). The slot is the student's own, so the judge needs no tempo and works in Wait mode; a slot far longer than the
 * line's usual time per beat is a pause to read and is not judged. Pure: no DOM, no engine. Never saved.
 */

import { portatoNotes } from '../chart/articulations.ts';
import type { Chart } from '../chart/schema.ts';

/** The touches, shortest to longest. */
export const TOUCHES = ['staccatissimo', 'staccato', 'portato', 'tenuto', 'legato'] as const;
export type Touch = (typeof TOUCHES)[number];

/** A touch asked over a piece in practice: one for every note, or 'written', what the piece's own marks ask (`markedTouches`). */
export type PieceTouch = Touch | 'written';

/**
 * The touch a piece's own marks ask of each note (ft_1_60 rule 6): portato for a dot under a slur, none for the rest.
 * Only portato is asked from the marks (the maintainer needs it; other touches only where trivial).
 */
export function markedTouches(chart: Pick<Chart, 'notes' | 'slurs'>): (Touch | null)[] {
  const portato = portatoNotes(chart);
  return chart.notes.map((_, i) => (portato.has(i) ? 'portato' : null));
}

/**
 * The bands and guards. `AX-3 provisional:` set with the reviewer agent from Bresin and Battel (2000: staccato about 40% of
 * the time to the next note) and the teaching books' portato (a half to nearly the full value, "about three quarters"); no
 * study measures a portato's share. TODO(R2) in ft_1_60: set them from the student's real runs.
 */
export const TOUCH_RULES = {
  /** A share under this is a staccatissimo; one asked as a staccato is still right when the key was down for `staccatoMs`. */
  staccatoFrom: 0.25,
  /**
   * Where a staccato is asked, a key down this long (ms) is long enough for it however late the next one comes: a finger plays a
   * short note in about a tenth of a second at any pace, which is under `staccatoFrom` of a slow beat.
   */
  staccatoMs: 80,
  /** A share from `staccatoFrom` under this is a staccato. */
  portatoFrom: 0.55,
  /** A share from `portatoFrom` under this is a portato, unless its gap is under `portatoGapMs` (then a tenuto). */
  tenutoFrom: 0.88,
  /** A share from this on, or a gap under `legatoGapMs`, is a legato: no gap the ear hears. */
  legatoFrom: 0.97,
  /** A portato's gap is at least this long (ms), so a fast one is still heard apart. */
  portatoGapMs: 60,
  /** A gap under this (ms) is no gap: the keys' timing is not finer than that. */
  legatoGapMs: 20,
  /** A slot longer than this many times the line's usual time per beat is a pause to read: not judged. */
  pauseFactor: 2.5,
  /** A slot this short (ms) or shorter is a slip, not a note played: not judged. */
  slipMs: 150,
} as const;

export type TouchRules = { readonly [K in keyof typeof TOUCH_RULES]: number };

/** The touch a hold of `share` with a gap of `gapMs` before the next note is (a negative gap: an overlap). */
export function touchOf(share: number, gapMs: number, rules: TouchRules = TOUCH_RULES): Touch {
  if (share >= rules.legatoFrom || gapMs < rules.legatoGapMs) return 'legato';
  if (share >= rules.tenutoFrom) return 'tenuto';
  if (share >= rules.portatoFrom) return gapMs < rules.portatoGapMs ? 'tenuto' : 'portato';
  if (share >= rules.staccatoFrom) return 'staccato';
  return 'staccatissimo';
}

/** A touch played against the one asked: right, or held too short or too long for it. */
export type TouchVerdict = 'right' | 'short' | 'long';

export function touchVerdict(asked: Touch, played: Touch): TouchVerdict {
  const d = TOUCHES.indexOf(played) - TOUCHES.indexOf(asked);
  return d === 0 ? 'right' : d < 0 ? 'short' : 'long';
}

/** One note of the line as played: its right key's press, its release (null while held) and its written length in beats. */
export interface TouchNote {
  midi: number;
  pressMs: number;
  releaseMs: number | null;
  beats: number;
  /** The first wrong key after it (more than `slipMs` later), before the next right one; absent with none. */
  wrongMs?: number;
}

/** A note's touch once known: its held share, gap and touch, or `paused` (a pause to read or a slip: not judged). */
export type NoteTouch =
  | { kind: 'judged'; share: number; gapMs: number; touch: Touch; verdict: TouchVerdict }
  | { kind: 'paused' };

/** A hold of `heldMs` (null: still down when the slot ended, an overlap) in a slot of `slotMs`, against the touch asked. */
function judgeHold(asked: Touch, heldMs: number | null, slotMs: number, rules: TouchRules): NoteTouch {
  const share = heldMs === null ? 1 : heldMs / slotMs;
  const gapMs = heldMs === null ? 0 : slotMs - heldMs;
  const read = heldMs === null ? 'legato' : touchOf(share, gapMs, rules);
  const touch = asked === 'staccato' && read === 'staccatissimo' && heldMs! >= rules.staccatoMs ? 'staccato' : read;
  return { kind: 'judged', share, gapMs, touch, verdict: touchVerdict(asked, touch) };
}

/**
 * A note's touch in its slot, or, when a wrong key came `wrongMs` after its press, in the time to that key if that makes it
 * right: the student let go for the key they took for the next one, and the search for the right key says nothing about the
 * hold. Never the other way round: a hold right in its own slot stays right. `pausedAt`: a slot this long is a pause to read.
 */
export function judgeTouch(asked: Touch, heldMs: number | null, slotMs: number, wrongMs: number | null, pausedAt: number, rules: TouchRules): NoteTouch {
  const own: NoteTouch = slotMs > pausedAt ? { kind: 'paused' } : judgeHold(asked, heldMs, slotMs, rules);
  if (wrongMs === null || (own.kind === 'judged' && own.verdict === 'right') || wrongMs > pausedAt) return own;
  const toWrong = judgeHold(asked, heldMs, wrongMs, rules);
  return toWrong.kind === 'judged' && toWrong.verdict === 'right' ? toWrong : own;
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * The line's usual time per beat (ms): the median of its notes' slots per written beat, the slips left out; null before two
 * notes are played.
 */
export function beatMs(notes: readonly TouchNote[], rules: TouchRules = TOUCH_RULES): number | null {
  const perBeat: number[] = [];
  for (let i = 0; i + 1 < notes.length; i++) {
    const slot = notes[i + 1]!.pressMs - notes[i]!.pressMs;
    if (slot > rules.slipMs && notes[i]!.beats > 0) perBeat.push(slot / notes[i]!.beats);
  }
  return median(perBeat);
}

/**
 * Each note's touch against `asked` (one touch for every note, or one per note in the same order), in order: null while it is not known yet (its key still down and its slot still open,
 * or the last note before the line's time per beat is known). A note's slot is the time to the next note's press; the last
 * note's is its written beats at the line's usual time per beat (`beatMs`). A note before a wrong key: `judgeTouch`.
 */
export function lineTouches(notes: readonly TouchNote[], asked: Touch | readonly Touch[], done: boolean, rules: TouchRules = TOUCH_RULES): (NoteTouch | null)[] {
  const usual = beatMs(notes, rules);
  return notes.map((note, i) => {
    const want = typeof asked === 'string' ? asked : asked[i]!;
    const next = notes[i + 1];
    const last = next === undefined;
    if (last && !done) return null;
    // every slot before it a slip: there is no time per beat to judge the last note by, and the line is over all the same
    if (last && usual === null) return note.releaseMs === null ? null : { kind: 'paused' };
    const slot = next ? next.pressMs - note.pressMs : usual! * note.beats;
    if (next && slot <= rules.slipMs) return { kind: 'paused' };
    // a key still down: an overlap once the next note is down, else not known yet
    if (note.releaseMs === null && !next) return null;
    const held = note.releaseMs === null ? null : note.releaseMs - note.pressMs;
    const wrong = next && note.wrongMs !== undefined ? note.wrongMs - note.pressMs : null;
    return judgeTouch(want, held, slot, wrong, next && usual !== null ? rules.pauseFactor * usual * note.beats : Infinity, rules);
  });
}

/** How many of the judged notes were played with the asked touch, and how many were judged. */
export function touchCount(touches: readonly (NoteTouch | null)[]): { right: number; judged: number } {
  let right = 0;
  let judged = 0;
  for (const t of touches) {
    if (t?.kind !== 'judged') continue;
    judged += 1;
    if (t.verdict === 'right') right += 1;
  }
  return { right, judged };
}
