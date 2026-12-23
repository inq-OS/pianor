// core_19 over the shipped pieces: whatever a change makes of a book's pair is a sound chart of the same bars, and each change
// serves enough of the book for a warm-up to find a pair.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { chartSchema, type Chart } from '../../src/core/chart';
import { pairsForPlay } from '../../src/core/phrases';
import { compilePiece } from '../../src/core/piece/compile';
import { variation, WARM_UP_ARGS, type Change, type ChangeKind } from '../../src/core/variation';
import { listPieceFolders } from '../../tools/piece/folder';

const ARGS: Readonly<Record<ChangeKind, readonly number[]>> = { ...WARM_UP_ARGS, slip: [1, -1, 2, -2] };
/** The changes of a kind to try; a slip by the scale and by the sign. */
const changes = (kind: ChangeKind) => [...ARGS[kind].map((arg) => ({ kind, arg })), ...(kind === 'slip' ? [1, -1].map((arg) => ({ kind, arg, by: 'sign' })) : [])] as Change[];
/** The least pairs of the shipped pieces each change serves; about half of what it served when it was built (155 pairs). */
const LEAST: Readonly<Record<ChangeKind, number>> = { octave: 50, widen: 25, key: 75, shift: 50, dotted: 20, held: 8, mode: 50, slip: 60 };
let pairs: { chart: Chart; from: number; to: number }[] = [];

describe('the changes over the shipped pieces (core_19 rule 3)', () => {
  beforeAll(() => {
    // compiled only: the piece's own lint, most of the time of a full check, runs in pieces.test.ts
    pairs = listPieceFolders('content/pieces').flatMap((id) => {
      const read = (file: string) => readFileSync(join('content/pieces', id, file), 'utf-8');
      const { chart } = compilePiece({ abc: read('piece.abc'), meta: read('piece.meta.json') });
      return chart ? pairsForPlay(chart, id).map((p) => ({ chart, from: p.question.bars.from, to: p.answer.bars.to })) : [];
    });
  });

  it.each(Object.keys(ARGS) as ChangeKind[])('core_19.AC15 %s makes sound charts of the same bars, of enough of the pairs', (kind) => {
    let served = 0;
    for (const { chart, from, to } of pairs) {
      const made = changes(kind).map((change) => variation(change, { chart, bars: { from, to } }, 's')).filter((r) => r.ok);
      for (const m of made) {
        const parsed = chartSchema.safeParse(m.phrase.chart);
        expect(parsed.success ? null : `${chart.id} ${from}: ${parsed.error.issues[0]!.message}`).toBeNull();
        expect(m.phrase.chart.bars).toEqual(chart.bars);
        const outside = (c: Chart) => c.notes.filter((n) => n.bar < from || n.bar > to).map((n) => `${n.track}@${n.tick}:${n.midi}/${n.dur}`);
        expect(outside(m.phrase.chart)).toEqual(outside(chart));
      }
      if (made.length > 0) served++;
    }
    expect(served).toBeGreaterThanOrEqual(LEAST[kind]);
  });
});
