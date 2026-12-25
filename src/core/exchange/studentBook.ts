/**
 * A student's phrase book from their save (ft_1_22.AC11, d362) and the grown-ups' readout of it (ft_1_21.AC32): the sure
 * pairs of their learned pieces, of pieces a character taught, of pieces played through well on two days and of pairs met in
 * exchanges, each with its chart, the book's states of them, and whether a visitor offers the exchange. Pure.
 */
import type { Chart } from '../chart';
import type { DayString, PieceId } from '../contracts';
import { wellPlayDays } from '../curriculum/fromLog';
import type { WorldState } from '../island/worldState';
import { pairsForPlay, type Pair } from '../phrases';
import type { PracticeLog } from '../progression/practiceLog';
import { songIdOfChart } from '../song/chartId';
import { answerable } from './exchangePlay';
import { pairBook, type BookPair } from './pairBook';

export interface StudentBook {
  readonly pairs: readonly { readonly pair: Pair; readonly chart: Chart }[];
  readonly book: readonly BookPair[];
}

const EMPTY_WORLD: WorldState = { flags: [], items: [], met: {}, teacherVisits: [] };

/** The notes of a pair's bars, wherever in a piece they stand. */
function musicOf({ pair: { question, answer }, chart }: { readonly pair: Pair; readonly chart: Chart }): string {
  const from = chart.bars[question.bars.from]!.startTick;
  const inPair = (bar: number) => [question, answer].some((half) => bar >= half.bars.from && bar <= half.bars.to);
  return chart.notes.filter((n) => inPair(n.bar)).map((n) => `${n.tick - from}:${n.dur}:${n.midi}`).join(' ');
}

export function studentBook(input: {
  learning: Readonly<Record<PieceId, { readonly learnedAt?: string }>>;
  practice: PracticeLog;
  world: WorldState | null;
  chartOf: (piece: PieceId) => Chart | undefined;
  dayOf: (iso: string) => DayString;
}): StudentBook {
  const world = input.world ?? EMPTY_WORLD;
  const learnedOn: Record<PieceId, DayString> = {};
  for (const [piece, kept] of Object.entries(input.learning)) if (kept.learnedAt) learnedOn[piece] = input.dayOf(kept.learnedAt);
  // a piece played through well on two days enters the book as heard (d362)
  const log = input.practice;
  const wellOn: Record<PieceId, DayString[]> = {};
  for (const id of new Set([...log.bars.map((b) => b.pieceId), ...(log.wholePlays ?? []).map((w) => w.pieceId)])) {
    const chart = input.chartOf(id);
    const days = chart ? wellPlayDays(log, id, chart.bars.length, input.dayOf) : [];
    if (new Set(days).size >= 2) wellOn[id] = days;
  }
  const pieceIds = new Set([...Object.keys(learnedOn), ...Object.keys(wellOn), ...Object.values(world.met).flatMap((m) => m.taught), ...Object.keys(world.pairs ?? {}).map((id) => id.split('@')[0]!)]);
  const found = [...pieceIds].flatMap((id) => {
    const chart = input.chartOf(id);
    return chart ? pairsForPlay(chart, id).map((pair) => ({ pair, chart })) : [];
  });
  // a whole song holds its pieces' pairs again: only those that cross from one piece to the next are its own
  const inPieces = new Set(found.filter(({ pair }) => songIdOfChart(pair.piece) === null).map(musicOf));
  const pairs = found.filter((p) => songIdOfChart(p.pair.piece) === null || !inPieces.has(musicOf(p)));
  return { pairs, book: pairBook({ pairs: pairs.map((p) => p.pair), learnedOn, world, wellOn }) };
}

/** What the grown-ups' readout says of one student's book (ft_1_21.AC32). */
export interface ExchangeReadout {
  /** Pairs in the book, heard and mine. */
  readonly heard: number;
  readonly mine: number;
  /** Pairs a visitor can ask today: in the book, found again in their piece, the answer more than its question again. */
  readonly askable: number;
  /** Whether a visitor offers the exchange today (at least `minPairs` askable). */
  readonly offered: boolean;
  /** Askable pairs still missing for the exchange; 0 when offered. */
  readonly missing: number;
}

export function exchangeReadout(book: StudentBook, minPairs: number): ExchangeReadout {
  const found = new Set(book.pairs.filter((p) => answerable(p.chart, p.pair)).map((p) => p.pair.id));
  const askable = book.book.filter((b) => found.has(b.pair)).length;
  return {
    heard: book.book.filter((b) => b.state === 'heard').length,
    mine: book.book.filter((b) => b.state === 'mine').length,
    askable,
    offered: askable >= minPairs,
    missing: Math.max(0, minPairs - askable),
  };
}
