/**
 * Deliverers the student calls (ft_Y_17.AC25, AC26, the maintainer's rules): the parent makes a deliverer available to a
 * player with errands prefilled as the treat's price; the student presses the room's idle telephone, picks the deliverer
 * and gets those errands as a list priced in them, its prize the deliverer's treat. A list may run on a clock with grace
 * periods; over, it closes by itself if the parent said so (auto-reject), else it waits for the parent, who may take it
 * back. A lapsed list takes nothing away (AX-1.1). Pure.
 * AX-3 provisional: an offer is used once; the clock stops mattering once every line is ticked.
 */
import {
  done, errandListSchema, fitsList, offerSchema, openListOf, refuse, sendList, deliverList, type ErrandBook, type ErrandList, type Offer, type Step,
  type TOKENS, type VISITORS,
} from './errands';

export type { Offer } from './errands';

/** Each deliverer and the treat it brings (a token of that treat is the list's prize). */
export const DELIVERERS: readonly { readonly id: (typeof VISITORS)[number]; readonly treat: (typeof TOKENS)[number] }[] = [
  { id: 'pizza-courier', treat: 'pizza' },
  { id: 'ice-cream-seller', treat: 'ice-cream' },
  { id: 'cinema-operator', treat: 'movie-cassette' },
];

/** The time limits the parent picks from, in minutes. AX-3 provisional. */
export const TIME_PRESETS = [15, 30, 60, 120] as const;
/** The grace the parent picks from: none, or so many periods of so many minutes. AX-3 provisional. */
export const GRACE_PRESETS: readonly ({ readonly count: number; readonly minutes: number } | null)[] = [null, { count: 1, minutes: 5 }, { count: 2, minutes: 10 }, { count: 3, minutes: 15 }];

export function treatOf(deliverer: string): (typeof TOKENS)[number] | undefined {
  return DELIVERERS.find((d) => d.id === deliverer)?.treat;
}

/** The deliverers offered to `player`, in the order of `DELIVERERS`. */
export function offersFor(book: ErrandBook, player: string): Offer[] {
  return DELIVERERS.flatMap((d) => book.offers.filter((o) => o.player === player && o.deliverer === d.id));
}

/** The parent makes a deliverer available to a player, or changes it (one per player and deliverer). */
export function setOffer(book: ErrandBook, offer: Offer): Step {
  const parsed = offerSchema.safeParse(offer);
  if (!parsed.success) return refuse('bad-value');
  if (!fitsList(offer.errands)) return refuse('bad-list');
  if (!book.players.some((p) => p.id === offer.player)) return refuse('no-player');
  const was = book.offers.find((o) => o.player === offer.player && o.deliverer === offer.deliverer);
  const others = book.offers.filter((o) => o !== was);
  if (others.length >= 64) return refuse('full');
  // a change keeps the stamp of the power user who made the offer (ft_Y_17.AC28)
  return done({ ...book, offers: [...others, was?.by ? { ...parsed.data, by: was.by } : parsed.data] });
}

/** The parent takes a deliverer back from a player. */
export function removeOffer(book: ErrandBook, player: string, deliverer: string): Step {
  if (!book.offers.some((o) => o.player === player && o.deliverer === deliverer)) return refuse('no-list');
  return done({ ...book, offers: book.offers.filter((o) => !(o.player === player && o.deliverer === deliverer)) });
}

/**
 * The student calls a deliverer from the room's telephone: its errands become the player's list `listId`, in the backpack at
 * once (a list by telephone comes with no play, ft_Y_17.AC19), its prize the treat; the offer is used. Refused while a list is open.
 */
export function callDeliverer(book: ErrandBook, player: string, deliverer: string, listId: string, now: number): Step {
  const offer = book.offers.find((o) => o.player === player && o.deliverer === deliverer);
  const treat = treatOf(deliverer);
  if (!offer || !treat) return refuse('no-list');
  if (openListOf(book, player)) return refuse('list-open');
  const sent = sendList(book, { id: listId, player, carrier: { kind: 'visitor', id: offer.deliverer }, prize: { kind: 'token', token: treat }, errands: offer.errands.map((e) => (offer.by ? { ...e, by: offer.by } : e)) });
  if (!sent.ok) return sent;
  const delivered = deliverList(sent.book, listId);
  if (!delivered.ok) return delivered;
  const clock = offer.minutes === undefined ? undefined : {
    start: Math.max(0, Math.floor(now)), minutes: offer.minutes, ...(offer.grace ? { grace: offer.grace } : {}), ...(offer.autoReject ? { autoReject: true as const } : {}),
  };
  const lists = delivered.book.lists.map((l) => (l.id === listId && clock ? errandListSchema.parse({ ...l, clock }) : l));
  return done({ ...delivered.book, lists, offers: delivered.book.offers.filter((o) => o !== offer) });
}

/** Whether the student did their part: every errand ticked or done (a tick waiting for the parent counts). */
function studentDone(list: ErrandList): boolean {
  // a block is done only once the parent confirmed, so its time still runs after the press (ft_Y_17.AC38)
  return list.errands.every((e) => e.state === 'confirmed' || (!list.block && e.state === 'ticked'));
}

/**
 * A list's clock at `now`: the time left in the current period, which grace period it is in (0: the time itself), and
 * whether it is over. Null with no clock, once the list is closed, or once the student did their part.
 */
export function clockOf(list: ErrandList, now: number): { left: number; grace: number; over: boolean } | null {
  const clock = list.clock;
  if (!clock || (list.state !== 'sent' && list.state !== 'delivered') || studentDone(list)) return null;
  const MIN = 60_000;
  const passed = Math.max(0, now - clock.start);
  if (passed < clock.minutes * MIN) return { left: clock.minutes * MIN - passed, grace: 0, over: false };
  const count = clock.grace?.count ?? 0, step = (clock.grace?.minutes ?? 0) * MIN;
  const inGrace = passed - clock.minutes * MIN;
  if (inGrace < count * step) return { left: step - (inGrace % step), grace: Math.floor(inGrace / step) + 1, over: false };
  return { left: 0, grace: count, over: true };
}

/** Lists whose clock is over and that the parent set to close by themselves: closed (withdrawn), nothing granted. */
export function lapseLists(book: ErrandBook, now: number): ErrandBook {
  let changed = false;
  const lists = book.lists.map((l) => {
    if (!l.clock?.autoReject || !clockOf(l, now)?.over) return l;
    changed = true;
    return { ...l, state: 'withdrawn' as const };
  });
  return changed ? { ...book, lists } : book;
}
