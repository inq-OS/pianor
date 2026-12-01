import { describe, expect, it } from 'vitest';
import {
  confirmErrand, declineCashIn, deliverList, emptyBook, lineSaid, markPaid, prizeGiven, remindErrand, sendBack, takeBack, sendList, setPlayers, tickErrand, type ErrandBook, type ListDraft, type Step,
} from './errands';
import { askToCashIn, carrierCall, errandPiece, errandsInBackpack, errandVerdict, everSent } from './visit';
import { DEFAULT_NEEDINESS, neededShare } from '../island/cast';
import { DEFAULT_WANDERER_RULES } from '../island/wanderer';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(step.why);
  return step.book;
}

const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]));
const draft = (over: Partial<ListDraft> = {}): ListDraft => ({
  id: 'l1', player: 'p1', carrier: { kind: 'visitor', id: 'ice-cream-seller' }, prize: { kind: 'game-coins', count: 3 },
  errands: [{ picture: 'bed', words: 'make the bed', line: 'the pillow too' }, { picture: 'dishes', words: 'dishes' }], ...over,
});

describe('errands from home in the game: who waits in the doorway (ft_Y_17)', () => {
  it('ft_Y_17.AC7 a player who never got a list sees nothing: no call, nothing in the backpack', () => {
    expect(everSent(base, 'p1')).toBe(false);
    expect(carrierCall(base, 'p1')).toBeNull();
    expect(errandsInBackpack(base, 'p1')).toEqual({ list: null, errandCoins: 0, coinsAsked: 0, tokens: [] });
  });

  it('ft_Y_17.AC3 a sent list brings its carrier to deliver it, for that player only', () => {
    const book = ok(sendList(base, draft()));
    expect(everSent(book, 'p1')).toBe(true);
    expect(carrierCall(book, 'p1')).toEqual({ kind: 'deliver', list: 'l1', carrier: { kind: 'visitor', id: 'ice-cream-seller' } });
    expect(carrierCall(book, 'p2')).toBeNull();
    // delivered, the list is in the backpack and the carrier has nothing more to bring
    const delivered = ok(deliverList(book, 'l1'));
    expect(carrierCall(delivered, 'p1')).toBeNull();
    expect(errandsInBackpack(delivered, 'p1').list?.id).toBe('l1');
  });

  it('ft_Y_17.AC4 a sent-back errand brings the carrier once with its line, the parent\'s or none (the plain default)', () => {
    let book = ok(deliverList(ok(sendList(base, draft())), 'l1'));
    book = ok(sendBack(ok(tickErrand(book, 'l1', 'e1')), 'l1', 'e1'));
    expect(carrierCall(book, 'p1')).toEqual({ kind: 'line', list: 'l1', carrier: { kind: 'visitor', id: 'ice-cream-seller' }, errand: 'e1', line: 'the pillow too', ready: null });
    book = ok(lineSaid(book, 'l1', 'e1'));
    expect(carrierCall(book, 'p1')).toBeNull();
    book = ok(sendBack(ok(tickErrand(book, 'l1', 'e2')), 'l1', 'e2'));
    expect(carrierCall(book, 'p1')).toMatchObject({ kind: 'line', errand: 'e2', line: null });
  });

  it('ft_Y_17.AC5 every errand confirmed brings the carrier with the prize; given, coins and tokens stack in the backpack', () => {
    const done = (list: string, b: ErrandBook) => {
      let book = ok(deliverList(b, list));
      for (const e of ['e1', 'e2']) book = ok(confirmErrand(ok(tickErrand(book, list, e)), list, e));
      return book;
    };
    let book = done('l1', ok(sendList(base, draft({ prize: { kind: 'errand-coins', count: 2 } }))));
    expect(carrierCall(book, 'p1')).toMatchObject({ kind: 'prize', list: 'l1' });
    book = ok(prizeGiven(book, 'l1'));
    expect(carrierCall(book, 'p1')).toBeNull();
    book = done('l2', ok(sendList(book, draft({ id: 'l2', prize: { kind: 'token', token: 'ice-cream' } }))));
    book = ok(prizeGiven(book, 'l2'));
    book = done('l3', ok(sendList(book, draft({ id: 'l3', prize: { kind: 'errand-coins', count: 3 } }))));
    book = ok(prizeGiven(book, 'l3'));
    expect(errandsInBackpack(book, 'p1')).toEqual({ list: null, errandCoins: 5, coinsAsked: 0, tokens: [{ list: 'l2', token: 'ice-cream', asked: false }] });
  });
});

describe('errands from home in the game: the short play (ft_Y_17)', () => {
  it('ft_Y_17.AC3 the carrier asks for a piece the student learned, the same one for the same list', () => {
    expect(errandPiece('l1', [])).toBeUndefined();
    const learned = ['b', 'a', 'c'];
    const piece = errandPiece('l1', learned);
    expect(learned).toContain(piece);
    expect(errandPiece('l1', ['c', 'b', 'a'])).toBe(piece);
  });

  it('ft_Y_17.AC3 a play that reaches the wanderer\'s share hands the list over; below it, another try, nothing lost', () => {
    const share = neededShare(DEFAULT_WANDERER_RULES.share, DEFAULT_NEEDINESS);
    expect(errandVerdict(share)).toBe(true);
    expect(errandVerdict(share - 0.01)).toBe(false);
  });
});

describe('errands from home in the game: cashing in from the backpack (ft_Y_17 step 5)', () => {
  const prized = (prize: ListDraft['prize'], id = 'l1'): ErrandBook => {
    let book = ok(deliverList(ok(sendList(base, draft({ id, prize }))), id));
    for (const e of ['e1', 'e2']) book = ok(confirmErrand(ok(tickErrand(book, id, e)), id, e));
    return ok(prizeGiven(book, id));
  };

  it('ft_Y_17.AC6 the student asks for every errand coin held and not yet asked; paid, they leave the backpack', () => {
    let book = prized({ kind: 'errand-coins', count: 4 });
    expect(errandsInBackpack(book, 'p1')).toMatchObject({ errandCoins: 4, coinsAsked: 0 });
    book = ok(askToCashIn(book, 'p1', { kind: 'errand-coins' }, 'c1'));
    expect(book.cashIns).toEqual([{ id: 'c1', player: 'p1', item: { kind: 'errand-coins', count: 4 }, state: 'asked' }]);
    expect(errandsInBackpack(book, 'p1')).toMatchObject({ errandCoins: 4, coinsAsked: 4 });
    // nothing more to ask while the coins wait at home
    expect(askToCashIn(book, 'p1', { kind: 'errand-coins' }, 'c2')).toEqual({ ok: false, why: 'bad-value' });
    book = ok(markPaid(book, 'c1'));
    expect(errandsInBackpack(book, 'p1')).toMatchObject({ errandCoins: 0, coinsAsked: 0 });
  });

  it('ft_Y_17.AC6 a token is asked once, shows as asked, and leaves the backpack when given', () => {
    let book = prized({ kind: 'token', token: 'ice-cream' });
    expect(errandsInBackpack(book, 'p1').tokens).toEqual([{ list: 'l1', token: 'ice-cream', asked: false }]);
    book = ok(askToCashIn(book, 'p1', { kind: 'token', list: 'l1' }, 'c1'));
    expect(errandsInBackpack(book, 'p1').tokens).toEqual([{ list: 'l1', token: 'ice-cream', asked: true }]);
    expect(askToCashIn(book, 'p1', { kind: 'token', list: 'l1' }, 'c2').ok).toBe(false);
    book = ok(markPaid(book, 'c1'));
    expect(errandsInBackpack(book, 'p1').tokens).toEqual([]);
  });
});

describe('errands from home in the game: the parent\'s follow-ups (ft_Y_17.AC13 to AC15)', () => {
  // Covers ft_Y_17.AC13.
  it('ft_Y_17.AC13 a reminder on an open errand brings the carrier once, with the ready line picked if any', () => {
    let book = ok(remindErrand(ok(deliverList(ok(sendList(base, draft())), 'l1')), 'l1', 'e2', 'today'));
    expect(carrierCall(book, 'p1')).toMatchObject({ kind: 'line', errand: 'e2', line: null, ready: 'today' });
    book = ok(lineSaid(book, 'l1', 'e2'));
    expect(carrierCall(book, 'p1')).toBeNull();
  });

  // Covers ft_Y_17.AC14.
  it('ft_Y_17.AC14 a list taken back leaves the doorway and the backpack, but the desk stays the student\'s board', () => {
    const waiting = ok(takeBack(ok(sendList(base, draft())), 'l1'));
    expect(carrierCall(waiting, 'p1')).toBeNull();
    const kept = ok(takeBack(ok(deliverList(ok(sendList(base, draft())), 'l1')), 'l1'));
    expect(errandsInBackpack(kept, 'p1').list).toBeNull();
    expect(everSent(kept, 'p1')).toBe(true);
  });

  // Covers ft_Y_17.AC15.
  it('ft_Y_17.AC15 a declined cash-in puts the coins back in the student\'s hands, no longer waiting at home', () => {
    let book = ok(sendList(base, draft({ prize: { kind: 'errand-coins', count: 2 } })));
    book = ok(deliverList(book, 'l1'));
    for (const e of ['e1', 'e2']) book = ok(confirmErrand(ok(tickErrand(book, 'l1', e)), 'l1', e));
    book = ok(askToCashIn(ok(prizeGiven(book, 'l1')), 'p1', { kind: 'errand-coins' }, 'c1'));
    expect(errandsInBackpack(book, 'p1')).toMatchObject({ errandCoins: 2, coinsAsked: 2 });
    book = ok(declineCashIn(book, 'c1'));
    expect(errandsInBackpack(book, 'p1')).toMatchObject({ errandCoins: 2, coinsAsked: 0 });
  });
});
