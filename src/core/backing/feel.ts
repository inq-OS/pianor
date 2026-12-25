/**
 * How a backing is played (ft_1_81): a bass and a chord hand from the bars' chords, as written notes of a chart, so the
 * game's playback gives them their tempo and swing. Pure.
 */
import type { Chart, ChartNote } from '../chart/schema.ts';
import { midiToSpelling, pitchClass } from '../chart/pitch.ts';
import { SWING_METERS } from '../chart/swing.ts';
import { PPQ, buildBars, isCompound, pulseTicks, pulsesPerBar } from '../chart/time.ts';
import { chordInKey, type KeyedChord } from './degree.ts';
import { FIGURES, bassHits, chordHits, fitsFigure, isFigure, type BassSign, type FigureName } from './figures.ts';
import { guitarShape, shapeKeys, type Shape } from './guitarShapes.ts';
import { playedBars, type BackingTrack, type Feel } from './track.ts';

export const BASS_TRACK = 'bass';
export const CHORD_TRACK = 'chords';

/** Where the two parts play. `AX-3 provisional:` low enough to leave the student's right hand its own keys. */
const BASS = { low: 28, high: 43 } as const;
const CHORDS = { low: 50, high: 67 } as const;

/** One chord as it lies in the track: its start and length in ticks and in beats. */
interface Span {
  readonly chord: KeyedChord;
  readonly tick: number;
  readonly beats: number;
  /** The beat of its bar it starts on. */
  readonly beat: number;
}

type Hit = Pick<ChartNote, 'tick' | 'dur' | 'midi' | 'track'> & { readonly accent?: boolean; readonly short?: boolean };

/** The key of pitch class `pc` in the band that lies nearest to `near`. */
function nearestKey(pc: number, near: number, band: { low: number; high: number }): number {
  const first = band.low + pitchClass(pc - band.low);
  const keys = [first, first + 12].filter((k) => k <= band.high);
  return keys.reduce((best, k) => (Math.abs(k - near) < Math.abs(best - near) ? k : best));
}

/**
 * The chord's notes in the chord hand's band, moved as little as possible from the chord before; a chord of four notes
 * leaves out its fifth, which the ear misses least, unless the fifth is what makes it that chord. A major seventh leaves
 * out its root instead, which would lie a half step from the seventh and which the bass has anyway.
 */
function voice(chord: KeyedChord, before: readonly number[]): number[] {
  const [root] = chord.tones as [number];
  const leftOut = chord.tones[3] === pitchClass(root + 11) ? root : pitchClass(root + 7);
  const tones = chord.tones.length > 3 ? chord.tones.filter((t) => t !== leftOut) : chord.tones;
  const centre = before.length > 0 ? before.reduce((a, b) => a + b, 0) / before.length : (CHORDS.low + CHORDS.high) / 2;
  const shapes = tones.map((_, turn) => {
    const keys: number[] = [];
    for (const pc of [...tones.slice(turn), ...tones.slice(0, turn)]) {
      const from = keys.at(-1) ?? CHORDS.low - 1;
      keys.push(from + 1 + pitchClass(pc - from - 1));
    }
    return keys;
  }).flatMap((keys) => [keys, keys.map((k) => k + 12)]).filter((keys) => keys.at(-1)! <= CHORDS.high + 4);
  const moved = (keys: readonly number[]) =>
    before.length === keys.length ? keys.reduce((sum, k, i) => sum + Math.abs(k - before[i]!), 0) : Math.abs(keys.reduce((a, b) => a + b, 0) / keys.length - centre) * keys.length;
  return shapes.reduce((best, keys) => (moved(keys) < moved(best) ? keys : best));
}

/** Whether the track's meter has beats to swing: quarters or halves (the chart's rule), and no beat of three. */
export const canSwing = (track: Pick<BackingTrack, 'meter'>): boolean => !isCompound(track.meter) && SWING_METERS.includes(track.meter.den);

/** The feels that ask for swing by themselves. */
export const swingsByItself = (feel: Feel): boolean => feel === 'pompe' || feel === 'walk';

/** The track as a chart of two accompaniment parts, one round of its form. */
export function backingChart(track: BackingTrack): Chart {
  const bars = playedBars(track);
  const meterMap = [{ tick: 0, num: track.meter.num, den: track.meter.den }];
  const spans = buildBars(meterMap, bars.length);
  const beat = pulseTicks(track.meter);
  const chords: Span[] = bars.flatMap((bar, i) => {
    let at = 0;
    return bar.chords.map(({ chord, beats }) => {
      const span = { chord: chordInKey(track, chord), tick: spans[i]!.startTick + at * beat, beats, beat: at };
      at += beats;
      return span;
    });
  });
  const compound = isCompound(track.meter);
  const swing = track.swing && canSwing(track);
  const flats = track.fifths < 0;
  let voicing: number[] = [];
  let shape: Shape | null = null;
  let root = (BASS.low + BASS.high) / 2;
  const figure = isFigure(track.feel) && fitsFigure(track.feel, track.meter) ? track.feel : null;
  const playing = chords.map((span, i): Playing => {
    if (track.sound === 'guitar') voicing = shapeKeys((shape = guitarShape(span.chord, shape)));
    else voicing = voice(span.chord, voicing);
    root = nearestKey(span.chord.tones[0]!, root, BASS);
    const next = chords[(i + 1) % chords.length]!.chord;
    return { span, voicing, root, next, beat, compound, perBar: pulsesPerBar(track.meter) };
  });
  const hits = figure ? figured(figure, playing, beat) : playing.flatMap(isFigure(track.feel) ? turns : PLAY[track.feel]);
  const notes = hits.map((h): ChartNote => ({
    tick: h.tick, dur: h.dur, midi: h.midi, spelling: midiToSpelling(h.midi, flats), track: h.track, voice: 1,
    bar: spans.findIndex((b) => h.tick < b.endTick),
    ...(h.accent || h.short ? { articulations: [...(h.short ? ['staccato' as const] : []), ...(h.accent ? ['accent' as const] : [])] } : {}),
  })).sort((a, b) => a.tick - b.tick || a.midi - b.midi);
  const midis = notes.map((n) => n.midi);
  return {
    schemaVersion: 2, id: 'backing', contentVersion: 1, title: 'Backing', level: 1, ppq: PPQ,
    tempoMap: [{ tick: 0, bpm: track.bpm }], meterMap, keyMap: [{ tick: 0, fifths: track.fifths, mode: track.mode }],
    tracks: [{ id: CHORD_TRACK, role: 'accompaniment', hand: null, clef: 'treble' }, { id: BASS_TRACK, role: 'accompaniment', hand: null, clef: 'bass' }],
    notes, rests: [], bars: spans, phrases: [], range: { low: Math.min(...midis), high: Math.max(...midis) },
    ...(swing ? { swing: true as const } : {}),
  };
}

interface Playing {
  readonly span: Span;
  readonly voicing: readonly number[];
  readonly root: number;
  readonly next: KeyedChord;
  readonly beat: number;
  readonly compound: boolean;
  readonly perBar: number;
}

const beatsOf = (span: Span) => Array.from({ length: span.beats }, (_, i) => i);
const chordAt = (p: Playing, tick: number, dur: number, marks: Pick<Hit, 'accent' | 'short'> = {}): Hit[] =>
  p.voicing.map((midi) => ({ tick, dur, midi, track: CHORD_TRACK, ...marks }));
const bassAt = (tick: number, dur: number, midi: number, marks: Pick<Hit, 'accent' | 'short'> = {}): Hit => ({ tick, dur, midi, track: BASS_TRACK, ...marks });
/** The bass's other note: the chord's fifth, under the root where the band has room, else over it. */
function fifthOf(p: Playing): number {
  const up = pitchClass(p.span.chord.tones[2]! - p.span.chord.tones[0]!);
  return p.root + up - 12 >= BASS.low ? p.root + up - 12 : p.root + up;
}

/** The bass's note for a style's sign: a minor chord keeps its own third, and the sixth lies a whole step over the fifth. */
function bassNote(p: Playing, sign: BassSign, climbs: boolean): number {
  // a bass that climbs to the sixth starts low enough to stay under the chords' own keys
  const root = climbs && p.root + 9 >= CHORDS.low ? p.root - 12 : p.root;
  if (sign === 'r') return root;
  if (sign === 'f' && !climbs) return fifthOf(p);
  const [first, third, fifth] = p.span.chord.tones as [number, number, number];
  return root + (sign === 's' ? 9 : pitchClass((sign === 't' ? third : fifth) - first));
}

/** Bass on the strong beats, root and fifth in turn; the chord on the others. */
function turns(p: Playing): Hit[] {
  const { span, beat } = p;
  if (p.compound) {
    // each beat of three: the bass, then the chord on its last eighth
    return beatsOf(span).flatMap((b) => [
      bassAt(span.tick + b * beat, (2 * beat) / 3, b % 2 === 0 ? p.root : fifthOf(p)),
      ...chordAt(p, span.tick + b * beat + (2 * beat) / 3, beat / 3, { short: true }),
    ]);
  }
  const strong = (b: number) => (p.perBar === 3 ? (span.beat + b) % 3 === 0 : (span.beat + b) % 2 === 0) || (b === 0 && span.beats === 1);
  return beatsOf(span).flatMap((b) => (strong(b) || b === 0
    ? [bassAt(span.tick + b * beat, beat, b === 0 ? p.root : fifthOf(p))]
    : chordAt(p, span.tick + b * beat, beat, { short: true })));
}

/**
 * A style's signs laid over the chords: each stroke takes the chord that sounds then. A new chord is always heard: its first
 * bass note is its root, and where the row has no bass or no stroke while it lasts, it gets one.
 */
function figured(name: FigureName, playing: readonly Playing[], beat: number): Hit[] {
  const figure = FIGURES[name];
  const step = beat / figure.steps;
  const last = playing.at(-1)!.span;
  const total = Math.round((last.tick + last.beats * beat) / step);
  const end = (p: Playing) => p.span.tick + p.span.beats * beat;
  const climbs = figure.bass.includes('s');
  const [basses, strokes] = [bassHits(figure, total), chordHits(figure, total)];
  /** Where in its bar the row's first stroke falls. */
  const entry = strokes[0]!.step * step;
  const same = (i: number) => playing[i]!.span.chord.tones.join() === playing[i - 1]?.span.chord.tones.join();
  return playing.flatMap((p, i) => {
    const { tick } = p.span;
    const inside = ({ step: at }: { readonly step: number }) => at * step >= tick && at * step < end(p);
    // a chord that stays is held over the bar line, until the hand strikes again
    let until = i;
    while (until + 1 < playing.length && same(until + 1)) until++;
    const bass = basses.filter(inside).map((hit, n) => {
      const at = hit.step * step;
      return bassAt(at, Math.min(hit.length * step, end(p) - at), bassNote(p, n === 0 && !same(i) ? 'r' : hit.sign, climbs));
    });
    const struck = strokes.filter(inside).flatMap(({ step: from, length, sign }) => {
      const dur = Math.min(length * step, end(playing[until]!) - from * step);
      // a stroke of one small step is short already
      return chordAt(p, from * step, dur, sign === 'l' || sign === 'o' ? {} : { ...(dur > step ? { short: true } : {}), ...(sign === 'X' ? { accent: true } : {}) });
    });
    if (same(i)) return [...bass, ...struck];
    const enters = tick + entry < end(p) ? tick + entry : tick;
    return [
      ...(bass.length > 0 ? bass : [bassAt(tick, end(p) - tick, bassNote(p, 'r', climbs))]),
      ...(struck.length > 0 ? struck : chordAt(p, enters, end(p) - enters)),
    ];
  });
}

/**
 * The strings the fingers pluck over the thumb's lowest one, `count` of them: those with the notes that make the chord what
 * it is (its third, its seventh or sixth, a fifth that is not the plain one), and else the highest.
 */
function fingers(p: Playing, count: number): number[] {
  const [root, third, fifth, top] = p.span.chord.tones as [number, number, number, number?];
  const telling = [third, ...(top === undefined ? [] : [top]), ...(fifth === pitchClass(root + 7) ? [] : [fifth])];
  const [low, ...rest] = p.voicing;
  const upper = rest.reverse();
  const chosen: number[] = [];
  for (const tone of telling) {
    const key = [low!, ...chosen].some((k) => pitchClass(k) === tone) ? undefined : upper.find((k) => pitchClass(k) === tone);
    if (key !== undefined && chosen.length < count) chosen.push(key);
  }
  for (const key of upper) if (chosen.length < count && !chosen.includes(key)) chosen.push(key);
  return chosen.sort((a, b) => a - b);
}

const PLAY: Readonly<Record<Exclude<Feel, FigureName>, (p: Playing) => Hit[]>> = {
  held: (p) => [bassAt(p.span.tick, p.span.beats * p.beat, p.root), ...chordAt(p, p.span.tick, p.span.beats * p.beat)],
  turns,
  broken: (p) => {
    const step = p.compound ? p.beat / 3 : p.beat / 2;
    const plucks = fingers(p, p.compound || p.voicing.length <= 3 ? 2 : 3);
    // the thumb and three fingers on a guitar's strings; a hand of three notes goes back to its highest
    const row = [p.voicing[0]!, ...(p.compound || plucks.length > 2 ? plucks : [plucks[1]!, plucks[0]!, plucks[1]!])];
    const plucked = Array.from({ length: (p.span.beats * p.beat) / step }, (_, i) => row[i % row.length]!);
    return [
      bassAt(p.span.tick, p.span.beats * p.beat, p.root),
      // a string plucked rings on until it is plucked again or the chord changes
      ...plucked.map((midi, i): Hit => {
        const again = plucked.indexOf(midi, i + 1);
        return { tick: p.span.tick + i * step, dur: ((again < 0 ? plucked.length : again) - i) * step, midi, track: CHORD_TRACK };
      }),
    ];
  },
  pompe: (p) => {
    if (p.compound) return turns(p);
    // two guitars' pump: every beat short, the second and fourth hardest, and a light stroke up into the beat after them
    return beatsOf(p.span).flatMap((b) => {
      const at = p.span.tick + b * p.beat;
      const weak = (p.span.beat + b) % 2 === 1;
      const bass = weak ? [] : [bassAt(at, p.beat, b === 0 ? p.root : fifthOf(p))];
      const strokes = [...bass, ...chordAt(p, at, weak ? p.beat / 2 : p.beat, weak ? { short: true, accent: true } : { short: true })];
      return weak ? [...strokes, ...chordAt(p, at + p.beat / 2, p.beat / 2, { short: true })] : strokes;
    });
  },
  walk: (p) => {
    if (p.compound) return turns(p);
    const { span, beat } = p;
    const [third, fifth] = [p.root + pitchClass(span.chord.tones[1]! - span.chord.tones[0]!), fifthOf(p)];
    const target = nearestKey(p.next.tones[0]!, p.root, BASS);
    // the last beat steps into the next chord's root by a half step, from the side it comes from
    const lead = target === p.root ? fifth : target > fifth ? target - 1 : target + 1;
    const line = span.beats === 1 ? [p.root] : [p.root, ...[third, fifth].slice(0, span.beats - 2), lead];
    return [
      ...beatsOf(span).map((b) => bassAt(span.tick + b * beat, beat, line[b] ?? fifth)),
      ...beatsOf(span).filter((b) => (span.beat + b) % 2 === 1).flatMap((b) => chordAt(p, span.tick + b * beat, beat, { short: true })),
    ];
  },
};
