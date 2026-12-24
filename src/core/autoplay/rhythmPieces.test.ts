// Covers ft_1_78.AC13: every shipped piece as a round of the rhythm trainer, tapped by simulated players.
import { describe, expect, it } from 'vitest';
import { askOf, RHYTHM_BARS } from '../../../tests/helpers/rhythm';
import { loadPieceCharts } from '../../../tools/piece/rhythm';
import { chartSchema } from '../chart';
import { rhythmStaff } from '../layout/rhythmLane';
import { layoutStaff } from '../layout/staff';
import { hasRhythms, RHYTHM_HANDS, RhythmRound } from '../rhythm';
import { rhythmWays } from './rhythmTaps';

const PIECES = loadPieceCharts().filter(hasRhythms);

describe('the rhythms of the shipped pieces (ft_1_78 rule 14)', () => {
  it('ft_1_78.AC13 most pieces have rhythms to ask', () => {
    expect(PIECES.length).toBeGreaterThan(100);
  });

  it('ft_1_78.AC13 each piece and hand makes whole charts on one line, which count however they are likely tapped right, and never with a likely mistake', () => {
    const questions = PIECES.flatMap((piece) => RHYTHM_HANDS.flatMap((hands) => ([undefined, 4] as const).flatMap((bars) => new RhythmRound(RHYTHM_BARS, askOf(1, { piece, hands, bars, seed: piece.id })).questions)));
    for (const q of questions) {
      expect(chartSchema.safeParse(q.chart).error?.issues, q.bar.id).toBeUndefined();
      expect(layoutStaff(q.chart, { viewport: { width: 1920, height: 400 }, ...rhythmStaff(q) }).systems.length, q.bar.id).toBe(1);
    }
    const once = [...new Map(questions.map((q) => [`${q.step} ${q.bar.id} ${q.hands ? `${q.hands.RH.bar.id}/${q.hands.LH.bar.id}` : ''}`, q])).values()];
    expect(rhythmWays(once, [60, 90], 1).map((f) => `${f.piece} ${f.detail}`)).toEqual([]);
  }, 90_000);
});
