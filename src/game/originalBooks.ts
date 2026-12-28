import beyerOp101 from '../../content/books/beyer-op101.json';
import burgmullerOp100 from '../../content/books/burgmuller-op100.json';
import czernyOp599 from '../../content/books/czerny-op599.json';
import duvernoyOp176 from '../../content/books/duvernoy-op176.json';
import gurlittOp82 from '../../content/books/gurlitt-op82.json';
import lemoineOp37 from '../../content/books/lemoine-op37.json';
import { loadOriginalBook, type OriginalBook } from '../core/books/originalBook';

/** The old teaching books on the stack by the room's door (ft_1_59 rule 8), the one with the easiest start on top: those the game has at least half the numbers of. */
export const ORIGINAL_BOOKS: readonly OriginalBook[] = [beyerOp101, gurlittOp82, czernyOp599, duvernoyOp176, lemoineOp37, burgmullerOp100].map(loadOriginalBook);

export const originalBook = (id: string): OriginalBook | undefined => ORIGINAL_BOOKS.find((b) => b.id === id);
