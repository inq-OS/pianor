/**
 * The shelf of songs (ft_1_61 rule 13): the student picks a card by its colour, with a key of the piano. Six cards take
 * the keys C to A, the last page ends with the endless mix, and the B turns the page. One press lifts a card and plays its
 * beginning, the same colour again opens it, so a child who only tries the keys opens nothing by chance. Pure.
 */
import { LETTERS, whiteKeyLetter, type Letter } from './colours';

/** The cards of a page, each on its key; the B turns to the next page. */
export const SHELF_KEYS: readonly Letter[] = LETTERS.slice(0, 6);
export const SHELF_TURN: Letter = 'B';

/**
 * `AX-3 provisional:` a lifted card waits this long for its second press; keys this close together (a palm) pick nothing, nor
 * does a key in the first moment of the screen (the one that ended the song before), nor the same key again at once (struck
 * twice, not chosen). Read at call time.
 */
export const SHELF_RULES: { againFromMs: number; againWithinMs: number; palmMs: number; settleMs: number } = { againFromMs: 600, againWithinMs: 8000, palmMs: 150, settleMs: 1000 };

/** The cards cut into pages of six, in order. */
export function shelfPages<T>(cards: readonly T[]): T[][] {
  const per = SHELF_KEYS.length;
  return Array.from({ length: Math.max(1, Math.ceil(cards.length / per)) }, (_, p) => cards.slice(p * per, (p + 1) * per));
}

export interface Shelf {
  readonly page: number;
  /** The key lifted last (a card's, or the turning one) and when; null when none. */
  readonly lifted: { readonly letter: Letter; readonly atMs: number } | null;
  readonly lastPressMs: number | null;
}
export const SHELF_START: Shelf = { page: 0, lifted: null, lastPressMs: null };

/** `wait`: the lifted card's key struck again too soon; the card stays up and its beginning plays on. */
export type ShelfAsk = { readonly kind: 'none' } | { readonly kind: 'wait' } | { readonly kind: 'lift'; readonly card: number | null } | { readonly kind: 'open'; readonly card: number } | { readonly kind: 'turn' };

/** A key pressed on the shelf, `counts` the cards of each page: what it asks for. */
export function pressShelf(shelf: Shelf, midi: number, nowMs: number, counts: readonly number[]): { shelf: Shelf; ask: ShelfAsk } {
  const palm = shelf.lastPressMs !== null && nowMs - shelf.lastPressMs < SHELF_RULES.palmMs;
  const letter = whiteKeyLetter(midi);
  const seen = { ...shelf, lastPressMs: nowMs };
  if (palm) return { shelf: { ...seen, lifted: null }, ask: { kind: 'none' } };
  const turns = letter === SHELF_TURN && counts.length > 1;
  const card = letter === null ? -1 : SHELF_KEYS.indexOf(letter);
  if (letter === null || (!turns && (card < 0 || card >= (counts[shelf.page] ?? 0)))) return { shelf: seen, ask: { kind: 'none' } };
  const again = shelf.lifted?.letter === letter && nowMs - shelf.lifted.atMs <= SHELF_RULES.againWithinMs;
  if (again && nowMs - shelf.lifted.atMs < SHELF_RULES.againFromMs) return { shelf: seen, ask: { kind: 'wait' } };
  if (!again) return { shelf: { ...seen, lifted: { letter, atMs: nowMs } }, ask: { kind: 'lift', card: turns ? null : card } };
  if (turns) return { shelf: { page: (shelf.page + 1) % counts.length, lifted: null, lastPressMs: nowMs }, ask: { kind: 'turn' } };
  return { shelf: { ...seen, lifted: null }, ask: { kind: 'open', card } };
}

/** The key lifted now, or null once it has waited too long. */
export const liftedKey = (shelf: Shelf, nowMs: number): Letter | null => (shelf.lifted && nowMs - shelf.lifted.atMs <= SHELF_RULES.againWithinMs ? shelf.lifted.letter : null);
