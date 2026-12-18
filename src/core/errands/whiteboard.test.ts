import { describe, expect, it } from 'vitest';
import {
  BOARD_COLOUR, MAX_BOARD, confirmErrand, emptyBook, errandBookSchema, openListOf, prizeGiven, sendList, setPlayers, takeBack, tickErrand,
  type ErrandBook, type Step,
} from './errands';
import { claimTask, postTask, removeTask, tasksFor, unseenTasks, type BoardTask } from './whiteboard';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(`refused: ${step.why}`);
  return step.book;
}

const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }, { id: 'boss', name: 'C', power: true }]));
const by = { owner: 'boss', name: 'C' };

function task(over: Partial<BoardTask> = {}): BoardTask {
  return { id: 't1', errands: [{ picture: 'trash', words: 'trash out' }], carrier: { kind: 'kiur' }, prize: { kind: 'errand-coins', count: 2 }, by, ...over };
}

describe('errands from home: the whiteboard of open tasks (ft_Y_17.AC40)', () => {
  it('ft_Y_17.AC40 an open task is offered to every player but the power users', () => {
    const book = ok(postTask(base, task()));
    expect(tasksFor(book, 'p1').map((t) => t.id)).toEqual(['t1']);
    expect(tasksFor(book, 'p2').map((t) => t.id)).toEqual(['t1']);
    expect(tasksFor(book, 'boss')).toEqual([]);
    expect(tasksFor(book, 'nobody')).toEqual([]);
    // the book keeps it through its schema (the home file is read through it)
    expect(errandBookSchema.parse(book).board).toHaveLength(1);
    // a book written before the board reads with none
    const old: Record<string, unknown> = { ...base };
    delete old['board'];
    expect(errandBookSchema.parse(old).board).toEqual([]);
  });

  it('ft_Y_17.AC40 the first claim takes it: the list is that player\'s, in the backpack, on the board\'s colour, and gone for the others', () => {
    const book = ok(claimTask(ok(postTask(base, task())), 't1', 'p1', 'l1'));
    const list = openListOf(book, 'p1')!;
    expect(list).toMatchObject({ id: 'l1', player: 'p1', state: 'delivered', board: 't1', prize: { kind: 'errand-coins', count: 2 } });
    expect(list.errands.map((e) => [e.words, e.colour, e.by])).toEqual([['trash out', BOARD_COLOUR, by]]);
    expect(book.board).toEqual([]);
    expect(tasksFor(book, 'p2')).toEqual([]);
    // the second child is too late
    expect(claimTask(book, 't1', 'p2', 'l2')).toEqual({ ok: false, why: 'no-list' });
  });

  it('ft_Y_17.AC40 the reward goes to the one who claimed it, once the parent confirms', () => {
    let book = ok(claimTask(ok(postTask(base, task())), 't1', 'p2', 'l1'));
    book = ok(tickErrand(book, 'l1', 'e1'));
    book = ok(confirmErrand(book, 'l1', 'e1'));
    book = ok(prizeGiven(book, 'l1'));
    expect(book.history).toMatchObject([{ kind: 'granted', player: 'p2', coins: 2 }]);
  });

  it('ft_Y_17.AC40 a claim waits while the player still holds an open list; a power user cannot claim', () => {
    const busy = ok(sendList(ok(postTask(base, task())), { id: 'l0', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [{ words: 'bed' }] }));
    expect(claimTask(busy, 't1', 'p1', 'l1')).toEqual({ ok: false, why: 'list-open' });
    expect(busy.board).toHaveLength(1);
    expect(claimTask(busy, 't1', 'boss', 'l1')).toEqual({ ok: false, why: 'no-player' });
  });

  it('ft_Y_17.AC40 taken back by the parent, a claimed task goes back on the board as it was written', () => {
    const claimed = ok(claimTask(ok(postTask(base, task({ errands: [{ words: 'dishes', tick: 'free', steps: [{ words: 'wash' }, { words: 'dry' }] }] }))), 't1', 'p1', 'l1'));
    const back = ok(takeBack(claimed, 'l1'));
    expect(openListOf(back, 'p1')).toBeUndefined();
    expect(back.board).toEqual([{ id: 't1', carrier: { kind: 'kiur' }, prize: { kind: 'errand-coins', count: 2 }, by, errands: [{ words: 'dishes', steps: [{ words: 'wash' }, { words: 'dry' }] }] }]);
    expect(tasksFor(back, 'p2').map((t) => t.id)).toEqual(['t1']);
  });

  it('ft_Y_17.AC40 the parent wipes an open task off; the board holds at most MAX_BOARD; ids stay unique', () => {
    const book = ok(postTask(base, task()));
    expect(ok(removeTask(book, 't1')).board).toEqual([]);
    expect(removeTask(book, 'nope')).toEqual({ ok: false, why: 'no-list' });
    expect(postTask(book, task())).toEqual({ ok: false, why: 'same-id' });
    let full = base;
    for (let i = 0; i < MAX_BOARD; i++) full = ok(postTask(full, task({ id: `t${i}` })));
    expect(postTask(full, task({ id: 'more' }))).toEqual({ ok: false, why: 'full' });
    expect(postTask(base, task({ errands: [] }))).toEqual({ ok: false, why: 'bad-list' });
  });

  it('ft_Y_17.AC40 a task rings once for each player: the ones not seen yet', () => {
    const book = ok(postTask(ok(postTask(base, task())), task({ id: 't2' })));
    expect(unseenTasks(book, 'p1', new Set(['t1'])).map((t) => t.id)).toEqual(['t2']);
    expect(unseenTasks(book, 'boss', new Set())).toEqual([]);
  });
});
