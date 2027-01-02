// Covers core_01.AC2 and core_01.AC12: the timing score and the waited note are fair at any speed, and a stray key
// pressed with a right chord is a wrong note.
import { describe, expect, it } from 'vitest';
import { chartWith, graceAt } from '../../../tests/helpers/charts';
import { Transport } from '../transport';
import { TempoMode } from './tempo';
import { DEFAULT_FOLLOW_RULES, DEFAULT_TEMPO_WINDOWS, timingOf } from './timing';
import type { CorrectNoteJudged, JudgeEvent, NoteEvent, PieceCompleted, WrongNoteJudged } from './types';

const on = (midi: number, timeMs: number): NoteEvent => ({ kind: 'on', midi, velocity: 80, timeMs, source: 'test' });
const off = (midi: number, timeMs: number): NoteEvent => ({ kind: 'off', midi, velocity: 0, timeMs, source: 'test' });
const rights = (events: JudgeEvent[]) => events.filter((e): e is CorrectNoteJudged => e.type === 'NoteJudged' && e.verdict === 'correct');
const wrongs = (events: JudgeEvent[]) => events.filter((e): e is WrongNoteJudged => e.type === 'NoteJudged' && e.verdict === 'wrong');
const piece = (events: JudgeEvent[]) => events.find((e): e is PieceCompleted => e.type === 'PieceCompleted');

// eighths at 120 bpm: 250 ms apart, so each window is cut to 125 ms either side (shorter than the 150 ms on-time band)
const EIGHTH = 240;
const GAP = 250;
const eighths = chartWith([60, 62, 64, 65, 67, 69, 71, 72].map((midi, i) => ({ tick: i * EIGHTH, dur: EIGHTH, midi })));

describe('timingOf scaled to the cut window', () => {
  it('core_01.AC2 a full window keeps the old scores', () => {
    const w = DEFAULT_TEMPO_WINDOWS;
    for (const ms of [0, 60, 100, 150, 200, 300, 400, 500, -250]) expect(timingOf(ms, w, w.windowMs)).toEqual(timingOf(ms, w));
  });

  it('core_01.AC2 at speed a press at the edge of its cut window scores 0, not 100', () => {
    const side = GAP / 2;
    expect(timingOf(side - 1, DEFAULT_TEMPO_WINDOWS, side).score).toBeLessThan(5);
    expect(timingOf(side, DEFAULT_TEMPO_WINDOWS, side)).toMatchObject({ verdict: 'late', score: 0 });
    expect(timingOf(-side, DEFAULT_TEMPO_WINDOWS, side)).toMatchObject({ verdict: 'early', score: 0 });
    // dead on is still perfect, and the scores fall as the press moves away
    expect(timingOf(0, DEFAULT_TEMPO_WINDOWS, side).score).toBe(100);
    const scores = [0, 20, 40, 60, 80, 100, 120].map((ms) => timingOf(ms, DEFAULT_TEMPO_WINDOWS, side).score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(scores.filter((score) => score < 100)).toHaveLength(3);
  });

  it('core_01.AC2 the bands keep their size in ms while they fit: a quarter at 120 bpm keeps the full perfect and on-time bands', () => {
    expect(timingOf(60, DEFAULT_TEMPO_WINDOWS, 250)).toMatchObject({ verdict: 'on-time', score: 100 });
    expect(timingOf(150, DEFAULT_TEMPO_WINDOWS, 250).verdict).toBe('on-time');
    expect(timingOf(15, DEFAULT_TEMPO_WINDOWS, 40).score).toBe(100);
  });

  it('core_01.AC2 eighths played 100 ms late at 120 bpm score low, not 100', () => {
    const transport = new Transport(eighths, { countInBars: 0 });
    const mode = new TempoMode(eighths, transport, { gradeHold: false, start: 'firstNote' });
    mode.handle(on(60, 1000));
    const late = rights(mode.handle(on(62, 1000 + GAP + 100)));
    expect(late[0]!.timing).toMatchObject({ verdict: 'late' });
    expect(late[0]!.timing!.score).toBeLessThan(40);
  });
});

describe('a right key a moment before its window (Tempo mode)', () => {
  // the first two eighths, the second pressed `ms` before its time; its window opens 125 ms before
  const second = (ms: number, notes = eighths, more: NoteEvent[] = []) => {
    const transport = new Transport(notes, { tempoPercent: 100, countInBars: 0 });
    transport.start(0);
    const judge = new TempoMode(notes, transport);
    const midi = notes.notes[1]!.midi;
    const events = [on(notes.notes[0]!.midi, 0), off(notes.notes[0]!.midi, 60), ...more, on(midi, GAP - ms), off(midi, 2 * GAP - ms)].flatMap((e) => [...judge.advance(e.timeMs), ...judge.handle(e)]);
    return [...events, ...judge.advance(2 * GAP)].filter((e) => (e.type === 'NoteJudged' || e.type === 'NoteMissed') && e.stepIndex === 1);
  };

  it('core_01.AC17 is its note played early when the step before is done, not a missed one', () => {
    for (const ms of [126, 150, 164]) expect(second(ms)).toMatchObject([{ type: 'NoteJudged', verdict: 'correct', timing: { verdict: 'early', score: 0 } }]);
  });

  it('core_01.AC17 is no note when it comes sooner still, or may be the key of the step before struck again', () => {
    expect(second(170)).toMatchObject([{ type: 'NoteMissed' }]);
    const repeated = chartWith([60, 60, 64].map((midi, i) => ({ tick: i * EIGHTH, dur: EIGHTH, midi })));
    expect(second(150, repeated)).toMatchObject([{ type: 'NoteMissed' }]);
  });

  it('core_01.AC17 is no note when it may be a grace note before the step or a key of the ornament still running', () => {
    const notes = [{ tick: 0, dur: EIGHTH, midi: 60 }, { tick: EIGHTH, dur: EIGHTH, midi: 62, track: 'lh' }, { tick: EIGHTH, dur: EIGHTH, midi: 65 }];
    const taken = (chart: typeof eighths) => rights(second(150, chart)).length;
    expect(taken(chartWith(notes))).toBe(1);
    expect(taken(chartWith(notes, { graces: [graceAt(EIGHTH, 62)] }))).toBe(0);
    expect(taken(chartWith(notes, { ornaments: [{ track: 'rh', voice: 1, tick: 0, kind: 'trill', upper: graceAt(0, 62).pitch }] }))).toBe(0);
  });
});

describe('a chord struck a moment before its window (core_01.AC17)', () => {
  // C and E, then F and C, in eighths; the second chord's window opens 125 ms before its time
  const chords = chartWith([[60, 64], [60, 65]].flatMap((keys, i) => keys.map((midi) => ({ tick: i * EIGHTH, dur: EIGHTH, midi }))));
  /** What is judged after the first chord, which is let go at `up`, when `keys` come 2 ms apart from 140 ms before the second. */
  const early = (keys: readonly number[], up: number) => {
    const transport = new Transport(chords, { tempoPercent: 100, countInBars: 0 });
    transport.start(0);
    const judge = new TempoMode(chords, transport);
    const played = [on(60, 0), on(64, 0), off(60, up), off(64, up), ...keys.map((midi, i) => on(midi, GAP - 140 + 2 * i))].sort((a, b) => a.timeMs - b.timeMs);
    return [...played.flatMap((e) => [...judge.advance(e.timeMs), ...judge.handle(e)]), ...judge.advance(4 * GAP)]
      .filter((e) => e.type === 'NoteMissed' || (e.type === 'NoteJudged' && (e.stepIndex === 1 || e.verdict === 'wrong')));
  };

  it('core_01.AC17 a wrong key right after a right key of the chord is a wrong note of that chord, whether the chord before is let go or not', () => {
    for (const up of [60, GAP - 139]) expect(early([65, 62], up)).toMatchObject([
      { type: 'NoteJudged', verdict: 'correct', midi: 65, stepIndex: 1 }, { type: 'NoteJudged', verdict: 'wrong', midi: 62, stepIndex: 1 }, { type: 'NoteMissed', stepIndex: 1 },
    ]);
  });

  it('core_01.AC17 a key the chord shares with the one before counts once another key of the chord came', () => {
    expect(early([65, 60], 60)).toMatchObject([{ verdict: 'correct', midi: 65 }, { verdict: 'correct', midi: 60, timing: { verdict: 'early', score: 0 } }]);
  });

  it('core_01.AC17 a key of the chord before alone, struck again, stays no note', () => {
    expect(early([65, 64], 60)).toMatchObject([{ verdict: 'correct', midi: 65 }, { type: 'NoteMissed' }]);
  });
});

describe('the following clock: a chord begun before its window', () => {
  it('core_01.AC17 leaves a grace alone that comes after the other hand, sooner than a grace reaches', () => {
    // quarters at 80% of 120 bpm; the second step is C3 and F4 with the grace E4, whose keys come 350 ms early
    const notes = chartWith([{ tick: 0, dur: 480, midi: 60 }, { tick: 480, dur: 480, midi: 48, track: 'lh' }, { tick: 480, dur: 480, midi: 65 }], { graces: [graceAt(480, 64)] });
    const transport = new Transport(notes, { tempoPercent: 80, countInBars: 0 });
    transport.start(0);
    const judge = new TempoMode(notes, transport, { follow: DEFAULT_FOLLOW_RULES });
    const events = [on(60, 0), off(60, 100), on(48, 270), on(64, 275), on(65, 310)].flatMap((e) => [...judge.advance(e.timeMs), ...judge.handle(e)]);
    expect(events.filter((e) => e.type === 'NoteJudged')).toMatchObject([{ midi: 60 }, { midi: 48, verdict: 'correct' }, { midi: 65, verdict: 'correct', firstTry: true }]);
  });
});

describe('the following clock: a waited note is late', () => {
  it('core_01.AC12 a note waited for at speed is never on time and scores 0', () => {
    const transport = new Transport(eighths, { countInBars: 0 });
    const mode = new TempoMode(eighths, transport, { gradeHold: false, start: 'firstNote', follow: DEFAULT_FOLLOW_RULES });
    mode.handle(on(60, 1000));
    for (const t of [1200, 1500, 2000, 3000]) mode.advance(t);
    const waited = rights(mode.handle(on(62, 3100)));
    expect(waited).toHaveLength(1);
    expect(waited[0]!.timing).toMatchObject({ verdict: 'late', score: 0 });
  });

  it('core_01.AC12 a note pressed in its window after no wait keeps its own timing', () => {
    const transport = new Transport(eighths, { countInBars: 0 });
    const mode = new TempoMode(eighths, transport, { gradeHold: false, start: 'firstNote', follow: DEFAULT_FOLLOW_RULES });
    mode.handle(on(60, 1000));
    expect(rights(mode.handle(on(62, 1000 + GAP)))[0]!.timing).toMatchObject({ verdict: 'on-time', score: 100 });
  });
});

describe('a stray key with a right chord (Tempo mode)', () => {
  // a C major triad on beat 1, then E on beat 3, at 120 bpm
  const triad = chartWith([
    { tick: 0, dur: 960, midi: 60 }, { tick: 0, dur: 960, midi: 64 }, { tick: 0, dur: 960, midi: 67 },
    { tick: 960, dur: 960, midi: 64 },
  ]);

  function play(stray: number, strayMs: number, releaseMs = 1950) {
    const transport = new Transport(triad, { countInBars: 0 });
    const mode = new TempoMode(triad, transport, { start: 'firstNote' });
    const chord = [60, 64, 67].map((midi, i) => ({ ms: 1000 + 5 * i, event: on(midi, 1000 + 5 * i) }));
    const rest = [{ ms: strayMs, event: on(stray, strayMs) }, { ms: strayMs + 40, event: off(stray, strayMs + 40) }];
    const lets = [60, 64, 67].map((midi) => ({ ms: releaseMs, event: off(midi, releaseMs) }));
    const events = [...chord, ...rest, ...lets].sort((a, b) => a.ms - b.ms).flatMap(({ event }) => mode.handle(event));
    events.push(...mode.handle(on(64, 2000)), ...mode.handle(off(64, 3000)), ...mode.advance(4000));
    return events;
  }

  it('core_01.AC2 a neighbour key pressed just after the chord is a wrong note of the chord', () => {
    const events = play(65, 1015);
    const wrong = wrongs(events);
    expect(wrong).toHaveLength(1);
    expect(wrong[0]).toMatchObject({ stepIndex: 0, midi: 65 });
    expect(piece(events)!.result.mistakes).toBe(1);
  });

  it('core_01.AC2 a key of the chord pressed again is no mistake', () => {
    expect(wrongs(play(64, 1100))).toEqual([]);
  });

  it('core_01.AC2 a key pressed once the chord is let go, before the next window, is no note', () => {
    // the chord is let go at 1400; the next note's window opens 400 ms before 2000
    expect(wrongs(play(65, 1500, 1400))).toEqual([]);
  });

  it('core_01.AC2 a neighbour key while the chord is still held is a wrong note of the chord', () => {
    expect(wrongs(play(65, 1300))).toMatchObject([{ stepIndex: 0, midi: 65 }]);
  });
});

describe('tied notes after a chord with a missed key (Tempo mode)', () => {
  it('core_01.AC2 a tied note goes with the key it is tied from: right when pressed, missed when not', () => {
    const tied = chartWith([
      { tick: 0, dur: 1920, midi: 60, tieNext: true }, { tick: 0, dur: 1920, midi: 64, tieNext: true },
      { tick: 1920, dur: 480, midi: 60 }, { tick: 1920, dur: 480, midi: 64 }, { tick: 2400, dur: 480, midi: 62 },
    ]);
    const transport = new Transport(tied, { countInBars: 0 });
    const mode = new TempoMode(tied, transport, { gradeHold: false });
    mode.handle(on(0, 1000)); // starts the clock: the chord falls at 1000
    mode.handle(on(60, 1000));
    mode.advance(1500); // E is never pressed: its window runs out
    expect(mode.getState().noteProgress.slice(0, 4)).toEqual(['correct', 'missed', 'correct', 'missed']);
  });
});

describe('a fast note whose key the turn before it uses too', () => {
  // a dotted eighth D with a turn over triplets, then a sixteenth on the turn's upper key E: its window opens 21 ms before it
  const base = chartWith([{ tick: 0, dur: 480, midi: 72 }, { tick: 480, dur: 360, midi: 86 }, { tick: 840, dur: 120, midi: 88 }, { tick: 960, dur: 480, midi: 84 },
    ...[480, 640, 800].map((tick, i) => ({ tick, dur: 160, midi: 55 + 4 * i, track: 'lh' }))], { tempoMap: [{ tick: 0, bpm: 120 }] });
  const key = (midi: number, step: 'E' | 'C') => ({ midi, spelling: { step, alter: 0, octave: 6 } });
  const turned = { ...base, ornaments: [{ track: base.notes.find((n) => n.midi === 86)!.track, voice: 1, tick: 480, kind: 'turn' as const, upper: key(88, 'E'), lower: key(84, 'C') }] };
  const play = (keys: readonly (readonly [midi: number, timeMs: number])[]) => {
    const transport = new Transport(turned, { countInBars: 0 });
    transport.start(0);
    const mode = new TempoMode(turned, transport, { gradeHold: false });
    return [...keys.flatMap(([midi, at]) => [...mode.advance(at), ...mode.handle(on(midi, at))]), ...mode.advance(9000)];
  };
  const PLAIN = [[72, 0], [86, 500], [55, 500], [59, 667], [63, 833]] as const;

  it('core_01.AC17 counts as that note, early, when it comes a little before its window and nothing follows on its key', () => {
    const events = play([...PLAIN, [88, 845], [84, 1000]]);
    expect(events.filter((e) => e.type === 'NoteMissed')).toEqual([]);
    expect(rights(events).find((e) => e.midi === 88)!.intervalErrorMs).toBeCloseTo(-30, 0);
  });

  it('core_01.AC17 stays the turn when the note itself is played after it, and is judged by its own press then', () => {
    const events = play([...PLAIN, [88, 816], [86, 860], [88, 900], [84, 1000]]);
    expect(events.filter((e) => e.type === 'NoteMissed' || (e.type === 'NoteJudged' && e.verdict === 'wrong'))).toEqual([]);
    expect(rights(events).filter((e) => e.midi === 88).map((e) => Math.round(e.intervalErrorMs ?? NaN))).toEqual([25]);
  });

  it('core_01.AC17 is held only until the key went up, where it was let go before it counted', () => {
    const held = (upAt: number) => {
      const transport = new Transport(turned, { countInBars: 0 });
      transport.start(0);
      const mode = new TempoMode(turned, transport);
      const keys = [...PLAIN.flatMap(([midi, at]) => [on(midi, at), off(midi, at + 40)]), on(88, 845), off(88, upAt), on(84, 1000)].sort((a, b) => a.timeMs - b.timeMs);
      for (const e of keys) { mode.advance(e.timeMs); mode.handle(e); }
      mode.advance(9000);
      return mode.getState().timings![turned.notes.findIndex((n) => n.midi === 88)]!.hold;
    };
    expect(held(848)).toBeLessThan(100);
    expect(held(990)).toBe(100);
  });
});

describe('a hand ahead of the beat over uneven notes (core_01.AC17, core_09.AC113)', () => {
  // at 125 a tick is a millisecond
  const judged = (chart: ReturnType<typeof chartWith>, presses: readonly (readonly [midi: number, timeMs: number])[]) => {
    const transport = new Transport(chart, { countInBars: 0 });
    transport.start(0);
    const mode = new TempoMode(chart, transport, { gradeHold: false });
    for (const [midi, at] of presses) { mode.advance(at); mode.handle(on(midi, at)); }
    mode.advance(9000);
    return mode.getState().noteProgress;
  };
  const at125 = (notes: Parameters<typeof chartWith>[0]) => chartWith(notes, { tempoMap: [{ tick: 0, bpm: 125 }] });

  it('core_01.AC17 a fast note may come before the written time of the one before it, when that one was played early too', () => {
    const fast = at125([{ tick: 0, dur: 480, midi: 60 }, { tick: 480, dur: 40, midi: 62 }, { tick: 520, dur: 40, midi: 64 }, { tick: 560, dur: 400, midi: 65 }]);
    expect(judged(fast, [[60, 0], [62, 430], [64, 470], [65, 560]])).toEqual(['correct', 'correct', 'correct', 'correct']);
  });

  it('core_09.AC113 a fermata note missed for coming too early leaves the next press of its key to the next note', () => {
    const base = at125([{ tick: 0, dur: 120, midi: 60 }, { tick: 120, dur: 250, midi: 65 }, { tick: 370, dur: 480, midi: 65 }, { tick: 850, dur: 480, midi: 69 }]);
    const held = { ...base, notes: base.notes.map((n, i) => (i === 1 ? { ...n, articulations: ['fermata' as const] } : n)) };
    expect(judged(held, [[60, 0], [65, 10], [65, 255], [69, 735]])).toEqual(['correct', 'missed', 'correct', 'correct']);
  });
});
