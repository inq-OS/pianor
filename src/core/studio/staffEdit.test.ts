// Covers ft_1_43 rule 3: the notes of a lesson's staff, edited as written notes.
import { describe, expect, it } from 'vitest';
import { blockSchema } from '../lessons/source';
import { addNote, alterNote, fingerNote, keyedPitch, moveNote, removeNote, setSignature, type StaffBlock } from './staffEdit';

const staff = (over: Partial<StaffBlock> = {}): StaffBlock => ({ type: 'staff', notes: [60, 64, 67], marks: [], ...over });
/** What an edit made, checked to be a block the lesson format takes. */
const block = (made: { block: StaffBlock }): StaffBlock => { expect(() => blockSchema.parse(made.block)).not.toThrow(); return made.block; };

describe('the notes of a lesson\'s staff (ft_1_43 rule 3)', () => {
  it('a note goes in before a strike, or after the last, and is the one chosen then', () => {
    const made = addNote(staff(), { before: 1 }, { step: 'D', alter: 0, octave: 4 });
    expect(block(made).notes).toEqual([60, 62, 64, 67]);
    expect(made.at).toBe(1);
    expect(addNote(staff(), { before: 3 }, { step: 'C', alter: 0, octave: 5 }).block.notes).toEqual([60, 64, 67, 72]);
  });

  it('a note joins a strike as a chord, written from its lowest up, five at most and no key twice', () => {
    const made = addNote(staff({ notes: [64, 67] }), { with: 0 }, { step: 'C', alter: 0, octave: 4 });
    expect(block(made)).toEqual(staff({ notes: [60, 64, 67], chords: [2, 1] }));
    expect(made.at).toBe(0);
    // the same key written another way is the same key
    const sharp = staff({ notes: [61] });
    expect(addNote(sharp, { with: 0 }, { step: 'D', alter: -1, octave: 4 }).block).toBe(sharp);
    const full = staff({ notes: [60, 62, 64, 65, 67], chords: [5] });
    expect(addNote(full, { with: 0 }, { step: 'A', alter: 0, octave: 4 }).block).toBe(full);
  });

  it('names are kept only where a spelling is not the usual one', () => {
    const flat = alterNote(staff(), 1, -1);
    expect(block(flat)).toEqual(staff({ notes: [60, 63, 67], names: 'C4 Eb4 G4' }));
    expect(alterNote(flat.block, 1, 0).block).toEqual(staff());
    expect(block(alterNote(staff(), 0, 1))).toEqual(staff({ notes: [61, 64, 67] }));
  });

  it('a note moved up or down takes the sign the key has there', () => {
    const inG = staff({ notes: [64, 67], fifths: 1 });
    const made = moveNote(inG, 0, 1);
    expect(block(made).notes).toEqual([66, 67]);
    expect(moveNote(staff(), 0, -7).block.notes).toEqual([48, 64, 67]);
    expect(keyedPitch({ step: 'B', octave: 4 }, -1)).toEqual({ step: 'B', alter: -1, octave: 4 });
  });

  it('a note of a chord moved past another stays the one chosen', () => {
    const made = moveNote(staff({ chords: [3] }), 0, 7);
    expect(made.block.notes).toEqual([64, 67, 72]);
    expect(made.at).toBe(2);
  });

  it('nothing goes off the keyboard', () => {
    const top = staff({ notes: [96] });
    expect(moveNote(top, 0, 1).block).toBe(top);
    expect(alterNote(top, 0, 1).block).toBe(top);
    expect(addNote(top, { before: 0 }, { step: 'C', alter: 0, octave: 1 }).block).toBe(top);
  });

  it('a mark stays with its notes, and goes with a note taken off', () => {
    const marked = staff({ marks: [{ from: 0, to: 1, kind: 'majorThird' }, { from: 1, to: 2, kind: 'minorThird' }] });
    expect(addNote(marked, { before: 0 }, { step: 'B', alter: 0, octave: 3 }).block.marks).toEqual([{ from: 1, to: 2, kind: 'majorThird' }, { from: 2, to: 3, kind: 'minorThird' }]);
    const made = removeNote(marked, 0);
    expect(block(made)).toEqual(staff({ notes: [64, 67], marks: [{ from: 0, to: 1, kind: 'minorThird' }] }));
  });

  it('the last note stays, and a chord of two becomes a note', () => {
    const one = staff({ notes: [60] });
    expect(removeNote(one, 0).block).toBe(one);
    expect(removeNote(staff({ chords: [2, 1] }), 1).block).toEqual(staff({ notes: [60, 67] }));
    expect(removeNote(staff(), 2).at).toBe(1);
  });

  it('finger numbers stay with their notes, and a new note gets one near its neighbour\'s', () => {
    const fingered = staff({ fingers: [1, 3, 5] });
    const made = addNote(fingered, { before: 1 }, { step: 'D', alter: 0, octave: 4 });
    expect(block(made).fingers).toEqual([1, 2, 3, 5]);
    expect(removeNote(made.block, 0).block.fingers).toEqual([2, 3, 5]);
    expect(fingerNote(fingered, 1, 2).block.fingers).toEqual([1, 2, 5]);
  });

  it('a key signature keeps every sound; none in C', () => {
    const inF = setSignature(staff({ notes: [70] }), -1);
    // B flat in F, not A sharp
    expect(block(inF)).toEqual(staff({ notes: [70], names: 'Bb4', fifths: -1 }));
    expect(setSignature(staff(), 0).block).toEqual(staff());
    // from one key to another it is written as the new one has it
    expect(setSignature(inF.block, 5).block).toEqual(staff({ notes: [70], fifths: 5 }));
    // a sign the new key does not have stays as it was written
    expect(setSignature(staff({ notes: [63], names: 'Eb4' }), 1).block.names).toBe('Eb4');
  });
});
