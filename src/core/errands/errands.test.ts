import { describe, expect, it } from 'vitest';
import {
  COIN_PRESETS, MAX_ERRANDS, MAX_SAVED, READY_LINES, askCashIn, changeList, declineCashIn, remindErrand, takeBack, errandBookSchema, forgetErrand, saveErrand, cashInCents, cashInMismatch, coinBalance, confirmErrand, deliverList, emptyBook, historyIntact,
  lineSaid, markPaid, openListOf, prizeGiven, sendBack, sendList, setCoinCents, setPlayers, tickErrand, untickErrand,
  type ErrandBook, type ListDraft, type Step,
} from './errands';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(`refused: ${step.why}`);
  return step.book;
}

const players = [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }];
const base = ok(setPlayers(emptyBook(), players));

function draft(over: Partial<ListDraft> = {}): ListDraft {
  return {
    id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'errand-coins', count: 3 },
    errands: [{ picture: 'bed', words: 'make the bed', line: 'the pillow too' }, { picture: 'dishes', words: 'dishes' }],
    ...over,
  };
}

/** A list sent and delivered: the state the student's ticks start from. */
function delivered(over: Partial<ListDraft> = {}): ErrandBook {
  return ok(deliverList(ok(sendList(base, draft(over))), over.id ?? 'l1'));
}

describe('errands from home: the list (ft_Y_17)', () => {
  it('a sent list waits for its carrier, every errand open, with ids e1, e2, ...', () => {
    const book = ok(sendList(base, draft()));
    const list = openListOf(book, 'p1')!;
    expect(list.state).toBe('sent');
    expect(list.errands.map((e) => [e.id, e.state, e.lineOwed])).toEqual([['e1', 'open', false], ['e2', 'open', false]]);
  });

  it('holds at most 8 errands and at least one', () => {
    const many = Array.from({ length: MAX_ERRANDS + 1 }, () => ({ picture: 'tidy-room', words: 'x' }));
    expect(MAX_ERRANDS).toBe(8);
    expect(sendList(base, draft({ errands: many }))).toEqual({ ok: false, why: 'bad-list' });
    expect(sendList(base, draft({ errands: many.slice(0, 8) })).ok).toBe(true);
    expect(sendList(base, draft({ errands: [] }))).toEqual({ ok: false, why: 'bad-list' });
  });

  it('keeps one open list per player, until its prize is given', () => {
    const book = ok(sendList(base, draft()));
    expect(sendList(book, draft({ id: 'l2' }))).toEqual({ ok: false, why: 'list-open' });
    expect(sendList(book, draft({ id: 'l2', player: 'p2' })).ok).toBe(true);
    expect(sendList(book, draft({ player: 'p2' }))).toEqual({ ok: false, why: 'same-id' });
  });

  it('sends a list only to a player the game told about', () => {
    expect(sendList(base, draft({ player: 'nobody' }))).toEqual({ ok: false, why: 'no-player' });
  });

  it('refuses parent text that is too long or holds control characters, and a carrier or picture that is not an id', () => {
    expect(sendList(base, draft({ errands: [{ picture: 'bed', words: 'x'.repeat(61) }] }))).toEqual({ ok: false, why: 'bad-list' });
    expect(sendList(base, draft({ errands: [{ picture: 'bed', words: 'a\u0007b' }] }))).toEqual({ ok: false, why: 'bad-list' });
    expect(sendList(base, draft({ errands: [{ picture: 'bed', words: 'ok', line: 'y'.repeat(121) }] }))).toEqual({ ok: false, why: 'bad-list' });
    expect(sendList(base, draft({ errands: [{ picture: 'Bed Room', words: 'ok' }] }))).toEqual({ ok: false, why: 'bad-list' });
    expect(sendList(base, draft({ carrier: { kind: 'wanderer', id: 'Not An Id' } }))).toEqual({ ok: false, why: 'bad-list' });
    expect(sendList(base, draft({ errands: [{ picture: 'castle', words: 'ok' }] }))).toEqual({ ok: false, why: 'bad-list' });
    expect(sendList(base, draft({ carrier: { kind: 'visitor', id: 'clown' } as unknown as ListDraft['carrier'] }))).toEqual({ ok: false, why: 'bad-list' });
  });

  it('carries Kiur, a wanderer or a custom visitor, and one of three kinds of prize', () => {
    expect(sendList(base, draft({ carrier: { kind: 'wanderer', id: 'fisher' } })).ok).toBe(true);
    expect(sendList(base, draft({ carrier: { kind: 'visitor', id: 'ice-cream-seller' }, prize: { kind: 'game-coins', count: 5 } })).ok).toBe(true);
    expect(sendList(base, draft({ prize: { kind: 'token', token: 'movie-cassette', words: 'Friday film' } })).ok).toBe(true);
    expect(sendList(base, draft({ prize: { kind: 'errand-coins', count: 0 } }))).toEqual({ ok: false, why: 'bad-list' });
  });
});

describe('errands from home: the errand states', () => {
  // Covers ft_Y_17.AC4.
  it('ft_Y_17.AC4 the student ticks and unticks; the parent confirms a tick (sealed) or sends it back (open again, the line owed once)', () => {
    let book = delivered();
    book = ok(tickErrand(book, 'l1', 'e1'));
    book = ok(untickErrand(book, 'l1', 'e1'));
    expect(openListOf(book, 'p1')!.errands[0]!.state).toBe('open');
    book = ok(tickErrand(book, 'l1', 'e1'));
    book = ok(sendBack(book, 'l1', 'e1'));
    expect(openListOf(book, 'p1')!.errands[0]).toMatchObject({ state: 'sent-back', lineOwed: true, line: 'the pillow too' });
    book = ok(lineSaid(book, 'l1', 'e1'));
    expect(openListOf(book, 'p1')!.errands[0]!.lineOwed).toBe(false);
    expect(lineSaid(book, 'l1', 'e1')).toEqual({ ok: false, why: 'wrong-state' });
    book = ok(tickErrand(book, 'l1', 'e1'));
    book = ok(confirmErrand(book, 'l1', 'e1'));
    expect(openListOf(book, 'p1')!.errands[0]!.state).toBe('confirmed');
    expect(untickErrand(book, 'l1', 'e1')).toEqual({ ok: false, why: 'wrong-state' });
    expect(sendBack(book, 'l1', 'e1')).toEqual({ ok: false, why: 'wrong-state' });
  });

  it('a send-back while the line is still owed keeps it owed once, not twice', () => {
    let book = ok(sendBack(ok(tickErrand(delivered(), 'l1', 'e2')), 'l1', 'e2'));
    book = ok(sendBack(ok(tickErrand(book, 'l1', 'e2')), 'l1', 'e2'));
    expect(openListOf(book, 'p1')!.errands[1]).toMatchObject({ state: 'sent-back', lineOwed: true });
  });

  it('ticks nothing before the carrier brought the list, and confirms only a ticked errand', () => {
    const sent = ok(sendList(base, draft()));
    expect(tickErrand(sent, 'l1', 'e1')).toEqual({ ok: false, why: 'wrong-state' });
    expect(confirmErrand(delivered(), 'l1', 'e1')).toEqual({ ok: false, why: 'wrong-state' });
    expect(tickErrand(delivered(), 'l1', 'e9')).toEqual({ ok: false, why: 'no-errand' });
    expect(tickErrand(delivered(), 'nope', 'e1')).toEqual({ ok: false, why: 'no-list' });
    expect(deliverList(delivered(), 'l1')).toEqual({ ok: false, why: 'wrong-state' });
  });

  // Covers ft_Y_17.AC5.
  it('ft_Y_17.AC5 with every errand confirmed the list is complete; the prize given closes it and errand coins go into the history', () => {
    let book = delivered();
    for (const e of ['e1', 'e2']) book = ok(confirmErrand(ok(tickErrand(book, 'l1', e)), 'l1', e));
    expect(openListOf(book, 'p1')!.state).toBe('complete');
    expect(prizeGiven(delivered(), 'l1')).toEqual({ ok: false, why: 'wrong-state' });
    book = ok(prizeGiven(book, 'l1'));
    expect(openListOf(book, 'p1')).toBeUndefined();
    expect(coinBalance(book, 'p1')).toBe(3);
    expect(book.history).toEqual([{ kind: 'granted', player: 'p1', ref: 'l1', coins: 3, balance: 3, cents: 50 }]);
    expect(sendList(book, draft({ id: 'l2' })).ok).toBe(true);
  });

  it('a game-coin or token prize writes no coin history', () => {
    let book = delivered({ prize: { kind: 'game-coins', count: 4 }, errands: [{ picture: 'bed', words: 'bed' }] });
    book = ok(prizeGiven(ok(confirmErrand(ok(tickErrand(book, 'l1', 'e1')), 'l1', 'e1')), 'l1'));
    expect(book.history).toEqual([]);
  });
});

/** A player who finished list l1 (3 errand coins) and l2 (a token). */
function earned(): ErrandBook {
  let book = base;
  const lists: [string, ListDraft['prize']][] = [['l1', { kind: 'errand-coins', count: 3 }], ['l2', { kind: 'token', token: 'ice-cream' }]];
  for (const [id, prize] of lists) {
    book = ok(deliverList(ok(sendList(book, draft({ id, prize, errands: [{ picture: 'bed', words: 'bed' }] }))), id));
    book = ok(prizeGiven(ok(confirmErrand(ok(tickErrand(book, id, 'e1')), id, 'e1')), id));
  }
  return book;
}

describe('errands from home: cash-in', () => {
  // Covers ft_Y_17.AC6.
  it('ft_Y_17.AC6 a cash-in of errand coins shows its sum in cents; marked paid, it leaves the balance', () => {
    let book = ok(setCoinCents(earned(), 50));
    book = ok(askCashIn(book, { id: 'c1', player: 'p1', item: { kind: 'errand-coins', count: 2 } }));
    const ask = book.cashIns[0]!;
    expect(ask.state).toBe('asked');
    expect(cashInCents(book, ask)).toBe(100);
    expect(cashInMismatch(book, ask)).toBe(false);
    book = ok(markPaid(book, 'c1'));
    expect(book.cashIns[0]!.state).toBe('paid');
    expect(coinBalance(book, 'p1')).toBe(1);
    expect(markPaid(book, 'c1')).toEqual({ ok: false, why: 'wrong-state' });
    expect(markPaid(book, 'zz')).toEqual({ ok: false, why: 'no-cash-in' });
  });

  it('a token is asked once, only for a finished list whose prize was a token', () => {
    let book = earned();
    expect(askCashIn(book, { id: 'c1', player: 'p1', item: { kind: 'token', list: 'l1' } })).toEqual({ ok: false, why: 'no-token' });
    book = ok(askCashIn(book, { id: 'c1', player: 'p1', item: { kind: 'token', list: 'l2' } }));
    expect(askCashIn(book, { id: 'c2', player: 'p1', item: { kind: 'token', list: 'l2' } })).toEqual({ ok: false, why: 'no-token' });
    expect(cashInCents(book, book.cashIns[0]!)).toBe(0);
    book = ok(markPaid(book, 'c1'));
    expect(book.history.at(-1)).toEqual({ kind: 'granted', player: 'p1', ref: 'l1', coins: 3, balance: 3, cents: 50 });
    expect(askCashIn(book, { id: 'c1', player: 'p1', item: { kind: 'errand-coins', count: 1 } })).toEqual({ ok: false, why: 'same-id' });
  });

  // Covers ft_Y_17.AC10.
  it('ft_Y_17.AC10 a cash-in of more coins than the history granted is a mismatch', () => {
    let book = earned();
    book = ok(askCashIn(book, { id: 'c1', player: 'p1', item: { kind: 'errand-coins', count: 4 } }));
    expect(cashInMismatch(book, book.cashIns[0]!)).toBe(true);
    book = ok(askCashIn(book, { id: 'c2', player: 'p2', item: { kind: 'errand-coins', count: 1 } }));
    expect(cashInMismatch(book, book.cashIns[1]!)).toBe(true);
    expect(markPaid(book, 'c1')).toEqual({ ok: false, why: 'mismatch' });
  });

  it('a cash-in is asked only by a player the game told about', () => {
    expect(askCashIn(earned(), { id: 'c1', player: 'nobody', item: { kind: 'errand-coins', count: 1 } })).toEqual({ ok: false, why: 'no-player' });
  });

  // Covers ft_Y_17.AC10.
  it('ft_Y_17.AC10 two open asks that together pass the balance are both a mismatch', () => {
    let book = ok(askCashIn(earned(), { id: 'c1', player: 'p1', item: { kind: 'errand-coins', count: 2 } }));
    expect(cashInMismatch(book, book.cashIns[0]!)).toBe(false);
    book = ok(askCashIn(book, { id: 'c2', player: 'p1', item: { kind: 'errand-coins', count: 2 } }));
    expect(book.cashIns.map((c) => cashInMismatch(book, c))).toEqual([true, true]);
  });

  // Covers ft_Y_17.AC10.
  it('ft_Y_17.AC10 a history changed by hand (a balance that does not follow) makes every cash-in of that player a mismatch', () => {
    let book = ok(askCashIn(earned(), { id: 'c1', player: 'p1', item: { kind: 'errand-coins', count: 1 } }));
    expect(historyIntact(book, 'p1')).toBe(true);
    const forged: ErrandBook = { ...book, history: [{ ...book.history[0]!, coins: 30 }] };
    expect(historyIntact(forged, 'p1')).toBe(false);
    expect(cashInMismatch(forged, forged.cashIns[0]!)).toBe(true);
    book = ok(markPaid(book, 'c1'));
    expect(historyIntact(book, 'p1')).toBe(true);
  });
});

describe('errands from home: settings', () => {
  it('an errand coin is worth 50 cents unless the parent picks another value of the scale', () => {
    expect(emptyBook().coinCents).toBe(50);
    expect(COIN_PRESETS).toEqual([50, 100, 150, 200]);
    for (const cents of COIN_PRESETS) expect(ok(setCoinCents(emptyBook(), cents)).coinCents).toBe(cents);
    expect(setCoinCents(emptyBook(), 120)).toEqual({ ok: false, why: 'bad-value' });
    expect(setCoinCents(emptyBook(), 0)).toEqual({ ok: false, why: 'bad-value' });
  });

  it('the game tells the players by id and name; names are length-limited', () => {
    expect(setPlayers(emptyBook(), [{ id: 'p1', name: 'x'.repeat(41) }])).toEqual({ ok: false, why: 'bad-value' });
    expect(ok(setPlayers(emptyBook(), players)).players).toEqual(players);
  });
});

describe('errands from home: saved errands', () => {
  it('the parent saves an errand (picture, words, line) to pick again for a later list', () => {
    const saved = ok(saveErrand(base, { picture: 'clothes', words: 'clean clothes in the wardrobe', line: 'the socks too' }));
    expect(saved.saved).toEqual([{ id: 's1', picture: 'clothes', words: 'clean clothes in the wardrobe', line: 'the socks too' }]);
    const two = ok(saveErrand(saved, { picture: 'bed', words: 'make the bed' }));
    expect(two.saved.map((s) => s.id)).toEqual(['s1', 's2']);
    // the same picture and words again: kept once
    expect(ok(saveErrand(two, { picture: 'bed', words: 'make the bed' })).saved).toHaveLength(2);
    expect(ok(forgetErrand(two, 's1')).saved.map((s) => s.id)).toEqual(['s2']);
    expect(forgetErrand(two, 's9')).toEqual({ ok: false, why: 'no-errand' });
  });

  it('a saved errand is length-limited, and there are at most a few', () => {
    expect(saveErrand(base, { picture: 'bed', words: 'x'.repeat(61) })).toEqual({ ok: false, why: 'bad-value' });
    expect(saveErrand(base, { picture: 'bed', words: '  ' })).toEqual({ ok: false, why: 'bad-value' });
    let book = base;
    for (let i = 0; i < MAX_SAVED; i++) book = ok(saveErrand(book, { picture: 'other', words: `errand ${i}` }));
    expect(saveErrand(book, { picture: 'other', words: 'one more' })).toEqual({ ok: false, why: 'full' });
  });

  it('a book written before saved errands reads with none', () => {
    const old: Record<string, unknown> = { ...emptyBook() };
    delete old['saved'];
    expect(errandBookSchema.parse(old).saved).toEqual([]);
  });
});

describe('errands from home: a list of duties with no prize', () => {
  it('a list with no prize closes with nothing granted and no token to cash in', () => {
    let book = delivered({ prize: { kind: 'none' } });
    for (const e of ['e1', 'e2']) book = ok(confirmErrand(ok(tickErrand(book, 'l1', e)), 'l1', e));
    book = ok(prizeGiven(book, 'l1'));
    expect(book.lists[0]?.state).toBe('prized');
    expect(book.history).toEqual([]);
    expect(coinBalance(book, 'p1')).toBe(0);
    expect(askCashIn(book, { id: 'c1', player: 'p1', item: { kind: 'token', list: 'l1' } })).toEqual({ ok: false, why: 'no-token' });
  });
});

describe('errands from home: following up on any errand (ft_Y_17.AC13)', () => {
  // Covers ft_Y_17.AC13.
  it('ft_Y_17.AC13 the parent reminds an errand not ticked yet: it stays open and the carrier owes a line once', () => {
    let book = ok(remindErrand(delivered(), 'l1', 'e2'));
    expect(openListOf(book, 'p1')!.errands[1]).toMatchObject({ state: 'open', lineOwed: true });
    expect(openListOf(book, 'p1')!.errands[1]!.ready).toBeUndefined();
    book = ok(lineSaid(book, 'l1', 'e2'));
    expect(openListOf(book, 'p1')!.errands[1]).toMatchObject({ state: 'open', lineOwed: false });
    // a sent-back errand can be reminded again; a ticked one is sent back instead, a confirmed one is sealed
    book = ok(sendBack(ok(tickErrand(book, 'l1', 'e1')), 'l1', 'e1'));
    book = ok(lineSaid(book, 'l1', 'e1'));
    expect(openListOf(ok(remindErrand(book, 'l1', 'e1')), 'p1')!.errands[0]).toMatchObject({ state: 'sent-back', lineOwed: true });
    book = ok(tickErrand(book, 'l1', 'e1'));
    expect(remindErrand(book, 'l1', 'e1')).toEqual({ ok: false, why: 'wrong-state' });
    expect(remindErrand(ok(confirmErrand(book, 'l1', 'e1')), 'l1', 'e1')).toEqual({ ok: false, why: 'wrong-state' });
    expect(remindErrand(ok(sendList(base, draft())), 'l1', 'e1')).toEqual({ ok: false, why: 'wrong-state' });
  });

  // Covers ft_Y_17.AC13.
  it('ft_Y_17.AC13 a reminder or a send-back carries a ready line the parent picks at that moment; said, it is cleared', () => {
    expect(READY_LINES.length).toBeGreaterThanOrEqual(3);
    let book = ok(remindErrand(delivered(), 'l1', 'e1', 'not-yet'));
    expect(openListOf(book, 'p1')!.errands[0]).toMatchObject({ lineOwed: true, ready: 'not-yet', line: 'the pillow too' });
    book = ok(lineSaid(book, 'l1', 'e1'));
    expect(openListOf(book, 'p1')!.errands[0]!.ready).toBeUndefined();
    book = ok(sendBack(ok(tickErrand(book, 'l1', 'e1')), 'l1', 'e1', 'help'));
    expect(openListOf(book, 'p1')!.errands[0]).toMatchObject({ state: 'sent-back', ready: 'help' });
    // the written line again: the ready one picked before is dropped
    book = ok(remindErrand(book, 'l1', 'e1'));
    expect(openListOf(book, 'p1')!.errands[0]!.ready).toBeUndefined();
    expect(errandBookSchema.safeParse({ ...book, lists: [{ ...book.lists[0]!, errands: [{ ...book.lists[0]!.errands[0]!, ready: 'shout' }] }] }).success).toBe(false);
  });
});

describe('errands from home: taking back or changing a sent list (ft_Y_17.AC14)', () => {
  // Covers ft_Y_17.AC14.
  it('ft_Y_17.AC14 taken back, a waiting or delivered list closes with nothing granted, and a new one can be sent', () => {
    for (const start of [ok(sendList(base, draft())), ok(tickErrand(delivered(), 'l1', 'e1'))]) {
      const book = ok(takeBack(start, 'l1'));
      expect(book.lists[0]!.state).toBe('withdrawn');
      expect(openListOf(book, 'p1')).toBeUndefined();
      expect(book.history).toEqual([]);
      expect(sendList(book, draft({ id: 'l2' })).ok).toBe(true);
      expect(takeBack(book, 'l1')).toEqual({ ok: false, why: 'wrong-state' });
      expect(tickErrand(book, 'l1', 'e2')).toEqual({ ok: false, why: 'wrong-state' });
    }
    // a complete list owes its prize: it is not taken back (nothing earned is taken away)
    let done = delivered();
    for (const e of ['e1', 'e2']) done = ok(confirmErrand(ok(tickErrand(done, 'l1', e)), 'l1', e));
    expect(takeBack(done, 'l1')).toEqual({ ok: false, why: 'wrong-state' });
    expect(takeBack(base, 'nope')).toEqual({ ok: false, why: 'no-list' });
  });

  // Covers ft_Y_17.AC14.
  it('ft_Y_17.AC14 a changed list keeps the errands it keeps (state and all), adds new ones open, and drops the rest', () => {
    let book = ok(confirmErrand(ok(tickErrand(delivered(), 'l1', 'e1')), 'l1', 'e1'));
    book = ok(tickErrand(book, 'l1', 'e2'));
    book = ok(changeList(book, 'l1', {
      carrier: { kind: 'visitor', id: 'cinema-operator' }, prize: { kind: 'game-coins', count: 5 },
      errands: [{ keep: 'e2', picture: 'dishes', words: 'all the dishes' }, { picture: 'trash', words: 'trash', line: 'the bin too' }],
    }));
    const list = openListOf(book, 'p1')!;
    expect(list).toMatchObject({ id: 'l1', state: 'delivered', carrier: { kind: 'visitor', id: 'cinema-operator' }, prize: { kind: 'game-coins', count: 5 } });
    expect(list.errands.map((e) => [e.id, e.state, e.words])).toEqual([['e2', 'ticked', 'all the dishes'], ['e3', 'open', 'trash']]);
    // only confirmed errands left: the list is complete and the carrier brings the prize
    book = ok(confirmErrand(book, 'l1', 'e2'));
    book = ok(changeList(book, 'l1', { carrier: list.carrier, prize: list.prize, errands: [{ keep: 'e2', picture: 'dishes', words: 'all the dishes' }] }));
    expect(openListOf(book, 'p1')!.state).toBe('complete');
    expect(changeList(book, 'l1', { carrier: list.carrier, prize: list.prize, errands: [{ picture: 'bed', words: 'bed' }] })).toEqual({ ok: false, why: 'wrong-state' });
  });

  it('a change refuses an errand kept twice or one the list does not hold, and the limits of a new list', () => {
    const book = delivered();
    const change = (errands: Parameters<typeof changeList>[2]['errands']) => changeList(book, 'l1', { carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands });
    expect(change([{ keep: 'e1', picture: 'bed', words: 'a' }, { keep: 'e1', picture: 'bed', words: 'b' }])).toEqual({ ok: false, why: 'bad-list' });
    expect(change([{ keep: 'e9', picture: 'bed', words: 'a' }])).toEqual({ ok: false, why: 'bad-list' });
    expect(change([])).toEqual({ ok: false, why: 'bad-list' });
    expect(change([{ picture: 'bed', words: 'x'.repeat(61) }])).toEqual({ ok: false, why: 'bad-list' });
    // a waiting list stays waiting for its carrier
    expect(openListOf(ok(changeList(ok(sendList(base, draft())), 'l1', { carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [{ picture: 'bed', words: 'a' }] })), 'p1')!.state).toBe('sent');
  });
});

describe('errands from home: declining a cash-in (ft_Y_17.AC15)', () => {
  // Covers ft_Y_17.AC15.
  it('ft_Y_17.AC15 declined, the ask closes and the coins or the token are the student\'s to ask again; nothing is paid', () => {
    let book = ok(askCashIn(earned(), { id: 'c1', player: 'p1', item: { kind: 'errand-coins', count: 3 } }));
    book = ok(askCashIn(book, { id: 'c2', player: 'p1', item: { kind: 'token', list: 'l2' } }));
    book = ok(declineCashIn(ok(declineCashIn(book, 'c1')), 'c2'));
    expect(book.cashIns).toEqual([]);
    expect(coinBalance(book, 'p1')).toBe(3);
    expect(askCashIn(book, { id: 'c3', player: 'p1', item: { kind: 'token', list: 'l2' } }).ok).toBe(true);
    expect(declineCashIn(book, 'c1')).toEqual({ ok: false, why: 'no-cash-in' });
    const paid = ok(markPaid(ok(askCashIn(book, { id: 'c4', player: 'p1', item: { kind: 'errand-coins', count: 1 } })), 'c4'));
    expect(declineCashIn(paid, 'c4')).toEqual({ ok: false, why: 'wrong-state' });
  });

  // Covers ft_Y_17.AC15.
  it('ft_Y_17.AC15 a cash-in shown as a mismatch can be declined', () => {
    const book = ok(askCashIn(earned(), { id: 'c1', player: 'p1', item: { kind: 'errand-coins', count: 9 } }));
    expect(cashInMismatch(book, book.cashIns[0]!)).toBe(true);
    expect(ok(declineCashIn(book, 'c1')).cashIns).toEqual([]);
  });
});

describe('errands from home: a coin is worth what it was worth the day it was earned (ft_Y_17.AC17)', () => {
  // Covers ft_Y_17.AC17.
  it('ft_Y_17.AC17 each grant keeps the coin value of its day; a cash-in pays the oldest coins first at their own value', () => {
    let book = ok(setCoinCents(base, 100));
    const finish = (b: ErrandBook, id: string, count: number) => {
      let next = ok(deliverList(ok(sendList(b, draft({ id, prize: { kind: 'errand-coins', count }, errands: [{ picture: 'bed', words: 'bed' }] }))), id));
      next = ok(confirmErrand(ok(tickErrand(next, id, 'e1')), id, 'e1'));
      return ok(prizeGiven(next, id));
    };
    book = finish(book, 'l1', 2);
    expect(book.history.at(-1)).toMatchObject({ kind: 'granted', coins: 2, cents: 100 });
    book = finish(ok(setCoinCents(book, 200)), 'l2', 2);
    expect(book.history.at(-1)).toMatchObject({ kind: 'granted', coins: 2, cents: 200 });
    // a later change of value changes no coin already earned
    book = ok(setCoinCents(book, 50));
    book = ok(askCashIn(book, { id: 'c1', player: 'p1', item: { kind: 'errand-coins', count: 3 } }));
    expect(cashInCents(book, book.cashIns[0]!)).toBe(100 + 100 + 200);
    book = ok(markPaid(book, 'c1'));
    book = ok(askCashIn(book, { id: 'c2', player: 'p1', item: { kind: 'errand-coins', count: 1 } }));
    expect(cashInCents(book, book.cashIns.at(-1)!)).toBe(200);
    // a paid cash-in keeps the sum it was paid at
    expect(cashInCents(book, book.cashIns[0]!)).toBe(400);
  });

  it('ft_Y_17.AC17 a cash-in turned down after a later one was paid gives its own coins back: what was earned is paid, no more', () => {
    const steps = [50, 100, 150].map((cents, i) => (book: ErrandBook) => {
      const id = `l${i + 1}`;
      const sent = ok(deliverList(ok(sendList(ok(setCoinCents(book, cents)), draft({ id, prize: { kind: 'errand-coins', count: 2 }, errands: [{ words: 'bed', tick: 'free' }] }))), id));
      return ok(askCashIn(ok(prizeGiven(ok(tickErrand(sent, id, 'e1')), id)), { id: `c${i + 1}`, player: 'p1', item: { kind: 'errand-coins', count: 2 } }));
    });
    const sum = (book: ErrandBook, id: string) => cashInCents(book, book.cashIns.find((c) => c.id === id)!);
    let book = ok(declineCashIn(ok(markPaid(steps.reduce((b, step) => step(b), base), 'c3')), 'c1'));
    expect([sum(book, 'c3'), sum(book, 'c2')]).toEqual([300, 100]);
    book = ok(askCashIn(book, { id: 'c4', player: 'p1', item: { kind: 'errand-coins', count: 2 } }));
    for (const id of ['c4', 'c2']) book = ok(markPaid(book, id));
    expect([sum(book, 'c2'), sum(book, 'c3'), sum(book, 'c4')]).toEqual([100, 300, 200]);
    expect(errandBookSchema.safeParse(book).success).toBe(true);
  });

  it('ft_Y_17.AC17 two open cash-ins come to the same euros whichever is paid first', () => {
    const give = (book: ErrandBook, id: string) => {
      const sent = ok(deliverList(ok(sendList(book, draft({ id, prize: { kind: 'errand-coins', count: 2 }, errands: [{ words: 'bed', tick: 'free' }] }))), id));
      return ok(prizeGiven(ok(tickErrand(sent, id, 'e1')), id));
    };
    const ask = (book: ErrandBook, id: string) => ok(askCashIn(book, { id, player: 'p1', item: { kind: 'errand-coins', count: 2 } }));
    const sum = (book: ErrandBook, id: string) => cashInCents(book, book.cashIns.find((c) => c.id === id)!);
    // two coins at 50 cents asked, then two at a euro
    const book = ask(give(ok(setCoinCents(ask(give(base, 'l1'), 'c1'), 100)), 'l2'), 'c2');
    expect([sum(book, 'c1'), sum(book, 'c2')]).toEqual([100, 200]);
    const later = ok(markPaid(book, 'c2'));
    expect([sum(later, 'c1'), sum(later, 'c2')]).toEqual([100, 200]);
    const both = ok(markPaid(later, 'c1'));
    expect([sum(both, 'c1'), sum(both, 'c2')]).toEqual([100, 200]);
    // the next coins earned start after both
    expect(sum(ask(give(ok(setCoinCents(both, 150)), 'l3'), 'c3'), 'c3')).toBe(300);
  });

  it('a grant written before coins kept their value counts at the value set now', () => {
    let book = ok(askCashIn(earned(), { id: 'c1', player: 'p1', item: { kind: 'errand-coins', count: 2 } }));
    book = { ...book, history: book.history.map((h) => { const old = { ...h }; delete old.cents; return old; }) };
    expect(cashInCents(ok(setCoinCents(book, 150)), book.cashIns[0]!)).toBe(300);
  });
});
