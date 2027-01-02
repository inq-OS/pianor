// Covers ft_1_68.AC12 (the two lengths under the note of a wrong length).
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { slipRound } from '../learn/slipQuest';
import { shownWithPiece } from '../learn/view';
import { slipSpan } from './slipSpan';
import { layoutStaff } from './staff';

const RIGHT = 'C D E2 | F E D2 | E F G2 | G F C2 |]';
const spans = (abc: string, step: 'held' | 'dotted') => Array.from({ length: 30 }, (_, i) => {
  const round = slipRound(chartFromAbc(abc), step, `s${i}`)!, { from, to } = round.places[round.place]!;
  const { chart } = shownWithPiece(round.written, { firstBar: from, lastBar: to, ...(round.hand ? { hand: round.hand } : {}) });
  const layout = layoutStaff(chart, { viewport: { width: 1200, height: 500 } });
  return { round, layout, chart, span: slipSpan(layout, chart, round.written.notes[round.note]!, round.time!)! };
});

describe('the two lengths of an Ear round (ft_1_68 rule 4)', () => {
  // the left hand strikes with the tune, and between its notes
  const both = (left: string) => `V:RH\n${RIGHT}\nV:LH\n${left}`;

  it.each([['one hand', RIGHT], ['a left hand on the same beats', both('C,2 G,2 | C,2 G,2 | C,2 G,2 | G,2 C,2 |]')], ['a left hand between them', both('C,/2G,/2C,/2G,/2C,/2G,/2C,/2G,/2 | C,4 | C,4 | C,4 |]')]])(
    'ft_1_68.AC12 reach from the note to the next of its own hand, and as far again as it was heard: %s', (_, abc) => {
      for (const { round, layout, chart, span } of spans(abc, 'held')) {
        const note = round.written.notes[round.note]!;
        const next = layout.notes.find((n) => chart.notes[n.index]!.track === note.track && chart.notes[n.index]!.tick === note.tick + note.dur)!;
        expect(span.written).toBeCloseTo(next.x - span.glyph.x);
        expect(span.written).toBeGreaterThan(layout.staffSpace);
        expect(span.heard).toBeGreaterThan(span.written);
        const bar = layout.bars.find((b) => b.index === note.bar)!;
        expect(span.glyph.x + span.heard).toBeLessThanOrEqual(bar.x + bar.width + 1e-6);
      }
    });

  it('ft_1_68.AC12 draws nothing for a note that is not on the staff', () => {
    const { layout, chart, round } = spans(RIGHT, 'held')[0]!;
    expect(slipSpan(layout, chart, { track: 'rh', tick: 1e6 }, round.time!)).toBeNull();
  });
});
