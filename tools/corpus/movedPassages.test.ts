// Covers ft_1_59.AC1 on the printed numbers that showed each rule: which strikes of a hand the game moves an octave.
import { describe, expect, it } from 'vitest';
import { fitToKeyboard } from '../../src/core/import/keyboardFit';
import { loadLevelsFile } from '../piece/levels';
import { corpusLevels, listCorpus, readCorpusPiece } from './corpus';

const levels = corpusLevels(loadLevelsFile('content/curriculum/levels.json').levels), places = listCorpus('content/corpus');

/** The first and last place of each moved passage of a hand, as `bar+beat` (bars count from 1, beats from 0). */
function moved(folder: string, track: string): string[] {
  const chart = readCorpusPiece(places.find((p) => p.folder === folder)!, levels).chart!, fitted = fitToKeyboard(chart).chart;
  const top = (c: typeof chart, tick: number) => Math.max(...c.notes.filter((n) => n.track === track && n.tick === tick).map((n) => n.midi));
  const ticks = [...new Set(chart.notes.filter((n) => n.track === track).map((n) => n.tick))].sort((a, b) => a - b);
  const by = ticks.map((t) => top(fitted, t) - top(chart, t));
  const name = (tick: number) => {
    const bar = chart.bars.filter((b) => b.startTick <= tick).length - 1;
    return `${bar + 1}+${(tick - chart.bars[bar]!.startTick) / chart.ppq}`;
  };
  const runs: { by: number; from: string; to: string }[] = [];
  ticks.forEach((t, i) => {
    if (i > 0 && by[i] === by[i - 1]) runs.at(-1)!.to = name(t);
    else runs.push({ by: by[i]!, from: name(t), to: name(t) });
  });
  return runs.filter((r) => r.by !== 0).map((r) => `${r.from}..${r.to}`);
}

describe('passages of printed numbers moved onto the 61 keys (ft_1_59 rule 2)', () => {
  it('ft_1_59.AC1 a grace takes its falling line along (Czerny Op. 599 No. 81)', () => {
    expect(moved('czerny-op599-81', 'rh')).toEqual(['6+1..7+1']);
  });

  it('ft_1_59.AC1 the left hand makes room for a passage that would end on the key it strikes next (Czerny Op. 599 No. 55)', () => {
    expect(moved('czerny-op599-55', 'lh')).toEqual(['5+0..7+1.5']);
  });

  it('ft_1_59.AC1 the left hand moves from a bar line where it need not leap, whole bars with their bass, and the run above stays whole (Czerny Op. 599 No. 66)', () => {
    expect(moved('czerny-op599-66', 'lh')).toEqual(['7+0..8+0']);
    expect(moved('czerny-op599-66', 'rh')).toEqual(['5+0..8+2']);
  });

  it('ft_1_59.AC1 a full chord may take up the run before it (Gurlitt Op. 82 No. 75)', () => {
    expect(moved('gurlitt-op82-75', 'rh')).toEqual(['7+1..9+0']);
  });
});
