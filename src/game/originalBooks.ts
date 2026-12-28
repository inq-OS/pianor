import czernyOp599 from '../../content/books/czerny-op599.json';
import gurlittOp82 from '../../content/books/gurlitt-op82.json';
import { loadOriginalBook, type OriginalBook } from '../core/books/originalBook';

/** The old teaching books on the stack by the room's door (ft_1_59 rule 8), the first on top. */
export const ORIGINAL_BOOKS: readonly OriginalBook[] = [czernyOp599, gurlittOp82].map(loadOriginalBook);

export const originalBook = (id: string): OriginalBook | undefined => ORIGINAL_BOOKS.find((b) => b.id === id);
