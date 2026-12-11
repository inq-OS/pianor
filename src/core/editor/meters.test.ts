// Covers core_09.AC77.
import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart/schema';
import { compilePiece } from '../piece/compile';
import { toAbc } from './abc';
import { fromChart } from './fromChart';
import { barTicks, editorPieceSchema, emptyPiece, placeNote, setMeter, setPickup, type EditorPiece } from './model';
import { nextLength } from './nextLength';
import { rebar } from './rebar';
import { TIME_PANEL_START, timePanelKey } from './timePanelKeys';

const meta = JSON.stringify({ id: 'm', title: 'M', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'hand' } });
const compiled = (abc: string): Chart => {
  const r = compilePiece({ abc, meta });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics ?? r));
  return r.chart;
};
const played = (c: Chart) => c.notes.map((n) => [n.tick, n.dur, n.midi]);
const ok = <T>(r: { ok: true; piece: T } | { ok: false; reason: unknown }): T => {
  if (!r.ok) throw new Error(String(r.reason));
  return r.piece;
};

describe('the piece maker writes 2/2, 3/8, 6/8, 9/8 and 12/8 (core_09.AC77)', () => {
  const cases: [string, string][] = [
    ['2/2', 'C2 D2 E2 F2 | G4 c4 |]'],
    ['3/8', 'C D E | F3 |]'],
    ['6/8', 'C D E F2 G | A3 B3 |]'],
    ['9/8', 'C D E F G A B c d | c6 G3 |]'],
    ['12/8', 'C D E F G A B4 c2 | c6 G6 |]'],
  ];
  for (const [meter, body] of cases) {
    it(`core_09.AC77 a ${meter} piece comes into the piece maker and back note for note`, () => {
      const chart = compiled(`X:1\nT:T\nM:${meter}\nL:1/8\nQ:1/4=90\nK:C\n${body}`);
      const r = fromChart(chart);
      if (!r.ok) throw new Error(r.reason);
      expect(r.problems).toEqual([]);
      const [num, den] = meter.split('/').map(Number);
      expect([r.piece.beats, r.piece.unit ?? 4]).toEqual([num, den]);
      expect(editorPieceSchema.safeParse(r.piece).success).toBe(true);
      const again = compiled(toAbc(r.piece));
      expect(again.meterMap).toEqual([{ tick: 0, num, den }]);
      expect(played(again)).toEqual(played(chart));
    });
  }

  it('core_09.AC77 a pick-up of an eighth in 6/8 is the piece maker\'s own pick-up', () => {
    const chart = compiled('X:1\nT:T\nM:6/8\nL:1/8\nQ:1/4=90\nK:C\nG | c2 d e2 f | g3 g2 |]');
    const r = fromChart(chart);
    if (!r.ok) throw new Error(r.reason);
    expect(r.piece.pickup).toBe(1);
    expect(played(compiled(toAbc(r.piece)))).toEqual(played(chart));
  });

  it('core_09.AC77 only the times the piece maker writes are a piece: 6 beats are eighths, 4 eighths are none', () => {
    const base = emptyPiece({ title: 'T', hands: 'RH', beats: 4, bars: 2 });
    expect(editorPieceSchema.safeParse({ ...base, beats: 6 }).success).toBe(false);
    expect(editorPieceSchema.safeParse({ ...base, unit: 8 }).success).toBe(false);
    expect(editorPieceSchema.safeParse({ ...base, beats: 12, unit: 8 }).success).toBe(true);
    expect(barTicks({ beats: 12, unit: 8 })).toBe(2880);
    expect(barTicks({ beats: 2, unit: 2 })).toBe(1920);
  });

  it('core_09.AC77 an empty piece takes any time; a pick-up stays only in the same note of the meter', () => {
    const p = ok(setPickup(emptyPiece({ title: 'T', hands: 'RH', beats: 4, bars: 4 }), 1));
    const six = ok(setMeter(p, { beats: 6, unit: 8 }));
    expect([six.beats, six.unit, six.pickup]).toEqual([6, 8, undefined]);
    const back = ok(setMeter(ok(setPickup(six, 2)), { beats: 9, unit: 8 }));
    expect([back.beats, back.unit, back.pickup]).toEqual([9, 8, 2]);
    expect('unit' in ok(setMeter(back, { beats: 3 }))).toBe(false);
  });

  it('core_09.AC77 a written 4/4 piece re-barred into 6/8 keeps every note where it sounds', () => {
    let p: EditorPiece = emptyPiece({ title: 'T', hands: 'RH', beats: 4, bars: 2 });
    for (const [bar, start, step] of [[0, 0, 'C'], [0, 480, 'D'], [0, 960, 'E'], [0, 1440, 'F'], [1, 0, 'G']] as const) {
      p = ok(placeNote(p, { hand: 'RH', bar, start, length: 'quarter', step, octave: 4 }));
    }
    const { piece } = rebar(p, { beats: 6, unit: 8 });
    expect([piece.beats, piece.unit]).toEqual([6, 8]);
    const at = (q: EditorPiece) => q.notes.map((n) => n.bar * barTicks(q) + n.start);
    expect(at(piece)).toEqual([0, 480, 960, 1440, 1920]);
  });

  it('core_09.AC77 after an eighth in 6/8 the next note is an eighth again', () => {
    expect(nextLength({ beats: 6, unit: 8 }, { start: 240, length: 'eighth' })).toBe('eighth');
    expect(nextLength({ beats: 4 }, { start: 0, length: 'eighth' })).toBe('eighth');
    expect(nextLength({ beats: 4 }, { start: 240, length: 'eighth' })).toBe('quarter');
  });

  it('core_09.AC77 on the time panel 6 and 9 set 6/8 and 9/8; 5 sets nothing', () => {
    expect(timePanelKey(TIME_PANEL_START, 'Digit6').action).toEqual({ kind: 'meter', beats: 6 });
    expect(timePanelKey(TIME_PANEL_START, 'Numpad9').action).toEqual({ kind: 'meter', beats: 9 });
    expect(timePanelKey(TIME_PANEL_START, 'Digit5').action).toEqual({ kind: 'none' });
  });
});
