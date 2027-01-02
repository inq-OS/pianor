/**
 * Phrases found in the old books (core_21 rule 25, program-difficulty 4.5, ft_1_59 slice 6): every sure pair of core_18
 * in a corpus number, as the game plays it (fitted to the 61 keys), with both hands and with each hand alone that has the
 * tune (`tuneHands`), and the demand and load of each. Their loads give the band that holds a made pair (`bandFor`).
 */
import { sliceChart, type Chart, type LevelDefinition } from '../../src/core/chart/index.ts';
import type { Ladder } from '../../src/core/concepts/index.ts';
import { difficultyOf, profileOf } from '../../src/core/difficulty/index.ts';
import { fittedChart } from '../corpus/fittedNumber.ts';
import { handChart, handsOf } from '../../src/core/learn/plan.ts';
import { pairsForPlay } from '../../src/core/phrases/index.ts';
import { dullProblem, standsStill } from '../../src/core/templates/index.ts';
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

/** `AX-3 provisional:` a left hand that strikes more of its onsets than this as chords only accompanies. */
const CHORD_SHARE = 1 / 4;
/** `AX-3 provisional:` a hand that moves by a third or more in more of its moves than this breaks chords. */
const LEAP_SHARE = 3 / 4;
/** The readable notes the dull checks are held to: a book's phrase has the whole staff. */
const READABLE = 7;

/**
 * Whether a hand of a found pair would pass, played alone, as a made tune: not refused by the checks that refuse a dull made
 * one, and neither a row of chords under the other hand nor broken chords. A plain tune of the books may fail it too.
 */
function carriesTune(passage: Chart, hand: 'RH' | 'LH'): boolean {
  const bars = passage.bars.map(() => new Map<number, number[]>());
  for (const n of handNotes(passage, hand) as Chart['notes']) bars[n.bar]!.set(n.tick, [...(bars[n.bar]!.get(n.tick) ?? []), n.midi]);
  const onsets = bars.map((bar) => [...bar].sort(([a], [b]) => a - b).map(([, midis]) => midis));
  const struck = onsets.flat();
  if (hand === 'LH' && struck.filter((o) => o.length > 1).length > struck.length * CHORD_SHARE) return false;
  const tops = onsets.map((bar) => bar.map((o) => Math.max(...o)));
  if (standsStill(tops.map((bar) => bar.length)) || dullProblem(tops, READABLE)) return false;
  const line = tops.flat();
  const moves = line.slice(1).map((midi, i) => Math.abs(midi - line[i]!)).filter((move) => move > 0);
  return moves.filter((move) => move >= 3).length <= moves.length * LEAP_SHARE;
}

/**
 * The hands of a found pair that count alone (core_21 rule 25). A hand that only accompanies is far easier than a tune of the
 * same demand, and so says nothing of how hard a made tune may be. The left hand mostly does, so it counts when it would
 * pass as a made tune; the right hand mostly has the tune, however plain, so it is left out only when it fails that and the left passes.
 */
export function tuneHands(passage: Chart): ('RH' | 'LH')[] {
  const left = carriesTune(passage, 'LH');
  return [...(carriesTune(passage, 'RH') || !left ? ['RH' as const] : []), ...(left ? ['LH' as const] : [])];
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
      return [undefined, ...(hands.length === 2 ? tuneHands(passage) : [])].map((hand): FoundPhrase => {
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
