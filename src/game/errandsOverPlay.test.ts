import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyBook, sendList, setPlayers, setRingOverPlay, type ErrandBook, type Step } from '../core/errands/errands';
import { DEFAULT_RING_PATTERN } from '../core/errands/phoneRing';
import { watchErrandsOverPlay } from './errandsOverPlay';

function ok(step: Step): ErrandBook {
  if (!step.ok) throw new Error(step.why);
  return step.book;
}

const base = ok(setPlayers(emptyBook(), [{ id: 'p1', name: 'A' }]));
const sent = (book: ErrandBook) => ok(sendList(book, { id: 'l1', player: 'p1', carrier: { kind: 'kiur' }, prize: { kind: 'none' }, errands: [{ words: 'make the bed' }] }));

function setUp(books: ErrandBook[], inRoom = () => false) {
  let i = 0;
  const playNotes = vi.fn<(notes: unknown, from?: number, overPlay?: boolean) => boolean>(() => true);
  const stop = watchErrandsOverPlay({
    teacher: { home: { readBook: async () => ({ ok: true as const, rev: i, book: books[Math.min(i++, books.length - 1)]! }) } } as never,
    profiles: { profile: { id: 'p1' } } as never,
    soundEffects: { playNotes } as never,
    adminSettings: { phoneRing: DEFAULT_RING_PATTERN } as never,
  }, inRoom, 100);
  return { playNotes, stop };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('errands away from the room (ft_Y_17.AC29)', () => {
  it('ft_Y_17.AC29 a new errand rings once over play when the parent let it, heard though the student plays', async () => {
    vi.useFakeTimers();
    const on = ok(setRingOverPlay(base, 'p1', true));
    const { playNotes, stop } = setUp([on, sent(on), sent(on)]);
    await vi.advanceTimersByTimeAsync(350);
    stop();
    expect(playNotes).toHaveBeenCalledTimes(1);
    expect(playNotes.mock.calls[0]![2]).toBe(true);
  });

  it('ft_Y_17.AC29 by default a new errand waits for the room: nothing rings while the student plays elsewhere', async () => {
    vi.useFakeTimers();
    const { playNotes, stop } = setUp([base, sent(base)]);
    await vi.advanceTimersByTimeAsync(350);
    stop();
    expect(playNotes).not.toHaveBeenCalled();
  });

  it('ft_Y_17.AC29 in the room the watcher leaves the ringing to the room', async () => {
    vi.useFakeTimers();
    const on = ok(setRingOverPlay(base, 'p1', true));
    const { playNotes, stop } = setUp([on, sent(on)], () => true);
    await vi.advanceTimersByTimeAsync(350);
    stop();
    expect(playNotes).not.toHaveBeenCalled();
  });
});
