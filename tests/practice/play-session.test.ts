// The play session: one component that wires the staff, the judge and Kiur's bubble for Practice and the tug.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import littleSteps from '../fixtures/charts/little-steps.v2.json';
import { chartWith } from '../helpers/charts';
import { chartSchema, sliceChart } from '../../src/core/chart';
import { tickToMs } from '../../src/core/chart/time';
import { defaultLaneLook } from '../../src/core/layout/beatLane';
import type { NoteEvent, NoteJudged, PieceResult } from '../../src/core/judge';
import { DEFAULT_FOLLOW_RULES } from '../../src/core/judge/timing';
import { PIANO_SHIFT } from '../../src/core/piano/shiftWatch';
import { PIANO_KEYS } from '../../src/core/piano/standIn';
import { composePerformance } from '../../src/io/mock/performance';
import { ScriptedKeyboard } from '../../src/io/mock/ScriptedKeyboard';

// The views need Phaser and a screen: stand-ins record what the session asks of them.
const views: FakeStaff[] = [];
const bubbles: FakeBubble[] = [];
class FakeStaff {
  progress: unknown[] = [];
  timings: unknown[] = [];
  flashes: unknown[] = [];
  playheads: unknown[] = [];
  following = false;
  destroyed = false;
  constructor(_scene: unknown, readonly layout: { pageCount: number; staffSpace: number }, _theme: unknown, readonly hints: unknown, readonly origin: { x: number; y: number }, readonly numbers: unknown[]) {
    views.push(this);
  }
  applyProgress(progress: unknown, awaiting: unknown) { this.progress.push({ progress, awaiting }); }
  applyTimings(...args: unknown[]) { this.timings.push(args); }
  flashWrong(notes: unknown) { this.flashes.push(notes); }
  played: { mark: unknown; name: string | undefined }[] = [];
  setPlayed(mark: unknown, name?: string) { this.played.push({ mark, name }); }
  setPlayhead(playhead: unknown) { this.playheads.push(playhead); }
  followPlayhead(on: boolean) { this.following = on; }
  durationMarks: { bands: unknown[]; ghosts: unknown[] }[] = [];
  standIns: readonly number[] = [];
  setStandIns(octaves: readonly number[]) { this.standIns = octaves; }
  pianoShiftShown = 0;
  setPianoShift(semitones: number) { this.pianoShiftShown = semitones; }
  setDurationMarks(marks: { bands: unknown[]; ghosts: unknown[] }) { this.durationMarks.push(marks); }
  handShifts: ReadonlyMap<number, 'up' | 'down'>[] = [];
  setHandShifts(shifts: ReadonlyMap<number, 'up' | 'down'>) { this.handShifts.push(shifts); }
  veiled: unknown[] = [];
  veil(ranges: unknown) { this.veiled.push(ranges); }
  lane: unknown[] = [];
  waves: (number | null)[] = [];
  setLanes(lanes: { dots: unknown[] }[]) { this.lane = lanes.flatMap((l) => l.dots); }
  moveLane(wave: number | null) { this.waves.push(wave); }
  follows: unknown[] = [];
  setFollow(follow: unknown) { this.follows.push(follow); }
  touch: { held: number | null; note: number }[][] = [];
  setTouchMarks(marks: { held: number | null; note: number }[]) { this.touch.push(marks); }
  scrolls = false;
  scrollGoal = 0;
  scrollTo(y: number) { this.scrollGoal = y; }
  own<T>(thing: T): T { return thing; }
  destroy() { this.destroyed = true; }
}
class FakeBubble {
  shown: string[] = [];
  constructor(_scene: unknown, _root: unknown, readonly spot: unknown, readonly first: string) {
    bubbles.push(this);
  }
  show(message: string) {
    this.shown.push(message);
    return message === '' ? 0 : message.length > 20 ? 2 : 1;
  }
}
vi.mock('../../src/game/ui/staff/StaffView', () => ({ StaffView: FakeStaff }));
vi.mock('../../src/game/ui/pixel/SpeechBubble', () => ({ SpeechBubble: FakeBubble }));
const { PlaySession } = await import('../../src/game/practice/PlaySession');

const chart = chartSchema.parse(littleSteps);
const prefs = { staffSettings: { lines: 1, barsPerLine: 'auto' }, staffGap: 'wide', noteNaming: 'B', barNumberSettings: { mode: 'every' }, durationHelp: { RH: 'off', LH: 'off' } } as const;
const area = { top: 50, width: 1280, height: 500 };

/** A scene clock with timers that run when the time is moved on. */
function fakeScene() {
  const timers: { at: number; run: () => void; removed: boolean }[] = [];
  const time = {
    now: 0,
    delayedCall(ms: number, run: () => void) {
      const timer = { at: time.now + ms, run, removed: false };
      timers.push(timer);
      return { remove: () => { timer.removed = true; } };
    },
  };
  const advance = (ms: number) => {
    time.now += ms;
    for (const timer of timers) if (!timer.removed && timer.at <= time.now) { timer.removed = true; timer.run(); }
  };
  return { scene: { time, scale: { zoom: 1 } } as never, advance, pending: () => timers.filter((t) => !t.removed).length };
}

function setup(mistakes: Parameters<typeof composePerformance>[1] = {}, options: { tempo?: boolean } = {}) {
  const { scene, advance, pending } = fakeScene();
  const keyboard = new ScriptedKeyboard(composePerformance(chart, mistakes));
  const judged: NoteJudged[] = [];
  const completed: PieceResult[] = [];
  const changes: number[] = [];
  const session = new PlaySession(scene, {
    chart, keyboard,
    ...(options.tempo ? { tempo: { percent: 100, scoreView: 'number' as const } } : {}),
    callbacks: {
      onChange: (s) => changes.push(s.stepIndex),
      onJudged: (e, s) => { judged.push(e); session.feedback(e, s); },
      onCompleted: (r) => completed.push(r),
    },
  });
  return { session, keyboard, judged, completed, changes, advance, pending };
}

beforeEach(() => {
  views.length = 0;
  bubbles.length = 0;
});

describe('PlaySession', () => {
  it('draws the staff for the player settings and keeps it up to date with the judge', () => {
    const { session, keyboard, completed, changes } = setup();
    const view = session.drawStaff(area, prefs) as unknown as FakeStaff;
    expect(view.origin).toEqual({ x: 0, y: 50 });
    expect(session.layout?.scroll).toBeDefined(); // one strip of lines that scrolls (ft_0_16 rule 10)
    expect(session.layout?.systems.length).toBeGreaterThan(session.layout?.linesPerPage ?? 0); // one line at a time in sight
    expect(view.follows).toEqual([{ mode: 'ahead', lines: 1 }]);
    expect(view.numbers.length).toBeGreaterThan(0);
    expect(view.following).toBe(false); // Wait mode has no playhead
    keyboard.flush();
    expect(completed).toHaveLength(1);
    expect(view.progress.length).toBeGreaterThan(1);
    expect(changes.at(-1)).toBe(session.getState().stepIndex);
    expect(view.timings).toEqual([]); // timings are Tempo mode's
    expect(view.handShifts).toHaveLength(1); // ft_1_30.AC10: the hand-shift arrows are given with every drawn staff
  });

  it('ft_1_60.AC10 a touch asked draws a hold bar over every note, filled as the keys come up; none asked, none drawn', () => {
    const { session, keyboard } = setup();
    const view = session.drawStaff(area, prefs) as unknown as FakeStaff;
    expect(view.touch.at(-1)).toEqual([]);
    session.setTouch('portato');
    const before = session.drawStaff(area, prefs) as unknown as FakeStaff;
    expect(before.touch.at(-1)!.length).toBeGreaterThan(0);
    expect(before.touch.at(-1)!.every((m) => m.held === null)).toBe(true);
    keyboard.flush();
    expect(before.touch.at(-1)!.some((m) => m.held !== null)).toBe(true);
    expect(session.touchCount()!.judged).toBeGreaterThan(0);
    session.setTouch(null);
    expect(before.touch.at(-1)).toEqual([]);
    expect(session.touchCount()).toBeNull();
  });

  it('ft_1_60.AC12 a piece marked portato asks it of its marked notes only: bars over those, the count of those', () => {
    const { scene } = fakeScene();
    const first = chart.notes.slice(0, 4);
    const marked = chartSchema.parse({
      ...chart,
      notes: chart.notes.map((n, i) => (i < 4 ? { ...n, articulations: ['staccato'] } : n)),
      slurs: [{ track: first[0]!.track, voice: first[0]!.voice, startTick: first[0]!.tick, endTick: first[3]!.tick }],
    });
    const keyboard = new ScriptedKeyboard(composePerformance(marked, {}));
    const session = new PlaySession(scene, { chart: marked, keyboard, callbacks: { onJudged: () => undefined, onCompleted: () => undefined } });
    expect(session.touchMarked).toBe(true);
    session.setTouch('written');
    const view = session.drawStaff(area, prefs) as unknown as FakeStaff;
    expect(view.touch.at(-1)!.map((m) => m.note)).toEqual([0, 1, 2, 3]);
    keyboard.flush();
    expect(session.touchCount()!.judged).toBeLessThanOrEqual(4);
    expect(setup().session.touchMarked).toBe(false);
  });

  it('ft_1_89.AC9 on a short piano the awaited keys are the ones that play, each once, and the staff marks their octaves', () => {
    const { scene } = fakeScene();
    const told: (readonly number[])[] = [];
    // C2 with C3 lies on the key C3; the C6 after them on C5
    const wide = chartWith([{ tick: 0, dur: 480, midi: 36, track: 'lh' }, { tick: 0, dur: 480, midi: 48, track: 'lh' }, { tick: 480, dur: 480, midi: 84 }]);
    PIANO_KEYS.now = { low: 48, high: 72 };
    try {
      const session = new PlaySession(scene, {
        chart: wide, keyboard: new ScriptedKeyboard([]), awaitedKeys: (step) => { if (step) told.push(step.keys); },
        callbacks: { onJudged: () => undefined, onCompleted: () => undefined },
      });
      session.drawStaff(area, prefs);
      expect(told.at(-1)).toEqual([48]);
      expect(views.at(-1)!.standIns).toEqual([1, 0, -1]);
    } finally {
      PIANO_KEYS.now = null;
    }
  });

  it('ft_1_89.AC11 a piano on Transpose is shown on the staff, also on the next one drawn; not to a quest that asks for other keys, nor through the microphone', () => {
    const shiftShown = (options: { asWritten?: boolean }, source: string) => {
      PIANO_SHIFT.reset();
      const keys: ((event: NoteEvent) => void)[] = [];
      const keyboard = { id: 'k', getStatus: () => ({ state: 'connected' as const, name: null }), onStatus: () => () => undefined, dispose: () => undefined, onNote: (l: (event: NoteEvent) => void) => { keys.push(l); return () => undefined; } };
      const session = new PlaySession(fakeScene().scene, { chart, keyboard, ...options, callbacks: { onJudged: () => undefined, onCompleted: () => undefined } });
      session.drawStaff(area, prefs);
      let timeMs = 0;
      const press = (midi: number) => {
        timeMs += 600;
        for (const l of keys) l({ kind: 'on', midi, velocity: 80, timeMs, source });
        for (const l of keys) l({ kind: 'off', midi, velocity: 0, timeMs: timeMs + 100, source });
      };
      for (const note of chart.notes.slice(0, 5)) { press(note.midi + 1); press(note.midi); }
      const shown = views.at(-1)!.pianoShiftShown;
      session.drawStaff(area, prefs);
      expect(views.at(-1)!.pianoShiftShown).toBe(shown);
      // the piano goes while the staff stays: the next key takes the sign away
      PIANO_SHIFT.reset();
      press(chart.notes[5]!.midi);
      expect(views.at(-1)!.pianoShiftShown).toBe(0);
      return shown;
    };
    try {
      expect(shiftShown({}, 'midi')).toBe(1);
      expect(shiftShown({ asWritten: true }, 'midi')).toBe(0);
      expect(shiftShown({}, 'microphone')).toBe(0);
    } finally {
      PIANO_SHIFT.reset();
    }
  });

  it('ft_1_57.AC21 the auto-player may leave a key out only where the clock runs on: a clock that follows it would wait for good', () => {
    const movesOn = (follow: boolean): (boolean | undefined)[] => {
      const { scene, advance } = fakeScene();
      const told: (boolean | undefined)[] = [];
      const session = new PlaySession(scene, {
        chart, keyboard: new ScriptedKeyboard([]), tempo: { percent: 100, scoreView: 'number', startAtMs: 0, ...(follow ? { follow: DEFAULT_FOLLOW_RULES } : {}) },
        awaitedKeys: (step) => { if (step) told.push(step.movesOn); },
        callbacks: { onJudged: () => undefined, onCompleted: () => undefined },
      });
      session.drawStaff(area, prefs);
      advance(10_000);
      session.advance(10_000);
      return told;
    };
    expect(movesOn(false)).toContain(true);
    const following = movesOn(true);
    expect(following.length).toBeGreaterThan(0);
    expect(following).not.toContain(true);
  });

  it('ft_1_11.AC4: gives the staff the duration helper\'s marks the player chose, none when it is off', () => {
    const off = setup().session.drawStaff(area, prefs) as unknown as FakeStaff;
    expect(off.durationMarks).toEqual([{ bands: [], ghosts: [] }]);
    const on = setup().session.drawStaff(area, { ...prefs, durationHelp: { RH: 'both', LH: 'band' } }) as unknown as FakeStaff;
    expect(on.durationMarks[0]!.bands.length).toBeGreaterThan(0); // little steps has notes longer than a beat
  });

  it('lays out a section at the size of the whole piece, numbered from its first bar', () => {
    const { scene } = fakeScene();
    const section = sliceChart(chart, 1, 2);
    const whole = new PlaySession(scene, { chart, keyboard: new ScriptedKeyboard([]), callbacks: { onJudged: () => undefined, onCompleted: () => undefined } });
    const part = new PlaySession(scene, { chart: section, section: { whole: chart, first: 1 }, keyboard: new ScriptedKeyboard([]), callbacks: { onJudged: () => undefined, onCompleted: () => undefined } });
    whole.drawStaff(area, prefs);
    const view = part.drawStaff(area, prefs) as unknown as FakeStaff;
    expect(part.layout!.staffSpace).toBe(whole.layout!.staffSpace);
    expect((view.numbers as { number: number }[])[0]!.number).toBe(2);
  });

  it('ft_1_32.AC20 draws the whole piece for a learning step, the other bars faint, and leaves room for the prizes at the right', () => {
    const { scene } = fakeScene();
    const step = sliceChart(chart, 0, 0);
    const callbacks = { onJudged: () => undefined, onCompleted: () => undefined };
    const plain = new PlaySession(scene, { chart: step, section: { whole: chart, first: 0 }, keyboard: new ScriptedKeyboard([]), callbacks });
    plain.drawStaff(area, prefs);
    const learning = new PlaySession(scene, { chart: step, section: { whole: chart, first: 0 }, shown: { chart, faint: [{ from: 1, to: chart.bars.length - 1 }] }, roomRight: 12, keyboard: new ScriptedKeyboard([]), callbacks });
    const view = learning.drawStaff(area, prefs) as unknown as FakeStaff;
    expect(view.veiled).toEqual([[{ from: 1, to: chart.bars.length - 1 }]]);
    expect(learning.layout!.bars).toHaveLength(chart.bars.length);
    // the judge still plays only the step
    expect(learning.chart.bars).toHaveLength(1);
    expect(learning.layout!.width).toBeLessThan(plain.layout!.width);
  });

  it('ft_1_12.AC7: a wrong note shows the key played on the staff, no sentence, flashes the awaited notes and clears the flash', () => {
    const { session, keyboard, advance, judged } = setup({ mistakes: [{ stepIndex: 1, kind: 'wrong-octave' }] });
    const view = session.drawStaff(area, prefs) as unknown as FakeStaff;
    const mascot = { setMood: vi.fn() };
    session.setMascot(mascot as never);
    const bubble = session.drawBubble({} as never, { x: 0, y: 0, width: 100 }) as unknown as FakeBubble;
    for (let i = 0; i < 3; i++) keyboard.step(); // C on, C off, the wrong octave
    expect(judged.at(-1)).toMatchObject({ verdict: 'wrong' });
    expect(session.message).toBe('');
    expect(bubble.shown.filter((m) => m !== '')).toEqual([]);
    expect(view.played.at(-1)).toMatchObject({ mark: expect.objectContaining({ spelling: expect.any(Object) }), name: expect.stringMatching(/^[A-H]/) });
    expect(mascot.setMood).toHaveBeenCalledWith('hmm', expect.any(Number));
    expect(view.flashes).toEqual([[1]]);
    advance(700);
    expect(view.flashes.at(-1)).toBeNull();
  });

  it('a right note clears the bubble, unless a held message is still on', () => {
    const { session, keyboard, advance } = setup();
    session.say('Round 2!', 2000, true);
    keyboard.step(); // a right note
    expect(session.message).toBe('Round 2!');
    advance(2000);
    expect(session.message).toBe('');
    session.say('Hello');
    keyboard.step();
    keyboard.step();
    expect(session.message).toBe('');
  });

  it('tells the scene how many lines the bubble shows after every change', () => {
    const { session } = setup();
    const lines: number[] = [];
    session.say('Hi');
    session.drawBubble({} as never, { x: 0, y: 0, width: 100 }, (n) => lines.push(n));
    session.say('A message long enough for two lines');
    session.say('');
    expect(lines).toEqual([1, 2, 0]);
  });

  it('restart gives the same chart a fresh judge; the old one no longer listens', () => {
    const { session, keyboard } = setup();
    keyboard.step();
    keyboard.step();
    const first = session.controller;
    expect(session.getState().stepIndex).toBe(1);
    session.restart();
    expect(session.controller).not.toBe(first);
    expect(session.getState().stepIndex).toBe(0);
  });

  it('core_13.AC1 core_13.AC5 the beat lane: its dots where the player set it, and in Wait mode a wave running on from the latest right key', () => {
    const { session, keyboard, judged } = setup();
    expect((session.drawStaff(area, prefs) as unknown as FakeStaff).lane).toEqual([]); // off until set
    session.setLanes([defaultLaneLook('above')]);
    const view = session.drawStaff(area, prefs) as unknown as FakeStaff;
    expect(view.lane.length).toBeGreaterThan(16);
    session.moveLane(0, 500, new Map());
    expect(view.waves.at(-1)).toBeNull(); // no key yet
    keyboard.step();
    const at = judged[0]!.timeMs;
    session.moveLane(at + 250, 500, new Map()); // half a quarter at 500 ms a quarter
    expect(view.waves.at(-1)).toBeCloseTo(240);
    session.moveLane(at + 60_000, 500, new Map());
    expect(view.waves.at(-1)).toBe(1920); // a bar on, waiting for the next key
    session.moveLane(at + 250, null, new Map());
    expect(view.waves.at(-1)).toBeNull(); // no tempo: no wave
  });

  it('Tempo mode: a transport, timings on the staff, the playhead follows the clock, and no restart', () => {
    const { session } = setup({}, { tempo: true });
    expect(session.transport).not.toBeNull();
    const view = session.drawStaff(area, prefs) as unknown as FakeStaff;
    expect(view.following).toBe(true);
    expect(view.timings.length).toBe(1);
    session.movePlayhead(0);
    expect(view.playheads).toEqual([]); // the transport has not started
    expect(() => session.restart()).toThrow();
  });

  it('clearView drops the staff for a redraw; destroy stops the judge and the timers', () => {
    const { session, keyboard, pending, judged } = setup({ mistakes: [{ stepIndex: 1, kind: 'wrong-octave' }] });
    const view = session.drawStaff(area, prefs) as unknown as FakeStaff;
    session.clearView();
    expect(view.destroyed).toBe(true);
    expect(session.staffView).toBeNull();
    session.drawStaff(area, prefs);
    for (let i = 0; i < 3; i++) keyboard.step();
    expect(pending()).toBe(1); // the flash (no sentence any more, ft_1_12.AC7)
    session.destroy();
    expect(pending()).toBe(0);
    const count = judged.length;
    keyboard.flush();
    expect(judged.length).toBe(count);
  });
});

describe('a young player\'s waiting key light (ft_1_61.AC4, AC6)', () => {
  function young(mistakes: Parameters<typeof composePerformance>[1] = {}, played = chart, percent?: number) {
    const { scene } = fakeScene();
    const keyboard = new ScriptedKeyboard(composePerformance(played, mistakes));
    const clock = { ms: 0 };
    const counted: (number | null)[] = [];
    const held: number[] = [];
    const lit: number[][] = [];
    const session = new PlaySession(scene, {
      chart: played, keyboard, now: () => clock.ms, ...(percent === undefined ? {} : { tempo: { percent, scoreView: 'colour' as const, startAtMs: 0 } }),
      keyLights: {
        settings: () => ({ enabled: true, afterWrong: Number.POSITIVE_INFINITY, afterSeconds: 5 }),
        output: { setLitKeys: (keys: readonly number[]) => lit.push([...keys]) } as never,
        seen: () => true,
        waitNote: (ms, heldMs) => { counted.push(ms); held.push(heldMs); },
      },
      callbacks: { onJudged: () => undefined, onCompleted: () => undefined },
    });
    return { session, keyboard, clock, counted, held, lit };
  }

  /** The notes told as read or not while the chart is played with `mistakes`, `gapMs` between two events of the keyboard. */
  function readNotes(gapMs: number, mistakes: NonNullable<Parameters<typeof composePerformance>[1]>['mistakes'] = [], played = chart): [string, boolean][] {
    const { scene } = fakeScene();
    const keyboard = new ScriptedKeyboard(composePerformance(played, { mistakes }));
    const clock = { ms: 0 };
    const read: [string, boolean][] = [];
    const session = new PlaySession(scene, {
      chart: played, keyboard, now: () => clock.ms, noteRead: (place, was) => read.push([place, was]),
      callbacks: { onJudged: () => undefined, onCompleted: () => undefined },
    });
    session.drawStaff(area, prefs);
    for (let i = 0; i < 8; i++) { clock.ms += gapMs; keyboard.step(); }
    session.destroy();
    return read;
  }

  it('ft_1_61.AC22 a note is told by its place on the staff and whether it was read, light or no light, the run\'s first note not at all', () => {
    const quick = readNotes(300);
    expect(quick.length).toBeGreaterThan(1);
    expect(quick.every(([place, was]) => /^(treble|bass):[A-G]\d$/.test(place) && was)).toBe(true);
    // the same keys far too slow, and one note after a wrong key
    expect(readNotes(9000).map(([, was]) => was)).toEqual(quick.map(() => false));
    // a second and a half past the limit of 3 s, but the note before lasts as long and more: read only with its length allowed for
    const slow = { ...chart, tempoMap: [{ tick: 0, bpm: 20 }] };
    expect(readNotes(2250, [], slow).map(([, was]) => was)).toEqual(quick.map(() => true));
    expect(readNotes(2250).map(([, was]) => was)).toEqual(quick.map(() => false));
    expect(readNotes(300, [{ stepIndex: 1, kind: 'neighbour-key', count: 1 }])[0]).toEqual([quick[0]![0], false]);
  });

  it('ft_1_61.AC6 the ring\'s fraction runs with the wait and is gone once the key lights', () => {
    const { session, clock } = young();
    expect(session.lightWaitFraction(0)).toBe(0);
    clock.ms = 2500;
    expect(session.lightWaitFraction(2500)).toBeCloseTo(0.5);
    clock.ms = 5000;
    session.tickLights(5000);
    expect(session.lightWaitFraction(5000)).toBeNull();
  });

  it('ft_1_61.AC31 the wait on a note starts after the note before it, so a held note never brings the light', () => {
    // at 10 beats a minute the first note lasts 6 s, longer than the wait of 5
    const { session, keyboard, clock, held, lit } = young({}, { ...chart, tempoMap: [{ tick: 0, bpm: 10 }] });
    const beatMs = 6000, length = (chart.notes[1]!.tick - chart.notes[0]!.tick) / chart.ppq * beatMs;
    clock.ms = 1000;
    keyboard.step();
    expect(session.lightWaitFraction(1000 + length - 1)).toBeNull();
    session.tickLights(clock.ms = 1000 + length + 4900);
    expect(session.lightWaitFraction(clock.ms)).toBeCloseTo(0.98);
    expect(lit.at(-1)).toEqual([]);
    session.tickLights(clock.ms = 1000 + length + 5000);
    expect(lit.at(-1)).toEqual([chart.notes[1]!.midi]);
    keyboard.flush();
    expect(held.slice(0, 2)).toEqual([0, length]);
  });

  it('ft_1_61.AC31 in a Tempo run at half speed the note before is held twice as long, and the wait starts after that', () => {
    const { session, clock } = young({}, chart, 50);
    while (session.controller.getState().stepIndex < 1) session.advance(clock.ms += 10);
    const length = tickToMs(chart.tempoMap, chart.notes[1]!.tick) - tickToMs(chart.tempoMap, chart.notes[0]!.tick);
    expect(session.lightWaitFraction(clock.ms + 2 * length - 1)).toBeNull();
    expect(session.lightWaitFraction(clock.ms + 2 * length + 2500)).toBeCloseTo(0.5);
  });

  it('ft_1_61.AC4 each awaited note of a lit run is told once, with its time, or null after a wrong key', () => {
    const { keyboard, clock, counted } = young({ mistakes: [{ stepIndex: 1, kind: 'neighbour-key', count: 1 }] });
    clock.ms = 1200;
    keyboard.step(); // the first note, right at once
    keyboard.flush();
    expect(counted[0]).toBe(1200);
    expect(counted[1]).toBeNull();
    expect(counted.length).toBe(chart.notes.length);
  });
});
