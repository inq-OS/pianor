import type { Chart, PieceMeta } from '../../src/core/chart/index.ts';
import { fitToKeyboard, namedMoves, type KeyboardFit } from '../../src/core/import/keyboardFit.ts';

/** A corpus number on the 61 keys as the game plays it: by the moves its meta names (`moves`, ft_1_59 rule 2), or else the weighed ones. Everything that measures the numbers fits them here. */
export function fittedNumber(chart: Chart, meta: Pick<PieceMeta, 'generator'> | null | undefined): { ok: true; fit: KeyboardFit } | { ok: false; reason: string } {
  const moves = meta?.generator.params?.['moves'];
  const named = typeof moves === 'string' ? namedMoves(chart, moves) : undefined;
  return named && !named.ok ? { ok: false, reason: `moves: ${named.reason}` } : { ok: true, fit: fitToKeyboard(chart, named?.moves) };
}

/** The same for a tool that only measures: a number whose moves do not fit its notes is null, as the game refuses it. */
export const fittedChart = (chart: Chart, meta: Pick<PieceMeta, 'generator'> | null | undefined): Chart | null => {
  const made = fittedNumber(chart, meta);
  return made.ok ? made.fit.chart : null;
};
