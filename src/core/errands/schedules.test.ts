// Covers ft_Y_17.AC30, ft_Y_17.AC31 (errands that repeat on a schedule; the clock on the desk).
import { describe, expect, it } from 'vitest';
import { blockList } from './block';
import { confirmErrand, deliverList, emptyBook, openListOf, prizeGiven, sendList, setPlayers, tickErrand, type ErrandBook, type Schedule, type Step } from './errands';
import { setOffer } from './offers';
import { postTask } from './whiteboard';
import { applySchedules, clockMarks, dueSchedules, removeSchedule, setSchedule, type Today } from './schedules';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(step.why);
  return step.book;
}

const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]));
/** A Monday afternoon (minute 960 of the day). */
const MONDAY: Today = { day: '2000-01-03', weekday: 0, minute: 960 };
const at = (today: Today, minute: number): Today => ({ ...today, minute });
const bed: Schedule = { id: 's1', player: 'p1', errands: [{ words: 'Make the bed' }], carrier: { kind: 'kiur' }, prize: { kind: 'none' }, at: 8 * 60, days: [0, 1, 2, 3, 4] };
const ids = () => {
  let n = 0;
  return () => `l-${++n}`;
};

describe('errands that repeat (ft_Y_17.AC30)', () => {
  it('ft_Y_17.AC30 while the game is blocked a repeating errand waits, and comes once the block is lifted', () => {
    const blocked = ok(sendList(ok(setSchedule(base, bed)), blockList({ id: 'b1', player: 'p1', text: 'Dinner', button: 'Done' })));
    const during = ok(applySchedules(ok(deliverList(blocked, 'b1')), MONDAY, ids()));
    expect(openListOf(during, 'p1')!.errands.map((e) => e.words)).toEqual(['Dinner']);
    // the press confirmed frees the game, with nothing left to do under the block
    const lifted = ok(prizeGiven(ok(confirmErrand(ok(tickErrand(during, 'b1', 'e1')), 'b1', 'e1')), 'b1'));
    expect(openListOf(ok(applySchedules(lifted, MONDAY, ids())), 'p1')!.errands.map((e) => e.words)).toEqual(['Make the bed']);
  });

  it('ft_Y_17.AC30 the parent sets a repeating errand for a player at a time on chosen weekdays, changes it and takes it off', () => {
    let book = ok(setSchedule(base, bed));
    expect(book.schedules).toEqual([{ ...bed, colour: 0 }]);
    book = ok(setSchedule(book, { ...bed, at: 9 * 60 }));
    expect(book.schedules.map((s) => s.at)).toEqual([540]);
    expect(setSchedule(base, { ...bed, player: 'nobody' }).ok).toBe(false);
    expect(setSchedule(base, { ...bed, days: [] }).ok).toBe(false);
    expect(setSchedule(base, { ...bed, at: 1440 }).ok).toBe(false);
    expect(ok(removeSchedule(book, 's1')).schedules).toEqual([]);
  });

  it('ft_Y_17.AC30 a schedule is due once on its day from its time on, not on another weekday, not before its time, not twice', () => {
    const book = ok(setSchedule(base, bed));
    expect(dueSchedules(book, at(MONDAY, 479))).toEqual([]);
    expect(dueSchedules(book, at(MONDAY, 480)).map((s) => s.id)).toEqual(['s1']);
    expect(dueSchedules(book, { day: '2000-01-08', weekday: 5, minute: 900 })).toEqual([]);
    const sent = ok(applySchedules(book, MONDAY, ids()));
    expect(dueSchedules(sent, MONDAY)).toEqual([]);
    // the next weekday it is due again
    expect(dueSchedules(sent, { day: '2000-01-04', weekday: 1, minute: 600 }).map((s) => s.id)).toEqual(['s1']);
  });

  it('ft_Y_17.AC30 due, its errands come as a list sent to the player; with a list open, they are added to it', () => {
    let book = ok(applySchedules(ok(setSchedule(base, bed)), MONDAY, ids()));
    const list = openListOf(book, 'p1')!;
    expect(list).toMatchObject({ id: 'l-1', state: 'sent', carrier: { kind: 'kiur' }, prize: { kind: 'none' } });
    expect(list.errands.map((e) => e.words)).toEqual(['Make the bed']);
    // another day, with a list still open: added to it, the others kept
    book = ok(deliverList(book, 'l-1'));
    book = ok(applySchedules(book, { day: '2000-01-04', weekday: 1, minute: 600 }, ids()));
    expect(openListOf(book, 'p1')!.errands.map((e) => [e.id, e.words])).toEqual([['e1', 'Make the bed'], ['e2', 'Make the bed']]);
  });

  it('ft_Y_17.AC30 while a finished list waits for its prize the repeating errand waits too, and is sent once the prize is given', () => {
    const open = ok(sendList(ok(setSchedule(base, bed)), { id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [{ words: 'Sweep' }] }));
    const finished: ErrandBook = { ...open, lists: open.lists.map((l) => ({ ...l, state: 'complete' as const })) };
    const waiting = ok(applySchedules(finished, MONDAY, ids()));
    expect([waiting.lists.length, waiting.schedules[0]!.last, dueSchedules(waiting, MONDAY).length]).toEqual([1, undefined, 0]); // none is due, so the game writes nothing while it waits
    const paid: ErrandBook = { ...waiting, lists: waiting.lists.map((l) => ({ ...l, state: 'prized' as const })) };
    const sent = ok(applySchedules(paid, at(MONDAY, 970), ids()));
    expect([openListOf(sent, 'p1')!.errands.map((e) => e.words), sent.schedules[0]!.last]).toEqual([['Make the bed'], MONDAY.day]);
  });

  it('ft_Y_17.AC30 a full list takes no more: the schedule waits for the next time', () => {
    let book = ok(sendList(ok(setSchedule(base, bed)), { id: 'l0', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: Array.from({ length: 8 }, (_, i) => ({ words: `e${i}` })) }));
    book = ok(applySchedules(book, MONDAY, ids()));
    expect(openListOf(book, 'p1')!.errands).toHaveLength(8);
    expect(book.schedules[0]!.last).toBe('2000-01-03');
  });
});

describe('errands kept to be sent later (ft_Y_17.AC30)', () => {
  it('ft_Y_17.AC30 a repeating list, an offer or a task on the board with more lines than one list holds is refused when it is set, not lost when it is due', () => {
    const steps = (n: number) => Array.from({ length: n }, (_, i) => ({ words: `step ${i}` }));
    const errands = (last: number) => [{ words: 'room', steps: steps(5) }, { words: 'desk', steps: steps(last) }];
    const offer = (last: number) => ({ player: 'p1', deliverer: 'pizza-courier' as const, errands: errands(last) });
    const task = (last: number) => ({ id: 't1', errands: errands(last), carrier: bed.carrier, prize: bed.prize });
    for (const set of [(n: number) => setSchedule(base, { ...bed, errands: errands(n) }), (n: number) => setOffer(base, offer(n)), (n: number) => postTask(base, task(n))]) {
      expect(set(6)).toMatchObject({ ok: false, why: 'bad-list' });
      expect(set(5).ok).toBe(true);
    }
    expect(openListOf(ok(applySchedules(ok(setSchedule(base, { ...bed, errands: errands(5) })), MONDAY, ids())), 'p1')!.errands).toHaveLength(2);
  });
});

describe('the clock on the desk (ft_Y_17.AC31)', () => {
  it("ft_Y_17.AC31 the clock marks the player's repeating errands of today from an hour ago to eleven hours ahead, done or still to come", () => {
    const evening = { ...bed, id: 's2', at: 19 * 60, days: [0] };
    const tomorrow = { ...bed, id: 's3', at: 7 * 60, days: [1] };
    const other = { ...bed, id: 's4', player: 'p2', at: 17 * 60 };
    let book = [bed, evening, tomorrow, other].reduce((b, s) => ok(setSchedule(b, s)), base);
    book = ok(applySchedules(book, at(MONDAY, 9 * 60), ids()));
    // in the afternoon the dial shows an hour back to eleven ahead: the evening's is to come; the morning's is gone from it, and tomorrow's is not today's
    expect(clockMarks(book, 'p1', MONDAY)).toEqual([{ minute: 19 * 60, done: false, colour: 1 }]);
    // an hour after the morning's, the dial shows it, sent, as done
    expect(clockMarks(book, 'p1', at(MONDAY, 9 * 60))).toEqual([{ minute: 8 * 60, done: true, colour: 0 }, { minute: 19 * 60, done: false, colour: 1 }]);
  });

  it("ft_Y_17.AC31 each repeating list of a player has a colour of its own, kept when it changes, and the errands it brings carry it", () => {
    const evening = { ...bed, id: 's2', at: 19 * 60, days: [0] };
    const other = { ...bed, id: 's3', player: 'p2' };
    let book = [bed, evening, other].reduce((b, s) => ok(setSchedule(b, s)), base);
    expect(book.schedules.map((s) => [s.id, s.colour])).toEqual([['s1', 0], ['s2', 1], ['s3', 0]]);
    // changed, it keeps its colour; taken off, its colour is free for the next
    book = ok(setSchedule(book, { ...evening, at: 20 * 60 }));
    expect(book.schedules.find((s) => s.id === 's2')?.colour).toBe(1);
    book = ok(setSchedule(ok(removeSchedule(book, 's1')), { ...bed, id: 's4' }));
    expect(book.schedules.find((s) => s.id === 's4')?.colour).toBe(0);
    book = ok(applySchedules(book, at(MONDAY, 21 * 60), ids()));
    expect(openListOf(book, 'p1')!.errands.map((e) => e.colour)).toEqual([1, 0]);
  });
});
