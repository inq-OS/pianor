import { describe, expect, it } from 'vitest';
import { bookTitleKey, chapterKey, chaptersOf, numberSpreads, remarkKey } from '../core/books/originalBook';
import { isStringKey, strings } from '../core/text/strings';
import { stringsEt } from '../core/text/strings.et';
import { ORIGINAL_BOOKS } from './originalBooks';

describe('the old books on the stack', () => {
  it.each(ORIGINAL_BOOKS.map((book) => [book.id, book] as const))('ft_1_59.AC9: %s has every number of its print once, and every word of it has a string', (_, book) => {
    expect(numberSpreads(book).flatMap((s) => [...s.left, ...s.right])).toEqual(Array.from({ length: book.numbers }, (_n, i) => i + 1));
    const keys = [bookTitleKey(book.id), ...chaptersOf(book).flatMap((c) => (c.id === null ? [] : [chapterKey(book.id, c.id)])), ...book.remarks.map((r) => remarkKey(book.id, r.id))];
    expect(keys.filter((k) => !isStringKey(k))).toEqual([]);
  });
});

it("ft_1_59.AC19 a remark's line is short enough to stand on the open pages in one line, in both languages", () => {
  const long = ORIGINAL_BOOKS.flatMap((book) => book.remarks.map((r) => remarkKey(book.id, r.id) as keyof typeof strings)).flatMap((key) => [strings[key], stringsEt[key]]).filter((line) => line.length > 52);
  expect(long).toEqual([]);
});
