/**
 * Errands from home (ft_Y_17, d313): a parent's list of real-life errands, the states each errand goes through, the carrier who
 * brings the list, the prize a finished list pays, cash-in requests and the history of errand coins. The game and the parent's
 * page both change the book only through these rules; the local servers only store it (`homeFile.ts`). Errands never give XP
 * and touch nothing in play (AX-0, d267). Pure.
 * AX-3 provisional: at most 8 errands a list, one open list per player, an errand coin worth 50 cents by default
 * (TODO(architect, R3) in ft_Y_17).
 */
import { z } from 'zod';
import { idSchema } from '../contracts';

export const MAX_ERRANDS = 8;
/** The pictures a parent picks an errand by, the treats a token stands for, and the custom visitors (ids of the painter's pictures). */
export const ERRAND_PICTURES = ['bed', 'dishes', 'teeth', 'tidy-room', 'trash', 'homework', 'pet', 'shoes', 'laundry', 'clothes', 'table', 'plants', 'other'] as const;
export const TOKENS = ['movie-cassette', 'ice-cream', 'ticket'] as const;
export const VISITORS = ['cinema-operator', 'ice-cream-seller'] as const;
export const DEFAULT_COIN_CENTS = 50;
/** The values the parent picks an errand coin's worth from, in cents (the parent's page offers only these). */
export const COIN_PRESETS = [50, 100, 150, 200] as const;

/** Text the parent typed: shown as text only, never as markup (Security in the feature file); no control characters. */
function parentText(max: number) {
  return z.string().min(1).max(max).refine((text) => ![...text].some((c) => c.charCodeAt(0) < 0x20 || c.charCodeAt(0) === 0x7f), 'no control characters');
}

/** The student ticks (and may untick), the parent confirms (sealed) or sends back (open again). */
export const errandStateSchema = z.enum(['open', 'ticked', 'confirmed', 'sent-back']);
export type ErrandState = z.infer<typeof errandStateSchema>;

export const errandSchema = z.strictObject({
  /** `e1`, `e2`, ... in the list's order. */
  id: idSchema,
  /** The errand's picture (the painter draws them; TODO(painter) in ft_Y_17). */
  picture: z.enum(ERRAND_PICTURES),
  words: parentText(60),
  /** The follow-up line the carrier says once after a send-back; a plain default when the parent wrote none. */
  line: z.exactOptional(parentText(120)),
  state: errandStateSchema,
  /** Sent back, and the carrier has not yet come with the line. */
  lineOwed: z.boolean(),
});
export type Errand = z.infer<typeof errandSchema>;

/** Who brings the list, its follow-ups and its prize: Kiur, a wanderer (ft_1_37), or a custom visitor drawn for a treat. */
export const carrierSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('kiur') }),
  z.strictObject({ kind: z.literal('wanderer'), id: idSchema }),
  z.strictObject({ kind: z.literal('visitor'), id: z.enum(VISITORS) }),
]);
export type Carrier = z.infer<typeof carrierSchema>;

/** Game coins pile up in the purse (no shop yet); errand coins the parent trades for money; a token for a real-life treat. */
export const prizeSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('game-coins'), count: z.int().min(1).max(99) }),
  z.strictObject({ kind: z.literal('errand-coins'), count: z.int().min(1).max(99) }),
  z.strictObject({ kind: z.literal('token'), token: z.enum(TOKENS), words: z.exactOptional(parentText(60)) }),
  /** No prize: a list of the student's own duties (the parent's choice). */
  z.strictObject({ kind: z.literal('none') }),
]);
export type Prize = z.infer<typeof prizeSchema>;

/** sent: the carrier waits in the doorway; delivered: in the backpack; complete: all confirmed, the prize owed; prized: closed. */
export const listStateSchema = z.enum(['sent', 'delivered', 'complete', 'prized']);

export const errandListSchema = z.strictObject({
  id: idSchema,
  /** The player's profile id. */
  player: z.string().min(1).max(64),
  carrier: carrierSchema,
  prize: prizeSchema,
  errands: z.array(errandSchema).min(1).max(MAX_ERRANDS),
  state: listStateSchema,
});
export type ErrandList = z.infer<typeof errandListSchema>;

export const cashInSchema = z.strictObject({
  id: idSchema,
  player: z.string().min(1).max(64),
  item: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('errand-coins'), count: z.int().min(1).max(999) }),
    z.strictObject({ kind: z.literal('token'), list: idSchema }),
  ]),
  state: z.enum(['asked', 'paid']),
});
export type CashIn = z.infer<typeof cashInSchema>;

/** One line of the errand-coin history: coins granted by a list's prize or paid out by a cash-in, with the running balance. */
export const historyEntrySchema = z.strictObject({
  kind: z.enum(['granted', 'paid']),
  player: z.string().min(1).max(64),
  ref: idSchema,
  coins: z.int().min(1),
  balance: z.int(),
});
export type HistoryEntry = z.infer<typeof historyEntrySchema>;

export const playerSchema = z.strictObject({ id: z.string().min(1).max(64), name: z.string().min(1).max(40) });
export type Player = z.infer<typeof playerSchema>;

/** At most this many errands kept for later lists. AX-3 provisional (TODO(architect) in ft_Y_17). */
export const MAX_SAVED = 16;

/** An errand the parent saved to pick again for a later list: shown on the page as one more tile. */
export const savedErrandSchema = z.strictObject({
  /** `s1`, `s2`, ... */
  id: idSchema,
  picture: z.enum(ERRAND_PICTURES),
  words: parentText(60),
  line: z.exactOptional(parentText(120)),
});
export type SavedErrand = z.infer<typeof savedErrandSchema>;

export const errandBookSchema = z.strictObject({
  /** The players the game told about (`setPlayers`), so the parent can pick one. */
  players: z.array(playerSchema).max(16),
  /** What one errand coin is worth, in euro cents; only the parent's page shows sums. */
  coinCents: z.int().min(1).max(100_000),
  lists: z.array(errandListSchema),
  cashIns: z.array(cashInSchema),
  history: z.array(historyEntrySchema),
  /** Errands saved for later lists (none in a book written before they existed). */
  saved: z.array(savedErrandSchema).max(MAX_SAVED).default([]),
});
export type ErrandBook = z.infer<typeof errandBookSchema>;

export type Refusal =
  | 'bad-list' | 'bad-value' | 'list-open' | 'no-player' | 'same-id' | 'no-list' | 'no-errand' | 'wrong-state' | 'no-token'
  | 'no-cash-in' | 'mismatch' | 'full';
export type Step = { readonly ok: true; readonly book: ErrandBook } | { readonly ok: false; readonly why: Refusal };

const refuse = (why: Refusal): Step => ({ ok: false, why });
const done = (book: ErrandBook): Step => ({ ok: true, book });

export function emptyBook(): ErrandBook {
  return { players: [], coinCents: DEFAULT_COIN_CENTS, lists: [], cashIns: [], history: [], saved: [] };
}

/** The parent saves an errand for later lists; the same picture and words are kept once. */
export function saveErrand(book: ErrandBook, errand: Omit<SavedErrand, 'id'>): Step {
  const words = errand.words.trim();
  if (book.saved.some((s) => s.picture === errand.picture && s.words === words)) return done(book);
  if (book.saved.length >= MAX_SAVED) return refuse('full');
  const next = Math.max(0, ...book.saved.map((s) => Number(s.id.slice(1)) || 0)) + 1;
  const line = errand.line?.trim();
  const parsed = savedErrandSchema.safeParse({ id: `s${next}`, picture: errand.picture, words, ...(line ? { line } : {}) });
  return parsed.success ? done({ ...book, saved: [...book.saved, parsed.data] }) : refuse('bad-value');
}

/** The parent forgets a saved errand. */
export function forgetErrand(book: ErrandBook, id: string): Step {
  return book.saved.some((s) => s.id === id) ? done({ ...book, saved: book.saved.filter((s) => s.id !== id) }) : refuse('no-errand');
}

/** The game names its players (id and name) for the parent's page. */
export function setPlayers(book: ErrandBook, players: readonly Player[]): Step {
  const parsed = z.array(playerSchema).max(16).safeParse(players);
  return parsed.success ? done({ ...book, players: parsed.data }) : refuse('bad-value');
}

export function setCoinCents(book: ErrandBook, cents: number): Step {
  return (COIN_PRESETS as readonly number[]).includes(cents) ? done({ ...book, coinCents: cents }) : refuse('bad-value');
}

/** The player's list that is not closed yet (one at most). */
export function openListOf(book: ErrandBook, player: string): ErrandList | undefined {
  return book.lists.find((l) => l.player === player && l.state !== 'prized');
}

/** What the parent's page sends: the errands without ids or states. */
export interface ListDraft {
  readonly id: string;
  readonly player: string;
  readonly carrier: Carrier;
  readonly prize: Prize;
  readonly errands: readonly { readonly picture: string; readonly words: string; readonly line?: string }[];
}

export function sendList(book: ErrandBook, draft: ListDraft): Step {
  const parsed = errandListSchema.safeParse({
    id: draft.id, player: draft.player, carrier: draft.carrier, prize: draft.prize, state: 'sent',
    errands: draft.errands.map((e, i) => ({ ...e, id: `e${i + 1}`, state: 'open', lineOwed: false })),
  });
  if (!parsed.success) return refuse('bad-list');
  if (!book.players.some((p) => p.id === draft.player)) return refuse('no-player');
  if (book.lists.some((l) => l.id === draft.id)) return refuse('same-id');
  if (openListOf(book, draft.player)) return refuse('list-open');
  return done({ ...book, lists: [...book.lists, parsed.data] });
}

function withList(book: ErrandBook, listId: string, change: (list: ErrandList) => ErrandList | Refusal): Step {
  const list = book.lists.find((l) => l.id === listId);
  if (!list) return refuse('no-list');
  const next = change(list);
  if (typeof next === 'string') return refuse(next);
  return done({ ...book, lists: book.lists.map((l) => (l === list ? next : l)) });
}

/** The carrier's short play was good enough: the list is in the backpack. */
export function deliverList(book: ErrandBook, listId: string): Step {
  return withList(book, listId, (list) => (list.state === 'sent' ? { ...list, state: 'delivered' } : 'wrong-state'));
}

/** Change one errand of a delivered list, if its state is one of `from`. */
function errandStep(book: ErrandBook, listId: string, errandId: string, from: readonly ErrandState[], change: (e: Errand) => Errand): Step {
  return withList(book, listId, (list) => {
    if (list.state !== 'delivered') return 'wrong-state';
    const errand = list.errands.find((e) => e.id === errandId);
    if (!errand) return 'no-errand';
    if (!from.includes(errand.state)) return 'wrong-state';
    const errands = list.errands.map((e) => (e === errand ? change(e) : e));
    return { ...list, errands, state: errands.every((e) => e.state === 'confirmed') ? 'complete' : 'delivered' };
  });
}

/** The student ticks an open or sent-back errand. */
export function tickErrand(book: ErrandBook, listId: string, errandId: string): Step {
  return errandStep(book, listId, errandId, ['open', 'sent-back'], (e) => ({ ...e, state: 'ticked' }));
}

/** The student unticks: it is open again. */
export function untickErrand(book: ErrandBook, listId: string, errandId: string): Step {
  return errandStep(book, listId, errandId, ['ticked'], (e) => ({ ...e, state: 'open' }));
}

/** The parent confirms a ticked errand: sealed. The last one confirmed makes the list complete. */
export function confirmErrand(book: ErrandBook, listId: string, errandId: string): Step {
  return errandStep(book, listId, errandId, ['ticked'], (e) => ({ ...e, state: 'confirmed' }));
}

/** The parent sends a ticked errand back: open again, and the carrier owes the follow-up line once. */
export function sendBack(book: ErrandBook, listId: string, errandId: string): Step {
  return errandStep(book, listId, errandId, ['ticked'], (e) => ({ ...e, state: 'sent-back', lineOwed: true }));
}

/** The carrier came and said the follow-up line. */
export function lineSaid(book: ErrandBook, listId: string, errandId: string): Step {
  return withList(book, listId, (list) => {
    const errand = list.errands.find((e) => e.id === errandId);
    if (!errand) return 'no-errand';
    if (!errand.lineOwed) return 'wrong-state';
    return { ...list, errands: list.errands.map((e) => (e === errand ? { ...e, lineOwed: false } : e)) };
  });
}

/** The player's errand-coin balance: the last history line's running balance. */
export function coinBalance(book: ErrandBook, player: string): number {
  return book.history.filter((h) => h.player === player).at(-1)?.balance ?? 0;
}

function addHistory(book: ErrandBook, kind: HistoryEntry['kind'], player: string, ref: string, coins: number): ErrandBook {
  const balance = coinBalance(book, player) + (kind === 'granted' ? coins : -coins);
  return { ...book, history: [...book.history, { kind, player, ref, coins, balance }] };
}

/** The carrier gave the prize of a complete list: it closes, and errand coins go into the history. */
export function prizeGiven(book: ErrandBook, listId: string): Step {
  const step = withList(book, listId, (list) => (list.state === 'complete' ? { ...list, state: 'prized' } : 'wrong-state'));
  if (!step.ok) return step;
  const list = step.book.lists.find((l) => l.id === listId)!;
  return list.prize.kind === 'errand-coins' ? done(addHistory(step.book, 'granted', list.player, list.id, list.prize.count)) : step;
}

/** The student asks from the backpack to cash errand coins or a token in. A token: of a closed list, asked once. */
export function askCashIn(book: ErrandBook, ask: Omit<CashIn, 'state'>): Step {
  const parsed = cashInSchema.safeParse({ ...ask, state: 'asked' });
  if (!parsed.success) return refuse('bad-value');
  if (!book.players.some((p) => p.id === ask.player)) return refuse('no-player');
  if (book.cashIns.some((c) => c.id === ask.id)) return refuse('same-id');
  const item = parsed.data.item;
  if (item.kind === 'token') {
    const list = book.lists.find((l) => l.id === item.list && l.player === ask.player);
    const asked = book.cashIns.some((c) => c.item.kind === 'token' && c.item.list === item.list);
    if (!list || list.state !== 'prized' || list.prize.kind !== 'token' || asked) return refuse('no-token');
  }
  return done({ ...book, cashIns: [...book.cashIns, parsed.data] });
}

/**
 * The parent paid or gave the treat: the items leave the backpack, and paid coins go into the history. A mismatch is never
 * marked paid (ft_Y_17.AC10): the history, not the request, says what the student holds.
 */
export function markPaid(book: ErrandBook, cashInId: string): Step {
  const ask = book.cashIns.find((c) => c.id === cashInId);
  if (!ask) return refuse('no-cash-in');
  if (ask.state !== 'asked') return refuse('wrong-state');
  if (cashInMismatch(book, ask)) return refuse('mismatch');
  const next = { ...book, cashIns: book.cashIns.map((c) => (c === ask ? { ...c, state: 'paid' as const } : c)) };
  return done(ask.item.kind === 'errand-coins' ? addHistory(next, 'paid', ask.player, ask.id, ask.item.count) : next);
}

/** The sum of a cash-in in euro cents (a token has none). */
export function cashInCents(book: ErrandBook, ask: CashIn): number {
  return ask.item.kind === 'errand-coins' ? ask.item.count * book.coinCents : 0;
}

/** Whether each history line of the player follows from the one before (a line changed by hand breaks the chain). */
export function historyIntact(book: ErrandBook, player: string): boolean {
  let balance = 0;
  for (const h of book.history) {
    if (h.player !== player) continue;
    balance += h.kind === 'granted' ? h.coins : -h.coins;
    if (h.balance !== balance) return false;
  }
  return true;
}

/**
 * A cash-in asking, with the player's other open asks, for more errand coins than the history granted, or of a player whose
 * history was changed by hand (ft_Y_17.AC10).
 */
export function cashInMismatch(book: ErrandBook, ask: CashIn): boolean {
  if (!historyIntact(book, ask.player)) return true;
  if (ask.item.kind !== 'errand-coins' || ask.state !== 'asked') return false;
  const asked = book.cashIns.reduce((sum, c) => sum + (c.player === ask.player && c.state === 'asked' && c.item.kind === 'errand-coins' ? c.item.count : 0), 0);
  return asked > coinBalance(book, ask.player);
}
