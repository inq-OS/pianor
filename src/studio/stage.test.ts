// Covers ft_1_43 rule 3.
import { describe, expect, it } from 'vitest';
import type { StaffBlock } from '../core/studio/staffEdit';
import { PAPER, PAPER_SCALE, readPress, stagedKeys, stagedStaff } from './stage';

const staff = (over: Partial<StaffBlock> = {}): StaffBlock => ({ type: 'staff', notes: [60, 64, 67], marks: [], ...over });

describe('the lessons desk\'s stage (ft_1_43 rule 3)', () => {
  it('the staff the teacher chose holds the notes, whatever they are; without one the notes decide', () => {
    const clefs = (over: Partial<StaffBlock>) => stagedStaff(staff(over), true).clefs.map((c) => c.clef);
    const bassLine = [48, 55, 60];
    expect([clefs({ notes: bassLine }), clefs({ notes: bassLine, clefs: 'bass' }), clefs({ notes: bassLine, clefs: 'treble' }), clefs({ clefs: 'both' })])
      .toEqual([['treble', 'bass'], ['bass'], ['treble'], ['treble', 'bass']]);
  });

  it('a press on the second head of a tied note chooses that note', () => {
    const block = staff({ ties: [0] }), layout = stagedStaff(block, true), second = layout.notes.find((n) => n.index === block.notes.length)!;
    expect(layout.ties).toHaveLength(1);
    expect(readPress(layout, block, second.x, second.y)).toEqual({ note: 0 });
  });

  it('a press on a note is read back as that note, in a chord and on both staves too', () => {
    for (const block of [staff(), staff({ chords: [3] }), staff({ notes: [48, 55, 60, 64, 72], chords: [2, 3] }), staff({ notes: [61, 63], names: 'Db4 Eb4', fifths: -4 })]) {
      const layout = stagedStaff(block, true);
      expect(layout.notes).toHaveLength(block.notes.length);
      for (const n of layout.notes) expect(readPress(layout, block, n.column, n.y)).toEqual({ note: n.index });
    }
  });

  it('a press beside the notes puts one before, between or after them, with the sign the key has there', () => {
    const block = staff({ fifths: 1 }), layout = stagedStaff(block, true);
    const [c, e, g] = layout.notes, y = (position: number) => layout.systems[0]!.staves[0]!.bottomLineY - (position * layout.staffSpace) / 2;
    expect(readPress(layout, block, c!.column - 2 * layout.staffSpace, y(1))).toMatchObject({ place: { before: 0 }, spelling: { step: 'F', alter: 1, octave: 4 } });
    expect(readPress(layout, block, (c!.column + e!.column) / 2, y(3))).toMatchObject({ place: { before: 1 }, spelling: { step: 'A', alter: 0, octave: 4 } });
    expect(readPress(layout, block, g!.column + 2 * layout.staffSpace, y(0))).toMatchObject({ place: { before: 3 } });
  });

  it('a press over a note, on another line or space, joins its chord', () => {
    const block = staff(), layout = stagedStaff(block, true), [c] = layout.notes;
    expect(readPress(layout, block, c!.column, c!.y - layout.staffSpace)).toMatchObject({ place: { with: 0 }, spelling: { step: 'E', octave: 4 } });
  });

  it('on both staves a low note pressed under the treble staff shows on the bass staff, where it will stand', () => {
    const block = staff({ notes: [48, 72] }), layout = stagedStaff(block, true), [treble, bass] = layout.systems[0]!.staves;
    const on = readPress(layout, block, layout.notes[1]!.column + 3 * layout.staffSpace, treble!.bottomLineY + 2 * layout.staffSpace);
    expect(on).toMatchObject({ spelling: { step: 'A', octave: 3 }, y: bass!.topLineY });
  });

  it('a press a little off a note still chooses it', () => {
    const block = staff(), layout = stagedStaff(block, true), e = layout.notes[1]!;
    expect(readPress(layout, block, e.column, e.y + 0.38 * layout.staffSpace)).toEqual({ note: 1 });
    expect(readPress(layout, block, e.column, e.y + 0.5 * layout.staffSpace)).toMatchObject({ place: { with: 1 } });
  });

  it('a long row stays whole on the paper, and a press in its second line is read there', () => {
    const block = staff({ notes: Array.from({ length: 32 }, (_, i) => 60 + (i % 12)) }), layout = stagedStaff(block, true);
    expect(layout.pageCount).toBe(1);
    expect(layout.fits).toBe(true);
    expect(Math.max(...layout.notes.map((n) => n.x))).toBeLessThan(PAPER.w * PAPER_SCALE);
    const last = layout.notes.at(-1)!;
    expect(last.system).toBeGreaterThan(0);
    expect(readPress(layout, block, last.column, last.y)).toEqual({ note: 31 });
  });

  it('the keyboard shows C3 to C5 with the lit keys, and widens to a lit key outside it', () => {
    const keys = stagedKeys([60, 64]);
    expect(keys.filter((k) => !k.black)).toHaveLength(15);
    expect(keys.filter((k) => k.lit).map((k) => k.midi).sort()).toEqual([60, 64]);
    expect(stagedKeys([84]).some((k) => k.midi === 84 && k.lit)).toBe(true);
  });
});
