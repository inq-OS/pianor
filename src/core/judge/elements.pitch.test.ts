// Covers ft_0_08.AC5 for pitch.
import { describe, expect, it } from 'vitest';
import { humanPerformance, seeded, STEADY, type HumanStyle } from '../../../tests/helpers/humanPlay';
import type { Chart } from '../chart';
import { layoutStaff } from '../layout/staff';
import { compilePiece } from '../piece/compile';
import { Transport } from '../transport';
import { TempoMode } from './tempo';
import { DEFAULT_FOLLOW_RULES } from './timing';
import type { JudgeEvent, NoteEvent, NoteJudged, NoteMissed, PlayMode } from './types';
import { WaitMode } from './wait';

/** A small piece in 4/4, a quarter note as the beat, four notes to a bar. */
function compile(name: string, abc: string, hands: string[]): Chart {
  const meta = JSON.stringify({
    id: `pitch-${name}`,
    title: name,
    level: 1,
    status: 'draft',
    hands,
    phrases: [],
    styles: ['original'],
    tags: [],
    source: 'original',
    license: 'CC0-1.0',
    generator: { kind: 'manual' },
  });
  const { chart, diagnostics } = compilePiece({ abc, meta });
  if (!chart) throw new Error(`${name} does not compile: ${diagnostics.map((d) => d.message).join('; ')}`);
  return chart;
}

const HEADER = 'M:4/4\nL:1/4\nQ:1/4=60\n';

const CHARTS: { name: string; chart: Chart }[] = [
  {
    // accidentals written in the bar, a sharp carried through its bar and cancelled by the bar line, an enharmonic E# and Cb
    name: 'accidentals, carried through the bar, E# and Cb',
    chart: compile('accidentals', `X:1\nT:accidentals\n${HEADER}K:C\n^E _C ^F _B | ^F F ^G F | F F ^G G |]\n`, ['RH']),
  },
  {
    // three sharps in the key signature (F#, C#, G#)
    name: 'key of A, three sharps',
    chart: compile('three-sharps', `X:2\nT:three sharps\n${HEADER}K:A\nF G A B | c d e C |]\n`, ['RH']),
  },
  {
    // four flats in the key signature (Bb, Eb, Ab, Db)
    name: 'key of Ab, four flats',
    chart: compile('four-flats', `X:3\nT:four flats\n${HEADER}K:Ab\nB E A D | G c B A |]\n`, ['RH']),
  },
  {
    // a natural sign cancels the key signature for its bar; the key signature returns at the next bar
    name: 'natural cancelling a key signature',
    chart: compile('natural', `X:4\nT:natural\n${HEADER}K:D\n=F F =C C | F =C D E |]\n`, ['RH']),
  },
  {
    // the lowest key (MIDI 36, C2) with many ledger lines, in the left hand
    name: 'lowest key with ledger lines',
    chart: compile('lowest', `X:5\nT:lowest\n${HEADER}K:C\nC,, D,, E,, F,, | G,, A,, B,, C, |]\n`, ['LH']),
  },
  {
    // the highest key (MIDI 96, C7) with many ledger lines, in the right hand
    name: 'highest key with ledger lines',
    chart: compile('highest', `X:6\nT:highest\n${HEADER}K:C\nc'' _b' a' g' | f' e' d' c' |]\n`, ['RH']),
  },
  {
    // both hands far apart, the right hand high and the left hand low, at the same time
    name: 'both hands far apart',
    chart: compile(
      'far-apart',
      `X:7\nT:far apart\n${HEADER}K:C\nV:RH clef=treble\nV:LH clef=bass\nV:RH\nc'' _b' a' g' | f' e' d' c' |]\nV:LH\nC,, D,, E,, F,, | G,, A,, B,, C, |]\n`,
      ['RH', 'LH'],
    ),
  },
  {
    // both hands on neighbouring keys, a semitone apart, on the same beats
    name: 'both hands on neighbouring keys',
    chart: compile(
      'neighbours',
      `X:8\nT:neighbours\n${HEADER}K:C\nV:RH clef=treble\nV:LH clef=bass\nV:RH\n^C D ^F G | _B c ^c d |]\nV:LH\nC ^C D E | _B B c ^c |]\n`,
      ['RH', 'LH'],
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

const modes = {
  wait: { styles: WAIT_STYLES, make: (c: Chart) => new WaitMode(c) },
  tempo: { styles: TEMPO_STYLES, make: (c: Chart) => tempoMode(c, false) },
  'tempo, following clock': { styles: TEMPO_STYLES, make: (c: Chart) => tempoMode(c, true) },
};

describe('a person playing pitch right is judged right', () => {
  for (const [mode, { styles, make }] of Object.entries(modes)) {
    for (const [style, change] of Object.entries(styles)) {
      it(`ft_0_08.AC5 ${mode}: ${style}, every pitch case completes with no wrong or missed note`, () => {
        const faults: string[] = [];
        for (const { name, chart } of CHARTS) {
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

describe('the written pitches are the keys the student must press', () => {
  const midiOf = (name: string) => CHARTS.find((c) => c.name === name)!.chart.notes.map((n) => n.midi);

  it('ft_0_08.AC5 an accidental carries through its bar, a bar line cancels it, E# is F and Cb is B', () => {
    expect(midiOf('accidentals, carried through the bar, E# and Cb')).toEqual([65, 59, 66, 70, 66, 66, 68, 66, 65, 65, 68, 68]);
  });
  it('ft_0_08.AC5 a natural sign cancels the key signature for its bar only', () => {
    expect(midiOf('natural cancelling a key signature')).toEqual([65, 65, 60, 60, 66, 60, 62, 64]);
  });
  it('ft_0_08.AC5 the key of A sounds F, G, A, B, C, D and E sharp or natural as the key signature says', () => {
    expect(midiOf('key of A, three sharps')).toEqual([66, 68, 69, 71, 73, 74, 76, 61]);
  });
  it('ft_0_08.AC5 the lowest key is MIDI 36 and the highest is MIDI 96', () => {
    expect(midiOf('lowest key with ledger lines')[0]).toBe(36);
    expect(midiOf('highest key with ledger lines')[0]).toBe(96);
  });
});

describe('the staff draws every pitch case', () => {
  for (const { name, chart } of CHARTS) {
    it(`ft_0_08.AC5 the staff gives every note of "${name}" a place with finite coordinates`, () => {
      const layout = layoutStaff(chart, { viewport: { width: 1366, height: 768 } });
      const drawn = layout.notes.map((n) => n.index).sort((a, b) => a - b);
      expect(drawn).toEqual(chart.notes.map((_, i) => i));
      for (const n of layout.notes) {
        expect(Number.isFinite(n.x)).toBe(true);
        expect(Number.isFinite(n.y)).toBe(true);
      }
    });
  }
});
