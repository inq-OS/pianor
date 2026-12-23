// The shipped pieces give transposing sound rounds at every step the screen opens (ft_1_72 rules 2 to 5).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tunePieces } from '../../src/game/pieceList';
import { chartSchema, type Chart } from '../../src/core/chart';
import { WaitMode } from '../../src/core/judge';
import { reachBands } from '../../src/core/layout/reachBand';
import { layoutForSettings } from '../../src/core/layout/staffSettings';
import { gapCharts } from '../../src/core/learn/gaps';
import { compilePiece } from '../../src/core/piece/compile';
import { melodyOf } from '../../src/core/phrases';
import { firstAsked, missedIn, nextTransposeRound, outOfReach, roundKey, startedAt, transposePage, TRANSPOSE_STEPS, type ChosenRound, type TransposeTune } from '../../src/core/transpose';
import { listPieceFolders } from '../../tools/piece/folder';

const tunes: TransposeTune[] = listPieceFolders('content/pieces').flatMap((id) => {
  const read = (file: string) => readFileSync(join('content/pieces', id, file), 'utf-8');
  const { chart, meta } = compilePiece({ abc: read('piece.abc'), meta: read('piece.meta.json') });
  return chart && meta?.status === 'approved' && tunePieces([meta]).length > 0 ? [{ chart, learned: false, level: chart.level }] : [];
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

/** The page lies on two lines, some of the written melody outside the band and all of the moved one inside. */
function checkPage(round: ChosenRound, where: string): { page: ReturnType<typeof transposePage>; judged: Chart } {
  const page = transposePage(round);
  expect(chartSchema.safeParse(page.chart).success, where).toBe(true);
  const { judged, shown } = gapCharts(page.chart, page.asked);
  const layout = layoutForSettings(shown, { viewport: VIEWPORT }, { lines: 'all', barsPerLine: 4 });
  expect([layout.fits, layout.systems.length], where).toEqual([true, 2]);
  const bands = reachBands(layout, page.chart, round.reach), melody = melodyOf(round.written);
  const out = new Set(outOfReach(round.written.notes, round.reach).filter((n) => round.written.notes[n]!.track === melody).map((n) => page.chart.notes[n]!));
  expect(out.size, where).toBeGreaterThan(0);
  // the melody's heads within reach stand in the band, and on the moved line all of them
  for (const n of layout.notes) {
    const note = shown.notes[n.index]!, band = bands[n.system]!;
    if (note.track !== melody || out.has(note)) continue;
    expect(n.y > band.y && n.y < band.y + band.h, `${where}, note ${n.index}`).toBe(true);
  }
  return { page, judged };
}

/** A round whose start stands is played to its end by its own keys, and every wrong key is named. */
function checkRound(round: ChosenRound, where: string): void {
  const { page, judged } = checkPage(round, where);
  // the notes in their order in time, two hands' at once; one key stands for both where they meet on it
  const ticks = page.asked.map((n) => page.chart.notes[n]!.tick);
  expect(ticks.every((t, k) => k === 0 || t >= ticks[k - 1]!), where).toBe(true);
  const keys = page.asked.filter((n, k) => !page.asked.slice(0, k).some((o) => ticks[page.asked.indexOf(o)] === ticks[k] && page.chart.notes[o]!.midi === page.chart.notes[n]!.midi)).map((n) => page.chart.notes[n]!.midi);
  expect(playThrough(judged, keys), where).toEqual({ verdicts: keys.map(() => 'correct'), done: true });
  for (const n of round.asked) for (const off of [-12, -4, -1, 1, 3, 12]) expect(missedIn(round, n, round.moved.notes[n]!.midi + off), where).not.toBeNull();
}

describe('transposing over the shipped pieces', () => {
  it.each(TRANSPOSE_STEPS.map((s) => [s.id, s] as const))('ft_1_72.AC5 ft_1_72.AC8 ft_1_72.AC9 step %s: a new student at any level gets rounds that lie on two lines, are played to the end by their own keys, and name every wrong key', (_id, step) => {
    for (const level of [1, 3, 6]) {
      let last: string | undefined;
      for (let i = 0; i < ROUNDS; i++) {
        const round = nextTransposeRound(tunes, { level, inHand: null, last }, step, `${level}-${i}`)!;
        const where = `${step.id} level ${level} round ${i}: ${round?.piece}`;
        expect(round, where).not.toBeNull();
        expect(roundKey(round), where).not.toBe(last);
        last = roundKey(round);
        if (step.start === 'given') {
          expect(round.starts, where).toEqual([]);
          checkRound(round, where);
          continue;
        }
        // while the start is open the page stands, and any of the starts leads to a sound round
        expect(round.starts.length, where).toBeGreaterThan(0);
        checkPage(round, where);
        for (const start of round.starts) {
          for (const first of firstAsked(round)) {
            const started = startedAt(round, start.moved.notes[first]!.midi);
            expect(started, where).not.toBeNull();
            checkRound(started!, `${where}, ${start.home.semitones} away`);
          }
        }
        // a key that starts neither hand has its name
        for (const off of [-13, -1, 13]) {
          for (const first of firstAsked(round)) {
            const key = round.moved.notes[first]!.midi + off;
            if (startedAt(round, key) === null) expect(missedIn(round, first, key), where).not.toBeNull();
          }
        }
      }
    }
  }, 60_000);
});
