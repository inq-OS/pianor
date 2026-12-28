// Covers ft_1_44 rule 7: marks put on a lesson's staff in the studio.
import { describe, expect, it } from 'vitest';
import { shippedLessonJsons } from '../../../tests/fixtures/shippedLessons';
import { blockSchema, lessonSourceSchema } from '../lessons/source';
import type { StaffBlock } from './staffEdit';
import { fittingMarks, hasMark, markSpan, toggleMark, withoutSteps } from './staffMarks';

const staff = (over: Partial<StaffBlock> = {}): StaffBlock => ({ type: 'staff', notes: [60, 64, 67, 69], marks: [], ...over });
const kinds = (block: StaffBlock, from: number, to: number) => fittingMarks(block, { from, to }).map((mark) => mark.kind);

describe('the marks of a lesson\'s staff (ft_1_44 rule 7)', () => {
  it('only the marks true of the notes are offered', () => {
    expect(kinds(staff({ notes: [64, 65] }), 0, 1)).toEqual(expect.arrayContaining(['half', 'second']));
    expect(kinds(staff({ notes: [64, 65] }), 0, 1)).not.toContain('whole');
    expect(kinds(staff({ chords: [3, 1] }), 0, 2)).toEqual(expect.arrayContaining(['major', 'one']));
    expect(kinds(staff(), 0, 0)).toContain('tonic');
  });

  it('a mark goes to the next note, over a whole chord, or as far as the teacher says', () => {
    expect(markSpan(staff(), 1, null)).toEqual({ from: 1, to: 2 });
    expect(markSpan(staff(), 3, null)).toEqual({ from: 3, to: 3 });
    expect(markSpan(staff({ chords: [3, 1] }), 1, null)).toEqual({ from: 0, to: 2 });
    expect(markSpan(staff(), 0, 3)).toEqual({ from: 0, to: 3 });
    // a chord's upper note alone, too
    expect(markSpan(staff({ chords: [3, 1] }), 1, 1)).toEqual({ from: 1, to: 1 });
  });

  it('every span of every shipped staff can be asked, and what is offered is a mark the lesson format takes', () => {
    const staves = shippedLessonJsons().flatMap((json) => lessonSourceSchema.parse(json).steps).flatMap((step) => step.blocks).filter((b): b is StaffBlock => b.type === 'staff');
    expect(staves.length).toBeGreaterThan(100);
    for (const block of staves) {
      block.notes.forEach((_, from) => block.notes.forEach((__, to) => {
        if (to < from) return;
        for (const mark of fittingMarks(block, { from, to })) if (!blockSchema.safeParse(toggleMark(block, mark)).success) throw new Error(`${mark.kind} on ${block.notes.join(' ')}`);
      }));
    }
  });

  it('a button leaves out the half steps after a name, never the half steps that are the whole sign', () => {
    expect(['Perfect fifth 5: ½ ½ ½', 'Half step ½', '½ ½ ½', '½', 'V = G'].map(withoutSteps)).toEqual(['Perfect fifth 5', 'Half step', '½ ½ ½', '½', 'V = G']);
  });

  it('a mark is put on and taken off, the marks in the order of their notes', () => {
    const late = toggleMark(staff(), { from: 2, to: 3, kind: 'whole' });
    const both = toggleMark(late, { from: 0, to: 1, kind: 'third' });
    expect(both.marks.map((mark) => mark.kind)).toEqual(['third', 'whole']);
    expect(hasMark(both, { from: 0, to: 1, kind: 'third' })).toBe(true);
    expect(toggleMark(both, { from: 2, to: 3, kind: 'whole' }).marks).toEqual([{ from: 0, to: 1, kind: 'third' }]);
  });
});
