// Covers ft_1_64.AC4: every step of the Pulse stage of every bundled piece can be won.
import { describe, expect, it } from 'vitest';
import { heardMs, sliceChart, type Chart } from '../chart';
import { unrollRepeats } from '../chart/repeats';
import { buildSteps } from '../judge/steps';
import { WaitMode } from '../judge/wait';
import { compilePiece } from '../piece/compile';
import { pulsePlan, pulseRun } from './pulse';

const abcs = import.meta.glob<string>('../../../content/pieces/*/piece.abc', { eager: true, query: '?raw', import: 'default' });
const metas = import.meta.glob<string>('../../../content/pieces/*/piece.meta.json', { eager: true, query: '?raw', import: 'default' });

/** A run of `chart` with every key right and exactly on the written beat. */
function evenRun(chart: Chart) {
  const mode = new WaitMode(chart);
  const events = buildSteps(chart).flatMap((step) => step.noteIndices.flatMap((n) => mode.handle({ kind: 'on', midi: chart.notes[n]!.midi, velocity: 80, timeMs: 1000 + heardMs(chart, step.tick), source: 'test' })));
  return pulseRun(chart, events, null);
}

describe('the Pulse stage on the bundled pieces', () => {
  it('ft_1_64.AC4 every step of every piece counts when it is played right and even', () => {
    const lost = Object.entries(abcs).flatMap(([path, abc]) => {
      const piece = compilePiece({ abc, meta: metas[path.replace('piece.abc', 'piece.meta.json')]! }).chart!;
      return pulsePlan(piece).filter((s) => !evenRun(unrollRepeats(sliceChart(piece, s.firstBar, s.lastBar)).chart).counts).map((s) => `${path.split('/').at(-2)} ${s.kind} bars ${s.firstBar + 1} to ${s.lastBar + 1}`);
    });
    expect(lost).toEqual([]);
  });
});
