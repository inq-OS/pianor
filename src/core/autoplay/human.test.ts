import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { compilePiece } from '../piece/compile';
import { WaitMode, type JudgeEvent, type PlayMode } from '../judge';
import { humanRuns } from './human';

const abcs = import.meta.glob<string>('../../../content/pieces/*/piece.abc', { eager: true, query: '?raw', import: 'default' });
const metas = import.meta.glob<string>('../../../content/pieces/*/piece.meta.json', { eager: true, query: '?raw', import: 'default' });
const pieces = Object.entries(abcs).map(([path, abc]) => ({ id: path.split('/').at(-2)!, chart: compilePiece({ abc, meta: metas[path.replace('piece.abc', 'piece.meta.json')]! }).chart! }));

describe('the likely ways of playing right, over any piece (d349, ft_1_57 testing tool 4)', () => {
  it('ft_1_57.AC8 finds nothing on today\'s pieces in Wait, Tempo and the following clock', () => {
    expect(pieces.slice(0, 20).flatMap((p) => humanRuns(p.id, p.chart, 1))).toEqual([]);
  });

  it('ft_1_57.AC8 finds nothing in a chord struck again a thirty-second later: a bounce there is no nearer to the next press than the judge can tell', () => {
    const chords = [[0, 240], [420, 60], [480, 240], [900, 60], [960, 480]].flatMap(([tick, dur]) => [57, 61].map((midi) => ({ tick: tick!, dur: dur!, midi })));
    expect(humanRuns('thirty-second', chartWith(chords, { tempoMap: [{ tick: 0, bpm: 120 }] }), 20)).toEqual([]);
  });

  it('ft_1_57.AC8 comes in after a fermata the game holds in the other hand before the first note (Bartók, For Children, book 1 No. 41, right hand alone)', () => {
    const base = chartWith([{ tick: 1920, dur: 240, midi: 74 }, { tick: 2160, dur: 240, midi: 77 }, { tick: 2400, dur: 240, midi: 76 }, { tick: 2640, dur: 240, midi: 74 }], { tempoMap: [{ tick: 0, bpm: 108 }] });
    const held = { ...base.notes[0]!, tick: 1680, bar: 0, midi: 33, spelling: { step: 'A' as const, alter: 0, octave: 1 }, track: 'other', articulations: ['fermata' as const] };
    const chart = { ...base, notes: [held, ...base.notes], tracks: [...base.tracks, { ...base.tracks[0]!, id: 'other', hand: 'LH' as const, role: 'accompaniment' as const }] };
    expect(humanRuns('after the fermata', chart, 1)).toEqual([]);
  });

  it('ft_1_57.AC8 finds a judge that takes a fast repeated note for a key sent twice', () => {
    // D5 repeated as sixteenth triplets at 144 bpm (69 ms apart): a judge with the old fixed 80 ms filter stalls on it
    const fast = chartWith([...[0, 80, 160, 240, 320, 400].map((tick) => ({ tick, dur: 80, midi: 74 })), { tick: 480, dur: 480, midi: 72 }], { tempoMap: [{ tick: 0, bpm: 144 }] });
    expect(humanRuns('fast', fast, 1)).toEqual([]);
    const fixed80 = (chart: typeof fast): PlayMode => {
      const inner = new WaitMode(chart);
      const last = new Map<number, number>();
      return { id: 'wait', getState: () => inner.getState(), handle: (e): JudgeEvent[] => {
        if (e.kind === 'on') {
          const before = last.get(e.midi);
          last.set(e.midi, e.timeMs);
          if (before !== undefined && e.timeMs - before < 80) return [];
        }
        return inner.handle(e);
      } };
    };
    expect(humanRuns('fast', fast, 1, (c, mode) => (mode === 'wait' ? fixed80(c) : new WaitMode(c))).some((f) => f.mode === 'wait' && f.detail.includes('steady'))).toBe(true);
  });
});
