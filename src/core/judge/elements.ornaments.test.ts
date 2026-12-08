// Covers ft_0_08.AC5 for ornaments.
import { describe, expect, it } from 'vitest';
import { chartWith, graceAt } from '../../../tests/helpers/charts';
import { humanPerformance, seeded, STEADY, type HumanStyle } from '../../../tests/helpers/humanPlay';
import { tickToMs, type Chart } from '../chart';
import { layoutStaff } from '../layout/staff';
import { Transport } from '../transport';
import { TempoMode } from './tempo';
import { DEFAULT_FOLLOW_RULES } from './timing';
import type { JudgeEvent, NoteEvent, NoteJudged, NoteMissed, PlayMode } from './types';
import { WaitMode } from './wait';

/** 72 bpm: a quarter is 833 ms, so the Tempo mode windows are not cut. */
const SLOW = { tempoMap: [{ tick: 0, bpm: 72 }] };
const VIEWPORT = { width: 1366, height: 768 };
const pitch = (midi: number) => graceAt(0, midi).pitch;
const n = (tick: number, dur: number, midi: number, track = 'rh') => ({ tick, dur, midi, track });

/** Small charts with graces and ornament signs, each on the right-hand track unless a track is given. */
const CHARTS: Record<string, Chart> = {
  'a grace before a note': chartWith([n(0, 480, 60), n(480, 480, 62), n(960, 960, 64)], { ...SLOW, graces: [graceAt(960, 65)] }),
  'a grace whose key is the previous note': chartWith([n(0, 480, 60), n(480, 480, 62), n(960, 960, 64)], { ...SLOW, graces: [graceAt(960, 62)] }),
  'a grace whose key is the next note': chartWith([n(0, 480, 60), n(480, 480, 64), n(960, 960, 62)], { ...SLOW, graces: [graceAt(480, 62)] }),
  'a left-hand grace under a right-hand note': chartWith(
    [n(0, 480, 60), n(480, 480, 62), n(0, 480, 48, 'lh'), n(480, 480, 50, 'lh')],
    { ...SLOW, graces: [graceAt(480, 52, 'lh')] },
  ),
  'a trill on a note before its neighbour key': chartWith([n(0, 960, 60), n(960, 960, 62)], {
    ...SLOW,
    ornaments: [{ track: 'rh', voice: 1, tick: 0, kind: 'trill', upper: pitch(62) }],
  }),
  'a trill on a note followed by its neighbour and another note': chartWith([n(0, 960, 60), n(960, 480, 62), n(1440, 480, 64)], {
    ...SLOW,
    ornaments: [{ track: 'rh', voice: 1, tick: 0, kind: 'trill', upper: pitch(62) }],
  }),
  'an upper mordent followed by its neighbour key': chartWith([n(0, 480, 60), n(480, 480, 62), n(960, 960, 67)], {
    ...SLOW,
    ornaments: [{ track: 'rh', voice: 1, tick: 0, kind: 'upperMordent', upper: pitch(62) }],
  }),
  'a turn followed by its lower neighbour key': chartWith([n(0, 960, 62), n(960, 480, 60), n(1440, 480, 64)], {
    ...SLOW,
    ornaments: [{ track: 'rh', voice: 1, tick: 0, kind: 'turn', upper: pitch(64), lower: pitch(60) }],
  }),
};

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

const mk = (kind: 'on' | 'off', midi: number, timeMs: number): NoteEvent => ({ kind, midi, velocity: kind === 'on' ? 80 : 0, timeMs, source: 'human' });

/** The press of one of `midis` nearest `atMs` (the student's own press of the main note). */
function nearestOn(events: NoteEvent[], midis: number[], atMs: number): NoteEvent {
  const ons = events.filter((e) => e.kind === 'on' && midis.includes(e.midi));
  return ons.reduce((best, e) => (Math.abs(e.timeMs - atMs) < Math.abs(best.timeMs - atMs) ? e : best));
}

/** A key let go before a press of it at `atMs`: the key's last press before that time is released at least 5 ms earlier. */
function releaseBefore(events: NoteEvent[], midi: number, atMs: number): void {
  const prevOn = events.filter((e) => e.kind === 'on' && e.midi === midi && e.timeMs < atMs).at(-1);
  if (!prevOn) return;
  const off = events.find((e) => e.kind === 'off' && e.midi === midi && e.timeMs > prevOn.timeMs);
  if (off && off.timeMs > atMs - 5) off.timeMs = Math.max(prevOn.timeMs + 30, atMs - 5);
}

/** The same performance, with the student also playing every grace and ornament sign of the chart (optional, so either is right). */
function withGracesAndOrnaments(chart: Chart, events: NoteEvent[], random: () => number): NoteEvent[] {
  const out = [...events];
  const ms = (tick: number) => tickToMs(chart.tempoMap, tick, chart.ppq);

  for (const g of chart.graces ?? []) {
    const mains = chart.notes.filter((note) => note.tick === g.tick && note.track === g.track && note.voice === g.voice).map((note) => note.midi);
    const main = nearestOn(out, mains, ms(g.tick));
    const on = main.timeMs - (30 + random() * 50);
    releaseBefore(out, g.pitch.midi, on);
    out.push(mk('on', g.pitch.midi, on), mk('off', g.pitch.midi, Math.min(on + 30, main.timeMs - 5)));
  }

  for (const o of chart.ornaments ?? []) {
    const main = chart.notes.find((note) => note.tick === o.tick && note.track === o.track && note.voice === o.voice)!;
    const on = nearestOn(out, [main.midi], ms(o.tick));
    // the note's own presses: from its press up to the next press of its key
    const nextOwn = out.filter((e) => e.kind === 'on' && e.midi === main.midi && e.timeMs > on.timeMs + 60).reduce((m, e) => Math.min(m, e.timeMs), Infinity);
    const own = out.filter((e) => e.midi === main.midi && e.timeMs >= on.timeMs - 0.5 && e.timeMs < nextOwn);
    const noteEnd = Math.max(on.timeMs + 100, ...own.filter((e) => e.kind === 'off').map((e) => e.timeMs));
    for (const e of own) out.splice(out.indexOf(e), 1);

    const upper = o.upper?.midi ?? main.midi;
    const lower = o.lower?.midi ?? main.midi;
    // the sign's notes, starting on the note's own time (a trill: main, upper, main, upper; a mordent; a turn)
    const seq =
      o.kind === 'trill' ? [main.midi, upper, main.midi, upper]
      : o.kind === 'upperMordent' ? [main.midi, upper, main.midi]
      : o.kind === 'lowerMordent' ? [main.midi, lower, main.midi]
      : [upper, main.midi, lower, main.midi];
    // every key of the sign is let go before the next press of that key
    const nextPress = Math.min(...seq.map((midi) => out.filter((e) => e.kind === 'on' && e.midi === midi && e.timeMs > on.timeMs + 60).reduce((m, e) => Math.min(m, e.timeMs), Infinity)));
    const end = Math.min(noteEnd, nextPress - 5);
    const step = (end - on.timeMs) / seq.length;
    seq.forEach((midi, i) => {
      const at = on.timeMs + i * step;
      out.push(mk('on', midi, at), mk('off', midi, i < seq.length - 1 ? at + step * 0.8 : end));
    });
  }
  return out.sort((a, b) => a.timeMs - b.timeMs || (a.kind === b.kind ? 0 : a.kind === 'off' ? -1 : 1));
}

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

const modes: Record<string, { styles: Record<string, Partial<HumanStyle>>; make: (c: Chart) => PlayMode & { advance?(nowMs: number): JudgeEvent[] } }> = {
  wait: { styles: WAIT_STYLES, make: (c) => new WaitMode(c) },
  tempo: { styles: TEMPO_STYLES, make: (c) => tempoMode(c, false) },
  'tempo, following clock': { styles: TEMPO_STYLES, make: (c) => tempoMode(c, true) },
};

describe('a student who plays or skips the grace notes and ornament signs is judged right', () => {
  for (const [mode, { styles, make }] of Object.entries(modes)) {
    for (const [style, change] of Object.entries(styles)) {
      it(`ft_0_08.AC5 ${mode}: ${style}, with and without the graces and ornaments played`, () => {
        const faults: string[] = [];
        for (const [name, chart] of Object.entries(CHARTS)) {
          for (const seed of [1, 2, 3]) {
            for (const played of [false, true]) {
              const random = seeded(seed * 7919);
              const performed = humanPerformance(chart, { ...STEADY, ...change }, random);
              const events = played ? withGracesAndOrnaments(chart, performed, random) : performed;
              const fault = firstFault(judge(make(chart), events));
              if (fault) faults.push(`${name} (seed ${seed}, ${played ? 'played' : 'skipped'}): ${fault}`);
            }
          }
        }
        expect(faults).toEqual([]);
      });
    }
  }
});

describe('the staff draws every note of a chart with graces and ornament signs', () => {
  it('ft_0_08.AC5 each note of each chart has a finite place on the staff', () => {
    for (const [name, chart] of Object.entries(CHARTS)) {
      const layout = layoutStaff(chart, { viewport: VIEWPORT });
      const drawn = new Map(layout.notes.map((glyph) => [glyph.index, glyph]));
      for (let i = 0; i < chart.notes.length; i++) {
        const glyph = drawn.get(i);
        expect(glyph, `${name}: note ${i} is drawn`).toBeDefined();
        expect(Number.isFinite(glyph!.x) && Number.isFinite(glyph!.y), `${name}: note ${i} has finite coordinates`).toBe(true);
      }
    }
  });
});
