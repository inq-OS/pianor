/**
 * A piano with fewer keys than a piece asks for (ft_1_89 rule 7): the whole piece is played an octave or two away where it
 * fits so, else a note without a key is played on the same letter in the nearest octave there is. The student still reads
 * every note, and no piece can stop them. The judges know nothing of
 * it: a key that stands in reaches them as the note it stands for.
 */
import type { AwaitedStep } from '../autoplay/player';
import { heardMs, type Chart } from '../chart';
import { buildSteps, type PlayStep } from '../judge/steps';
import { EXACT_SOURCES, type Hints, type JudgeEvent, type NoteEvent, type PlayMode, type PlayState } from '../judge/types';
import { doublePressMs } from '../judge/wait';

export interface PianoKeys {
  readonly low: number;
  readonly high: number;
}

/**
 * The keys of the piano attached now, by its setup; null when it is not known, and every note is then asked as written.
 * Mutable on purpose, as `PIANO_DELAY` is: set by the record of the pianos set up, read at call time.
 */
export const PIANO_KEYS: { now: PianoKeys | null } = { now: null };

/** The key to press for a written note: its own, or the same letter in the nearest octave the piano has. */
export function keyFor(midi: number, keys: PianoKeys | null = PIANO_KEYS.now): number {
  // less than an octave of keys is no piano: such a record changes nothing
  if (!keys || keys.high - keys.low < 11) return midi;
  if (midi < keys.low) return midi + 12 * Math.ceil((keys.low - midi) / 12);
  if (midi > keys.high) return midi - 12 * Math.ceil((midi - keys.high) / 12);
  return midi;
}

/** Which key plays each note of a piece on a piano too short for it. */
export interface KeyPlan {
  readonly keys: PianoKeys;
  /**
   * Semitones the whole piece is moved by, in octaves, because it fits so: its shapes and the distance of the hands stay.
   * 0: it fits nowhere whole, and each note without a key is played on its stand-in (`keyFor`) alone.
   */
  readonly move: number;
}

/** The nearest octaves first, down before up. */
const MOVES = [-12, 12, -24, 24];

/**
 * How `chart` is played on these keys, or null when every note to play has its own key. A part of a piece goes as the
 * `whole` does, so a section or one hand alone lies where the piece lies.
 */
export function keyPlanOf(chart: Chart, keys: PianoKeys | null = PIANO_KEYS.now, whole: Chart = chart): KeyPlan | null {
  if (!keys) return null;
  const midis = [...new Set([chart, whole].flatMap((c) => c.notes.filter((n) => c.tracks.some((t) => t.id === n.track && t.role === 'play')).map((n) => n.midi)))];
  if (midis.every((m) => keyFor(m, keys) === m)) return null;
  const fits = (move: number) => midis.every((m) => m + move >= keys.low && m + move <= keys.high);
  return { keys, move: MOVES.find(fits) ?? 0 };
}

/** The key that plays a written note. */
export function plannedKey(midi: number, plan: KeyPlan | null): number {
  if (!plan) return midi;
  return plan.move === 0 ? keyFor(midi, plan.keys) : midi + plan.move;
}

/** What a screen awaits, told as the keys that play it on this piano: two notes of a chord on one key are one press. */
export function awaitedKeys(step: AwaitedStep | null, plan: KeyPlan | null): AwaitedStep | null {
  if (!step || !plan) return step;
  const keys = step.keys.map((midi) => plannedKey(midi, plan)), first = keys.map((key, i) => keys.indexOf(key) === i);
  return { ...step, keys: keys.filter((_, i) => first[i]), ...(step.keyHands ? { keyHands: step.keyHands.filter((_, i) => first[i]) } : {}) };
}

/** How a chart asked as written lies on the attached piano, for the marks alone: each note on its own key or its stand-in. */
export function asWrittenPlan(keys: PianoKeys | null = PIANO_KEYS.now): KeyPlan | null {
  return keys && { keys, move: 0 };
}

/** The note a key pressed gives while `awaited` is asked: that note when the key stands in for it, else the key's own. */
export function noteOfKey(midi: number, awaited: number, keys: PianoKeys | null = PIANO_KEYS.now): number {
  return keyFor(awaited, keys) === midi ? awaited : midi;
}

/** The octaves from each of these notes, asked as written, to its key, for the marks: 1 when it is played an octave higher. */
export const octavesTo = (midis: readonly number[], keys: PianoKeys | null = PIANO_KEYS.now): number[] => midis.map((midi) => (keyFor(midi, keys) - midi) / 12);

/**
 * Per chart note, the octaves from it to its key, for the marks on the staff: 1 when it is played an octave higher than
 * written, 0 too for a note not pressed (a tied one, the hand of a track in `resting`).
 */
export function octavesOff(chart: Chart, plan: KeyPlan | null, resting: readonly string[] = []): number[] {
  if (!plan) return [];
  const pressed = new Set(buildSteps(chart).flatMap((s) => [...s.noteIndices, ...s.unisons.map((u) => u.index)]));
  return chart.notes.map((n, i) => (pressed.has(i) && !resting.includes(n.track) ? (plannedKey(n.midi, plan) - n.midi) / 12 : 0));
}

/**
 * A play mode on a piano too short for its chart: a press of a key that stands in for notes of the step awaited is given to
 * the mode as those notes, and its release too. One press plays every note of the step that lies on that key, as a unison
 * of two hands does.
 */
export class StandInMode implements PlayMode {
  /** What each key last pressed stood for, and when: its release is theirs, and so is the same press sent twice. */
  private readonly last = new Map<number, { notes: readonly number[]; timeMs: number; tick: number | null }>();
  /** Every press as the note the judge heard. */
  readonly presses: { midi: number; timeMs: number }[] = [];
  private readonly steps: PlayStep[];

  constructor(private readonly chart: Chart, private readonly mode: PlayMode, private readonly plan: KeyPlan) {
    this.steps = buildSteps(chart);
  }

  get id(): string {
    return this.mode.id;
  }

  handle(event: NoteEvent): JudgeEvent[] {
    if (event.kind === 'off' || event.velocity === 0) {
      return (this.last.get(event.midi)?.notes ?? [event.midi]).flatMap((midi) => this.mode.handle({ ...event, midi }));
    }
    // the clock first: the step awaited when the key came may not be the one of the last picture
    const events = this.advance(event.timeMs);
    const { notes, tick } = this.written(event);
    this.last.set(event.midi, { notes, tick, timeMs: event.timeMs });
    this.presses.push({ midi: notes[0]!, timeMs: event.timeMs });
    return events.concat(notes.flatMap((midi) => this.mode.handle({ ...event, midi })));
  }

  /**
   * The notes of the step awaited that `key` plays and that step's tick, or the note it is by itself: in a piece moved whole,
   * moved back, so a wrong key is shown where the piece is written. A key beyond the piano's ends (its octave button) is
   * what it says.
   */
  private written({ midi: key, timeMs, source }: NoteEvent): { notes: readonly number[]; tick: number | null } {
    const { keys, move } = this.plan;
    if (key < keys.low || key > keys.high) return { notes: [key], tick: null };
    if (move !== 0) return { notes: [key - move], tick: null };
    const step = this.steps[this.mode.getState().stepIndex];
    const notes = (step?.noteIndices ?? []).map((i) => this.chart.notes[i]!.midi).filter((midi) => plannedKey(midi, this.plan) === key);
    const tick = step && notes.length > 0 ? step.tick : null;
    // one press sent twice is the note it was, though the step has gone on; the judge, which tells it by the note, then drops
    // it. Two notes written close together on this key are two presses sooner, as the judge has it for a repeated note
    const last = this.last.get(key);
    const gapMs = last && last.tick !== null && tick !== null && tick > last.tick ? heardMs(this.chart, tick) - heardMs(this.chart, last.tick) : null;
    if (last && !EXACT_SOURCES.has(source) && timeMs - last.timeMs < doublePressMs(gapMs)) return last;
    return { notes: notes.length > 0 ? notes : [key], tick };
  }

  advance(nowMs: number): JudgeEvent[] {
    return this.mode.advance?.(nowMs) ?? [];
  }

  standsAt(nowMs: number): number {
    return this.mode.standsAt?.(nowMs) ?? nowMs;
  }

  resumed(): void {
    this.mode.resumed?.();
  }

  setHints(hints: Hints): void {
    this.mode.setHints?.(hints);
  }

  getState(): PlayState {
    return this.mode.getState();
  }
}

/** `mode` as it is played on the attached piano: the mode itself when every note to play has its key. */
export function onPianoKeys(chart: Chart, mode: PlayMode, plan: KeyPlan | null = keyPlanOf(chart)): PlayMode {
  return plan && !(mode instanceof StandInMode) ? new StandInMode(chart, mode, plan) : mode;
}
