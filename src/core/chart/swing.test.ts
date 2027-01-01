// Covers core_09.AC80 and ft_1_58.AC4: a swing piece is played long-short and judged right at the even or the swung place.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { abilityGrade } from '../autoplay/grades';
import { playPiece } from '../autoplay/run';
import { sweep } from '../autoplay/sweep';
import { chartToAbc } from '../import/toAbc';
import { TempoMode, swingError } from '../judge/tempo';
import { WaitMode } from '../judge/wait';
import { runTempo } from '../learn/tempo';
import type { JudgeEvent, NoteEvent } from '../judge/types';
import { layoutStaff } from '../layout/staff';
import { parseAbc } from '../piece/abc';
import { compilePiece } from '../piece/compile';
import { Transport } from '../transport';
import { playbackNotes } from './playback';
import { sliceChart } from './section';
import { heardMs, swingPhase, swungTick, unswungTick } from './swing';
import { tickToMs } from './time';

const META = JSON.stringify({ id: 'x', title: 'X', level: 3, status: 'draft', hands: ['RH'], phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } });
const chartOf = (body: string, head = 'M:4/4\nL:1/8\nQ:1/4=120\nR:swing') => {
  const { chart, diagnostics } = compilePiece({ abc: `X:1\n${head}\nK:C\n${body}\n`, meta: META });
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};

describe('the swing map (core_09.AC80)', () => {
  it('core_09.AC80 keeps every beat in place and moves the second eighth to two thirds of the beat', () => {
    expect([0, 240, 480, 720, 960].map((t) => swungTick(t))).toEqual([0, 320, 480, 800, 960]);
    expect(swungTick(840, 120)).toBe(120 + 480 + 320);
  });

  it('core_09.AC80 is undone by its inverse and never runs backwards', async () => {
    await fc.assert(fc.property(fc.integer({ min: 0, max: 20000 }), fc.integer({ min: 0, max: 479 }), (t, phase) => {
      expect(unswungTick(swungTick(t, phase), phase)).toBeCloseTo(t, 6);
      expect(swungTick(t + 1, phase)).toBeGreaterThan(swungTick(t, phase));
    }));
  });

  it('core_09.AC80 swings by the beats of the first full bar, so an eighth pick-up is the beat\'s second eighth', () => {
    expect(swingPhase(chartOf('c | c2 d2 e2 f2 | g7 |]'))).toBe(240);
  });

  it('core_09.AC80 a pick-up swings as one where a one-bar intro follows it and the music goes on', () => {
    const intros = ['G | cdef gab |: c | cdef gabc\' | gfed cde :|', 'GABcd | cde |: c | cdef gabc\' | gfed cde :|', 'GABcdef | g |: c | cdef gabc\' | gfed cde :|'];
    expect(intros.map((notes) => swingPhase(chartOf(notes)))).toEqual([240, 240, 240]);
    expect(swingPhase(chartOf('GAB | cde |: GAB | cdefga | cde :|', 'M:3/4\nL:1/8\nQ:1/4=120\nR:swing'))).toBe(240);
  });

  it('core_09.AC80 a section swings where the whole piece does, also one that starts with the first half of a bar cut by a repeat sign', () => {
    const chart = chartOf('|: G | cdef gabc\' | gfed cde :: d | cdef gabc\' | gfed cde :|');
    const wrong: string[] = [];
    for (let first = 0; first < chart.bars.length; first++) for (let last = first; last < chart.bars.length; last++) {
      const section = sliceChart(chart, first, last), from = chart.bars[first]!.startTick;
      const inPiece = (tick: number) => heardMs(chart, tick + from) - heardMs(chart, from);
      if (section.notes.some((n) => Math.abs(heardMs(section, n.tick) - heardMs(section, 0) - inPiece(n.tick)) > 1e-6)) wrong.push(`${first}-${last}`);
    }
    expect(wrong).toEqual([]);
  });
});

describe('swing in ABC (core_09.AC80)', () => {
  it('core_09.AC80 reads R:swing in x/4 and 2/2, ignores any other rhythm, and refuses swing in a meter of eighths', () => {
    expect(chartOf('cdef gabc\' |]').swing).toBe(true);
    expect(chartOf('cdef gabc\' |]', 'M:2/2\nL:1/8\nR:swing').swing).toBe(true);
    expect(chartOf('cdef gabc\' |]', 'M:4/4\nL:1/8\nR:reel').swing).toBeUndefined();
    const errors = parseAbc('X:1\nM:6/8\nL:1/8\nR:swing\nK:C\ncde fga |]\n').diagnostics.filter((d) => d.severity === 'error');
    expect(errors).toEqual([expect.objectContaining({ line: 4, message: expect.stringContaining('x/4 and 2/2') })]);
  });

  it('core_09.AC80 writes R:swing back so the piece swings again', () => {
    const written = chartToAbc(chartOf('cdef gabc\' |]'));
    if (!written.ok) throw new Error(written.reason);
    expect(written.abc).toContain('R:swing');
    expect(compilePiece({ abc: written.abc, meta: META }).chart?.swing).toBe(true);
  });
});

describe('swing in playback and judging (ft_1_58.AC4)', () => {
  it('ft_1_58.AC4 plays each pair of even eighths 2 to 1', () => {
    const sounds = playbackNotes(chartOf('cdef gabc\' |]'));
    // a quarter is 500 ms at 120: the long eighth 333 ms, the short one 167 ms
    expect(sounds[0]!.endMs - sounds[0]!.startMs).toBeCloseTo(1000 / 3);
    expect(sounds[1]!.startMs).toBeCloseTo(1000 / 3);
    expect(sounds[1]!.endMs - sounds[1]!.startMs).toBeCloseTo(500 / 3);
    expect(sounds[2]!.startMs).toBeCloseTo(500);
  });

  it('ft_1_58.AC4 judges an eighth right at its even place, its swung place and between them in Tempo mode', () => {
    const chart = chartOf('cd e2 f2 g2 |]');
    for (const pressMs of [250, 290, 333]) {
      const transport = new Transport(chart, { countInBars: 0 });
      const mode = new TempoMode(chart, transport);
      transport.start(0);
      const ev = (kind: 'on' | 'off', midi: number, timeMs: number): NoteEvent => ({ kind, midi, velocity: 80, timeMs, source: 'test' });
      mode.handle(ev('on', 72, 0));
      mode.handle(ev('off', 72, pressMs - 5));
      mode.handle(ev('on', 74, pressMs));
      mode.handle(ev('off', 74, 495));
      const [first, second] = mode.getState().timings!;
      expect(second, `${pressMs} ms`).toMatchObject({ verdict: 'on-time', score: 100 });
      expect(first!.hold, `${pressMs} ms`).toBe(100);
    }
  });

  it('ft_1_58.AC4 counts a press outside the two places from the nearer one', () => {
    expect(swingError(240, 333, 250)).toBe(-10);
    expect(swingError(350, 333, 250)).toBe(17);
    expect(swingError(300, 333, 250)).toBe(0);
    expect(swingError(510, 500, 500)).toBe(10);
  });

  it('ft_1_58.AC4 lets the auto-player play a swing piece in both modes with no finding, the clean grade holding every note', () => {
    const chart = chartOf(Array(4).fill("cdef gfed | c2 e2 g2 c'2 |").join(' ').replace(/\|$/, '|]'));
    const report = sweep([{ id: 'swing', chart }], { runs: 4, seed: 1 });
    expect(report.findings.filter((f) => f.kind !== 'order' && f.kind !== 'xp')).toEqual([]);
    const run = playPiece(chart, abilityGrade(5), { seed: 1, mode: 'tempo' });
    const done = run.events.find((e) => e.type === 'PieceCompleted');
    expect(done && done.type === 'PieceCompleted' ? done.result.timing?.holds : null).toMatchObject({ short: 0 });
  });
});

describe('swing on the clock (core_09.AC80)', () => {
  it('core_09.AC80 runs the clock without a jump into a swung eighth pick-up, and puts its note where it is heard', () => {
    const chart = chartOf('c | c2 d2 e2 f2 | g7 |]');
    const transport = new Transport(chart, { countInBars: 1 });
    transport.start(0);
    const song = transport.songStartMs!;
    // the pick-up is a beat's second eighth: heard a sixth of a quarter (83 ms at 120) after the even place
    expect(transport.timeOfTick(0)! - song).toBeCloseTo(500 / 6);
    expect(transport.evenTimeOfTick(0)).toBeCloseTo(song);
    const ticks = Array.from({ length: 80 }, (_, k) => transport.tickAt(song - 200 + k * 5)!);
    ticks.slice(1).forEach((t, k) => expect(t, `${k}`).toBeGreaterThanOrEqual(ticks[k]!));
    expect(transport.tickAt(transport.timeOfTick(240)!)).toBe(240);
  });

  it('core_09.AC80 keeps the swung places at another tempo percent, after a start on a note and on the following clock', () => {
    const chart = chartOf('cdef gabc\' |]');
    const slow = new Transport(chart, { countInBars: 0, tempoPercent: 50 });
    slow.start(0);
    expect(slow.timeOfTick(240)).toBeCloseTo(2000 / 3);
    const late = new Transport(chart, { countInBars: 0 });
    late.startAtTick(240, 1000);
    expect(late.timeOfTick(240)).toBeCloseTo(1000);
    expect(late.timeOfTick(480)).toBeCloseTo(1000 + 500 / 3);
    late.follow(480, 2000);
    expect(late.timeOfTick(720)).toBeCloseTo(2000 + 1000 / 3);
    expect(late.tickAt(late.timeOfTick(720)!)).toBe(720);
  });
});

describe('swing in Wait mode and the pace of a run (core_09.AC80)', () => {
  const chart = chartOf('cdef gabc\' | c\'8 |]');
  const play = (times: number[]): JudgeEvent[] => {
    const mode = new WaitMode(chart);
    const midis = chart.notes.map((n) => n.midi);
    return times.flatMap((t, i) => [
      ...mode.handle({ kind: 'on', midi: midis[i]!, velocity: 80, timeMs: t, source: 'test' }),
      ...mode.handle({ kind: 'off', midi: midis[i]!, velocity: 0, timeMs: t + 100, source: 'test' }),
    ]);
  };
  const even = Array.from({ length: 9 }, (_, i) => i * 250);
  const swung = Array.from({ length: 9 }, (_, i) => Math.floor(i / 2) * 500 + (i % 2) * (1000 / 3));
  const intervalErrors = (events: JudgeEvent[]) => events.flatMap((e) => (e.type === 'NoteJudged' && e.verdict === 'correct' && e.intervalErrorMs !== null ? [e.intervalErrorMs] : []));

  it('core_09.AC80 counts no rhythm error for eighths played even or swung in Wait mode', () => {
    for (const times of [even, swung]) for (const e of intervalErrors(play(times))) expect(Math.abs(e)).toBeLessThan(1);
  });

  it('core_09.AC80 reads a run of even or swung eighths as steady at the written tempo', () => {
    for (const times of [even, swung]) expect(runTempo(chart, play(times))).toMatchObject({ bpm: 120, steady: true });
  });

  it('core_09.AC80 scores an early swing eighth against the window from its even place', () => {
    const transport = new Transport(chart, { countInBars: 0 });
    const mode = new TempoMode(chart, transport);
    transport.start(0);
    mode.handle({ kind: 'on', midi: 72, velocity: 80, timeMs: 0, source: 'test' });
    mode.handle({ kind: 'on', midi: 74, velocity: 80, timeMs: 200, source: 'test' });
    // 50 ms before the even place (250 ms), whose early side is cut to 83 ms by the half gap to the swung beat before: on
    // time but not full, never kinder than the same press against the swung place
    expect(mode.getState().timings![1]).toMatchObject({ errorMs: -50, verdict: 'on-time', score: 80 });
  });
});

describe('the swing mark on the staff (core_09.AC80)', () => {
  it('core_09.AC80 marks a swing piece at its start, above the staff and before its first note, and an even piece not at all', () => {
    const layout = layoutStaff(chartOf('cdef gabc\' |]'), { viewport: { width: 1366, height: 768 } });
    expect(layout.swingMark!.system).toBe(0);
    // the mark is under six staff spaces wide
    expect(layout.swingMark!.x + 6 * layout.staffSpace).toBeLessThan(layout.notes[0]!.x - layout.notes[0]!.headRx);
    expect(layout.swingMark!.y).toBeLessThan(layout.systems[0]!.topLineY);
    expect(layoutStaff(chartOf('cdef gabc\' |]', 'M:4/4\nL:1/8'), { viewport: { width: 1366, height: 768 } }).swingMark).toBeUndefined();
  });

  it('core_09.AC80 draws the whole mark on the page where little room is left above the staff', () => {
    for (const height of [200, 300, 480]) {
      const layout = layoutStaff(chartOf('cdef gabc\' |]'), { viewport: { width: 1366, height } });
      // two notes with their stems, the beam and the 3 over it: under three staff spaces, and the paper's worn edge
      expect(layout.swingMark!.y - 3.6 * layout.staffSpace, `height ${height}`).toBeGreaterThanOrEqual(0);
      expect(layout.swingMark!.y).toBeLessThan(layout.systems[0]!.topLineY - 0.5 * layout.staffSpace);
    }
  });

  it('core_09.AC80 leaves a beat with a triplet or a run in it straight: its notes sound where they are written, the eighths around still swing', () => {
    const chart = chartOf('(3CDE F2 G A B c |');
    const ticks = chart.notes.map((n) => n.tick);
    expect(ticks).toEqual([0, 160, 320, 480, 960, 1200, 1440, 1680]);
    const even = (tick: number) => tickToMs(chart.tempoMap, tick, chart.ppq);
    // the triplet's beat stays as written; the plain eighths in beats 3 and 4 swing
    for (const t of [0, 160, 320, 480, 960]) expect(heardMs(chart, t)).toBeCloseTo(even(t), 6);
    expect(heardMs(chart, 1200)).toBeCloseTo(even(960 + 320), 6);
    expect(playbackNotes(chart).map((n) => Math.round(n.startMs))).toEqual(ticks.map((t) => Math.round(heardMs(chart, t))));
    // the clock reads the same ticks back
    const transport = new Transport(chart, { countInBars: 0 });
    transport.start(0);
    for (const t of ticks) expect(transport.tickAt(transport.timeOfTick(t)!)).toBe(t);
  });
});
