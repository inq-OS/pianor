import { describe, expect, it } from 'vitest';
import { HeldStrokes, keepDrawing, keptIn, LiveBoard, liveMessage, notesFor, thinned, type PenStroke } from './live';
import { lessonSourceSchema, type LessonSource } from '../lessons/source';

const stroke = (x: number): PenStroke => ({ ink: 'red', points: [[x, 0.5], [x + 0.1, 0.5]] });

describe('the pen of live mode (ft_1_43 rule 7)', () => {
  it('keeps the drawing of each step: another step shows its own, going back shows it again', () => {
    const board = new LiveBoard();
    board.add(0, stroke(0.1));
    expect(board.on(1).strokes).toEqual([]);
    board.add(1, stroke(0.2));
    expect(board.on(0).strokes).toEqual([stroke(0.1)]);
    expect(board.steps()).toEqual([0, 1]);
  });

  it('takes the last stroke back, and a cleared drawing back whole', () => {
    const board = new LiveBoard();
    board.add(0, stroke(0.1));
    board.add(0, stroke(0.2));
    board.clear(0);
    expect(board.on(0).strokes).toEqual([]);
    board.undo(0);
    expect(board.on(0).strokes).toHaveLength(2);
    board.undo(0);
    expect(board.on(0).strokes).toEqual([stroke(0.1)]);
    board.undo(0);
    expect(board.canUndo(0)).toBe(false);
    board.undo(0);
    expect(board.on(0).strokes).toEqual([]);
  });

  it('a new stroke after clearing leaves the cleared drawing gone', () => {
    const board = new LiveBoard();
    board.add(0, stroke(0.1));
    board.clear(0);
    board.add(0, stroke(0.2));
    board.undo(0);
    expect(board.on(0).strokes).toEqual([]);
    expect(board.canUndo(0)).toBe(false);
  });

  it('the other window takes a drawing over as it stands, with its way back', () => {
    const one = new LiveBoard(), other = new LiveBoard();
    one.add(2, stroke(0.1));
    one.clear(2);
    other.take(2, one.on(2));
    other.undo(2);
    expect(other.on(2).strokes).toEqual([stroke(0.1)]);
  });
});

describe('what the two windows of live mode tell each other', () => {
  it('reads its own messages and nothing else', () => {
    expect(liveMessage({ type: 'step', step: 2 })).toEqual({ type: 'step', step: 2 });
    expect(liveMessage({ type: 'screen', step: 6, count: 6, shape: 0.56 })).not.toBeNull();
    expect(liveMessage({ type: 'step', step: -1 })).toBeNull();
    expect(liveMessage({ type: 'drawing', step: 0, drawing: { strokes: [{ ink: 'pink', points: [] }], cleared: null } })).toBeNull();
    expect(liveMessage('changed')).toBeNull();
  });
});

describe('the teacher\'s own notes in live mode', () => {
  const lesson = { steps: [
    { kind: 'show', blocks: [{ type: 'say', text: 'Listen' }, { type: 'note', text: 'Play it slowly', teacherOnly: true }, { type: 'note', text: '…', teacherOnly: true }] },
    { kind: 'copy', blocks: [{ type: 'say', text: 'Ask first', teacherOnly: true }] },
  ] } as unknown as LessonSource;
  it('are the notes and words meant for the teacher alone, without the empty ones', () => {
    expect(notesFor(lesson, 0)).toEqual(['Play it slowly']);
    expect(notesFor(lesson, 1)).toEqual(['Ask first']);
    expect(notesFor(lesson, 2)).toEqual([]);
  });
});

it('ft_1_43 rule 7: a drawing is kept in its step in place of the one there, and taken out with its last stroke, with only the points its lines need', () => {
  const lesson = lessonSourceSchema.parse({ schemaVersion: 2, id: 'mine', version: 1, topic: 'D1', needs: [], steps: [{ kind: 'show', blocks: [{ type: 'say', text: 'Look' }] }] });
  const stroke = { ink: 'red', on: 'page', points: [[0, 0], [1, 1]] } as const, kept = { ...stroke, points: [[0, 0], [1, 1]] as [number, number][] };
  const once = keepDrawing(lesson, 0, [kept]), twice = keepDrawing(once, 0, [...keptIn(once, 0), { ...kept, ink: 'blue' }]);
  expect(keepDrawing(twice, 0, [])).toEqual(lesson);
  expect(lessonSourceSchema.parse(twice)).toEqual(twice);
  expect(twice.steps[0]!.blocks.map((b) => (b.type === 'drawing' ? b.strokes.map((s) => s.ink) : b.type))).toEqual(['say', ['red', 'blue']]);
  expect(keepDrawing(lesson, 0, [])).toBe(lesson);
  expect(keepDrawing(lesson, 4, [kept])).toBe(lesson);
  expect(thinned({ ink: 'red', points: [[0, 0], [0.001, 0], [0.002, 0], [0.01, 0], [0.011, 0]] }).points).toEqual([[0, 0], [0.01, 0], [0.011, 0]]);
});

it('a stroke is held to the notes that were in sight when it was drawn, though the step shows others when it is kept', () => {
  const held = new HeldStrokes(), a: PenStroke = { ink: 'red', points: [[0.1, 0.1]] }, b: PenStroke = { ink: 'blue', points: [[0.2, 0.2]] };
  const by = (at: number) => (strokes: readonly PenStroke[]) => strokes.map(({ ink, points }) => ({ ink, on: 'staff' as const, at, points }));
  held.drawn(1, { strokes: [a], cleared: null }, by(0));
  expect(held.kept(1, { strokes: [a, b], cleared: null }, by(4))?.map((s) => s.at)).toEqual([0, 4]);
  expect(held.kept(1, { strokes: [a, b], cleared: null }, by(7))?.map((s) => s.at)).toEqual([0, 4]);
  expect(held.kept(2, { strokes: [a], cleared: null }, () => null)).toBeNull();
});

it('ending a live lesson would lose the steps with a stroke not kept, in their order; one kept and taken back is in the lesson still', () => {
  const board = new LiveBoard();
  board.add(3, stroke(0.3));
  board.add(1, stroke(0.1));
  board.add(2, stroke(0.2));
  board.clear(2);
  board.add(6, stroke(0.6));
  // the sixth is the end of the lesson, no step of it
  expect(board.unkept(6)).toEqual([1, 3]);
  board.keep(1);
  expect(board.unkept(6)).toEqual([3]);
  board.add(1, stroke(0.4));
  expect(board.unkept(6)).toEqual([1, 3]);
  board.undo(1);
  board.undo(1);
  expect(board.unkept(6)).toEqual([3]);
});

it('the teacher\'s window keeps a drawing as the student\'s window held it, after that window is gone or shows another root', () => {
  const screen = new HeldStrokes(), desk = new HeldStrokes(), a = stroke(0.1), b = stroke(0.2);
  const by = (at: number) => (strokes: readonly PenStroke[]) => strokes.map(({ ink, points }) => ({ ink, on: 'staff' as const, at, points }));
  screen.drawn(1, { strokes: [a, b], cleared: null }, by(0));
  const told = liveMessage({ type: 'held', step: 1, held: screen.of(1) });
  if (told?.type !== 'held') throw new Error('not read');
  desk.take(1, told.held);
  expect(desk.kept(1, { strokes: [a, b], cleared: null }, () => null)?.map((s) => s.at)).toEqual([0, 0]);
  const again = new HeldStrokes();
  again.drawn(1, { strokes: [a, b], cleared: null }, by(5));
  desk.take(1, again.of(1));
  expect(desk.kept(1, { strokes: [b], cleared: null }, () => null)?.map((s) => s.at)).toEqual([0]);
  expect(desk.kept(1, { strokes: [stroke(0.7)], cleared: null }, () => null)).toBeNull();
});

it('a stroke stays with the notes it was begun on, though the picture goes to others before it is done', () => {
  const held = new HeldStrokes(), by = (at: number) => (strokes: readonly PenStroke[]) => strokes.map(({ ink, points }) => ({ ink, on: 'staff' as const, at, points }));
  const whole: PenStroke = { ink: 'red', points: [[0.1, 0.1], [0.3, 0.1], [0.5, 0.2]] }, begun: PenStroke = { ...whole, points: whole.points.slice(0, 1) };
  held.drawn(1, { strokes: [begun], cleared: null }, by(0));
  held.drawn(1, { strokes: [whole], cleared: null }, by(5));
  expect(held.of(1).map(([, s]) => [s.at, s.points.length])).toEqual([[0, 3]]);
  held.drawn(1, { strokes: [whole, stroke(0.6)], cleared: null }, by(5));
  expect(held.of(1).map(([, s]) => s.at)).toEqual([0, 5]);
});
