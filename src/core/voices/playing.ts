/**
 * How a character plays written music (ft_1_82 rule 11): the notes of the chart as they stand, in the time and the
 * loudness of its nature. Its pace is the tempo and how much it slows into the end, its firmness how loud it is and
 * whether it leans on the bar's first beat or lets the phrase swell. Marks the student reads (staccato, accents, slurs)
 * sound as written. Pure.
 */
import { pickupTicks, playbackLengthMs, playbackNotes, PLAYBACK_VELOCITY, tickToMs, type Chart, type PlaybackNote } from '../chart/index.ts';
import type { Manner } from './manner.ts';

/** AX-3 provisional, all of them. A pair is a dial's two ends. */
export const PLAYING_RULES = {
  /** The tempo by `pace`, times the written one: slow by a quarter at most, quicker by less, so a beginner still hears every note. */
  tempo: [0.75, 1.2],
  /** How much longer the last moment is than written, by `pace`: the slow linger. */
  linger: [0.35, 0.1],
  /** The middle loudness by `firm` (MIDI velocity). */
  loud: [54, 106],
  /** From the softest to the loudest of a phrase's swell, by `firm`: the soft ones shape, the firm ones march. */
  swell: [18, 6],
  /** How much louder a bar's first beat is, by `firm`. */
  beat: [0, 12],
  /** One swell goes over about so many bars. */
  bars: 4,
} as const;

/** Notes to play and how long they take, a last rest included. */
export interface Playing {
  readonly notes: readonly PlaybackNote[];
  readonly lengthMs: number;
}

/** Somebody's way to play a chart. */
export type Plays = (chart: Chart) => Playing;

const between = ([from, to]: readonly [number, number], dial: number): number => from + (to - from) * dial;

/** As written, in one loudness: who has no nature of its own. */
export const playsPlainly: Plays = (chart) => ({ notes: playbackNotes(chart), lengthMs: playbackLengthMs(chart) });

/** `chart` as a character of this nature plays it. `keepsTime`: the student plays on in the same beat, so the tempo stays the piece's. */
export function playsAs({ pace, firm }: Pick<Manner, 'pace' | 'firm'>, { keepsTime = false }: { keepsTime?: boolean } = {}): Plays {
  return (chart) => {
    const { tempo, linger, loud, swell, beat, bars } = PLAYING_RULES;
    const tempoScale = keepsTime ? 1 : between(tempo, pace);
    const length = playbackLengthMs(chart, { tempoScale });
    const written = playbackNotes(chart, { tempoScale });
    // the last bar grows slower and slower, the tempo before it untouched
    const from = tickToMs(chart.tempoMap, chart.bars.at(-1)!.startTick, chart.ppq) / tempoScale;
    const late = keepsTime ? 0 : between(linger, pace);
    const when = (ms: number): number => (ms <= from ? ms : ms + (late * (ms - from) ** 2) / (2 * (length - from)));
    const swells = Math.max(1, Math.round(chart.bars.length / bars));
    const downbeats = new Set(chart.bars.slice(pickupTicks(chart.bars, chart.meterMap, chart.ppq) > 0 ? 1 : 0).map((b) => b.startTick));
    const loudness = ({ startMs, noteIndexes: [first] }: PlaybackNote): number => {
      const at = ((Math.max(0, startMs) / length) * swells) % 1;
      const onBeat = first !== undefined && downbeats.has(chart.notes[first]!.tick);
      return between(loud, firm) + between(swell, firm) * (0.5 - (2 * at - 1) ** 2) + (onBeat ? between(beat, firm) : 0);
    };
    return {
      notes: written.map((n) => ({
        ...n,
        startMs: when(n.startMs),
        endMs: when(n.endMs),
        // an accent stays the louder one, by less where a firm player nears the loudest there is
        velocity: Math.min(127, Math.max(1, Math.round((n.velocity * loudness(n)) / PLAYBACK_VELOCITY))),
      })),
      lengthMs: when(length),
    };
  };
}
