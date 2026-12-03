// Covers ft_1_42.AC1, ft_1_42.AC2, ft_1_42.AC4 (the figures, what calls for them, how hard they are played).
import { describe, expect, it } from 'vitest';
import { confirmErrand, declineCashIn, deliverList, emptyBook, markPaid, prizeGiven, sendList, setPlayers, tickErrand, type ErrandBook, type ListDraft, type Step } from '../errands/errands';
import { askToCashIn } from '../errands/visit';
import { EFFECTS, effectSeconds, effectVelocity, errandCues, type EffectId } from './effects';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(step.why);
  return step.book;
}

const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]));
const draft: ListDraft = { id: 'l1', player: 'p1', carrier: { kind: 'visitor', id: 'ice-cream-seller' }, prize: { kind: 'game-coins', count: 3 }, errands: [{ picture: 'bed', words: 'make the bed' }] };

describe('the sound effects (ft_1_42)', () => {
  it('ft_1_42.AC1 each is a short figure on keys the EZ-220 has, under two seconds', () => {
    for (const id of Object.keys(EFFECTS) as EffectId[]) {
      expect(effectSeconds(id)).toBeLessThanOrEqual(2);
      for (const note of EFFECTS[id]) {
        expect(note.midi).toBeGreaterThanOrEqual(36);
        expect(note.midi).toBeLessThanOrEqual(96);
      }
    }
  });

  it('ft_1_42.AC4 the player\'s step sets how hard they are played, and off plays nothing', () => {
    const note = EFFECTS.prize[0]!;
    expect(effectVelocity(note, 0)).toBe(0);
    expect(effectVelocity(note, 1)).toBeLessThan(effectVelocity(note, 2));
    expect(effectVelocity(note, 2)).toBeLessThan(effectVelocity(note, 3));
    expect(effectVelocity(note, 3)).toBeLessThanOrEqual(127);
  });
});

describe('what calls for an effect in the errand book (ft_1_42)', () => {
  it('ft_1_42.AC2 a carrier coming to the door knocks, for its player only, and never on the visit\'s first read', () => {
    const sent = ok(sendList(base, draft));
    expect(errandCues(base, sent, 'p1')).toEqual(['carrierArrives']);
    expect(errandCues(base, sent, 'p2')).toEqual([]);
    expect(errandCues(null, sent, 'p1')).toEqual([]);
    // still at the door on the next read: no second knock
    expect(errandCues(sent, sent, 'p1')).toEqual([]);
    expect(errandCues(sent, ok(deliverList(sent, 'l1')), 'p1')).toEqual([]);
  });

  it('ft_1_42.AC2 a cash-in answered on the phone sounds paid or declined', () => {
    let book = ok(deliverList(ok(sendList(base, { ...draft, prize: { kind: 'errand-coins', count: 2 } })), 'l1'));
    book = ok(prizeGiven(ok(confirmErrand(ok(tickErrand(book, 'l1', 'e1')), 'l1', 'e1')), 'l1'));
    const asked = ok(askToCashIn(book, 'p1', { kind: 'errand-coins' }, 'c1'));
    expect(errandCues(book, asked, 'p1')).toEqual([]);
    expect(errandCues(asked, ok(markPaid(asked, 'c1')), 'p1')).toEqual(['cashInPaid']);
    expect(errandCues(asked, ok(declineCashIn(asked, 'c1')), 'p1')).toEqual(['cashInDeclined']);
    expect(errandCues(asked, ok(declineCashIn(asked, 'c1')), 'p2')).toEqual([]);
  });
});
