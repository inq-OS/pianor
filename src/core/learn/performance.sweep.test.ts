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
import { DEFAULT_COUNTS_FROM, performanceRun, runAccuracy, runMedal } from './performance';
import type { Medal } from './progress';
import { judgedAgain, settledRun } from './steadyOffset';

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
    // written tempo) a lag left after calibration slips as judged live, and is taken off after the run (rule 14, below)
    const spaced = pieces.filter(({ chart }) => shortestGapMs(chart) >= 150);
    expect(spaced.length).toBeGreaterThan(pieces.length / 2);
    const failing = spaced.flatMap(({ id, chart }, n) => {
      const events = strict(chart, humanPerformance(chart, STEADY, seeded(n + 3)), 30);
      return runMedal(performanceRun(chart, events), 'gold') === 'gold' ? [] : [`${id}: ${slipped(chart, events)}`];
    });
    expect(failing).toEqual([]);
  });
});

/** How a run's keys lie beside the clock: `ms` a key's time, `end` the run's, `random` from 0 to 1; ms late. */
type Late = (ms: number, end: number, random: () => number) => number;

/** The runs of every bundled piece by a steady player whose keys come `late`, as judged live and once settled (rule 14). */
function settledRuns(late: Late): { id: string; live: Medal | null; settled: Medal | null; slips: number }[] {
  return pieces.flatMap(({ id, chart }) => [1, 2].map((seed) => {
    // the seed is the piece's own, so a new piece changes no other piece's run
    const random = seeded([...id].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, seed * 7919));
    const human = humanPerformance(chart, STEADY, random);
    const end = human.at(-1)!.timeMs;
    const keys = human.map((k) => ({ ...k, timeMs: k.timeMs + late(k.timeMs, end, random) })).sort((a, b) => a.timeMs - b.timeMs);
    const live = judgedAgain({ chart, percent: 100, keys });
    const after = settledRun({ chart, percent: 100, keys }, live.run, live.presses)?.run ?? live.run;
    return { id, live: runAccuracy(live.run), settled: runAccuracy(after), slips: after.slips };
  }));
}

describe('the student\'s own steady offset over every bundled piece (ft_1_67 rule 14)', () => {
  it('ft_1_67.AC10 a run judged again with nothing taken off is the run as judged live', () => {
    const failing = pieces.flatMap(({ id, chart }, n) => {
      const keys = humanPerformance(chart, { ...STEADY, doubleShare: 0.1 }, seeded(n + 9)).map((k) => ({ ...k, timeMs: k.timeMs + 40 }));
      return JSON.stringify(judgedAgain({ chart, percent: 100, keys }).run) === JSON.stringify(performanceRun(chart, strict(chart, keys))) ? [] : [id];
    });
    expect(failing).toEqual([]);
  });

  for (const lag of [10, 30, 50, -30]) {
    it(`ft_1_67.AC10 a steady player ${lag} ms beside the clock is at gold or a slip from it, the Fantaisie-Impromptu too`, () => {
      const runs = settledRuns(() => lag);
      // without it many of the Fantaisie-Impromptu's runs miss gold; a share of its own runs, so that easy pieces added to the book do not thin it
      const fantaisie = runs.filter((r) => r.id.startsWith('chopin-fantaisie-impromptu-'));
      // (a late hand's: an early one's notes count as judged live already, core_01.AC17)
      const missLive = fantaisie.filter((r) => r.live !== 'gold').length;
      if (lag > 0) expect(missLive).toBeGreaterThan(fantaisie.length * 0.25);
      else if (lag < 0) expect(missLive).toBe(0);
      expect(runs.filter((r) => r.settled !== 'gold').length).toBeLessThanOrEqual(3);
    });
  }

  const UNSTEADY: Record<string, Late> = {
    'up to 25 ms off': (_, __, random) => (random() * 2 - 1) * 25,
    'up to 40 ms off': (_, __, random) => (random() * 2 - 1) * 40,
    'up to 60 ms off': (_, __, random) => (random() * 2 - 1) * 60,
    'dragging, 20 ms behind at the end': (ms, end) => (20 * ms) / end,
    'dragging, 40 ms behind at the end': (ms, end) => (40 * ms) / end,
    'dragging, 80 ms behind at the end': (ms, end) => (80 * ms) / end,
    'dragging, 400 ms behind at the end': (ms, end) => (400 * ms) / end,
    'rushing, 40 ms ahead at the end': (ms, end) => (-40 * ms) / end,
    'swaying 50 ms round the clock': (ms) => 50 * Math.sin(ms / 1500),
    'losing 60 ms halfway': (ms, end) => (ms > end / 2 ? 60 : 0),
  };
  for (const [name, late] of Object.entries(UNSTEADY)) {
    it(`ft_1_67.AC10 a player ${name} gains no medal by it, but for chance: one run in 200 at most`, () => {
      const runs = settledRuns(late);
      expect(runs.filter((r) => r.settled !== r.live).length).toBeLessThanOrEqual(runs.length / 200);
    });
  }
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
