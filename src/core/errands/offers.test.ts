import { describe, expect, it } from 'vitest';
import {
  addErrands, changeList,
  confirmErrand, emptyBook, errandBookSchema, lineSaid, openListOf, prizeGiven, sendBack, sendList, setPlayers, takeBack, tickErrand, type ErrandBook, type Step,
} from './errands';
import { DELIVERERS, GRACE_PRESETS, callDeliverer, clockOf, lapseLists, offersFor, removeOffer, setOffer, type Offer } from './offers';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(`refused: ${step.why}`);
  return step.book;
}

const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]));
const MIN = 60_000;
const T0 = Date.UTC(2000, 0, 3, 15, 0);

function offer(over: Partial<Offer> = {}): Offer {
  return { player: 'p1', deliverer: 'pizza-courier', errands: [{ words: 'tidy up' }, { words: 'dishes', tick: 'free' }], ...over };
}

describe('errands from home: deliverers the student calls (ft_Y_17.AC25)', () => {
  it('ft_Y_17.AC25 each deliverer brings its own treat; the parent makes one available to a player with its errands', () => {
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

  it('ft_Y_17.AC25 the student calls a deliverer: its errands come straight into the backpack as a list priced in them, and the offer is used', () => {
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

describe('errands from home: an offer\'s time and its grace (ft_Y_17.AC26)', () => {
  const timed = (over: Partial<Offer> = {}) => ok(callDeliverer(ok(setOffer(base, offer({ minutes: 30, grace: { count: 2, minutes: 10 }, ...over }))), 'p1', 'pizza-courier', 'l1', T0));

  it('ft_Y_17.AC26 the time runs from the call; then each grace period in turn; then it is over', () => {
    const list = openListOf(timed(), 'p1')!;
    expect(clockOf(list, T0)).toEqual({ left: 30 * MIN, grace: 0, over: false });
    expect(clockOf(list, T0 + 29 * MIN)).toEqual({ left: MIN, grace: 0, over: false });
    expect(clockOf(list, T0 + 31 * MIN)).toEqual({ left: 9 * MIN, grace: 1, over: false });
    expect(clockOf(list, T0 + 45 * MIN)).toEqual({ left: 5 * MIN, grace: 2, over: false });
    expect(clockOf(list, T0 + 50 * MIN)).toEqual({ left: 0, grace: 2, over: true });
    expect(GRACE_PRESETS.length).toBeGreaterThan(1);
  });

  it('ft_Y_17.AC26 over, an auto-reject list closes by itself with nothing granted; otherwise it waits for the parent, who may take it back', () => {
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

  // A simulated sweep of the whole errand flow (parent and student at random, every deliverer): a press on an offered
  // deliverer is never refused for any reason but a list still open (the room says that one and opens the list), and an
  // open list always closes, so the next call comes. The room's dead press (a dim head that took nothing) is what it guards.
  it('ft_Y_17.AC25 a sweep of random errand play: a call to any offered deliverer either comes or waits for the open list, and the open list always closes', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648) / 2_147_483_648);
    const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)]!;
    const ticks = [undefined, 'free', 'locked'] as const;
    const errandOf = (i: number) => {
      const tick = pick(ticks);
      return rnd() < 0.3
        ? { words: `e${i}`, steps: [{ words: 'a' }, { words: 'b', ...(tick ? { tick } : {}) }] }
        : { words: `e${i}`, ...(rnd() < 0.3 ? { picture: 'bed' as const, line: 'again' } : {}), ...(tick ? { tick } : {}) };
    };
    const try_ = (book: ErrandBook, step: Step) => (step.ok ? step.book : book);
    let calls = 0, waits = 0, closed = 0;
    for (let run = 0; run < 300; run++) {
      let book = base;
      let now = T0;
      for (let move = 0; move < 40; move++) {
        const player = pick(['p1', 'p2']);
        const open = openListOf(book, player);
        const r = rnd();
        now += Math.floor(rnd() * 20) * MIN;
        if (r < 0.25) {
          const d = pick(DELIVERERS).id;
          book = ok(setOffer(book, { player, deliverer: d, errands: Array.from({ length: 1 + Math.floor(rnd() * 3) }, (_, i) => errandOf(i)), ...(rnd() < 0.5 ? { minutes: 15, ...(rnd() < 0.5 ? { autoReject: true as const } : {}) } : {}), ...(rnd() < 0.5 ? { by: { owner: 'o1', name: 'M' } } : {}) }));
        } else if (r < 0.45) {
          const offered = offersFor(book, player);
          if (offered.length === 0) continue;
          const call = callDeliverer(book, player, pick(offered).deliverer, `l${run}-${move}`, now);
          if (call.ok) calls++;
          else {
            expect(call.why).toBe('list-open');
            expect(openListOf(book, player)).toBeDefined();
            waits++;
          }
          book = try_(book, call);
        } else if (r < 0.55 && !open) {
          book = try_(book, sendList(book, { id: `k${run}-${move}`, player, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [errandOf(0)] }));
        } else if (open) {
          const e = pick(open.errands);
          const s = e.steps ? pick(e.steps).id : undefined;
          const act = pick(['tick', 'tick', 'confirm', 'back', 'line', 'prize', 'lapse', 'take'] as const);
          book = act === 'tick' ? try_(book, tickErrand(book, open.id, e.id, s))
            : act === 'confirm' ? try_(book, confirmErrand(book, open.id, e.id, s))
            : act === 'back' ? try_(book, sendBack(book, open.id, e.id, undefined, s))
            : act === 'line' ? try_(book, lineSaid(book, open.id, e.id))
            : act === 'prize' ? try_(book, prizeGiven(book, open.id))
            : act === 'lapse' ? lapseLists(book, now)
            : rnd() < 0.2 ? try_(book, takeBack(book, open.id)) : book;
        }
        // the book stays a valid book, with at most one open list a player
        expect(errandBookSchema.safeParse(JSON.parse(JSON.stringify(book))).success).toBe(true);
        for (const p of ['p1', 'p2']) expect(book.lists.filter((l) => l.player === p && l.state !== 'prized' && l.state !== 'withdrawn').length).toBeLessThanOrEqual(1);
      }
      // whatever state the run ended in, the parent can always close the open list (prize given, or taken back), and then a call comes
      for (const p of ['p1', 'p2']) {
        const open = openListOf(book, p);
        if (open) {
          book = open.state === 'complete' ? ok(prizeGiven(book, open.id)) : ok(takeBack(book, open.id));
          closed++;
        }
        expect(openListOf(book, p)).toBeUndefined();
        book = ok(setOffer(book, { player: p, deliverer: pick(DELIVERERS).id, errands: [errandOf(0)] }));
        expect(callDeliverer(book, p, offersFor(book, p)[0]!.deliverer, `end-${run}-${p}`, now).ok).toBe(true);
      }
    }
    // the sweep reached every branch it guards
    expect(calls).toBeGreaterThan(100);
    expect(waits).toBeGreaterThan(100);
    expect(closed).toBeGreaterThan(50);
  });
});

describe('a list sent back once its time is up', () => {
  const called = (over: Partial<Offer> = {}) => ok(callDeliverer(ok(setOffer(base, offer({ errands: [{ words: 'tidy up' }], minutes: 15, autoReject: true, ...over }))), 'p1', 'pizza-courier', 'l1', T0));
  const sentBack = (book: ErrandBook, at: number) => ok(sendBack(ok(tickErrand(book, 'l1', 'e1')), 'l1', 'e1', undefined, undefined, at));

  it('ft_Y_17.AC26 ticked in time and sent back after it, the list waits for the parent and does not close by itself', () => {
    const book = sentBack(called(), T0 + 60 * MIN);
    expect(openListOf(lapseLists(book, T0 + 61 * MIN), 'p1')?.errands[0]!.state).toBe('sent-back');
    expect(clockOf(openListOf(book, 'p1')!, T0 + 61 * MIN)?.over).toBe(true);
  });

  it('ft_Y_17.AC26 an errand added after the time is up, to a list all ticked, is there to be done', () => {
    const late = T0 + 60 * MIN, ticked = ok(tickErrand(called(), 'l1', 'e1'));
    expect(openListOf(lapseLists(ok(addErrands(ticked, 'l1', [{ words: 'one more' }], late)), late), 'p1')?.errands).toHaveLength(2);
  });

  it('ft_Y_17.AC26 an errand put in by changing the list after its time is up waits too; a change to a list left undone does not hold it open', () => {
    const late = T0 + 60 * MIN;
    const more = (book: ErrandBook) => {
      const { carrier, prize } = openListOf(book, 'p1')!;
      return lapseLists(ok(changeList(book, 'l1', { carrier, prize, errands: [{ words: 'tidy up', keep: 'e1' }, { words: 'one more' }] }, late)), late);
    };
    expect(openListOf(more(ok(tickErrand(called(), 'l1', 'e1'))), 'p1')?.errands).toHaveLength(2);
    expect(openListOf(more(called()), 'p1')).toBeUndefined();
  });

  it('ft_Y_17.AC26 sent back while time or grace is left, it still closes when that is up', () => {
    const book = sentBack(called({ grace: { count: 1, minutes: 5 } }), T0 + 16 * MIN);
    expect(openListOf(lapseLists(book, T0 + 19 * MIN), 'p1')).toBeDefined();
    expect(openListOf(lapseLists(book, T0 + 20 * MIN), 'p1')).toBeUndefined();
  });
});
