/**
 * Errands from home in the game (ft_Y_17 step 4): who waits in the room's doorway and why, the piece the carrier asks for,
 * and what the backpack shows. Pure; the book's rules are in `errands.ts`.
 */
import type { PieceId } from '../contracts';
import { DEFAULT_NEEDINESS, neededShare } from '../island/cast';
import { DEFAULT_WANDERER_RULES } from '../island/wanderer';
import { Random } from '../random';
import { coinBalance, openListOf, type Carrier, type ErrandBook, type ErrandList } from './errands';
import type { TOKENS } from './errands';

/** Why the carrier waits in the doorway: to deliver the list, to say a sent-back errand's line, or to give the prize. */
export type CarrierCall =
  | { readonly kind: 'deliver'; readonly list: string; readonly carrier: Carrier }
  | { readonly kind: 'line'; readonly list: string; readonly carrier: Carrier; readonly errand: string; readonly line: string | null }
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
  if (owed) return { kind: 'line', list: id, carrier, errand: owed.id, line: owed.line ?? null };
  if (list.state === 'complete') return { kind: 'prize', list: id, carrier };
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
  /** Tokens given and not yet cashed in. */
  readonly tokens: readonly { readonly list: string; readonly token: (typeof TOKENS)[number] }[];
}

/** What of the errands `player` keeps in the backpack. Game coins are the world's keepsakes, not here. */
export function errandsInBackpack(book: ErrandBook, player: string): ErrandsInBackpack {
  const open = openListOf(book, player);
  const list = open && open.state !== 'sent' ? open : null;
  const paid = new Set(book.cashIns.flatMap((c) => (c.item.kind === 'token' && c.state === 'paid' ? [c.item.list] : [])));
  const tokens = book.lists.flatMap((l) => (l.player === player && l.state === 'prized' && l.prize.kind === 'token' && !paid.has(l.id) ? [{ list: l.id, token: l.prize.token }] : []));
  return { list, errandCoins: coinBalance(book, player), tokens };
}
