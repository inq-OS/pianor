/**
 * The phones' own record of errand coins (SEC-12 in docs/home-network-security.md): a parent's phone writes down what it made
 * owed (a list it completed whose prize is errand coins) and what it paid (a cash-in of coins it marked paid), and signs the
 * record with a key only the phones hold (`src/io/home/ledgerSeal.ts`). The laptop keeps the record in the book but cannot
 * change it unseen, so a history line written or removed by hand on the laptop shows as a mismatch on the phone. Pure: the
 * signing is passed in.
 */
import type { ErrandBook, HistoryEntry, Ledger, LedgerEntry } from './errands';

/** A record read and checked by the phone: none yet, signed and not older than one the phone saw, or changed. */
export type LedgerCheck =
  | { readonly ok: true; readonly seq: number; readonly entries: readonly LedgerEntry[] }
  | { readonly ok: false; readonly why: 'none' | 'changed' };

export type LedgerSigner = (seq: number, entries: readonly LedgerEntry[]) => Ledger;

const entryOf = (h: HistoryEntry | LedgerEntry): LedgerEntry =>
  ({ kind: h.kind, player: h.player, ref: h.ref, coins: h.coins, ...(h.cents === undefined ? {} : { cents: h.cents }) });
const keyOf = (e: LedgerEntry) => `${e.kind}\n${e.player}\n${e.ref}\n${e.coins}\n${e.cents ?? ''}`;
const closed = (state: string | undefined) => state === 'complete' || state === 'prized';

/** What a change the phone made, from `before` to `after`, adds to the record. */
export function ledgerAdds(before: ErrandBook, after: ErrandBook): LedgerEntry[] {
  const adds: LedgerEntry[] = [];
  for (const list of after.lists) {
    if (list.prize.kind !== 'errand-coins' || !closed(list.state)) continue;
    // a list already complete before this change was not completed by this phone: it gets no line here
    if (closed(before.lists.find((l) => l.id === list.id)?.state)) continue;
    adds.push({ kind: 'granted', player: list.player, ref: list.id, coins: list.prize.count, cents: after.coinCents });
  }
  for (const ask of after.cashIns) {
    if (ask.state !== 'paid' || ask.item.kind !== 'errand-coins') continue;
    if (before.cashIns.find((c) => c.id === ask.id)?.state === 'paid') continue;
    adds.push({ kind: 'paid', player: ask.player, ref: ask.id, coins: ask.item.count });
  }
  return adds;
}

/** The record a first phone starts from: the history as it stands (trusted once, when no phone has kept a record yet). */
export function ledgerBaseline(book: ErrandBook): LedgerEntry[] {
  return book.history.map(entryOf);
}

/**
 * The players whose coin history the record does not back: a history line the record lacks (or with other coins), or a
 * payment in the record that the history lost (coins given back by hand). Coins owed by the record but not in the history
 * yet are fine: the carrier has not brought the prize.
 */
export function ledgerMismatches(book: ErrandBook, entries: readonly LedgerEntry[]): ReadonlySet<string> {
  const left = new Map<string, { entry: LedgerEntry; count: number }>();
  for (const e of entries) {
    const found = left.get(keyOf(e));
    if (found) found.count++;
    else left.set(keyOf(e), { entry: e, count: 1 });
  }
  const bad = new Set<string>();
  for (const h of book.history) {
    const found = left.get(keyOf(entryOf(h)));
    if (found && found.count > 0) found.count--;
    else bad.add(h.player);
  }
  for (const { entry, count } of left.values()) if (entry.kind === 'paid' && count > 0) bad.add(entry.player);
  return bad;
}

/**
 * The book a phone writes after its change: the record with what the change adds, signed again. A coin value the phone sets
 * applies to the grants whose prize is not given yet (the game values a coin when it gives the prize). With no record, one
 * starts by itself only over an empty history; a history with no record behind it, or a record that was changed, is left
 * as it is (nothing is signed over it until the parent accepts the coins, `restartLedger`).
 */
export function withLedger(before: ErrandBook, after: ErrandBook, check: LedgerCheck, sign: LedgerSigner): ErrandBook {
  if (!check.ok && (check.why === 'changed' || before.history.length > 0)) return after;
  const adds = ledgerAdds(before, after);
  let base = check.ok ? check.entries : [];
  const revalued = after.coinCents !== before.coinCents;
  if (revalued) {
    base = base.map((e) => (e.kind === 'granted' && after.lists.find((l) => l.id === e.ref)?.state === 'complete' ? { ...e, cents: after.coinCents } : e));
  }
  if (check.ok && adds.length === 0 && !revalued) return after;
  return { ...after, ledger: sign(check.ok ? check.seq + 1 : 1, [...base, ...adds]) };
}

/** The players whose coins the record does not back: per `ledgerMismatches`; with no record or a changed one, every player with a history. */
export function ledgerTroubles(book: ErrandBook, check: LedgerCheck): ReadonlySet<string> {
  if (check.ok) return ledgerMismatches(book, check.entries);
  return new Set(book.history.map((h) => h.player));
}

/** The parent starts the record again from the history as it stands, after checking it (`seq` above any the phone saw). */
export function restartLedger(book: ErrandBook, seq: number, sign: LedgerSigner): ErrandBook {
  return { ...book, ledger: sign(seq, ledgerBaseline(book)) };
}
