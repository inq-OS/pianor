// Covers ft_1_43 rule 3: the notes of a lesson's staff, edited as written notes.
import { describe, expect, it } from 'vitest';
import { blockSchema } from '../lessons/source';
import { midiToSpelling } from '../chart/pitch';
import { addNote, alterNote, fingerNote, keyedPitch, moveNote, playNote, removeNote, setMeasure, setSignature, type StaffBlock } from './staffEdit';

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

  it('a key played is written after the chosen note as the key signature writes it, and one played with it joins its chord', () => {
    const one = playNote(staff({ notes: [60, 67], fifths: -1 }), 70, 0, false);
    expect([one.block.notes, one.block.names, one.at]).toEqual([[60, 70, 67], 'C4 Bb4 G4', 1]);
    const two = playNote(one.block, 65, one.at, true);
    expect([two.block.notes, two.block.chords, two.at]).toEqual([[60, 65, 70, 67], [1, 2, 1], 1]);
    // with no note chosen, at the end
    expect(playNote(staff(), 72, null, false).block.notes).toEqual([60, 64, 67, 72]);
  });

  it('ties and slurs stay with their notes, and go where they can no longer be written', () => {
    const tied = staff({ ties: [1], slurs: [[1, 2]] });
    expect(addNote(tied, { before: 0 }, midiToSpelling(62)).block).toMatchObject({ ties: [2], slurs: [[2, 3]] });
    const without = removeNote(tied, 1).block;
    expect([without.ties, without.slurs]).toEqual([undefined, undefined]);
    // no tie or slur beside a chord
    const chord = addNote(tied, { with: 0 }, midiToSpelling(64)).block;
    expect([chord.ties, chord.slurs, chord.chords]).toEqual([undefined, undefined, [2, 1, 1]]);
  });

  it('ft_1_39.AC15 what goes along the notes goes with them, a word and a clef to the next note when theirs is taken off', () => {
    const notes = [64, 62, 60, 57, 53, 55, 60, 64, 67], line = staff({ notes, hairpins: [[0, 3, 'crescendo'], [4, 8, 'diminuendo']], words: [[3, 'rit.'], [6, 'a tempo']] });
    const less = block(removeNote(line, 3));
    expect(less.hairpins).toEqual([[3, 7, 'diminuendo']]);
    expect(less.words).toEqual([[3, 'rit.'], [5, 'a tempo']]);
    expect(block(addNote(line, { before: 0 }, { step: 'C', alter: 0, octave: 4 })).words).toEqual([[4, 'rit.'], [7, 'a tempo']]);
    expect(block(removeNote(staff({ notes: [72, 76, 79], octaves: [[1, 2, '8va']] }), 0)).octaves).toEqual([[0, 1, '8va']]);
    const clefs = staff({ notes, clefChanges: [[3, 'bass'], [6, 'treble']] });
    expect(block(removeNote(clefs, 3)).clefChanges).toEqual([[3, 'bass'], [5, 'treble']]);
    // no bar is left in the bass clef: the staff stays in the treble one
    expect(block(removeNote(staff({ notes: [64, 57, 60], clefChanges: [[1, 'bass'], [2, 'treble']] }), 1)).clefChanges).toBeUndefined();
    // nothing is left before the bass clef: it opens the staff
    expect(block(removeNote(staff({ notes: [64, 57, 60], clefChanges: [[1, 'bass'], [2, 'treble']] }), 0)).clefChanges).toEqual([[1, 'treble']]);
  });

  it('a new key stays at its bar while that bar has a note, and signs the notes after it', () => {
    const moved = staff({ notes: [60, 62, 64, 65, 67], change: [4, 1] });
    expect(addNote(moved, { before: 0 }, midiToSpelling(59)).block.change).toEqual([4, 1]);
    expect(removeNote(moved, 0).block.change).toBeUndefined();
    expect(moveNote(moved, 4, -1).block.notes[4]).toBe(66);
    expect(moveNote(moved, 2, 1).block.notes[2]).toBe(65);
    // the first key set to the new one: no change is left
    expect(setSignature(moved, 1).block.change).toBeUndefined();
    // written in quarters of 4/4 only
    expect(setMeasure(moved, 'three')).toEqual(staff({ notes: moved.notes, measure: 'three' }));
    expect(setMeasure(moved, null)).toEqual(moved);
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

  it('an ornament the edited notes no longer go with goes alone, and a chord stays rolled from its new lowest note', () => {
    const rolled = staff({ notes: [60, 64, 67, 72], chords: [3, 1], signs: [[0, 'rolled'], [3, 'accent']], beats: [2, 2] });
    expect(block(removeNote(rolled, 0))).toMatchObject({ notes: [64, 67, 72], signs: [[0, 'rolled'], [2, 'accent']] });
    expect(block(addNote(rolled, { with: 0 }, { step: 'A', alter: 0, octave: 3 })).signs).toEqual([[0, 'rolled'], [4, 'accent']]);
    const trill = staff({ notes: [60, 64, 62, 65], signs: [[0, 'accent'], [2, 'trill']] });
    expect(block(removeNote(trill, 3)).signs).toEqual([[0, 'accent']]);
    expect(block(addNote(trill, { with: 2 }, { step: 'A', alter: 0, octave: 4 })).signs).toEqual([[0, 'accent']]);
  });
});

describe('chord symbols and the pedal along the notes changed', () => {
  const lead: StaffBlock = { type: 'staff', notes: [64, 67, 65], marks: [], symbols: [[0, 'C'], [2, 'F']], beats: [1, 1, 2] };
  it('a note added under one with a symbol leaves the lengths, and the symbol goes', () => {
    const { block } = addNote(lead, { with: 0 }, midiToSpelling(60));
    expect(block.beats).toEqual([1, 1, 2]);
    expect(block.symbols).toBeUndefined();
  });
  it('a pedal starts with the whole chord, whichever of its notes went lowest', () => {
    const chord: StaffBlock = { type: 'staff', notes: [60, 64, 67, 72], chords: [2, 1, 1], marks: [], pedals: [[0, 3]] };
    expect(moveNote(chord, 0, 3).block.pedals).toEqual([[0, 3]]);
  });
});
