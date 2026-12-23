// Covers core_01.AC15: a key pressed in time but delivered after a slow picture is judged at its own time.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../helpers/charts';
import { DEFAULT_FOLLOW_RULES, TempoMode, type JudgeEvent, type NoteEvent } from '../../src/core/judge';
import { Transport } from '../../src/core/transport';
import { KeysArrived } from '../../src/io/audio/KeysArrived';
import { PracticeController } from '../../src/game/practice/PracticeController';

const BEAT = 500;
const MIDIS = [60, 62, 64, 65, 67, 69, 71, 72];
/** 4/4 at 120 bpm: a quarter is 500 ms, its window 250 ms either side. */
const melody = chartWith(MIDIS.map((midi, i) => ({ tick: i * 480, dur: 480, midi })));

type Told = (arrived: KeysArrived, nowMs: number) => number;
const atArrival: Told = (arrived) => arrived.untilDomMs();
const atPicture: Told = (_, nowMs) => nowMs;

/**
 * A page that draws a picture every `pictureMs` and is busy all the while: a key pressed meanwhile waits, and `starved`
 * lets the browser draw one more picture before the waiting keys get their turn. Each key of `presses` carries its own
 * time and joins the queue `deliveryMs` after it.
 */
function play(options: { pictureMs: number; starved?: boolean; follow?: boolean; told?: Told; presses?: readonly { midi: number; at: number }[]; deliveryMs?: number }) {
  const { pictureMs, starved = false, follow = false, told = atArrival, deliveryMs = 0 } = options;
  const presses = options.presses ?? MIDIS.map((midi, i) => ({ midi, at: 1000 + i * BEAT }));
  const transport = new Transport(melody, { countInBars: 0 });
  const mode = new TempoMode(melody, transport, { gradeHold: false, ...(follow ? { follow: DEFAULT_FOLLOW_RULES } : {}) });
  let key!: (event: NoteEvent) => void;
  const events: { event: JudgeEvent; toldAt: number }[] = [];
  let now = 0;
  const controller = new PracticeController(melody, {
    id: 'test', getStatus: () => ({ state: 'disconnected', name: null }), onStatus: () => () => undefined, dispose: () => undefined,
    onNote: (listener) => {
      key = listener;
      return () => undefined;
    },
  }, { onChange: () => undefined, onJudged: () => undefined, onCompleted: () => undefined, onEvents: (all) => events.push(...all.map((event) => ({ event, toldAt: now }))) }, undefined, mode);
  const waiting: { at: number; run: () => void }[] = presses.map(({ midi, at }) => ({ at: at + deliveryMs, run: () => key({ kind: 'on', midi, velocity: 80, timeMs: at, source: 'test' }) }));
  const arrived = new KeysArrived(() => now, (run) => waiting.push({ at: now, run }));
  transport.start(1000);
  for (let picture = 0; now < 7000; picture++) {
    now += pictureMs; // the picture is drawn, and only then is the judge told the time
    controller.advance(told(arrived, now));
    if (starved && picture % 2 === 0) continue;
    const due = waiting.filter((w) => w.at <= now).sort((a, b) => a.at - b.at);
    for (const w of due) {
      waiting.splice(waiting.indexOf(w), 1);
      w.run();
    }
  }
  const rights = events.flatMap(({ event }) => (event.type === 'NoteJudged' && event.verdict === 'correct' ? [event.timing!] : []));
  const missed = events.flatMap(({ event, toldAt }) => (event.type === 'NoteMissed' ? [{ midi: event.midi, toldAt }] : []));
  return { rights, missed };
}

describe('a key pressed as a section wraps on (core_03.AC4)', () => {
  it('is kept for the next lap when it comes after the last step, with its release; the last note itself is not', () => {
    const transport = new Transport(melody, { countInBars: 0 });
    const mode = new TempoMode(melody, transport, { loop: true });
    let key!: (event: NoteEvent) => void;
    const controller = new PracticeController(melody, {
      id: 'test', getStatus: () => ({ state: 'disconnected', name: null }), onStatus: () => () => undefined, dispose: () => undefined,
      onNote: (listener) => {
        key = listener;
        return () => undefined;
      },
    }, { onChange: () => undefined, onJudged: () => undefined, onCompleted: () => undefined }, undefined, mode);
    const on = (midi: number, timeMs: number): NoteEvent => ({ kind: 'on', midi, velocity: 80, timeMs, source: 'test' });
    const off = (midi: number, timeMs: number): NoteEvent => ({ kind: 'off', midi, velocity: 0, timeMs, source: 'test' });
    transport.start(1000);
    MIDIS.slice(0, -1).forEach((midi, i) => [on(midi, 1000 + i * BEAT), off(midi, 1450 + i * BEAT)].forEach(key));
    [on(72, 4500), off(72, 4800)].forEach(key);
    expect(controller.keysAfterEnd).toEqual([]);
    // the next lap's first note, 100 ms early: this lap ends at 5000
    [on(60, 4900), off(60, 5400)].forEach(key);
    expect(controller.keysAfterEnd).toEqual([on(60, 4900), off(60, 5400)]);
    const next = new Transport(melody, { countInBars: 0 });
    next.start(transport.endMs!);
    const lap = new TempoMode(melody, next, { loop: true });
    expect(controller.keysAfterEnd.flatMap((e) => lap.handle(e)).find((e) => e.type === 'NoteJudged')).toMatchObject({ verdict: 'correct', noteIndex: 0, intervalErrorMs: -100 });
  });
});

describe('the edge of a window (core_01.AC15)', () => {
  it('a key at the very end of its window is found, on its way to the queue still when the picture before was drawn', () => {
    for (let pictureMs = 200; pictureMs <= 400; pictureMs += 7) {
      const { rights, missed } = play({ pictureMs, deliveryMs: 50, presses: MIDIS.map((midi, i) => ({ midi, at: 1000 + i * BEAT + 245 })) });
      expect(missed).toEqual([]);
      expect(rights.map((t) => t.errorMs)).toEqual(MIDIS.map(() => 245));
    }
  });
});

describe('a key that waits behind a slow picture (core_01.AC15)', () => {
  it('is lost when the judge is told the time of the picture: the fault this guards against', () => {
    expect(play({ pictureMs: 330, told: atPicture }).missed.length).toBeGreaterThan(0);
  });

  it.each([16, 50, 100, 250, 330, 600].flatMap((pictureMs) => [{ pictureMs, starved: false }, { pictureMs, starved: true }]))(
    'every key pressed on the beat is on time with a picture every $pictureMs ms, starved $starved', ({ pictureMs, starved }) => {
      for (const [follow, deliveryMs] of [[false, 0], [true, 0], [false, 28], [true, 28]] as const) {
        const { rights, missed } = play({ pictureMs, starved, follow, deliveryMs });
        expect(missed).toEqual([]);
        expect(rights.map((t) => [t.errorMs, t.verdict, t.score])).toEqual(MIDIS.map(() => [0, 'on-time', 100]));
      }
    });

  it('a note left out is still missed, and at 60 pictures a second it is told within a tenth of a second of its window', () => {
    const { missed } = play({ pictureMs: 16, presses: [] });
    expect(missed.map((m) => m.midi)).toEqual(MIDIS);
    // the last note has no neighbour: its window is the whole 400 ms
    missed.forEach((m, i) => expect(m.toldAt - (1000 + i * BEAT + (i === MIDIS.length - 1 ? 400 : BEAT / 2))).toBeLessThan(100));
  });
});
