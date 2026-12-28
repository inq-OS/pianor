/**
 * A song's chords as a backing track (ft_1_81): the ones written with it, else read from its notes, each with how sure the
 * reading is, its phrases as the sections of the form, and its tune to lay over the backing. Pure.
 */
import type { Chart } from '../chart/schema.ts';
import { keyAt, plainKey } from '../chart/key.ts';
import { PIECE_BPM, PPQ, meterAt, pulsesPerBar, ticksPerBar } from '../chart/time.ts';
import { readMusic, type Harmony, type Heard } from '../musicality/index.ts';
import { writtenBars } from './chordNames.ts';
import { degreeIn, numeralOf, type BackingKey, type ChordSuffix, type DegreeChord } from './degree.ts';
import { BACKING_LIMITS, BACKING_SCHEMA_VERSION, barsText, playedBars, type BackingBar, type BackingTrack, type Feel } from './track.ts';
import { toKey } from './edit.ts';
import { tuneChords, type FoundChord } from './tuneChords.ts';

/** From this up a chord is shown as sure, under it as a guess a person may set right. `AX-3 provisional:` */
export const SURE_FROM = 0.7;
/**
 * How often a chord read from both hands is the one an expert wrote, over 200 piano pieces with written chords: when the
 * reading of the sounding notes and the habits of songs name the same chord, and when they do not.
 */
const HANDS_SURE = { agree: 0.85, differ: 0.57 } as const;

export interface SongBacking {
  readonly track: BackingTrack;
  /** How sure each chord is, 0 to 1: by section name, bar and place in the bar. */
  readonly sure: Readonly<Record<string, readonly (readonly number[])[]>>;
  /** The tune over one round of the form, in ticks from the first full bar; a pick-up stands at the round's end, before the bar it leads to. */
  readonly tune: readonly Pick<Heard, 'tick' | 'end' | 'midi'>[];
}

type ReadChord = Pick<FoundChord, 'root' | 'suffix' | 'sure'>;

const SUFFIX: Readonly<Record<string, ChordSuffix>> = { aug: '+' };

/** The chord of each pulse: heard from both hands where they spell one, else what the tune asks for. */
function chordsOf(harmony: readonly Harmony[], habits: readonly FoundChord[]): ReadChord[] {
  return habits.map((habit, i) => {
    const { chord, heard } = harmony[i]!;
    if (!chord || !heard) return habit;
    const suffix = SUFFIX[chord.quality] ?? (chord.quality as ChordSuffix);
    const family = (s: ChordSuffix) => (s === 'm7b5' || s === 'dim7' ? 'dim' : s.startsWith('m') && s !== 'maj7' ? 'm' : s === '+' ? '+' : '');
    const agree = habit.root === chord.root && family(habit.suffix) === family(suffix);
    return { root: chord.root, suffix, sure: agree ? HANDS_SURE.agree : HANDS_SURE.differ };
  });
}

interface ReadBar {
  readonly chords: BackingBar;
  readonly sure: readonly number[];
  readonly text: string;
}

/** Equal pulses of a bar joined into its chords. */
function readBar(key: BackingKey, pulses: readonly ReadChord[], beats: number): ReadBar {
  const chords: { chord: DegreeChord; beats: number }[] = [];
  const sure: number[] = [];
  for (let b = 0; b < beats; b++) {
    const read = pulses[Math.min(b, pulses.length - 1)]!;
    const chord = degreeIn(key, read.root, read.suffix);
    const last = chords.at(-1);
    if (last && numeralOf(last.chord) === numeralOf(chord)) {
      last.beats++;
      sure[sure.length - 1] = Math.max(sure.at(-1)!, read.sure);
    } else {
      chords.push({ chord, beats: 1 });
      sure.push(read.sure);
    }
  }
  return { chords, sure, text: barsText([chords]) };
}

/** The song's written chords, all sure, or null where nobody wrote any. */
function writtenChords(chart: Chart, key: BackingKey, beats: number): ReadBar[] | null {
  const bars = chart.chords === undefined ? null : writtenBars(key, chart.chords, beats);
  return bars && bars.map((chords) => ({ chords, sure: chords.map(() => 1), text: barsText([chords]) }));
}

/** The bars cut where the piece's phrases are, equal ones named by one letter; one section where that asks for too many. */
function sectionsOf(chart: Chart, bars: readonly ReadBar[], first: number): { name: string; bars: readonly ReadBar[] }[] {
  const cuts = [...new Set([0, ...chart.phrases.map((p) => p.startBar - first), bars.length])].filter((b) => b >= 0 && b <= bars.length).sort((a, b) => a - b);
  const names = new Map<string, string>();
  const cut = cuts.slice(0, -1).map((from, i) => {
    const own = bars.slice(from, cuts[i + 1]);
    const text = own.map((b) => b.text).join(' | ');
    if (!names.has(text)) names.set(text, String.fromCharCode(65 + names.size));
    return { name: names.get(text)!, bars: own };
  });
  if (names.size > BACKING_LIMITS.sections || cut.length > BACKING_LIMITS.form) return [{ name: 'A', bars }];
  return cut;
}

/** `AX-3 provisional:` the feel a song starts with. */
function feelFor(chart: Chart): Feel {
  return chart.swing ? 'pompe' : 'turns';
}

/** The written bar the song's round begins with, after a pick-up, or null for a piece with no whole bar, one whose meter changes one in groups of its own, or one with a bar cut in two inside it (core_09.AC116). */
export function firstBar(chart: Chart): number | null {
  // a nine in uneven groups has no feel that fits it (core_09.AC99)
  if (chart.meterMap.length > 1 || chart.meterMap[0]!.groups) return null;
  const { num, den } = meterAt(chart.meterMap, 0);
  const isWhole = (b: Chart['bars'][number]) => b.endTick - b.startTick >= ticksPerBar({ num, den }, PPQ);
  // `AX-3 provisional:` the round is whole bars, so a piece with short ones inside has no backing
  if (chart.bars.slice(1, -1).some((b) => !isWhole(b))) return null;
  const first = chart.bars.findIndex(isWhole);
  return first < 0 || first > 1 ? null : first;
}

/** Whether a piece has a backing at all. */
export const hasBacking = (chart: Chart): boolean => firstBar(chart) !== null;

/** The song's backing, or null for a piece that has none; its first `limit` bars, as many as the screen has room for. */
export function songBacking(chart: Chart, limit: number = BACKING_LIMITS.bars): SongBacking | null {
  const first = firstBar(chart);
  if (first === null) return null;
  const { num, den } = meterAt(chart.meterMap, 0);
  const meter = { num, den };
  const beats = pulsesPerBar(meter);
  const full = ticksPerBar(meter, PPQ);
  const { sounding, harmony } = readMusic(chart);
  const shown = chart.bars.slice(first, first + limit);
  const key = plainKey(keyAt(chart.keyMap, 0));
  const readBars = () => {
    const read = chordsOf(harmony, tuneChords(chart, sounding));
    return shown.map((bar) => readBar(key, read.filter((_, i) => sounding.pulses[i]!.bar === bar.index), beats));
  };
  const written = writtenChords(chart, key, beats)?.slice(0, shown.length);
  const bars = written?.length === shown.length ? written : readBars();
  const cut = sectionsOf(chart, bars, first);
  const kept = new Map(cut.map((s) => [s.name, s.bars]));
  const start = shown[0]!.startTick;
  const length = shown.length * full;
  const tune = sounding.tune.filter((n) => n.tick < start + length).map(({ tick, end, midi }) => {
    const at = tick - start + (tick < start ? length : 0);
    return { tick: at, end: Math.min(length, at + end - tick), midi };
  });
  // where the last bar's note still sounds as the pick-up begins again, it gives way to it
  const pickUp = Math.min(length, ...sounding.tune.filter((n) => n.tick < start).map((n) => n.tick - start + length));
  return {
    track: {
      schemaVersion: BACKING_SCHEMA_VERSION, ...key, meter, bpm: Math.min(PIECE_BPM.max, Math.max(PIECE_BPM.min, chart.tempoMap[0]!.bpm)), feel: feelFor(chart), swing: chart.swing === true, sound: 'guitar',
      sections: [...kept].map(([name, own]) => ({ name, bars: barsText(own.map((b) => b.chords)) })), form: cut.map((s) => s.name),
    },
    sure: Object.fromEntries([...kept].map(([name, own]) => [name, own.map((b) => b.sure)])),
    tune: tune.map((n) => (n.tick < pickUp ? { ...n, end: Math.min(n.end, pickUp) } : n)).filter((n) => n.end > n.tick).sort((a, b) => a.tick - b.tick),
  };
}

/** A song opened: the track to play, the backing its tune and doubts are told by, and the song's own to go back to. */
export interface OpenedSong {
  readonly track: BackingTrack;
  readonly read: SongBacking;
  readonly own: SongBacking;
}

/** The bars a track plays, by section and place: a tune lies over a track only while they are the ones it was read with. */
export const shapeOf = (track: BackingTrack): string => playedBars(track).map((b) => b.section + b.bar).join(' ');

const sameBars = (a: BackingTrack, b: BackingTrack): number => {
  const [mine, others] = [a, b].map((t) => playedBars(t).map((p) => barsText([p.chords])));
  return shapeOf(a) === shapeOf(b) ? mine!.filter((bar, i) => bar === others![i]).length : -1;
};

/**
 * The song with the track the player kept of it, if any. One kept before the song had written chords holds the chords the
 * game read: untouched, they give way to the written ones and the player's key, tempo and way of playing stay; with a chord
 * the player set, the track stays theirs, and its tune and doubts are those of the reading it was made from.
 */
export function openSong(chart: Chart, kept: BackingTrack | null): OpenedSong | null {
  const own = songBacking(chart);
  if (!own) return null;
  if (!kept || chart.chords === undefined) return { track: kept ?? own.track, read: own, own };
  const guessed = songBacking({ ...chart, chords: undefined })!;
  const { sections, form } = toKey(own.track, kept);
  // `AX-3 provisional:` a single chord set by hand that makes the track what the game would have read counts as untouched
  if (sameBars(kept, toKey(guessed.track, kept)) === playedBars(kept).length) return { track: { ...kept, sections, form }, read: own, own };
  return { track: kept, read: sameBars(kept, guessed.track) > sameBars(kept, own.track) ? guessed : own, own };
}
