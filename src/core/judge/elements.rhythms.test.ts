// Covers ft_0_08.AC5 for rhythms.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { humanPerformance, seeded, STEADY, type HumanStyle } from '../../../tests/helpers/humanPlay';
import type { Chart } from '../chart';
import { layoutStaff } from '../layout/staff';
import { Transport } from '../transport';
import { TempoMode } from './tempo';
import { DEFAULT_FOLLOW_RULES } from './timing';
import type { JudgeEvent, NoteEvent, NoteJudged, NoteMissed, PlayMode } from './types';
import { WaitMode } from './wait';

type Note = { tick: number; dur: number; midi: number; track?: string };
type Mode = PlayMode & { advance?(nowMs: number): JudgeEvent[] };

/** A 4/4 bar-or-two chart at `bpm`. */
const at = (bpm: number, notes: Note[], extra: Record<string, unknown> = {}): Chart =>
  chartWith(notes, { tempoMap: [{ tick: 0, bpm }], ...extra });

/** A 3:2 triplet on the right hand from `startTick` to `endTick` (a tuplet record as the chart format writes it). */
const triplet = (startTick: number, endTick: number) => ({ track: 'rh', voice: 1, startTick, endTick, actual: 3, normal: 2 });

// Each chart is one or two bars of 4/4. Ticks: 480 per quarter, 240 eighth, 120 sixteenth, 160 eighth triplet, 320 quarter triplet.
const CHARTS: { name: string; chart: Chart }[] = [
  {
    name: 'eighth triplets at 60 BPM',
    chart: at(
      60,
      [
        { tick: 0, dur: 160, midi: 60 }, { tick: 160, dur: 160, midi: 62 }, { tick: 320, dur: 160, midi: 64 },
        { tick: 480, dur: 480, midi: 65 }, { tick: 960, dur: 960, midi: 67 },
      ],
      { tuplets: [triplet(0, 480)] },
    ),
  },
  {
    name: 'quarter triplets at 100 BPM',
    chart: at(
      100,
      [
        { tick: 0, dur: 320, midi: 67 }, { tick: 320, dur: 320, midi: 69 }, { tick: 640, dur: 320, midi: 71 },
        { tick: 960, dur: 960, midi: 72 },
      ],
      { tuplets: [triplet(0, 960)] },
    ),
  },
  {
    name: 'dotted quarter and eighth at 120 BPM',
    chart: at(120, [
      { tick: 0, dur: 720, midi: 60 }, { tick: 720, dur: 240, midi: 62 }, { tick: 960, dur: 960, midi: 64 },
    ]),
  },
  {
    name: 'dotted eighth and sixteenth at 60 BPM',
    chart: at(60, [
      { tick: 0, dur: 360, midi: 60 }, { tick: 360, dur: 120, midi: 62 }, { tick: 480, dur: 480, midi: 64 },
      { tick: 960, dur: 960, midi: 65 },
    ]),
  },
  {
    name: 'a run of sixteenths at 100 BPM',
    chart: at(100, [
      ...[72, 71, 69, 67, 65, 64, 62, 60].map((midi, i) => ({ tick: i * 120, dur: 120, midi })),
      { tick: 960, dur: 960, midi: 67 },
    ]),
  },
  {
    name: 'the same key in eighths at 120 BPM, with a left-hand note under the first',
    chart: at(120, [
      { tick: 0, dur: 240, midi: 60 }, { tick: 240, dur: 240, midi: 60 }, { tick: 480, dur: 480, midi: 62 },
      { tick: 960, dur: 960, midi: 64 }, { tick: 0, dur: 480, midi: 48, track: 'lh' },
    ]),
  },
  {
    name: 'the same key in sixteenths at 100 BPM',
    chart: at(100, [
      { tick: 0, dur: 120, midi: 60 }, { tick: 120, dur: 120, midi: 60 }, { tick: 240, dur: 120, midi: 60 },
      { tick: 360, dur: 120, midi: 60 }, { tick: 480, dur: 480, midi: 62 }, { tick: 960, dur: 960, midi: 64 },
    ]),
  },
  {
    name: 'a left-hand chord under a run of sixteenths at 60 BPM',
    chart: at(60, [
      ...[60, 62, 64, 65, 67, 65, 64, 62].map((midi, i) => ({ tick: i * 120, dur: 120, midi })),
      { tick: 0, dur: 960, midi: 48, track: 'lh' }, { tick: 0, dur: 960, midi: 55, track: 'lh' },
      { tick: 960, dur: 960, midi: 43, track: 'lh' }, { tick: 960, dur: 960, midi: 47, track: 'lh' },
    ]),
  },
];

const SEEDS = [1, 2, 3];

/** The judge's events for `events` in time order, with the mode's timed events in between. */
function judge(mode: Mode, events: NoteEvent[]): JudgeEvent[] {
  const out = events.flatMap((e) => [...(mode.advance?.(e.timeMs) ?? []), ...mode.handle(e)]);
  return [...out, ...(mode.advance?.(1e9) ?? [])];
}

/** What went wrong, for the failure message: the first wrong or missed note, or nothing. */
function firstFault(events: JudgeEvent[]): string | null {
  const fault = events.find((e): e is NoteJudged | NoteMissed => (e.type === 'NoteJudged' && e.verdict === 'wrong') || e.type === 'NoteMissed');
  if (fault) return `${fault.type === 'NoteMissed' ? 'missed' : 'wrong'} in bar ${fault.bar + 1}, key ${fault.midi}`;
  return events.some((e) => e.type === 'PieceCompleted') ? null : 'never completed';
}

function tempoMode(chart: Chart, follow: boolean): TempoMode {
  const transport = new Transport(chart, { tempoPercent: 100, countInBars: 0 });
  transport.start(0);
  return new TempoMode(chart, transport, follow ? { follow: DEFAULT_FOLLOW_RULES } : {});
}

const WAIT_STYLES: Record<string, Partial<HumanStyle>> = {
  steady: {},
  'left hand 60 ms late': { lagLhMs: 60 },
  'left hand 60 ms early': { lagLhMs: -60 },
  'keys sent twice': { doubleShare: 0.15 },
  legato: { legatoMs: 200 },
};
const TEMPO_STYLES: Record<string, Partial<HumanStyle>> = {
  steady: {},
  'left hand 30 ms late': { lagLhMs: 30 },
  'keys sent twice': { doubleShare: 0.15 },
};

const modes: Record<string, { styles: Record<string, Partial<HumanStyle>>; make: (c: Chart) => Mode }> = {
  'Wait mode': { styles: WAIT_STYLES, make: (c) => new WaitMode(c) },
  'Tempo mode': { styles: TEMPO_STYLES, make: (c) => tempoMode(c, false) },
  'Tempo mode with the following clock': { styles: TEMPO_STYLES, make: (c) => tempoMode(c, true) },
};

describe('rhythms are judged right when a person plays them right', () => {
  for (const [mode, { styles, make }] of Object.entries(modes)) {
    for (const [style, change] of Object.entries(styles)) {
      it(`ft_0_08.AC5 ${mode}: a right performance of each rhythm is judged right, ${style}`, () => {
        const faults: string[] = [];
        for (const { name, chart } of CHARTS) {
          for (const seed of SEEDS) {
            const fault = firstFault(judge(make(chart), humanPerformance(chart, { ...STEADY, ...change }, seeded(seed))));
            if (fault) faults.push(`${name} (seed ${seed}): ${fault}`);
          }
        }
        expect(faults).toEqual([]);
      });
    }
  }
});

describe('rhythms are drawn on the staff', () => {
  for (const { name, chart } of CHARTS) {
    it(`ft_0_08.AC5 ${name} is drawn with every note given a finite place on the staff`, () => {
      const layout = layoutStaff(chart, { viewport: { width: 1366, height: 768 } });
      expect(layout.notes).toHaveLength(chart.notes.length);
      for (const n of layout.notes) {
        expect(Number.isFinite(n.x)).toBe(true);
        expect(Number.isFinite(n.y)).toBe(true);
      }
    });
  }
});
