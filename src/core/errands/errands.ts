/**
 * Errands from home (ft_Y_17, d313): a parent's list of real-life errands, the states each errand goes through, the carrier who
 * brings the list, the prize a finished list pays, cash-in requests and the history of errand coins. The game and the parent's
 * page both change the book only through these rules; the local servers only store it (`homeFile.ts`). Errands never give XP
 * and touch nothing in play (AX-0, d098). Pure.
 * AX-3 provisional: at most 8 errands a list, one open list per player, an errand coin worth 50 cents by default
 * (TODO(R3) in ft_Y_17).
 */
import { z } from 'zod';
import { MAX_WEEKS, weekSchema } from './week.ts';
import { lessonAsksSchema, pieceChoicesSchema } from './lessons.ts';
import { nowListSchema } from './nowPlaying.ts';
import { idSchema } from '../contracts.ts';
import { goalReached, snippetAfterLap, snippetProgressSchema, snippetSchema, startProgress, type Snippet } from './snippet.ts';

export const MAX_ERRANDS = 8;
/** The pictures a parent picks an errand by, the treats a token stands for, and the custom visitors (ids of the painter's pictures). */
export const ERRAND_PICTURES = ['bed', 'dishes', 'teeth', 'tidy-room', 'trash', 'homework', 'pet', 'shoes', 'laundry', 'clothes', 'table', 'plants', 'other'] as const;
/** The picture of a snippet mission (ft_Y_21): sent from the teacher's screen on the laptop, never picked on the parent's page. */
export const SNIPPET_PICTURE = 'snippet';
export const TOKENS = ['movie-cassette', 'ice-cream', 'ticket'] as const;
export const VISITORS = ['cinema-operator', 'ice-cream-seller'] as const;
export const DEFAULT_COIN_CENTS = 50;
/** The values the parent picks an errand coin's worth from, in cents (the parent's page offers only these). */
export const COIN_PRESETS = [50, 100, 150, 200] as const;
/**
 * Ready lines the parent picks at the moment of a reminder or a send-back, beside the line written with the list (string
 * keys `errands.ready.<id>`, said by the carrier in the game's language). AX-3 provisional (TODO in ft_Y_17).
 */
export const READY_LINES = ['not-yet', 'today', 'help'] as const;
export type ReadyLine = (typeof READY_LINES)[number];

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
  /** The errand's picture (the painter draws them; TODO(painter) in ft_Y_17); `snippet` for a snippet mission. */
  picture: z.enum([...ERRAND_PICTURES, SNIPPET_PICTURE]),
  words: parentText(60),
  /** The follow-up line the carrier says once after a send-back; a plain default when the parent wrote none. */
  line: z.exactOptional(parentText(120)),
  state: errandStateSchema,
  /** Sent back or reminded, and the carrier has not yet come with the line. */
  lineOwed: z.boolean(),
  /** The ready line the parent picked for the owed line, said instead of the written one; none means the written one. */
  ready: z.exactOptional(z.enum(READY_LINES)),
  /** A snippet mission (ft_Y_21): the bars and the goal, and where the student is; only under the snippet picture. */
  snippet: z.exactOptional(snippetSchema),
  progress: z.exactOptional(snippetProgressSchema),
}).refine((e) => (e.picture === SNIPPET_PICTURE) === (e.snippet !== undefined) && (e.snippet !== undefined) === (e.progress !== undefined), 'a snippet has its picture and its progress');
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

/**
 * sent: the carrier waits in the doorway; delivered: in the backpack; complete: all confirmed, the prize owed; prized: closed;
 * withdrawn: taken back by the parent before it was complete (closed, nothing granted).
 */
export const listStateSchema = z.enum(['sent', 'delivered', 'complete', 'prized', 'withdrawn']);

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
  /** A grant: what one coin was worth the day it was earned, in cents (a coin is cashed at it). None in a grant written before. */
  cents: z.exactOptional(z.int().min(1).max(100_000)),
});
export type HistoryEntry = z.infer<typeof historyEntrySchema>;

/**
 * The phones' own record of errand coins (SEC-12 in docs/home-network-security.md): what a parent's phone made owed (a list it
 * completed whose prize is errand coins) and paid (a cash-in it marked paid). It is signed with a key only the phones hold
 * (`src/io/home/ledgerSeal.ts`), so the laptop can keep it but not change it; `ledger.ts` compares the history with it.
 */
export const ledgerEntrySchema = z.strictObject({
  kind: z.enum(['granted', 'paid']),
  player: z.string().min(1).max(64),
  ref: idSchema,
  coins: z.int().min(1),
  /** A grant: what one coin of it is worth, as the history line will say (the coin value set by a phone). */
  cents: z.exactOptional(z.int().min(1).max(100_000)),
});
export type LedgerEntry = z.infer<typeof ledgerEntrySchema>;
export const ledgerSchema = z.strictObject({
  /** Raised on every change, so a phone that saw a later record notices an older one put back. */
  seq: z.int().min(1),
  entries: z.array(ledgerEntrySchema).max(100_000),
  mac: z.string().regex(/^[0-9a-f]{64}$/u, 'mac is 64 lowercase hex digits'),
});
export type Ledger = z.infer<typeof ledgerSchema>;

export const playerSchema = z.strictObject({ id: z.string().min(1).max(64), name: z.string().min(1).max(40) });
export type Player = z.infer<typeof playerSchema>;

/** At most this many errands kept for later lists. AX-3 provisional (TODO in ft_Y_17). */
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
  /** The phones' signed record (SEC-12); none until a phone first changes the book. */
  ledger: z.exactOptional(ledgerSchema),
  /** Each player's week for the phone page (ft_Y_18.AC6), written by the game; none until the first. */
  weeks: z.exactOptional(z.array(weekSchema).max(MAX_WEEKS)),
  /** The pieces a teacher can give from the phone (ft_Y_18 step 9), written by the game; none until the first. */
  pieces: z.exactOptional(pieceChoicesSchema),
  /** The teacher's asks from the phone that wait for the game, or that it refused (ft_Y_18 step 9). */
  asks: z.exactOptional(lessonAsksSchema),
  /** Each player's play now or last, written by the game while they practice (ft_Y_18 step 10). */
  now: z.exactOptional(nowListSchema),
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
  return book.lists.find((l) => l.player === player && l.state !== 'prized' && l.state !== 'withdrawn');
}

/** What the parent's page sends: the errands without ids or states. */
export interface ListDraft {
  readonly id: string;
  readonly player: string;
  readonly carrier: Carrier;
  readonly prize: Prize;
  /** A snippet mission comes only from the teacher's screen on the laptop (ft_Y_21), never from the parent's page. */
  readonly errands: readonly { readonly picture: string; readonly words: string; readonly line?: string; readonly snippet?: Snippet }[];
}

export function sendList(book: ErrandBook, draft: ListDraft): Step {
  const parsed = errandListSchema.safeParse({
    id: draft.id, player: draft.player, carrier: draft.carrier, prize: draft.prize, state: 'sent',
    errands: draft.errands.map((e, i) => ({
      ...e, id: `e${i + 1}`, state: 'open', lineOwed: false, ...(e.snippet ? { progress: startProgress(e.snippet) } : {}),
    })),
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

/** The errand's list and the errand, when it is a snippet; a chore is refused. */
function isSnippet(book: ErrandBook, listId: string, errandId: string): boolean {
  return book.lists.find((l) => l.id === listId)?.errands.find((e) => e.id === errandId)?.snippet !== undefined;
}

/** The student ticks an open or sent-back errand; a snippet only ticks itself, by its laps (ft_Y_21.AC7). */
export function tickErrand(book: ErrandBook, listId: string, errandId: string): Step {
  if (isSnippet(book, listId, errandId)) return refuse('wrong-state');
  return errandStep(book, listId, errandId, ['open', 'sent-back'], (e) => ({ ...e, state: 'ticked' }));
}

/** The student unticks: it is open again. A snippet cannot be unticked. */
export function untickErrand(book: ErrandBook, listId: string, errandId: string): Step {
  if (isSnippet(book, listId, errandId)) return refuse('wrong-state');
  return errandStep(book, listId, errandId, ['ticked'], (e) => ({ ...e, state: 'open' }));
}

/**
 * A lap of a snippet played (ft_Y_21): its tempo and count move by `snippetAfterLap`, and the goal reached ticks it. Only an
 * open or sent-back snippet of a delivered list takes laps.
 */
export function snippetLap(book: ErrandBook, listId: string, errandId: string, clean: boolean): Step {
  if (!isSnippet(book, listId, errandId)) return refuse('wrong-state');
  return errandStep(book, listId, errandId, ['open', 'sent-back'], (e) => {
    const progress = snippetAfterLap(e.snippet!, e.progress!, clean);
    return { ...e, progress, ...(goalReached(e.snippet!, progress) ? { state: 'ticked' as const } : {}) };
  });
}

/** The parent confirms a ticked errand: sealed. The last one confirmed makes the list complete. */
export function confirmErrand(book: ErrandBook, listId: string, errandId: string): Step {
  return errandStep(book, listId, errandId, ['ticked'], (e) => ({ ...e, state: 'confirmed' }));
}

/** The owed line: the ready one picked, or (none picked) the written one. */
function owe(errand: Errand, ready: ReadyLine | undefined): Errand {
  const next: Errand = { ...errand, lineOwed: true };
  if (ready) next.ready = ready;
  else delete next.ready;
  return next;
}

/**
 * The parent sends a ticked errand back: open again, and the carrier owes the follow-up line once (or the ready one picked).
 * A snippet starts again from its start tempo (ft_Y_21.AC6).
 */
export function sendBack(book: ErrandBook, listId: string, errandId: string, ready?: ReadyLine): Step {
  return errandStep(book, listId, errandId, ['ticked'], (e) => ({
    ...owe(e, ready), state: 'sent-back', ...(e.snippet ? { progress: startProgress(e.snippet) } : {}),
  }));
}

/** The parent reminds an errand not ticked (open or sent back): it stays as it is, and the carrier owes a line once. */
export function remindErrand(book: ErrandBook, listId: string, errandId: string, ready?: ReadyLine): Step {
  return errandStep(book, listId, errandId, ['open', 'sent-back'], (e) => owe(e, ready));
}

/** The parent takes back a list not yet complete: it closes with nothing granted (the carrier leaves, it leaves the backpack). */
export function takeBack(book: ErrandBook, listId: string): Step {
  return withList(book, listId, (list) => (list.state === 'sent' || list.state === 'delivered' ? { ...list, state: 'withdrawn' } : 'wrong-state'));
}

/** What the parent's page sends to change a list: an errand that names `keep` is that errand of the list, state and all. */
export interface ListChange {
  readonly carrier: Carrier;
  readonly prize: Prize;
  readonly errands: readonly { readonly keep?: string; readonly picture: string; readonly words: string; readonly line?: string }[];
}

/**
 * The parent changes a list not yet complete: kept errands keep their id and state and take the new picture and words, new
 * ones come open with the next ids, the rest are dropped. A delivered list whose errands are all confirmed is then complete.
 */
export function changeList(book: ErrandBook, listId: string, change: ListChange): Step {
  return withList(book, listId, (list) => {
    if (list.state !== 'sent' && list.state !== 'delivered') return 'wrong-state';
    const kept = change.errands.flatMap((e) => (e.keep === undefined ? [] : [e.keep]));
    if (new Set(kept).size !== kept.length || kept.some((id) => !list.errands.some((e) => e.id === id))) return 'bad-list';
    let next = Math.max(0, ...list.errands.map((e) => Number(e.id.slice(1)) || 0));
    const errands = change.errands.map(({ keep, ...e }) => {
      const old = list.errands.find((o) => o.id === keep);
      if (!old) return { ...e, id: `e${++next}`, state: 'open', lineOwed: false };
      const kept: Errand = { ...old, picture: e.picture as Errand['picture'], words: e.words };
      if (e.line === undefined) delete kept.line;
      else kept.line = e.line;
      return kept;
    });
    const state = list.state === 'delivered' && errands.length > 0 && errands.every((e) => e.state === 'confirmed') ? 'complete' : list.state;
    const parsed = errandListSchema.safeParse({ ...list, carrier: change.carrier, prize: change.prize, errands, state });
    return parsed.success ? parsed.data : 'bad-list';
  });
}

/** The carrier came and said the follow-up line. */
export function lineSaid(book: ErrandBook, listId: string, errandId: string): Step {
  return withList(book, listId, (list) => {
    const errand = list.errands.find((e) => e.id === errandId);
    if (!errand) return 'no-errand';
    if (!errand.lineOwed) return 'wrong-state';
    const said: Errand = { ...errand, lineOwed: false };
    delete said.ready;
    return { ...list, errands: list.errands.map((e) => (e === errand ? said : e)) };
  });
}

/** The player's errand-coin balance: the last history line's running balance. */
export function coinBalance(book: ErrandBook, player: string): number {
  return book.history.filter((h) => h.player === player).at(-1)?.balance ?? 0;
}

function addHistory(book: ErrandBook, kind: HistoryEntry['kind'], player: string, ref: string, coins: number): ErrandBook {
  const balance = coinBalance(book, player) + (kind === 'granted' ? coins : -coins);
  const line: HistoryEntry = { kind, player, ref, coins, balance, ...(kind === 'granted' ? { cents: book.coinCents } : {}) };
  return { ...book, history: [...book.history, line] };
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

/**
 * The parent says not now to a cash-in still asked (a mismatch too): the ask closes and the coins or the token are the
 * student's again, to ask once more. Nothing is paid and no history line is written.
 */
export function declineCashIn(book: ErrandBook, cashInId: string): Step {
  const ask = book.cashIns.find((c) => c.id === cashInId);
  if (!ask) return refuse('no-cash-in');
  if (ask.state !== 'asked') return refuse('wrong-state');
  return done({ ...book, cashIns: book.cashIns.filter((c) => c !== ask) });
}

/**
 * The sum of a cash-in in euro cents (a token has none). Each coin is worth what it was worth the day it was earned (the
 * maintainer's rule, ft_Y_17): the oldest coins go first, after those paid out and those of the player's earlier open asks;
 * a grant written before coins kept their value, or a coin past the history (a mismatch), counts at the value set now.
 */
export function cashInCents(book: ErrandBook, ask: CashIn): number {
  if (ask.item.kind !== 'errand-coins') return 0;
  const values: number[] = [];
  let spent = 0;
  for (const h of book.history) {
    if (h.player !== ask.player) continue;
    // a paid cash-in: the coins paid out before its own line
    if (h.kind === 'paid' && h.ref === ask.id) break;
    if (h.kind === 'granted') for (let i = 0; i < h.coins; i++) values.push(h.cents ?? book.coinCents);
    else spent += h.coins;
  }
  if (ask.state === 'asked') {
    for (const c of book.cashIns) {
      if (c === ask) break;
      if (c.player === ask.player && c.state === 'asked' && c.item.kind === 'errand-coins') spent += c.item.count;
    }
  }
  let sum = 0;
  for (let i = spent; i < spent + ask.item.count; i++) sum += values[i] ?? book.coinCents;
  return sum;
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
