import { describe, expect, it } from 'vitest';
import { lapseLists } from './offers';
import { blockList, BLOCK_RULES } from './block';
import { changeList, confirmErrand, deliverList, emptyBook, sendList, setPlayers, takeoverList, takesOverScreen, tickErrand, takeBack, type ErrandBook, type Step } from './errands';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(`refused: ${step.why}`);
  return step.book;
}
const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }]));
const at = 946_684_800_000;

describe('block the game (ft_Y_17.AC38)', () => {
  it('ft_Y_17.AC38 a block is a list that takes over: the overlay text, a button with its words, the parent to confirm the press', () => {
    const book = ok(sendList(base, blockList({ id: 'b1', player: 'p1', text: 'Time to brush teeth', button: 'Tehtud' })));
    const list = book.lists[0]!;
    expect(list).toMatchObject({ takeover: true, block: { button: 'Tehtud' }, prize: { kind: 'none' }, errands: [{ words: 'Time to brush teeth', state: 'open' }] });
    expect(list.errands[0]!.tick).toBeUndefined();
    expect(takesOverScreen(book, 'p1')?.id).toBe('b1');
  });

  it("ft_Y_17.AC38 the student's press waits for the parent: the game stays blocked until it is confirmed", () => {
    let book = ok(deliverList(ok(sendList(base, blockList({ id: 'b1', player: 'p1', text: 'Brush teeth', button: 'Tehtud' }))), 'b1'));
    book = ok(tickErrand(book, 'b1', 'e1'));
    expect(takeoverList(book, 'p1')?.id).toBe('b1');
    book = ok(confirmErrand(book, 'b1', 'e1'));
    expect(takeoverList(book, 'p1')).toBeUndefined();
  });

  it("ft_Y_17.AC38 confirmed before: the student's press frees the game at once", () => {
    let book = ok(deliverList(ok(sendList(base, blockList({ id: 'b1', player: 'p1', text: 'Brush teeth', button: 'Tehtud', confirmed: true }))), 'b1'));
    expect(book.lists[0]!.errands[0]!.tick).toBe('free');
    book = ok(tickErrand(book, 'b1', 'e1'));
    expect(takeoverList(book, 'p1')).toBeUndefined();
  });

  it('ft_Y_17.AC38 with no button words there is nothing to press: only the parent unblocks, by taking it back or by its time', () => {
    const book = ok(deliverList(ok(sendList(base, blockList({ id: 'b1', player: 'p1', text: 'Sleep time', button: '  ' }))), 'b1'));
    expect(book.lists[0]).toMatchObject({ block: {}, errands: [{ tick: 'locked' }] });
    expect(tickErrand(book, 'b1', 'e1').ok).toBe(false);
    expect(takeoverList(book, 'p1')?.id).toBe('b1');
    expect(takeoverList(ok(takeBack(book, 'b1')), 'p1')).toBeUndefined();
  });

  it('ft_Y_17.AC38 a timed block ends by itself when its minutes are up', () => {
    const book = ok(deliverList(ok(sendList(base, blockList({ id: 'b1', player: 'p1', text: 'Sleep time', minutes: 30, now: at }))), 'b1'));
    expect(book.lists[0]!.clock).toEqual({ start: at, minutes: 30, autoReject: true });
    expect(takeoverList(lapseLists(book, at + 29 * 60_000), 'p1')?.id).toBe('b1');
    expect(takeoverList(lapseLists(book, at + 30 * 60_000), 'p1')).toBeUndefined();
  });

  it('ft_Y_17.AC38 a timed block lifts in the game when its minutes are up, before the book is closed', () => {
    const book = ok(deliverList(ok(sendList(base, blockList({ id: 'b1', player: 'p1', text: 'Sleep time', minutes: 30, now: at }))), 'b1'));
    expect(takeoverList(book, 'p1', at + 29 * 60_000)?.id).toBe('b1');
    expect(takeoverList(book, 'p1', at + 30 * 60_000)).toBeUndefined();
  });

  it('ft_Y_17.AC38 a pressed block that waits for the parent still ends by its time', () => {
    let book = ok(deliverList(ok(sendList(base, blockList({ id: 'b1', player: 'p1', text: 'Brush teeth', button: 'Done', minutes: 15, now: at }))), 'b1'));
    book = ok(tickErrand(book, 'b1', 'e1'));
    expect(lapseLists(book, at + 15 * 60_000).lists[0]!.state).toBe('withdrawn');
  });

  it('ft_Y_17.AC38 keeps its words to what the list holds, and a change of the list keeps it a block', () => {
    const long = blockList({ id: 'b1', player: 'p1', text: 'x'.repeat(200), button: 'y'.repeat(200) });
    const book = ok(sendList(base, long));
    expect(book.lists[0]!.errands[0]!.words).toHaveLength(BLOCK_RULES.text);
    expect(book.lists[0]!.block?.button).toHaveLength(BLOCK_RULES.button);
    const changed = ok(changeList(book, 'b1', { carrier: { kind: 'kiur' }, prize: { kind: 'none' }, takeover: true, errands: [{ keep: 'e1', words: 'Other words' }] }));
    expect(changed.lists[0]!.block?.button).toBe('y'.repeat(BLOCK_RULES.button));
  });
});
