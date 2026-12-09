import { chartSchema, type Chart } from '../../src/core/chart';
import { compilePiece } from '../../src/core/piece/compile';

/** Test chart builder: 4/4, 120 bpm, a right-hand and a left-hand play track plus an accompaniment track. */
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Natural-note helper: [tick, dur, midi]. All on one right-hand track unless a track is given. */
const STEPS = [0, 2, 4, 5, 7, 9, 11];
const spell = (midi: number) => {
  const pc = midi % 12;
  const idx = STEPS.indexOf(pc);
  const names = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  return idx >= 0
    ? { step: names[idx]!, alter: 0, octave: Math.floor(midi / 12) - 1 }
    : { step: names[STEPS.indexOf(pc - 1)]!, alter: 1, octave: Math.floor(midi / 12) - 1 };
};

/** A grace note (d121) for `chartWith`'s `graces`: before the note at `tick` of `track` (default the right hand), voice 1. */
export function graceAt(tick: number, midi: number, track = 'rh', slash = true): Json {
  return { track, voice: 1, tick, pitch: { midi, spelling: spell(midi) }, slash };
}

export function chartWith(notes: { tick: number; dur: number; midi: number; track?: string; tieNext?: boolean }[], extra: Json = {}): Chart {
  const end = Math.max(...notes.map((n) => n.tick + n.dur));
  // the bars follow a meter given in `extra` (d332: 6/8 bars of 1440), else 4/4
  const meter: { num: number; den: number } = extra.meterMap?.[0] ?? { num: 4, den: 4 };
  const barTicks = (1920 * meter.num) / meter.den;
  const barCount = Math.ceil(end / barTicks);
  const midis = notes.map((n) => n.midi);
  return chartSchema.parse({
    schemaVersion: 2, id: 'test', contentVersion: 3, title: 'Test', level: 1, ppq: 480,
    tempoMap: [{ tick: 0, bpm: 120 }], meterMap: [{ tick: 0, num: 4, den: 4 }], keyMap: [{ tick: 0, fifths: 0, mode: 'major' }],
    tracks: [
      { id: 'rh', role: 'play', hand: 'RH', clef: 'treble' },
      { id: 'lh', role: 'play', hand: 'LH', clef: 'bass' },
      { id: 'bk', role: 'accompaniment', hand: null, clef: 'treble' },
    ],
    notes: notes.map((n) => ({
      tick: n.tick, dur: n.dur, midi: n.midi, spelling: spell(n.midi), track: n.track ?? 'rh', voice: 1,
      bar: Math.floor(n.tick / barTicks), ...(n.tieNext ? { tieNext: true } : {}),
    })),
    rests: [],
    bars: Array.from({ length: barCount }, (_, i) => ({ index: i, startTick: i * barTicks, endTick: (i + 1) * barTicks })),
    phrases: [], range: { low: Math.min(...midis), high: Math.max(...midis) }, ...extra,
  });
}

/**
 * A chart compiled from ABC, for tests that read like music: `body` is the tune after the header (with `V:RH` and `V:LH`
 * lines for two hands). Throws with the compiler's messages when the ABC does not compile.
 */
export function chartFromAbc(body: string, options: { meter?: string; length?: string; key?: string; hands?: ('RH' | 'LH')[] } = {}): Chart {
  const hands = options.hands ?? (body.includes('V:LH') ? (body.includes('V:RH') ? ['RH', 'LH'] : ['LH']) : ['RH']);
  const voices = body.includes('V:') ? hands.map((hand) => `V:${hand} clef=${hand === 'RH' ? 'treble' : 'bass'}\n`).join('') : '';
  const abc = `X:1\nT:Test\nM:${options.meter ?? '4/4'}\nL:${options.length ?? '1/4'}\nQ:1/4=80\nK:${options.key ?? 'C'}\n${voices}${body}\n`;
  const meta = { id: 'test', title: 'Test', level: 1, status: 'draft', hands, phrases: [], source: 'test', license: 'NaN', generator: { kind: 'manual' } };
  const compiled = compilePiece({ abc, meta: JSON.stringify(meta) });
  if (!compiled.chart) throw new Error(compiled.diagnostics.map((d) => d.message).join('\n'));
  return compiled.chart;
}
