import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../curriculum/curriculum';
import { emptyBook, errandBookSchema, type ErrandBook } from './errands';
import { MAX_ASKS, applyAsk, askLesson, curriculumRows, dropAsk, settleAsks, waitingAsks, withPieceChoices, type LessonAsk } from './lessons';
import type { Week } from './week';

const book = (): ErrandBook => ({
  ...emptyBook(),
  players: [{ id: 'mia', name: 'M' }, { id: 'ott', name: 'O' }],
  pieces: [{ id: 'polka', title: 'Polka' }, { id: 'waltz', title: 'Waltz' }],
});
const set = (piece: string, over: Partial<LessonAsk> = {}): LessonAsk => ({
  id: `a-00000000000${piece.length}`, player: 'mia', piece, kind: 'set', deadline: '2000-03-14', priority: 7, sent: 1000, ...over,
});
const remove = (piece: string, over: Partial<LessonAsk> = {}): LessonAsk => {
  const ask: Partial<LessonAsk> = { ...set(piece, over), kind: 'remove' };
  delete ask.deadline;
  delete ask.priority;
  return ask as LessonAsk;
};
const NOW = '2000-03-01T10:00:00.000Z';
const curriculum = (pieces: Curriculum['pieces'] = []): Curriculum => ({ base: 85, pieces, calendar: [] });
const week = (pieces: Week['pieces']): Week => ({ player: 'mia', written: 1, minutes: [0, 0, 0, 0, 0, 0, 0], today: 0, level: 2, progress: 0.5, pieces });

describe('the teacher\'s pieces from the phone (ft_Y_18 step 9)', () => {
  it('ft_Y_18.AC8 the phone asks for a piece for a player; the ask waits in the book, which keeps its shape', () => {
    const step = askLesson(book(), set('polka'));
    expect(step.ok).toBe(true);
    if (!step.ok) return;
    expect(waitingAsks(step.book).map((a) => a.piece)).toEqual(['polka']);
    expect(errandBookSchema.safeParse(step.book).success).toBe(true);
    // a book written before asks existed reads as it was
    expect(errandBookSchema.parse(emptyBook()).asks).toBeUndefined();
  });

  it('ft_Y_18.AC8 a newer ask for the same piece replaces the older one; another player\'s or piece\'s stays', () => {
    let b = book();
    for (const ask of [set('polka'), set('waltz', { id: 'a-000000000009' }), set('polka', { id: 'a-000000000002', player: 'ott' }), remove('polka', { id: 'a-000000000003' })]) {
      const step = askLesson(b, ask);
      expect(step.ok).toBe(true);
      if (step.ok) b = step.book;
    }
    expect(b.asks?.map((a) => [a.player, a.piece, a.kind])).toEqual([['mia', 'waltz', 'set'], ['ott', 'polka', 'set'], ['mia', 'polka', 'remove']]);
  });

  it('ft_Y_18.AC8 an ask for a player the book does not list, a piece not offered, a bad date or priority, or one too many is refused', () => {
    expect(askLesson(book(), set('polka', { player: 'eve' }))).toEqual({ ok: false, why: 'no-player' });
    expect(askLesson(book(), set('menuet'))).toEqual({ ok: false, why: 'bad-value' });
    expect(askLesson(book(), set('polka', { priority: 11 }))).toEqual({ ok: false, why: 'bad-value' });
    expect(askLesson(book(), set('polka', { deadline: '14.3.2000' }))).toEqual({ ok: false, why: 'bad-value' });
    const noDate: Partial<LessonAsk> = set('polka');
    delete noDate.deadline;
    expect(askLesson(book(), noDate as LessonAsk)).toEqual({ ok: false, why: 'bad-value' });
    // taking a piece off needs no offer: the game may have dropped it from its list since
    expect(askLesson(book(), remove('menuet')).ok).toBe(true);
    const full = { ...book(), asks: Array.from({ length: MAX_ASKS }, (_, i) => set('polka', { id: `a-${String(i).padStart(12, '0')}`, piece: `p${i}` })) };
    expect(askLesson(full, set('waltz', { id: 'a-ffffffffffff' }))).toEqual({ ok: false, why: 'full' });
  });

  it('ft_Y_18.AC9 an ask applied to the curriculum puts the piece on with its deadline and priority, keeps what the teacher set under More, or takes it off', () => {
    const before = curriculum([{ piece: 'polka', deadline: '2000-01-01', priority: 2, overrides: { base: 70 } }]);
    expect(applyAsk(before, set('polka'), NOW).pieces).toEqual([{ piece: 'polka', deadline: '2000-03-14', priority: 7, overrides: { base: 70 }, setAt: NOW }]);
    expect(applyAsk(before, set('waltz'), NOW).pieces.map((p) => p.piece)).toEqual(['polka', 'waltz']);
    expect(applyAsk(before, remove('polka'), NOW).pieces).toEqual([]);
    // the rest of the curriculum stays as it was
    expect(applyAsk({ ...before, testTime: '17:00' }, set('waltz'), NOW).testTime).toBe('17:00');
  });

  it('ft_1_27.AC2 a piece set anew from the phone counts only the check-ups after it; the same deadline sent again keeps its time', () => {
    const once = applyAsk(curriculum(), set('polka'), NOW);
    expect(once.pieces[0]).toMatchObject({ setAt: NOW });
    const later = '2000-03-02T10:00:00.000Z';
    expect(applyAsk(once, set('polka', { priority: 9 }), later).pieces[0]).toMatchObject({ priority: 9, setAt: NOW });
    expect(applyAsk(once, set('polka', { deadline: '2000-04-01' }), later).pieces[0]).toMatchObject({ setAt: later });
  });

  it('ft_Y_18.AC9 settled asks leave the book, refused ones stay with their reason until the phone drops them', () => {
    const asks = [set('polka'), set('waltz', { id: 'a-000000000009' })];
    const settled = settleAsks({ ...book(), asks }, [{ id: asks[0]!.id }, { id: asks[1]!.id, refused: 'no-piece' }]);
    expect(settled.asks).toEqual([{ ...asks[1], refused: 'no-piece' }]);
    expect(waitingAsks(settled)).toEqual([]);
    const dropped = dropAsk(settled, asks[1]!.id);
    expect(dropped.ok && dropped.book.asks).toEqual([]);
    expect(dropAsk(settled, 'a-123456789012')).toEqual({ ok: false, why: 'no-errand' });
  });

  it('ft_Y_18.AC10 the pieces the game offers go into the book once, in its order; the same list leaves the book as it is', () => {
    const b = book();
    expect(withPieceChoices(b, [{ id: 'polka', title: 'Polka' }, { id: 'waltz', title: 'Waltz' }])).toBe(b);
    const next = withPieceChoices(b, [{ id: 'menuet', title: 'Menuet' }]);
    expect(next.pieces).toEqual([{ id: 'menuet', title: 'Menuet' }]);
    // a title too long for the book is cut, an empty one becomes the id
    expect(withPieceChoices(b, [{ id: 'x', title: 'y'.repeat(200) }, { id: 'z', title: ' ' }]).pieces).toEqual([{ id: 'x', title: 'y'.repeat(80) }, { id: 'z', title: 'z' }]);
    expect(errandBookSchema.safeParse(next).success).toBe(true);
  });

  it('ft_Y_18.AC8 the phone\'s rows: the week\'s pieces with what still waits for the game laid over them', () => {
    const b: ErrandBook = {
      ...book(),
      weeks: [week([{ piece: 'polka', title: 'Polka', deadline: '2000-02-01', priority: 5, level: 40, expected: 85 }, { title: 'Old', deadline: '2000-02-02', level: null, expected: 80 }])],
      asks: [set('polka', { priority: 9 }), set('waltz', { id: 'a-000000000009' }), remove('old', { id: 'a-000000000004', refused: 'failed' })],
    };
    const rows = curriculumRows(b, 'mia');
    expect(rows.map((r) => [r.piece, r.title, r.deadline, r.priority, r.waiting])).toEqual([
      ['polka', 'Polka', '2000-03-14', 9, 'set'],
      [undefined, 'Old', '2000-02-02', undefined, undefined],
      ['waltz', 'Waltz', '2000-03-14', 7, 'set'],
    ]);
    expect(curriculumRows(b, 'ott')).toEqual([]);
  });
});
