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

  /** The note value and rest answers of one play of `chart`, each written gap (ms) into step k made `gapMs` long. */
  const answersOf = (chart: Chart, written: readonly number[], gapMs: (ms: number, k: number) => number) => {
    const tally = new PieceLadderTally(chart);
    let timeMs = 0;
    written.forEach((ms, k) => {
      if (k > 0) timeMs += gapMs(ms - written[k - 1]!, k);
      tally.judged({ type: 'NoteJudged', v: 2, timeMs, verdict: 'correct', midi: 60, noteIndex: 0, stepIndex: k, bar: 0, firstTry: true, intervalErrorMs: 0, hints: { noteNames: false, fingers: false } });
    });
    return tally.take().filter((a) => !a.item.startsWith('step'));
  };
  const writtenOf = (chart: Chart) => buildSteps(chart).map((step) => heardMs(chart, step.tick));

  /** Every piece played once, each gap off by a share `wobble` of itself. */
  const played = (wobble: number) => {
    const random = seeded(3);
    return charts.flatMap((chart) => answersOf(chart, writtenOf(chart), (ms) => ms * (1 + normal(random) * wobble)));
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

  it('core_22.AC23 one stop in a piece played as written is wrong at most in its own figure, in 99 of 100 places', () => {
    const wrong = charts.flatMap((chart) => {
      const written = writtenOf(chart);
      const every = Math.max(1, Math.floor(written.length / 8));
      return written.flatMap((_, stop) => (stop % every === 1 ? [answersOf(chart, written, (ms, k) => (k === stop ? 3 * ms : ms)).filter((a) => !a.firstTry).length] : []));
    });
    expect(wrong.length).toBeGreaterThan(500);
    expect(wrong.filter((n) => n > 3).length).toBeLessThanOrEqual(wrong.length / 100);
  });
});
