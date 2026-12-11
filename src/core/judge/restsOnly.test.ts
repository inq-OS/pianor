// Covers ft_1_57.AC8 (a slice the auto-player found that never ended).
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { sliceChart } from '../chart';
import { humanRuns } from '../autoplay/human';
import { Transport } from '../transport';
import { TempoMode } from './tempo';
import { WaitMode } from './wait';

// two bars of rest in the middle of a piece: a tug phrase or a learning step can be cut there
const piece = chartFromAbc('C D E F | z4 | z4 | G A B c |');
const rests = sliceChart(piece, 1, 2);

describe('a chart with nothing to play ends at once', () => {
  it('has no notes', () => {
    expect(rests.notes).toHaveLength(0);
  });

  it('Wait mode completes every bar and the piece on the first moment it is given', () => {
    const events = new WaitMode(rests).advance(0);
    expect(events.filter((e) => e.type === 'BarCompleted')).toHaveLength(rests.bars.length);
    expect(events.at(-1)!.type).toBe('PieceCompleted');
  });

  it('Tempo mode completes the piece on its first moment, the clock started or not (no first note to wait for), once only', () => {
    const mode = new TempoMode(rests, new Transport(rests, { countInBars: 0 }), { start: 'firstNote' });
    expect(mode.advance(0).at(-1)!.type).toBe('PieceCompleted');
    expect(mode.advance(1000)).toEqual([]);
  });

  it('a key pressed in a chart of rests is no note and the piece still ends', () => {
    const mode = new WaitMode(rests);
    const events = [...mode.handle({ kind: 'on', midi: 60, velocity: 80, timeMs: 0, source: 'test' })];
    expect(events.some((e) => e.type === 'PieceCompleted')).toBe(true);
  });

  it('the auto-player plays it through in every mode', () => {
    expect(humanRuns('rests', rests)).toEqual([]);
  });
});
