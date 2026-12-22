// Covers ft_Y_04.AC9, core_09.AC76.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Chart, ChartNote, PieceMeta } from '../../src/core/chart/index.ts';
import { compilePiece } from '../../src/core/piece/compile.ts';
import { chartToAbc } from '../../src/core/import/toAbc.ts';
import { playedKeys, roundTrip } from './abcRoundTrip.ts';

const PPQ = 480;
/** Every length the game writes as one note or rest: whole to thirty-second, dotted, double dotted, dotted sixteenth. */
const LENGTHS = [4, 3.5, 3, 2, 1.75, 1.5, 1, 0.875, 0.75, 0.5, 0.375, 0.25, 0.125].map((q) => q * PPQ);
const METERS = [[4, 4], [3, 4], [2, 4], [6, 8]] as const;
/** White keys only, so a pitch has one spelling: right hand C5 to B6 (its second voice C3 to B4), left hand C2 to B3. */
const WHITE = [0, 2, 4, 5, 7, 9, 11] as const;
const STEPS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;

const metaOf = (hands: string[]): PieceMeta => {
  const r = compilePiece({ abc: 'X:1\nT:T\nM:4/4\nL:1/8\nQ:1/4=90\nK:C\nC8 |]\n', meta: JSON.stringify({ id: 't', title: 'T', level: 1, status: 'draft', hands, phrases: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'test' } }) });
  return r.meta!;
};

/** synthetic: a base chart of two hands in a meter, whose notes the property replaces. */
function baseChart(num: number, den: number): Chart {
  const r = compilePiece({
    abc: `X:1\nT:T\nM:${num}/${den}\nL:1/8\nQ:1/4=90\nK:C\nV:RH clef=treble\nV:LH clef=bass\nV:RH\nc8 |]\nV:LH\nC,8 |]\n`.replace(/c8/, `c${(num * 8) / den}`).replace(/C,8/, `C,${(num * 8) / den}`),
    meta: JSON.stringify({ id: 't', title: 'T', level: 1, status: 'draft', hands: ['RH', 'LH'], phrases: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'test' } }),
  });
  if (!r.chart) throw new Error(r.diagnostics.map((d) => d.message).join('\n'));
  return r.chart;
}

/** One voice's bar: lengths that fill it exactly, each a rest or a chord of 1 to 3 keys (indexes into the white keys). */
const barOf = (length: number) =>
  fc.array(fc.record({ pick: fc.nat(LENGTHS.length - 1), rest: fc.boolean(), keys: fc.uniqueArray(fc.nat(13), { minLength: 1, maxLength: 3 }) }), { minLength: 1, maxLength: 16 }).map((events) => {
    const out: { dur: number; rest: boolean; keys: number[] }[] = [];
    let left = length;
    for (const e of events) {
      if (left === 0) break;
      const fits = LENGTHS.filter((l) => l <= left);
      const dur = fits[e.pick % fits.length]!;
      out.push({ dur, rest: e.rest, keys: e.keys });
      left -= dur;
    }
    // the rest of the bar in the longest lengths that fit
    for (const l of LENGTHS) {
      while (left >= l) {
        out.push({ dur: l, rest: true, keys: [] });
        left -= l;
      }
    }
    return out;
  });

const pieceOf = (bars: number, barLength: number) => fc.array(barOf(barLength), { minLength: bars, maxLength: bars });

type Piece = ReturnType<typeof pieceOf> extends fc.Arbitrary<infer T> ? T : never;

function chartOf(base: Chart, barLength: number, hands: { rh: Piece; lh: Piece; rh2?: Piece }): Chart {
  const template = base.notes[0]!;
  const track = (hand: 'RH' | 'LH') => base.tracks.find((t) => t.hand === hand)!.id;
  const notes: ChartNote[] = [];
  const voices: [string, Piece, number, number][] = [['RH', hands.rh, 72, 1], ['LH', hands.lh, 36, 1]];
  if (hands.rh2) voices.push(['RH', hands.rh2, 48, 2]);
  for (const [hand, bars, low, voice] of voices) {
    bars.forEach((bar, b) => {
      let tick = b * barLength;
      for (const e of bar) {
        if (!e.rest) {
          for (const k of e.keys) {
            const octave = Math.floor(k / 7);
            const midi = low + octave * 12 + WHITE[k % 7]!;
            notes.push({ ...template, track: track(hand as 'RH' | 'LH'), voice, tick, dur: e.dur, midi, bar: b, spelling: { step: STEPS[k % 7]!, alter: 0, octave: Math.floor(midi / 12) - 1 } });
          }
        }
        tick += e.dur;
      }
    });
  }
  const count = hands.rh.length;
  return { ...base, notes, bars: Array.from({ length: count }, (_, i) => ({ index: i, startTick: i * barLength, endTick: (i + 1) * barLength })) };
}

describe('the note writer keeps every note of a random piece (ft_Y_04.AC9, core_09.AC76)', () => {
  it('ft_Y_04.AC9 core_09.AC76 a piece of one voice a hand in any length the game writes comes back note for note', async () => {
    const meta = metaOf(['RH', 'LH']);
    await fc.assert(
      fc.property(fc.constantFrom(...METERS).chain(([num, den]) => {
        const barLength = (num * 4 * PPQ) / den;
        return fc.record({ num: fc.constant(num), den: fc.constant(den), rh: pieceOf(3, barLength), lh: pieceOf(3, barLength) });
      }), ({ num, den, rh, lh }) => {
        const barLength = (num * 4 * PPQ) / den;
        const chart = chartOf(baseChart(num, den), barLength, { rh, lh });
        if (chart.notes.length === 0) return;
        const written = chartToAbc(chart);
        if (!written.ok) throw new Error(`${written.reason}: ${JSON.stringify(written.problems.slice(0, 3))}`);
        const result = roundTrip(chart, { ...meta, hands: written.hands });
        expect(result.kind === 'changed' ? `${result.first}\n${written.abc}` : result.kind).toBe('same');
        expect(playedKeys(chart).length).toBeGreaterThan(0);
      }),
      { numRuns: 300, seed: 76 },
    );
  });

  it('ft_Y_04.AC9 core_09.AC76 a right hand of two voices comes back note for note, or the writer says what it changed or refuses', async () => {
    const meta = metaOf(['RH', 'LH']);
    await fc.assert(
      fc.property(fc.constantFrom(...METERS).chain(([num, den]) => {
        const barLength = (num * 4 * PPQ) / den;
        return fc.record({ num: fc.constant(num), den: fc.constant(den), rh: pieceOf(2, barLength), rh2: pieceOf(2, barLength), lh: pieceOf(2, barLength) });
      }), ({ num, den, rh, rh2, lh }) => {
        const barLength = (num * 4 * PPQ) / den;
        const chart = chartOf(baseChart(num, den), barLength, { rh, rh2, lh });
        const written = chartToAbc(chart);
        if (!written.ok || chart.notes.length === 0) return;
        const result = roundTrip(chart, { ...meta, hands: written.hands });
        // never changed in silence: a change comes with a warning
        if (result.kind !== 'same') expect({ kind: result.kind, warnings: written.warnings.length > 0 }).toEqual({ kind: result.kind, warnings: true });
        expect(result.kind).not.toBe('not-compiled');
      }),
      { numRuns: 300, seed: 77 },
    );
  });
});
