// Covers ft_1_67.AC1, ft_1_67.AC2: simulated players over the likely ways of playing a Performance run on every bundled piece
// (ft_1_67 rule 13: a steady player collects no slips; d349).
import { describe, expect, it } from 'vitest';
import { humanPerformance, seeded, STEADY, type HumanStyle } from '../../../tests/helpers/humanPlay';
import { tickToMs, type Chart } from '../chart';
import { compilePiece } from '../piece/compile';
import { buildSteps } from '../judge/steps';
import { TempoMode } from '../judge/tempo';
import type { JudgeEvent, NoteEvent } from '../judge/types';
import { Transport } from '../transport';
import { accuracyMedal } from './accuracy';
import { DEFAULT_COUNTS_FROM, performanceRun, runMedal } from './performance';

const abcs = import.meta.glob<string>('../../../content/pieces/*/piece.abc', { eager: true, query: '?raw', import: 'default' });
const metas = import.meta.glob<string>('../../../content/pieces/*/piece.meta.json', { eager: true, query: '?raw', import: 'default' });
const pieces = Object.entries(abcs).map(([path, abc]) => ({ id: path.split('/').at(-2)!, chart: compilePiece({ abc, meta: metas[path.replace('piece.abc', 'piece.meta.json')]! }).chart! }));

/** The ways of playing in time a Performance run must judge clean, as Pulse's sweep. */
const IN_TIME: Record<string, Partial<HumanStyle>> = {
  'steady, 15 ms jitter': {}, 'left hand 30 ms late': { lagLhMs: 30 }, 'keys sent twice': { doubleShare: 0.15 }, legato: { legatoMs: 200 }, 'rolled chords': { rollMs: 15 },
};

/** The judge's events of `keys` played on the strict clock from 0 ms, with no count-in, `lagMs` added to every key. */
function strict(chart: Chart, keys: readonly NoteEvent[], lagMs = 0): JudgeEvent[] {
  const transport = new Transport(chart, { countInBars: 0 });
  transport.start(0);
  const mode = new TempoMode(chart, transport);
  const events: JudgeEvent[] = [];
  for (const key of keys) {
    const k = { ...key, timeMs: key.timeMs + lagMs };
    events.push(...mode.advance(k.timeMs), ...mode.handle(k));
  }
  events.push(...mode.advance((keys.at(-1)?.timeMs ?? 0) + 60_000));
  return events;
}

const slipped = (chart: Chart, events: readonly JudgeEvent[]): string => {
  const run = performanceRun(chart, events);
  const first = run.verdicts.findIndex((v) => v === 'slip');
  return `${run.slips} slips, first in bar ${first < 0 ? '-' : buildSteps(chart)[first]!.bar + 1}, ended ${run.ended}`;
};

describe('every bundled piece played in time is a clean Performance run', () => {
  for (const [style, change] of Object.entries(IN_TIME)) {
    it(`ft_1_67.AC1 ${style}`, () => {
      const failing = pieces.flatMap(({ id, chart }, n) => {
        const events = strict(chart, humanPerformance(chart, { ...STEADY, ...change }, seeded(n + 1)));
        return runMedal(performanceRun(chart, events), 'gold') === 'gold' ? [] : [`${id}: ${slipped(chart, events)}`];
      });
      expect(failing).toEqual([]);
    });
  }

  it('ft_1_67.AC1 a keyboard 30 ms later than its calibration decides nothing where steps are 150 ms apart or more', () => {
    // Tempo mode cuts a step's window to half the gap to its neighbour, so in denser music (the Fantaisie-Impromptu at its
    // written tempo) a lag left after calibration slips: TODO(R2) in ft_1_67
    const spaced = pieces.filter(({ chart }) => shortestGapMs(chart) >= 150);
    expect(spaced.length).toBeGreaterThan(pieces.length / 2);
    const failing = spaced.flatMap(({ id, chart }, n) => {
      const events = strict(chart, humanPerformance(chart, STEADY, seeded(n + 3)), 30);
      return runMedal(performanceRun(chart, events), 'gold') === 'gold' ? [] : [`${id}: ${slipped(chart, events)}`];
    });
    expect(failing).toEqual([]);
  });
});

describe('one wrong key in every bundled piece', () => {
  it('ft_1_67.AC2 is one slip, recovered, and the run counts by default at its accuracy line, silver or better', () => {
    const failing = pieces.flatMap(({ id, chart }, n) => {
      const steps = buildSteps(chart);
      if (steps.length < 3) return [];
      // a one-note step in the middle, its key a semitone up
      const target = steps.findIndex((s, i) => i >= steps.length >> 1 && s.noteIndices.length === 1);
      if (target < 0 || target + 1 >= steps.length) return [];
      const note = chart.notes[steps[target]!.noteIndices[0]!]!;
      const keys = humanPerformance(chart, STEADY, seeded(n + 5)).map((k) => (k.midi === note.midi && Math.abs(k.timeMs - tickToMs(chart.tempoMap, steps[target]!.tick, chart.ppq)) < 60 ? { ...k, midi: k.midi + 1 } : k));
      const run = performanceRun(chart, strict(chart, keys));
      const medal = runMedal(run, DEFAULT_COUNTS_FROM);
      return run.slips === 1 && run.recovered === 1 && medal !== null && medal === accuracyMedal(run.judged, 1) ? [] : [`${id}: ${run.slips} slips, ${run.recovered} recovered, medal ${medal}`];
    });
    expect(failing).toEqual([]);
  });
});


/** The shortest time between two neighbouring steps of `chart` at its written tempo, ms. */
function shortestGapMs(chart: Chart): number {
  const times = buildSteps(chart).map((s) => tickToMs(chart.tempoMap, s.tick, chart.ppq));
  return times.slice(1).reduce((least, t, i) => Math.min(least, t - times[i]!), Infinity);
}
