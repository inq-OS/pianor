// Covers ft_0_08.AC5 for form.
import { describe, expect, it } from 'vitest';
import { humanPerformance, seeded, STEADY, type HumanStyle } from '../../../tests/helpers/humanPlay';
import { tickToMs, type Chart } from '../chart';
import { unrollRepeats } from '../chart/repeats';
import { sliceChart } from '../chart/section';
import { compilePiece } from '../piece/compile';
import { layoutStaff } from '../layout/staff';
import { Transport } from '../transport';
import { TempoMode, type TempoModeOptions } from './tempo';
import { DEFAULT_FOLLOW_RULES } from './timing';
import type { JudgeEvent, NoteEvent, NoteJudged, NoteMissed, PlayMode } from './types';
import { WaitMode } from './wait';

type Mode = PlayMode & { advance?(nowMs: number): JudgeEvent[] };

const metaOf = (id: string) =>
  JSON.stringify({ id, title: id, level: 1, status: 'draft', hands: ['RH', 'LH'], phrases: [], source: 'original', license: 'CC0-1.0', generator: { kind: 'manual' } });

const abcOf = (rh: string, lh: string) =>
  `X:1\nT:Form\nM:4/4\nL:1/4\nQ:1/4=80\nK:C\nV:RH clef=treble\nV:LH clef=bass\nV:RH\n${rh}\nV:LH\n${lh}\n`;

function compile(id: string, rh: string, lh: string): Chart {
  const { chart, diagnostics } = compilePiece({ abc: abcOf(rh, lh), meta: metaOf(id) });
  if (!chart) throw new Error(`${id} does not compile: ${diagnostics.map((d) => d.message).join('; ')}`);
  return chart;
}

/** Small pieces, each with a form element the judge and the staff must handle. */
const sectionPiece = compile('form-section', 'C D E F | G A B c | c D E F | G A B c |]', 'C,4 | G,4 | C,4 | G,4 |]');
const charts: Record<string, Chart> = {
  'a repeat whose last key is the key its second pass starts on': compile('form-same-key-repeat', '|: C D E F | G A B C :| C2 E2 | G4 |]', '|: C,4 | G,4 :| C,2 E,2 | G,4 |]'),
  'first and second endings': compile('form-endings', '|: C D E F | G A B c |1 c4 :|2 G4 |]', '|: C,4 | G,4 |1 C,4 :|2 G,,4 |]'),
  'a pick-up bar whose note is the first note of the first full bar': compile('form-pickup', 'C | C D E F | G A B c | c3 |]', 'z | C,4 | G,4 | C,3 |]'),
  'a piece that ends on a long note': compile('form-long-end', 'G2 c2 | e4 | c4 |]', 'C,2 G,2 | C,4 | C,4 |]'),
  'a section of a piece played on its own': sliceChart(sectionPiece, 1, 2),
};

/** Ways of playing right, as in humanPlay.test.ts; Tempo mode keeps the hands within 30 ms (its windows are cut at speed). */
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

function tempoMode(chart: Chart, options: TempoModeOptions = {}): TempoMode {
  const transport = new Transport(chart, { tempoPercent: 100, countInBars: 0 });
  transport.start(0);
  return new TempoMode(chart, transport, options);
}

const modes: Record<string, { styles: Record<string, Partial<HumanStyle>>; make: (chart: Chart) => Mode }> = {
  'Wait mode': { styles: WAIT_STYLES, make: (chart) => new WaitMode(chart) },
  'Tempo mode': { styles: TEMPO_STYLES, make: (chart) => tempoMode(chart) },
  'Tempo mode with the following clock': { styles: TEMPO_STYLES, make: (chart) => tempoMode(chart, { follow: DEFAULT_FOLLOW_RULES }) },
};

/** The chart as the game plays it: repeats unrolled (PlaySession), the staff keeps the written chart. */
const playOf = (chart: Chart): Chart => unrollRepeats(chart).chart;

describe('form: a person playing a piece with repeats, endings, a pick-up or a section right is judged right', () => {
  for (const [name, written] of Object.entries(charts)) {
    for (const [mode, { styles, make }] of Object.entries(modes)) {
      for (const [style, change] of Object.entries(styles)) {
        it(`ft_0_08.AC5 ${name}, ${mode}, ${style}: every right note is judged right and the piece completes`, () => {
          const play = playOf(written);
          const faults: string[] = [];
          for (const seed of [1, 2, 3]) {
            const fault = firstFault(judge(make(play), humanPerformance(play, { ...STEADY, ...change }, seeded(seed * 7919))));
            if (fault) faults.push(`seed ${seed}: ${fault}`);
          }
          expect(faults).toEqual([]);
        });
      }
    }
  }

  for (const [name, written] of Object.entries(charts)) {
    it(`ft_0_08.AC5 ${name}: the staff draws every written note, with finite coordinates`, () => {
      const layout = layoutStaff(written, { viewport: { width: 1366, height: 768 } });
      const drawn = new Set(layout.notes.map((n) => n.index));
      const missing = written.notes.map((_, i) => i).filter((i) => !drawn.has(i));
      const bad = layout.notes.filter((n) => !Number.isFinite(n.x) || !Number.isFinite(n.y)).map((n) => n.index);
      expect({ missing, bad }).toEqual({ missing: [], bad: [] });
    });
  }

  it('ft_0_08.AC5 a section played twice round with loop on, in Tempo mode: both laps are judged right in every style', () => {
    const section = charts['a section of a piece played on its own']!;
    const lapMs = tickToMs(section.tempoMap, section.bars.at(-1)!.endTick, section.ppq);
    /** A Tempo round of the looped section, its clock started at `startMs`, with the loop on. */
    const lapMode = (startMs: number) => {
      const transport = new Transport(section, { tempoPercent: 100, countInBars: 0 });
      transport.start(startMs);
      return new TempoMode(section, transport, { loop: true });
    };
    const faults: string[] = [];
    for (const [style, change] of Object.entries({ ...TEMPO_STYLES })) {
      for (const seed of [1, 2, 3]) {
        const random = seeded(seed * 7919);
        // one lap as a person plays it; a key is let go before the lap ends, so the next lap starts with every key up
        const lap = (): NoteEvent[] =>
          humanPerformance(section, { ...STEADY, ...change }, random).map((e) => (e.kind === 'off' && e.timeMs > lapMs - 3 ? { ...e, timeMs: lapMs - 3 } : e));
        const first = lap();
        const second = lap().map((e) => ({ ...e, timeMs: e.timeMs + lapMs }));
        // the game starts each lap as a round of its own, on the clock where the last lap ended (PlaySession, startAtMs)
        const out = [...judge(lapMode(0), first), ...judge(lapMode(lapMs), second)];
        const fault = out.find((e): e is NoteJudged | NoteMissed => (e.type === 'NoteJudged' && e.verdict === 'wrong') || e.type === 'NoteMissed');
        const right = out.filter((e) => e.type === 'NoteJudged' && e.verdict !== 'wrong').length;
        if (fault) faults.push(`${style}, seed ${seed}: ${fault.type === 'NoteMissed' ? 'missed' : 'wrong'} in bar ${fault.bar + 1}, key ${fault.midi}`);
        else if (right !== 2 * section.notes.length) faults.push(`${style}, seed ${seed}: ${right} notes judged right, not ${2 * section.notes.length}`);
      }
    }
    expect(faults).toEqual([]);
  });
});
