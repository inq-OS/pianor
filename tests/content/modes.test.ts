// The shipped pieces give sound rounds of turning a tune minor and major at every step the screen opens (ft_1_76 rules 2 to 5).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tunePieces } from '../../src/game/pieceList';
import { chartSchema } from '../../src/core/chart';
import { WaitMode } from '../../src/core/judge';
import { layoutForSettings } from '../../src/core/layout/staffSettings';
import { gapCharts } from '../../src/core/learn/gaps';
import { compilePiece } from '../../src/core/piece/compile';
import { MODE_STEPS, modeMiss, modePage, nextModeRound } from '../../src/core/mode';
import { roundKey, type TransposeTune } from '../../src/core/transpose';
import { MODE_COLOURS } from '../../src/core/variation';
import { listPieceFolders } from '../../tools/piece/folder';

const tunes: TransposeTune[] = listPieceFolders('content/pieces').flatMap((id) => {
  const read = (file: string) => readFileSync(join('content/pieces', id, file), 'utf-8');
  const { chart, meta } = compilePiece({ abc: read('piece.abc'), meta: read('piece.meta.json') });
  return chart && meta?.status === 'approved' && tunePieces([meta]).length > 0 ? [{ chart, learned: false, level: chart.level }] : [];
});
/** The staff's room on a 1920 x 1080 screen. */
const VIEWPORT = { width: 1920, height: 850 };

describe('turning the shipped pieces minor and major', () => {
  it.each(MODE_STEPS.map((s) => [s.id, s] as const))('ft_1_76.AC2 ft_1_76.AC5 step %s: rounds in either colour lie on the page and are played to the end by their own keys, each wrong key named', (_id, step) => {
    const pieces = new Set<string>();
    for (const to of [MODE_COLOURS.minor, MODE_COLOURS.major]) {
      let last: string | undefined;
      for (let i = 0; i < 25; i++) {
        const round = nextModeRound(tunes, { level: 1 + (i % 6), inHand: null, last }, step, to, `${to}-${i}`)!;
        const where = `${step.id} to ${to} round ${i}: ${round?.piece}`;
        expect(round, where).not.toBeNull();
        last = roundKey(round);
        pieces.add(round.piece);
        const page = modePage(round, step);
        expect(chartSchema.safeParse(page.chart).success, where).toBe(true);
        const { judged, shown } = gapCharts(page.chart, page.asked);
        const layout = layoutForSettings(shown, { viewport: VIEWPORT, aligned: true }, { lines: 'all', barsPerLine: 4 });
        expect([layout.fits, layout.systems.length], where).toEqual([true, step.answer === 'same' ? 1 : 2]);
        const mode = new WaitMode(judged);
        const events = judged.notes.flatMap((n, k) => mode.handle({ kind: 'on', midi: n.midi, velocity: 80, timeMs: k * 400, source: 'virtual' }));
        expect(events.some((e) => e.type === 'NoteJudged' && e.verdict === 'wrong'), where).toBe(false);
        expect(events.some((e) => e.type === 'PieceCompleted'), where).toBe(true);
        for (const n of round.asked) for (const off of [-12, -4, -1, 1, 3, 12]) expect(modeMiss(round, n, round.turned.notes[n]!.midi + off), where).not.toBeNull();
        for (const n of round.changed) if (round.asked.includes(n)) expect(modeMiss(round, n, round.written.notes[n]!.midi), where).toEqual({ miss: 'sign', alter: round.turned.notes[n]!.spelling.alter });
      }
    }
    // two approved pieces alone have a seventh in singing range and no third of the other colour (the TODO of ft_1_76)
    expect(pieces.size, [...pieces].join(' ')).toBeGreaterThanOrEqual(step.id === 'seventh' ? 2 : 3);
  }, 60_000);
});
