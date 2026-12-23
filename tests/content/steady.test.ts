// The shipped pieces give the steady-beat trainer rounds at every step (ft_1_77 rules 3 and 4).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { chartSchema } from '../../src/core/chart';
import { nextSteadyRound, STEADY_STEPS } from '../../src/core/steady';
import { compilePiece } from '../../src/core/piece/compile';
import { roundKey, type TransposeTune } from '../../src/core/transpose';
import { listPieceFolders } from '../../tools/piece/folder';

const tunes: TransposeTune[] = listPieceFolders('content/pieces').flatMap((id) => {
  const read = (file: string) => readFileSync(join('content/pieces', id, file), 'utf-8');
  const { chart, meta } = compilePiece({ abc: read('piece.abc'), meta: read('piece.meta.json') });
  return chart && meta?.status === 'approved' ? [{ chart, learned: false, level: chart.level }] : [];
});

describe('a steady beat over the shipped pieces', () => {
  it.each(STEADY_STEPS.map((s) => [s.id, s] as const))('ft_1_77.AC1 step %s: a new student at any level gets rounds, not the same bars twice running', (_id, step) => {
    for (const level of [1, 3, 6]) {
      let last: string | undefined;
      for (let i = 0; i < 25; i++) {
        const round = nextSteadyRound(tunes, { level, inHand: null, last }, step, `${level}-${i}`)!;
        const where = `${step.id} level ${level} round ${i}: ${round?.piece}`;
        expect(round, where).not.toBeNull();
        expect(roundKey(round), where).not.toBe(last);
        last = roundKey(round);
        for (const chart of [round.tune, round.swaying]) expect(chartSchema.safeParse(chart).error?.issues, where).toBeUndefined();
      }
    }
  });
});
