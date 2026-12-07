import { describe, expect, it } from 'vitest';
import {
  MAX_LINES, MAX_STEPS, addErrands, changeList, confirmErrand, deliverList, emptyBook, errandBookSchema, openListOf, remindErrand, saveErrand, sendBack, sendList,
  setPlayers, setTickRule, tickErrand, untickErrand, type ErrandBook, type ListDraft, type Step,
} from './errands';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(`refused: ${step.why}`);
  return step.book;
}

const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }]));

function delivered(errands: ListDraft['errands']): ErrandBook {
  return ok(deliverList(ok(sendList(base, { id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'game-coins', count: 2 }, errands })), 'l1'));
}

const errand = (book: ErrandBook, i: number) => openListOf(book, 'p1')!.errands[i]!;

describe('errands from home: a picture is attached, never needed (ft_Y_17.AC20)', () => {
  it('ft_Y_17.AC20 an errand is sent with words and no picture, and a saved errand may have none', () => {
    const book = delivered([{ words: 'feed the cat' }, { picture: 'bed', words: 'bed' }]);
    expect(errand(book, 0).picture).toBeUndefined();
    expect(errand(book, 1).picture).toBe('bed');
    expect(ok(saveErrand(book, { words: 'feed the cat' })).saved).toEqual([{ id: 's1', words: 'feed the cat' }]);
  });
});

describe('errands from home: who may tick (ft_Y_17.AC21)', () => {
  it('ft_Y_17.AC21 by default a tick waits for the parent (ticked, shown as a question); confirmed, it is done', () => {
    let book = delivered([{ words: 'a' }]);
    expect(errand(book, 0).tick).toBeUndefined();
    book = ok(tickErrand(book, 'l1', 'e1'));
    expect(errand(book, 0).state).toBe('ticked');
    book = ok(confirmErrand(book, 'l1', 'e1'));
    expect(openListOf(book, 'p1')!.state).toBe('complete');
  });

  it('ft_Y_17.AC21 a free errand is done at the student\'s tick, and the student may untick it while the list is open', () => {
    let book = delivered([{ words: 'a', tick: 'free' }, { words: 'b' }]);
    book = ok(tickErrand(book, 'l1', 'e1'));
    expect(errand(book, 0).state).toBe('confirmed');
    book = ok(untickErrand(book, 'l1', 'e1'));
    expect(errand(book, 0).state).toBe('open');
    // the last one done completes the list at once
    book = ok(confirmErrand(ok(tickErrand(book, 'l1', 'e2')), 'l1', 'e2'));
    book = ok(tickErrand(book, 'l1', 'e1'));
    expect(openListOf(book, 'p1')!.state).toBe('complete');
  });

  it('ft_Y_17.AC21 a locked errand cannot be ticked until the parent allows it; a confirmed one is sealed for good', () => {
    let book = delivered([{ words: 'a', tick: 'locked' }]);
    expect(tickErrand(book, 'l1', 'e1')).toEqual({ ok: false, why: 'locked' });
    book = ok(setTickRule(book, 'l1', 'e1', undefined, 'free'));
    expect(errand(book, 0).tick).toBe('free');
    book = ok(setTickRule(book, 'l1', 'e1', undefined, 'ask'));
    expect(errand(book, 0).tick).toBeUndefined();
    book = ok(confirmErrand(ok(tickErrand(book, 'l1', 'e1')), 'l1', 'e1'));
    expect(setTickRule(book, 'l1', 'e1', undefined, 'locked')).toEqual({ ok: false, why: 'wrong-state' });
  });

  it('a tick the parent confirmed is sealed even when its rule was set to free after the tick', () => {
    let book = ok(tickErrand(delivered([{ words: 'a' }, { words: 'b' }]), 'l1', 'e1'));
    book = ok(confirmErrand(ok(setTickRule(book, 'l1', 'e1', undefined, 'free')), 'l1', 'e1'));
    expect(untickErrand(book, 'l1', 'e1')).toEqual({ ok: false, why: 'wrong-state' });
  });

  it('a change of who may tick leaves a waiting tick waiting, and is set while the carrier still has the list', () => {
    let book = ok(tickErrand(delivered([{ words: 'a' }]), 'l1', 'e1'));
    book = ok(setTickRule(book, 'l1', 'e1', undefined, 'locked'));
    expect(errand(book, 0)).toMatchObject({ state: 'ticked', tick: 'locked' });
    expect(untickErrand(book, 'l1', 'e1')).toEqual({ ok: false, why: 'locked' });
    const sent = ok(sendList(base, { id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [{ words: 'a' }] }));
    expect(openListOf(ok(setTickRule(sent, 'l1', 'e1', undefined, 'free')), 'p1')!.errands[0]!.tick).toBe('free');
  });
});

describe('errands from home: an errand split into steps (ft_Y_17.AC22)', () => {
  const split = () => delivered([{ picture: 'tidy-room', words: 'tidy up', steps: [{ words: 'toys' }, { words: 'books', tick: 'free' }, { words: 'bed', tick: 'locked' }] }, { words: 'b' }]);

  it('ft_Y_17.AC22 steps get ids p1, p2, ... and start open; each takes its own rule of who may tick', () => {
    const e = errand(split(), 0);
    expect(e.steps!.map((s) => [s.id, s.state, s.tick])).toEqual([['p1', 'open', undefined], ['p2', 'open', 'free'], ['p3', 'open', 'locked']]);
    expect(e.state).toBe('open');
  });

  it('ft_Y_17.AC22 the student ticks steps one by one; the errand is done by itself once every step is', () => {
    let book = split();
    // the errand itself is not ticked: its steps are
    expect(tickErrand(book, 'l1', 'e1')).toEqual({ ok: false, why: 'wrong-state' });
    book = ok(tickErrand(book, 'l1', 'e1', 'p1'));
    book = ok(tickErrand(book, 'l1', 'e1', 'p2'));
    expect(errand(book, 0).steps!.map((s) => s.state)).toEqual(['ticked', 'confirmed', 'open']);
    expect(errand(book, 0).state).toBe('open');
    expect(tickErrand(book, 'l1', 'e1', 'p3')).toEqual({ ok: false, why: 'locked' });
    book = ok(setTickRule(book, 'l1', 'e1', 'p3', 'free'));
    book = ok(tickErrand(book, 'l1', 'e1', 'p3'));
    expect(errand(book, 0).state).toBe('ticked');
    book = ok(confirmErrand(book, 'l1', 'e1', 'p1'));
    expect(errand(book, 0).state).toBe('confirmed');
    expect(openListOf(book, 'p1')!.state).toBe('delivered');
  });

  it('a step sent back makes its errand sent back and owes the errand\'s line once; a reminder is for the whole errand', () => {
    let book = ok(tickErrand(split(), 'l1', 'e1', 'p1'));
    book = ok(sendBack(book, 'l1', 'e1', undefined, 'p1'));
    expect(errand(book, 0)).toMatchObject({ state: 'sent-back', lineOwed: true });
    expect(errand(book, 0).steps![0]!.state).toBe('sent-back');
    expect(remindErrand(book, 'l1', 'e1').ok).toBe(true);
    book = ok(untickErrand(ok(tickErrand(book, 'l1', 'e1', 'p2')), 'l1', 'e1', 'p2'));
    expect(errand(book, 0).steps![1]!.state).toBe('open');
  });

  it('holds 1 to 6 steps of a few words, and a book with steps reads back as it was', () => {
    expect(MAX_STEPS).toBe(6);
    const steps = (n: number) => Array.from({ length: n }, (_, i) => ({ words: `s${i}` }));
    const send = (s: { words: string }[]) => sendList(base, { id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [{ words: 'a', steps: s }] });
    expect(send(steps(7))).toEqual({ ok: false, why: 'bad-list' });
    expect(send([{ words: 'x'.repeat(61) }])).toEqual({ ok: false, why: 'bad-list' });
    expect(send(steps(6)).ok).toBe(true);
    // the student's sheet holds 12 lines: an errand and each of its steps a line
    expect(MAX_LINES).toBe(12);
    const two = sendList(base, { id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [{ words: 'a', steps: steps(6) }, { words: 'b', steps: steps(5) }] });
    expect(two).toEqual({ ok: false, why: 'bad-list' });
    const book = split();
    expect(errandBookSchema.parse(JSON.parse(JSON.stringify(book)))).toEqual(book);
  });

  it('a change that names no rule keeps the errand\'s own; an errand done before it is split stays done', () => {
    let book = delivered([{ words: 'a', tick: 'locked' }, { words: 'b' }, { words: 'c' }]);
    book = ok(confirmErrand(ok(tickErrand(book, 'l1', 'e2')), 'l1', 'e2'));
    book = ok(changeList(book, 'l1', { carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [
      { keep: 'e1', words: 'a' }, { keep: 'e2', words: 'b', steps: [{ words: 'x' }, { words: 'y' }] }, { keep: 'e3', words: 'c' },
    ] }));
    expect(errand(book, 0).tick).toBe('locked');
    expect(errand(book, 1)).toMatchObject({ state: 'confirmed', steps: [{ state: 'confirmed' }, { state: 'confirmed' }] });
  });

  it('a changed list keeps the steps it keeps (state and all) and adds new ones open', () => {
    let book = ok(tickErrand(split(), 'l1', 'e1', 'p2'));
    book = ok(changeList(book, 'l1', {
      carrier: { kind: 'kiur' }, prize: { kind: 'none' },
      errands: [{ keep: 'e1', words: 'tidy up', steps: [{ keep: 'p2', words: 'all books' }, { words: 'desk' }] }],
    }));
    expect(errand(book, 0).steps!.map((s) => [s.id, s.state, s.words])).toEqual([['p2', 'confirmed', 'all books'], ['p4', 'open', 'desk']]);
  });
});

describe('errands from home: more errands for the open list (ft_Y_17.AC23)', () => {
  it('ft_Y_17.AC23 the parent adds errands to the open list: they come open with the next ids, the others as they were', () => {
    let book = ok(tickErrand(delivered([{ words: 'a' }]), 'l1', 'e1'));
    book = ok(addErrands(book, 'l1', [{ words: 'b', tick: 'free' }, { picture: 'pet', words: 'c', steps: [{ words: 'water' }, { words: 'food' }] }]));
    const list = openListOf(book, 'p1')!;
    expect(list.errands.map((e) => [e.id, e.state])).toEqual([['e1', 'ticked'], ['e2', 'open'], ['e3', 'open']]);
    expect(list.state).toBe('delivered');
  });

  it('adds to a list not yet complete, up to the list\'s limit; a complete list owes its prize first', () => {
    const book = delivered([{ words: 'a' }]);
    expect(addErrands(book, 'l1', Array.from({ length: 8 }, () => ({ words: 'x' })))).toEqual({ ok: false, why: 'bad-list' });
    expect(addErrands(book, 'l1', [])).toEqual({ ok: false, why: 'bad-list' });
    const complete = ok(confirmErrand(ok(tickErrand(book, 'l1', 'e1')), 'l1', 'e1'));
    expect(addErrands(complete, 'l1', [{ words: 'b' }])).toEqual({ ok: false, why: 'wrong-state' });
  });
});
