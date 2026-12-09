// Covers core_08.AC16.
import { describe, expect, it } from 'vitest';
import { MIKROKOSMOS_LICENCE, mikrokosmosBook, mikrokosmosManifest } from './mikrokosmos';

describe('the private graded collection read into our manifest (core_08.AC16)', () => {
  it('core_08.AC16 puts each piece in its book by its number', () => {
    expect([1, 36, 37, 66, 67, 96, 97, 121, 122, 139, 140, 153].map(mikrokosmosBook)).toEqual(['1', '1', '2', '2', '3', '3', '4', '4', '5', '5', '6', '6']);
  });

  it('core_08.AC16 labels each piece by its place in the order, which runs across the books, and leaves out pieces with no score', () => {
    const { manifest, skipped } = mikrokosmosManifest({ 1: 1, 2: 2, 40: 40, 99: 99 }, ['1.xml', '2.xml', '40.xml']);
    expect(manifest.items).toEqual([
      { id: '1', group: 'Bartok', book: '1', label: 1, files: ['musicxml/1.xml'] },
      { id: '2', group: 'Bartok', book: '1', label: 2, files: ['musicxml/2.xml'] },
      { id: '40', group: 'Bartok', book: '2', label: 40, files: ['musicxml/40.xml'] },
    ]);
    expect(manifest).toMatchObject({ order: 'across-books', publishable: false, licence: MIKROKOSMOS_LICENCE });
    expect(skipped).toEqual([{ id: '99', reason: 'no score file' }]);
  });
});
