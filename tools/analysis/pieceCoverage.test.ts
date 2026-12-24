import { describe, expect, it } from 'vitest';
import { compilePiece } from '../../src/core/piece/compile';
import { coverageOf, gapLines, kindsOf, renderCoverage, type CoveredPiece } from './pieceCoverage';

const chartOf = (body: string, { meter = '4/4', key = 'C', hands = ['RH'] } = {}) => {
  const meta = JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands, phrases: [{ name: 'p', bars: [1, 1] }], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
  const { chart, diagnostics } = compilePiece({ abc: `X:1\nT:T\nM:${meter}\nL:1/4\nK:${key}\n${body}`, meta });
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};
const TWO_HANDS = (right: string, left: string) => `V:RH clef=treble\n${right}\nV:LH clef=bass\n${left}`;
const both = { hands: ['RH', 'LH'] };
const piece = (song: string, points: number, chart = chartOf('C D E F | G4 |]')): CoveredPiece => ({ song, points, chart });

describe('the coverage of the piece book', () => {
  it('names the hands, the meter, the key and the rhythm of a plain tune', () => {
    expect([...kindsOf(chartOf('C D E F | G4 |]'))].sort()).toEqual(['4/4 and 2/2', 'Major, no signs', 'Quarters and longer only', 'Right hand alone']);
  });

  it('tells hands that play together from hands that take turns', () => {
    expect(kindsOf(chartOf(TWO_HANDS('C D E F | G4 |]', 'C,4 | G,4 |]'), both))).toContain('Both together');
    expect(kindsOf(chartOf(TWO_HANDS('C D E F | z4 |]', 'z4 | C, D, E, F, |]'), both))).toContain('Both, one after the other');
  });

  it('reads a minor key, and a sign outside the key but not one the key gives', () => {
    expect(kindsOf(chartOf('D F A B | ^c d ^c d |]', { key: 'Dm' }))).toContain('Signs outside the key');
    const plain = kindsOf(chartOf('D F A B | B A G F |]', { key: 'Dm' }));
    expect(plain).toContain('Minor, 0 or 1 sharp or flat');
    expect(plain).not.toContain('Signs outside the key');
  });

  it('counts a dotted quarter as a rhythm in quarters, and as the plain beat in eighths', () => {
    expect(kindsOf(chartOf('C3/2 D/ E2 | C3/2 D/ E2 |]'))).toContain('Dotted quarter');
    expect(kindsOf(chartOf('C3/2 D3/2 | E3/2 C3/2 |]', { meter: '6/8' }))).not.toContain('Dotted quarter');
  });

  it('finds an upbeat, a tie and leaps', () => {
    const kinds = kindsOf(chartOf('C | C A C A | C A C2- | C3 |]'));
    for (const kind of ['Starts with an upbeat', 'Ties', 'Leaps of a sixth or more'] as const) expect(kinds).toContain(kind);
  });

  it('sees two voices in one hand whichever numbers they carry', () => {
    const chart = chartOf('C D E F | G4 |]');
    const voiced = (voice: number) => ({ ...chart, notes: chart.notes.map((n, i) => (i < 2 ? { ...n, voice } : n)) });
    expect(kindsOf(voiced(2))).toContain('Two voices in one hand');
    expect(kindsOf(voiced(3))).toContain('Two voices in one hand');
    expect(kindsOf(chart)).not.toContain('Two voices in one hand');
  });

  it('counts the parts of one song once in a cell, a score on a border in the harder column', () => {
    const { tunes, pieces, all } = coverageOf([piece('a', 4.9), piece('a', 1), piece('b', 5)], []);
    expect({ tunes, pieces }).toEqual({ tunes: 2, pieces: 3 });
    expect(all).toEqual([1, 1, 0, 0, 0, 0, 0, 0]);
  });

  it('marks a gap only where enough of the books have the kind and we hardly do', () => {
    const waltz = chartOf('C D E | G3 |]', { meter: '3/4' });
    const books = (waltzes: number, plain: number) => [...Array.from({ length: waltzes }, (_, i) => piece(`w${i}`, 12, waltz)), ...Array.from({ length: plain }, (_, i) => piece(`p${i}`, 12))];
    const gapsOf = (ours: CoveredPiece[], theirs: CoveredPiece[]) => gapLines(coverageOf(ours, theirs)).filter((line) => line.includes('3/4'));
    expect(gapsOf([], books(3, 17))).toEqual(["10-15 points, 3/4: 0 of ours, 15% of the books' numbers"]);
    expect(gapsOf([], books(2, 18))).toEqual([]);
    expect(gapsOf([], books(3, 10))).toEqual([]);
    expect(gapsOf(['a', 'b', 'c'].map((song) => piece(song, 12, waltz)), books(3, 17))).toEqual([]);
  });

  it('draws every count, with the gaps framed', () => {
    const page = renderCoverage(coverageOf([piece('a', 12)], Array.from({ length: 20 }, (_, i) => piece(`p${i}`, 32))));
    expect(page).toContain('1 approved pieces, 1 tunes');
    expect(page).toMatch(/class="gap"[^>]*title="100% of the books' numbers">0</);
    expect(page).toContain('fewer than 20 book numbers: 0-5, 5-10, 10-15, 15-20, 20-25, 25-30, 40+ points');
  });
});
