/**
 * An old teaching book as the student opens it (ft_1_59 rules 1, 9 and 10): its title page with the chapters, then its
 * numbers in print order, each chapter from a new spread. Pure: no DOM, no engine.
 */
import { z } from 'zod';
import { stretch } from '../difficulty';
import type { SemitoneMove } from './semitone.ts';

/** So many numbers stand on a page. */
export const NUMBERS_A_PAGE = 5;

const originalBookSchema = z.object({
  schemaVersion: z.literal(1),
  /** The book's folder in `content/corpus`, as the numbers' metas name it. */
  id: z.string().min(1),
  composer: z.string().min(1),
  opus: z.string().min(1),
  /** How many numbers the print has. */
  numbers: z.number().int().positive(),
  /** The chapters in print order, each up to the next one's first number. Their names are string keys (`chapterKey`). A book without them goes by tens (`chaptersOf`). */
  chapters: z.array(z.object({ id: z.string().min(1), from: z.number().int().positive() })).min(1).exactOptional(),
  /**
   * The numbers with a remark of the book's own; the remark is a string key (`remarkKey`). `moves`: it asks for the number so many
   * semitones away, `sameFingers` with its fingers as they are, and of every number up to `to`.
   */
  remarks: z.array(z.object({
    number: z.number().int().positive(), id: z.string().min(1),
    moves: z.array(z.union([z.literal(1), z.literal(-1)])).min(1).exactOptional(), sameFingers: z.literal(true).exactOptional(), to: z.number().int().positive().exactOptional(),
  })),
});

export type OriginalBook = z.infer<typeof originalBookSchema>;

/** A chapter with the numbers it runs over. */
export interface Chapter {
  /** Null of ten numbers of a book without chapters: it has no name but its numbers. */
  readonly id: string | null;
  readonly from: number;
  readonly to: number;
}

/** Validates a book: its shape, the chapters from number 1 on in rising order inside the book, and a remark only on a number it has, once. */
export function loadOriginalBook(json: unknown): OriginalBook {
  const book = originalBookSchema.parse(json);
  const chapters = book.chapters ?? [], starts = chapters.map((c) => c.from);
  if (starts.length > 0 && starts[0] !== 1) throw new Error(`${book.id}: the first chapter starts at number ${starts[0]}, not 1`);
  starts.forEach((from, i) => {
    if (from > book.numbers || from <= (starts[i - 1] ?? 0)) throw new Error(`${book.id}: chapter ${chapters[i]!.id} starts at number ${from}, out of order or past the book`);
  });
  if (new Set(chapters.map((c) => c.id)).size < starts.length) throw new Error(`${book.id}: two chapters have one id`);
  const remarked = book.remarks.map((r) => r.number);
  if (new Set(remarked).size < remarked.length || remarked.some((n) => n > book.numbers)) throw new Error(`${book.id}: a remark stands on a number twice or past the book`);
  return book;
}

/** The ways the book asks for a number again, a semitone higher or lower, and whether with the same fingers (ft_1_59 rule 10); null where it does not. */
export function movesOf({ remarks }: OriginalBook, number: number): { readonly by: readonly SemitoneMove[]; readonly fingers: boolean } | null {
  const asked = remarks.find((r) => r.moves && r.number <= number && number <= (r.to ?? r.number));
  return asked?.moves ? { by: asked.moves, fingers: asked.sameFingers === true } : null;
}

/** The book's chapters, or two pages of numbers at a time where its print names none. */
export function chaptersOf({ chapters, numbers }: OriginalBook): Chapter[] {
  const tens = 2 * NUMBERS_A_PAGE;
  const starts = chapters ?? Array.from({ length: Math.ceil(numbers / tens) }, (_, i) => ({ id: null, from: i * tens + 1 }));
  return starts.map(({ id, from }, i) => ({ id, from, to: (starts[i + 1]?.from ?? numbers + 1) - 1 }));
}

/** The string keys of a book's words. */
export const bookTitleKey = (book: string): string => `book.${book}.title`;
export const bookSubtitleKey = (book: string): string => `book.${book}.subtitle`;
export const chapterKey = (book: string, chapter: string): string => `book.${book}.chapter.${chapter}`;
export const remarkKey = (book: string, remark: string): string => `book.${book}.remark.${remark}`;

/**
 * The book the stack in the room opens: the one read last in this visit, else the one the piece in hand is from, else the first
 * the student has learned in, else the top one. `books` are in the stack's order. AX-3 provisional.
 */
export function bookToOpen(books: readonly { readonly id: string; readonly inHand: boolean; readonly learned: number }[], last?: string): string | undefined {
  return (books.find((b) => b.id === last) ?? books.find((b) => b.inHand) ?? books.find((b) => b.learned > 0) ?? books[0])?.id;
}

/** Of a number's parts, by whether each is learned and how often it was played whole, the one its row opens: the first not learned, else the one played least. */
export function partToOpen(parts: readonly { readonly learned: boolean; readonly plays: number }[]): number {
  const next = parts.findIndex((p) => !p.learned);
  return next >= 0 ? next : parts.reduce((least, p, i) => (p.plays < parts[least]!.plays ? i : least), 0);
}

/** Two facing pages of numbers: the chapter they belong to and the numbers down each page. */
export interface NumberSpread {
  readonly chapter: Chapter;
  /** The chapter begins here, so its heading does too. */
  readonly begins: boolean;
  readonly left: readonly number[];
  readonly right: readonly number[];
}

/** The book's spreads after the title page: every chapter from a new one, `NUMBERS_A_PAGE` numbers to a page. */
export function numberSpreads(book: OriginalBook): NumberSpread[] {
  return chaptersOf(book).flatMap((chapter) => {
    const numbers = Array.from({ length: chapter.to - chapter.from + 1 }, (_, i) => chapter.from + i);
    const spreads: NumberSpread[] = [];
    for (let i = 0; i < numbers.length; i += 2 * NUMBERS_A_PAGE) {
      spreads.push({ chapter, begins: i === 0, left: numbers.slice(i, i + NUMBERS_A_PAGE), right: numbers.slice(i + NUMBERS_A_PAGE, i + 2 * NUMBERS_A_PAGE) });
    }
    return spreads;
  });
}

/** The spread a number stands on, counted with the title page as 0; the title page for a number the book has not. */
export function spreadOf(book: OriginalBook, number: number): number {
  return 1 + numberSpreads(book).findIndex((s) => s.left.includes(number) || s.right.includes(number));
}

/** A number the game has, for `nextNumber`: what it asks on each ladder and whether the student learned it. */
export interface HeldNumber {
  readonly number: number;
  readonly demand: Readonly<Record<string, number>>;
  readonly learned: boolean;
}

/**
 * The number marked next (ft_1_59 rule 1): the first in print order not learned that is at most one level above the student on
 * one ladder. When every one left is further away, the first not learned: the book's own order is the next best guide. Null
 * when all are learned. It locks nothing. AX-3 provisional: one level on one ladder.
 */
export function nextNumber(held: readonly HeldNumber[], levels: Readonly<Record<string, number>>): number | null {
  const left = held.filter((h) => !h.learned).sort((a, b) => a.number - b.number);
  const near = left.find((h) => stretch(h.demand, levels).reduce((sum, s) => sum + s.by, 0) <= 1);
  return (near ?? left[0])?.number ?? null;
}
