// Covers core_09.AC113: a fermata is held in playback and stops the clock of Tempo mode until the student plays on.
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { fermataHolds, playbackLengthMs, playbackNotes, playedMs, type Chart } from '../chart';
import { playedTempoRatio } from '../progression/playXp';
import { judgedAgain } from '../learn/steadyOffset';
import { mulberry32 } from '../random';
import { clickTimeMs, Transport } from '../transport';
import { buildSteps } from './steps';
import { TempoMode } from './tempo';
import { DEFAULT_FOLLOW_RULES } from './timing';
import type { CorrectNoteJudged, JudgeEvent, NoteEvent, PieceCompleted } from './types';
import { WaitMode } from './wait';

const key = (kind: 'on' | 'off', midi: number, timeMs: number): NoteEvent => ({ kind, midi, velocity: kind === 'on' ? 80 : 0, timeMs, source: 'test' });
const rights = (events: readonly JudgeEvent[]) => events.filter((e): e is CorrectNoteJudged => e.type === 'NoteJudged' && e.verdict === 'correct');
const faults = (events: readonly JudgeEvent[]) => events.filter((e) => e.type === 'NoteMissed' || (e.type === 'NoteJudged' && e.verdict === 'wrong'));
const piece = (events: readonly JudgeEvent[]) => events.find((e): e is PieceCompleted => e.type === 'PieceCompleted');

const chart = chartFromAbc('C D E !fermata!F | G A B c |');
const BEAT = playedMs(chart, 480);
/** Where the note after the fermata would come with no hold. */
const UNHELD = 4 * BEAT;
const HOLD = fermataHolds(chart)[0]!.ms;

function strict(of: Chart = chart, options: ConstructorParameters<typeof TempoMode>[2] = {}) {
  const transport = new Transport(of, { countInBars: 0 });
  transport.start(0);
  return { transport, mode: new TempoMode(of, transport, options) };
}

/** The keys of `of`, each note after a fermata `extra(k)` ms later than unheld, and all after it with it. */
function keysHeld(of: Chart, extra: (k: number) => number, jitter: () => number = () => 0): NoteEvent[] {
  const holds = fermataHolds(of);
  const at = (tick: number) => playedMs(of, tick) + holds.reduce((sum, h, k) => (h.tick <= tick ? sum + extra(k) - h.ms : sum), 0);
  return buildSteps(of).flatMap((step) => step.noteIndices.flatMap((i) => {
    const n = of.notes[i]!, on = at(step.tick) + jitter();
    return [key('on', n.midi, on), key('off', n.midi, Math.max(on + 30, at(n.tick + n.dur) - 20))];
  })).sort((a, b) => a.timeMs - b.timeMs);
}

/** Plays `keys`, the judge told the time `frameMs` apart in between; ends `after` ms after the last one. */
function play(mode: TempoMode, keys: readonly NoteEvent[], frameMs: number, after = 6000): JudgeEvent[] {
  const out: JudgeEvent[] = [];
  let now = 0;
  for (const k of keys) {
    for (; now < k.timeMs; now += frameMs) out.push(...mode.advance(now));
    out.push(...mode.handle(k));
  }
  for (const end = now + after; now < end; now += frameMs) out.push(...mode.advance(now));
  return out;
}

describe('a fermata in playback (core_09.AC113)', () => {
  it('core_09.AC113 sounds as long again as written, and everything after it comes that much later', () => {
    const notes = playbackNotes(chart);
    expect(HOLD).toBeCloseTo(BEAT, 6);
    expect(notes[3]!.endMs - notes[3]!.startMs).toBeCloseTo(2 * BEAT, 6);
    expect(notes[4]!.startMs).toBeCloseTo(UNHELD + HOLD, 6);
    expect(notes[5]!.startMs - notes[4]!.startMs).toBeCloseTo(BEAT, 6);
  });

  it('core_09.AC113 a long note is held at most two seconds longer, also at the end of the piece', () => {
    const slow = chartFromAbc('!fermata!C4 |');
    expect(playbackLengthMs(slow)).toBeCloseTo(4 * BEAT + 2000, 6);
    expect(playbackLengthMs(slow, { tempoScale: 0.5 })).toBeCloseTo(2 * (4 * BEAT + 2000), 6);
  });

  it('core_09.AC113 fermatas in both hands, of different lengths, are one hold', () => {
    const both = { ...chart, tracks: [...chart.tracks, { ...chart.tracks[0]!, id: 'LH', hand: 'LH' as const }], notes: [...chart.notes, { ...chart.notes[3]!, tick: 960, dur: 960, midi: 48, track: 'LH' }].sort((a, b) => a.tick - b.tick) };
    expect(fermataHolds(both)).toEqual([{ tick: 1920, ms: 2 * BEAT }]);
  });
});

describe('a fermata on the clock of Tempo mode (core_09.AC113)', () => {
  it.each([['not at all', 0], ['a little', 0.3], ['as written', 1], ['twice as long', 2], ['ten seconds', 20]])('core_09.AC113 held %s: the next note is on time and the beat goes on from it', (_, share) => {
    const { mode, transport } = strict();
    const keys = keysHeld(chart, () => share * BEAT), events = play(mode, keys, 16);
    expect(faults(events)).toEqual([]);
    expect(rights(events).map((e) => e.timing!.score)).toEqual(Array(8).fill(100));
    expect(piece(events)!.result.timing!.score).toBe(100);
    expect(transport.timeOfTick(4 * 480)).toBeCloseTo(UNHELD + share * BEAT, 6);
  });

  it('core_09.AC113 a next note before the fermata\'s written end is early, and the beat goes on from that end', () => {
    const { mode, transport } = strict();
    play(mode, keysHeld(chart, () => 0).filter((k) => k.timeMs < UNHELD - 100), 16, 0);
    const [g] = rights(mode.handle(key('on', 67, UNHELD - 200)));
    expect(g!.timing!.errorMs).toBeCloseTo(-200, 6);
    expect(transport.timeOfTick(5 * 480)).toBeCloseTo(UNHELD + BEAT, 6);
  });

  it('core_09.AC113 the note under a fermata struck too late to count is not taken for the next one on the same key, so the notes after it stay right', () => {
    const same = chartFromAbc('C D E !fermata!F | F A B c |');
    // the fermata note comes past its window, held on; everything after it as late
    for (const late of [160, 170, BEAT / 2 + 20]) {
      const keys = buildSteps(same).flatMap((step) => step.noteIndices.flatMap((i) => {
        const n = same.notes[i]!, on = playedMs(same, step.tick) + late;
        return [key('on', n.midi, on), key('off', n.midi, playedMs(same, n.tick + n.dur) + late - 20)];
      }));
      const events = play(strict(same).mode, keys, 20);
      expect(rights(events).filter((e) => e.stepIndex >= 4).map((e) => [e.stepIndex, Math.round(e.intervalErrorMs ?? NaN)])).toEqual([[4, 0], [5, 0], [6, 0], [7, 0]]);
    }
  });

  it('core_09.AC113 the line stands before the next note while the fermata is held', () => {
    const { mode, transport } = strict();
    play(mode, keysHeld(chart, () => 0).filter((k) => k.kind === 'on' && k.timeMs < UNHELD - 1), 16, 0);
    mode.advance(UNHELD + HOLD / 2);
    expect(transport.tickAt(mode.standsAt(UNHELD + HOLD / 2))).toBe(4 * 480 - 1);
    mode.advance(UNHELD + 9000);
    expect(transport.tickAt(mode.standsAt(UNHELD + 9010))).toBe(4 * 480);
  });

  it('core_09.AC113 a wrong key after the hold is a wrong note, and the strict piece goes on; the held key struck again does not move it', () => {
    const { mode } = strict();
    play(mode, keysHeld(chart, () => 0).filter((k) => k.timeMs < UNHELD - 50), 16, 0);
    mode.handle(key('on', 65, UNHELD + 2000));
    mode.handle(key('off', 65, UNHELD + 2050));
    expect(mode.getState().stepIndex).toBe(4);
    expect(mode.advance(UNHELD + 5000).filter((e) => e.type === 'NoteMissed')).toEqual([]);
    mode.handle(key('on', 61, UNHELD + 5000));
    expect(mode.advance(UNHELD + 5000 + BEAT).filter((e) => e.type === 'NoteMissed')).toHaveLength(1);
    expect(rights(mode.handle(key('on', 69, UNHELD + 5000 + BEAT)))[0]!.timing!.score).toBe(100);
  });

  it('core_09.AC113 the following clock takes neither a wait nor a pace from the hold', () => {
    const { mode, transport } = strict(chart, { follow: DEFAULT_FOLLOW_RULES });
    const events = play(mode, keysHeld(chart, () => 7 * BEAT), 16);
    expect(rights(events).every((e) => e.timing!.verdict === 'on-time' && e.timing!.score === 100)).toBe(true);
    expect(transport.rate).toBeCloseTo(1, 6);
  });

  it('core_09.AC113 the last note under a fermata ends the piece once it is let go, held in full from its written length on', () => {
    const last = chartFromAbc('C D E F | !fermata!G4 |');
    const keys = keysHeld(last, () => 0).filter((k) => !(k.midi === 67 && k.kind === 'off'));
    const { mode } = strict(last), end = 8 * BEAT;
    const before = play(mode, keys, 16, end + 300 - 4 * BEAT);
    expect(piece(before)).toBeUndefined();
    const done = piece(mode.handle(key('off', 67, end + 600)))!;
    expect(done.result.timing).toMatchObject({ score: 100, holds: { full: 5, short: 0 } });
  });

  it('core_09.AC113 a last fermata let go before its written length is short', () => {
    const last = chartFromAbc('C D E F | !fermata!G4 |');
    const keys = keysHeld(last, () => 0).filter((k) => !(k.midi === 67 && k.kind === 'off'));
    const { mode } = strict(last);
    const events = [...play(mode, keys, 16, 0), ...mode.handle(key('off', 67, 6 * BEAT))];
    expect(piece(events)!.result.timing!.holds).toMatchObject({ short: 1 });
  });

  it('core_09.AC113 a section that goes round keeps its beat over a fermata at its end', () => {
    const last = chartFromAbc('C D E F | !fermata!G4 |');
    const transport = new Transport(last, { countInBars: 0, loops: true });
    transport.start(0);
    expect(transport.endMs).toBeCloseTo(8 * BEAT, 6);
  });

  it.each([['its upper key', 'E'], ['its own key', 'D'], ['another key', 'C']])('core_09.AC113 a trill goes on through the hold, and the next note, %s, is right when the student plays on', (_, next) => {
    const trill = chartFromAbc(`C D !fermata!!trill!D2 | ${next} F G A |`), nextMidi = trill.notes[3]!.midi;
    const { mode } = strict(trill), keys: NoteEvent[] = [key('on', 60, 0), key('off', 60, BEAT - 30), key('on', 62, BEAT), key('off', 62, 2 * BEAT - 30)];
    // six beats of trill over the two written, ending on its own key
    const step = 150, count = 2 * Math.floor((6 * BEAT) / step / 2) + 1;
    for (let k = 0; k < count; k++) keys.push(key('on', k % 2 === 0 ? 62 : 64, 2 * BEAT + k * step), key('off', k % 2 === 0 ? 62 : 64, 2 * BEAT + k * step + 100));
    const onMs = 2 * BEAT + (count - 1) * step + 700;
    [nextMidi, 65, 67, 69].forEach((midi, k) => keys.push(key('on', midi, onMs + k * BEAT), key('off', midi, onMs + (k + 1) * BEAT - 30)));
    const events = play(mode, keys, 16);
    expect(faults(events)).toEqual([]);
    expect(rights(events).map((e) => e.timing!.score)).toEqual(Array(7).fill(100));
  });

  it('core_09.AC113 a trill that runs straight into the next note, on its upper key, gives that note at its own press', () => {
    const trill = chartFromAbc('C D !fermata!!trill!D2 | E F G A |');
    const { mode } = strict(trill), ons: [number, number][] = [[60, 0], [62, BEAT], [62, 2 * BEAT], [64, 2 * BEAT + 150], [62, 2 * BEAT + 300]];
    for (let t = 450; t <= 3 * BEAT; t += 300) ons.push([64, 2 * BEAT + t], [62, 2 * BEAT + t + 150]);
    const onMs = ons.at(-1)![1] + 200;
    [64, 65, 67, 69].forEach((midi, k) => ons.push([midi, onMs + k * BEAT]));
    const events = play(mode, ons.flatMap(([midi, at]) => [key('on', midi, at), key('off', midi, at + 100)]), 16);
    expect(faults(events)).toEqual([]);
    expect(rights(events).slice(3).map((e) => e.timeMs)).toEqual([0, 1, 2, 3].map((k) => onMs + k * BEAT));
  });

  it('core_09.AC113 a rest after the fermata is waited out with it, and a grace before the next note is no wrong key', () => {
    const rest = chartFromAbc('C D !fermata!E z | {A}G A B c |');
    const { mode } = strict(rest);
    play(mode, keysHeld(rest, () => 0).filter((k) => k.timeMs < 3.5 * BEAT), 16, 0);
    expect(faults(mode.advance(20 * BEAT))).toEqual([]);
    expect(mode.handle(key('on', 69, 20 * BEAT + 1))).toEqual([]);
    expect(rights(mode.handle(key('on', 67, 20 * BEAT + 90)))[0]!.timing!.score).toBe(100);
    expect(rights(mode.handle(key('on', 69, 21 * BEAT + 90)))[0]!.timing!.score).toBe(100);
  });

  it('core_09.AC113 people who hold it each their own way, hands a little apart, are never marked down for the hold', () => {
    const tunes = ['C D E !fermata!F | G A B c |', '!fermata!C2 D E | !fermata!F2 z G | A B !fermata!c2 |', 'C/2D/2E/2F/2 !fermata![EG]2 | [CE] D/2E/2 !fermata!F G |'].map((abc) => chartFromAbc(abc));
    const findings: string[] = [];
    let runs = 0;
    for (const [t, tune] of tunes.entries()) for (const follow of [false, true]) for (const frameMs of [16, 200, 700]) for (let seed = 1; seed <= 25; seed++) {
      const random = mulberry32(seed), share = [0, 0.2, 0.7, 1, 1.6, 4, 12];
      const held = fermataHolds(tune).map(() => share[Math.floor(random() * share.length)]! * BEAT);
      const { mode } = strict(tune, follow ? { follow: DEFAULT_FOLLOW_RULES } : {});
      const events = play(mode, keysHeld(tune, (k) => held[k]!, () => (random() * 2 - 1) * 25), frameMs);
      runs++;
      if (faults(events).length > 0 || !piece(events) || rights(events).some((e) => e.timing!.verdict !== 'on-time')) findings.push(`tune ${t}, ${follow ? 'following' : 'strict'}, frames ${frameMs}, person ${seed}`);
    }
    expect(runs).toBe(450);
    expect(findings).toEqual([]);
  });
});

it('core_09.AC113 a play with nobody to wait for holds a fermata for its written time, click and all', () => {
  const alone = new Transport(chart, { countInBars: 0 });
  alone.start(0);
  expect(alone.waitsAt).toBeNull();
  expect(alone.metronome()!.beats).toBeUndefined();
  expect(clickTimeMs(alone.metronome()!, 4)).toBeCloseTo(UNHELD + HOLD, 6);
});

describe('the click at a fermata (core_09.AC113)', () => {
  it('core_09.AC113 clicks through the written note, is silent while it is held, and joins again a beat after the student plays on', () => {
    const { mode, transport } = strict();
    expect(transport.metronome()).toMatchObject({ beats: 4 });
    play(mode, keysHeld(chart, () => 0).filter((k) => k.timeMs < UNHELD - 50), 16, 0);
    expect(transport.metronomeFrom(UNHELD + 100)).toMatchObject({ beats: 0 });
    const over = transport.holdsOver, pressMs = UNHELD + 3.3 * BEAT;
    mode.handle(key('on', 67, pressMs));
    expect(transport.holdsOver).toBe(over + 1);
    const again = transport.clickAgain(pressMs + 10)!;
    expect(again).toMatchObject({ firstBeat: 5 });
    expect(again.beats).toBeUndefined();
    expect(again.startAtMs).toBeCloseTo(pressMs + BEAT, 6);
    expect(clickTimeMs(again, 6)).toBeCloseTo(pressMs + 2 * BEAT, 6);
  });

  it('core_09.AC113 a key of the run counts from the first beat with the hold left out', () => {
    const { mode, transport } = strict();
    play(mode, keysHeld(chart, () => 5 * BEAT), 16);
    expect(transport.writtenMsAt(2 * BEAT)).toBeCloseTo(2 * BEAT, 6);
    expect(transport.writtenMsAt(UNHELD + 6 * BEAT)).toBeCloseTo(UNHELD + BEAT, 6);
  });
});

describe('a held fermata in the numbers (core_09.AC113)', () => {
  it('core_09.AC113 a Performance run judged again tells its keys on the written clock', () => {
    const { presses, run } = judgedAgain({ chart, percent: 100, keys: keysHeld(chart, () => 5 * BEAT) });
    presses.forEach((p, k) => expect(p.ms).toBeCloseTo(k * BEAT, 6));
    expect(run).toMatchObject({ slips: 0, ended: true });
  });

  it('core_09.AC113 Wait mode measures no gap over it, and the pace of a play is not slower for it', () => {
    const wait = new WaitMode(chart), keys = keysHeld(chart, () => 9 * BEAT), events = keys.flatMap((k) => wait.handle(k));
    expect(rights(events)[4]!.intervalErrorMs).toBeNull();
    const onsets = rights(events).map((e) => ({ tick: chart.notes[e.noteIndex]!.tick, ms: e.timeMs }));
    expect(playedTempoRatio(chart, onsets)).toBeCloseTo(1, 6);
  });
});
