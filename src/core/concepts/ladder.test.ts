// Covers core_22.AC1, core_22.AC2, core_22.AC15, core_22.AC19.
import { describe, expect, it } from 'vitest';
import { SHIPPED_LADDERS } from '../../../tests/helpers/ladders';
import { compilePiece } from '../piece/compile';
import { demandOf, ladderProblems, parseLadder, readingAllowed, readingBranches, recordItemsOf, spelledToMidi } from './index';

const source = { id: 'book', name: 'A teaching book', what: 'its order' };
const level = (n: number, rule: object, adds = `level ${n}`) => ({ level: n, adds, sources: ['book'], rule });
const reading = (levels: object[]) => ({ schemaVersion: 1, id: 'reading', kind: 'reading', title: 'Reading notes', status: 'drafted', sources: [source], levels });

describe('a concept ladder file (core_22.AC1)', () => {
  it('core_22.AC1 reads a ladder whose levels each add one new thing', () => {
    const ladder = parseLadder(reading([level(1, { kind: 'reading', clef: 'treble', notes: ['C4', 'D4'] }), level(2, { kind: 'reading', clef: 'treble', notes: ['E4'] }), level(3, { kind: 'reading', bothStaves: true })]));
    expect(ladder.levels.map((l) => l.level)).toEqual([1, 2, 3]);
    expect(ladderProblems(ladder)).toEqual([]);
  });

  it('core_22.AC1 refuses a file with no schema version, a rule of another kind, or a note that is not spelled', () => {
    expect(() => parseLadder({ ...reading([]), schemaVersion: 2 })).toThrow();
    expect(() => parseLadder(reading([level(1, { kind: 'values', values: ['quarter'] })]))).toThrow();
    expect(() => parseLadder(reading([level(1, { kind: 'reading', clef: 'treble', notes: ['H4'] })]))).toThrow();
  });

  it('core_22.AC1 finds the faults a schema cannot: numbering with a gap, a level that adds nothing new, an unknown source', () => {
    const ladder = parseLadder(
      reading([
        level(1, { kind: 'reading', clef: 'treble', notes: ['C4'] }),
        level(3, { kind: 'reading', clef: 'treble', notes: ['C4'] }),
        { ...level(4, { kind: 'reading', bothStaves: true }), sources: ['nobody'] },
        level(5, { kind: 'reading', bothStaves: true }),
        level(6, { kind: 'reading' }),
      ]),
    );
    const problems = ladderProblems(ladder).join('\n');
    expect(problems).toContain('level 3 follows level 1');
    expect(problems).toContain('level 3 adds nothing new');
    expect(problems).toContain('level 4 names an unknown source nobody');
    expect(problems).toContain('level 5 adds nothing new');
    expect(problems).toContain('level 6 adds nothing new');
    expect(ladderProblems(parseLadder(reading([])))).toEqual(['the ladder has no levels']);
  });
});

describe('what a reading level allows (core_22.AC2)', () => {
  const ladder = parseLadder(
    reading([
      level(1, { kind: 'reading', clef: 'treble', notes: ['C4', 'D4'] }),
      level(2, { kind: 'reading', clef: 'bass', notes: ['B3'] }),
      level(3, { kind: 'reading', bothStaves: true }),
      level(4, { kind: 'reading', clef: 'treble', notes: ['F#4', 'Bb4'] }),
    ]),
  );

  it('core_22.AC2 gathers the notes of every level up to the one asked, by clef, and whether both staves are read', () => {
    const at2 = readingAllowed([ladder], { reading: 2 });
    expect([...at2.treble]).toEqual([60, 62]);
    expect([...at2.bass]).toEqual([59]);
    expect(at2.bothStaves).toBe(false);
    const at4 = readingAllowed([ladder], { reading: 4 });
    expect(at4.bothStaves).toBe(true);
    expect([...at4.treble].sort((a, b) => a - b)).toEqual([60, 62, 66, 70]);
  });

  it('core_22.AC2 at level 0 nothing is allowed, and past the top everything the ladder holds', () => {
    expect(readingAllowed([ladder], {}).treble.size).toBe(0);
    expect(readingAllowed([ladder], { reading: 99 }).treble.size).toBe(4);
  });

  it('core_22.AC2 spells a note name into its MIDI number', () => {
    expect(['C4', 'B3', 'F#4', 'Bb4', 'C2', 'C7'].map(spelledToMidi)).toEqual([60, 59, 66, 70, 36, 96]);
  });
});

describe('the record items a level adds (core_22.AC15)', () => {
  it('core_22.AC15 names a reading note by its key, an ear interval both ways, a value, a rest, a mark and a step', () => {
    expect(recordItemsOf({ kind: 'reading', clef: 'bass', notes: ['B3'] })).toEqual(['note:59']);
    expect(recordItemsOf({ kind: 'reading', bothStaves: true })).toEqual([]);
    expect(recordItemsOf({ kind: 'ear', notes: ['C#4'], semitones: [7] })).toEqual(['ear:61', 'ear:up7', 'ear:down7']);
    expect(recordItemsOf({ kind: 'values', notes: ['quarter'], rests: ['half'], marks: ['tie'] })).toEqual(['value:quarter', 'rest:half', 'value:tie']);
    expect(recordItemsOf({ kind: 'intervals', steps: [2] })).toEqual(['step:2']);
  });

  it('core_22.AC15 refuses an ear level that adds nothing, or an interval wider than three octaves', () => {
    const ear = (rule: object) => ({ schemaVersion: 1, id: 'ear', kind: 'ear', title: 'Ear', status: 'drafted', sources: [source], levels: [level(1, rule)] });
    expect(() => parseLadder(ear({ kind: 'ear' }))).toThrow();
    expect(() => parseLadder(ear({ kind: 'ear', semitones: [37] }))).toThrow();
    expect(parseLadder(ear({ kind: 'ear', semitones: [36] })).levels).toHaveLength(1);
  });
});

describe('the reading ladder as branches (core_22.AC19, d374)', () => {
  it('core_22.AC19 a piece in the C5 position needs the C5 branch, not the whole line', () => {
    const needs = (bars: string) => {
      const meta = JSON.stringify({ id: 't', title: 't', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'made', license: 'NaN', generator: { kind: 'manual' } });
      const { chart } = compilePiece({ abc: `X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=80\nK:C\nV:RH clef=treble\nV:RH\n${bars}\n`, meta });
      return Object.fromEntries(Object.entries(demandOf(chart!, readingBranches(SHIPPED_LADDERS)).demand).filter(([, level]) => level > 0));
    };
    expect(needs('c d e f | g f e d | c4 |')).toEqual({ 'reading-c5': 5 });
    expect(needs('C D E F | G F E D | C4 |')).toEqual({ 'reading-c4': 4 });
  });
});
