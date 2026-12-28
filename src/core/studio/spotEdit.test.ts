// Covers core_17 rule 11 on the desk: the spotlight and a kept drawing follow the notes they stand by while the staff is edited.
import { describe, expect, it } from 'vitest';
import { lessonSourceSchema, type Block } from '../lessons/source';
import { newSpot, setStaff, spotOn, takeOut } from './spotEdit';
import { addNote, removeNote, type StaffBlock } from './staffEdit';

const staff: StaffBlock = { type: 'staff', notes: [60, 62, 64, 65], marks: [] };
const lessonOf = (...blocks: Block[]) => lessonSourceSchema.parse({ schemaVersion: 2, id: 'mine', version: 1, topic: 'D1', needs: [], steps: [{ kind: 'show', blocks }] });
const spot: Block = { type: 'spotlight', on: 'staff', span: [1, 2] };
const G = { step: 'G', alter: 0, octave: 4 } as const;

describe('the light on some of a staff\'s notes', () => {
  const lightAfter = (block: StaffBlock) => setStaff(lessonOf(staff, spot), 0, 0, block).steps[0]!.blocks[1];
  it('goes along when a note is put before them, and grows when one is put between them', () => {
    expect(lightAfter(addNote(staff, { before: 0 }, G).block)).toEqual({ ...spot, span: [2, 3] });
    expect(lightAfter(addNote(staff, { before: 2 }, G).block)).toEqual({ ...spot, span: [1, 3] });
    expect(lightAfter(addNote(staff, { before: 4 }, G).block)).toEqual(spot);
  });

  it('stays on those left when one is taken out, and is on the whole staff once none is left', () => {
    expect(lightAfter(removeNote(staff, 0).block)).toEqual({ ...spot, span: [0, 1] });
    expect(lightAfter(removeNote(staff, 1).block)).toEqual({ ...spot, span: [1, 1] });
    expect(lightAfter(removeNote(staff, 2).block)).toEqual({ ...spot, span: [1, 1] });
    expect(lightAfter({ ...staff, notes: [60, 65] })).toEqual({ type: 'spotlight', on: 'staff' });
  });

  it('on the keys has nothing to do with the staff', () => {
    const keys: Block = { type: 'spotlight', on: 'keys', span: [60, 64] };
    expect(setStaff(lessonOf(staff, keys), 0, 0, removeNote(staff, 0).block).steps[0]!.blocks[1]).toEqual(keys);
  });

  it('begins on the staff, on the keys where there is none, and is on all of what it is turned to', () => {
    expect(newSpot([staff])).toEqual({ type: 'spotlight', on: 'staff' });
    expect(newSpot([{ type: 'say', text: 'Look' }])).toEqual({ type: 'spotlight', on: 'keys' });
    expect(spotOn({ type: 'spotlight', on: 'staff', span: [1, 2] }, 'keys')).toEqual({ type: 'spotlight', on: 'keys' });
  });
});

it('a drawing by a note goes along with it, and is gone with it', () => {
  const by = (at: number): Block => ({ type: 'drawing', strokes: [{ ink: 'red', on: 'staff', at, points: [[at, 1], [at + 0.5, 1]] }] });
  const after = (drawing: Block, block: StaffBlock) => setStaff(lessonOf(staff, drawing), 0, 0, block).steps[0]!.blocks[1];
  expect(after(by(2), addNote(staff, { before: 0 }, G).block)).toEqual(by(3));
  expect(after(by(0), addNote(staff, { before: 2 }, G).block)).toEqual(by(0));
  expect(after(by(2), removeNote(staff, 0).block)).toEqual(by(1));
  expect(after(by(2), removeNote(staff, 2).block)).toBeUndefined();
  // a note put over another makes a chord: the strikes are as many
  expect(after(by(2), addNote(staff, { with: 0 }, G).block)).toEqual(by(2));
});

it('of two like notes the light and the drawing stay by the one they were on', () => {
  const like: StaffBlock = { ...staff, notes: [60, 60, 62] }, second: Block = { type: 'spotlight', on: 'staff', span: [1, 1] };
  const stroke = (at: number): Block => ({ type: 'drawing', strokes: [{ ink: 'red', on: 'staff', at, points: [[at, 1]] }] });
  const lesson = lessonOf(like, second, stroke(1));
  expect(setStaff(lesson, 0, 0, removeNote(lesson.steps[0]!.blocks[0] as StaffBlock, 0).block).steps[0]!.blocks.slice(1)).toEqual([{ ...second, span: [0, 0] }, stroke(0)]);
});

it('a staff taken out takes its drawing along, and the light is on no note of the next one', () => {
  const drawing: Block = { type: 'drawing', strokes: [{ ink: 'red', on: 'staff', at: 1, points: [[1, 1]] }, { ink: 'red', on: 'page', points: [[0.5, 0.5]] }] };
  const left = takeOut(lessonOf(staff, spot, drawing), 0, 0).steps[0]!.blocks;
  expect(left).toEqual([{ type: 'spotlight', on: 'staff' }, { type: 'drawing', strokes: [{ ink: 'red', on: 'page', points: [[0.5, 0.5]] }] }]);
});
