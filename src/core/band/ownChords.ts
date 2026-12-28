/**
 * The student gives the chords (ft_1_83 rule 7, step 4): the band has the tune, and at each place of a chord the student's left hand
 * plays one of their own. The bass and the second voice go with the chord just played. Any keys are taken: which chord they are
 * is read from them, and whether the tune rests well on it is told, never forbidden. Pure.
 */
import { cutLengths } from '../backing/accompany.ts';
import { CHORD_TONES, chordChoices, chordInKey, degreeIn, type BackingKey, type ChordSuffix, type DegreeChord } from '../backing/degree.ts';
import { chordSpellings } from '../backing/fittingNotes.ts';
import { isCompound, meterAt, pulseTicks, type Chart, type ChartNote } from '../chart/index.ts';
import { pitchClass, spellingToMidi, type Spelling } from '../chart/pitch.ts';
import type { WorldState } from '../island/worldState.ts';
import { spellKey } from '../editor/playEntry.ts';
import { handOf, handsApart, rangeOf } from './bothHands.ts';
import { chordSpans, sounding, untied, type Span } from './fit.ts';
import { JOB_PLACE, jobOf, type PartId } from './tune.ts';

/** A chord as the band takes it: its lowest note's or its root's pitch class, all its pitch classes, root first, and its place in the key; no place where the keys make no chord known. */
export interface GivenChord {
  readonly root: number;
  readonly tones: readonly number[];
  readonly name: DegreeChord | null;
}

/** Where a chord is asked for: from one tick to another, with the keys of the tune the ear takes the harmony from. */
export interface ChordPlace extends Span {
  readonly leans: readonly number[];
}

/** Whether the tune rests on a chord: on its notes, a half step off one of them, or neither, a color of its own. */
export type Fit = 'fits' | 'rubs' | 'open';

/** The keys that rub: those of `leans` a half step off a note of the chord they are not in, and those of `keys` they rub against. */
export function rubsAt({ tones }: Pick<GivenChord, 'tones'>, leans: readonly number[], keys: readonly number[]): number[] {
  const off = leans.filter((midi) => !tones.includes(pitchClass(midi)) && tones.some((pc) => halfStep(midi, pc)));
  return [...off, ...keys.filter((key) => off.some((midi) => halfStep(key, midi)))];
}

/** The world with the student's chords of `tune` kept, the keys of each place. */
export const keepChords = (world: WorldState, tune: string, keys: readonly (readonly number[])[]): WorldState => ({
  ...world, band: { ...world.band, musicians: world.band?.musicians ?? {}, chords: { ...world.band?.chords, [tune]: keys.map((k) => [...k]) } },
});

const SUFFIXES = Object.keys(CHORD_TONES) as ChordSuffix[];

/** Two keys a half step apart, in whatever octave. */
const halfStep = (a: number, b: number): boolean => pitchClass(a - b) === 1 || pitchClass(b - a) === 1;

export function fitOf({ tones }: Pick<GivenChord, 'tones'>, leans: readonly number[]): Fit {
  const off = leans.filter((midi) => !tones.includes(pitchClass(midi)));
  if (off.some((midi) => tones.some((pc) => halfStep(midi, pc)))) return 'rubs';
  return leans.length > 0 && off.length === 0 ? 'fits' : 'open';
}

/**
 * The chord `keys` give in `key` where the tune has `leans`; null without a key. Keys that are a whole chord are that one, named from
 * the lowest that can be its root. Fewer stand for a chord of the key that has them all: over the lowest one if it can be, and of two such
 * (with and without its seventh, the major and the minor one on a minor key's fifth step) the first the tune fits.
 */
export function chordOf(key: BackingKey, keys: readonly number[], leans: readonly number[]): GivenChord | null {
  if (keys.length === 0) return null;
  const low = pitchClass(Math.min(...keys)), pcs = [...new Set(keys.map(pitchClass))].sort((a, b) => pitchClass(a - low) - pitchClass(b - low));
  const given = (name: DegreeChord): GivenChord => { const { tones } = chordInKey(key, name); return { root: tones[0]!, tones, name }; };
  for (const root of pcs) {
    const suffix = SUFFIXES.find((s) => CHORD_TONES[s].length === pcs.length && CHORD_TONES[s].every((t) => pcs.includes(pitchClass(root + t))));
    if (suffix !== undefined) return given(degreeIn(key, root, suffix));
  }
  // the key's own, then a minor key's minor fifth, then the ones with a seventh
  const [plain, seventh] = chordChoices(key.mode), minorFifth: DegreeChord[] = key.mode === 'minor' ? [{ degree: 5, alter: 0, suffix: 'm' }] : [];
  const has = [...plain!, ...minorFifth, ...seventh!].map(given).filter((c) => pcs.every((pc) => c.tones.includes(pc)));
  const over = has.filter((c) => c.root === low), open = over.length > 0 ? over : has;
  return open.find((c) => fitOf(c, leans) === 'fits') ?? open[0] ?? { root: low, tones: pcs, name: null };
}

/** The student's chords at the places of `tune`, from the keys kept for it; null where none was given. */
export const givenChords = (tune: Chart, places: readonly ChordPlace[], keys: readonly (readonly number[])[]): (GivenChord | null)[] =>
  places.map((place, i) => chordOf(tune.keyMap[0]!, keys[i] ?? [], place.leans));

/** Whether the student ever gave `tune` a chord. */
export const hasOwnChords = (world: WorldState | null, tune: string): boolean => world?.band?.chords?.[tune]?.some((keys) => keys.length > 0) ?? false;

/** The places of a tune's chords, or null where they cannot be read. */
export function chordPlaces(tune: Chart, chords: string): ChordPlace[] | null {
  const beat = pulseTicks(meterAt(tune.meterMap, 0)), end = tune.bars.at(-1)!.endTick, notes = sounding(tune);
  return chordSpans(tune, chords)?.map((span) => ({
    ...span,
    // a last bar a pick-up has shortened
    to: Math.min(span.to, end),
    // what a chord begins with, or what stays for more than half a bar of it: `bandProblems` holds the written chords to the same
    leans: notes.filter((n) => n.from >= span.from && n.from < span.to && (n.from === span.from || n.to - n.from > 2 * beat)).map((n) => n.midi),
  })) ?? null;
}

/** The chord written for a place. */
export const writtenChord = ({ chord }: ChordPlace): GivenChord => ({ root: chord.tones[0]!, tones: chord.tones, name: null });

const same = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((pc) => b.includes(pc));

/** How a key of a chord is written: as the chord spells it, else as the key does. */
function spelled(key: BackingKey, { name }: GivenChord, midi: number): Spelling {
  const own = name && chordSpellings(key, name).find((s) => pitchClass(spellingToMidi({ ...s, octave: 4 })) === pitchClass(midi));
  if (!own) return spellKey(key, midi);
  return { ...own, octave: (midi - spellingToMidi({ ...own, octave: 0 })) / 12 };
}

/**
 * A part under the tune as it goes with the student's chords; a place without one yet, and one given the chord that is written, stays
 * as it is. The bass keeps to what it has of each chord, its root for the root; the second voice goes to the nearest key
 * of the chord that stays under the tune and off its half steps; whoever has the chords breaks or strikes the new one as the
 * written one, on the keys nearest to it.
 */
export function movedPart(chart: Chart, tune: Chart, places: readonly ChordPlace[], given: readonly (GivenChord | null)[], part: PartId): Chart {
  const job = jobOf(part), { low, high } = JOB_PLACE[job], key = tune.keyMap[0]!, over = sounding(tune);
  const range = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  const near = (keys: readonly number[], to: number) => keys.reduce((best, k) => (Math.abs(k - to) < Math.abs(best - to) ? k : best));
  const hands = new Map<number, ReadonlyMap<number, number>>();
  /** The key for each key the written chord has at the place `at`. */
  const laid = (at: number, chord: GivenChord): ReadonlyMap<number, number> => {
    const { from, to } = places[at]!, was = [...new Set(chart.notes.filter((n) => n.tick >= from && n.tick < to).map((n) => n.midi))].sort((a, b) => a - b);
    const hand = hands.get(at) ?? new Map(nearestHand(chord, was, range).map((midi, i) => [was[i]!, midi]));
    hands.set(at, hand);
    return hand;
  };
  const notes = chart.notes.map((note): ChartNote => {
    const at = places.findIndex((p) => note.tick >= p.from && note.tick < p.to), place = places[at], chord = given[at];
    if (!place || !chord || same(chord.tones, place.chord.tones)) return note;
    if (job === 'chords') {
      const midi = laid(at, chord).get(note.midi)!;
      return { ...note, midi, spelling: spelled(key, chord, midi) };
    }
    const keys = range.filter((k) => chord.tones.includes(pitchClass(k)));
    const midi = job === 'bass' ? near(keys.filter((k) => pitchClass(k) === bassOf(note.midi, place, chord)), note.midi) : near(under(keys, note), note.midi);
    return { ...note, midi, spelling: spelled(key, chord, midi) };
  });
  const midis = notes.map((n) => n.midi);
  return { ...chart, notes: untied(once(notes)), range: { low: Math.min(...midis), high: Math.max(...midis) } };

  function under(keys: readonly number[], note: ChartNote): readonly number[] {
    const above = over.filter((n) => n.from < note.tick + note.dur && n.to > note.tick).map((n) => n.midi);
    const below = keys.filter((k) => above.every((m) => k < m)), clear = (below.length > 0 ? below : keys).filter((k) => !above.some((m) => halfStep(k, m)));
    return clear.length > 0 ? clear : below.length > 0 ? below : keys;
  }
}

/** The keys of `chord` within `range` for the keys `was` of another, from the lowest up: as many, no two alike, as much of the chord as they can hold, and the least way to go. */
function nearestHand({ root, tones }: GivenChord, was: readonly number[], range: readonly number[]): readonly number[] {
  const keys = range.filter((k) => tones.includes(pitchClass(k)));
  let best: readonly number[] = [], least = Infinity;
  const reach = (from: number, hand: readonly number[]) => {
    if (hand.length === was.length) {
      const has = new Set(hand.map(pitchClass)), missing = tones.filter((pc) => !has.has(pc));
      // a tone left out counts as an octave of way, the root as two
      const way = hand.reduce((sum, k, i) => sum + Math.abs(k - was[i]!), 0) + 12 * (missing.length + (missing.includes(root) ? 1 : 0));
      if (way < least) [best, least] = [hand, way];
      return;
    }
    for (let i = from; i < keys.length; i++) reach(i + 1, [...hand, keys[i]!]);
  };
  reach(0, []);
  // a chord of one tone has fewer keys there than were written: the nearest ones, the last one again
  return best.length > 0 ? best : was.map((_, i) => keys[Math.min(i, keys.length - 1)]!);
}

/** What the bass has of the chord given where it has `midi` of the written one: the same step of it, the root for what is no step of it. */
function bassOf(midi: number, { chord }: ChordPlace, { root, tones }: GivenChord): number {
  return tones[chord.tones.indexOf(pitchClass(midi))] ?? root;
}

/** The notes with no key struck twice at once, as a chord of fewer keys than the written one would have it. */
const once = (notes: readonly ChartNote[]): ChartNote[] => notes.filter((note, i) => !notes.slice(0, i).some((n) => n.tick === note.tick && n.midi === note.midi && n.track === note.track));

/** `both` with the student's own chords in its left hand: the `chords` part as it goes with the `keys` they gave the `tune`. */
export function withOwnChords(both: Chart, parts: { readonly tune: Chart; readonly chords: Chart; readonly part: PartId }, keys: readonly (readonly number[])[]): Chart {
  const places = chordPlaces(parts.tune, parts.tune.chords ?? ''), track = both.tracks.find((t) => t.hand === 'LH')?.id;
  if (!places || track === undefined) return both;
  const left = movedPart(parts.chords, parts.tune, places, givenChords(parts.tune, places, keys), parts.part).notes.map((n) => ({ ...n, track }));
  const notes = [...handOf(both, 'RH'), ...left].sort((a, b) => a.tick - b.tick);
  return handsApart({ ...both, notes, range: rangeOf(notes) });
}

const TRACK = 'own-chords';

/** The student's chords on a staff of their own, each in its place with the keys as they were pressed; a place without one yet rests. */
export function ownChordsChart(tune: Chart, places: readonly ChordPlace[], keys: readonly (readonly number[] | null)[]): Chart {
  const key = tune.keyMap[0]!, compound = isCompound(meterAt(tune.meterMap, 0)), notes: ChartNote[] = [], rests: Chart['rests'] = [];
  const voice = { track: TRACK, voice: 1 };
  for (const bar of tune.bars) {
    const own = places.map((place, i) => ({ place, keys: keys[i] ?? [] })).filter(({ place }) => place.from >= bar.startTick && place.from < bar.endTick);
    if (own.length === 0) rests.push(...cutLengths(bar.startTick, bar.endTick, compound).map(([tick, dur]) => ({ tick, dur, bar: bar.index, ...voice })));
    for (const { place, keys: pressed } of own) {
      const chord = chordOf(key, pressed, place.leans), parts = cutLengths(place.from, place.to, compound);
      parts.forEach(([tick, dur], i) => {
        if (!chord) rests.push({ tick, dur, bar: bar.index, ...voice });
        for (const midi of chord ? [...new Set(pressed)].sort((a, b) => a - b) : []) {
          notes.push({ tick, dur, midi, spelling: spelled(key, chord!, midi), bar: bar.index, ...voice, ...(i < parts.length - 1 ? { tieNext: true as const } : {}) });
        }
      });
    }
  }
  const midis = notes.map((n) => n.midi);
  return {
    ...tune, id: `${tune.id}-own-chords`, notes, rests, graces: [], tracks: [{ id: TRACK, role: 'play', hand: 'LH', clef: 'bass' }],
    range: midis.length > 0 ? { low: Math.min(...midis), high: Math.max(...midis) } : tune.range,
  };
}
