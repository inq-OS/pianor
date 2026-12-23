import { describe, expect, it } from 'vitest';
import littleSteps from '../../../tests/fixtures/charts/little-steps.v2.json';
import { RETRY_AFTER_MS, rollPlayer } from '../../core/autoplay';
import { chartSchema } from '../../core/chart';
import { WaitMode } from '../../core/judge';
import type { JudgeEvent, NoteEvent } from '../../core/judge/types';
import { Emitter } from '../emitter';
import type { KeyboardInput } from '../keyboard';
import { AUTOPLAY_SOURCE, AutoPlay, type AutoPlayTimers } from './AutoPlay';

/** Timers on a hand-turned clock: `run(ms)` lets that much time pass. */
function fakeTimers(lateMs = 0) {
  let now = 0;
  let queue: { at: number; order: number; run: () => void; handle: number }[] = [];
  let order = 0;
  const timers: AutoPlayTimers = {
    now: () => now,
    setTimeout: (run, ms) => {
      const handle = ++order;
      queue.push({ at: now + ms + lateMs, order: handle, run, handle });
      return handle;
    },
    clearTimeout: (handle) => void (queue = queue.filter((q) => q.handle !== handle)),
  };
  const run = (ms: number) => {
    const end = now + ms;
    for (;;) {
      queue.sort((a, b) => a.at - b.at || a.order - b.order);
      const next = queue[0];
      if (!next || next.at > end) break;
      queue.shift();
      now = next.at;
      next.run();
    }
    now = end;
  };
  return { timers, run };
}

/** The auto-player at `grade` plays Little Steps in Wait mode, the way a play screen wires it: judge each key, announce the step. */
function playPiece(grade: number, seed: number) {
  const chart = chartSchema.parse(littleSteps);
  const mode = new WaitMode(chart);
  const { timers, run } = fakeTimers();
  const auto = new AutoPlay({ now: timers.now, timers, seed });
  const events: JudgeEvent[] = [];
  const pressed: NoteEvent[] = [];
  const announce = () => {
    const state = mode.getState();
    auto.setAwaited(state.done ? null : { keys: state.awaiting.map((i) => chart.notes[i]!.midi), id: state.stepIndex });
  };
  auto.onNote((e) => {
    pressed.push(e);
    events.push(...mode.handle(e));
    announce();
  });
  auto.setGrade(grade);
  announce();
  run(120_000);
  return { events, pressed, auto, steps: mode.getState() };
}

describe('the auto-player at the keyboard (ft_1_57)', () => {
  it('ft_1_57.AC2 grade 5 plays a whole piece in Wait mode with every note right, through the judge', () => {
    const { events, pressed } = playPiece(5, 1);
    expect(events.some((e) => e.type === 'PieceCompleted')).toBe(true);
    expect(events.filter((e) => e.type === 'NoteJudged' && e.verdict === 'wrong')).toEqual([]);
    expect(pressed.every((e) => e.source === AUTOPLAY_SOURCE)).toBe(true);
  });

  it('ft_1_57.AC2 grade 1 still finishes the piece, with wrong keys the judge gives a reason', () => {
    const { events } = playPiece(1, 3);
    expect(events.some((e) => e.type === 'PieceCompleted')).toBe(true);
    const wrong = events.filter((e) => e.type === 'NoteJudged' && e.verdict === 'wrong');
    expect(wrong.length).toBeGreaterThan(0);
  });

  it('ft_1_57.AC3 stops when a person presses a key on another keyboard, and lets go of every key it held', () => {
    const { timers, run } = fakeTimers();
    const auto = new AutoPlay({ now: timers.now, timers, seed: 1 });
    const person = new Emitter<NoteEvent>();
    const keyboard = { onNote: (l: (e: NoteEvent) => void) => person.on(l) } as unknown as KeyboardInput;
    auto.stopOnKeysOf(keyboard);
    const out: NoteEvent[] = [];
    auto.onNote((e) => out.push(e));
    auto.setGrade(5);
    auto.setAwaited({ keys: [60], id: 0 });
    run(DEFAULT_PRESS_MS);
    expect(out.map((e) => e.kind)).toEqual(['on']);
    person.emit({ kind: 'on', midi: 62, velocity: 80, timeMs: 0, source: 'midi' });
    expect(auto.grade()).toBeNull();
    run(1);
    expect(out.map((e) => e.kind)).toEqual(['on', 'off']);
    auto.setAwaited({ keys: [64], id: 1 });
    run(5000);
    expect(out).toHaveLength(2);
  });

  it('core_24 rule 6: a round it was stopped in is still partly its play, one begun after it stopped is not', () => {
    const { timers, run } = fakeTimers();
    const auto = new AutoPlay({ now: timers.now, timers, seed: 1 });
    run(1000);
    expect(auto.playedWithin(60_000)).toBe(false);
    auto.setGrade(5);
    run(1000);
    expect(auto.playedWithin(0)).toBe(true);
    auto.setGrade(null);
    run(3000);
    expect([auto.playedWithin(3000), auto.playedWithin(2999)]).toEqual([true, false]);
  });

  it('every listener hears a key go down before it goes up, also when the last key ends the piece', () => {
    const { timers, run } = fakeTimers();
    const auto = new AutoPlay({ now: timers.now, timers, seed: 1 });
    // the judge listens first and, on the last key, the game awaits nothing more
    auto.onNote((e) => e.kind === 'on' && auto.setAwaited(null));
    const heard: string[] = [];
    auto.onNote((e) => heard.push(`${e.kind}${e.midi}`));
    auto.setGrade(5);
    auto.setAwaited({ keys: [60, 64], id: 0 });
    run(5000);
    expect(heard).toEqual(['on60', 'off60']);
  });

  it('a key held from the step before goes up before it is pressed again, and keeps its own time to go up on a new step', () => {
    const { timers, run } = fakeTimers();
    const auto = new AutoPlay({ now: timers.now, timers, seed: 1 });
    const heard: string[] = [];
    auto.onNote((e) => heard.push(`${e.kind}${e.midi}`));
    auto.setGrade(5);
    auto.setAwaited({ keys: [60], id: 0, gapMs: 500 });
    run(500);
    auto.setAwaited({ keys: [62], id: 1, gapMs: 500 });
    run(1000);
    auto.setAwaited(null);
    run(5000);
    expect(heard).toEqual(['on60', 'off60', 'on62', 'off62']);
  });

  it('a key of a step on a clock carries the moment the player meant, also when the timer fires late on a busy machine', () => {
    const stamps = (lateMs: number) => {
      const { timers, run } = fakeTimers(lateMs);
      const auto = new AutoPlay({ now: timers.now, timers, seed: 3 });
      const heard: string[] = [];
      auto.onNote((e) => heard.push(`${e.kind}${e.midi}@${Math.round(e.timeMs)}`));
      auto.setGrade(5);
      auto.setAwaited({ keys: [60], id: 'C', dueAtMs: 1000, gapMs: 500, holdMs: 400 });
      run(3000);
      return heard;
    };
    const onTime = stamps(0);
    expect(onTime.length).toBeGreaterThanOrEqual(2);
    expect(stamps(150)).toEqual(onTime);
  });

  it('a key pressed again while its last note is still held keeps the new note down its own length, not cut by the old lift', () => {
    const { timers, run } = fakeTimers();
    const auto = new AutoPlay({ now: timers.now, timers, seed: 1 });
    const heard: { e: string; at: number }[] = [];
    auto.onNote((e) => heard.push({ e: `${e.kind}${e.midi}`, at: e.timeMs }));
    auto.setGrade(5);
    // a long note, then the same key again before its lift (the game moves on at the press)
    auto.setAwaited({ keys: [60], id: 0, holdMs: 2000 });
    run(700);
    auto.setAwaited({ keys: [60], id: 1, dueAtMs: 1200, gapMs: 500, holdMs: 3000 });
    run(4000);
    const ons = heard.filter((h) => h.e === 'on60');
    expect(ons.length).toBeGreaterThanOrEqual(2);
    const lifts = heard.filter((h) => h.e === 'off60' && h.at > ons[1]!.at);
    expect(lifts[0]!.at - ons[1]!.at).toBeGreaterThanOrEqual(2900);
  });

  it('ft_1_57.AC7 the dice plays a player drawn inside the grade, the same seed the same player; tuning changes only what it names', () => {
    const { timers } = fakeTimers();
    const auto = new AutoPlay({ now: timers.now, timers, seed: 1 });
    auto.roll(2, 77);
    const drawn = auto.grade()!;
    expect(drawn.grade).toBe(2);
    expect(drawn.seed).toBe(77);
    auto.roll(2, 77);
    expect(auto.grade()).toEqual(drawn);
    auto.tune({ rightShare: 0.6 });
    expect(auto.grade()).toEqual({ ...drawn, rightShare: 0.6 });
    // choosing the grade itself leaves the drawn player for the preset
    auto.setGrade(2);
    expect(auto.grade()!.seed).toBeUndefined();
  });

  it('ft_1_57.AC11 plays a player set up on the panel, and remembers the last one after a stop so the panel opens on it', () => {
    const { timers } = fakeTimers();
    const auto = new AutoPlay({ now: timers.now, timers, seed: 1 });
    expect(auto.last()).toBeNull();
    const player = { ...rollPlayer(3, 9), spreadMs: 120 };
    auto.play(player);
    expect(auto.grade()).toEqual(player);
    auto.setGrade(null);
    expect(auto.grade()).toBeNull();
    expect(auto.last()).toEqual(player);
    // a number past the model's limits is held inside them
    auto.play({ ...player, rightShare: 7, spreadMs: -5 });
    expect([auto.grade()!.rightShare, auto.grade()!.spreadMs]).toEqual([1, 0]);
  });

  it('ft_1_57.AC9 tries a step again when its move did not land and the same step is still awaited', () => {
    const { timers, run } = fakeTimers();
    const auto = new AutoPlay({ now: timers.now, timers, seed: 1 });
    const on: number[] = [];
    auto.onNote((e) => e.kind === 'on' && on.push(e.midi));
    auto.setGrade(5);
    // the game never moves on (a chord let go too early does that): the player presses it again, and again
    auto.setAwaited({ keys: [60, 64, 67], id: 'C', gapMs: 500 });
    run(500 + 3 * (RETRY_AFTER_MS + 1000));
    expect(on.length).toBeGreaterThanOrEqual(9);
    // once the step moves on, no try of the old step comes after
    auto.setAwaited({ keys: [62], id: 'D', gapMs: 500 });
    const before = on.length;
    run(1000);
    auto.setAwaited(null);
    run(10_000);
    expect(on.slice(before)).toEqual([62]);
    // a step on a running clock (Tempo) is never tried again: the clock moves the game on by itself
    auto.setAwaited({ keys: [65], id: 'F', dueAtMs: timers.now() + 500 });
    run(10_000);
    expect(on.slice(before + 1)).toEqual([65]);
  });

  it('plays nothing while off, and a repeated note with no id once its move is over', () => {
    const { timers, run } = fakeTimers();
    const auto = new AutoPlay({ now: timers.now, timers, seed: 1 });
    const on: number[] = [];
    auto.onNote((e) => e.kind === 'on' && on.push(e.midi));
    auto.setAwaited({ keys: [60] });
    run(5000);
    expect(on).toEqual([]);
    auto.setGrade(5);
    run(5000);
    auto.setAwaited({ keys: [60] });
    run(5000);
    expect(on).toEqual([60, 60]);
    expect(auto.played()).toBe(2);
  });
});

/** Grade 5 presses after the default gap. */
const DEFAULT_PRESS_MS = 600;
