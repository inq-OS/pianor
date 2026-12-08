// Covers ft_0_08.AC5: every bundled piece played right the way a person plays it is judged right in every mode; ft_0_15.AC7: so is
// each hand of every two-hand piece played alone (d349).
import { describe, expect, it } from 'vitest';
import { humanPerformance, seeded, STEADY, type HumanStyle } from '../../../tests/helpers/humanPlay';
import { handChart, handsOf, LEARN_HANDS, learnPlan, oneHand } from '../learn/plan';
import { sliceChart } from '../chart/section';
import { compilePiece } from '../piece/compile';
import { Transport } from '../transport';
import { TempoMode } from './tempo';
import { DEFAULT_FOLLOW_RULES } from './timing';
import type { JudgeEvent, NoteEvent, NoteJudged, NoteMissed, PlayMode } from './types';
import { WaitMode } from './wait';

const abcs = import.meta.glob<string>('../../../content/pieces/*/piece.abc', { eager: true, query: '?raw', import: 'default' });
const metas = import.meta.glob<string>('../../../content/pieces/*/piece.meta.json', { eager: true, query: '?raw', import: 'default' });
const pieces = Object.entries(abcs).map(([path, abc]) => {
  const { chart } = compilePiece({ abc, meta: metas[path.replace('piece.abc', 'piece.meta.json')]! });
  return { id: path.split('/').at(-2)!, chart: chart! };
});

/** Ways of playing right; Tempo mode at the written tempo keeps the hands within 30 ms, as its windows are cut at speed. */
const WAIT_STYLES: Record<string, Partial<HumanStyle>> = {
  steady: {}, 'left hand 60 ms late': { lagLhMs: 60 }, 'left hand 60 ms early': { lagLhMs: -60 }, 'keys sent twice': { doubleShare: 0.15 },
  uneven: { jitterMs: 40 }, legato: { legatoMs: 200 }, 'rolled chords': { rollMs: 15 },
};
const TEMPO_STYLES: Record<string, Partial<HumanStyle>> = {
  steady: {}, 'left hand 30 ms late': { lagLhMs: 30 }, 'keys sent twice': { doubleShare: 0.15 }, uneven: { jitterMs: 40 }, legato: { legatoMs: 200 },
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

const modes = {
  wait: { styles: WAIT_STYLES, make: (c: (typeof pieces)[number]['chart']) => new WaitMode(c) },
  tempo: { styles: TEMPO_STYLES, make: (c: (typeof pieces)[number]['chart']) => tempoMode(c, false) },
  'tempo, following clock': { styles: TEMPO_STYLES, make: (c: (typeof pieces)[number]['chart']) => tempoMode(c, true) },
};

function tempoMode(chart: (typeof pieces)[number]['chart'], follow: boolean): TempoMode {
  const transport = new Transport(chart, { tempoPercent: 100, countInBars: 0 });
  transport.start(0);
  return new TempoMode(chart, transport, follow ? { follow: DEFAULT_FOLLOW_RULES } : {});
}

describe('a person playing every piece right is judged right', () => {
  it('ft_0_08.AC5 every piece compiles', () => {
    expect(pieces.filter((p) => !p.chart).map((p) => p.id)).toEqual([]);
  });

  for (const [mode, { styles, make }] of Object.entries(modes)) {
    for (const [style, change] of Object.entries(styles)) {
      it(`ft_0_08.AC5 ${mode}: ${style}`, () => {
        const faults: string[] = [];
        for (const { id, chart } of pieces) {
          for (const seed of [1, 2, 3]) {
            const fault = firstFault(judge(make(chart), humanPerformance(chart, { ...STEADY, ...change }, seeded(seed * 7919))));
            if (fault) faults.push(`${id} (seed ${seed}): ${fault}`);
          }
        }
        expect(faults).toEqual([]);
      });
    }
  }
});

describe('a person playing one hand of every two-hand piece right is judged right (ft_0_15 rule 6)', () => {
  const twoHand = pieces.filter((p) => handsOf(p.chart).length === 2);

  it('ft_0_15.AC7 the bundled pieces include two-hand pieces to sweep', () => {
    expect(twoHand.length).toBeGreaterThan(5);
  });

  for (const [mode, { styles, make }] of Object.entries(modes)) {
    for (const [style, change] of Object.entries(styles).filter(([name]) => !name.startsWith('left hand'))) {
      it(`ft_0_15.AC7 ${mode}: ${style}, each hand alone`, () => {
        const faults: string[] = [];
        for (const { id, chart: piece } of twoHand) {
          for (const hand of ['RH', 'LH'] as const) {
            const { chart } = oneHand(piece, hand);
            for (const seed of [1, 2]) {
              const fault = firstFault(judge(make(chart), humanPerformance(chart, { ...STEADY, ...change }, seeded(seed * 7919))));
              if (fault) faults.push(`${id} ${hand} (seed ${seed}): ${fault}`);
            }
          }
        }
        expect(faults).toEqual([]);
      });
    }
  }
});

describe('every learning step of every two-hand piece, in every way the hands come in, is played right (ft_1_32 rule 13)', () => {
  const twoHand = pieces.filter((p) => handsOf(p.chart).length === 2);
  for (const hands of LEARN_HANDS) {
    it(`ft_1_32.AC26 ${hands}: every step has notes to play and a steady player is judged right in Wait mode`, () => {
      const faults: string[] = [];
      for (const { id, chart: piece } of twoHand) {
        learnPlan(piece, 1, hands).forEach((step, i) => {
          const chart = handChart(sliceChart(piece, step.firstBar, step.lastBar), step.hand);
          const fault = firstFault(judge(new WaitMode(chart), humanPerformance(chart, STEADY, seeded(7919))));
          if (fault) faults.push(`${id} step ${i} (${step.kind} ${step.firstBar + 1}-${step.lastBar + 1} ${step.hand ?? 'both'}): ${fault}`);
        });
      }
      expect(faults).toEqual([]);
    });
  }
});
