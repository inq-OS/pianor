// The shipped pieces give transposing sound rounds at every step the screen opens (ft_1_72 rules 2 to 5).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { chartSchema, type Chart } from '../../src/core/chart';
import { WaitMode } from '../../src/core/judge';
import { reachBands } from '../../src/core/layout/reachBand';
import { layoutForSettings } from '../../src/core/layout/staffSettings';
import { gapCharts } from '../../src/core/learn/gaps';
import { compilePiece } from '../../src/core/piece/compile';
import { moveMiss, nextTransposeRound, outOfReach, roundKey, transposePage, TRANSPOSE_OPEN, type TransposeTune } from '../../src/core/transpose';
import { listPieceFolders } from '../../tools/piece/folder';

const tunes: TransposeTune[] = listPieceFolders('content/pieces').flatMap((id) => {
  const read = (file: string) => readFileSync(join('content/pieces', id, file), 'utf-8');
  const { chart, meta } = compilePiece({ abc: read('piece.abc'), meta: read('piece.meta.json') });
  return chart && meta?.status === 'approved' ? [{ chart, learned: false, level: chart.level }] : [];
});
/** The staff's room on a 1920 x 1080 screen. */
const VIEWPORT = { width: 1920, height: 850 };
const ROUNDS = 25;

/** The keys the judge wants, one by one, until the chart is done. */
function playThrough(judged: Chart, keys: readonly number[]): { verdicts: string[]; done: boolean } {
  const mode = new WaitMode(judged);
  const events = keys.flatMap((midi, i) => mode.handle({ kind: 'on', midi, velocity: 80, timeMs: i * 400, source: 'virtual' }));
  return { verdicts: events.flatMap((e) => (e.type === 'NoteJudged' ? [e.verdict] : [])), done: events.some((e) => e.type === 'PieceCompleted') };
}

describe('transposing over the shipped pieces', () => {
  it.each(TRANSPOSE_OPEN.map((s) => [s.id, s] as const))('ft_1_72.AC5 ft_1_72.AC8 step %s: a new student at any level gets rounds that lie on two lines, are played to the end by their own keys, and name every wrong key', (_id, step) => {
    for (const level of [1, 3, 6]) {
      let last: string | undefined;
      for (let i = 0; i < ROUNDS; i++) {
        const round = nextTransposeRound(tunes, { level, inHand: null, last }, step, `${level}-${i}`)!;
        const where = `${step.id} level ${level} round ${i}: ${round?.piece}`;
        expect(round, where).not.toBeNull();
        expect(roundKey(round), where).not.toBe(last);
        last = roundKey(round);
        const page = transposePage(round);
        expect(chartSchema.safeParse(page.chart).success, where).toBe(true);
        const { judged, shown } = gapCharts(page.chart, page.asked);
        const keys = page.asked.map((n) => page.chart.notes[n]!.midi);
        // one note at a time, in the order the screen counts them
        const ticks = page.asked.map((n) => page.chart.notes[n]!.tick);
        expect(ticks.every((t, k) => k === 0 || t > ticks[k - 1]!), where).toBe(true);
        expect(playThrough(judged, keys), where).toEqual({ verdicts: keys.map(() => 'correct'), done: true });
        const layout = layoutForSettings(shown, { viewport: VIEWPORT }, { lines: 'all', barsPerLine: 4 });
        expect([layout.fits, layout.systems.length], where).toEqual([true, 2]);
        const bands = reachBands(layout, page.chart, round.reach);
        const out = new Set(outOfReach(round.written.notes, round.reach).map((n) => page.chart.notes[n]!));
        expect(out.size, where).toBeGreaterThan(0);
        // the heads within reach stand in the band, and on the moved line all of them
        for (const n of layout.notes) {
          const band = bands[n.system]!, within = n.y > band.y && n.y < band.y + band.h;
          if (n.system === 1) expect(within, `${where}, note ${n.index}`).toBe(true);
          else if (!out.has(shown.notes[n.index]!)) expect(within, `${where}, note ${n.index}`).toBe(true);
        }
        for (const n of round.asked) for (const off of [-12, -4, -1, 1, 3, 12]) expect(moveMiss(round.written, round.moved, n, round.moved.notes[n]!.midi + off), where).not.toBeNull();
      }
    }
  }, 60_000);
});
