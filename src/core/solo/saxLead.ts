/**
 * The saxophone over a backing track (ft_1_81 slice 7): it plays a chorus of its own making after another (`solo.ts`), or a
 * song's tune and then a chorus over the same chords, in turn. It says of each note how it is blown: tongued off the beat and
 * slurred onto it, as swing is spoken. Pure: the player of the backing asks for it bar by bar.
 */
import { pitchClass } from '../chart/pitch.ts';
import { swungTick } from '../chart/swing.ts';
import { PPQ, msPerBeat, ticksPerBar } from '../chart/time.ts';
import { Random } from '../random.ts';
import { chordInKey, type KeyedChord } from '../backing/degree.ts';
import { canSwing } from '../backing/feel.ts';
import { tuneShift, type BackingTune, type Lead, type LeadNote, type Round } from '../backing/round.ts';
import { chordsShape, playedBars, type BackingTrack } from '../backing/track.ts';
import { colourOf, type Cell } from './cells.ts';
import { makeSolo, type SoloChord, type SoloNote } from './solo.ts';

/** The keys a tenor saxophone plays here, as they sound: its cells within `solo`, a song's tune up to `top`. `AX-3 provisional:` */
export const SAX_RANGE = { low: 48, high: 76, top: 78 } as const;
/** `AX-3 provisional:` how the choruses are made and spoken. */
const MANNER = {
  talk: 0.5, develop: 0.6,
  /** A form shorter than this is played round as one chorus, so that an idea has room to come back. */
  bars: 16,
  velocity: { base: 66, height: 26, offBeat: 8, long: 8, spread: 6 },
  /** How often a note off the beat is joined to the one before, and the widest joined move in half steps. */
  joined: 0.35, widest: 7,
  /** How often a lone long note is begun from below, and from how many tenths of a half step. */
  scoop: 0.6, under: [6, 11],
  /** How much of its length a note sounds: the last of a phrase when it is short, or long; one before a gap; every other. */
  last: 0.55, lastLong: 0.9, apart: 0.8, sounds: 0.94,
} as const;
const EIGHTH = PPQ / 2;
/** Chords are followed in halves of a bar. */
const HALF = 2 * PPQ;

/** Whether there is something for it to play: swing in four. */
export const canSolo = (track: BackingTrack): boolean => track.swing && canSwing(track) && track.meter.num === 4 && track.meter.den === 4;

/** The track's chords as a soloist hears them: one for each half bar, equal ones as one. */
export function soloChords(track: BackingTrack): SoloChord[] {
  const spans = playedBars(track).flatMap((bar, b) => {
    let beat = 0;
    return bar.chords.map((c) => {
      const tick = b * 4 * PPQ + beat * PPQ;
      beat += c.beats;
      return { tick, chord: chordInKey(track, c.chord) };
    });
  });
  const ticks = playedBars(track).length * 4 * PPQ;
  const halves = Array.from({ length: ticks / HALF }, (_, i) => spans.filter((s) => s.tick <= i * HALF).at(-1)!.chord);
  const same = (a: KeyedChord, b: KeyedChord) => a.tones[0] === b.tones[0] && a.suffix === b.suffix;
  const home = chordInKey(track, { degree: 1, alter: 0, suffix: '' }).tones[0]!;
  const out: SoloChord[] = [];
  halves.forEach((chord, i) => {
    const root = chord.tones[0]!;
    const next = [...halves.slice(i + 1), ...halves].find((c) => !same(c, chord));
    const toMinor = next !== undefined && pitchClass(next.tones[0]! - root) === 5 && next.tones.includes(pitchClass(next.tones[0]! + 3));
    const colour = colourOf(chord.suffix, toMinor, root === home);
    const last = out.at(-1);
    if (last?.root === root && last.colour === colour) out[out.length - 1] = { ...last, ticks: last.ticks + HALF };
    else out.push({ tick: i * HALF, ticks: HALF, root, colour });
  });
  return out;
}

/** A phrase as it is spoken, in heard ticks: triplets and sixteenths lie even in a beat, eighths swing. */
export interface Spoken extends Pick<LeadNote, 'midi' | 'velocity'> {
  /** The key it slides out of, when the one joined to it begins, and the half steps under its pitch it begins. */
  readonly from: number | null;
  readonly into: number | null;
  readonly scoop: number;
  /** Where it is written, which says whose bar it is in; and from when to when it sounds. */
  readonly tick: number;
  readonly start: number;
  readonly end: number;
}

export function speak(notes: readonly SoloNote[], random: Random): Spoken[] {
  const midis = notes.map((n) => n.midi);
  const low = Math.min(...midis);
  const width = Math.max(1, Math.max(...midis) - low);
  const even = new Set(notes.filter((n) => n.dur % EIGHTH !== 0).map((n) => Math.floor(n.tick / PPQ)));
  const heard = (tick: number) => (even.has(Math.floor(tick / PPQ)) ? tick : swungTick(tick));
  const touches = (a: SoloNote | undefined, b: SoloNote | undefined) => a !== undefined && b !== undefined && a.tick + a.dur >= b.tick && a.midi !== b.midi;
  const joined = notes.map((n, i) => {
    const before = notes[i - 1];
    if (!touches(before, n) || Math.abs(before!.midi - n.midi) > MANNER.widest) return false;
    return n.tick % PPQ === 0 || n.dur % EIGHTH !== 0 || random.chance(MANNER.joined);
  });
  const { velocity } = MANNER;
  return notes.map((n, i) => {
    const start = heard(n.tick);
    const last = i === notes.length - 1;
    const share = last ? (n.dur <= EIGHTH ? MANNER.last : MANNER.lastLong) : touches(n, notes[i + 1]) ? MANNER.sounds : MANNER.apart;
    const long = n.dur >= PPQ;
    const scoop = !joined[i] && long && random.chance(MANNER.scoop) ? random.int(...MANNER.under) / 10 : 0;
    const loud = velocity.base + (velocity.height * (n.midi - low)) / width + (n.tick % PPQ === 0 ? 0 : velocity.offBeat) + (long ? velocity.long : 0) + random.int(-velocity.spread, velocity.spread);
    return {
      tick: n.tick, midi: n.midi, velocity: Math.min(127, Math.round(loud)), start, end: start + (heard(n.tick + n.dur) - start) * share,
      from: joined[i] ? notes[i - 1]!.midi : null, into: joined[i + 1] ? heard(notes[i + 1]!.tick) : null, scoop,
    };
  });
}

/** The spoken notes written in the bar from tick `start`, `full` ticks long. */
export const spokenBar = (notes: readonly Spoken[], start: number, full: number, msPerTick: number): LeadNote[] =>
  notes.filter((n) => n.tick >= start && n.tick < start + full).map(({ midi, velocity, start: from, end, ...n }) => ({
    midi, velocity, startMs: (from - start) * msPerTick, endMs: (end - start) * msPerTick,
    blown: { ...(n.from === null ? {} : { from: n.from }), ...(n.into === null ? {} : { intoMs: (n.into - start) * msPerTick }), ...(n.scoop ? { scoop: n.scoop } : {}) },
  }));

export class SaxLead implements Lead {
  readonly blown = true;
  private chorus: { from: number; bars: number; phrases: readonly (readonly Spoken[])[] } | null = null;
  /** The bar, its place in the form and the chords the next bar asked for should have. */
  private next: { bar: number; place: number; shape: string } | null = null;
  private choruses = 0;
  /** Whether the chorus now is the song's tune: it comes first, and again after each one made up. */
  private onTune = false;

  /** `tune` is the song's own, played before each chorus that is made up. */
  constructor(private readonly cells: readonly Cell[], private readonly seed: string, public tune: BackingTune | null = null) {}

  notesAt(bar: number, place: number, round: Round): readonly LeadNote[] {
    const { track } = round;
    if (!canSolo(track)) {
      this.chorus = this.next = null;
      return [];
    }
    const shape = chordsShape(track);
    const broken = this.next?.bar !== bar || this.next.place !== place || this.next.shape !== shape;
    if (broken || bar >= this.chorus!.from + this.chorus!.bars) this.chorus = this.begin(bar, place, track);
    this.next = { bar: bar + 1, place: (place + 1) % round.bars, shape };
    const full = ticksPerBar(track.meter, PPQ);
    return spokenBar(this.chorus!.phrases.flat(), (bar - this.chorus!.from) * full, full, msPerBeat(track.bpm) / PPQ);
  }

  /** What it plays from bar `bar` on; broken into, in the middle of the form too, it goes on with whole phrases only. */
  private begin(bar: number, place: number, track: BackingTrack): NonNullable<SaxLead['chorus']> {
    const random = Random.derive(this.seed, this.choruses++);
    const form = playedBars(track).length;
    const from = bar - place;
    const tune = this.tune && place === 0 && !this.onTune ? this.tuneOver(track) : null;
    this.onTune = tune !== null;
    if (tune) return { from, bars: form, phrases: [speak(tune, random)] };
    const rounds = Math.max(1, Math.ceil(MANNER.bars / form));
    const once = soloChords(track);
    const chords = Array.from({ length: rounds }, (_, r) => once.map((c) => ({ ...c, tick: c.tick + r * form * 4 * PPQ }))).flat();
    const phrases = makeSolo({ chords, cells: this.cells, range: SAX_RANGE, talk: MANNER.talk, develop: MANNER.develop }, random)
      .map((p) => p.notes).filter((notes) => notes[0]!.tick >= place * 4 * PPQ);
    return { from, bars: rounds * form, phrases: phrases.map((notes) => speak(notes, random)) };
  }

  /** The song's tune in the saxophone's range: by octaves, so that its key stays the track's. */
  private tuneOver(track: BackingTrack): SoloNote[] | null {
    const shift = tuneShift(this.tune!, track);
    const total = playedBars(track).length * 4 * PPQ;
    const notes = this.tune!.notes.filter((n) => n.tick < total).map((n) => ({ tick: n.tick, dur: Math.min(n.end, total) - n.tick, midi: n.midi + shift }));
    if (notes.length === 0) return null;
    const midis = notes.map((n) => n.midi);
    const top = Math.max(...midis);
    const down = 12 * Math.ceil(Math.max(0, top - SAX_RANGE.top) / 12);
    const up = Math.min(...midis) - down < SAX_RANGE.low ? null : down;
    return up === null ? null : notes.map((n) => ({ ...n, midi: n.midi - down }));
  }
}
