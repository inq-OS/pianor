// Covers ft_Y_17.AC29 (errands wait for the end of play, unless the parent lets them ring over it).
import { describe, expect, it } from 'vitest';
import { emptyBook, sendList, setPlayers, setRingOverPlay, type ErrandBook, type Step } from './errands';
import { ringsOverPlay } from './phoneRing';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(step.why);
  return step.book;
}

const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }]));
const sent = (book: ErrandBook) => ok(sendList(book, { id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [{ words: 'make the bed' }] }));

describe('errands and play (ft_Y_17.AC29)', () => {
  it('ft_Y_17.AC29 by default a new errand never rings while the student plays and waits for the room', () => {
    expect(ringsOverPlay(base, sent(base), 'p1')).toBe(false);
  });

  it('ft_Y_17.AC29 the parent lets one player\'s errands ring over play, and takes it back', () => {
    const on = ok(setRingOverPlay(base, 'p1', true));
    expect(on.ringOverPlay).toEqual(['p1']);
    expect(ringsOverPlay(on, sent(on), 'p1')).toBe(true);
    // only a new errand rings, and only for that player
    expect(ringsOverPlay(sent(on), sent(on), 'p1')).toBe(false);
    expect(ringsOverPlay(on, sent(on), 'p2')).toBe(false);
    const off = ok(setRingOverPlay(on, 'p1', false));
    expect(off.ringOverPlay).toBeUndefined();
    expect(setRingOverPlay(base, 'nobody', true).ok).toBe(false);
  });
});
