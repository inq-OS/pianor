import { describe, expect, it } from 'vitest';
import { askLesson, curriculumRows } from '../core/errands/lessons';
import { emptyBook } from '../core/errands/errands';
import { markBar } from './lessons';

describe("the phone's helper card (ft_1_55.AC13)", () => {
  it('ft_1_55.AC13 two taps mark the bars, in either order, never more than 4, and a third tap starts again', () => {
    const d = { from: null as number | null, to: null as number | null };
    markBar(d, 5); markBar(d, 3);
    expect(d).toEqual({ from: 3, to: 5 });
    markBar(d, 2);
    expect(d).toEqual({ from: 2, to: null });
    markBar(d, 9);
    // 2 to 9 is too long: the tap starts a new span
    expect(d).toEqual({ from: 9, to: null });
  });

  it('ft_1_55.AC13 a helper ask is kept beside a lesson ask for the same piece, must fit the piece, and is no row of the pieces', () => {
    const book = { ...emptyBook(), players: [{ id: 'mia', name: 'M' }], pieces: [{ id: 'polka', title: 'Polka', bars: 8 }] };
    const lesson = { id: 'a-000000000001', player: 'mia', piece: 'polka', kind: 'set' as const, deadline: '1999-03-14', priority: 5, sent: 1 };
    const helper = { id: 'a-000000000002', player: 'mia', piece: 'polka', kind: 'helper' as const, from: 3, to: 4, plays: 3, days: 7, sent: 2 };
    const a = askLesson(book, lesson);
    if (!a.ok) throw new Error('lesson refused');
    const b = askLesson(a.book, helper);
    if (!b.ok) throw new Error('helper refused');
    expect(b.book.asks?.map((x) => x.kind)).toEqual(['set', 'helper']);
    expect(curriculumRows(b.book, 'mia').map((r) => r.waiting)).toEqual(['set']);
    expect(askLesson(book, { ...helper, to: 9 }).ok).toBe(false);
    expect(askLesson(book, { ...helper, from: 4, to: 3 }).ok).toBe(false);
  });
});
