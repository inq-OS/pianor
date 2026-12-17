import { describe, expect, it } from 'vitest';
import { addErrands, changeList, confirmErrand, deliverList, emptyBook, removeErrand, sendList, setPlayers, tickErrand, type ErrandBook, type Step } from './errands';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(`refused: ${step.why}`);
  return step.book;
}
const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }]));
const sent = ok(sendList(base, {
  id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'none' },
  errands: [{ words: 'bed', tick: 'free' }, { words: 'dishes' }, { words: 'room', steps: [{ words: 'toys' }, { words: 'floor' }] }],
}));

describe('the parent removes one errand or step of the open list with ✕ (ft_Y_17.AC39)', () => {
  it('ft_Y_17.AC39 removes the errand, the others stay as they are', () => {
    const book = ok(removeErrand(ok(tickErrand(ok(deliverList(sent, 'l1')), 'l1', 'e1')), 'l1', 'e2'));
    expect(book.lists[0]!.errands.map((e) => [e.id, e.state])).toEqual([['e1', 'confirmed'], ['e3', 'open']]);
    expect(book.lists[0]!.state).toBe('delivered');
  });

  it('ft_Y_17.AC39 removes one step; the errand then counts by the steps left', () => {
    let book = ok(deliverList(sent, 'l1'));
    book = ok(tickErrand(book, 'l1', 'e3', 'p1'));
    book = ok(confirmErrand(book, 'l1', 'e3', 'p1'));
    book = ok(removeErrand(book, 'l1', 'e3', 'p2'));
    const room = book.lists[0]!.errands[2]!;
    expect(room.steps?.map((s) => s.id)).toEqual(['p1']);
    expect(room.state).toBe('confirmed');
  });

  it('ft_Y_17.AC39 the last step is not removed alone: the errand is', () => {
    let book = ok(removeErrand(ok(deliverList(sent, 'l1')), 'l1', 'e3', 'p2'));
    expect(removeErrand(book, 'l1', 'e3', 'p1')).toEqual({ ok: false, why: 'bad-list' });
    book = ok(removeErrand(book, 'l1', 'e3'));
    expect(book.lists[0]!.errands).toHaveLength(2);
  });

  it('ft_Y_17.AC39 a list whose other errands are all confirmed is complete once the open one is removed', () => {
    let book = ok(deliverList(sent, 'l1'));
    book = ok(removeErrand(ok(removeErrand(book, 'l1', 'e3')), 'l1', 'e2'));
    book = ok(tickErrand(book, 'l1', 'e1'));
    expect(book.lists[0]!.state).toBe('complete');
    const two = ok(removeErrand(ok(tickErrand(ok(deliverList(sent, 'l1')), 'l1', 'e1')), 'l1', 'e3'));
    expect(ok(removeErrand(two, 'l1', 'e2')).lists[0]!.state).toBe('complete');
  });

  it('ft_Y_17.AC39 removing the last errand takes the list back', () => {
    let book = ok(removeErrand(ok(removeErrand(sent, 'l1', 'e3')), 'l1', 'e2'));
    book = ok(removeErrand(book, 'l1', 'e1'));
    expect(book.lists[0]!.state).toBe('withdrawn');
  });

  it('ft_Y_17.AC39 is refused for an errand the list does not have, or a closed list', () => {
    expect(removeErrand(sent, 'l1', 'e9')).toEqual({ ok: false, why: 'no-errand' });
    const back = ok(removeErrand(ok(removeErrand(ok(removeErrand(sent, 'l1', 'e3')), 'l1', 'e2')), 'l1', 'e1'));
    expect(removeErrand(back, 'l1', 'e1')).toEqual({ ok: false, why: 'wrong-state' });
  });

  it('ft_Y_17.AC39 a new errand never takes a removed one\'s id, added or by a change of the list', () => {
    const book = ok(removeErrand(ok(deliverList(sent, 'l1')), 'l1', 'e3'));
    expect(ok(addErrands(book, 'l1', [{ words: 'new' }])).lists[0]!.errands.map((e) => e.id)).toEqual(['e1', 'e2', 'e4']);
    const changed = ok(changeList(book, 'l1', { carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [{ keep: 'e1', words: 'bed' }, { words: 'new' }] }));
    expect(changed.lists[0]!.errands.map((e) => e.id)).toEqual(['e1', 'e4']);
  });

  it('ft_Y_17.AC39 an errand dropped by a change of the list keeps its id given too', () => {
    const book = ok(changeList(ok(deliverList(sent, 'l1')), 'l1', { carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [{ keep: 'e1', words: 'bed' }, { keep: 'e2', words: 'dishes' }] }));
    expect(ok(addErrands(book, 'l1', [{ words: 'new' }])).lists[0]!.errands.map((e) => e.id)).toEqual(['e1', 'e2', 'e4']);
  });
});
