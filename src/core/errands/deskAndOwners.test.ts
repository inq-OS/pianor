import { describe, expect, it } from 'vitest';
import { addErrands, changeList, deliverList, emptyBook, errandBookSchema, openListOf, sendList, setDeskSigner, setPlayers, type ErrandBook, type Step } from './errands';
import { callDeliverer, setOffer } from './offers';
import { emptyHomeFile, withoutPhones } from './homeFile';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(`refused: ${step.why}`);
  return step.book;
}

const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }]));
const mum = { owner: 'u-1', name: 'Mari' };
const dad = { owner: 'u-2', name: 'Jaan' };
const T0 = Date.UTC(2000, 0, 3, 15, 0);

describe('errands from home: who set an item (ft_Y_17.AC28)', () => {
  it('ft_Y_17.AC28 an errand is stamped with the power user who set it; a change by the other keeps the stamp, an errand added is stamped by its writer', () => {
    let book = ok(deliverList(ok(sendList(base, { id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'game-coins', count: 2 }, errands: [{ words: 'Bed', by: mum }] })), 'l1'));
    expect(openListOf(book, 'p1')!.errands[0]!.by).toEqual(mum);
    book = ok(changeList(book, 'l1', { carrier: { kind: 'kiur' }, prize: { kind: 'game-coins', count: 2 }, errands: [{ keep: 'e1', words: 'Bed, made', by: dad }, { words: 'Toys', by: dad }] }));
    expect(openListOf(book, 'p1')!.errands.map((e) => e.by)).toEqual([mum, dad]);
    book = ok(addErrands(book, 'l1', [{ words: 'Cat', by: mum }]));
    expect(openListOf(book, 'p1')!.errands.map((e) => e.by?.name)).toEqual(['Mari', 'Jaan', 'Mari']);
    // an errand of no one (written before stamps, or by the game) stays so
    book = ok(addErrands(book, 'l1', [{ words: 'Plants' }]));
    expect(openListOf(book, 'p1')!.errands[3]!.by).toBeUndefined();
  });

  it('ft_Y_17.AC28 a deliverer offered by one power user brings errands stamped as theirs', () => {
    let book = ok(setOffer(base, { player: 'p1', deliverer: 'pizza-courier', errands: [{ words: 'Hoover' }], by: dad }));
    // changed by the other power user, the offer keeps the stamp of the one who made it
    book = ok(setOffer(book, { player: 'p1', deliverer: 'pizza-courier', errands: [{ words: 'Hoover the hall' }], by: mum }));
    expect(book.offers[0]!.by).toEqual(dad);
    book = ok(callDeliverer(book, 'p1', 'pizza-courier', 'l9', T0));
    expect(openListOf(book, 'p1')!.errands[0]!.by).toEqual(dad);
  });

  it('ft_Y_17.AC28 a stamp holds only an owner and a plain name', () => {
    expect(errandBookSchema.safeParse({ ...base, offers: [{ player: 'p1', deliverer: 'pizza-courier', errands: [{ words: 'x' }], by: { owner: 'u-1', name: 'a\nb' } }] }).success).toBe(false);
  });
});

describe('errands from home: coins on the desk too (ft_Y_17.AC27)', () => {
  const signer = 'ab'.repeat(32);

  it('ft_Y_17.AC27 a phone with the coin check hands it to the desk, and takes it back', () => {
    const on = ok(setDeskSigner(base, signer));
    expect(on.desk).toBe(signer);
    expect(errandBookSchema.parse(on).desk).toBe(signer);
    const off = ok(setDeskSigner(on, null));
    expect(off.desk).toBeUndefined();
    expect(setDeskSigner(base, 'not a key').ok).toBe(false);
  });

  it('ft_Y_17.AC27 Unpair all drops the check handed to the desk with the coin record', () => {
    const file = { ...emptyHomeFile(), errands: ok(setDeskSigner(emptyHomeFile().errands, signer)) };
    expect(withoutPhones(file).errands.desk).toBeUndefined();
  });
});
