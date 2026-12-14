// Covers ft_1_60.AC5.
import { describe, expect, it } from 'vitest';
import { layoutStaff } from './staff';
import { touchBand, touchMarks } from './touchMarks';
import { touchChart } from '../trainer/touchTrainer';
import type { NoteTouch } from '../trainer/touch';

const chart = touchChart({ touch: 'portato', hand: 'RH' });
const layout = layoutStaff(chart, { viewport: { width: 1366, height: 600 } });
const judged = (share: number, verdict: 'right' | 'short' | 'long'): NoteTouch => ({ kind: 'judged', share, gapMs: 100, touch: 'portato', verdict });

describe('touchMarks (ft_1_60.AC5)', () => {
  it('a bar over every note: those not played yet empty, with their band', () => {
    const marks = touchMarks(layout, chart.notes.map(() => null), 'portato');
    expect(marks).toHaveLength(chart.notes.length);
    expect(marks.every((m) => m.held === null && m.verdict === null && m.band.from === touchBand('portato').from)).toBe(true);
  });

  it('a bar over each judged note, from its head to just before the next, held part and band as shares', () => {
    const touches: (NoteTouch | null)[] = chart.notes.map(() => null);
    touches[0] = judged(0.7, 'right');
    touches[1] = judged(1.4, 'long');
    touches[2] = { kind: 'paused' };
    const marks = touchMarks(layout, touches, 'portato');
    expect(marks.map((m) => m.note).slice(0, 3)).toEqual([0, 1, 2]);
    const head = (i: number) => layout.notes.find((n) => n.index === i)!;
    expect(marks[0]!.x).toBe(head(0).column);
    expect(marks[0]!.x + marks[0]!.width).toBeLessThan(head(1).column);
    expect(marks[0]).toMatchObject({ held: 0.7, verdict: 'right', band: touchBand('portato') });
    // an overlap fills the bar; a pause is an empty bar with no verdict
    expect(marks[1]).toMatchObject({ held: 1, verdict: 'long' });
    expect(marks[2]).toMatchObject({ held: null, verdict: null });
    // every bar over the staff and the stems (the slur bows under these notes), on one line
    const top = layout.systems[0]!.staves[0]!.topLineY;
    expect(new Set(marks.map((m) => m.y)).size).toBe(1);
    expect(marks[0]!.y + marks[0]!.height).toBeLessThan(top);
    const stems = layout.notes.flatMap((n) => (n.stem ? [n.stem.y1, n.stem.y2] : []));
    expect(marks[0]!.y + marks[0]!.height).toBeLessThan(Math.min(...stems));
  });

  it('the bands follow the touches, shortest to longest, and meet', () => {
    expect(touchBand('staccato').to).toBe(touchBand('portato').from);
    expect(touchBand('portato').to).toBe(touchBand('tenuto').from);
    expect(touchBand('legato').to).toBe(1);
  });
});
