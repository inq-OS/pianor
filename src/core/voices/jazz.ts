/**
 * What a jazz player makes up over a chord of a place's music (ft_1_82 slice 4): a phrase or two joined out of the cells the
 * saxophone solos with over a band (`src/core/solo/`), told in swung eighths. The chord stands still here, so its colour is
 * read from its notes and the scale of the place. Pure.
 */
import { pitchClass } from '../chart/pitch.ts';
import { PPQ } from '../chart/time.ts';
import type { Random } from '../random.ts';
import type { Cell, Colour } from '../solo/cells.ts';
import { heardIn, makeSolo, movedOver, type SoloChord } from '../solo/solo.ts';

/** One note of a phrase as it is heard, in beats from the beat the phrase begins in: one that begins on a beat's second eighth begins at about 0.6. */
export interface JazzNote {
  readonly at: number;
  readonly len: number;
  readonly midi: number;
}

/**
 * `AX-3 provisional:` how often it opens with a riff and says it again; how often it tries to take up what it played last, how
 * many notes of that and how many beats into it; the fewest beats for a line, alone and after such an opening; and how far its
 * eighths go from even (0) to long and short, two to one (1), another way in each line.
 */
export const JAZZ = { develop: 0.5, recalls: 0.5, idea: [3, 6], within: 2.5, fewest: 6, after: 3, swing: [0.55, 1] } as const;

/** What kind of chord this is to a soloist: by its third, fifth and seventh, those of the place's scale where the chord has none. */
export function colourOver(bass: number, notes: readonly number[], scale: readonly number[]): Colour {
  const own = new Set(notes.map((n) => pitchClass(n - bass))), all = new Set(scale.map((n) => pitchClass(n - bass)));
  const has = (half: number, other: number) => own.has(half) || (!own.has(other) && all.has(half));
  if (has(3, 4)) return own.has(6) && !own.has(7) ? 'hd' : own.has(9) || own.has(11) ? 'm6' : 'm';
  return own.has(10) ? 'dom' : 'maj';
}

/** The opening of the phrase before, moved to this chord: the same words over the harmony now, or nothing where they fit badly. */
function takenUp(before: readonly JazzNote[], within: number, chord: SoloChord, range: { readonly low: number; readonly high: number }, random: Random): JazzNote[] {
  const long = before.findIndex((n) => n.len >= 1);
  const idea = before.slice(0, Math.min(long < 0 ? Infinity : long + 1, JAZZ.idea[1])).filter((n) => n.at - before[0]!.at <= within);
  if (idea.length < JAZZ.idea[0]) return [];
  const notes = idea.map(({ at, len, midi }) => ({ tick: Math.round(at * PPQ), dur: Math.round(Math.min(len, 1) * PPQ), midi }));
  const moved = movedOver(notes, 0, [chord], before.at(-1)!.midi, (midi) => midi >= range.low && midi <= range.high, random);
  return moved?.map(({ tick, dur, midi }) => ({ at: tick / PPQ, len: dur / PPQ, midi })) ?? [];
}

/**
 * A phrase of at most `beats` beats over the chord, or null where there is no room for one. `talk`: few notes to many. Now and
 * then it takes up how the phrase it played `before` began and goes on from there, so that one thought runs through them.
 */
export function jazzLine(cells: readonly Cell[], over: { readonly root: number; readonly colour: Colour }, beats: number, range: { readonly low: number; readonly high: number }, talk: number, random: Random, before?: readonly JazzNote[]): JazzNote[] | null {
  const chord = { ...over, tick: 0, ticks: 64 * PPQ };
  const opening = before && random.chance(JAZZ.recalls) ? takenUp(before, Math.min(JAZZ.within, beats - JAZZ.after - 1), chord, range, random) : [];
  const end = opening.at(-1);
  // a breath, and on from the next beat
  const from = end ? Math.ceil(end.at + end.len + 0.25) : 0;
  const whole = end ? Math.floor(beats - from) : 2 * Math.floor(beats / 2);
  if (whole < (end ? JAZZ.after : JAZZ.fewest)) return end ? jazzLine(cells, over, beats, range, talk, random) : null;
  // the soloist leaves the last two beats of a form to the next one
  const solo = makeSolo({ chords: [{ ...chord, ticks: (whole + 2) * PPQ }], cells, range, talk, develop: end ? 0 : JAZZ.develop }, random);
  const notes = solo.flatMap((p) => p.notes);
  const first = notes[0];
  if (!first) return null;
  const swung = heardIn(notes), swing = JAZZ.swing[0] + (JAZZ.swing[1] - JAZZ.swing[0]) * random.next();
  const heard = (tick: number) => tick + (swung(tick) - tick) * swing;
  const start = end ? 0 : Math.floor(first.tick / PPQ) * PPQ;
  const beat = (tick: number) => from + (heard(tick) - start) / PPQ;
  const line = notes.map(({ tick, dur, midi }) => ({ at: beat(tick), len: beat(tick + dur) - beat(tick), midi }));
  const all = [...opening, ...line];
  return all.filter((n) => n.at - all[0]!.at <= beats);
}
