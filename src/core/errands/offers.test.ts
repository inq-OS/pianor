import { describe, expect, it } from 'vitest';
import { emptyBook, errandBookSchema, openListOf, setPlayers, takeBack, tickErrand, type ErrandBook, type Step } from './errands';
import { DELIVERERS, GRACE_PRESETS, callDeliverer, clockOf, lapseLists, offersFor, removeOffer, setOffer, type Offer } from './offers';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(`refused: ${step.why}`);
  return step.book;
}

const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]));
const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 7, 15, 0);

function offer(over: Partial<Offer> = {}): Offer {
  return { player: 'p1', deliverer: 'pizza-courier', errands: [{ words: 'tidy up' }, { words: 'dishes', tick: 'free' }], ...over };
}

describe('errands from home: deliverers the student calls (ft_Y_17.AC24)', () => {
  it('ft_Y_17.AC24 each deliverer brings its own treat; the parent makes one available to a player with its errands', () => {
    expect(DELIVERERS.map((d) => [d.id, d.treat])).toEqual([['pizza-courier', 'pizza'], ['ice-cream-seller', 'ice-cream'], ['cinema-operator', 'movie-cassette']]);
    const book = ok(setOffer(base, offer()));
    expect(offersFor(book, 'p1').map((o) => o.deliverer)).toEqual(['pizza-courier']);
    expect(offersFor(book, 'p2')).toEqual([]);
    // set again, it is changed, not doubled; removed, it is gone
    const again = ok(setOffer(book, offer({ errands: [{ words: 'bed' }] })));
    expect(offersFor(again, 'p1')).toHaveLength(1);
    expect(offersFor(ok(removeOffer(again, 'p1', 'pizza-courier')), 'p1')).toEqual([]);
    expect(setOffer(base, offer({ player: 'nobody' }))).toEqual({ ok: false, why: 'no-player' });
    expect(setOffer(base, offer({ errands: [] }))).toEqual({ ok: false, why: 'bad-value' });
  });

  it('ft_Y_17.AC24 the student calls a deliverer: its errands come straight into the backpack as a list priced in them, and the offer is used', () => {
    const book = ok(callDeliverer(ok(setOffer(base, offer())), 'p1', 'pizza-courier', 'l1', T0));
    const list = openListOf(book, 'p1')!;
    expect(list).toMatchObject({ id: 'l1', state: 'delivered', carrier: { kind: 'visitor', id: 'pizza-courier' }, prize: { kind: 'token', token: 'pizza' } });
    expect(list.errands.map((e) => [e.id, e.words, e.state, e.tick])).toEqual([['e1', 'tidy up', 'open', undefined], ['e2', 'dishes', 'open', 'free']]);
    expect(offersFor(book, 'p1')).toEqual([]);
    expect(list.clock).toBeUndefined();
  });

  it('a call is refused while a list is open, and for a deliverer not offered to that player', () => {
    const book = ok(setOffer(ok(setOffer(base, offer())), offer({ deliverer: 'ice-cream-seller' })));
    const called = ok(callDeliverer(book, 'p1', 'pizza-courier', 'l1', T0));
    expect(callDeliverer(called, 'p1', 'ice-cream-seller', 'l2', T0)).toEqual({ ok: false, why: 'list-open' });
    expect(callDeliverer(book, 'p2', 'pizza-courier', 'l1', T0)).toEqual({ ok: false, why: 'no-list' });
  });
});

describe('errands from home: an offer\'s time and its grace (ft_Y_17.AC25)', () => {
  const timed = (over: Partial<Offer> = {}) => ok(callDeliverer(ok(setOffer(base, offer({ minutes: 30, grace: { count: 2, minutes: 10 }, ...over }))), 'p1', 'pizza-courier', 'l1', T0));

  it('ft_Y_17.AC25 the time runs from the call; then each grace period in turn; then it is over', () => {
    const list = openListOf(timed(), 'p1')!;
    expect(clockOf(list, T0)).toEqual({ left: 30 * MIN, grace: 0, over: false });
    expect(clockOf(list, T0 + 29 * MIN)).toEqual({ left: MIN, grace: 0, over: false });
    expect(clockOf(list, T0 + 31 * MIN)).toEqual({ left: 9 * MIN, grace: 1, over: false });
    expect(clockOf(list, T0 + 45 * MIN)).toEqual({ left: 5 * MIN, grace: 2, over: false });
    expect(clockOf(list, T0 + 50 * MIN)).toEqual({ left: 0, grace: 2, over: true });
    expect(GRACE_PRESETS.length).toBeGreaterThan(1);
  });

  it('ft_Y_17.AC25 over, an auto-reject list closes by itself with nothing granted; otherwise it waits for the parent, who may take it back', () => {
    const auto = timed({ autoReject: true });
    expect(lapseLists(auto, T0 + 49 * MIN).lists[0]!.state).toBe('delivered');
    expect(lapseLists(auto, T0 + 50 * MIN).lists[0]!.state).toBe('withdrawn');
    const waits = timed();
    expect(lapseLists(waits, T0 + 999 * MIN).lists[0]!.state).toBe('delivered');
    expect(ok(takeBack(waits, 'l1')).lists[0]!.state).toBe('withdrawn');
  });

  it('a list whose every line is ticked never lapses: the student did their part, the rest waits for the parent', () => {
    let book = timed({ autoReject: true });
    book = ok(tickErrand(ok(tickErrand(book, 'l1', 'e1')), 'l1', 'e2'));
    expect(lapseLists(book, T0 + 999 * MIN).lists[0]!.state).toBe('delivered');
    expect(clockOf(openListOf(book, 'p1')!, T0 + MIN)).toBeNull();
  });

  it('a book with offers and clocks reads back as it was; a book without them reads with none', () => {
    const book = ok(setOffer(timed(), offer({ deliverer: 'cinema-operator', minutes: 10, autoReject: true })));
    expect(errandBookSchema.parse(JSON.parse(JSON.stringify(book)))).toEqual(book);
    expect(errandBookSchema.parse({ players: [], coinCents: 50, lists: [], cashIns: [], history: [] }).offers).toEqual([]);
  });
});
