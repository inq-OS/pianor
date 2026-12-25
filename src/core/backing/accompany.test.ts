import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { chartSchema, type Chart } from '../chart';
import { compilePiece } from '../piece/compile';
import { PARTNER_STEPS, firstPartnerStep, hasPartner, nextPartnerTurn, partnerChart, type PartnerStep } from './accompany';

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
  });

  it('ft_1_81.AC18 is a step harder after a clean turn, and a step easier after two that were not', () => {
    expect(nextPartnerTurn({ step: 1, missed: 1 }, true)).toEqual({ step: 2, missed: 0 });
    expect(nextPartnerTurn({ step: 4, missed: 0 }, true)).toEqual({ step: 4, missed: 0 });
    expect(nextPartnerTurn({ step: 1, missed: 0 }, false)).toEqual({ step: 1, missed: 1 });
    expect(nextPartnerTurn({ step: 1, missed: 1 }, false)).toEqual({ step: 0, missed: 0 });
    expect(nextPartnerTurn({ step: 0, missed: 1 }, false)).toEqual({ step: 0, missed: 0 });
  });

  it('ft_1_81.AC18 keeps the notes that tell a chord, in reach of a small hand, and lets the last chord ring', () => {
    const over = (chords: string, step: PartnerStep, meter = '4/4') => strokes(written({ ...chartFromAbc(meter === '3/4' ? 'c3 | c3 |]' : 'c4 | c4 |]', { meter }), chords }, step));
    const names = (keys: number[]) => keys.map((k) => k % 12).sort((a, b) => a - b);
    // G6 is G B D and not E minor; a diminished seventh has its root; a half diminished one its fifth
    expect(names(over('G6 | C', 'chord')[0]!.keys)).toEqual([2, 7, 11]);
    expect(names(over('G#dim7 | C', 'chord')[0]!.keys)).toEqual([5, 8, 11]);
    expect(names(over('Bm7b5 | C', 'broken')[0]!.keys.concat(over('Bm7b5 | C', 'broken').slice(1, 3).flatMap((s) => s.keys)))).toEqual([5, 9, 11]);
    for (const chords of ['C7 | F', 'Dm7 | C', 'Cmaj7 | F']) for (const { keys } of over(chords, 'chord')) expect(Math.max(...keys) - Math.min(...keys)).toBeLessThanOrEqual(9);
    // the fifth on the way to the next root, and the root alone at the end
    for (const chords of ['C | F', 'D7 | G7', 'E7 | A7', 'Bb | F']) {
      const [, last, next] = over(chords, 'fifth').map((s) => s.keys[0]!);
      expect(Math.abs(last! - next!), chords).toBeLessThanOrEqual(7);
    }
    expect(over('C | C', 'turns').filter((s) => s.tick >= 1920).map((s) => [s.keys.length, s.dur])).toEqual([[1, 1920]]);
    expect(over('C | C', 'broken').filter((s) => s.tick >= 1920).map((s) => [s.keys.length, s.dur])).toEqual([[3, 1920]]);
    // a waltz has its low note on the first beat alone
    const waltz = over('C | C', 'broken', '3/4').filter((s) => s.tick < 1440).map((s) => s.keys[0]!);
    expect(waltz.filter((k) => k === waltz[0])).toHaveLength(1);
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
  }, 180_000);
});
