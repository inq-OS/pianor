/**
 * Phrases found in the old books (core_21 rule 25, program-difficulty 4.5, ft_1_59 slice 6): every sure pair of core_18
 * in a corpus number, as the game plays it (fitted to the 61 keys), with both hands and with each hand alone, and the
 * demand and load of each. Their loads give the band that holds a made pair (`bandFor`).
 */
import { sliceChart, type Chart, type LevelDefinition } from '../../src/core/chart/index.ts';
import type { Ladder } from '../../src/core/concepts/index.ts';
import { difficultyOf, profileOf } from '../../src/core/difficulty/index.ts';
import { fittedChart } from '../corpus/fittedNumber.ts';
import { handChart, handsOf } from '../../src/core/learn/plan.ts';
import { pairsForPlay } from '../../src/core/phrases/index.ts';
import { handNotes, type TonalNote } from '../../src/core/templates/tonal.ts';
import { corpusLevels, readCorpusPiece, type CorpusPiece } from '../corpus/corpus.ts';

export interface FoundPhrase {
  piece: string;
  /** The pair's first and last bar (0-based) in the number. */
  bars: [number, number];
  hands: 'both' | 'RH' | 'LH';
  demand: Record<string, number>;
  /** The estimator's points (`ESTIMATOR_SCORER`), as a made pair's load is read. */
  load: number;
}

export function foundPhrases(pieces: readonly CorpusPiece[], ctx: { ladders: readonly Ladder[]; levels: readonly LevelDefinition[] }): FoundPhrase[] {
  const levels = corpusLevels(ctx.levels);
  return pieces.flatMap((piece) => {
    const read = readCorpusPiece(piece, levels);
    const chart = read.chart && fittedChart(read.chart, read.meta);
    if (!chart) return [];
    return pairsForPlay(chart, piece.folder).flatMap((pair) => {
      const bars: [number, number] = [pair.question.bars.from, pair.answer.bars.to];
      const passage = sliceChart(chart, bars[0], bars[1]);
      const hands = handsOf(passage);
      return [undefined, ...(hands.length === 2 ? hands : [])].map((hand): FoundPhrase => {
        const played = handChart(passage, hand);
        return { piece: piece.folder, bars, hands: hand ?? 'both', demand: { ...profileOf(played, ctx.ladders).demand }, load: difficultyOf(played).points };
      });
    });
  });
}

/** A found pair's right hand as heard (core_21 rule 31): what the tonal numbers of made pairs are held to. */
export interface FoundTune {
  piece: string;
  bars: [number, number];
  notes: TonalNote[];
}

/** A found pair as the game plays it, and the hand that plays its tune: the right, or the one hand a number has. */
export interface FoundPassage {
  piece: string;
  bars: [number, number];
  chart: Chart;
  hand: 'RH' | 'LH';
}

export function foundPassages(pieces: readonly CorpusPiece[], ctx: { levels: readonly LevelDefinition[] }): FoundPassage[] {
  const levels = corpusLevels(ctx.levels);
  return pieces.flatMap((piece) => {
    const read = readCorpusPiece(piece, levels);
    const chart = read.chart && fittedChart(read.chart, read.meta);
    if (!chart) return [];
    return pairsForPlay(chart, piece.folder).flatMap((pair): FoundPassage[] => {
      const bars: [number, number] = [pair.question.bars.from, pair.answer.bars.to];
      const passage = sliceChart(chart, bars[0], bars[1]);
      const hands = handsOf(passage);
      const hand = hands.includes('RH') ? 'RH' : hands[0];
      return hand ? [{ piece: piece.folder, bars, chart: passage, hand }] : [];
    });
  });
}

/** The tune of every found passage (core_21 rule 31). */
export function foundTunes(passages: readonly FoundPassage[]): FoundTune[] {
  return passages.flatMap((p) => {
    const notes = handNotes(p.chart, p.hand).map((n) => ({ tick: n.tick, dur: n.dur, midi: n.midi }));
    return notes.length > 1 ? [{ piece: p.piece, bars: p.bars, notes }] : [];
  });
}
