import { describe, expect, it } from 'vitest';
import { applySchedules, setSchedule } from './schedules';
import { carrierCall } from './visit';
import { changeList, deliverList, emptyBook, prizeGiven, sendList, sendShared, setPlayers, takeoverList, takeoverWaiting, takesOverScreen, tickErrand, type ErrandBook, type Step } from './errands';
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

describe('a list that takes over comes at once (ft_Y_17.AC35)', () => {
  it('ft_Y_17.AC35 a sent list that takes over waits to be handed over, wherever the student is; one that does not, does not', () => {
    expect(takeoverWaiting(list(true), 'p1')?.id).toBe('l1');
    expect(takeoverWaiting(list(false), 'p1')).toBeUndefined();
    expect(takeoverWaiting(ok(deliverList(list(true), 'l1')), 'p1')).toBeUndefined();
  });
  it('ft_Y_17.AC35 holds the screen from the moment it is sent until every errand is ticked', () => {
    expect(takesOverScreen(list(true), 'p1')?.id).toBe('l1');
    expect(takesOverScreen(list(false), 'p1')).toBeUndefined();
    let book = ok(deliverList(list(true), 'l1'));
    expect(takesOverScreen(book, 'p1')?.id).toBe('l1');
    book = ok(tickErrand(ok(tickErrand(book, 'l1', 'e1')), 'l1', 'e2'));
    expect(takesOverScreen(book, 'p1')).toBeUndefined();
  });
});

describe('the same task for several players (ft_Y_17.AC34)', () => {
  const two = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]));
  const draftFor = (player: string) => ({ id: `l-${player}`, player, carrier: { kind: 'kiur' as const }, prize: { kind: 'none' as const }, errands: [{ words: 'clean', tick: 'free' as const }] });

  it('sends one list to each player, marked as one group, or none at all', () => {
    const book = ok(sendShared(two, 'g1', [draftFor('p1'), draftFor('p2')]));
    expect(book.lists.map((l) => l.group)).toEqual(['g1', 'g1']);
    const busy = ok(sendList(two, draftFor('p2')));
    expect(sendShared(busy, 'g2', [{ ...draftFor('p1'), id: 'x1' }, { ...draftFor('p2'), id: 'x2' }]).ok).toBe(false);
  });
  it('hands the prize over only when every list of the group is complete', () => {
    let book = ok(sendShared(two, 'g1', [draftFor('p1'), draftFor('p2')]));
    book = ok(deliverList(ok(deliverList(book, 'l-p1')), 'l-p2'));
    book = ok(tickErrand(book, 'l-p1', 'e1'));
    expect(carrierCall(book, 'p1')).toBeNull();
    expect(prizeGiven(book, 'l-p1').ok).toBe(false);
    book = ok(tickErrand(book, 'l-p2', 'e1'));
    expect(carrierCall(book, 'p1')?.kind).toBe('prize');
    expect(carrierCall(book, 'p2')?.kind).toBe('prize');
  });
});

describe('a repeating list that takes over the screen (ft_Y_17.AC33)', () => {
  it('sends its list marked so', () => {
    const book = ok(setSchedule(base, { id: 'r1', player: 'p1', errands: [{ words: 'bed' }], carrier: { kind: 'kiur' }, prize: { kind: 'none' }, takeover: true, at: 0, days: [0, 1, 2, 3, 4, 5, 6] }));
    const sent = ok(applySchedules(book, { weekday: 0, minute: 10, day: '2000-01-03' }, () => 'l9'));
    expect(sent.lists[0]?.takeover).toBe(true);
  });
});
