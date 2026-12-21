// Covers core_19.AC7: the tune rules the first boards produced (rule 6), each on its own.
import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart';
import { compilePiece } from '../piece/compile';
import { variation } from './index';
import { topLine, tuneProblem } from './tune';

const meta = (hands: string[]) =>
  JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands, phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
function chartOf(abc: string, hands = ['RH'], length = '1/4'): Chart {
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:${length}\nK:C\n${abc}`, meta: meta(hands) });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
}
const rh = (chart: Chart) => topLine(chart.notes.filter((n) => n.track === 'rh'));
const lh = (chart: Chart) => chart.notes.filter((n) => n.track === 'lh');

describe('the tune rules of widen (core_19 rule 6)', () => {
  // C4 E4 F4 E4 C4: the F (index 2) is the note a widening would move
  const chart = chartOf('C E F E | C4 |]');
  const line = rh(chart);

  it('core_19.AC7 passes a widened note that leaps and then turns back by a skip at most', () => {
    expect(tuneProblem(chart, line, 2, 67, [])).toBeNull();
  });

  it('core_19.AC7 refuses a tritone with either neighbour', () => {
    expect(tuneProblem(chart, line, 2, 70, [])).toBe('tritone');
    expect(tuneProblem(chartOf('C D F A | C4 |]'), rh(chartOf('C D F A | C4 |]')), 2, 63, [])).toBe('tritone');
  });

  it('core_19.AC7 refuses a widened note that repeats its neighbour', () => {
    expect(tuneProblem(chart, line, 2, 64, [])).toBe('repeats-neighbour');
  });

  it('core_19.AC7 refuses a leap not followed by a turn back of a major third at most, a step in a bar of steps', () => {
    expect(tuneProblem(chart, line, 2, 72, [])).toBe('leap-after-leap');
    const onward = chartOf('C E F A | C4 |]');
    expect(tuneProblem(onward, rh(onward), 2, 67, [])).toBe('leap-after-leap');
    // in a bar of steps the line must step back: C D E widened to C F E passes, C D E D widened to C D F D does not
    const steps = chartOf('C D E D | C4 |]');
    expect(tuneProblem(steps, rh(steps), 1, 65, [])).toBeNull();
    expect(tuneProblem(steps, rh(steps), 2, 65, [])).toBe('leap-after-leap');
  });

  it('core_19.AC7 refuses a new harsh clash with the other hand, but not one the plain note already made', () => {
    const two = chartOf('V:RH clef=treble\nV:LH clef=bass\nV:RH\nC E F E | C4 |]\nV:LH\nC,4 | C,4 |]', ['RH', 'LH']);
    // against the held C3 a G is fine, an F sharp a tritone
    expect(tuneProblem(two, rh(two), 2, 67, lh(two))).toBeNull();
    expect(tuneProblem(two, rh(two), 2, 66, lh(two))).toBe('clash');
    // over a held B2 the plain F already makes a tritone: a C4 there, a minor ninth, is no new clash
    const held = chartOf('V:RH clef=treble\nV:LH clef=bass\nV:RH\nC E F E | D4 | C4 |]\nV:LH\nB,,4 | G,,4 | C,4 |]', ['RH', 'LH']);
    expect(tuneProblem(held, rh(held), 2, 60, lh(held))).toBeNull();
    // a left-hand note struck while the widened note still sounds counts too
    const later = chartOf('V:RH clef=treble\nV:LH clef=bass\nV:RH\nC E F2 | E D C2 |]\nV:LH\nE, E, z C, | C,4 |]', ['RH', 'LH']);
    expect(tuneProblem(later, rh(later), 2, 66, lh(later))).toBe('clash');
  });

  it('core_19.AC7 refuses a note inside a fast stepwise run of four notes or more', () => {
    const run = chartOf('C D E F G2 E2 | C8 |]', ['RH'], '1/8');
    expect(tuneProblem(run, rh(run), 2, 67, [])).toBe('run');
    const slow = chartOf('C D E F | G2 E2 |]');
    expect(tuneProblem(slow, rh(slow), 2, 67, [])).toBeNull();
  });

  it('core_19.AC7 refuses a note whose beat figure comes again, the same or on other keys, in any hand', () => {
    const copied = chartOf('C E F A G2 E2 | C8 |]', ['RH'], '1/8');
    // the beat C-E comes again a fourth higher as F-A
    expect(tuneProblem(copied, rh(copied), 1, 67, [])).toBe('copied-figure');
    const plain = chartOf('C E D F E2 D2 | C8 |]', ['RH'], '1/8');
    expect(tuneProblem(plain, rh(plain), 1, 65, [])).toBeNull();
    // a bar that comes again whole, a fifth higher, though each beat holds one note
    const bars = chartOf('C2 E2 F2 D2 | G2 B2 c2 A2 | C8 |]', ['RH'], '1/8');
    expect(tuneProblem(bars, rh(bars), 1, 67, [])).toBe('copied-figure');
  });

  it('core_19.AC7 refuses a note of a cadence: the last of a phrase, or a leading note that rises home', () => {
    const lead = chartOf('C D B, C | E D C2 |]');
    expect(tuneProblem(lead, rh(lead), 2, 57, [])).toBe('cadence');
  });

  it('core_19.AC7 refuses a widened note that makes a cadence: a new leading note rising home, or home reached early in the last two bars', () => {
    // F E D C: D widened down to B, which then rises to the home C
    const made = chartOf('G F E D | C4 |]');
    expect(tuneProblem(made, rh(made), 3, 59, [])).toBe('cadence');
    // G D E F | E D C: in the last two bars, the second E widened down to C lands home before the end
    const early = chartOf('G D E F | E D C2 |]');
    expect(tuneProblem(early, rh(early), 4, 60, [])).toBe('cadence');
  });
});

describe('the tune rule of octave (core_19 rule 6)', () => {
  it('core_19.AC7 refuses an octave that puts most of the hand on ledger lines it did not need', () => {
    const chart = chartOf('A B A B | G4 |]');
    const phrase = { chart, bars: { from: 0, to: 1 } };
    expect(variation({ kind: 'octave', arg: -1 }, phrase, 's')).toMatchObject({ ok: false, reason: 'ledger' });
    expect(variation({ kind: 'octave', arg: 1 }, { chart: chartOf('C E G E | C4 |]'), bars: { from: 0, to: 1 } }, 's')).toMatchObject({ ok: true });
  });
});
