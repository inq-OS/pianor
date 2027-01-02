/**
 * The real music a judge is tested on (core_25 rule 7): sure question-and-answer passages of the old teaching books, or their
 * longer pieces. The finding limits and the skill were tuned on `TUNED_ON`'s books only; a hidden board draws from the others.
 */
import { sliceChart, type LevelDefinition } from '../../src/core/chart/index.ts';
import { corpusLevels, readCorpusPiece, type CorpusPiece } from '../corpus/corpus.ts';
import { fittedChart } from '../corpus/fittedNumber.ts';
import { boardAbc } from './boardControls.ts';
import { foundPassages } from './foundPhrases.ts';
import type { Passage } from './judgeTest.ts';

/** The books the limits and the skill were tuned on. */
const TUNED_ON = /^(beyer|czerny|gurlitt)/;
export const isTuned = (piece: Pick<CorpusPiece, 'folder'>): boolean => TUNED_ON.test(piece.folder);

/** A passage on a board is this many bars long. */
const PASSAGE_BARS = { least: 4, most: 12 } as const;
/** A longer piece is one of this many bars at least; past `whole` it is cut after bar `cut`, which the board says. */
const LONG_BARS = { least: 14, whole: 25, cut: 16 } as const;

export function bookPassages(pieces: readonly CorpusPiece[], levels: readonly LevelDefinition[]): Passage[] {
  const seen = new Set<string>();
  return foundPassages(pieces, { levels }).flatMap(({ piece, bars, chart }): Passage[] => {
    const tune = chart.notes.map((n) => `${n.tick}:${n.midi}`).join();
    if (chart.bars.length < PASSAGE_BARS.least || chart.bars.length > PASSAGE_BARS.most || seen.has(tune) || boardAbc(chart) === null) return [];
    seen.add(tune);
    return [{ style: 'book', from: `${piece} ${bars[0] + 1}-${bars[1] + 1}`, chart }];
  });
}

/** The books' two-hand pieces, whole or their first bars, each printed bar once. */
export function longPieces(pieces: readonly CorpusPiece[], levels: readonly LevelDefinition[]): Passage[] {
  const wide = corpusLevels(levels);
  return pieces.flatMap((piece): Passage[] => {
    const { chart: read, meta } = readCorpusPiece(piece, wide);
    if (!read || read.bars.length < LONG_BARS.least || new Set(read.notes.map((n) => n.track)).size < 2) return [];
    const fitted = fittedChart(read, meta);
    if (!fitted) return [];
    const cut = fitted.bars.length > LONG_BARS.whole;
    const chart = { ...(cut ? sliceChart(fitted, 0, LONG_BARS.cut - 1) : fitted), repeats: undefined, roadMap: undefined };
    return boardAbc(chart) === null ? [] : [{ style: 'book', from: piece.folder, chart, cut }];
  });
}
