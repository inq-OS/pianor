import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyBook, type ErrandBook, type Step } from '../core/errands/errands';
import { LIVE_AGAIN_MS, type LiveNotes } from '../core/errands/liveNotes';
import { LivePhone, clearLeftNotes } from './livePhone';

const at = (step: number) => (time: number): LiveNotes => ({ lesson: 'Half steps', step, of: 3, now: { title: 'Show', notes: ['Slowly.'] }, next: null, at: time });

function home(paired: boolean) {
  const held = { book: emptyBook() as ErrandBook, writes: 0 };
  return {
    held,
    client: {
      status: () => Promise.resolve({ ok: true as const, value: { on: true, paired, homePort: 1, addresses: [] } }),
      change: (rule: (book: ErrandBook) => Step) => { const made = rule(held.book); held.writes++; if (made.ok) held.book = made.book; return Promise.resolve({ ok: true as const }); },
    },
  };
}

describe('the taught lesson\'s notes in the home book (ft_1_43 rule 7)', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('ft_1_43.AC10 are written at each step and again while it lasts, and taken out when the lesson ends', async () => {
    const { held, client } = home(true), phone = new LivePhone(client, undefined, () => 5);
    phone.show(at(1));
    await vi.advanceTimersByTimeAsync(0);
    expect(held.book.live?.step).toBe(1);
    phone.show(at(2));
    await vi.advanceTimersByTimeAsync(LIVE_AGAIN_MS);
    expect([held.book.live?.step, held.writes]).toEqual([2, 3]);
    await phone.end();
    expect(held.book).toEqual(emptyBook());
    await vi.advanceTimersByTimeAsync(LIVE_AGAIN_MS * 2);
    expect(held.writes).toBe(4);
  });

  it('ft_1_43.AC10 left by a window that died are taken out when the studio opens, those of a lesson going on are not', async () => {
    const { held, client } = home(true), both = { ...client, readBook: () => Promise.resolve({ ok: true as const, rev: 1, book: held.book }) };
    held.book = { ...held.book, live: at(1)(1_000_000) };
    await clearLeftNotes(both, 1_030_000);
    expect(held.book.live?.step).toBe(1);
    await clearLeftNotes(both, 1_100_000);
    expect(held.book).toEqual(emptyBook());
  });

  it('ft_1_43.AC10 are not written with no phone paired', async () => {
    const { held, client } = home(false), phone = new LivePhone(client);
    phone.show(at(1));
    await phone.end();
    expect(held.writes).toBe(0);
  });
});
