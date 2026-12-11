// Covers ft_Y_04.AC31.
import { describe, expect, it } from 'vitest';
import { compilePiece } from '../../src/core/piece/compile.ts';
import type { Chart, PieceMeta } from '../../src/core/chart/index.ts';
import { playedKeys, roundTrip } from './abcRoundTrip.ts';

const metaObj = { id: 't', title: 'T', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'test' } };
/** synthetic: a one-hand piece. */
function chart(body: string): { chart: Chart; meta: PieceMeta } {
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/8\nQ:1/4=90\nK:C\n${body}\n`, meta: JSON.stringify(metaObj) });
  if (!r.chart || !r.meta) throw new Error(r.diagnostics.map((d) => d.message).join('\n'));
  return { chart: r.chart, meta: r.meta };
}

describe('the round trip of the note writer (ft_Y_04.AC31)', () => {
  it('ft_Y_04.AC31 counts a tie chain as one held key, and a bar from its first onset', () => {
    const { chart: c } = chart('C4- C4 | z2 D6 |]');
    expect(playedKeys(c)).toEqual(['RH 0 0 60 1920', 'RH 1 0 62 1440']);
  });

  it('ft_Y_04.AC31 a piece the writer keeps comes back the same; one it cannot write is refused with its cause', () => {
    const { chart: c, meta } = chart('C2 D2 E2 F2 | G8 |]');
    expect(roundTrip(c, meta)).toMatchObject({ kind: 'same' });
    const short = { ...c, notes: c.notes.map((n, i) => (i === 0 ? { ...n, dur: 30 } : n)) };
    expect(roundTrip(short, meta)).toEqual({ kind: 'refused', reasons: ['a note shorter than a thirty-second'] });
  });
});
