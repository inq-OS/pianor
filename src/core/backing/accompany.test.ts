import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { chartSchema, type Chart } from '../chart';
import { compilePiece } from '../piece/compile';
import { PARTNER_STEPS, firstPartnerStep, hasPartner, nextPartnerStep, partnerChart, type PartnerStep } from './accompany';

const TUNE = 'V:RH\nc c g g | a a g2 | f f e e | d d c2 |]\nV:LH\nC4 | F,2 C2 | F,2 C2 | G,2 C2 |]';
const left = (chart: Chart) => chart.notes.filter((n) => chart.tracks.find((t) => t.id === n.track)!.hand === 'LH');
const written = (chart: Chart, step: PartnerStep) => partnerChart(chart, null, PARTNER_STEPS.indexOf(step))!;
const strokes = (chart: Chart) => [...new Set(left(chart).map((n) => n.tick))].map((tick) => ({ tick, dur: left(chart).find((n) => n.tick === tick)!.dur, keys: left(chart).filter((n) => n.tick === tick).map((n) => n.midi) }));

describe('accompany, then swap (ft_1_81 rule 18)', () => {
  it('ft_1_81.AC18 writes a left hand from the song\'s chords and leaves the right hand as it is', () => {
    const chart = { ...chartFromAbc(TUNE), chords: 'C | F C | F C | G C' }, made = written(chart, 'root');
    const right = (c: Chart) => c.notes.filter((n) => n.track === chart.tracks.find((t) => t.hand === 'RH')!.id);
    expect(right(made)).toEqual(right(chart));
    // C | F C | F C | G C, a bass note for each chord
    expect(strokes(made).map(({ keys }) => keys.map((k) => k % 12))).toEqual([[0], [5], [0], [5], [0], [7], [0]]);
    expect(strokes(made).map(({ dur }) => dur)).toEqual([1920, 960, 960, 960, 960, 960, 960]);
  });

  it('ft_1_81.AC18 asks more at every step, from one bass note to a broken chord', () => {
    const chart = chartFromAbc('c4 | c4 |]');
    const bar = (step: PartnerStep) => strokes(written(chart, step)).filter((s) => s.tick < 1920);
    expect(bar('fifth').map((s) => [s.keys[0]! % 12, s.dur])).toEqual([[0, 960], [7, 960]]);
    expect(bar('chord').map((s) => [s.keys.length, s.dur])).toEqual([[3, 1920]]);
    expect(bar('turns').map((s) => s.keys.length)).toEqual([1, 2, 1, 2]);
    expect(bar('broken').map((s) => s.dur)).toEqual(Array(8).fill(240));
    expect([1, 2, 3, 4, 5, 9].map(firstPartnerStep)).toEqual([0, 0, 1, 1, 2, 2]);
    expect([nextPartnerStep(1, true), nextPartnerStep(1, false), nextPartnerStep(4, true)]).toEqual([2, 1, 4]);
  });

  it('ft_1_81.AC18 rests through a pick-up and gives a short last bar no more than its beats', () => {
    const waltz = written(chartFromAbc('G | c2 e | g3 | d2 B | c2 |]', { meter: '3/4' }), 'turns');
    expect(waltz.rests.filter((r) => r.track === 'partner')).toHaveLength(1);
    expect(left(waltz).filter((n) => n.bar === 1).map((n) => n.tick - waltz.bars[1]!.startTick)).toEqual([0, 480, 480, 960, 960]);
    expect(Math.max(...left(waltz).map((n) => n.tick + n.dur))).toBeLessThanOrEqual(waltz.bars.at(-1)!.endTick);
  });

  it('ft_1_81.AC18 has none where the tune itself lies in the left hand\'s room', () => {
    const low = chartFromAbc('C, E, G, E, | C,4 |]');
    expect(hasPartner(low)).toBe(false);
    expect(partnerChart(low, null, 0)).toBeNull();
  });

  it('ft_1_81.AC18 writes every step for the shipped songs under the tune, in reach of one hand, filling every bar', () => {
    const abcs = import.meta.glob<string>('../../../content/pieces/*/piece.abc', { eager: true, query: '?raw', import: 'default' });
    const metas = import.meta.glob<string>('../../../content/pieces/*/piece.meta.json', { eager: true, query: '?raw', import: 'default' });
    const charts = Object.entries(abcs).map(([path, abc]) => compilePiece({ abc, meta: metas[path.replace('piece.abc', 'piece.meta.json')]! }).chart!);
    let made = 0;
    for (const chart of charts) for (const [i] of PARTNER_STEPS.entries()) {
      const partner = partnerChart(chart, null, i);
      if (!partner) continue;
      made++;
      expect(() => chartSchema.parse(partner), chart.id).not.toThrow();
      const hand = left(partner);
      const lowest = Math.min(...partner.notes.filter((n) => !hand.includes(n)).map((n) => n.midi));
      for (const { keys } of strokes(partner)) expect(Math.max(...keys) < lowest && Math.max(...keys) - Math.min(...keys) <= 12, `${chart.id} ${keys.join()}`).toBe(true);
      const first = partner.bars.length > 1 && hand[0]!.bar === 1 ? partner.bars[1]!.startTick : 0;
      const filled = strokes(partner).reduce((sum, s) => sum + s.dur, 0);
      expect(filled, `${chart.id} ${i}`).toBe(partner.bars.at(-1)!.endTick - first);
    }
    expect(made).toBeGreaterThan(300);
  });
});
