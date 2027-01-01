import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { TempoMode, WaitMode, type JudgeEvent, type NoteEvent } from '../judge';
import { Transport } from '../transport';
import { keyFor, keyPlanOf, noteOfKey, octavesOff, octavesTo, onPianoKeys, PIANO_KEYS, plannedKey, StandInMode } from './standIn';

const SHORT = { low: 48, high: 72 };
const on = (midi: number, timeMs = 0): NoteEvent => ({ kind: 'on', midi, velocity: 80, timeMs, source: 'test' });
const off = (midi: number, timeMs = 0): NoteEvent => ({ kind: 'off', midi, velocity: 0, timeMs, source: 'test' });
const verdicts = (events: JudgeEvent[]) => events.flatMap((e) => (e.type === 'NoteJudged' ? [`${e.verdict} ${e.midi}`] : []));

describe('ft_1_89.AC12 notes asked as written', () => {
  it('each say how many octaves away their key is', () => {
    expect(octavesTo([43, 55, 60, 71, 72], { low: 60, high: 71 })).toEqual([2, 1, 0, 0, -1]);
    expect(octavesTo([43, 60], null)).toEqual([0, 0]);
  });
});

describe('ft_1_89.AC9 a note the piano has no key for', () => {
  it('ft_1_89.AC9 is played on the same letter in the nearest octave there is', () => {
    expect([48, 60, 72].map((m) => keyFor(m, SHORT))).toEqual([48, 60, 72]);
    expect([47, 36, 35].map((m) => keyFor(m, SHORT))).toEqual([59, 48, 59]);
    expect([73, 84, 86].map((m) => keyFor(m, SHORT))).toEqual([61, 72, 62]);
  });

  it('ft_1_89.AC9 is what its key gives in a trainer while it is asked, and is marked with the octaves to its key', () => {
    expect([noteOfKey(72, 84, SHORT), noteOfKey(71, 84, SHORT), noteOfKey(72, 72, SHORT)]).toEqual([84, 71, 72]);
    const chart = chartWith([{ tick: 0, dur: 480, midi: 60 }, { tick: 480, dur: 480, midi: 36 }]);
    expect(octavesOff(chart, keyPlanOf(chart, { low: 48, high: 71 }))).toEqual([0, 1]);
    expect(octavesOff(chart, keyPlanOf(chart, { low: 36, high: 96 }))).toEqual([]);
  });

  it('ft_1_89.AC9 changes nothing on a piano not set up, one with all the keys, or a broken record', () => {
    const chart = chartWith([{ tick: 0, dur: 480, midi: 84 }]);
    const mode = new WaitMode(chart);
    expect(PIANO_KEYS.now).toBeNull();
    expect(keyFor(20)).toBe(20);
    expect(onPianoKeys(chart, mode)).toBe(mode);
    expect(onPianoKeys(chart, mode, keyPlanOf(chart, { low: 36, high: 96 }))).toBe(mode);
    expect(keyFor(84, { low: 60, high: 61 })).toBe(84);
  });

  it('ft_1_89.AC9 is judged right in Wait mode by its stand-in key, reported as written, and a wrong key stays wrong', () => {
    const chart = chartWith([{ tick: 0, dur: 480, midi: 72 }, { tick: 480, dur: 480, midi: 84 }, { tick: 960, dur: 480, midi: 48 }]);
    const mode = onPianoKeys(chart, new WaitMode(chart), keyPlanOf(chart, SHORT));
    expect(onPianoKeys(chart, mode, keyPlanOf(chart, SHORT))).toBe(mode);
    const events = [on(72), off(72, 100), on(71, 500), off(71, 600), on(72, 900), off(72, 1000), on(48, 1400), off(48, 1500)].flatMap((e) => mode.handle(e));
    expect(verdicts(events)).toEqual(['correct 72', 'wrong 71', 'correct 84', 'correct 48']);
    expect(mode.getState()).toMatchObject({ done: true, heldKeys: [] });
  });

  it('ft_1_89.AC9 a piece that fits an octave away moves there whole, so two hands an octave apart keep their own keys', () => {
    const chart = chartWith([{ tick: 0, dur: 480, midi: 74 }, { tick: 0, dur: 480, midi: 62, track: 'lh' }, { tick: 480, dur: 480, midi: 72 }, { tick: 0, dur: 480, midi: 96, track: 'bk' }]);
    const plan = keyPlanOf(chart, SHORT);
    expect(plan?.move).toBe(-12);
    expect([74, 62].map((m) => plannedKey(m, plan))).toEqual([62, 50]);
    const mode = onPianoKeys(chart, new WaitMode(chart), plan);
    // a wrong key is told where the piece is written; an octave button gives the written key itself
    const events = [on(62), off(62, 50), on(52, 300), off(52, 400), on(50, 800), off(50, 900), on(84, 1300), off(84, 1400), on(60, 1500), off(60, 1600)].flatMap((e) => mode.handle(e));
    expect(verdicts(events)).toEqual(['correct 74', 'wrong 64', 'correct 62', 'wrong 84', 'correct 72']);
  });

  it('ft_1_89.AC9 on the key of another note of its chord is one press for both, and the key itself is taken too', () => {
    const chart = chartWith([{ tick: 0, dur: 480, midi: 36, track: 'lh' }, { tick: 0, dur: 480, midi: 48, track: 'lh' }, { tick: 0, dur: 480, midi: 64 }, { tick: 480, dur: 480, midi: 84 }]);
    const mode = onPianoKeys(chart, new WaitMode(chart), keyPlanOf(chart, SHORT));
    // pressed again while the right hand is awaited: a repeat, never wrong; an octave button gives the written key itself
    const events = [on(48), off(48, 50), on(48, 400), off(48, 450), on(64, 500), off(64, 600), on(84, 1000), off(84, 1100)].flatMap((e) => mode.handle(e));
    expect(verdicts(events)).toEqual(['correct 36', 'correct 48', 'correct 64', 'correct 84']);
  });

  it('ft_1_89.AC9 in Tempo mode starts on the first note, keeps its time and is held until its key is let go', () => {
    const chart = chartWith([{ tick: 0, dur: 480, midi: 84 }, { tick: 480, dur: 480, midi: 86 }, { tick: 960, dur: 480, midi: 48 }]);
    const mode = onPianoKeys(chart, new TempoMode(chart, new Transport(chart), { start: 'firstNote' }), keyPlanOf(chart, SHORT));
    const events = [on(72, 1000), off(72, 1480), on(62, 1500), off(62, 1990)].flatMap((e) => mode.handle(e)).concat(mode.advance!(1990));
    expect(verdicts(events)).toEqual(['correct 84', 'correct 86']);
    expect(mode.getState().timings?.map((t) => t?.hold).slice(0, 2)).toEqual([100, 100]);
  });

  /** 84 on the key 72, then notes that keep the piece from moving whole. */
  const HIGH = { tick: 0, dur: 480, midi: 84 }, LOW = { tick: 960, dur: 480, midi: 48 };
  const both = (chart: ReturnType<typeof chartWith>) => [
    onPianoKeys(chart, new WaitMode(chart), keyPlanOf(chart, SHORT)),
    onPianoKeys(chart, new TempoMode(chart, new Transport(chart), { start: 'firstNote' }), keyPlanOf(chart, SHORT)),
  ];

  it('ft_1_89.AC9 a stand-in key that bounces is one press, though the next note has another key', () => {
    for (const mode of both(chartWith([HIGH, { tick: 480, dur: 480, midi: 60 }, LOW]))) {
      const events = [on(72, 1000), off(72, 1010), on(72, 1025), off(72, 1400)].flatMap((e) => mode.handle(e));
      expect(verdicts(events)).toEqual(['correct 84']);
    }
  });

  it('ft_1_89.AC9 a slower bounce is one press also where the next note lies on the same key, and a real repeat is two', () => {
    for (const [first, second] of [[84, 72], [72, 84]] as const) {
      for (const mode of both(chartWith([{ ...HIGH, midi: first }, { tick: 480, dur: 480, midi: second }, LOW]))) {
        const events = [on(72, 1000), off(72, 1030), on(72, 1040), off(72, 1400)].flatMap((e) => mode.handle(e));
        expect(verdicts(events)).toEqual([`correct ${first}`]);
        expect(verdicts(mode.handle(on(72, 1500)))).toEqual([`correct ${second}`]);
      }
    }
  });

  it('ft_1_89.AC9 notes written close together on one key are played as fast as they stand', () => {
    // 100 ms apart as written: a press 50 ms after the last is the next note, one 30 ms after it a bounce
    for (const [gap, right] of [[50, ['correct 84', 'correct 72']], [30, ['correct 84']]] as const) {
      const chart = chartWith([{ ...HIGH, dur: 96 }, { tick: 96, dur: 96, midi: 72 }, LOW], { tempoMap: [{ tick: 0, bpm: 120 }] });
      const mode = both(chart)[0]!;
      expect(verdicts([on(72, 1000), off(72, 1010), on(72, 1000 + gap)].flatMap((e) => mode.handle(e)))).toEqual(right);
    }
  });

  it('ft_1_89.AC9 a right note repeated fast on one key is heard after the first one\'s bounce', () => {
    // 69 ms apart as written: the bounce comes 15 ms after the first press, the next note 42 ms after it
    const chart = chartWith([{ ...HIGH, dur: 60 }, { tick: 60, dur: 60, midi: 72 }, LOW], { tempoMap: [{ tick: 0, bpm: 108 }] });
    for (const mode of both(chart)) {
      expect(verdicts([on(72, 1000), off(72, 1014), on(72, 1015), off(72, 1037), on(72, 1042)].flatMap((e) => mode.handle(e)))).toEqual(['correct 84', 'correct 72']);
    }
  });

  it('ft_1_89.AC9 a note tied over is not asked again on its stand-in key', () => {
    const chart = chartWith([{ ...HIGH, tieNext: true }, { tick: 480, dur: 480, midi: 84 }, { tick: 480, dur: 480, midi: 72, track: 'lh' }, LOW]);
    for (const mode of both(chart)) {
      const events = [on(72, 1000), off(72, 1400), on(72, 1500), off(72, 1900)].flatMap((e) => mode.handle(e));
      expect(verdicts(events)).toEqual(['correct 84', 'correct 72']);
    }
    expect(octavesOff(chart, keyPlanOf(chart, SHORT))).toEqual([-1, 0, 0, 0]);
    expect(octavesOff(chart, keyPlanOf(chart, SHORT), ['rh'])).toEqual([0, 0, 0, 0]);
  });

  it('ft_1_89.AC9 in Tempo mode a key that comes before the next picture is taken for the step its time is in', () => {
    const chart = chartWith([{ tick: 0, dur: 480, midi: 60 }, { tick: 480, dur: 480, midi: 62 }, { tick: 960, dur: 480, midi: 84 }, { tick: 1440, dur: 480, midi: 48 }]);
    const mode = both(chart)[1]!;
    // the second note is let go by; no `advance` comes between it and the third
    const events = [on(60, 1000), off(60, 1400), on(72, 2000)].flatMap((e) => mode.handle(e));
    expect(events.flatMap((e) => (e.type === 'NoteMissed' ? [e.midi] : []))).toEqual([62]);
    expect(verdicts(events)).toEqual(['correct 60', 'correct 84']);
    expect(mode).toBeInstanceOf(StandInMode);
    expect((mode as StandInMode).presses).toEqual([{ midi: 60, timeMs: 1000 }, { midi: 84, timeMs: 2000 }]);
  });

  it('ft_1_89.AC9 a part of a piece lies where the whole does, and never where its own notes have no key', () => {
    const part = chartWith([{ tick: 0, dur: 480, midi: 74 }]), whole = chartWith([{ tick: 0, dur: 480, midi: 74 }, LOW]);
    expect(keyPlanOf(part, SHORT)?.move).toBe(-12);
    expect(keyPlanOf(part, SHORT, whole)?.move).toBe(0);
    expect(keyPlanOf(chartWith([LOW]), SHORT, part)?.move).toBe(0);
  });
});
