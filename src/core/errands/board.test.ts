import { describe, expect, it } from 'vitest';
import { confirmErrand, deliverList, emptyBook, prizeGiven, sendList, setPlayers, tickErrand, type ErrandBook, type ListDraft, type Step } from './errands';
import { boardNotices, studentBoard } from './board';
import { setSchedule } from './schedules';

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
const play = { clock: { day: '2000-03-01', weekday: 2, minute: 17 * 60 }, level: 2, progress: 0.25, minutes: [3, 0, 1.5, 0, 0, 0, 0], today: 2, notices: [] };

describe('the student\'s board on the desk (ft_Y_17 step 6)', () => {
  it('ft_Y_17.AC7 ft_Y_17.AC12 there is no board before the first list', () => {
    expect(studentBoard(base, 'p1', play)).toBeNull();
  });

  it('ft_Y_17.AC12 ft_Y_17.AC31 shows the open list\'s boxes, the clock, the level and the week, in numbers, and no coins (they are in the backpack)', () => {
    let book = finish(ok(sendList(base, draft('l1', { kind: 'errand-coins', count: 4 }))), 'l1');
    book = ok(tickErrand(ok(deliverList(ok(sendList(book, draft('l2', { kind: 'none' }))), 'l2')), 'l2', 'e2'));
    expect(studentBoard(book, 'p1', play)).toEqual({
      list: 'l2', open: [{ id: 'e1', words: expect.any(String) as string, picture: 'bed', state: 'open' }, { id: 'e2', words: expect.any(String) as string, picture: 'dishes', state: 'ticked' }],
      marks: [], clock: play.clock, level: 2, progress: 0.25, minutes: [3, 0, 1.5, 0, 0, 0, 0], today: 2, notices: [],
    });
    // another player's lists are not on this board
    expect(studentBoard(book, 'p2', play)).toBeNull();
  });

  it('ft_Y_21 carries a snippet\'s goal and where it stands to its box, so the desk can write the count', () => {
    const snippet = { piece: 'au-clair-de-la-lune', from: 3, to: 4, startBpm: 53, stepBpm: 5, goalBpm: 66, goalLaps: 8 };
    const book = ok(deliverList(ok(sendList(base, { ...draft('l1', { kind: 'none' }), errands: [{ picture: 'bed', words: 'bed' }, { picture: 'snippet', words: 'Au Clair', snippet }] })), 'l1'));
    const open = studentBoard(book, 'p1', play)!.open!;
    expect(open[0]).toEqual({ id: 'e1', words: 'bed', picture: 'bed', state: 'open' });
    expect(open[1]).toMatchObject({ picture: 'snippet', snippet, progress: { bpm: 53, streak: 0 } });
  });

  it('ft_Y_17.AC12 a list still at the carrier is not on the desk; with none open the desk holds no list', () => {
    const sent = ok(sendList(base, draft('l1', { kind: 'none' })));
    expect(studentBoard(sent, 'p1', play)?.open).toBeNull();
    expect(studentBoard(finish(sent, 'l1'), 'p1', play)).toMatchObject({ open: null });
  });

  it('ft_Y_17.AC31 a list that repeats makes the desk the board before any list was sent, its time marked on the clock', () => {
    const errands = [{ picture: 'bed' as const, words: 'bed' }];
    const repeating = ok(setSchedule(base, { id: 's1', player: 'p1', errands, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, at: 18 * 60, days: [2] }));
    expect(studentBoard(repeating, 'p1', play)).toMatchObject({ open: null, marks: [{ minute: 18 * 60, done: false }] });
    expect(studentBoard(repeating, 'p2', play)).toBeNull();
  });
});

describe('the teacher\'s pieces on the desk (ft_Y_17 step 6)', () => {
  const status = (piece: string, level: number | null, expected: number) => ({ piece, level, expected }) as Parameters<typeof boardNotices>[0][number];
  const curriculum = { pieces: [{ piece: 'a', deadline: '2000-03-10', priority: 5 }, { piece: 'b', deadline: '2000-03-01', priority: 5 }, { piece: 'c', deadline: '2000-04-01', priority: 1 }, { piece: 'd', deadline: '2000-05-01', priority: 1 }] };

  it('ft_Y_17.AC12 a notice for each of the three most urgent pieces: its level against the expected one and the days left', () => {
    const statuses = [status('b', 40, 85), status('a', null, 85), status('c', 90, 80), status('d', 10, 80)];
    expect(boardNotices(statuses, curriculum, '2000-03-03')).toEqual([
      // a deadline already past counts no days left, never fewer
      { piece: 'b', level: 40, expected: 85, daysLeft: 0 },
      { piece: 'a', level: null, expected: 85, daysLeft: 7 },
      { piece: 'c', level: 90, expected: 80, daysLeft: 29 },
    ]);
  });

  it('ft_Y_17.AC12 no pieces set, no notices', () => {
    expect(boardNotices([], { pieces: [] }, '2000-03-03')).toEqual([]);
  });
});
