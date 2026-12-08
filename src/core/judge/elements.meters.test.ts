// Covers ft_0_08.AC5 for meters.
import { describe, expect, it } from 'vitest';
import { humanPerformance, seeded, STEADY, type HumanStyle } from '../../../tests/helpers/humanPlay';
import { chartWith } from '../../../tests/helpers/charts';
import { layoutStaff, type StaffLayout } from '../layout/staff';
import { compilePiece } from '../piece/compile';
import type { Chart } from '../chart';
import { Transport } from '../transport';
import { TempoMode } from './tempo';
import { DEFAULT_FOLLOW_RULES } from './timing';
import type { JudgeEvent, NoteEvent, NoteJudged, NoteMissed, PlayMode } from './types';
import { WaitMode } from './wait';

/** A tune in ABC with a header (meter, unit, tempo) and a body; two hands when `hands` has both. */
function compile(header: string, body: string, hands: string[] = ['RH']): Chart {
  const abc = `X:1\nT:Meter case\n${header}\nK:C\n${body}\n`;
  const meta = JSON.stringify({
    id: 'meter-case', title: 'Meter case', level: 1, unlockLevel: 1, status: 'draft', difficulty: 1,
    hands, phrases: [], styles: ['original'], tags: [], source: 'original', license: 'CC0-1.0', generator: { kind: 'manual' },
  });
  const result = compilePiece({ abc, meta });
  if (!result.chart) throw new Error(result.diagnostics.map((d) => d.message).join('; '));
  return result.chart;
}

const TWO_HANDS = (rh: string, lh: string) => `V:RH\n${rh}\nV:LH\n${lh}`;

const charts: { name: string; chart: Chart }[] = [
  {
    name: '2/2 at 40 bpm, eighths, a rest at the very start',
    chart: compile('M:2/2\nL:1/8\nQ:1/8=40', 'z4 C D E F | G A B c d e f g |]'),
  },
  {
    name: '3/4 with a whole bar of rest between two notes',
    chart: compile('M:3/4\nL:1/4\nQ:1/4=90', 'C E G | z3 | c2 G |]'),
  },
  {
    name: '3/8 eighths at 160 bpm',
    chart: compile('M:3/8\nL:1/8\nQ:1/4=160', 'C D E | F G A | A F D |]'),
  },
  {
    name: '6/8 two hands, the left hand resting a whole bar while the right plays eighths',
    chart: compile(
      'M:6/8\nL:1/8\nQ:1/8=120',
      TWO_HANDS('C D E F G A | G F E D C2 |]', 'z6 | C,3 G,3 |]'),
      ['RH', 'LH'],
    ),
  },
  {
    name: '9/8 eighths with a rest closing the bar',
    chart: compile('M:9/8\nL:1/8\nQ:1/8=100', 'C D E F G A B c d | c B A G F E D C z |]'),
  },
  {
    name: '6/8 dotted-quarter beats',
    chart: compile('M:6/8\nL:1/8\nQ:1/8=90', 'C3 D3 | E3 F3 | G3 A3 | G3 F3 |]'),
  },
  {
    name: '12/8 eighth runs',
    chart: compile('M:12/8\nL:1/8\nQ:1/8=110', 'C D E F G A B c d e f g | g f e d c B A G F E D C |]'),
  },
  {
    name: 'a chart whose tempo map has two entries, the second slower',
    chart: chartWith(
      [0, 480, 960, 1440, 1920, 2400, 2880, 3360].map((tick, i) => ({ tick, dur: 480, midi: [60, 62, 64, 65, 67, 65, 64, 62][i]! })),
      { tempoMap: [{ tick: 0, bpm: 120 }, { tick: 1920, bpm: 60 }] },
    ),
  },
];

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

function judge(mode: PlayMode & { advance?(nowMs: number): JudgeEvent[] }, events: NoteEvent[]): JudgeEvent[] {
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

const modes: { name: string; styles: Record<string, Partial<HumanStyle>>; make: (chart: Chart) => PlayMode }[] = [
  { name: 'Wait mode', styles: WAIT_STYLES, make: (chart) => new WaitMode(chart) },
  { name: 'Tempo mode', styles: TEMPO_STYLES, make: (chart) => tempoMode(chart, false) },
  { name: 'Tempo mode with the following clock', styles: TEMPO_STYLES, make: (chart) => tempoMode(chart, true) },
];

describe('a person playing a meter right is judged right', () => {
  for (const { name, chart } of charts) {
    describe(name, () => {
      for (const mode of modes) {
        it(`ft_0_08.AC5 ${mode.name} judges a right performance right and completes it, in every way of playing it`, () => {
          const faults: string[] = [];
          for (const [style, change] of Object.entries(mode.styles)) {
            for (const seed of [1, 2, 3]) {
              const events = humanPerformance(chart, { ...STEADY, ...change }, seeded(seed * 7919));
              const fault = firstFault(judge(mode.make(chart) as PlayMode & { advance?(nowMs: number): JudgeEvent[] }, events));
              if (fault) faults.push(`${style} (seed ${seed}): ${fault}`);
            }
          }
          expect(faults).toEqual([]);
        });
      }

      it('ft_0_08.AC5 the staff draws a place for every note of the meter, at finite coordinates', () => {
        const layout: StaffLayout = layoutStaff(chart, { viewport: { width: 1366, height: 768 } });
        const drawn = new Set(layout.notes.map((n) => n.index));
        const missing = chart.notes.map((_, i) => i).filter((i) => !drawn.has(i));
        expect(missing).toEqual([]);
        for (const n of layout.notes) {
          expect(Number.isFinite(n.x) && Number.isFinite(n.y)).toBe(true);
        }
      });
    });
  }
});
