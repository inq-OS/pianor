// Covers ft_0_08.AC5 for ties.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { humanPerformance, seeded, STEADY, type HumanStyle } from '../../../tests/helpers/humanPlay';
import { tieLinks, type Chart } from '../chart';
import { layoutStaff } from '../layout/staff';
import { DEFAULT_FOLLOW_RULES } from './timing';
import { Transport } from '../transport';
import { TempoMode } from './tempo';
import type { JudgeEvent, NoteEvent, NoteJudged, NoteMissed, PlayMode } from './types';
import { WaitMode } from './wait';

type Spec = { tick: number; dur: number; midi: number; track?: string; tieNext?: boolean };
const N = (tick: number, dur: number, midi: number, extra: { track?: string; tieNext?: boolean } = {}): Spec => ({ tick, dur, midi, ...extra });

/** Ties in one hand, across a bar line, in chains, beside a moving other hand, into chords, and in both hands at once. */
const charts: Record<string, Chart> = {
  'a tie within a bar': chartWith([N(0, 960, 60, { tieNext: true }), N(960, 960, 60), N(1920, 960, 64), N(2880, 960, 67)]),
  'a tie across a bar line': chartWith([
    N(0, 480, 60), N(480, 480, 62), N(960, 480, 64), N(1440, 960, 65, { tieNext: true }), N(2400, 480, 65), N(2880, 960, 67),
  ]),
  'a chain of three tied notes': chartWith([
    N(0, 480, 57, { tieNext: true }), N(480, 480, 57, { tieNext: true }), N(960, 480, 57, { tieNext: true }), N(1440, 480, 57),
    N(1920, 960, 60), N(2880, 960, 64),
  ]),
  'a long tied note in the left hand while the right hand moves': chartWith([
    N(0, 1920, 48, { track: 'lh', tieNext: true }), N(1920, 1920, 48, { track: 'lh' }),
    N(0, 480, 64), N(480, 480, 67), N(960, 480, 71), N(1440, 480, 72), N(1920, 480, 74), N(2400, 480, 77), N(2880, 480, 79), N(3360, 480, 72),
  ]),
  'a tie into a chord with one tied key and two new presses': chartWith([
    N(0, 960, 60, { tieNext: true }), N(960, 960, 60), N(960, 960, 64), N(960, 960, 67), N(1920, 1920, 60),
  ]),
  'a tied note followed by the same key pressed fresh': chartWith([
    N(0, 960, 60, { tieNext: true }), N(960, 480, 60), N(1440, 480, 60), N(1920, 1920, 62),
  ]),
  'ties in both hands at once': chartWith([
    N(0, 960, 60, { tieNext: true }), N(960, 960, 60),
    N(0, 960, 48, { track: 'lh', tieNext: true }), N(960, 960, 48, { track: 'lh' }),
    N(1920, 960, 64), N(1920, 960, 52, { track: 'lh' }), N(2880, 960, 67),
  ]),
  'a tie in the same key in both hands at once': chartWith([
    N(0, 960, 55, { tieNext: true }), N(960, 960, 55),
    N(0, 960, 55, { track: 'lh', tieNext: true }), N(960, 960, 55, { track: 'lh' }),
    N(1920, 960, 57), N(1920, 960, 43, { track: 'lh' }), N(2880, 960, 59),
  ]),
};

/** Ways of playing right; Tempo mode at the written tempo keeps the hands within 30 ms, as its windows are cut at speed. */
const WAIT_STYLES: Record<string, Partial<HumanStyle>> = {
  steady: {}, 'left hand 60 ms late': { lagLhMs: 60 }, 'left hand 60 ms early': { lagLhMs: -60 }, 'keys sent twice': { doubleShare: 0.15 }, legato: { legatoMs: 200 },
};
const TEMPO_STYLES: Record<string, Partial<HumanStyle>> = {
  steady: {}, 'left hand 30 ms late': { lagLhMs: 30 }, 'keys sent twice': { doubleShare: 0.15 },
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

const modes = {
  wait: { styles: WAIT_STYLES, make: (c: Chart) => new WaitMode(c) },
  tempo: { styles: TEMPO_STYLES, make: (c: Chart) => tempoMode(c, false) },
  'tempo, following clock': { styles: TEMPO_STYLES, make: (c: Chart) => tempoMode(c, true) },
};

describe('a person playing a tie right is judged right', () => {
  for (const [mode, { styles, make }] of Object.entries(modes)) {
    for (const [style, change] of Object.entries(styles)) {
      it(`ft_0_08.AC5 ${mode}: ${style}, every tie is held, not pressed again, and the piece completes`, () => {
        const faults: string[] = [];
        for (const [name, chart] of Object.entries(charts)) {
          for (const seed of [1, 2, 3]) {
            const fault = firstFault(judge(make(chart), humanPerformance(chart, { ...STEADY, ...change }, seeded(seed * 7919))));
            if (fault) faults.push(`${name} (seed ${seed}): ${fault}`);
          }
        }
        expect(faults).toEqual([]);
      });
    }
  }
});

describe('the staff draws a tie', () => {
  for (const [name, chart] of Object.entries(charts)) {
    it(`ft_0_08.AC5 ${name}: every note has a finite place on the staff, and each tie joins its two notes`, () => {
      const l = layoutStaff(chart, { viewport: { width: 1366, height: 768 } });
      const drawn = new Set(l.notes.map((n) => n.index));
      for (let i = 0; i < chart.notes.length; i++) expect(drawn.has(i), `note ${i} is drawn`).toBe(true);
      for (const n of l.notes) {
        expect(Number.isFinite(n.x)).toBe(true);
        expect(Number.isFinite(n.y)).toBe(true);
      }
      const links = tieLinks(chart, new Set(chart.tracks.map((t) => t.id)));
      for (const [from, to] of links.next) {
        expect(l.ties.some((t) => t.from === from && t.to === to), `tie ${from} to ${to} is drawn`).toBe(true);
      }
    });
  }
});
