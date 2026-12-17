import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import { abilityGrade } from './grades';
import { playPiece } from './run';
import { sweep } from './sweep';

const piece = (abc: string, hands: string[]) => {
  const { chart, diagnostics } = compilePiece({ abc, meta: JSON.stringify({ id: 'x', title: 'X', level: 3, status: 'draft', hands, phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } }) });
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};

describe('the sweep on written elements (ft_1_57 rule 9)', () => {
  it('ft_1_57.AC8 counts a press of a grace note\'s pitch as no stray: the judge rightly lets it be (d121)', () => {
    const chart = piece(['X:1', 'M:4/4', 'L:1/4', 'Q:1/4=90', 'K:C', ...Array(4).fill('{B}c {B}c {B}c {B}c |')].join('\n'), ['RH']);
    const report = sweep([{ id: 'graces', chart }], { runs: 20, seed: 1, modes: ['wait'] });
    // grade 1 hits the grace's pitch (a neighbour of c) now and then: proof the test reaches the case
    const hits = Array.from({ length: 20 }, (_, seed) => playPiece(chart, abilityGrade(1), { seed, mode: 'wait' })).filter((r) => r.keys.some((k) => k.kind === 'on' && k.midi === 71));
    expect(hits.length).toBeGreaterThan(0);
    expect(report.findings.filter((f) => f.kind === 'stray')).toEqual([]);
  });

  it('ft_1_57.AC8 counts a press of an open trill key as no stray: the judge keeps a sign\'s keys open while the next right keys are its own (d306)', () => {
    // a trill on c, then d a whole bar on and on: a slip onto c while a later d is awaited is let be, and the check agrees
    const chart = piece(['X:1', 'M:4/4', 'L:1/4', 'Q:1/4=90', 'K:C', ...Array(4).fill('!trill!c4 | d4 | d4 | d4 |')].join('\n'), ['RH']);
    const report = sweep([{ id: 'trill', chart }], { runs: 20, seed: 1, modes: ['wait'] });
    expect(report.findings.filter((f) => f.kind === 'stray')).toEqual([]);
  });

  it('ft_1_57.AC8 judges speed per hand: a dotted rhythm against triplets leaves 40 ticks between the hands, and the clean grade still plays it clean in Tempo mode', () => {
    const rh = Array(8).fill('c3/2 d/2 e3/2 f/2 |').join(' ');
    const lh = Array(8).fill('(3C,E,G, (3C,E,G, |').join(' ');
    const chart = piece(['X:1', 'M:2/4', 'L:1/8', 'Q:1/4=120', 'K:C', 'V:RH clef=treble', 'V:LH clef=bass', `V:RH`, rh, 'V:LH', lh].join('\n'), ['RH', 'LH']);
    const report = sweep([{ id: 'cross', chart }], { runs: 10, seed: 1, modes: ['tempo'] });
    expect(report.findings.filter((f) => f.grades.includes(5))).toEqual([]);
  });

  it('ft_1_57.AC8 rolls a chord in each hand on its own: a melody note over a four-key chord in fast sixteenths lands on time for the clean grade in Tempo mode', () => {
    const rh = Array(4).fill("d'afd ecaf d'afd ecaf |").join(' ');
    const lh = Array(4).fill('[D,F,A,D]16 |').join(' ');
    const chart = piece(['X:1', 'M:2/2', 'L:1/16', 'Q:1/2=120', 'K:D', 'V:RH clef=treble', 'V:LH clef=bass', 'V:RH', rh, 'V:LH', lh].join('\n'), ['RH', 'LH']);
    const report = sweep([{ id: 'roll', chart }], { runs: 4, seed: 1, modes: ['tempo'] });
    expect(report.findings.filter((f) => f.grades.includes(5))).toEqual([]);
  });

  it('ft_1_57.AC1 holds a tied note through its tie, so the clean grade holds every note full in Tempo mode, a tie over the bar line too', () => {
    // a note tied over the bar line into a step where the other hand strikes (as in Lemoine Op. 37 No. 44)
    const chart = piece(['X:1', 'M:4/4', 'L:1/8', 'Q:1/4=130', 'K:C', 'V:RH clef=treble', 'V:LH clef=bass', 'V:RH', 'c4 e2 g2- | g4 c4 |]', 'V:LH', 'C,8 | E,4 C,4 |]'].join('\n'), ['RH', 'LH']);
    for (const tempoPercent of [60, 100]) {
      const run = playPiece(chart, abilityGrade(5), { seed: 1, mode: 'tempo', tempoPercent });
      const done = run.events.find((e) => e.type === 'PieceCompleted');
      expect(done && done.type === 'PieceCompleted' ? done.result.timing?.holds : null, `${tempoPercent}%`).toMatchObject({ short: 0 });
    }
  });

  it('core_09.AC81 plays a guitarist\'s run of five and six sixteenths and triplets of mixed lengths in both hands, in Wait and Tempo mode, with no finding', () => {
    const rh = ['(5:4:5c/d/e/f/g/ (6:4:6a/g/f/e/d/c/ (3:2:2e2f (3:2:2gc2 |', '(3:2:2c2B A2 (5:4:5G/A/B/c/d/ c2 |]'].join(' ');
    const lh = ['C,4 G,,4 |', '(3:2:2C,2G,, C,6 |]'].join(' ');
    const chart = piece(['X:1', 'M:4/4', 'L:1/8', 'Q:1/4=80', 'K:C', 'V:RH clef=treble', 'V:LH clef=bass', 'V:RH', rh, 'V:LH', lh].join('\n'), ['RH', 'LH']);
    expect(chart.tuplets?.map((t) => t.actual)).toEqual([5, 6, 3, 3, 3, 5, 3]);
    const report = sweep([{ id: 'runs', chart }], { runs: 4, seed: 1 });
    expect(report.findings).toEqual([]);
  });
});
