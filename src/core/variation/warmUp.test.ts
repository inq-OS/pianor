// Covers core_19.AC8 (the warm-up's choice, slice 2) and AC9 (recipes, rule 4).
import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart';
import { pairsForPlay } from '../phrases';
import { compilePiece } from '../piece/compile';
import { parseRecipe, rebuild, variation, warmUpFor, type VariationRecipe } from './index';

const meta = JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
function chartOf(abc: string): Chart {
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:C\n${abc}`, meta });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
}
const bookOf = (...pieces: [string, string][]) =>
  pieces.flatMap(([id, abc]) => {
    const chart = chartOf(abc);
    return pairsForPlay(chart, id).map((pair) => ({ pair, chart }));
  });
const BOOK = bookOf(['one', 'C D C E | D4 | E D E C | C4 |]'], ['two', 'E D E G | D4 | E F E D | C4 |]'], ['three', 'G F G E | D4 | E D E F | C4 |]']);

describe('the warm-up (core_19 slice 2, ft_1_52 rule 4)', () => {
  it('core_19.AC8 takes a book pair whole, changed by the concept change, with the answer to echo and its recipe', () => {
    expect(BOOK.length).toBeGreaterThan(1);
    const warmUp = warmUpFor('octave', BOOK, 'day-1');
    if (!warmUp) throw new Error('no warm-up');
    expect(warmUp.plain.bars).toEqual({ from: warmUp.pair.question.bars.from, to: warmUp.pair.answer.bars.to });
    expect(warmUp.changed.bars).toEqual(warmUp.plain.bars);
    expect(warmUp.echo).toEqual(warmUp.pair.answer.bars);
    expect(warmUp.derivation.change.kind).toBe('octave');
    expect(warmUp.recipe).toMatchObject({ schemaVersion: 1, piece: warmUp.pair.piece, bars: warmUp.plain.bars, change: warmUp.derivation.change, seed: 'day-1' });
  });

  it('core_19.AC8 gives the same warm-up for the same book and seed, and draws among the pairs by seed', () => {
    expect(warmUpFor('widen', BOOK, 'day-1')).toEqual(warmUpFor('widen', BOOK, 'day-1'));
    const pieces = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((s) => warmUpFor('octave', BOOK, s)?.pair.piece));
    expect(pieces.size).toBeGreaterThan(1);
  });

  it('core_19.AC8 passes over a pair its change cannot take, and gives none when no pair can', () => {
    // high pairs: an octave up leaves the keyboard's top, an octave down still reads
    const high = bookOf(['high', "c' d' c' e' | d'4 | e' d' e' c' | c'4 |]"]);
    expect(warmUpFor('octave', high, 's')?.derivation.change.arg).toBe(-1);
    expect(warmUpFor('octave', high, 's', { limits: { range: { low: 80, high: 96 } } })).toBeNull();
    expect(warmUpFor('widen', [], 's')).toBeNull();
  });
});

describe('recipes (core_19 rule 4)', () => {
  it('core_19.AC9 rebuilds a variation from its recipe alone, the same as when it was made', () => {
    const warmUp = warmUpFor('widen', BOOK, 'day-2');
    if (!warmUp) throw new Error('no warm-up');
    const chart = BOOK.find((b) => b.pair.piece === warmUp.recipe.piece)!.chart;
    const again = rebuild(warmUp.recipe, chart);
    expect(again).toEqual(variation(warmUp.recipe.change, { chart, bars: warmUp.recipe.bars }, warmUp.recipe.seed));
    expect(again.ok && again.phrase).toEqual(warmUp.changed);
  });

  it('core_19.AC9 reads a saved recipe back, and refuses one of an unknown version or change', () => {
    const recipe: VariationRecipe = { schemaVersion: 1, piece: 'one', bars: { from: 0, to: 3 }, change: { kind: 'octave', arg: 1 }, seed: 's' };
    expect(parseRecipe(JSON.parse(JSON.stringify(recipe)))).toEqual({ ok: true, recipe });
    expect(parseRecipe({ ...recipe, change: { kind: 'widen', arg: 4, hand: 'LH' } })).toMatchObject({ ok: true, recipe: { change: { kind: 'widen', arg: 4, hand: 'LH' } } });
    expect(parseRecipe({ ...recipe, schemaVersion: 2 })).toMatchObject({ ok: false });
    expect(parseRecipe({ ...recipe, change: { kind: 'mirror', arg: 1 } })).toMatchObject({ ok: false });
    expect(parseRecipe({ ...recipe, bars: { from: 3, to: 1 } })).toMatchObject({ ok: false, error: expect.stringContaining('bars run forward') });
  });
});
