/**
 * The mistake spots in an exchange (ft_1_52 rule 10): the Notes spots of a piece (ft_1_67 rule 9) that lie on the notes a
 * student plays in an answer, so the pair that holds them is asked first, and what is left of them after the answer. The
 * exchange is played as Wait mode is, so it reads and clears the Notes cause only, and adds none. Pure.
 */
import type { Chart } from '../chart';
import { buildSteps, type JudgeEvent } from '../judge';
import { clearedSpots, stepKeyOutcomes, type Spot, type WrittenStep } from '../learn/spots';
import type { TurnCharts } from './exchangePlay';

const playTracks = (chart: Chart) => chart.tracks.filter((t) => t.role === 'play').length;

/** The answer's steps at their written bar and tick; none when a hand the piece has is not played, as such a run clears no spot. */
function answerSteps(piece: Chart, turn: TurnCharts): WrittenStep[] {
  if (playTracks(turn.answer) < playTracks(piece)) return [];
  const { first } = turn.answerInPiece;
  const start = piece.bars[first]!.startTick;
  return buildSteps(turn.answer).map((step, i) => ({ step: i, bar: step.bar + first, tick: turn.answer.notes[step.noteIndices[0]!]!.tick + start, noteIndices: step.noteIndices }));
}

/** The wrong notes counted at the spots the student plays in the answer of `turn`. */
export function notesMistakes(piece: Chart, turn: TurnCharts, spots: readonly Spot[]): number {
  const at = new Set(answerSteps(piece, turn).map((s) => `${s.bar}:${s.tick}`));
  return spots.reduce((sum, s) => sum + (s.stage === 'notes' && at.has(`${s.bar}:${s.tick}`) ? s.count : 0), 0);
}

/** The piece's spots after an answer: a Notes spot played right at the first key is cleared, the others stay as they were. */
export function spotsAfterAnswer(piece: Chart, turn: TurnCharts, spots: readonly Spot[], events: readonly JudgeEvent[]): Spot[] {
  return clearedSpots(spots, 'notes', stepKeyOutcomes(answerSteps(piece, turn), events));
}
