// Covers core_22.AC1, core_22.AC2.
import { describe, expect, it } from 'vitest';
import { ladderProblems, parseLadder, readingAllowed, spelledToMidi } from './index';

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
    const at2 = readingAllowed(ladder, 2);
    expect([...at2.treble]).toEqual([60, 62]);
    expect([...at2.bass]).toEqual([59]);
    expect(at2.bothStaves).toBe(false);
    const at4 = readingAllowed(ladder, 4);
    expect(at4.bothStaves).toBe(true);
    expect([...at4.treble].sort((a, b) => a - b)).toEqual([60, 62, 66, 70]);
  });

  it('core_22.AC2 at level 0 nothing is allowed, and past the top everything the ladder holds', () => {
    expect(readingAllowed(ladder, 0).treble.size).toBe(0);
    expect(readingAllowed(ladder, 99).treble.size).toBe(4);
  });

  it('core_22.AC2 spells a note name into its MIDI number', () => {
    expect(['C4', 'B3', 'F#4', 'Bb4', 'C2', 'C7'].map(spelledToMidi)).toEqual([60, 59, 66, 70, 36, 96]);
  });
});
