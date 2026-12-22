import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import type { Chart } from '../chart';
import { easyOutEarns, payPerMinute, serveStudent, stepItems, sweepServed, type PhraseSource } from './served';
import { coldRows } from '../concepts';
import { shippedLadders } from '../../../tests/helpers/ladders';

const meta = JSON.stringify({ id: 't', title: 'T', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
const phrase = (abc: string): Chart => compilePiece({ abc: `X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\n${abc}|]\n`, meta }).chart!;

const trunk = shippedLadders('reading-c4')[0]!;
const values = shippedLadders('values')[0]!;
const ladders = shippedLadders('reading', 'values');

/** Hand-written phrases of the trunk's first levels (C4 D4; E4; F4; G4), each holding its level's new note often. */
const BY_LEVEL: Readonly<Record<number, readonly string[]>> = {
  1: ['C D C D|D C D C|C C D D|C4', 'D D C C|C D D C|D C C D|C4', 'C C C D|D C D D|C D C C|C4'],
  2: ['C D E D|E E D C|C E D E|C4', 'E D C D|E C E D|D E E C|C4', 'E E D D|C E C E|D E D E|C4'],
  3: ['C D E F|F E D C|F D E F|C4', 'F F E D|C F E F|D F E D|C4', 'E F D F|F C D E|F E F D|C4'],
  4: ['C E G F|G G E C|F G D G|C4', 'G F E D|G C G E|G D F G|C4', 'E G E G|F G D G|G E G D|C4'],
};
const source: PhraseSource = ({ level, count, seed }) => {
  const from = [...seed].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  const all = BY_LEVEL[level] ?? [];
  return Array.from({ length: Math.min(count, all.length) }, (_, i) => ({ id: `${level}-${(from + i) % all.length}`, chart: phrase(all[(from + i) % all.length]!) }));
};
const day = { atLevel: 3, above: 2 };

describe('simulated students served made phrases (ft_1_57.AC20)', () => {
  it('ft_1_57.AC20 a step asks the note it reads; a length or a rest is answered at the step after it', () => {
    const chart = phrase('C2 D z|E4');
    expect(stepItems(chart, trunk)).toEqual([['note:60'], ['note:62'], ['note:64']]);
    expect(stepItems(chart, values)).toEqual([[], ['value:half'], ['value:quarter', 'rest:quarter']]);
    expect(() => stepItems(chart, shippedLadders('ear')[0]!)).toThrow(/no played answers/);
  });

  it('ft_1_57.AC20 a student who reads the served levels rises through them; one who reads nothing stays at 0', () => {
    const fluent = serveStudent(source, trunk, ladders, { student: { reads: 10 }, seed: 1, days: 12, ...day });
    expect(fluent.levels.at(-1)).toBeGreaterThanOrEqual(4);
    expect(fluent.levels).toEqual([...fluent.levels].sort((a, b) => a - b));
    const none = serveStudent(source, trunk, ladders, { student: { reads: 0 }, seed: 1, days: 12, ...day });
    expect(none.levels.at(-1)).toBe(0);
    expect(none.firstTry.atLevel).toBeLessThan(fluent.firstTry.atLevel);
  });

  it('ft_1_57.AC20 a student who learns by playing reads further at the end than at the start, and the level follows', () => {
    const learner = serveStudent(source, trunk, ladders, { student: { reads: 0, learnsAfter: 25 }, seed: 2, days: 20, ...day });
    expect(learner.reads.at(-1)).toBeGreaterThan(learner.reads[0]!);
    expect(learner.levels.at(-1)).toBeGreaterThan(0);
  });

  it('core_22.AC22 the cold answers tell a level held too high from one that is read', () => {
    const run = serveStudent(source, trunk, ladders, { student: { reads: 2 }, seed: 3, days: 20, from: 4, ...day });
    const rows = coldRows(trunk, run.record, 4, '2000-01-01');
    expect(rows.slice(0, 4).map((r) => [r.level, r.verdict])).toEqual([[1, 'holds'], [2, 'holds'], [3, 'slips'], [4, 'slips']]);
  });

  it('ft_1_57.AC20 the same seed gives the same student, day for day', () => {
    const options = { student: { reads: 2 }, seed: 7, days: 5, ...day };
    expect(serveStudent(source, trunk, ladders, options)).toEqual(serveStudent(source, trunk, ladders, options));
  });

  it('ft_1_57.AC20 phrases of the easiest level pay less a minute than the phrases served', () => {
    const pay = payPerMinute(source, trunk, 3, { seed: 1, minutes: 6 });
    expect(pay.served).toBeGreaterThan(1.3 * pay.easy);
  });

  it('ft_1_57.AC20 the sweep reports the level held against the level read, and names a set held more than one too high', () => {
    const short = { ...trunk, levels: trunk.levels.slice(0, 4) };
    // every student starts held at level 3, and a level is never lowered: those who read level 1 stay two too high
    const report = sweepServed(source, [short], { runs: 2, seed: 1, days: 1, minutes: 1, from: 3, ...day });
    expect(report.settle.slice(0, 3).map(({ reads, held, truth, over }) => [reads, held, truth, over])).toEqual([[1, 3, 1, 2], [2, 3, 2, 1], [3, 3, 3, 0]]);
    expect(report.findings.filter((f) => f.kind === 'level').map((f) => f.detail)).toEqual(['students who read level 1.0 were held at 3.0']);
  });

  it('ft_1_57.AC20 the sweep names a ladder whose easiest phrases out-earn what is served', () => {
    // from level 2 up the phrases take many times as long for a little more pay
    const one: PhraseSource = ({ level, count }) => (count > 0 && level <= 3 ? [{ id: `${level}`, chart: phrase(level === 1 ? 'C D C D|C4' : Array.from({ length: 4 }, () => BY_LEVEL[1]![0]!).join('|')) }] : []);
    const short = { ...trunk, levels: trunk.levels.slice(0, 3) };
    const report = sweepServed(one, [short], { runs: 1, seed: 1, days: 2, minutes: 2, ...day });
    expect(report.settle.map((r) => r.reads)).toEqual([1, 2, 3]);
    expect(report.findings.filter((f) => f.kind === 'xp').map((f) => f.detail.split(' the easiest')[0])).toEqual(['at level 2', 'at level 3']);
  });

  it('ft_1_57.AC20 a small lead of the easiest phrases is let pass at levels 1 and 2 only', () => {
    const at = (level: number, easy: number) => easyOutEarns({ level, easy, served: 10 });
    expect([at(1, 12.5), at(2, 12.5), at(3, 10)]).toEqual([false, false, false]);
    expect([at(1, 12.6), at(2, 12.6), at(3, 10.1)]).toEqual([true, true, true]);
  });
});
