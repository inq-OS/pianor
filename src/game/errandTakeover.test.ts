import { afterEach, describe, expect, it, vi } from 'vitest';
import { deliverList, emptyBook, sendList, setPlayers, type ErrandBook, type Step } from '../core/errands/errands';
import { watchErrandTakeover } from './errandTakeover';

const start = vi.fn();
vi.mock('./scenes', () => ({ startScene: (...a: unknown[]) => start(...a) }));

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(step.why);
  return step.book;
}
const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }]));
const delivered = (takeover: boolean) => ok(deliverList(ok(sendList(base, {
  id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'none' }, ...(takeover ? { takeover } : {}), errands: [{ words: 'bed' }],
})), 'l1'));

function run(book: ErrandBook, key: string) {
  const context = { teacher: { home: { readBook: async () => ({ ok: true as const, rev: 1, book }) } }, profiles: { profile: { id: 'p1' } } } as never;
  return watchErrandTakeover(context, () => ({ key, scene: {} as never }), 100);
}

afterEach(() => {
  vi.useRealTimers();
  start.mockClear();
});

describe('a list that takes over the screen (ft_Y_17.AC33)', () => {
  it('ft_Y_17.AC33 brings the room back from any other screen while the list is not done', async () => {
    vi.useFakeTimers();
    const stop = run(delivered(true), 'practice');
    await vi.advanceTimersByTimeAsync(150);
    stop();
    expect(start).toHaveBeenCalledWith(expect.anything(), 'profile');
  });

  it('ft_Y_17.AC33 leaves the screen alone when the list does not take over, or the room is shown', async () => {
    vi.useFakeTimers();
    const a = run(delivered(false), 'practice');
    const b = run(delivered(true), 'profile');
    await vi.advanceTimersByTimeAsync(350);
    a();
    b();
    expect(start).not.toHaveBeenCalled();
  });
});
