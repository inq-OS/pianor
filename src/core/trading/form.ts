/**
 * Whether the student keeps the form while bars are traded (ft_1_83 rule 1), which is what the border guard asks: they come in
 * in the first of their bars, end on a note of the chord that sounds, and leave the other's bars to the other. What they play
 * between is theirs, as in any trade (ft_1_93). Moments are in bars from the start of the trade. Pure.
 */
import { chordInKey } from '../backing/degree.ts';
import { TRADE_BARS } from '../backing/phrase.ts';
import { playedBars, type BackingTrack } from '../backing/track.ts';
import { pitchClass } from '../chart/pitch.ts';
import { pulsesPerBar } from '../chart/time.ts';

/** `AX-3 provisional:` */
export const FORM_RULES = {
  /** The answers that must keep the form for a round to count. */
  need: 3,
  /** A key so many beats before a turn belongs to it already, so that one who comes in too soon does not spoil the answer before. */
  early: 1,
  /** A key in so many beats after a turn is still its end: a line may land on the first beat of the bars that follow. */
  lands: 1,
  /** A last note so many beats before a chord may belong to that chord already: a key a moment ahead of the beat. */
  ahead: 0.25,
} as const;

/** A key pressed, and when. */
export interface FormKey { readonly midi: number; readonly at: number }

/** What the form is made of: the beats of a bar, and the notes of the chord that sounds at a moment, as pitch classes. */
export interface FormSong { readonly beats: number; readonly tonesAt: (at: number) => readonly number[] }

/** Nobody came in in the first bar; the last note is none of the chord's; it went on into the other's bars. */
export type FormSlip = 'late' | 'off' | 'over';
export type FormState = 'open' | 'kept' | FormSlip;

/** The first bar of the student's turn `answer`, counted from 0. */
const startOf = (answer: number) => (2 * answer + 1) * TRADE_BARS;

/** The keys that belong to the student's turn `answer`, from a little before its first bar to the beat it may land on. */
function ownKeys(keys: readonly FormKey[], answer: number, beats: number): FormKey[] {
  const start = startOf(answer);
  return keys.filter((k) => k.at >= start - FORM_RULES.early / beats && k.at < start + TRADE_BARS + FORM_RULES.lands / beats);
}

/** The key the student's turn `answer` ends on, which its end is judged by. */
export const endKey = (keys: readonly FormKey[], answer: number, { beats }: FormSong): FormKey | undefined => ownKeys(keys, answer, beats).at(-1);

/** Whether a key at `at`, after the last of a trade's `bars`, is still the end of the last answer: nothing comes after it to run over into. */
export const landsAfter = (at: number, bars: number, beats: number): boolean => at < bars + FORM_RULES.lands / beats;

/**
 * The written note that `end`, pressed at `tick` of its line and written on a grid of `grid` ticks, became, by its index; -1 where the line does not hold it: a key
 * in the last moment before the bar line is not written, and an earlier note of the same key is not the end.
 */
export const writtenEnd = (notes: readonly { readonly midi: number; readonly tick: number }[], end: Pick<FormKey, 'midi'>, tick: number, grid: number): number =>
  notes.findIndex((n) => n.midi === end.midi && n.tick - tick > -grid / 2 && n.tick - tick <= grid / 2);

/** How the student's turn `answer` stands at the moment `now`: `open` until it is over, or until it is plain that nobody came in. */
export function formOf(keys: readonly FormKey[], answer: number, now: number, { beats, tonesAt }: FormSong): FormState {
  const start = startOf(answer), end = start + TRADE_BARS, early = FORM_RULES.early / beats, landed = end + FORM_RULES.lands / beats;
  const inside = (from: number, to: number) => keys.filter((k) => k.at >= from && k.at < to);
  // the bars before the first answer have no answer before them to run over from
  if ((answer === 0 && inside(0, start - early).length > 0) || inside(landed, end + TRADE_BARS - early).length > 0) return 'over';
  const own = ownKeys(keys, answer, beats);
  if (own.length === 0 || own[0]!.at >= start + 1) return now >= start + 1 ? 'late' : 'open';
  if (now < landed) return 'open';
  const last = own.at(-1)!, at = Math.max(start, last.at);
  return [at, at + FORM_RULES.ahead / beats].some((moment) => tonesAt(moment).includes(pitchClass(last.midi))) ? 'kept' : 'off';
}

/** Whether a round of answers counts: all but one of a whole trade. */
export const formHeld = (states: readonly FormState[]): boolean => states.filter((s) => s === 'kept').length >= Math.min(FORM_RULES.need, states.length);

/** The form of a trade round `track`. */
export function formSong(track: BackingTrack): FormSong {
  const bars = playedBars(track), beats = pulsesPerBar(track.meter);
  return {
    beats,
    tonesAt: (at) => {
      const beat = (at - Math.floor(at)) * beats;
      let from = 0;
      const { chords } = bars[Math.floor(at) % bars.length]!;
      return chordInKey(track, (chords.find(({ beats: long }) => (from += long) > beat) ?? chords.at(-1)!).chord).tones;
    },
  };
}
