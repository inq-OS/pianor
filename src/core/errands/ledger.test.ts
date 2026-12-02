import { describe, expect, it } from 'vitest';
import { askCashIn, confirmErrand, setCoinCents, deliverList, emptyBook, markPaid, prizeGiven, sendList, setPlayers, tickErrand, type ErrandBook, type Ledger, type LedgerEntry, type Step } from './errands';
import { ledgerAdds, ledgerBaseline, ledgerMismatches, ledgerTroubles, restartLedger, withLedger, type LedgerCheck } from './ledger';

const ok = (step: Step): ErrandBook => {
  if (!step.ok) throw new Error(step.why);
  return step.book;
};
/** A stand-in signer: the record itself, with a mark in place of a signature. */
const sign = (seq: number, entries: readonly LedgerEntry[]): Ledger => ({ seq, entries: [...entries], mac: '0'.repeat(64) });
const fromBook = (book: ErrandBook): LedgerCheck => (book.ledger ? { ok: true, seq: book.ledger.seq, entries: book.ledger.entries } : { ok: false, why: 'none' });

/** A delivered list of one errand ticked by the student, worth 3 coins. */
function ticked(): ErrandBook {
  let book = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }]));
  book = ok(sendList(book, { id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'errand-coins', count: 3 }, errands: [{ picture: 'bed', words: 'voodi' }] }));
  book = ok(deliverList(book, 'l1'));
  const errand = book.lists[0]!.errands[0]!.id;
  return ok(tickErrand(book, 'l1', errand));
}

/** The phone's change: the rule, then the record. */
const phone = (book: ErrandBook, rule: (b: ErrandBook) => Step): ErrandBook => withLedger(book, ok(rule(book)), fromBook(book), sign);

describe('the phones\' coin record (SEC-12)', () => {
  it('a list the phone completes is owed, a cash-in it marks paid is paid; the history then matches', () => {
    let book = ticked();
    book = phone(book, (b) => confirmErrand(b, 'l1', b.lists[0]!.errands[0]!.id));
    expect(book.ledger?.entries).toEqual([{ kind: 'granted', player: 'p1', ref: 'l1', coins: 3, cents: 50 }]);
    expect(book.ledger?.seq).toBe(1);
    // the game gives the prize: the history line matches the record
    book = ok(prizeGiven(book, 'l1'));
    expect(ledgerMismatches(book, book.ledger!.entries).size).toBe(0);
    book = ok(askCashIn(book, { id: 'c1', player: 'p1', item: { kind: 'errand-coins', count: 2 } }));
    book = phone(book, (b) => markPaid(b, 'c1'));
    expect(book.ledger?.seq).toBe(2);
    expect(book.ledger?.entries.at(-1)).toEqual({ kind: 'paid', player: 'p1', ref: 'c1', coins: 2 });
    expect(ledgerMismatches(book, book.ledger!.entries).size).toBe(0);
  });

  it('a prize the record does not back, coins changed by hand or a payment removed by hand show as a mismatch of that player', () => {
    let book = phone(ticked(), (b) => confirmErrand(b, 'l1', b.lists[0]!.errands[0]!.id));
    book = ok(prizeGiven(book, 'l1'));
    const entries = book.ledger!.entries;
    // a list made complete on the laptop and its prize given: no line in the record
    const forged: ErrandBook = { ...book, history: [...book.history, { kind: 'granted', player: 'p1', ref: 'l9', coins: 50, balance: 53 }] };
    expect([...ledgerMismatches(forged, entries)]).toEqual(['p1']);
    const more: ErrandBook = { ...book, history: [{ ...book.history[0]!, coins: 30, balance: 30 }] };
    expect([...ledgerMismatches(more, entries)]).toEqual(['p1']);
    const paid = [...entries, { kind: 'paid' as const, player: 'p1', ref: 'c1', coins: 2 }];
    expect([...ledgerMismatches(book, paid)]).toEqual(['p1']);
    // a coin made worth more by hand: the cash-in would pay more
    const dearer: ErrandBook = { ...book, history: [{ ...book.history[0]!, cents: 200 }] };
    expect([...ledgerMismatches(dearer, entries)]).toEqual(['p1']);
  });

  it('a coin value the phone sets applies to grants whose prize is not given yet, as the game values them when it gives it', () => {
    let book = phone(ticked(), (b) => confirmErrand(b, 'l1', b.lists[0]!.errands[0]!.id));
    book = phone(book, (b) => setCoinCents(b, 100));
    expect(book.ledger?.entries[0]?.cents).toBe(100);
    book = ok(prizeGiven(book, 'l1'));
    expect(ledgerMismatches(book, book.ledger!.entries).size).toBe(0);
  });

  it('a list already complete when the phone changes the book gets no line from it', () => {
    const book = ticked();
    const complete: ErrandBook = { ...book, lists: book.lists.map((l) => ({ ...l, state: 'complete' as const, errands: l.errands.map((e) => ({ ...e, state: 'confirmed' as const })) })) };
    expect(ledgerAdds(complete, complete)).toEqual([]);
  });

  it('a history with no record behind it (the record removed by hand) shows until the parent accepts the coins; a changed record is left as it is', () => {
    const book: ErrandBook = { ...ticked(), history: [{ kind: 'granted', player: 'p1', ref: 'l0', coins: 4, balance: 4 }] };
    expect([...ledgerTroubles(book, { ok: false, why: 'none' })]).toEqual(['p1']);
    const first = phone(book, (b) => confirmErrand(b, 'l1', b.lists[0]!.errands[0]!.id));
    expect(first.ledger).toBeUndefined();
    const accepted = restartLedger(book, 1, sign);
    expect(ledgerTroubles(accepted, fromBook(accepted)).size).toBe(0);
    const after = ok(confirmErrand(book, 'l1', book.lists[0]!.errands[0]!.id));
    expect(withLedger(book, after, { ok: false, why: 'changed' }, sign)).toBe(after);
    expect(restartLedger(book, 7, sign).ledger).toEqual({ seq: 7, entries: ledgerBaseline(book), mac: '0'.repeat(64) });
  });

  it('a change that adds nothing leaves the record as it is', () => {
    const book = phone(ticked(), (b) => confirmErrand(b, 'l1', b.lists[0]!.errands[0]!.id));
    const next = withLedger(book, ok(setPlayers(book, [{ id: 'p1', name: 'B' }])), fromBook(book), sign);
    expect(next.ledger).toBe(book.ledger);
  });
});
