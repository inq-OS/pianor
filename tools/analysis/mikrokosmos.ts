/**
 * The private graded collection of program-difficulty section 2 (the Mikrokosmos-difficulty set, zenodo.org/records/6092709)
 * read into our neutral manifest. Its folder holds `metadata/bartok_mikrokosmos.json` (the composer's number of each piece,
 * its place in an order that runs through six books) and `musicxml/<number>.xml`. The files are free to use, but the
 * music is still in copyright in some countries: the folder lives in the gitignored `private/` only, and nothing fitted on
 * it is committed (core_08 rule 13).
 */
import type { Manifest } from './labelledSet';

export const MIKROKOSMOS_LICENCE = 'CC BY 4.0 files of music still in copyright in some countries (private use only)';

/** The composer's six books: the last number of each. */
const BOOK_ENDS = [36, 66, 96, 121, 139, 153];

/** The book (1 to 6) a piece is in, by its number. */
export function mikrokosmosBook(piece: number): string {
  const i = BOOK_ENDS.findIndex((end) => piece <= end);
  return String(i < 0 ? BOOK_ENDS.length : i + 1);
}

export interface MikrokosmosResult {
  manifest: Manifest;
  /** Pieces with a number but no score file (the four-hand pieces are left out of the set). */
  skipped: { id: string; reason: string }[];
}

/** The manifest from the set's order file and the names of the files in its `musicxml` folder. */
export function mikrokosmosManifest(order: Record<string, number>, scoreFiles: readonly string[]): MikrokosmosResult {
  const present = new Set(scoreFiles);
  const items: Manifest['items'] = [];
  const skipped: MikrokosmosResult['skipped'] = [];
  for (const [id, label] of Object.entries(order).sort(([, a], [, b]) => a - b)) {
    if (!present.has(`${id}.xml`)) {
      skipped.push({ id, reason: 'no score file' });
      continue;
    }
    items.push({ id, group: 'Bartok', book: mikrokosmosBook(Number(id)), label, files: [`musicxml/${id}.xml`] });
  }
  return {
    manifest: {
      schemaVersion: 1,
      name: 'Mikrokosmos-difficulty (private)',
      licence: MIKROKOSMOS_LICENCE,
      publishable: false,
      label: { name: "composer's number", min: 1, max: 153 },
      order: 'across-books',
      items,
    },
    skipped,
  };
}
