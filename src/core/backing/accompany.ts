/**
 * Accompany, then swap (ft_1_81 rule 18): a left hand written from a song's chords, for the student to read and play under
 * the song's own tune, in five steps from one bass note a chord to a broken chord in eighths. Pure.
 */
import { pitchClass, type Spelling } from '../chart/pitch.ts';
import type { Chart, ChartNote } from '../chart/schema.ts';
import { PPQ, isCompound, pulseTicks, pulsesPerBar } from '../chart/time.ts';
import { chordInKey, type DegreeChord, type KeyedChord } from './degree.ts';
import { chordSpellings } from './fittingNotes.ts';
import { songBand } from './songBand.ts';
import { playedBars, type BackingTrack } from './track.ts';

/** One bass note a chord; the root, then its fifth; the chord held; the bass note, then the chord; the chord broken. */
export const PARTNER_STEPS = ['root', 'fifth', 'chord', 'turns', 'broken'] as const;
export type PartnerStep = (typeof PARTNER_STEPS)[number];

/** `AX-3 provisional:` where a student's first left hand begins, by the level of the piece. */
export const firstPartnerStep = (level: number): number => Math.min(2, Math.floor((level - 1) / 2));

/** The step a student's left hand is at, and the turns in a row that were not clean at it. */
export interface PartnerTurn {
  readonly step: number;
  readonly missed: number;
}
/** `AX-3 provisional:` after this many turns that were not clean the left hand is a step easier. */
const EASIER_AFTER = 2;

/** The student's next left hand: a step harder after a clean turn, up to the last, and a step easier where one stays too hard. */
export function nextPartnerTurn({ step, missed }: PartnerTurn, clean: boolean): PartnerTurn {
  if (clean) return { step: Math.min(PARTNER_STEPS.length - 1, step + 1), missed: 0 };
  return missed + 1 < EASIER_AFTER ? { step, missed: missed + 1 } : { step: Math.max(0, step - 1), missed: 0 };
}

/** Where the left hand lies: under the tune's lowest note, and in the bass staff's own room. `AX-3 provisional:` */
const HAND = { top: 60, span: 19, least: 55, bottom: 36 } as const;
interface Room {
  readonly low: number;
  readonly high: number;
}

/** The lengths a note is written in; a longer one is tied. */
const LENGTHS = { simple: [1920, 1440, 960, 720, 480, 240], compound: [1440, 720, 480, 360, 240] } as const;

/** Cuts `[from, to)` into lengths a note can be written with. */
export function cutLengths(from: number, to: number, compound: boolean): [tick: number, dur: number][] {
  const lengths = LENGTHS[compound ? 'compound' : 'simple'], parts: [number, number][] = [];
  for (let at = from; at < to; at += parts.at(-1)![1]) parts.push([at, lengths.find((l) => l <= to - at) ?? to - at]);
  return parts;
}

const TRACK = 'partner';

/** The room under the tune for a left hand, or null where the tune itself goes too low for one. */
function roomUnder(chart: Chart): Room | null {
  const right = new Set(chart.tracks.filter((t) => t.role === 'play' && t.hand === 'RH').map((t) => t.id));
  const lowest = Math.min(...chart.notes.filter((n) => right.has(n.track)).map((n) => n.midi));
  if (!Number.isFinite(lowest)) return null;
  const high = Math.min(HAND.top, lowest - 1);
  return high < HAND.least ? null : { high, low: Math.max(HAND.bottom, high - HAND.span) };
}

/** Whether a left hand can be written for a piece: it has a backing, and a right hand that leaves room under it. */
export const hasPartner = (chart: Chart): boolean => roomUnder(chart) !== null && chart.meterMap.length === 1;

/** The keys of the pitch class `pc` in the room. */
function keysOf(pc: number, { low, high }: Room): number[] {
  const first = low + pitchClass(pc - low);
  return [first, first + 12].filter((key) => key <= high);
}

const nearest = (keys: readonly number[], to: number) => keys.reduce((best, key) => (Math.abs(key - to) < Math.abs(best - to) ? key : best));

/** The three notes that tell a chord: a sixth is heard as another chord without its fifth, so it gives way itself; else the fifth does, or the third where the fifth makes the chord. */
function telling({ suffix, tones }: KeyedChord): readonly number[] {
  if (tones.length === 3 || suffix === '6') return tones.slice(0, 3);
  const [root, third, fifth, top] = tones as [number, number, number, number];
  return suffix === 'm7b5' ? [root, fifth, top] : [root, third, top];
}

/** The chord as three keys close together, each as near as it can be to the ones before. */
function closeChord(own: readonly number[], before: readonly number[], room: Room): number[] {
  const shapes = own.flatMap((_, turn) => keysOf(own[turn]!, room).flatMap((from) => {
    const keys = [from];
    for (const pc of [...own.slice(turn + 1), ...own.slice(0, turn)]) keys.push(keys.at(-1)! + pitchClass(pc - keys.at(-1)!));
    return keys.at(-1)! <= room.high ? [keys] : [];
  }));
  const goal = before.length > 0 ? before : Array<number>(3).fill(room.high - 6);
  const moved = (keys: readonly number[]) => keys.reduce((sum, key, i) => sum + Math.abs(key - goal[i]!), 0);
  return shapes.reduce((best, keys) => (moved(keys) < moved(best) ? keys : best));
}

/** Keys struck together: when, for how long, which. */
interface Stroke {
  readonly at: number;
  readonly dur: number;
  readonly keys: readonly number[];
}

/** What a hand has of a chord: its bass notes, its three keys close together, and the two of them that answer the bass note over it. */
interface Hand {
  readonly root: number;
  readonly fifth: number;
  readonly chord: readonly number[];
  readonly upper: readonly number[];
}

/** The widest a beginner's hand holds, in half steps, and the lowest two keys sound clear together. `AX-3 provisional:` */
const GRIP = 9;
const CLEAR = 45;
/** The chord as it is held: in reach, else without its root, which the band has. */
const held = ({ root, chord }: Hand): readonly number[] => (chord.at(-1)! - chord[0]! <= GRIP ? chord : chord.filter((key) => pitchClass(key - root) !== 0));

/** One chord of `beats` pulses of `pulse` ticks, begun on pulse `beat` of its bar, as `step` plays it; the song's last one, `closes`, is let ring. */
function strokes(step: PartnerStep, hand: Hand, beats: number, pulse: number, compound: boolean, closes: boolean): Stroke[] {
  const { root, fifth, chord, upper } = hand;
  if (closes) return [{ at: 0, dur: beats * pulse, keys: step === 'chord' || step === 'broken' ? held(hand) : [root] }];
  const pulses = Array.from({ length: beats }, (_, i) => i);
  switch (step) {
    case 'root': return [{ at: 0, dur: beats * pulse, keys: [root] }];
    case 'fifth': {
      if (beats === 1) return [{ at: 0, dur: pulse, keys: [root] }];
      const half = Math.ceil(beats / 2) * pulse;
      return [{ at: 0, dur: half, keys: [root] }, { at: half, dur: beats * pulse - half, keys: [fifth] }];
    }
    case 'chord': return [{ at: 0, dur: beats * pulse, keys: held(hand) }];
    case 'turns':
      // a beat of three has the bass note and the chord on its last eighth
      if (compound) return pulses.flatMap((b) => [{ at: b * pulse, dur: (2 * pulse) / 3, keys: [root] }, { at: b * pulse + (2 * pulse) / 3, dur: pulse / 3, keys: upper }]);
      return pulses.map((b) => ({ at: b * pulse, dur: pulse, keys: b === 0 || (b === 2 && beats === 4) ? [root] : upper }));
    case 'broken': {
      const [low, middle, high] = [chord[0]!, chord[1]!, chord[2]!];
      const each = compound ? pulse / 3 : PPQ / 2;
      const count = (beats * pulse) / each;
      // three beats keep the low note for the first
      const row = compound ? [low, middle, high] : count === 6 ? [low, high, middle, high, middle, high] : [low, high, middle, high];
      return Array.from({ length: count }, (_, i) => ({ at: i * each, dur: each, keys: [row[i % row.length]!] }));
    }
  }
}

/**
 * The piece with its left hand written anew from the song's chords, as the player's backing has them (`kept`): the right
 * hand, the bars, the marks and the repeats stay. Null for a piece that has no room for one (`hasPartner`) or no backing.
 */
export function partnerChart(chart: Chart, kept: BackingTrack | null, step: number): Chart | null {
  const room = roomUnder(chart);
  const band = room && songBand(chart, kept);
  if (!room || !band) return null;
  const { track } = band;
  const how = PARTNER_STEPS[step]!;
  const pulse = pulseTicks(track.meter);
  const compound = isCompound(track.meter);
  const full = pulsesPerBar(track.meter) * pulse;
  const notes: ChartNote[] = [];
  const rests: Chart['rests'] = [];
  const cut = (from: number, to: number) => cutLengths(from, to, compound);
  const bars = playedBars(track);
  /** The bass note of a chord nearest to the one before, with room for its chord over it. */
  const bass = (degree: DegreeChord, before: number) => {
    const { tones } = chordInKey(track, degree);
    return nearest(keysOf(tones[0]!, room).filter((key, i) => i === 0 || key + pitchClass(tones[2]! - tones[0]!) <= room.high), before);
  };
  let root = room.low + 5;
  let voicing: number[] = [];
  const hand = (degree: DegreeChord, next: DegreeChord | undefined): Hand => {
    const keyed = chordInKey(track, degree);
    voicing = closeChord(telling(keyed), voicing, room);
    root = bass(degree, root);
    const [, third, fifth, seventh] = keyed.tones.map((pc) => root + pitchClass(pc - root));
    // of the fifth over the root and the one under it, the one nearer to the next chord's
    const fifths = [fifth!, fifth! - 12].filter((key) => key >= room.low);
    const over = [third!, seventh !== undefined && seventh <= room.high ? seventh : fifth!];
    return { root, fifth: next ? nearest(fifths, bass(next, root)) : fifth!, chord: voicing, upper: third! < CLEAR ? voicing.slice(-2) : over };
  };
  const all = bars.flatMap((bar) => bar.chords);
  let place = 0;
  for (const bar of chart.bars) {
    const chords = bars[bar.index - band.first]?.chords;
    if (!chords) {
      // the pick-up is the tune's alone
      rests.push(...cut(bar.startTick, bar.endTick).map(([tick, dur]) => ({ tick, dur, track: TRACK, voice: 1, bar: bar.index })));
      continue;
    }
    let at = bar.startTick;
    for (const { chord, beats } of chords) {
      const letters = chordSpellings(track, chord);
      const spelled = new Map(chordInKey(track, chord).tones.map((pc, i) => [pc, letters[i]!]));
      place++;
      for (const stroke of strokes(how, hand(chord, all[place]?.chord), beats, pulse, compound, place === all.length)) {
        const from = at + stroke.at;
        // a last bar shortened by the pick-up holds what fits in it
        const parts = cut(from, Math.min(from + stroke.dur, bar.endTick));
        parts.forEach(([tick, dur], i) => stroke.keys.forEach((midi) => notes.push({
          tick, dur, midi, spelling: spell(midi, spelled.get(pitchClass(midi))!), track: TRACK, voice: 1, bar: bar.index, ...(i < parts.length - 1 ? { tieNext: true as const } : {}),
        })));
      }
      at += beats * pulse;
    }
    if (at - bar.startTick !== full) throw new Error(`Bar ${bar.index} of ${chart.id} is not filled by its chords`);
  }
  const left = new Set(chart.tracks.filter((t) => t.role === 'play' && t.hand !== 'RH').map((t) => t.id));
  const stays = <T extends { track: string }>(all: readonly T[] | undefined): T[] => (all ?? []).filter((x) => !left.has(x.track));
  const both = [...stays(chart.notes), ...notes].sort((a, b) => a.tick - b.tick);
  const midis = both.map((n) => n.midi);
  return {
    ...chart,
    tracks: [...chart.tracks.filter((t) => !left.has(t.id)), { id: TRACK, role: 'play', hand: 'LH', clef: 'bass' }],
    notes: both, rests: [...stays(chart.rests), ...rests].sort((a, b) => a.tick - b.tick),
    ...(chart.slurs ? { slurs: stays(chart.slurs) } : {}), ...(chart.graces ? { graces: stays(chart.graces) } : {}),
    ...(chart.ornaments ? { ornaments: stays(chart.ornaments) } : {}), ...(chart.tuplets ? { tuplets: stays(chart.tuplets) } : {}),
    ...(chart.directions ? { directions: stays(chart.directions).filter((d) => d.kind !== 'handSlur') } : {}), ...(chart.clefChanges ? { clefChanges: stays(chart.clefChanges) } : {}),
    range: { low: Math.min(...midis), high: Math.max(...midis) },
  };
}

/** A key written with the letter the chord gives it. */
function spell(midi: number, { step, alter }: Pick<Spelling, 'step' | 'alter'>): Spelling {
  // the octave is the written letter's: C flat belongs to the octave above its key
  return { step, alter, octave: Math.floor((midi - alter) / 12) - 1 };
}
