/**
 * A piece to practise, sent from the parent's page on the phone or the desk (ft_Y_17.AC36): the parent picks a piece the game
 * offers, its bars, a goal tempo and a number of clean runs, and it goes on the list as a snippet mission (ft_Y_21), which only
 * its laps tick. Pure.
 * AX-3 provisional: the whole piece at its own tempo, started 20 BPM below it, up 5 BPM a clean run, 3 clean runs in a row at
 * the goal (TODO(R3) in ft_Y_17).
 */
import { SNIPPET_PICTURE, type ErrandDraft } from './errands.ts';
import type { PieceChoice } from './lessons.ts';
import { SNIPPET_RULES, parseSnippet } from './snippet.ts';

export const PIECE_ERRAND = {
  /** How far below the goal the first run starts. */
  rampBpm: 20,
  stepBpm: 5,
  laps: 3,
  /** The goal when the game did not say the piece's own tempo. */
  fallbackBpm: 80,
} as const;

/** What the parent sets: the bars (from 1), one hand or both, the goal tempo and the clean runs in a row at it. */
export interface PieceErrandPick {
  from: number;
  to: number;
  goalBpm: number;
  laps: number;
  hand?: 'left' | 'right';
}

/** A picked piece as the form starts it: the whole piece, at its own tempo. */
export function pieceErrandStart(choice: PieceChoice): PieceErrandPick {
  return { from: 1, to: choice.bars ?? 1, goalBpm: choice.bpm ?? PIECE_ERRAND.fallbackBpm, laps: PIECE_ERRAND.laps };
}

/** The errand the list carries, or undefined when the bars are not in the piece or a number is out of range. */
export function pieceErrand(choice: PieceChoice, pick: PieceErrandPick): ErrandDraft | undefined {
  if (choice.bars === undefined || pick.to > choice.bars) return undefined;
  const snippet = parseSnippet({
    piece: choice.id, from: pick.from, to: pick.to,
    startBpm: Math.max(SNIPPET_RULES.minBpm, pick.goalBpm - PIECE_ERRAND.rampBpm), stepBpm: PIECE_ERRAND.stepBpm,
    goalBpm: pick.goalBpm, goalLaps: pick.laps, ...(pick.hand ? { hand: pick.hand } : {}),
  });
  return snippet ? { picture: SNIPPET_PICTURE, words: choice.title.slice(0, 60), snippet } : undefined;
}
