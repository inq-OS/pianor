/**
 * Bars traded with a character in a scene (ft_1_93): four bars the character's, four the student's, round a tune the
 * character plays in the band. What is played in the student's bars is written down and judged by nobody. Here are the
 * song it goes round, how long, and what stands on the two lines at a moment; the bars themselves are `core/backing/trade.ts`. Pure.
 */
import { TRADE_BARS } from '../backing/phrase.ts';
import type { BackingTune } from '../backing/round.ts';
import { songBacking } from '../backing/songBacking.ts';
import { playedBars, type BackingTrack } from '../backing/track.ts';
import type { Trade, TradeTurn } from '../backing/trade.ts';
import type { Chart } from '../chart/schema.ts';

/** AX-3 provisional, all of them. */
export const TRADING = {
  /** How often the student answers before the last chord. */
  answers: 4,
  /** The tempo in percent of the tune's: time to think of the next bar. */
  percent: 80,
  /** An answer stays to be read for so many bars of the character's next turn, which may take it up; then the chords ahead stand there. */
  stays: 2,
} as const;

/** The bars of a whole trade. */
export const TRADING_BARS = 2 * TRADE_BARS * TRADING.answers;

export interface TradeSong {
  readonly track: BackingTrack;
  readonly tune: BackingTune;
}

/**
 * The song a trade goes round: the tune's chords under it, a bass and a chord in turn on the piano as the quiet music has
 * them, or a walking bass under a tune in swing; null for a tune without written chords, or whose form does not come out even in fours of each.
 */
export function tradeSong(chart: Chart): TradeSong | null {
  const read = chart.chords === undefined ? null : songBacking(chart);
  if (!read || playedBars(read.track).length % (2 * TRADE_BARS) !== 0) return null;
  return { track: { ...read.track, bpm: (read.track.bpm * TRADING.percent) / 100, ...(read.track.swing ? { feel: 'walk', swing: true } : { feel: 'turns', swing: false }), sound: 'piano' }, tune: { key: read.track, notes: read.tune } };
}

/** What stands on the student's line: an answer as it was played, or the bars of one with the chords' notes where nothing is played yet. */
export interface AnswerLine {
  readonly turn: TradeTurn;
  readonly chart: Chart;
  readonly hints: readonly number[];
}

/** The student's line at bar `at` of `bars` from the start, which is negative while the first bar is counted in. */
export function answerLine(trade: Trade, track: BackingTrack, at: number, bars = TRADING_BARS): AnswerLine {
  const { turn: whose, player } = trade.now(at);
  if (at >= bars && player) return { turn: player, chart: trade.written(player), hints: [] };
  if (whose === 'player') return { turn: player!, ...trade.guided(player!, at) };
  // the character's bars: first the answer before them, then those ahead
  const begun = Math.floor(Math.max(0, at) / (2 * TRADE_BARS)) * 2 * TRADE_BARS;
  if (player && at < begun + TRADING.stays) return { turn: player, chart: trade.written(player), hints: [] };
  const next = begun + TRADE_BARS, turn = trade.ahead(track, next);
  return { turn, ...trade.guided(turn, next) };
}

/** How many of the student's turns are over at bar `at`. */
export const answersOver = (at: number): number => Math.min(TRADING.answers, Math.max(0, Math.floor(at / (2 * TRADE_BARS))));
