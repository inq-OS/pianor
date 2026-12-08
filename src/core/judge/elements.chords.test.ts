// Covers ft_0_08.AC5 for chords.
import { describe, expect, it } from 'vitest';
import { humanPerformance, seeded, STEADY, type HumanStyle } from '../../../tests/helpers/humanPlay';
import { chartWith } from '../../../tests/helpers/charts';
import type { Chart } from '../chart';
import { layoutStaff } from '../layout/staff';
import { Transport } from '../transport';
import { TempoMode } from './tempo';
import { DEFAULT_FOLLOW_RULES } from './timing';
import type { JudgeEvent, NoteEvent, NoteJudged, NoteMissed, PlayMode } from './types';
import { WaitMode } from './wait';

/** The chords a student meets: each chart is played right by a person, in every mode and style below. */
const charts: { name: string; chart: Chart }[] = [
  {
    name: 'three-note and four-note chords in one hand',
    chart: chartWith([
      { tick: 0, dur: 960, midi: 48, track: 'lh' }, { tick: 0, dur: 960, midi: 52, track: 'lh' }, { tick: 0, dur: 960, midi: 55, track: 'lh' },
      { tick: 960, dur: 960, midi: 36, track: 'lh' }, { tick: 960, dur: 960, midi: 43, track: 'lh' }, { tick: 960, dur: 960, midi: 48, track: 'lh' }, { tick: 960, dur: 960, midi: 52, track: 'lh' },
    ]),
  },
  {
    name: 'chords in both hands at once',
    chart: chartWith([
      { tick: 0, dur: 960, midi: 60 }, { tick: 0, dur: 960, midi: 64 }, { tick: 0, dur: 960, midi: 67 },
      { tick: 0, dur: 960, midi: 48, track: 'lh' }, { tick: 0, dur: 960, midi: 55, track: 'lh' },
      { tick: 960, dur: 960, midi: 62 }, { tick: 960, dur: 960, midi: 65 }, { tick: 960, dur: 960, midi: 69 },
      { tick: 960, dur: 960, midi: 50, track: 'lh' }, { tick: 960, dur: 960, midi: 57, track: 'lh' },
    ]),
  },
  {
    name: 'a key written in both hands at once (unison)',
    chart: chartWith([
      { tick: 0, dur: 480, midi: 60 }, { tick: 0, dur: 480, midi: 60, track: 'lh' },
      { tick: 480, dur: 480, midi: 62 }, { tick: 480, dur: 480, midi: 62, track: 'lh' },
      { tick: 960, dur: 480, midi: 64 }, { tick: 960, dur: 480, midi: 64, track: 'lh' },
      { tick: 1440, dur: 480, midi: 65 }, { tick: 1440, dur: 480, midi: 65, track: 'lh' },
    ]),
  },
  {
    name: 'a left-hand chord held for a bar while the right hand moves in quarters',
    chart: chartWith([
      { tick: 0, dur: 1920, midi: 48, track: 'lh' }, { tick: 0, dur: 1920, midi: 52, track: 'lh' }, { tick: 0, dur: 1920, midi: 55, track: 'lh' },
      { tick: 0, dur: 480, midi: 60 }, { tick: 480, dur: 480, midi: 62 }, { tick: 960, dur: 480, midi: 64 }, { tick: 1440, dur: 480, midi: 65 },
      { tick: 1920, dur: 1920, midi: 53, track: 'lh' }, { tick: 1920, dur: 1920, midi: 57, track: 'lh' }, { tick: 1920, dur: 1920, midi: 60, track: 'lh' },
      { tick: 1920, dur: 1920, midi: 67 },
    ]),
  },
  {
    name: 'hands crossing, the left hand chord above the right hand melody',
    chart: chartWith([
      { tick: 0, dur: 480, midi: 52 }, { tick: 480, dur: 480, midi: 53 }, { tick: 960, dur: 480, midi: 55 }, { tick: 1440, dur: 480, midi: 57 },
      { tick: 0, dur: 960, midi: 67, track: 'lh' }, { tick: 0, dur: 960, midi: 72, track: 'lh' },
      { tick: 960, dur: 960, midi: 69, track: 'lh' }, { tick: 960, dur: 960, midi: 74, track: 'lh' },
    ]),
  },
  {
    name: 'the same left-hand chord repeated in quarters',
    chart: chartWith([
      { tick: 0, dur: 480, midi: 48, track: 'lh' }, { tick: 0, dur: 480, midi: 52, track: 'lh' }, { tick: 0, dur: 480, midi: 55, track: 'lh' },
      { tick: 480, dur: 480, midi: 48, track: 'lh' }, { tick: 480, dur: 480, midi: 52, track: 'lh' }, { tick: 480, dur: 480, midi: 55, track: 'lh' },
      { tick: 960, dur: 480, midi: 48, track: 'lh' }, { tick: 960, dur: 480, midi: 52, track: 'lh' }, { tick: 960, dur: 480, midi: 55, track: 'lh' },
      { tick: 1440, dur: 480, midi: 48, track: 'lh' }, { tick: 1440, dur: 480, midi: 52, track: 'lh' }, { tick: 1440, dur: 480, midi: 55, track: 'lh' },
    ]),
  },
  {
    name: 'a chord whose lowest key is the next melody note',
    chart: chartWith([
      { tick: 0, dur: 480, midi: 48, track: 'lh' }, { tick: 0, dur: 480, midi: 52, track: 'lh' }, { tick: 0, dur: 480, midi: 55, track: 'lh' },
      { tick: 480, dur: 480, midi: 55 },
      { tick: 960, dur: 480, midi: 57 }, { tick: 960, dur: 480, midi: 50, track: 'lh' }, { tick: 960, dur: 480, midi: 53, track: 'lh' }, { tick: 960, dur: 480, midi: 57, track: 'lh' },
      { tick: 1440, dur: 480, midi: 59 },
    ]),
  },
  {
    name: 'a broken chord in the left hand under a held right-hand note',
    chart: chartWith([
      { tick: 0, dur: 1920, midi: 72 },
      { tick: 0, dur: 240, midi: 48, track: 'lh' }, { tick: 240, dur: 240, midi: 52, track: 'lh' }, { tick: 480, dur: 240, midi: 55, track: 'lh' },
      { tick: 720, dur: 240, midi: 60, track: 'lh' }, { tick: 960, dur: 240, midi: 67, track: 'lh' }, { tick: 1200, dur: 240, midi: 60, track: 'lh' },
      { tick: 1440, dur: 240, midi: 55, track: 'lh' }, { tick: 1680, dur: 240, midi: 52, track: 'lh' },
    ]),
  },
];

/** Ways of playing right in Wait mode: a rolled chord (its keys one after another) is one of them. */
const WAIT_STYLES: Record<string, Partial<HumanStyle>> = {
  steady: {},
  'left hand 60 ms late': { lagLhMs: 60 },
  'left hand 60 ms early': { lagLhMs: -60 },
  'keys sent twice': { doubleShare: 0.15 },
  legato: { legatoMs: 200 },
  'rolled chords (15 ms)': { rollMs: 15 },
};
/** Tempo mode at the written tempo keeps the hands within 30 ms, as its windows are cut at speed. */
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

const modes = {
  wait: { styles: WAIT_STYLES, make: (c: Chart) => new WaitMode(c) },
  tempo: { styles: TEMPO_STYLES, make: (c: Chart) => tempoMode(c, false) },
  'tempo, following clock': { styles: TEMPO_STYLES, make: (c: Chart) => tempoMode(c, true) },
};

describe('a person playing chords right is judged right', () => {
  for (const [mode, { styles, make }] of Object.entries(modes)) {
    for (const [style, change] of Object.entries(styles)) {
      it(`ft_0_08.AC5 ${mode}: ${style} chords are judged right and the piece completes`, () => {
        const faults: string[] = [];
        for (const { name, chart } of charts) {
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

describe('the staff can draw chords', () => {
  for (const { name, chart } of charts) {
    it(`ft_0_08.AC5 the staff gives every note of ${name} a finite place`, () => {
      const layout = layoutStaff(chart, { viewport: { width: 1366, height: 768 } });
      const drawn = new Set(layout.notes.map((n) => n.index));
      const missing = chart.notes.map((_, i) => i).filter((i) => !drawn.has(i));
      expect(missing).toEqual([]);
      for (const n of layout.notes) {
        expect(Number.isFinite(n.x) && Number.isFinite(n.y)).toBe(true);
      }
    });
  }
});
