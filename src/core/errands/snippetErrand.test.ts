import { describe, expect, it } from 'vitest';
import {
  changeList, confirmErrand, deliverList, emptyBook, errandBookSchema, sendBack, sendList, setPlayers, snippetLap, tickErrand, untickErrand,
  type ErrandBook, type ListDraft, type Step,
} from './errands';
import type { Snippet } from './snippet';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(`refused: ${step.why}`);
  return step.book;
}

const snippet: Snippet = { piece: 'au-clair', from: 3, to: 4, startBpm: 120, stepBpm: 5, goalBpm: 130, goalLaps: 2 };
const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }]));

function draft(over: Partial<ListDraft> = {}): ListDraft {
  return {
    id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'game-coins', count: 2 },
    errands: [{ picture: 'bed', words: 'make the bed' }, { picture: 'snippet', words: 'Au clair', snippet }],
    ...over,
  };
}
const delivered = (): ErrandBook => ok(deliverList(ok(sendList(base, draft())), 'l1'));
const errand = (book: ErrandBook, id = 'e2') => book.lists[0]!.errands.find((e) => e.id === id)!;
/** Clean laps from the start to the goal: two steps up, then two at the goal tempo. */
function toGoal(book: ErrandBook): ErrandBook {
  for (let i = 0; i < 4; i++) book = ok(snippetLap(book, 'l1', 'e2', true));
  return book;
}

describe('snippet missions: a snippet is an errand (ft_Y_21)', () => {
  it('ft_Y_21.AC2 a list holds chores and snippets together, and a snippet starts at its start tempo', () => {
    const book = ok(sendList(base, draft()));
    expect(errand(book, 'e1').snippet).toBeUndefined();
    expect(errand(book)).toMatchObject({ picture: 'snippet', state: 'open', snippet, progress: { bpm: 120, streak: 0 } });
  });

  it('ft_Y_21.AC2 a snippet survives a write and a read, and an old book with no snippet reads unchanged', () => {
    const book = ok(snippetLap(delivered(), 'l1', 'e2', true));
    expect(errandBookSchema.parse(JSON.parse(JSON.stringify(book)))).toEqual(book);
    const old = ok(deliverList(ok(sendList(base, draft({ errands: [{ picture: 'bed', words: 'make the bed' }] }))), 'l1'));
    expect(errandBookSchema.parse(JSON.parse(JSON.stringify(old)))).toEqual(old);
  });

  it('ft_Y_21.AC2 a snippet picture with no snippet, or a snippet under a chore picture, is refused', () => {
    expect(sendList(base, draft({ errands: [{ picture: 'snippet', words: 'x' }] }))).toEqual({ ok: false, why: 'bad-list' });
    expect(sendList(base, draft({ errands: [{ picture: 'bed', words: 'x', snippet }] }))).toEqual({ ok: false, why: 'bad-list' });
    expect(sendList(base, draft({ errands: [{ picture: 'snippet', words: 'x', snippet: { ...snippet, stepBpm: 9 } }] }))).toEqual({ ok: false, why: 'bad-list' });
  });

  it('ft_Y_21.AC4 clean laps step the tempo up, then the goal laps in a row tick the snippet', () => {
    let book = ok(snippetLap(delivered(), 'l1', 'e2', true));
    expect(errand(book)).toMatchObject({ state: 'open', progress: { bpm: 125, streak: 0 } });
    book = ok(snippetLap(book, 'l1', 'e2', false));
    expect(errand(book).progress).toEqual({ bpm: 125, streak: 0 });
    book = ok(snippetLap(book, 'l1', 'e2', true));
    book = ok(snippetLap(book, 'l1', 'e2', true));
    expect(errand(book)).toMatchObject({ state: 'open', progress: { bpm: 130, streak: 1 } });
    book = ok(snippetLap(book, 'l1', 'e2', true));
    expect(errand(book)).toMatchObject({ state: 'ticked', progress: { bpm: 130, streak: 2 } });
  });

  it('ft_Y_21.AC7 the student cannot tick or untick a snippet by hand, and a chore has no laps', () => {
    expect(tickErrand(delivered(), 'l1', 'e2')).toEqual({ ok: false, why: 'wrong-state' });
    expect(untickErrand(toGoal(delivered()), 'l1', 'e2')).toEqual({ ok: false, why: 'wrong-state' });
    expect(snippetLap(delivered(), 'l1', 'e1', true)).toEqual({ ok: false, why: 'wrong-state' });
  });

  it('ft_Y_21.AC7 a lap after the goal changes nothing, and a list not yet delivered takes no laps', () => {
    const done = toGoal(delivered());
    expect(snippetLap(done, 'l1', 'e2', true)).toEqual({ ok: false, why: 'wrong-state' });
    expect(snippetLap(ok(sendList(base, draft())), 'l1', 'e2', true)).toEqual({ ok: false, why: 'wrong-state' });
  });

  it('ft_Y_21.AC7 the parent confirms a ticked snippet, and the list is complete when the chores are too', () => {
    let book = ok(confirmErrand(toGoal(delivered()), 'l1', 'e2'));
    expect(errand(book).state).toBe('confirmed');
    book = ok(confirmErrand(ok(tickErrand(book, 'l1', 'e1')), 'l1', 'e1'));
    expect(book.lists[0]!.state).toBe('complete');
  });

  it('ft_Y_21.AC6 a sent-back snippet starts again from its start tempo', () => {
    const book = ok(sendBack(toGoal(delivered()), 'l1', 'e2'));
    expect(errand(book)).toMatchObject({ state: 'sent-back', lineOwed: true, progress: { bpm: 120, streak: 0 } });
    expect(errand(ok(snippetLap(book, 'l1', 'e2', true))).progress).toEqual({ bpm: 125, streak: 0 });
  });

  it('ft_Y_21.AC2 a change from the phone keeps a kept snippet as it is, and cannot make a new one', () => {
    const book = ok(snippetLap(delivered(), 'l1', 'e2', true));
    const kept = ok(changeList(book, 'l1', {
      carrier: { kind: 'kiur' }, prize: { kind: 'none' },
      errands: [{ keep: 'e2', picture: 'snippet', words: 'Au clair' }],
    }));
    expect(errand(kept)).toMatchObject({ snippet, progress: { bpm: 125, streak: 0 } });
    expect(changeList(book, 'l1', {
      carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [{ keep: 'e2', picture: 'bed', words: 'x' }],
    })).toEqual({ ok: false, why: 'bad-list' });
    expect(changeList(book, 'l1', {
      carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [{ picture: 'snippet', words: 'x' }],
    })).toEqual({ ok: false, why: 'bad-list' });
  });
});
