import type { PieceMeta } from '../chart/index.ts';

/** Where a piece stands in an old teaching book: the book's id, the number and, of a number cut in two, the part. */
export interface BookPlace {
  readonly book: string;
  readonly number: number;
  readonly part: number;
}

/** What a piece's meta says of its place in an old teaching book (ft_1_59 rule 7), or null: a corpus number and a piece of `content/pieces` out of a book both say it. */
export function bookPlace(meta: Pick<PieceMeta, 'generator'>): BookPlace | null {
  const { book, number, part } = meta.generator.params ?? {};
  return typeof book === 'string' && typeof number === 'number' ? { book, number, part: typeof part === 'number' ? part : 1 } : null;
}
