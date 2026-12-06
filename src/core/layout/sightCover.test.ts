// Covers ft_1_49.AC3: the cover hides the notes at and behind the playhead, never the notes ahead.
import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import { coverSpans } from './sightCover';
import { layoutStaff } from './staff';

const abc = 'X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=60\nK:C\nC D E F | G A B c | c B A G | F E D C |]\n';
const meta = JSON.stringify({ id: 't', title: 't', level: 1, status: 'draft', hands: ['RH'], phrases: [], styles: [], tags: [], source: 's', license: 'CC0-1.0', generator: { kind: 'test' } });
const chart = compilePiece({ abc, meta, abcFile: 'a', metaFile: 'm' }).chart!;
const PPQ = chart.ppq;

/** Which notes a cover laid at `tick` hides: by the head's centre inside a span on its line. */
function hidden(tick: number, mode: 'none' | 'beat' | 'bar', viewport = { width: 1280, height: 720 }): boolean[] {
  const layout = layoutStaff(chart, { viewport });
  const spans = coverSpans(layout, chart, tick, mode);
  return chart.notes.map((_, i) => {
    const glyph = layout.notes.find((n) => n.index === i)!;
    return spans.some((s) => s.system === glyph.system && glyph.x >= s.left && glyph.x <= s.right);
  });
}

const upTo = (n: number) => chart.notes.map((_, i) => i < n);

describe('the First sight cover', () => {
  it('hides nothing before the passage starts or with no cover', () => {
    expect(hidden(-PPQ, 'bar')).toEqual(upTo(0));
    expect(hidden(5 * PPQ, 'none')).toEqual(upTo(0));
  });

  it('on the beat: the beat being played and everything before it, nothing after', () => {
    expect(hidden(0, 'beat')).toEqual(upTo(1));
    expect(hidden(Math.round(1.5 * PPQ), 'beat')).toEqual(upTo(2));
    expect(hidden(5 * PPQ + 10, 'beat')).toEqual(upTo(6));
  });

  it('on the bar: the bar being played and everything before it, nothing after', () => {
    expect(hidden(0, 'bar')).toEqual(upTo(4));
    expect(hidden(6 * PPQ, 'bar')).toEqual(upTo(8));
  });

  it('covers earlier lines whole when the passage runs over several lines', () => {
    const narrow = { width: 520, height: 720 };
    const layout = layoutStaff(chart, { viewport: narrow });
    const lines = new Set(layout.notes.map((n) => n.system)).size;
    expect(lines).toBeGreaterThan(1);
    expect(hidden(13 * PPQ, 'beat', narrow)).toEqual(upTo(14));
  });
});
