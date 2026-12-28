/**
 * What the birdwatcher asks (ft_1_83 rule 1): a call heard once more than it is seen. The opening notes of one of their bird tunes
 * sound on the flute; the staff gives the first of them, and the student finds the others on the keys by ear. The calls grow round
 * by round and stand in `content/band/bird-calls.json`. Pure.
 */
import { z } from 'zod';
import { chartSchema, PPQ, type Chart } from '../chart';
import { midiToSpelling } from '../chart/pitch.ts';
import { Random } from '../random';
import { PERSUADE_RULES } from './persuade.ts';

const EIGHTH = PPQ / 2;

/** The opening of a musician's tune, asked in one of its rounds: a bird's call here, a question of the traveler's in `answerRound.ts`. */
export const callSchema = z.strictObject({
  /** The tune of the musician's own book (`content/voices/`) it opens. */
  tune: z.string().min(1),
  /** The round it is asked in, from 1. */
  round: z.int().min(1).max(PERSUADE_RULES.rounds),
  fifths: z.int().min(-1).max(1),
  meter: z.tuple([z.int().positive(), z.union([z.literal(4), z.literal(8)])]),
  /** Quarters a minute. */
  bpm: z.int().positive(),
  /** Key and length in eighths; no key is a rest. */
  notes: z.array(z.tuple([z.int().nullable(), z.number().positive().multipleOf(0.5)])).min(1),
});

export type BirdCall = z.infer<typeof callSchema>;

export const birdCallsSchema = z.strictObject({ schemaVersion: z.literal(1), calls: z.array(callSchema) });

/** The call as the staff has it: whole bars, the last one filled up with a rest. */
export function callChart({ tune, fifths, meter: [num, den], bpm, notes }: BirdCall): Chart {
  const barTicks = (4 * PPQ * num) / den, key = { fifths, mode: 'major' } as const;
  let tick = 0;
  const timed = notes.map(([midi, eighths]) => {
    const at = tick, dur = eighths * EIGHTH;
    tick += dur;
    return { midi, tick: at, dur, track: 'rh', voice: 1, bar: Math.floor(at / barTicks) };
  });
  const bars = Math.ceil(tick / barTicks);
  if (tick < bars * barTicks) timed.push({ midi: null, tick, dur: bars * barTicks - tick, track: 'rh', voice: 1, bar: bars - 1 });
  const sounding = timed.flatMap(({ midi, ...at }) => (midi === null ? [] : [{ ...at, midi, spelling: midiToSpelling(midi, fifths < 0) }]));
  const midis = sounding.map((n) => n.midi);
  return chartSchema.parse({
    schemaVersion: 2, id: `call-${tune}`, contentVersion: 1, title: tune, level: 1, ppq: PPQ,
    tempoMap: [{ tick: 0, bpm }], meterMap: [{ tick: 0, num, den }], keyMap: [{ tick: 0, ...key }],
    tracks: [{ id: 'rh', role: 'play', hand: 'RH', clef: 'treble' }],
    notes: sounding, rests: timed.flatMap(({ midi, ...at }) => (midi === null ? [at] : [])),
    bars: Array.from({ length: bars }, (_, index) => ({ index, startTick: index * barTicks, endTick: (index + 1) * barTicks })),
    phrases: [], range: { low: Math.min(...midis), high: Math.max(...midis) },
  });
}

/** A round as its trainer has it: the call, where it stands, and the notes to find. */
export interface CallRound {
  readonly piece: string;
  readonly bars: { readonly from: number; readonly to: number };
  readonly written: Chart;
  /** The notes to find, by their index in `written`: all but the first, which is given. */
  readonly missing: readonly number[];
}

/** The one of `calls` asked after `counted` counted rounds, drawn by `random`, never the tune asked `last` while there is another; null when none is written for it. */
export function drawCall(calls: readonly BirdCall[], counted: number, random: Random, last?: string): BirdCall | null {
  const asked = calls.filter((c) => c.round === Math.min(counted + 1, PERSUADE_RULES.rounds)), fresh = asked.filter((c) => c.tune !== last);
  const from = fresh.length > 0 ? fresh : asked;
  return from.length === 0 ? null : random.pick(from);
}

/** The bird's call after `counted` counted rounds. */
export function callRound(calls: readonly BirdCall[], counted: number, seed: string, last?: string): CallRound | null {
  const call = drawCall(calls, counted, new Random(`call#${seed}`), last);
  if (!call) return null;
  const written = callChart(call);
  return { piece: call.tune, bars: { from: 0, to: written.bars.length - 1 }, written, missing: written.notes.slice(1).map((_, i) => i + 1) };
}
