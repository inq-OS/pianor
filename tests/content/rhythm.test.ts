// core_22.AC23 over the shipped pieces: a rhythm played as written is never called wrong. The plays are `synthetic`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { heardMs, type Chart } from '../../src/core/chart';
import { buildSteps } from '../../src/core/judge/steps';
import { compilePiece } from '../../src/core/piece/compile';
import { PieceLadderTally } from '../../src/core/trainer/ladderTally';
import { listPieceFolders } from '../../tools/piece/folder';
import { normal } from '../helpers/rhythmPlay';
import { seeded } from '../helpers/humanPlay';

describe('the rhythm of the shipped pieces, sorted (core_22.AC23)', () => {
  let charts: Chart[] = [];
  beforeAll(() => {
    charts = listPieceFolders('content/pieces').flatMap((id) => {
      const read = (file: string) => readFileSync(join('content/pieces', id, file), 'utf-8');
      return compilePiece({ abc: read('piece.abc'), meta: read('piece.meta.json') }).chart ?? [];
    });
  });

  /** Every piece played once, each gap off by a share `wobble` of itself: the note value and rest answers. */
  const played = (wobble: number) => {
    const random = seeded(3);
    return charts.flatMap((chart) => {
      const tally = new PieceLadderTally(chart);
      const written = buildSteps(chart).map((step) => heardMs(chart, step.tick));
      let timeMs = 0;
      written.forEach((ms, k) => {
        if (k > 0) timeMs += (ms - written[k - 1]!) * (1 + normal(random) * wobble);
        tally.judged({ type: 'NoteJudged', v: 2, timeMs, verdict: 'correct', midi: 60, noteIndex: 0, stepIndex: k, bar: 0, firstTry: true, intervalErrorMs: 0, hints: { noteNames: false, fingers: false } });
      });
      return tally.take().filter((a) => !a.item.startsWith('step'));
    });
  };

  it('core_22.AC23 played exactly, every note value of every piece is right', () => {
    const answers = played(0);
    expect(answers.length).toBeGreaterThan(4000);
    expect(answers.filter((a) => !a.firstTry)).toEqual([]);
  });

  it('core_22.AC23 with every gap wobbling by an eighth of itself, at most one answer in a hundred is wrong and one in ten missing', () => {
    const answers = played(0.12);
    expect(answers.filter((a) => !a.firstTry).length).toBeLessThan(answers.length / 100);
    expect(answers.length).toBeGreaterThan(played(0).length * 0.9);
  });
});
