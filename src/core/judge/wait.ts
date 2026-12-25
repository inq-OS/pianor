import { PRESS_RULES } from './pressRules';
import type { Chart } from '../chart';
import { heardMs, nearerGapMs, rollPlaces, rollSlackMs, tickToMs, tieChain, type TieLinks, tieLinks } from '../chart';
import { classifyWrongNote } from './classify';
import { ResultTracker } from './results';
import { SentTwice } from './sentTwice';
import { buildSteps, stepGraces, stepOrnaments, stepSlides, slidOver, type SlideKeys } from './steps';
import {
  JUDGE_EVENT_VERSION, type Hints, type JudgeEvent, type NoteEvent, type NoteJudged, type NoteProgress, type PlayMode, type PlayState,
} from './types';
import { playStateOf } from './playState';

export interface WaitModeOptions {
  hints?: Hints;
  /** Keys of a two-hand step count as played together when pressed within this many ms. Default 300. */
  togetherWindowMs?: number;
  /**
   * A wrong key does not wait: it is judged wrong, the step's notes not yet pressed are missed and the cursor moves on
   * (a level-1 tug, played from memory with no tempo; d100). Default false.
   */
  moveOnWrong?: boolean;
}

/**
 * How soon a press of a key after its last press is the same press sent twice: `PRESS_RULES.doubleMs`, or less when the note the
 * step awaits on this key follows its last written note on the key sooner (`gapMs`: a fast repeated note, written as close
 * as 70 ms in repeated-note studies, found by the human players over the corpus): `PRESS_RULES.repeatShare` of that gap, never below
 * `PRESS_RULES.bounceMs`. AX-3 provisional (`press.double`, core_24).
 */
export function doublePressMs(gapMs: number | null): number {
  return gapMs === null ? PRESS_RULES.doubleMs : Math.max(PRESS_RULES.bounceMs, Math.min(PRESS_RULES.doubleMs, gapMs * PRESS_RULES.repeatShare));
}

/**
 * Per chart note, the written ticks from the last note pressed on its key to it, or null for the first on its key: what a
 * fast repeated note's key sent twice is told from (`doublePressMs`).
 */
export function repeatGapTicks(chart: Chart, steps: readonly { tick: number; noteIndices: readonly number[] }[]): (number | null)[] {
  const gaps: (number | null)[] = chart.notes.map(() => null);
  const last = new Map<number, number>();
  for (const step of steps) {
    for (const i of step.noteIndices) {
      const before = last.get(chart.notes[i]!.midi);
      if (before !== undefined && step.tick > before) gaps[i] = step.tick - before;
    }
    for (const i of step.noteIndices) last.set(chart.notes[i]!.midi, step.tick);
  }
  return gaps;
}

/** The keys of the last ornament sign played. */
export interface OpenOrnament {
  keys: ReadonlySet<number>;
  /** The last step a right key may take and leave the keys open however long the student waits. */
  until: number;
  /** When one of the keys was last pressed. */
  lastMs: number;
  /** The step `until` is past: only an ornament that still runs (`PRESS_RULES.ornamentPauseMs`) keeps the keys open. */
  running: boolean;
}
export const NO_ORNAMENT: OpenOrnament = { keys: new Set(), until: -1, lastMs: -Infinity, running: true };

/**
 * The keys of an ornament sign stay open after its note, so a sign played as written (main, neighbour, main) is never wrong
 * when its neighbour is also the next note (d306). A right key of an ornamented step opens its keys (`stepKeys`), and they
 * stay open until a right key of another pitch or of the step after the next. From then on they are open only while the
 * ornament still runs, one of its keys within `PRESS_RULES.ornamentPauseMs` of the last: a long trill may take several notes on its
 * own pitches, and the other hand may move under it, but a slip onto its keys bars later is wrong (core_09.AC65).
 */
export function openOrnament(open: OpenOrnament, stepKeys: ReadonlySet<number>, midi: number, stepIndex: number, timeMs: number): OpenOrnament {
  if (stepKeys.size > 0) return { keys: stepKeys, until: stepIndex + 1, lastMs: timeMs, running: false };
  const own = open.keys.has(midi);
  if (own && !open.running && stepIndex <= open.until) return { ...open, lastMs: timeMs };
  if (timeMs - open.lastMs > PRESS_RULES.ornamentPauseMs) return NO_ORNAMENT;
  return { ...open, running: true, lastMs: own ? timeMs : open.lastMs };
}

/** The open keys after a press the judge lets be as a part of the ornament, or null when the press is no part of it. */
export function ornamentGoesOn(open: OpenOrnament, midi: number, timeMs: number): OpenOrnament | null {
  if (!open.keys.has(midi) || (open.running && timeMs - open.lastMs > PRESS_RULES.ornamentPauseMs)) return null;
  return { ...open, lastMs: timeMs };
}

/**
 * Wait mode: the cursor stays on the current note (or chord) until the right keys are pressed.
 * - A wrong key never advances and never ends the piece; it carries a reason for gentle feedback.
 * - Chords: keys in any order, a released key still counts, a repeated press of a satisfied key is ignored.
 * - Every note-on is a press, so a missed note-off cannot block a repeated note. Input sources must not send
 *   key-repeat events (the mock keyboard filters them).
 * - Rhythm is measured (interval error against the chart tempo) but never decides a verdict.
 * - A grace note (d121, core_09.AC33) is never awaited: a press of its pitch while its main note is awaited is ignored.
 * - An ornament sign (d306, core_09.AC65) is optional: a press of a pitch it uses while its note is awaited, or after it
 *   until a key of the next step is right (of the step after the next when the next key is one of the sign's), is ignored.
 */
export class WaitMode implements PlayMode {
  readonly id = 'wait';

  private readonly steps;
  /** Per step, the grace pitches a press may give before it without being wrong (d121). */
  private readonly graces: ReadonlySet<number>[];
  /** Per step, the pitches its ornament signs use (d306). */
  private readonly ornaments: ReadonlySet<number>[];
  /** Per chart note, the written ticks from the last note on its key (`repeatGapTicks`). */
  private readonly repeatGaps: (number | null)[];
  private readonly tracker: ResultTracker;
  private readonly progress: NoteProgress[];
  /** Per chart note: right only after a wrong key in its step. */
  private readonly retried: boolean[];
  private readonly held = new Set<number>();
  private hints: Hints;
  private stepIndex = 0;
  private pressed = new Set<number>(); // chart note indices pressed in the current step
  private wrongsInStep = 0;
  private lastOnsetMs: number | null = null;
  private lastExpectedMs: number | null = null;
  /** The tick of the step `lastExpectedMs` belongs to (a swing piece measures its even gap from it too). */
  private lastTick: number | null = null;
  private stepOnsetMs: number | null = null;
  /** The student was away while the open step was half played: its onset says nothing about the next step's rhythm. */
  private stepSplit = false;
  private stepLastPressMs = 0;
  private readonly togetherWindowMs: number;
  private readonly moveOnWrong: boolean;
  private readonly links: TieLinks;
  private lastJudged: NoteJudged | null = null;
  /** When each key of the open step was pressed right, for telling a key sent twice from a repeated note. */
  private pressedAt = new Map<number, number>();
  /** The places of the notes of rolled chords (core_09.AC95). */
  private readonly rolls: ReturnType<typeof rollPlaces>;
  /** Per step, the keys a glissando runs over (core_09.AC98). */
  private readonly slides: SlideKeys[][];
  /** When each key was last pressed, for a key sent twice. */
  private readonly twice = new SentTwice();
  /** The keys of the last ornament sign played, still open (`openOrnament`, d306): its return to the main note may come after its neighbour moved the cursor on. */
  private ornamentOpen = NO_ORNAMENT;
  /** A repeat kept for the next step (`PRESS_RULES.doubleMs`), judged there once the open step is played. */
  private carried: NoteEvent | null = null;

  constructor(private readonly chart: Chart, options: WaitModeOptions = {}) {
    this.steps = buildSteps(chart);
    this.graces = stepGraces(chart, this.steps);
    this.ornaments = stepOrnaments(chart, this.steps);
    this.repeatGaps = repeatGapTicks(chart, this.steps);
    this.rolls = rollPlaces(chart);
    this.slides = stepSlides(chart, this.steps);
    this.tracker = new ResultTracker(chart, this.steps);
    this.progress = chart.notes.map(() => 'pending');
    this.retried = chart.notes.map(() => false);
    this.hints = options.hints ? { ...options.hints } : { noteNames: false, fingers: false };
    this.togetherWindowMs = options.togetherWindowMs ?? PRESS_RULES.togetherMs;
    this.moveOnWrong = options.moveOnWrong === true;
    this.links = tieLinks(chart, new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id)));
  }

  setHints(hints: Hints): void {
    this.hints = { ...hints };
  }

  /** Wait mode has no clock; only a chart with nothing to play (a slice of rests) ends here, at once (`completeIfEmpty`). */
  advance(nowMs: number): JudgeEvent[] {
    return this.tracker.completeIfEmpty(nowMs);
  }

  handle(event: NoteEvent): JudgeEvent[] {
    if (event.kind === 'off' || event.velocity === 0) {
      this.held.delete(event.midi);
      return [];
    }
    this.held.add(event.midi);
    if (this.steps.length === 0) return this.tracker.completeIfEmpty(event.timeMs);
    // the same key again within a moment is one press sent twice: never a second note, never a wrong one
    if (this.twice.again(event, doublePressMs(this.repeatGapMs(event.midi)))) return [];
    return this.press(event);
  }

  /** The written gap (ms) to the note the open step awaits on `midi` from the last note on that key, or null. */
  private repeatGapMs(midi: number): number | null {
    // the open step's note on the key, or the next step's when the open step has it pressed already (a repeat played
    // before the other hand's key of the open step, kept for the next step)
    const open = this.steps[this.stepIndex];
    const onKey = (s: typeof open, skipPressed: boolean) => s?.noteIndices.find((i) => !(skipPressed && this.pressed.has(i)) && this.chart.notes[i]!.midi === midi);
    const here = onKey(open, true);
    const step = here === undefined ? this.steps[this.stepIndex + 1] : open;
    const note = here ?? onKey(step, false);
    const gap = note === undefined ? null : this.repeatGaps[note]!;
    return gap === null ? null : heardMs(this.chart, step!.tick) - heardMs(this.chart, step!.tick - gap);
  }

  /** A press that is a note: right, wrong, or nothing (a repeat, a grace, an ornament). */
  private press(event: NoteEvent): JudgeEvent[] {
    const step = this.steps[this.stepIndex];
    if (!step) return [];

    const awaiting = step.noteIndices.filter((i) => !this.pressed.has(i));
    const match = awaiting.find((i) => this.chart.notes[i]!.midi === event.midi);
    const base = { v: JUDGE_EVENT_VERSION, timeMs: event.timeMs, stepIndex: step.index, bar: step.bar, hints: { ...this.hints } } as const;

    if (match === undefined) {
      // whatever lets the key be below, a key of the open ornament keeps it running
      const ornament = ornamentGoesOn(this.ornamentOpen, event.midi, event.timeMs);
      if (ornament) this.ornamentOpen = ornament;
      // A key the chord already has is a harmless repeat, not a mistake. Pressed again a moment later while the other hand's
      // key is still awaited, it is the next step's note when that step has the key: kept and judged there (ft_0_08).
      if (step.noteIndices.some((i) => this.chart.notes[i]!.midi === event.midi)) {
        const next = this.steps[this.stepIndex + 1];
        const firstAt = this.pressedAt.get(event.midi);
        if (next && firstAt !== undefined && event.timeMs - firstAt >= doublePressMs(this.repeatGapMs(event.midi)) && next.noteIndices.some((i) => this.chart.notes[i]!.midi === event.midi)) {
          this.carried = event;
        }
        return [];
      }
      // The grace note before the awaited note is played or not, as the student likes: never wrong, never needed (d121).
      if (this.graces[step.index]!.has(event.midi) || slidOver(this.slides[step.index]!, this.pressed, event.midi)) return [];
      // An ornament is played or not, as the student likes (d306): its notes before the main note, and after it until the next step starts.
      if (this.ornaments[step.index]!.has(event.midi)) return [];
      if (step.index > 0 && this.pressed.size === 0 && this.ornaments[step.index - 1]!.has(event.midi)) return [];
      if (ornament) return [];
      const diagnosis = classifyWrongNote(event.midi, awaiting.map((i) => this.chart.notes[i]!.midi));
      // the first key of a step is the student's try at its time, right or wrong (core_12.AC2)
      const tried = this.stepOnsetMs === null && this.wrongsInStep === 0 ? this.intervalError(step.tick, event.timeMs) : null;
      this.wrongsInStep++;
      this.tracker.recordMistake(step.index);
      const judged: NoteJudged = { ...base, type: 'NoteJudged', verdict: 'wrong', midi: event.midi, ...diagnosis, ...(tried !== null ? { intervalErrorMs: tried } : {}) };
      this.lastJudged = judged;
      if (!this.moveOnWrong) return [judged];
      for (const i of awaiting) this.progress[i] = 'missed';
      // a tied note goes with the note it is tied from: right when that key was pressed, missed when not
      for (const root of step.noteIndices) for (const tied of tieChain(this.links, root)) this.progress[tied] = this.progress[root]!;
      for (const { index, root } of step.unisons) this.progress[index] = this.progress[root]!;
      return [judged, ...this.finishStep(step, event.timeMs)];
    }

    let intervalErrorMs: number | null = null;
    if (this.stepOnsetMs === null) {
      this.stepOnsetMs = event.timeMs;
      intervalErrorMs = this.intervalError(step.tick, event.timeMs);
    }
    const firstTry = this.wrongsInStep === 0;
    this.stepLastPressMs = event.timeMs;
    this.pressed.add(match);
    this.pressedAt.set(event.midi, event.timeMs);
    this.ornamentOpen = openOrnament(this.ornamentOpen, this.ornaments[step.index]!, event.midi, step.index, event.timeMs);
    this.progress[match] = 'correct';
    this.retried[match] = !firstTry;
    this.tracker.recordCorrect(step.index, firstTry, intervalErrorMs, this.hints);
    const judged: NoteJudged = {
      ...base, type: 'NoteJudged', verdict: 'correct', midi: event.midi, noteIndex: match, firstTry, intervalErrorMs,
    };
    this.lastJudged = judged;
    const events: JudgeEvent[] = [judged];

    if (this.pressed.size === step.noteIndices.length) {
      for (const tied of [...step.tiedNoteIndices, ...step.unisons.map((u) => u.index)]) {
        this.progress[tied] = 'correct';
        this.retried[tied] = this.wrongsInStep > 0;
      }
      if (step.hands.length === 2) {
        const together = this.wrongsInStep === 0 && this.stepLastPressMs - this.stepOnsetMs <= this.togetherWindowMs + rollSlackMs(this.rolls, step.noteIndices);
        this.tracker.recordBothHands(step.index, step.noteIndices.length, together);
      }
      // a repeat kept for the next step: judged there, at the time it was pressed
      const carried = this.carried;
      events.push(...this.finishStep(step, event.timeMs));
      if (carried) events.push(...this.press(carried));
    }
    return events;
  }

  /** How far the gap from the last played step to a press at `timeMs` for the step at `tick` is from the written one; null with no step to measure from. */
  private intervalError(tick: number, timeMs: number): number | null {
    if (this.lastOnsetMs === null || this.lastExpectedMs === null || this.lastTick === null) return null;
    // a swing piece's eighths are right at either place (core_09.AC80): the nearer written gap counts
    const playedMs = timeMs - this.lastOnsetMs;
    const swung = heardMs(this.chart, tick) - this.lastExpectedMs;
    const even = tickToMs(this.chart.tempoMap, tick, this.chart.ppq) - tickToMs(this.chart.tempoMap, this.lastTick, this.chart.ppq);
    return playedMs - nearerGapMs(swung, even, playedMs);
  }

  /** The student was away (Kiur's door, the teacher playing): the pause is no gap of the rhythm, which is measured again from the next played step. */
  resumed(): void {
    this.lastOnsetMs = null;
    this.stepSplit = this.stepOnsetMs !== null;
  }

  /** The step is over (all its keys, or a wrong key with `moveOnWrong`): the cursor goes to the next one. */
  private finishStep(step: (typeof this.steps)[number], timeMs: number): JudgeEvent[] {
    // a step left by a wrong key has no onset of its own: the rhythm is measured again from the next played step
    this.lastOnsetMs = this.stepSplit ? null : this.stepOnsetMs;
    this.stepSplit = false;
    this.lastExpectedMs = this.stepOnsetMs === null ? null : heardMs(this.chart, step.tick);
    this.lastTick = this.stepOnsetMs === null ? null : step.tick;
    this.stepOnsetMs = null;
    this.pressed = new Set();
    this.pressedAt = new Map();
    this.carried = null;
    this.wrongsInStep = 0;
    this.stepIndex++;
    return this.tracker.completeStep(step.index, timeMs);
  }

  getState(): PlayState {
    return playStateOf({
      stepIndex: this.stepIndex,
      steps: this.steps,
      pressed: this.pressed,
      progress: this.progress,
      held: this.held,
      lastJudged: this.lastJudged,
      retried: this.retried,
    });
  }
}
