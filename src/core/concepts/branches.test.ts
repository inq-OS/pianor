// Covers core_22.AC19 (d374).
import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import type { PracticeRecord } from '../trainer/noteBook';
import { bothStavesAt, branchesToClimb, demandOf, furthestReading, judgeConcept, ladderRows, readingBranches, readingPlace, riseLevel } from './index';
import { SHIPPED_LADDERS, shippedLadders } from '../../../tests/helpers/ladders';

const branches = readingBranches(SHIPPED_LADDERS);
const branch = (id: string) => shippedLadders(id)[0]!;
const chartOf = (body: string, hands: string[] = ['RH']) =>
  compilePiece({ abc: `X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=80\nK:C\n${hands.map((h) => `V:${h} clef=${h === 'RH' ? 'treble' : 'bass'}`).join('\n')}\n${body}\n`, meta: JSON.stringify({ id: 't', title: 't', level: 1, status: 'draft', hands, phrases: [], source: 'made', license: 'NaN', generator: { kind: 'manual' } }) }).chart!;
/** What a passage needs of the branches, those it holds nothing of left out. */
const reads = (body: string, hands?: string[]) => Object.fromEntries(Object.entries(demandOf(chartOf(body, hands), branches).demand).filter(([, level]) => level > 0));

/** The same answers on two days. */
function record(items: Readonly<Record<string, number>>): PracticeRecord {
  const days = (n: number): Record<string, [number, number]> => ({ '1998-10-01': [n, 0], '1998-09-30': [n, 0] });
  return { items: Object.fromEntries(Object.entries(items).map(([item, n]) => [item, { days: days(n), times: [], lates: [] }])), drill: [] };
}

describe('the reading ladder as branches (core_22.AC19)', () => {
  it('ft_1_52.AC10 the branches to climb are the open ones below their top, the least climbed first, then in teaching order', () => {
    const climb = (levels: Record<string, number>) => branchesToClimb(branches, levels).map((l) => l.id);
    expect(climb({})).toEqual(['reading-c4']);
    // C4 is climbed to 7 of 10, G4 to 1 of 3, C3 has just opened
    expect(climb({ 'reading-c4': 7, 'reading-g4': 1 })).toEqual(['reading-c3', 'reading-g4', 'reading-c4']);
    expect(climb({ 'reading-c4': 10, 'reading-g4': 3 })).toEqual(['reading-c3', 'reading-c5']);
    expect(climb(Object.fromEntries(branches.map((l) => [l.id, l.levels.length])))).toEqual([]);
  });

  it('ft_1_52.AC10 a branch\'s level has its place after the ground the branch grows from', () => {
    const place = (id: string, level: number) => readingPlace(branches, id, level);
    expect([place('reading-c4', 3), place('reading-c3', 1), place('reading-c5', 2)]).toEqual([3, 8, 8]);
    // C4 to 7, C3 to 5, G2 to 3
    expect(place('reading-c2', 6)).toBe(21);
    expect(place('reading-c6', 9)).toBe(23);
  });

  it('core_22.AC19 one high note raises only its own branch', () => {
    expect(reads('V:RH\nC D E F | G F E D | C2 c2 |')).toEqual({ 'reading-c4': 4, 'reading-c5': 1 });
  });

  it('core_22.AC19 two hands need both staves and the left hand\'s position', () => {
    expect(reads('V:RH\nC D E F | G4 |\nV:LH\nC,4 | G,4 |', ['RH', 'LH'])).toEqual({ 'reading-c4': 7, 'reading-c3': 5 });
    expect(bothStavesAt(branches)).toEqual({ ladder: 'reading-c4', level: 7 });
  });

  it('core_22.AC19 a note no branch holds is beyond them once; one another branch holds is not', () => {
    const report = demandOf(chartOf('V:RH\nC ^E c C |'), branches);
    expect(report.beyond).toEqual([{ ladder: 'reading-c4', thing: 'treble E#4', bar: 0 }]);
  });

  it('core_22.AC19 a level concept on a branch counts only that branch\'s notes', () => {
    const chart = chartOf('V:RH\nC D E c |');
    expect(judgeConcept({ level: { ladder: 'reading-c4', max: 2 } }, { chart, ladders: branches }).holds).toBe(true);
    expect(judgeConcept({ level: { ladder: 'reading-c5', min: 1, max: 1 } }, { chart, ladders: branches }).holds).toBe(true);
    expect(judgeConcept({ level: { ladder: 'reading-g4', max: 0 } }, { chart, ladders: branches }).holds).toBe(true);
    expect(judgeConcept({ level: { ladder: 'reading-c4', max: 10 } }, { chart: chartOf('V:RH\nC ^E C2 |'), ladders: branches }).holds).toBe(false);
  });

  it('core_22.AC19 a position learned out of order raises its own branch; the keys a branch grows from count among its answers but are never required', () => {
    const c5 = branch('reading-c5');
    // forty answers on each of C5 to E5 alone: three levels there, none on the first position
    const outOfOrder = record({ 'note:72': 20, 'note:74': 20, 'note:76': 20 });
    expect(riseLevel(c5, outOfOrder, 0, branches)).toBe(3);
    expect(riseLevel(branch('reading-c4'), outOfOrder, 0, branches)).toBe(0);
    // A4 with the first position's keys: enough answers with them, too few on its own
    const g4 = branch('reading-g4');
    const mixed = record({ 'note:60': 5, 'note:62': 5, 'note:64': 5, 'note:69': 10 });
    expect(riseLevel(g4, mixed, 0, branches)).toBe(1);
    expect(riseLevel(g4, mixed, 0)).toBe(0);
  });

  it('core_22.AC19 each branch is a row of its own, and the furthest one a passage asks for has its place on the line', () => {
    const rows = ladderRows(branches, { 'reading-c4': 4, 'reading-c5': 2 });
    expect(rows.map((r) => r.reached)).toEqual([4, 0, 0, 2, 0, 0, 0, 0]);
    expect(furthestReading(branches, { 'reading-c4': 4, 'reading-g4': 1 })).toMatchObject({ level: 1, place: branch('reading-c4').levels.length + branch('reading-c3').levels.length + 1 });
    expect(furthestReading(branches, {})).toBeNull();
  });
});
