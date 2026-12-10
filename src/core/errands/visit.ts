/**
 * Errands from home in the game (ft_Y_17 step 4): who waits in the room's doorway and why, the piece the carrier asks for,
 * and what the backpack shows. Pure; the book's rules are in `errands.ts`.
 */
import type { PieceId } from '../contracts';
import { DEFAULT_NEEDINESS, neededShare } from '../island/cast';
import { DEFAULT_WANDERER_RULES } from '../island/wanderer';
import { Random } from '../random';
import { askCashIn, coinBalance, groupDone, openListOf, type Carrier, type ErrandBook, type ErrandList, type ReadyLine, type Step } from './errands';
import type { TOKENS } from './errands';

/**
 * Why the carrier waits in the doorway: to deliver the list, to say the line of an errand sent back or reminded (the ready
 * line the parent picked, else the written one, else none: the plain default), or to give the prize.
 */
export type CarrierCall =
  | { readonly kind: 'deliver'; readonly list: string; readonly carrier: Carrier }
  | { readonly kind: 'line'; readonly list: string; readonly carrier: Carrier; readonly errand: string; readonly line: string | null; readonly ready: ReadyLine | null }
  | { readonly kind: 'prize'; readonly list: string; readonly carrier: Carrier };

/** Whether `player` ever got a list (ft_Y_17.AC7: before that nothing of the feature shows). */
export function everSent(book: ErrandBook, player: string): boolean {
  return book.lists.some((l) => l.player === player);
}

/** Why the carrier of `player`'s open list waits in the doorway now, or null when it brings nothing. */
export function carrierCall(book: ErrandBook, player: string): CarrierCall | null {
  const list = openListOf(book, player);
  if (!list) return null;
  const { id, carrier } = list;
  if (list.state === 'sent') return { kind: 'deliver', list: id, carrier };
  const owed = list.errands.find((e) => e.lineOwed);
  if (owed) return { kind: 'line', list: id, carrier, errand: owed.id, line: owed.ready ? null : owed.line ?? null, ready: owed.ready ?? null };
  if (list.state === 'complete' && groupDone(book, list)) return { kind: 'prize', list: id, carrier };
  return null;
}

/** The piece the carrier asks for before it hands a list over: one the student learned, drawn per list (the same all along). */
export function errandPiece(list: string, learned: readonly PieceId[]): PieceId | undefined {
  if (learned.length === 0) return undefined;
  return Random.derive('errand-piece', list).pick([...new Set(learned)].sort());
}

/** Whether a play's share of notes right first try hands the list over: the wanderer's share at the middle neediness (d298). */
export function errandVerdict(share: number): boolean {
  return share >= neededShare(DEFAULT_WANDERER_RULES.share, DEFAULT_NEEDINESS);
}

export interface ErrandsInBackpack {
  /** The list being done (delivered, or every errand confirmed and the prize still to come). */
  readonly list: ErrandList | null;
  readonly errandCoins: number;
  /** Of those, the coins already asked to be cashed in and waiting at home. */
  readonly coinsAsked: number;
  /** Tokens given and not yet cashed in; `asked` once the student asked to cash one in. */
  readonly tokens: readonly { readonly list: string; readonly token: (typeof TOKENS)[number]; readonly asked: boolean }[];
}

/** What of the errands `player` keeps in the backpack. Game coins are the world's keepsakes, not here. */
export function errandsInBackpack(book: ErrandBook, player: string): ErrandsInBackpack {
  const open = openListOf(book, player);
  const list = open && open.state !== 'sent' ? open : null;
  const token = (list: string) => book.cashIns.find((c) => c.item.kind === 'token' && c.item.list === list);
  const tokens = book.lists.flatMap((l) => (l.player === player && l.state === 'prized' && l.prize.kind === 'token' && token(l.id)?.state !== 'paid' ? [{ list: l.id, token: l.prize.token, asked: token(l.id) !== undefined }] : []));
  return { list, errandCoins: coinBalance(book, player), coinsAsked: coinsAsked(book, player), tokens };
}

function coinsAsked(book: ErrandBook, player: string): number {
  return book.cashIns.reduce((sum, c) => sum + (c.player === player && c.state === 'asked' && c.item.kind === 'errand-coins' ? c.item.count : 0), 0);
}

/**
 * The student asks from the backpack to cash in (ft_Y_17 step 5): every errand coin held and not yet asked, or one token.
 * The parent pays or gives the treat on the page (`markPaid`), and only then does it leave the backpack.
 */
export function askToCashIn(book: ErrandBook, player: string, what: { readonly kind: 'errand-coins' } | { readonly kind: 'token'; readonly list: string }, id: string): Step {
  if (what.kind === 'token') return askCashIn(book, { id, player, item: { kind: 'token', list: what.list } });
  return askCashIn(book, { id, player, item: { kind: 'errand-coins', count: coinBalance(book, player) - coinsAsked(book, player) } });
}
