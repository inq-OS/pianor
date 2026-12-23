// Covers ft_1_30.AC13 (piece:fingers writes the numbers into the ABC and changes nothing else).
import { describe, expect, it } from 'vitest';
import { compilePiece } from '../../src/core/piece/compile';
import { writeFingers } from './fingers';

const level = { fingerings: { RH: { C4: 1, D4: 2, E4: 3, F4: 4, G4: 5 } } };
const meta = JSON.stringify({ id: 'test', title: 'Test', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'NaN', generator: { kind: 'manual' } });
const compile = (abc: string) => compilePiece({ abc, meta });
const written = (body: string) => {
  const abc = `X:1\nT:Test\nM:4/4\nL:1/4\nK:G\n% a remark\n${body}\n`;
  const { chart, sources } = compile(abc);
  return { chart: chart!, result: writeFingers(abc, chart!, sources!.notes, level) };
};

describe('piece:fingers (ft_1_30.AC13)', () => {
  it('writes a number before the note it belongs to, behind its other marks, and keeps the author\u2019s', () => {
    const { result } = written('!mf!D E ^F G | !5!A G F E |]');
    expect(result.abc).toContain('\n% a remark\n!mf!!1!D E ^F G | !5!A G F E |]\n');
    expect(result.added).toBe(1);
  });

  it('changes nothing but the fingers', () => {
    const { chart, result } = written('D E F G | A B c d | _B2 A2 |]');
    const again = compile(result.abc).chart!;
    expect(result.added).toBeGreaterThan(1);
    expect({ ...again, notes: again.notes.map((n) => Object.fromEntries(Object.entries(n).filter(([key]) => key !== 'finger'))) }).toEqual(chart);
  });

  it('shows every finger, the written ones between marks', () => {
    expect(written('D E F G | G4 |]').result.preview).toEqual(['RH: D4!1! E4 2  F#4 3  G4 4  | G4 4 ']);
  });

  it('writes a chord\u2019s numbers inside its brackets, each before its own note, in whatever order the notes stand', () => {
    const { chart, result } = written('!mf![_Ec,G]4 | D4 |]');
    expect(result.abc).toContain('\n!mf![!3!_E!1!c,!5!G]4 | ');
    const again = compile(result.abc).chart!;
    expect(again.notes.map((n) => ({ ...n, finger: undefined }))).toEqual(chart.notes.map((n) => ({ ...n, finger: undefined })));
  });

  it('keeps a number the author wrote in a chord and adds the others', () => {
    const { result } = written('[!2!Gc]4 | D4 |]');
    expect(result.abc).toMatch(/\[!2!G![45]!c\]4/);
  });

  it('refuses a chord with the same letter twice, with its bar', () => {
    expect(() => written('D E F G | [c^c]4 |]')).toThrow('bar 2');
  });
});
