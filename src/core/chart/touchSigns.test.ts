// Covers core_09.AC84: tenuto, staccatissimo and marcato are read, played, judged, drawn and written back.
import { describe, expect, it } from 'vitest';
import { chartToAbc } from '../import/toAbc';
import { TempoMode } from '../judge/tempo';
import { laneY } from '../layout/beatLane';
import { layoutStaff } from '../layout/staff';
import { parseAbc } from '../piece/abc';
import { compilePiece } from '../piece/compile';
import { Transport } from '../transport';
import { ARTICULATION_PLAYBACK } from './articulations';
import { PLAYBACK_VELOCITY, playbackNotes } from './playback';

const META = JSON.stringify({ id: 'x', title: 'X', level: 3, status: 'draft', hands: ['RH'], phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } });
const compiled = (abc: string) => {
  const { chart, diagnostics } = compilePiece({ abc, meta: META });
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};
const chartOf = (body: string) => compiled(`X:1\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\n${body}\n`);
const errorsOf = (body: string) => parseAbc(`X:1\nM:4/4\nL:1/4\nK:C\n${body}\n`).diagnostics.filter((d) => d.severity === 'error').map((d) => d.message);

describe('tenuto, staccatissimo and marcato (core_09.AC84)', () => {
  it('core_09.AC84 reads each sign by its ABC names, on every note of a chord', () => {
    const chart = chartOf('!tenuto!C !wedge!D !staccatissimo!E !^!F | !marcato![CE]4 |]');
    expect(chart.notes.map((n) => n.articulations)).toEqual([['tenuto'], ['staccatissimo'], ['staccatissimo'], ['marcato'], ['marcato'], ['marcato']]);
  });

  it('core_09.AC84 refuses two signs on one note that say opposite things', () => {
    expect(errorsOf('.!wedge!C D E F |]')).toEqual([expect.stringContaining('both staccato and staccatissimo')]);
    expect(errorsOf('!tenuto!!wedge!C D E F |]')).toEqual([expect.stringContaining('both tenuto and staccatissimo')]);
    expect(errorsOf('!>!!^!C D E F |]')).toEqual([expect.stringContaining('both accent and marcato')]);
  });

  it('core_09.AC84 sounds a tenuto in full, a wedge for a quarter, a dot with a line as a portato, a marcato louder than an accent', () => {
    const [tenuto, wedge, both, hat] = playbackNotes(chartOf('!tenuto!C !wedge!D !tenuto!.E !^!F |]'));
    const long = (n: typeof tenuto) => (n!.endMs - n!.startMs) / 500;
    expect(long(tenuto)).toBeCloseTo(1);
    expect(long(wedge)).toBeCloseTo(ARTICULATION_PLAYBACK.staccatissimoShare);
    expect(long(both)).toBeCloseTo(ARTICULATION_PLAYBACK.portatoShare);
    expect(long(hat)).toBeCloseTo(1);
    expect(hat!.velocity - PLAYBACK_VELOCITY).toBeGreaterThan(ARTICULATION_PLAYBACK.accentVelocity);
  });

  it.each([['!wedge!', 240, 100], ['!tenuto!', 240, 0], ['!tenuto!', 990, 100]])('core_09.AC84 in Tempo mode a half note under %s let go after %i ms: full only when held for what it sounds', (sign, offMs, full) => {
    const chart = chartOf(`${sign}C2 C2 | C4 |]`);
    const transport = new Transport(chart, { countInBars: 0 });
    const mode = new TempoMode(chart, transport);
    transport.start(0);
    mode.handle({ kind: 'on', midi: 60, velocity: 80, timeMs: 0, source: 'test' });
    mode.handle({ kind: 'off', midi: 60, velocity: 0, timeMs: offMs, source: 'test' });
    const hold = mode.getState().timings![0]!.hold;
    if (full === 100) expect(hold).toBe(100);
    else expect(hold).toBeLessThan(100);
  });

  it('core_09.AC84 draws the line and the wedge in a space, never on a staff line, and the hat over the staff whichever way the stem goes', () => {
    const chart = chartOf('!tenuto!E !tenuto!F !tenuto!G !tenuto!A | !tenuto!c !tenuto!d !wedge!B !wedge!G | !^!E !^!c .G .c |]');
    const layout = layoutStaff(chart, { viewport: { width: 1920, height: 1080 } });
    const S = layout.staffSpace;
    for (const mark of layout.articulations!) {
      const staff = layout.systems[mark.system]!.staves[mark.staff]!;
      const head = layout.notes.find((n) => n.index === mark.note)!;
      if (mark.kind === 'marcato') {
        expect(mark.y + mark.height / 2).toBeLessThan(staff.topLineY);
        continue;
      }
      expect(Math.abs(mark.y - head.y)).toBeGreaterThan(head.headRy);
      for (let line = 0; line < 5; line++) expect(Math.abs(mark.y - (staff.topLineY + line * S)), `${mark.kind} of note ${mark.note}`).toBeGreaterThan(0.39 * S);
    }
  });

  it('core_09.AC84 lifts the beat dots over a hat and a fermata on the staff', () => {
    const layout = layoutStaff(chartOf('E !fermata!!^!c !^!F G |]'), { viewport: { width: 1920, height: 1080 } });
    for (const mark of layout.articulations!) expect(laneY(layout, mark.system, 'above')).toBeLessThan(mark.y - mark.height / 2);
  });

  it('core_09.AC84 writes the signs back as ABC that compiles to the same marks', () => {
    const chart = chartOf('!tenuto!C !wedge!D .!tenuto!E !^!F |]');
    const written = chartToAbc(chart);
    if (!written.ok) throw new Error(written.reason);
    expect(compiled(written.abc).notes.map((n) => n.articulations)).toEqual(chart.notes.map((n) => n.articulations));
  });
});
