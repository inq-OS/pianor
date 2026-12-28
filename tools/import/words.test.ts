// Covers core_09.AC88, core_09.AC89: the piece of the browser tests with every kind of word comes back from ABC the same.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { chartToAbc } from '../../src/core/import/toAbc';
import { compilePiece } from '../../src/core/piece/compile';

it('core_09.AC88 the word sampler written back as ABC keeps its words and its tempo', () => {
  const [abc, meta] = ['piece.abc', 'piece.meta.json'].map((f) => readFileSync(`tests/fixtures/e2e/pieces/word-sampler/${f}`, 'utf8')) as [string, string];
  const { chart } = compilePiece({ abc, meta });
  const written = chartToAbc(chart!);
  if (!written.ok) throw new Error(written.reason);
  expect(written.warnings).toEqual([]);
  const again = compilePiece({ abc: written.abc, meta }).chart!;
  expect(again.tempoMap).toEqual(chart!.tempoMap);
  expect(again.directions).toEqual(chart!.directions);
});
