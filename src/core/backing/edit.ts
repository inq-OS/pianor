/** Changes to a backing track (ft_1_81): each gives a new track, and one the schema takes. Pure. */
import { PIECE_BPM, pulsesPerBar } from '../chart/time.ts';
import { BACKING_LIMITS, BACKING_SCHEMA_VERSION, barsText, parseBars, type BackingBar, type BackingSection, type BackingTrack, type Feel, type Progression } from './track.ts';
import { swingsByItself } from './feel.ts';
import { FIGURES, fitsFigure, type FigureName } from './figures.ts';
import { inOtherMode, numeralOf, type BackingKey, type DegreeChord } from './degree.ts';

const BPM_STEP = 5;

/** A track of one section, from a progression of the library. */
export function trackFrom(progression: Progression, fifths = 0): BackingTrack {
  return {
    schemaVersion: BACKING_SCHEMA_VERSION, fifths, mode: progression.mode, meter: { num: 4, den: 4 }, bpm: 90, feel: 'turns', swing: false, sound: 'guitar',
    sections: [{ name: 'A', bars: progression.bars, from: progression.id }], form: ['A'],
  };
}

export const beatsOf = (track: BackingTrack): number => pulsesPerBar(track.meter);
export const barsOf = (track: BackingTrack, name: string): BackingBar[] => parseBars(track.sections.find((s) => s.name === name)!.bars, beatsOf(track))!;

const withSection = (track: BackingTrack, section: BackingSection): BackingTrack =>
  ({ ...track, sections: track.sections.map((s) => (s.name === section.name ? section : s)) });

/** The section filled with a progression's bars. */
export function fillSection(track: BackingTrack, name: string, progression: Progression): BackingTrack {
  return withSection(track, { name, bars: progression.bars, from: progression.id });
}

/** The section one bar longer: `bar` stands twice; null where a section holds no more. */
export function addBar(track: BackingTrack, name: string, bar: number): BackingTrack | null {
  const bars = barsOf(track, name);
  return bars.length >= BACKING_LIMITS.bars ? null : withSection(track, { name, bars: barsText(bars.flatMap((b, i) => (i === bar ? [b, b] : [b]))) });
}

/** The chord at `place` in two, so that its second half can be another chord; null for a chord of one beat. */
export function splitChord(track: BackingTrack, name: string, bar: number, place: number): BackingTrack | null {
  const bars = barsOf(track, name);
  const { chord, beats } = bars[bar]![place]!;
  if (beats < 2) return null;
  const second = Math.floor(beats / 2);
  return withSection(track, { name, bars: barsText(bars.map((b, i) => (i === bar ? b.flatMap((c, k) => (k === place ? [{ chord, beats: beats - second }, { chord, beats: second }] : [c])) : b))) });
}

/** The section without a chord: the one before it in the bar (or after the first) lasts on in its place; a bar's only chord takes the bar with it; null for the section's last bar. */
export function removeChord(track: BackingTrack, name: string, bar: number, place: number): BackingTrack | null {
  const bars = barsOf(track, name);
  const chords = bars[bar]!;
  if (chords.length === 1) return bars.length === 1 ? null : withSection(track, { name, bars: barsText(bars.filter((_, i) => i !== bar)) });
  const heir = place === 0 ? 1 : place - 1;
  const left = chords.map((c, k) => (k === heir ? { ...c, beats: c.beats + chords[place]!.beats } : c)).filter((_, k) => k !== place);
  return withSection(track, { name, bars: barsText(bars.map((b, i) => (i === bar ? left : b))) });
}

/** One chord of the section's bar set to another. */
export function setChord(track: BackingTrack, name: string, bar: number, place: number, chord: DegreeChord): BackingTrack {
  const bars = barsOf(track, name).map((b, i) => (i === bar ? b.map((c, k) => (k === place ? { ...c, chord } : c)) : b));
  return withSection(track, { name, bars: barsText(bars) });
}

/** The track in another key: its chords move with it, and a key of the other mode takes the chords that do the same there. */
export function toKey(track: BackingTrack, key: BackingKey): BackingTrack {
  if (key.mode === track.mode) return { ...track, fifths: key.fifths };
  const sections = track.sections.map((s) => ({ name: s.name, bars: barsText(barsOf(track, s.name).map((b) => b.map((c) => ({ ...c, chord: inOtherMode(c.chord, key.mode) })))) }));
  return { ...track, fifths: key.fifths, mode: key.mode, sections };
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The form with one more turn at its end: a section it has, or (null) a new one filled with `progression`; null when the track is full. */
export function addTurn(track: BackingTrack, name: string | null, progression: Progression): BackingTrack | null {
  if (track.form.length >= BACKING_LIMITS.form) return null;
  if (name !== null) return { ...track, form: [...track.form, name] };
  if (track.sections.length >= BACKING_LIMITS.sections) return null;
  const next = [...LETTERS].find((l) => !track.sections.some((s) => s.name === l))!;
  return { ...track, sections: [...track.sections, { name: next, bars: progression.bars, from: progression.id }], form: [...track.form, next] };
}

/** The form without one of its turns, and without a section no turn plays any more; null for the last turn, which stays. */
export function removeTurn(track: BackingTrack, turn: number): BackingTrack | null {
  if (track.form.length < 2) return null;
  const form = track.form.filter((_, i) => i !== turn);
  return { ...track, form, sections: track.sections.filter((s) => form.includes(s.name)) };
}

/** Played another way; the ways that ask for swing bring it, the others are even until asked. */
export const setFeel = (track: BackingTrack, feel: Feel): BackingTrack => ({ ...track, feel, swing: swingsByItself(feel) });

/** The track's bars in another meter: a bar's chords share its beats anew, and one with more chords than beats becomes two. */
function inMeter(track: BackingTrack, meter: BackingTrack['meter']): BackingTrack {
  const beats = pulsesPerBar(meter);
  const sections = track.sections.map((s) => {
    const bars = barsOf(track, s.name).flatMap((bar) => Array.from({ length: Math.ceil(bar.length / beats) }, (_, i) => bar.slice(i * beats, (i + 1) * beats)));
    return { name: s.name, bars: bars.map((bar) => bar.map((c) => numeralOf(c.chord)).join(' ')).join(' | ') };
  });
  return { ...track, meter, sections };
}

/**
 * An own track played in a style (ft_1_94): in its meter and tempo and on its instrument, over the style's own chords while
 * nobody has set a chord or a section by hand, else over the track's; null when its bars in the new meter are too many to keep.
 */
export function inStyle(track: BackingTrack, style: FigureName, library: readonly Progression[]): BackingTrack | null {
  const { meter, bpm, sound } = FIGURES[style];
  const own = library.find((p) => p.feel === style);
  const untouched = track.sections.length === 1 && track.form.length === 1 && track.sections[0]!.from !== undefined;
  const chords = own && untouched ? { ...track, meter, mode: own.mode, sections: [{ name: track.sections[0]!.name, bars: own.bars, from: own.id }] }
    : fitsFigure(style, track.meter) ? track : inMeter(track, meter);
  if (chords.sections.some((s) => barsOf(chords, s.name).length > BACKING_LIMITS.bars)) return null;
  return { ...setFeel(chords, style), bpm, ...(sound === 'piano' ? { sound } : { sound: 'guitar' as const, guitar: sound }) };
}

/** The tempos dragged to on the tempo's bar (quarters a minute); single steps go on past its ends, to a piece's own bounds. */
export const TEMPO_TRACK = { min: 40, max: 240, step: BPM_STEP } as const;

/** The tempo a step of five faster (1) or slower (-1) than `bpm`, in a track's bounds. */
export function stepTempo(bpm: number, direction: 1 | -1): number {
  return Math.min(PIECE_BPM.max, Math.max(PIECE_BPM.min, Math.round(bpm / BPM_STEP + direction) * BPM_STEP));
}
