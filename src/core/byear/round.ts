/**
 * A round of notes by ear (ft_1_92 rule 2): four bars of a tune the student knows, some of its notes missing on the staff while all
 * of them sound. Which notes may fall is Mend's rule (ft_1_68 rule 6), asked here of any known tune in place of the piece in
 * hand. Pure; the same tunes, step and seed give the same round.
 */
import type { Chart } from '../chart';
import { diatonicIndex } from '../chart/pitch.ts';
import { gapBars, mendRound } from '../learn/mendQuest.ts';
import { roundFromTunes, type RoundFor, type TransposeTune } from '../transpose/choose.ts';
import { lineOf } from '../variation';
import type { ByEarStep } from './steps.ts';

export interface ByEarRound {
  readonly piece: string;
  readonly bars: { readonly from: number; readonly to: number };
  /** The bars as written: what sounds, whole, and what stands but for the missing notes. */
  readonly written: Chart;
  /** The missing notes, by their index in `written`, in the order they are asked. */
  readonly missing: readonly number[];
}

/** The next round of `step`; null when no tune serves it. */
export function nextByEarRound(tunes: readonly TransposeTune[], who: RoundFor, step: ByEarStep, seed: string): ByEarRound | null {
  return roundFromTunes(tunes, who, seed, (chart) => gapBars(chart, step.gap), (chart, open) => {
    const round = mendRound(chart, step.gap, seed, { within: open });
    return round && { bars: round.bars, written: round.written, missing: round.missing };
  });
}

/** Which way a note lies, and whether that is more than a step. */
export interface Way { readonly up: boolean; readonly far: boolean }

/** The way from the melody's note before the missing one `index` to it; a second voice under the melody is not the line. */
export function wayTo({ written }: Pick<ByEarRound, 'written'>, index: number): Way {
  const note = written.notes[index]!;
  const line = lineOf({ chart: written, bars: { from: 0, to: written.bars.length - 1 } }, new Set(written.tracks.map((t) => t.id)));
  const before = line[line.findIndex((at) => at.note === note) - 1]!.note;
  return { up: note.midi > before.midi, far: Math.abs(diatonicIndex(note.spelling) - diatonicIndex(before.spelling)) > 1 };
}

/** The way from a wrong key to the missing note `index`; null for the right one. */
export function wayFrom({ written }: Pick<ByEarRound, 'written'>, index: number, played: number): Way | null {
  const { midi } = written.notes[index]!;
  return played === midi ? null : { up: midi > played, far: Math.abs(midi - played) > WHOLE_STEP };
}
const WHOLE_STEP = 2;
