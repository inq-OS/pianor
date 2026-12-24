/**
 * Accompany, then swap (ft_1_81 rule 18): a left hand written from a song's chords, for the student to read and play under
 * the song's own tune, in five steps from one bass note a chord to a broken chord in eighths. Pure.
 */
import { pitchClass, type Spelling } from '../chart/pitch.ts';
import type { Chart, ChartNote } from '../chart/schema.ts';
import { PPQ, isCompound, pulseTicks, pulsesPerBar } from '../chart/time.ts';
import { chordInKey, type DegreeChord } from './degree.ts';
import { chordSpellings } from './fittingNotes.ts';
import { songBand } from './songBand.ts';
import { playedBars, type BackingTrack } from './track.ts';

/** One bass note a chord; the root and its fifth in turn; the chord held; the bass note, then the chord; the chord broken. */
export const PARTNER_STEPS = ['root', 'fifth', 'chord', 'turns', 'broken'] as const;
export type PartnerStep = (typeof PARTNER_STEPS)[number];

/** `AX-3 provisional:` where a student's first left hand begins, by the level of the piece. */
export const firstPartnerStep = (level: number): number => Math.min(2, Math.floor((level - 1) / 2));
/** The next step once a turn was played clean; the last one stays. */
export const nextPartnerStep = (step: number, clean: boolean): number => Math.min(PARTNER_STEPS.length - 1, step + (clean ? 1 : 0));

/** Where the left hand lies: under the tune's lowest note, and in the bass staff's own room. `AX-3 provisional:` */
const HAND = { top: 60, span: 19, least: 55, bottom: 36 } as const;
interface Room {
  readonly low: number;
  readonly high: number;
}

/** The lengths a note is written in; a longer one is tied. */
const LENGTHS = { simple: [1920, 1440, 960, 720, 480, 240], compound: [1440, 720, 480, 240] } as const;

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

/** The chord as three keys close together, each as near as it can be to the ones before; of four notes the fifth stays out, unless it makes the chord. */
function closeChord(tones: readonly number[], before: readonly number[], room: Room): number[] {
  const own = tones.length > 3 ? tones.filter((t) => t !== pitchClass(tones[0]! + 7)).slice(-3) : tones;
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

/** One chord of `beats` pulses of `pulse` ticks, begun on pulse `beat` of its bar, as `step` plays it. */
function strokes(step: PartnerStep, { root, fifth, chord, upper }: Hand, beats: number, pulse: number, compound: boolean): Stroke[] {
  const pulses = Array.from({ length: beats }, (_, i) => i);
  switch (step) {
    case 'root': return [{ at: 0, dur: beats * pulse, keys: [root] }];
    case 'fifth': {
      if (beats === 1) return [{ at: 0, dur: pulse, keys: [root] }];
      const half = Math.ceil(beats / 2) * pulse;
      return [{ at: 0, dur: half, keys: [root] }, { at: half, dur: beats * pulse - half, keys: [fifth] }];
    }
    case 'chord': return [{ at: 0, dur: beats * pulse, keys: chord }];
    case 'turns':
      // a beat of three has the bass note and the chord on its last eighth
      if (compound) return pulses.flatMap((b) => [{ at: b * pulse, dur: (2 * pulse) / 3, keys: [b % 2 === 0 ? root : fifth] }, { at: b * pulse + (2 * pulse) / 3, dur: pulse / 3, keys: upper }]);
      return pulses.map((b) => ({ at: b * pulse, dur: pulse, keys: b === 0 ? [root] : b === 2 && beats === 4 ? [fifth] : upper }));
    case 'broken': {
      const [low, middle, high] = [chord[0]!, chord[1]!, chord[2]!];
      const row = compound ? [low, middle, high] : [low, high, middle, high];
      const each = compound ? pulse / 3 : PPQ / 2;
      return Array.from({ length: (beats * pulse) / each }, (_, i) => ({ at: i * each, dur: each, keys: [row[i % row.length]!] }));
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
  const lengths = LENGTHS[compound ? 'compound' : 'simple'];
  /** Cuts `[from, to)` into written lengths. */
  const cut = (from: number, to: number): [tick: number, dur: number][] => {
    const parts: [number, number][] = [];
    for (let at = from; at < to; at += parts.at(-1)![1]) parts.push([at, lengths.find((l) => l <= to - at) ?? to - at]);
    return parts;
  };
  let root = room.low + 5;
  let voicing: number[] = [];
  const hand = (degree: DegreeChord): Hand => {
    const { tones } = chordInKey(track, degree);
    voicing = closeChord(tones, voicing, room);
    const over = tones.map((pc) => pitchClass(pc - tones[0]!));
    // a bass note leaves room for its chord over it
    const roots = keysOf(tones[0]!, room);
    root = nearest(roots.filter((key, i) => i === 0 || key + over[2]! <= room.high), root);
    const top = over.length > 3 && root + over[3]! <= room.high ? over[3]! : over[2]!;
    return { root, fifth: root + over[2]!, chord: voicing, upper: [root + over[1]!, root + top] };
  };
  const bars = playedBars(track);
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
      for (const stroke of strokes(how, hand(chord), beats, pulse, compound)) {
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
  const all = [...stays(chart.notes), ...notes].sort((a, b) => a.tick - b.tick);
  const midis = all.map((n) => n.midi);
  return {
    ...chart,
    tracks: [...chart.tracks.filter((t) => !left.has(t.id)), { id: TRACK, role: 'play', hand: 'LH', clef: 'bass' }],
    notes: all, rests: [...stays(chart.rests), ...rests].sort((a, b) => a.tick - b.tick),
    ...(chart.slurs ? { slurs: stays(chart.slurs) } : {}), ...(chart.graces ? { graces: stays(chart.graces) } : {}),
    ...(chart.ornaments ? { ornaments: stays(chart.ornaments) } : {}), ...(chart.tuplets ? { tuplets: stays(chart.tuplets) } : {}),
    range: { low: Math.min(...midis), high: Math.max(...midis) },
  };
}

/** A key written with the letter the chord gives it. */
function spell(midi: number, { step, alter }: Pick<Spelling, 'step' | 'alter'>): Spelling {
  // the octave is the written letter's: C flat belongs to the octave above its key
  return { step, alter, octave: Math.floor((midi - alter) / 12) - 1 };
}
