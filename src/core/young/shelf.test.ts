// Covers ft_1_61.AC16 (the shelf of songs, picked by colour from the piano).
import { describe, expect, it } from 'vitest';
import { liftedKey, pressShelf, shelfPages, SHELF_RULES, SHELF_START } from './shelf';

const counts = [6, 3];

describe('the shelf of songs (ft_1_61)', () => {
  it('ft_1_61.AC16 six cards a page', () => {
    expect(shelfPages([1, 2, 3, 4, 5, 6, 7])).toEqual([[1, 2, 3, 4, 5, 6], [7]]);
    expect(shelfPages([])).toEqual([[]]);
  });

  it('ft_1_61.AC16 a first press lifts the card of its colour, in any octave; the same colour again opens it', () => {
    const first = pressShelf(SHELF_START, 62, 1000, counts);
    expect(first.ask).toEqual({ kind: 'lift', card: 1 });
    expect(liftedKey(first.shelf, 2000)).toBe('D');
    expect(pressShelf(first.shelf, 74, 2000, counts).ask).toEqual({ kind: 'open', card: 1 });
  });

  it('ft_1_61.AC16 the same key struck twice at once only lifts: the second press counts a moment later', () => {
    const first = pressShelf(SHELF_START, 62, 1000, counts).shelf;
    const twice = pressShelf(first, 62, 1000 + SHELF_RULES.againFromMs - 1, counts);
    expect(twice).toMatchObject({ ask: { kind: 'none' }, shelf: { lifted: { letter: 'D' } } });
    expect(pressShelf(twice.shelf, 62, 1000 + SHELF_RULES.againFromMs + 200, counts).ask.kind).toBe('open');
  });

  it('ft_1_61.AC16 another colour lifts another card, and a card left waiting lies down', () => {
    const first = pressShelf(SHELF_START, 62, 1000, counts).shelf;
    expect(pressShelf(first, 60, 2000, counts).ask).toEqual({ kind: 'lift', card: 0 });
    const late = 1000 + SHELF_RULES.againWithinMs + 1;
    expect(liftedKey(first, late)).toBeNull();
    expect(pressShelf(first, 62, late, counts).ask).toEqual({ kind: 'lift', card: 1 });
  });

  it('ft_1_61.AC16 keys pressed together pick nothing, nor does a black key or one with no card', () => {
    const first = pressShelf(SHELF_START, 62, 1000, counts).shelf;
    const palm = pressShelf(first, 62, 1000 + SHELF_RULES.palmMs - 1, counts);
    expect(palm).toMatchObject({ ask: { kind: 'none' }, shelf: { lifted: null } });
    expect(pressShelf(SHELF_START, 61, 1000, counts).ask.kind).toBe('none');
    expect(pressShelf({ ...SHELF_START, page: 1 }, 65, 1000, counts).ask.kind).toBe('none');
  });

  it('ft_1_61.AC16 the B turns the page on its second press, round to the first; with one page it does nothing', () => {
    const lift = pressShelf(SHELF_START, 71, 1000, counts);
    expect(lift.ask).toEqual({ kind: 'lift', card: null });
    const turned = pressShelf(lift.shelf, 71, 2000, counts);
    expect(turned).toMatchObject({ ask: { kind: 'turn' }, shelf: { page: 1, lifted: null } });
    expect(pressShelf(pressShelf(turned.shelf, 71, 3000, counts).shelf, 71, 4000, counts).shelf.page).toBe(0);
    expect(pressShelf(SHELF_START, 71, 1000, [6]).ask.kind).toBe('none');
  });
});
