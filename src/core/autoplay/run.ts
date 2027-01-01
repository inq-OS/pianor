import type { Chart } from '../chart';
import { heardMs } from '../chart';
import { buildSteps, NO_ORNAMENT, openOrnament, ornamentGoesOn, stepGraces, stepOrnaments, TempoMode, WaitMode, type JudgeEvent, type NoteEvent, type PlayMode } from '../judge';
import { AUTOPLAY_SOURCE } from '../judge/types';
import { mulberry32 } from '../random';
import { Transport } from '../transport';
import type { AbilityGrade } from './grades';
import { handTicks, soundingTicks } from './awaited';
import { lastKeysAfter, planMove } from './player';

export interface PieceRun {
  /** Every judge event, in order. */
  events: JudgeEvent[];
  /** Every key the player sent, in order. */
  keys: NoteEvent[];
  completed: boolean;
  /** Keys still down when the run ended, before the runner let them go: a model that forgets to let go shows here. */
  heldAtEnd: number[];
  /**
   * Presses of a key the judge did not await at that moment and may not let be: each must come back as a wrong note in Wait
   * mode. A press of the step's grace pitch (d121) or of an ornament's (d306) is never wrong, so it is not counted.
   */
  strays: number;
  /** The step the judge was on at the first stray press, so a finding can name its bar; null with no stray. */
  strayAt: number | null;
  /** The step a run that never completed ended on: in Wait mode the player had nothing left to press, in Tempo mode the time ran out (`maxMs`); null when it completed. */
  stuckAt: number | null;
}

export interface PieceRunOptions {
  seed: number;
  mode: 'wait' | 'tempo';
  /** The screen's tempo setting (percent of the written tempo, default 100): the Tempo clock runs at it, and in Wait mode the player waits the written gaps at it. */
  tempoPercent?: number;
  /** Give up after this much song time (ms), half an hour or `SLOW_STEP_MS` a step if left out: a run that never completes is a finding, not a hang. */
  maxMs?: number;
  /** The judge to play against (the real Wait or Tempo mode by default): the sweep's own test plants a fault through it. */
  judge?: (chart: Chart, transport: Transport | null) => PlayMode;
  /** The player at each step where it differs (a student who reads some keys and not yet others); `grade` where it says nothing. */
  playerAt?: (stepIndex: number) => AbilityGrade | undefined;
  /** Read after every key with what the judge said of it: true and the screen ends the run there (a learning run at its first wrong key). */
  endsAt?: (judged: readonly JudgeEvent[]) => boolean;
}

/** A run of a long piece may take this long for each of its steps: the weakest grade needs over half an hour for 1400 of them in Wait mode. */
const SLOW_STEP_MS = 5000;

/** A clock that stands after a fermata for this long (ms) finds the player playing on: the note they let slip is played after all. */
const PLAY_ON_MS = 5000;

const stoodTooLong = (transport: Transport, overMs: number) => overMs > 0 && transport.waitsAt !== null;

/**
 * One headless run of a piece by a player of `grade` (ft_1_57): the same moves the auto-player makes at the keyboard, fed
 * straight to the judge on a song clock that jumps from key to key. Pure and seeded: the engine of the model's own
 * validation and of the sweep. In Tempo mode the clock starts at 0 with no count-in, at the piece's tempo times `tempoPercent`.
 */
export function playPiece(chart: Chart, grade: AbilityGrade, options: PieceRunOptions): PieceRun {
  const random = mulberry32(options.seed);
  const steps = buildSteps(chart);
  const graces = stepGraces(chart, steps);
  const ornaments = stepOrnaments(chart, steps);
  const hands = handTicks(steps);
  const handOfTrack = new Map(chart.tracks.map((t) => [t.id, t.hand]));
  const transport = options.mode === 'tempo' ? new Transport(chart, { tempoPercent: options.tempoPercent ?? 100, countInBars: 0 }) : null;
  transport?.start(0);
  const mode: PlayMode = options.judge?.(chart, transport) ?? (transport ? new TempoMode(chart, transport) : new WaitMode(chart));
  const maxMs = options.maxMs ?? Math.max(30 * 60_000, steps.length * SLOW_STEP_MS);
  const events: JudgeEvent[] = [];
  const keys: NoteEvent[] = [];
  let queue: { atMs: number; order: number; kind: 'on' | 'off'; midi: number; velocity: number }[] = [];
  let order = 0;
  let now = 0;
  let planned: number | null = null;
  let playOnAt = Infinity;
  let lastKeys: readonly number[] = [];
  let strays = 0;
  let strayAt: number | null = null;
  // the keys of the last ornament sign played stay open (`openOrnament`, d306), as in the judge
  let open = NO_ORNAMENT;
  let stuckAt: number | null = null;
  const down = new Set<number>();
  const msOf = (tick: number) => (heardMs(chart, tick) * 100) / (options.tempoPercent ?? 100);

  const announce = (again = false) => {
    const state = mode.getState();
    if (state.done || state.awaiting.length === 0 || (state.stepIndex === planned && !again)) return;
    planned = state.stepIndex;
    // a new step: the presses not made yet go; the keys down keep their own time to go up
    queue = queue.filter((q) => q.kind === 'off' && down.has(q.midi));
    const tick = steps[state.stepIndex]!.tick;
    const before = state.stepIndex === 0 ? null : steps[state.stepIndex - 1]!.tick;
    const dueAtMs = transport?.timeOfTick(tick) ?? undefined;
    playOnAt = Math.max(now, dueAtMs ?? now) + PLAY_ON_MS;
    const gapMs = before === null ? undefined : msOf(tick) - msOf(before);
    const after = steps[state.stepIndex + 1]?.tick;
    const nextGapMs = after === undefined ? undefined : msOf(after) - msOf(tick);
    const holdMs = Math.max(...state.awaiting.map((i) => msOf(tick + soundingTicks(chart, i)) - msOf(tick)));
    const handTick = hands[state.stepIndex] ?? null;
    const paceMs = handTick === null ? undefined : msOf(tick) - msOf(handTick);
    const move = planMove(
      { keys: state.awaiting.map((i) => chart.notes[i]!.midi), keyHands: state.awaiting.map((i) => handOfTrack.get(chart.notes[i]!.track)), id: state.stepIndex, holdMs, ...(gapMs === undefined ? {} : { gapMs }), ...(nextGapMs === undefined ? {} : { nextGapMs }), ...(paceMs === undefined ? {} : { paceMs }), ...(dueAtMs === undefined ? {} : { dueAtMs }), movesOn: mode instanceof TempoMode },
      options.playerAt?.(state.stepIndex) ?? grade, random, { nowMs: now, lastKeys },
    );
    lastKeys = lastKeysAfter(move, state.awaiting.map((i) => chart.notes[i]!.midi), lastKeys);
    for (const k of move.keys) queue.push({ atMs: now + k.atMs, order: order++, kind: k.kind, midi: k.midi, velocity: k.velocity });
  };
  // a key the judge does not await and may not let be (a grace or an ornament of the step it is on, or an open one, is never wrong)
  const isStray = (midi: number) => {
    const state = mode.getState();
    const at = state.stepIndex;
    const letBe = graces[at]?.has(midi) === true || ornaments[at]?.has(midi) === true || (at > 0 && ornaments[at - 1]!.has(midi)) || ornamentGoesOn(open, midi, now) !== null;
    return !state.done && !letBe && !state.awaiting.some((i) => chart.notes[i]!.midi === midi);
  };
  const send = (kind: 'on' | 'off', midi: number, velocity: number) => {
    const event: NoteEvent = { kind, midi, velocity, timeMs: now, source: AUTOPLAY_SOURCE };
    keys.push(event);
    const judged = mode.handle(event);
    const right = judged.filter((e) => e.type === 'NoteJudged').filter((e) => e.verdict === 'correct');
    for (const e of right) open = openOrnament(open, ornaments[e.stepIndex] ?? new Set(), e.midi, e.stepIndex, now);
    if (kind === 'on' && right.length === 0) open = ornamentGoesOn(open, midi, now) ?? open;
    events.push(...judged);
    if (options.endsAt?.(judged)) ended = true;
  };
  let ended = false;

  announce();
  while (!ended && !mode.getState().done && now <= maxMs) {
    queue.sort((a, b) => a.atMs - b.atMs || a.order - b.order);
    const next = queue.shift();
    // nothing left to press: in Tempo mode the clock runs on and closes what was missed; in Wait mode the run is stuck
    if (!next) {
      if (!transport) {
        stuckAt = mode.getState().stepIndex;
        break;
      }
      now += 100;
      events.push(...(mode.advance?.(now) ?? []));
      announce(stoodTooLong(transport, now - playOnAt));
      continue;
    }
    now = Math.max(now, next.atMs);
    events.push(...(mode.advance?.(now) ?? []));
    if (next.kind === 'on') {
      if (isStray(next.midi)) {
        strays++;
        strayAt ??= mode.getState().stepIndex;
      }
      if (down.has(next.midi)) {
        // the same key still down from a step before goes up first, and its own planned lift goes too: it would cut this note
        send('off', next.midi, 0);
        queue = queue.filter((q) => !(q.kind === 'off' && q.midi === next.midi && q.order < next.order));
      }
      down.add(next.midi);
      send('on', next.midi, next.velocity);
    } else if (down.delete(next.midi)) send('off', next.midi, 0);
    announce();
  }
  if (ended) return { events, keys, completed: false, heldAtEnd: [...down], strays, strayAt, stuckAt };
  if (stuckAt === null && !mode.getState().done) stuckAt = mode.getState().stepIndex;
  // the last keys are still held when the piece completes: let the model's own releases play out
  for (const q of queue.filter((q) => q.kind === 'off').sort((a, b) => a.atMs - b.atMs || a.order - b.order)) {
    now = Math.max(now, q.atMs);
    if (down.delete(q.midi)) send('off', q.midi, 0);
  }
  const heldAtEnd = [...down];
  for (const midi of heldAtEnd) send('off', midi, 0);
  events.push(...(mode.advance?.(now + 60_000) ?? []));
  return { events, keys, completed: events.some((e) => e.type === 'PieceCompleted'), heldAtEnd, strays, strayAt, stuckAt };
}
