import { describe, expect, it } from 'vitest';
import { confirmErrand, deliverList, emptyBook, prizeGiven, sendList, setPlayers, tickErrand, type ErrandBook, type ListDraft, type Step } from './errands';
import { studentBoard } from './board';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(step.why);
  return step.book;
}

const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]));
const draft = (id: string, prize: ListDraft['prize']): ListDraft => ({
  id, player: 'p1', carrier: { kind: 'kiur' }, prize, errands: [{ picture: 'bed', words: 'bed' }, { picture: 'dishes', words: 'dishes' }],
});
const finish = (book: ErrandBook, id: string): ErrandBook => {
  let b = ok(deliverList(book, id));
  for (const e of ['e1', 'e2']) b = ok(confirmErrand(ok(tickErrand(b, id, e)), id, e));
  return ok(prizeGiven(b, id));
};
const play = { gameCoins: 3, level: 2, progress: 0.25, minutes: [3, 0, 1.5, 0, 0, 0, 0], today: 2 };

describe('the student\'s board on the desk (ft_Y_17 step 6)', () => {
  it('ft_Y_17.AC7 ft_Y_17.AC12 there is no board before the first list', () => {
    expect(studentBoard(base, 'p1', play)).toBeNull();
  });

  it('ft_Y_17.AC12 shows the open list\'s boxes, the finished lists, the coins, the level and the week, in numbers', () => {
    let book = finish(ok(sendList(base, draft('l1', { kind: 'errand-coins', count: 4 }))), 'l1');
    book = ok(tickErrand(ok(deliverList(ok(sendList(book, draft('l2', { kind: 'none' }))), 'l2')), 'l2', 'e2'));
    expect(studentBoard(book, 'p1', play)).toEqual({
      open: [{ picture: 'bed', state: 'open' }, { picture: 'dishes', state: 'ticked' }],
      finished: 1, errandCoins: 4, gameCoins: 3, level: 2, progress: 0.25, minutes: [3, 0, 1.5, 0, 0, 0, 0], today: 2,
    });
    // another player's lists are not on this board
    expect(studentBoard(book, 'p2', play)).toBeNull();
  });

  it('ft_Y_17.AC12 a list still at the carrier is not on the desk; with none open the desk holds no list', () => {
    const sent = ok(sendList(base, draft('l1', { kind: 'none' })));
    expect(studentBoard(sent, 'p1', play)?.open).toBeNull();
    expect(studentBoard(finish(sent, 'l1'), 'p1', play)).toMatchObject({ open: null, finished: 1 });
  });
});
