import { describe, expect, it } from 'vitest';
import { changeList, deliverList, emptyBook, sendList, setPlayers, takeoverList, tickErrand, type ErrandBook, type Step } from './errands';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(`refused: ${step.why}`);
  return step.book;
}
const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }]));
const list = (takeover: boolean) => ok(sendList(base, {
  id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'none' }, ...(takeover ? { takeover } : {}),
  errands: [{ words: 'bed', tick: 'free' }, { words: 'dishes', tick: 'free' }],
}));

describe('a list that takes over the screen (ft_Y_17.AC33)', () => {
  it('takes over only once delivered, and only when the parent picked it', () => {
    expect(takeoverList(list(true), 'p1')).toBeUndefined();
    expect(takeoverList(ok(deliverList(list(true), 'l1')), 'p1')?.id).toBe('l1');
    expect(takeoverList(ok(deliverList(list(false), 'l1')), 'p1')).toBeUndefined();
  });
  it('frees the screen when every errand is ticked, and not before', () => {
    let book = ok(deliverList(list(true), 'l1'));
    book = ok(tickErrand(book, 'l1', 'e1'));
    expect(takeoverList(book, 'p1')).toBeDefined();
    book = ok(tickErrand(book, 'l1', 'e2'));
    expect(takeoverList(book, 'p1')).toBeUndefined();
  });
  it('is kept or dropped by a change of the list', () => {
    const book = ok(deliverList(list(true), 'l1'));
    const errands = [{ keep: 'e1', words: 'bed' }, { keep: 'e2', words: 'dishes' }];
    expect(takeoverList(ok(changeList(book, 'l1', { carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands })), 'p1')).toBeUndefined();
    expect(takeoverList(ok(changeList(book, 'l1', { carrier: { kind: 'kiur' }, prize: { kind: 'none' }, takeover: true, errands })), 'p1')).toBeDefined();
  });
});
