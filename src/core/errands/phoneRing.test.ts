// Covers ft_Y_17.AC18, ft_Y_17.AC19 (the telephone rings for errands: the pattern, who calls by phone and what rings).
import { describe, expect, it } from 'vitest';
import { changeList, confirmErrand, deliverList, emptyBook, sendBack, sendList, setPlayers, tickErrand, type ErrandBook, type ListDraft, type Step } from './errands';
import { DEFAULT_RING_PATTERN, PAUSE_SECONDS, RING_COUNTS, RING_SECONDS, byPhone, nextStep, phoneCall, phoneRings, ringNotes, ringPatternSchema, ringingNow, ringingSeconds } from './phoneRing';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(step.why);
  return step.book;
}

const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]));
const draft: ListDraft = { id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [{ picture: 'bed', words: 'make the bed' }] };

describe('the telephone\'s ring for a new errand (ft_Y_17.AC18)', () => {
  it('ft_Y_17.AC18 rings 2 s, pauses 3 s, until answered by default; a count stops it', () => {
    expect(DEFAULT_RING_PATTERN).toEqual({ ringSeconds: 2, pauseSeconds: 3, rings: 0 });
    expect(ringingSeconds(DEFAULT_RING_PATTERN)).toBe(Infinity);
    expect(ringingNow(DEFAULT_RING_PATTERN, 500)).toBe(true);
    const three = { ...DEFAULT_RING_PATTERN, rings: 3 };
    expect(ringingSeconds(three)).toBe(12);
    expect(ringingNow(three, 0)).toBe(true);
    expect(ringingNow(three, 1.9)).toBe(true);
    expect(ringingNow(three, 2.5)).toBe(false);
    expect(ringingNow(three, 5)).toBe(true);
    expect(ringingNow(three, 10.5)).toBe(true);
    expect(ringingNow(three, 12)).toBe(false);
    // ringing until answered gives its first ring, which the player repeats
    expect(ringNotes(DEFAULT_RING_PATTERN)).toEqual(ringNotes({ ...DEFAULT_RING_PATTERN, rings: 1 }));
  });

  it('ft_Y_17.AC18 the trill sounds only in the rings, on keys the EZ-220 has', () => {
    const three = { ...DEFAULT_RING_PATTERN, rings: 3 };
    const notes = ringNotes(three);
    expect(notes.length).toBeGreaterThan(0);
    for (const n of notes) {
      expect(ringingNow(three, n.at)).toBe(true);
      expect(n.midi).toBeGreaterThanOrEqual(36);
      expect(n.midi).toBeLessThanOrEqual(96);
    }
    expect(Math.max(...notes.map((n) => n.at))).toBeGreaterThan(10);
  });

  it('ft_Y_17.AC18 the power user\'s steps go round and every step is a valid pattern', () => {
    expect(nextStep(RING_SECONDS, 5)).toBe(1);
    expect(nextStep(RING_COUNTS, 3)).toBe(4);
    expect(nextStep(RING_COUNTS, 10)).toBe(0);
    expect(nextStep(PAUSE_SECONDS, 7)).toBe(1);
    for (const ringSeconds of RING_SECONDS) for (const pauseSeconds of PAUSE_SECONDS) for (const rings of RING_COUNTS) {
      expect(ringPatternSchema.safeParse({ ringSeconds, pauseSeconds, rings }).success).toBe(true);
    }
  });

  it('ft_Y_17.AC18 a new list rings for its player only; a list still at the door rings on entering the room', () => {
    const sent = ok(sendList(base, draft));
    expect(phoneRings(base, sent, 'p1')).toBe(true);
    expect(phoneRings(base, sent, 'p2')).toBe(false);
    expect(phoneRings(sent, sent, 'p1')).toBe(false);
    expect(phoneRings(null, sent, 'p1')).toBe(true);
    const delivered = ok(deliverList(sent, 'l1'));
    expect(phoneRings(sent, delivered, 'p1')).toBe(false);
    expect(phoneRings(null, delivered, 'p1')).toBe(false);
    expect(phoneRings(null, base, 'p1')).toBe(false);
  });

  it('ft_Y_17.AC18 an errand added to the list being done rings; a list changed without one does not', () => {
    const delivered = ok(deliverList(ok(sendList(base, draft)), 'l1'));
    const added = ok(changeList(delivered, 'l1', { carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [{ keep: 'e1', picture: 'bed', words: 'make the bed' }, { picture: 'dishes', words: 'dishes' }] }));
    expect(phoneRings(delivered, added, 'p1')).toBe(true);
    const reworded = ok(changeList(delivered, 'l1', { carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [{ keep: 'e1', picture: 'bed', words: 'bed, please' }] }));
    expect(phoneRings(delivered, reworded, 'p1')).toBe(false);
  });

  it('ft_Y_17.AC19 a carrier with no painted figure for the doorway calls by phone: none is painted yet', () => {
    expect(byPhone({ kind: 'kiur' })).toBe(true);
    expect(byPhone({ kind: 'visitor', id: 'ice-cream-seller' })).toBe(true);
    expect(byPhone({ kind: 'kiur' }, ['kiur'])).toBe(false);
    const sent = ok(sendList(base, draft));
    expect(phoneCall(sent, 'p1')).toMatchObject({ kind: 'deliver', list: 'l1' });
    expect(phoneCall(sent, 'p1', ['kiur'])).toBeNull();
  });

  it('ft_Y_17.AC19 a line or the prize owed by phone rings once it is owed, and again on entering the room', () => {
    const delivered = ok(deliverList(ok(sendList(base, draft)), 'l1'));
    const ticked = ok(tickErrand(delivered, 'l1', 'e1'));
    const back = ok(sendBack(ticked, 'l1', 'e1'));
    expect(phoneRings(ticked, back, 'p1')).toBe(true);
    expect(phoneRings(back, back, 'p1')).toBe(false);
    expect(phoneRings(null, back, 'p1')).toBe(true);
    const complete = ok(confirmErrand(ticked, 'l1', 'e1'));
    expect(phoneRings(ticked, complete, 'p1')).toBe(true);
    // at the door, only a new list rings
    expect(phoneRings(ticked, back, 'p1', ['kiur'])).toBe(false);
  });
});
