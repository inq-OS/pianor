import { PRESS_RULES } from './pressRules';
import { glissandosOf, meterAt, nearerGapMs, portatoNotes, pulseTicks, rollError, rollPlaces, rollSlackMs, soundingTicks, tieChain, tieLinks, type Chart, type TieLinks } from '../chart';
import type { Transport } from '../transport';
import { classifyWrongNote } from './classify';
import { ResultTracker } from './results';
import { SentTwice } from './sentTwice';
import { buildSteps, stepGraces, stepOrnaments, stepSlides, slidOver, type SlideKeys, type PlayStep } from './steps';
import { DEFAULT_HOLD_RULES, DEFAULT_TEMPO_WINDOWS, RELEASES, followRate, fullHoldMs, holdAgainst, timingOf, weighedGain, windowsAt, type FollowRules, type HoldRules, type TempoWindows } from './timing';
import { doublePressMs, NO_ORNAMENT, openOrnament, ornamentGoesOn, repeatGapTicks } from './wait';
import {
  JUDGE_EVENT_VERSION, type Hints, type JudgeEvent, type NoteEvent, type NoteJudged, type NoteMissed, type NoteProgress, type NoteTiming,
  type PlayMode, type PlayState,
} from './types';
import { playStateOf } from './playState';

export interface TempoModeOptions {
  hints?: Hints;
  windows?: TempoWindows;
  /** Keys of a two-hand step count as played together when pressed within this many ms. Default 300. */
  togetherWindowMs?: number;
  /**
   * The chart is a section that loops (core_03.AC4): after its end the next lap begins at once, so the last step's late
   * window and the first step's early window each take at most half the gap between them, like any two steps.
   */
  loop?: boolean;
  /**
   * Grade how long each note is held (d093, core_01 slice f). On by default; off (the admin switch, core_01.AC9) the judge
   * is exactly that of before slice f: onsets only, results on the last press, no hold in the timings.
   */
  gradeHold?: boolean;
  hold?: HoldRules;
  /**
   * How the clock starts (core_01.AC10). `anyKey` (default): the first key press starts the transport (its count-in) and is
   * not judged. `firstNote`: nothing runs until every key of the first step is down at once; the press that completes it
   * puts that step on the clock there, and its keys are judged on time. Give it a transport with no count-in.
   */
  start?: TempoStart;
  /**
   * The following clock (core_01.AC12): the piece never runs on without the player. A step whose window has run out is
   * waited for instead of missed, every step played puts the clock on its press, and the tempo leans toward the pace
   * played, inside the rules' band. Left out: the strict clock, which never waits.
   */
  follow?: FollowRules;
}

/** How Tempo mode starts: any key starts the count-in, or the first note itself starts the piece (core_01.AC10). */
export type TempoStart = 'anyKey' | 'firstNote';

/** The source of the presses `startWith` hands back to `handle`: no key sent twice. */
const START_REPLAY = 'first-step';

/**
 * How far a press is from its note (ms, negative early). In a swing piece (core_09.AC80) an eighth is right at its swung
 * place, at its even one and anywhere between: a press between them is on time, one outside is counted from the nearer.
 */
export function swingError(pressMs: number, swungMs: number, evenMs: number): number {
  const from = Math.min(swungMs, evenMs);
  const to = Math.max(swungMs, evenMs);
  if (pressMs < from) return pressMs - from;
  if (pressMs > to) return pressMs - to;
  return 0;
}

/** A looped section decides its last holds this long (ms) before the next lap's first window opens. */
const LOOP_WRAP_SLACK_MS = 50;

/** A right note whose key is still down and whose hold is not decided yet. */
interface OpenHold {
  /** Its place among the open holds: its key, or one of its own where no lift of the key ends it (a note with an ornament sign). */
  key: number;
  noteIndex: number;
  stepIndex: number;
  pressMs: number;
  /**
   * When the hold counts as full: the written start plus the full hold (a lost note-off is not waited for beyond it), or
   * a looped section's wrap. A release is graded against this same moment.
   */
  dueMs: number;
  /** A release is graded against this moment: `dueMs`, but under a fermata the note's written length, held on as long as the student likes. */
  fullAtMs: number;
  timing: NoteTiming;
}

/**
 * Tempo mode (`docs/features/core_01-tempo-mode.md`): the piece runs on the clock instead of waiting.
 * - The first key press only starts the transport: one bar is counted in, then tick 0 follows. That press is not judged.
 * - Every step has a window around its time: `windowMs` either side, cut to half the gap to the step before and after,
 *   so the windows of neighbouring steps never overlap and a press belongs to exactly one step.
 * - A right key in the window is judged with its timing (early or late, a score); a wrong key in the window is a wrong note
 *   but time goes on; a key outside every window is ignored, except a right key a moment before its window once the step before
 *   is played, which is early (`mayComeEarly`), and a wrong key while a key of the step before is still
 *   held, which is a stray of that step and a wrong note of it. The score is scaled to the window as cut (`timingOf`). When a window has passed (`advance`), the notes still not
 *   pressed are missed and the step is over: the piece never waits.
 * - Pitch rules (wrong-note reasons, chords, the together bonus) are those of Wait mode.
 * - Holds (d093, unless `gradeHold` is off): a right note's score is its press score times a hold factor (`holdOf`), known
 *   when its key is released or once it has been held long enough (`fullHoldMs` from its written start, so a lost note-off
 *   counts as full). Legato overlap does not matter: each key is graded on its own release. A bar, phrase or piece completes
 *   once every note in it has its hold.
 * - A grace note (d121, core_09.AC33) is never needed: a press of its pitch up to `PRESS_RULES.graceEarlyMs` before its main note's
 *   time is ignored, also while the note before still has its window; a right note of the open step wins over it.
 * - With `follow` (core_01.AC12) the clock follows the player: no note is ever missed. When a step's window runs out the
 *   clock stands at its end until the step is played (a key then is late by the window, never ignored), a right key before
 *   the window is early instead of ignored once the step before is done, each step played
 *   puts the clock on its first press, and the gap from the step before sets the tempo for what comes (`followRate`); a
 *   gap that was waited in sets nothing.
 * - After a fermata (core_09.AC113) the clock stands until the student plays on: the next step has no end to its window, and
 *   its first key puts the clock on that press, on time from the fermata's written end on, held or not. On the strict clock a
 *   wrong key does too, so the piece never stops at a note not found; the following clock waits for the right one anyway.
 * Results come from the shared tracker with timing statistics. Nothing here is punishing: a missed note only scores 0.
 */
export class TempoMode implements PlayMode {
  readonly id = 'tempo';

  private readonly steps: PlayStep[];
  /** Per step, the grace pitches a press may give just before it without being wrong (d121). */
  private readonly graces: ReadonlySet<number>[];
  /** Per step, the pitches its ornament signs use (d306). */
  private readonly ornaments: ReadonlySet<number>[];
  private readonly tracker: ResultTracker;
  private readonly progress: NoteProgress[];
  private readonly timings: (NoteTiming | null)[];
  /** Per chart note: right only after a wrong key in its step, as Wait mode keeps it (d384). */
  private readonly retried: boolean[];
  private readonly held = new Set<number>();
  private readonly windows: TempoWindows;
  private readonly togetherWindowMs: number;
  private readonly loop: boolean;
  private readonly startOn: TempoStart;
  private readonly gradeHold: boolean;
  private readonly holdRules: HoldRules;
  private readonly follow: FollowRules | null;
  /** The following clock: the clock time `advance` last held the open step's window at, and whether that step was waited for. */
  private heldAtMs: number | null = null;
  private waited = false;
  /** The following clock: the last step played in full and its first press. */
  private lastPlayed: { index: number; pressMs: number } | null = null;
  private readonly links: TieLinks;
  /** The places of the notes of rolled chords (core_09.AC95). */
  private readonly rolls: ReturnType<typeof rollPlaces>;
  /** Per step, the keys a glissando runs over (core_09.AC98). */
  private readonly slides: SlideKeys[][];
  /** Per chart note: the tick where it (its tie chain) ends. */
  private readonly endTicks: number[];
  /** Open holds by key: MIDI releases a key before it can be pressed again, so one per key (`OpenHold.key`). */
  private readonly openHolds = new Map<number, OpenHold>();
  /** Per step: holds not decided yet, and whether its window is over. */
  private readonly holdsLeft: number[];
  private readonly stepOver: boolean[];
  private hints: Hints;
  private stepIndex = 0;
  /** The last step after a fermata that the student has gone on with. */
  private wentOnAt = -1;
  /** A key that is the next note's or one more of the ornament under the fermata before it: the key after it tells, or a pause. */
  private perhapsNext: NoteEvent | null = null;
  /** The key pressed last: an ornament goes to and fro, so the same key twice is no part of it. */
  private lastKey: number | null = null;
  private pressed = new Set<number>();
  private pressTimes: number[] = [];
  /** When the beat was, by each press: the press itself, or for a note of a roll the place on the beat it stands for (core_09.AC95). */
  private beatTimes: number[] = [];
  private wrongsInStep = 0;
  private missedInStep = 0;
  private lastJudged: NoteJudged | null = null;
  /** A right key just before its step's window that an ornament may have used: that note after all, early, where no other press comes for it. */
  private beforeWindow: { step: number; event: NoteEvent; releasedMs?: number } | null = null;
  /** Per key its last press, where that counted as no right note. */
  private readonly unused = new Map<number, number>();
  /** When the last step that was played had its last press. */
  private stepPlayedMs = Infinity;
  /** The keys of the last ornament sign played, still open (`openOrnament`). */
  private ornamentOpen = NO_ORNAMENT;
  /** Per chart note, the written ticks from the last note on its key (`repeatGapTicks`). */
  private readonly repeatGaps: (number | null)[];
  /** When each key was last pressed, for a key sent twice (`SentTwice`). */
  private readonly twice = new SentTwice();

  constructor(private readonly chart: Chart, private readonly transport: Transport, options: TempoModeOptions = {}) {
    this.steps = buildSteps(chart);
    transport.waitForPlayer(this.steps.map((s) => s.tick));
    this.graces = stepGraces(chart, this.steps);
    this.ornaments = stepOrnaments(chart, this.steps);
    this.repeatGaps = repeatGapTicks(chart, this.steps);
    this.gradeHold = options.gradeHold !== false && RELEASES.told;
    this.holdRules = options.hold ?? DEFAULT_HOLD_RULES;
    this.tracker = new ResultTracker(chart, this.steps, true, this.gradeHold);
    const links = tieLinks(chart, new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id)));
    this.links = links;
    this.rolls = rollPlaces(chart);
    this.slides = stepSlides(chart, this.steps);
    const slidFrom = new Set(glissandosOf(chart).map((g) => g.from));
    const portato = portatoNotes(chart);
    this.endTicks = chart.notes.map((note, i) => {
      const last = tieChain(links, i).at(-1);
      const end = last === undefined ? note : chart.notes[last]!;
      // the hand leaves the first key of a glissando as soon as it slides (core_09.AC98)
      if (slidFrom.has(last ?? i)) return end.tick + 1;
      // a staccato note is held in full once held for the length it sounds (core_09.AC79), a portato one likewise (ft_1_60.AC11)
      return end.tick + soundingTicks(end.dur, note.articulations, portato.has(i));
    });
    // a note whose key the music strikes again before it ends (another voice or hand on the same key) can only be held until
    // then: its value ends there (found by the auto-player's timing truth in imported pieces)
    const played = new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
    const byKey = new Map<number, number[]>();
    // only a note that is pressed strikes the key: a tie's continuation (of this note or another voice's) is no strike
    chart.notes.forEach((n, i) => {
      if (played.has(n.track) && !links.continuations.has(i)) byKey.set(n.midi, [...(byKey.get(n.midi) ?? []), n.tick]);
    });
    this.endTicks = this.endTicks.map((end, i) => {
      const note = chart.notes[i]!;
      const again = (byKey.get(note.midi) ?? []).filter((t) => t > note.tick && t < end);
      return again.length > 0 ? Math.min(...again) : end;
    });
    this.holdsLeft = this.steps.map(() => 0);
    this.stepOver = this.steps.map(() => false);
    this.progress = chart.notes.map(() => 'pending');
    this.timings = chart.notes.map(() => null);
    this.retried = chart.notes.map(() => false);
    this.hints = options.hints ? { ...options.hints } : { noteNames: false, fingers: false };
    this.windows = options.windows ?? DEFAULT_TEMPO_WINDOWS;
    this.togetherWindowMs = options.togetherWindowMs ?? PRESS_RULES.togetherMs;
    this.loop = options.loop === true;
    this.startOn = options.start ?? 'anyKey';
    this.follow = options.follow ?? null;
  }

  setHints(hints: Hints): void {
    this.hints = { ...hints };
  }

  /** Clock time of a step; only valid once the transport has started. */
  private timeOf(index: number): number {
    return this.transport.timeOfTick(this.steps[index]!.tick)!;
  }

  /** The time from tick `from` to `to` on the clock with no fermata held between them, at the even places. */
  private spanMs(from: number, to: number): number {
    return this.evenTimeOf(to) - this.evenTimeOf(from) - this.transport.heldMs(from, to);
  }

  /** How long a fermata is held before step `index`, on the clock. */
  private heldBeforeMs(index: number): number {
    return index === 0 || index >= this.steps.length ? 0 : this.transport.heldMs(this.steps[index - 1]!.tick, this.steps[index]!.tick);
  }

  /** Whether step `index` comes after a fermata, whatever it was held. */
  private afterFermata(index: number): boolean {
    return index > 0 && this.transport.stopsBetween(this.steps[index - 1]!.tick, this.steps[index]!.tick);
  }

  /** Whether the clock stands at a fermata before step `index` until the student plays on. */
  private standsBefore(index: number): boolean {
    return index > this.wentOnAt && this.afterFermata(index);
  }

  /** The step after a fermata is begun by `event`: the clock goes on from that press, or from the fermata's written end when it came sooner. */
  private playOn(step: PlayStep, event: NoteEvent, rightKey: boolean): void {
    if (!this.standsBefore(step.index)) return;
    // an ornament sign on the note begins it too, though on another key (d306)
    if (!rightKey && this.ornamentedNote(step, step.noteIndices, event.midi) === undefined) {
      if (this.follow) return;
      const again = this.steps[step.index - 1]!.noteIndices.some((i) => this.chart.notes[i]!.midi === event.midi);
      if (again || this.isGracePress(event.midi, event.timeMs) || this.isOrnamentPress(event.midi, event.timeMs)) return;
    }
    this.transport.holdUntil(step.tick, Math.max(event.timeMs, this.timeOf(step.index) - this.heldBeforeMs(step.index)), true);
    this.wentOnAt = step.index;
  }

  /** How long the beat before `tick` lasts on the clock, which the student waited by; the first beat's own for a note in it. */
  private beatMs(tick: number): number {
    const beat = pulseTicks(meterAt(this.chart.meterMap, tick), this.chart.ppq), from = Math.max(0, tick - beat);
    return this.spanMs(from, from + beat);
  }

  /** A looped section: the time from its last step to the next lap's first step (the end of the chart, then its first step again). */
  private wrapGapMs(): number {
    const last = this.steps[this.steps.length - 1]!;
    const endTick = this.chart.bars[this.chart.bars.length - 1]!.endTick;
    return this.transport.timeOfTick(endTick)! - this.timeOf(last.index) + this.timeOf(0) - this.transport.timeOfTick(0)!;
  }

  /** The clock times between which a press belongs to step `index`. */
  private windowOf(index: number): { from: number; to: number } {
    const at = this.timeOf(index), held = this.heldBeforeMs(index);
    const wrap = this.loop ? this.wrapGapMs() / 2 : Infinity;
    const early = index === 0 ? Math.min(this.windows.windowMs, wrap) : Math.min(this.windows.windowMs, (at - held - this.timeOf(index - 1)) / 2);
    if (this.standsBefore(index)) return { from: at - held - early, to: Infinity };
    const late = index + 1 === this.steps.length ? Math.min(this.windows.windowMs, wrap) : Math.min(this.windows.windowMs, (this.timeOf(index + 1) - this.heldBeforeMs(index + 1) - at) / 2);
    return { from: at - held - early, to: at + late };
  }

  /** A looped section: when the next lap's first window opens. Every hold is decided by then, so the lap can wrap on. */
  private nextLapOpensMs(): number {
    const endMs = this.transport.timeOfTick(this.chart.bars[this.chart.bars.length - 1]!.endTick)!;
    return endMs + this.timeOf(0) - this.transport.timeOfTick(0)! - Math.min(this.windows.windowMs, this.wrapGapMs() / 2);
  }

  /** The open hold that is due first, if any. */
  private nextDueHold(): OpenHold | undefined {
    let first: OpenHold | undefined;
    for (const open of this.openHolds.values()) if (first === undefined || open.dueMs < first.dueMs) first = open;
    return first;
  }

  advance(nowMs: number): JudgeEvent[] {
    // nothing to play (a slice of rests): over at once, the clock started or not, so no start rule waits for a first note
    if (this.steps.length === 0) return this.tracker.completeIfEmpty(nowMs);
    const events: JudgeEvent[] = [];
    if (!this.transport.started) return events;
    if (this.perhapsNext && nowMs - this.perhapsNext.timeMs > PRESS_RULES.ornamentPauseMs) events.push(...this.playPerhaps());
    // windows that close and holds that fall due, in time order
    for (;;) {
      const step = this.steps[this.stepIndex];
      const to = step ? this.windowOf(step.index).to : Infinity;
      const due = this.nextDueHold();
      if (due && due.dueMs <= nowMs && due.dueMs <= to) events.push(...this.decideHold(due, due.dueMs, true));
      else if (step && nowMs > to && this.follow) {
        if (this.heldAtMs === nowMs) break; // held already: rounding may leave the window a hair short of now
        this.waitFor(step, nowMs, to);
      } else if (step && nowMs > to) events.push(...this.closeStep(step, to));
      else break;
    }
    // held longer than written: the note after the fermata is due when the student plays it
    const open = this.steps[this.stepIndex];
    if (open && this.standsBefore(open.index) && nowMs > this.timeOf(open.index)) this.transport.holdUntil(open.tick, nowMs, false);
    return events;
  }

  /** The following clock stands at the end of the open step's window, and either clock at the note after a fermata, also in the moment before `advance` is told so. */
  standsAt(nowMs: number): number {
    const step = this.steps[this.stepIndex];
    if (step && this.transport.started && this.standsBefore(step.index)) return Math.min(nowMs, this.timeOf(step.index));
    return this.follow && step && this.transport.started ? Math.min(nowMs, this.windowOf(step.index).to) : nowMs;
  }

  /** The following clock: the window of `step` ran out at `to`, so the clock stands there, the window's end staying at now. */
  private waitFor(step: PlayStep, nowMs: number, to: number): void {
    this.transport.follow(step.tick, nowMs - (to - this.timeOf(step.index)));
    this.heldAtMs = nowMs;
    this.waited = true;
  }

  /** When `tick` is due on the clock with even eighths. */
  private evenTimeOf(tick: number): number {
    return this.transport.evenTimeOfTick(tick)!;
  }

  /** The following clock: `step` is played, so the clock is on its first press, at the tempo its gap asks for. */
  private followStep(step: PlayStep): void {
    const first = Math.min(...this.pressTimes);
    // a roll begun early keeps its beat, one begun late sets it; a step waited for has no beat to stand against, so its first press is the beat
    const pressMs = this.waited ? first : Math.max(first, Math.min(...this.beatTimes));
    let rate = this.transport.rate, early = 0;
    const last = this.lastPlayed;
    // a gap over a fermata is the student's own and says nothing of the pace
    if (last && !this.waited && !this.afterFermata(step.index) && pressMs > last.pressMs) {
      // the gap at the set tempo; in a swing piece the one it was played nearer to, swung or even (core_09.AC80)
      const heard = (this.timeOf(step.index) - this.timeOf(last.index)) * rate;
      const even = (this.evenTimeOf(step.tick) - this.evenTimeOf(this.steps[last.index]!.tick)) * rate;
      const written = nearerGapMs(heard, even, (pressMs - last.pressMs) * rate);
      const beat = this.spanMs(step.tick, step.tick + pulseTicks(meterAt(this.chart.meterMap, step.tick), this.chart.ppq)) * rate;
      rate = followRate(rate, written / (pressMs - last.pressMs), weighedGain(this.follow!, written, beat));
      // an off-beat eighth played even: its even place is on the press, so the next beat is due where it was
      if (written !== heard) early = (this.timeOf(step.index) - this.evenTimeOf(step.tick)) * this.transport.rate / rate;
    }
    this.transport.follow(step.tick, pressMs + early, rate);
    this.lastPlayed = { index: step.index, pressMs };
    this.waited = false;
    this.heldAtMs = null;
  }

  /** The hold of `open` is known at `timeMs`: `full` (held long enough, or its note-off was lost) or released then. */
  private decideHold(open: OpenHold, timeMs: number, full: boolean): JudgeEvent[] {
    this.openHolds.delete(open.key);
    const { timing } = open;
    const hold = holdAgainst(full ? Infinity : timeMs - open.pressMs, open.fullAtMs - open.pressMs, this.holdRules);
    // rounded down, so a hold short of full never shows the full press score
    const score = Math.floor(timing.score * hold.factor);
    this.timings[open.noteIndex] = { ...timing, score, pressScore: timing.score, hold: hold.hold };
    this.tracker.recordTiming(open.stepIndex, timing.errorMs, timing.verdict, score);
    this.tracker.recordHold(open.stepIndex, hold.hold === 100);
    this.holdsLeft[open.stepIndex]!--;
    return this.completeIfDone(open.stepIndex, timeMs);
  }

  /** A step's results are in once its window is over and all its holds are known. */
  private completeIfDone(stepIndex: number, timeMs: number): JudgeEvent[] {
    if (!this.stepOver[stepIndex] || this.holdsLeft[stepIndex]! > 0) return [];
    return this.tracker.completeStep(stepIndex, timeMs);
  }

  /** The window of `step` is over: what is still not pressed is missed. */
  private closeStep(step: PlayStep, timeMs: number): JudgeEvent[] {
    const events: JudgeEvent[] = [];
    // nothing else came for it: a key just before the window that an ornament may have used was this note after all, a little early
    if (this.beforeWindow?.step === step.index) {
      const { event, releasedMs } = this.beforeWindow;
      this.beforeWindow = null;
      events.push(...this.press(event, true));
      // let go before it counted: held until then
      const open = releasedMs === undefined ? undefined : this.openHolds.get(event.midi);
      if (open) events.push(...this.decideHold(open, releasedMs!, false));
      if (this.stepIndex !== step.index) return events;
    }
    for (const index of step.noteIndices) {
      if (this.pressed.has(index)) continue;
      this.progress[index] = 'missed';
      this.tracker.recordMissed(step.index);
      this.missedInStep++;
      const missed: NoteMissed = {
        v: JUDGE_EVENT_VERSION, type: 'NoteMissed', timeMs, midi: this.chart.notes[index]!.midi, noteIndex: index, stepIndex: step.index,
        bar: step.bar, hints: { ...this.hints },
      };
      events.push(missed);
    }
    return events.concat(this.finishStep(step, timeMs));
  }

  private finishStep(step: PlayStep, timeMs: number): JudgeEvent[] {
    // a tied note goes with the note it is tied from: right when that key was pressed, missed when not
    for (const root of step.noteIndices) for (const tied of tieChain(this.links, root)) {
      this.progress[tied] = this.progress[root]!;
      this.retried[tied] = this.retried[root]!;
    }
    // a key written in two voices at once goes with its pressed note
    for (const { index, root } of step.unisons) {
      this.progress[index] = this.progress[root]!;
      this.timings[index] = this.timings[root]!;
      this.retried[index] = this.retried[root]!;
    }
    if (step.hands.length === 2) {
      const spread = this.pressTimes.length > 0 ? Math.max(...this.pressTimes) - Math.min(...this.pressTimes) : 0;
      const together = this.wrongsInStep === 0 && this.missedInStep === 0 && spread <= this.togetherWindowMs + rollSlackMs(this.rolls, step.noteIndices);
      this.tracker.recordBothHands(step.index, step.noteIndices.length, together);
    }
    this.beforeWindow = null;
    this.stepPlayedMs = this.pressTimes.length > 0 ? Math.max(...this.pressTimes) : Infinity;
    this.stepIndex++;
    this.pressed = new Set();
    this.pressTimes = [];
    this.beatTimes = [];
    this.wrongsInStep = 0;
    this.missedInStep = 0;
    this.stepOver[step.index] = true;
    return this.completeIfDone(step.index, timeMs);
  }

  handle(event: NoteEvent): JudgeEvent[] {
    if (event.kind === 'off' || event.velocity === 0) {
      this.held.delete(event.midi);
      if (!this.gradeHold || !this.transport.started) return []; // without hold grading a release changes nothing
      const events = this.advance(event.timeMs);
      if (this.beforeWindow?.event.midi === event.midi) this.beforeWindow.releasedMs = event.timeMs;
      const open = this.openHolds.get(event.midi);
      return open ? events.concat(this.decideHold(open, event.timeMs, false)) : events;
    }
    this.held.add(event.midi);
    if (this.sentTwice(event)) return [];
    if (!this.transport.started) return this.startWith(event);
    const events = this.advance(event.timeMs);
    // a key pressed again with no note-off between (a lost one): its last note was held until now
    const unreleased = this.openHolds.get(event.midi);
    if (unreleased) events.push(...this.decideHold(unreleased, event.timeMs, false));
    // a key outside the ornament: what came before it was the next note
    if (this.perhapsNext && !this.ornamentOpen.keys.has(event.midi)) events.push(...this.playPerhaps());
    this.perhapsNext = null;
    const ornament = this.maybeOrnament(event);
    this.lastKey = event.midi;
    if (ornament) {
      this.keepOrnament(event);
      // back on its own note the ornament may rest there: only its neighbour may be the next note
      const own = this.steps[this.stepIndex - 1]!.noteIndices.some((i) => this.chart.notes[i]!.midi === event.midi);
      if (!own) this.perhapsNext = event;
      return events;
    }
    const judged = this.press(event);
    if (judged.some((e) => e.type === 'NoteJudged' && e.verdict === 'correct')) this.unused.delete(event.midi);
    else this.unused.set(event.midi, event.timeMs);
    return events.concat(judged);
  }

  /** The key held back was the note after the fermata: judged at its own time. */
  private playPerhaps(): JudgeEvent[] {
    const event = this.perhapsNext!;
    this.perhapsNext = null;
    return this.press(event);
  }

  /** Whether a right key for the note after a fermata may as well be the ornament under it, still running (d306). */
  private maybeOrnament(event: NoteEvent): boolean {
    const step = this.steps[this.stepIndex];
    if (!step || !this.standsBefore(step.index) || !step.noteIndices.some((i) => this.chart.notes[i]!.midi === event.midi)) return false;
    return this.lastKey !== event.midi && this.ornamentOpen.keys.has(event.midi) && event.timeMs - this.ornamentOpen.lastMs <= PRESS_RULES.ornamentPauseMs;
  }

  /**
   * Whether a right key before the window of `step`, which opened at `from`, is that step's note played early. On the following
   * clock any is. On the strict one it is when it comes only `PRESS_RULES.earlySlackMs` before, and can be nothing else: the
   * window there is only cut for the step before, and that one is played, be it a little early itself. So at speed a hand a little ahead is early, not missed.
   */
  private mayComeEarly(step: PlayStep, event: NoteEvent, from: number): boolean {
    return (this.follow !== null && step.index > 0) || (this.justBefore(step, event, from) && !this.isOrnamentPress(event.midi, event.timeMs));
  }

  /**
   * Whether, on the strict clock, a key before the window of `step` belongs to that step because another of its keys came early already: a chord
   * is one strike, so its other keys, the wrong ones too, are judged with it. A grace's or an ornament's key, and one only the step before has, stay no note.
   * The following clock may begin a step long before its time, where a wrong key or a grace is not to be told from play on the way.
   */
  private goesWithBegun(step: PlayStep, event: NoteEvent, rightKey: boolean): boolean {
    if (this.follow !== null || this.pressed.size === 0 || this.isGracePress(event.midi, event.timeMs) || this.isOrnamentPress(event.midi, event.timeMs)) return false;
    return rightKey || !this.steps[step.index - 1]?.noteIndices.some((i) => this.chart.notes[i]!.midi === event.midi);
  }

  /** Whether `event` comes as little before the window of `step` as an early hand does, and is no key of the note before or of a grace. */
  private justBefore(step: PlayStep, event: NoteEvent, from: number): boolean {
    if (step.index === 0) return false;
    const before = this.steps[step.index - 1]!;
    return event.timeMs >= Math.max(from - PRESS_RULES.earlySlackMs, Math.min(this.timeOf(before.index), this.stepPlayedMs))
      && !before.noteIndices.some((i) => this.chart.notes[i]!.midi === event.midi)
      && !this.isGracePress(event.midi, event.timeMs);
  }

  /**
   * Whether a right key for the note after a fermata is the note under it, struck too late to count: that one was missed on the
   * same key and not for a press too early, its time is no further back than a window reaches, and the next note's place with no
   * hold is still further off than a hand comes early. Taken for the next note it would start the clock too soon, and the notes after it would all be missed.
   */
  private lateForFermata(step: PlayStep, event: NoteEvent): boolean {
    if (!this.standsBefore(step.index) || event.timeMs >= this.timeOf(step.index) - this.heldBeforeMs(step.index) - PRESS_RULES.earlySlackMs) return false;
    const before = this.steps[step.index - 1]!;
    const heldAt = this.timeOf(before.index), { windowMs } = this.windows;
    if (event.timeMs > heldAt + windowMs || (this.unused.get(event.midi) ?? -Infinity) > heldAt - windowMs) return false;
    return before.noteIndices.some((i) => this.chart.notes[i]!.midi === event.midi && this.progress[i] === 'missed');
  }

  /** A key judged against the open step. */
  private press(event: NoteEvent, sure = false): JudgeEvent[] {
    const events: JudgeEvent[] = [];
    const step = this.steps[this.stepIndex];
    if (!step) return events;
    const { from, to } = this.windowOf(step.index);
    if (this.lateForFermata(step, event)) return events;
    // not for any step: ignored. The following clock keeps the open step's window open, so no key is too late for it,
    // and once the step before is done none is too early either (the count-in before the first step is still no note)
    const rightKey = step.noteIndices.some((i) => !this.pressed.has(i) && this.chart.notes[i]!.midi === event.midi);
    this.keepOrnament(event);
    const early = !sure && event.timeMs < from && !this.goesWithBegun(step, event, rightKey) && !(rightKey && this.mayComeEarly(step, event, from)); // a wrong key before the window stays no note
    if (early && rightKey && this.justBefore(step, event, from)) this.beforeWindow = { step: step.index, event };
    if (early && !rightKey) {
      const stray = this.strayAfter(event);
      if (stray) return [...events, stray];
    }
    if (early || (event.timeMs > to && !this.follow)) return events;
    this.playOn(step, event, rightKey);

    const awaiting = step.noteIndices.filter((i) => !this.pressed.has(i));
    // an ornament sign begun in its note's window plays that note (d306): a turn starts on its upper key, so the written key
    // itself may come only after the window closed
    const match = awaiting.find((i) => this.chart.notes[i]!.midi === event.midi) ?? this.ornamentedNote(step, awaiting, event.midi);
    const base = { v: JUDGE_EVENT_VERSION, timeMs: event.timeMs, stepIndex: step.index, bar: step.bar, hints: { ...this.hints } } as const;

    const at = this.timeOf(step.index);
    const evenAt = this.transport.evenTimeOfTick(step.tick)!;
    const pressError = swingError(event.timeMs, at, evenAt);
    if (match === undefined) {
      if (step.noteIndices.some((i) => this.chart.notes[i]!.midi === event.midi)) return events; // a repeat of a note already played
      if (this.isGracePress(event.midi, event.timeMs)) return events; // played or not as the student likes (d121)
      if (this.isOrnamentPress(event.midi, event.timeMs)) return events; // an ornament is optional too (d306)
      const diagnosis = classifyWrongNote(event.midi, awaiting.map((i) => this.chart.notes[i]!.midi));
      this.wrongsInStep++;
      this.tracker.recordMistake(step.index);
      const judged: NoteJudged = { ...base, type: 'NoteJudged', verdict: 'wrong', midi: event.midi, ...diagnosis, intervalErrorMs: pressError };
      this.lastJudged = judged;
      return [...events, judged];
    }

    // a rolled chord's notes come one after another (core_09.AC95)
    const errorMs = rollError(pressError, this.rolls.get(match));
    // scored against the window as it was cut on that side, from the place the error is counted from (the nearer of a swing
    // eighth's two); a note the following clock waited for is late, whatever its window
    const scored = timingOf(errorMs, windowsAt(this.beatMs(step.tick), this.windows), errorMs < 0 ? Math.min(at, evenAt) - from : to - Math.max(at, evenAt));
    const timing: NoteTiming = this.follow && this.waited ? { ...scored, verdict: 'late', score: 0 } : scored;
    const firstTry = this.wrongsInStep === 0;
    this.pressed.add(match);
    this.pressTimes.push(event.timeMs);
    this.beatTimes.push(event.timeMs - pressError + errorMs);
    this.ornamentOpen = openOrnament(this.ornamentOpen, this.ornaments[step.index]!, event.midi, step.index, event.timeMs);
    this.progress[match] = 'correct';
    this.retried[match] = !firstTry;
    this.tracker.recordCorrect(step.index, firstTry, errorMs, this.hints);
    if (this.gradeHold) {
      this.timings[match] = { ...timing, pressScore: timing.score };
      this.openHold(match, step.index, event.timeMs, timing);
    } else {
      this.timings[match] = timing;
      this.tracker.recordTiming(step.index, errorMs, timing.verdict, timing.score);
    }
    const judged: NoteJudged = {
      ...base, type: 'NoteJudged', verdict: 'correct', midi: event.midi, noteIndex: match, firstTry, intervalErrorMs: errorMs, timing,
    };
    this.lastJudged = judged;
    events.push(judged);
    if (this.pressed.size === step.noteIndices.length) {
      if (this.follow) this.followStep(step);
      events.push(...this.finishStep(step, event.timeMs));
    }
    return events;
  }

  /** The gap (ms on the clock) to the note the open step awaits on `midi` from the last note on that key, or null (`doublePressMs`). */
  private repeatGapMs(midi: number): number | null {
    // the open step's note on the key, or the next step's when the open step has it pressed already (a repeat played
    // before the other hand's key of the open step, kept for the next step)
    const open = this.steps[this.stepIndex];
    const onKey = (s: typeof open, skipPressed: boolean) => s?.noteIndices.find((i) => !(skipPressed && this.pressed.has(i)) && this.chart.notes[i]!.midi === midi);
    const here = onKey(open, true);
    const step = here === undefined ? this.steps[this.stepIndex + 1] : open;
    const note = here ?? onKey(step, false);
    const gap = note === undefined ? null : this.repeatGaps[note]!;
    if (gap === null || !this.transport.started) return null;
    const from = step!.tick - gap, ms = this.transport.timeOfTick(step!.tick)! - this.transport.timeOfTick(from)! - this.transport.heldMs(from, step!.tick);
    // the following clock may have slowed for a late note just before: no longer than the gap at the set tempo
    return ms * Math.min(1, this.transport.rate);
  }

  /** The same key again within a moment is one press sent twice, as in Wait mode (ft_0_08). */
  private sentTwice(event: NoteEvent): boolean {
    return this.twice.again(event, doublePressMs(this.repeatGapMs(event.midi))) && event.source !== START_REPLAY;
  }

  /**
   * A key press before the start. `anyKey`: it starts the count-in and is not a note. `firstNote`: once every key of the
   * first step is down, the clock starts with that step at this press, and each of its keys is judged as pressed now (they
   * set the time, so they are on time); any other key is ignored.
   */
  private startWith(event: NoteEvent): JudgeEvent[] {
    if (this.steps.length === 0) return this.advance(event.timeMs); // nothing to play: over at once
    if (this.startOn === 'anyKey') {
      this.transport.start(event.timeMs);
      return [];
    }
    const first = this.steps[0];
    if (!first) return [];
    const keys = [...new Set(first.noteIndices.map((i) => this.chart.notes[i]!.midi))];
    if (!keys.every((midi) => this.held.has(midi))) return [];
    this.transport.startAtTick(first.tick, event.timeMs);
    return keys.flatMap((midi) => this.handle({ ...event, kind: 'on', midi, source: START_REPLAY }));
  }

  /**
   * A wrong key pressed before the open step's window while the step before still has a key held (its results are not in):
   * a stray key with that note or chord, so a wrong note of that step (core_01 rule 3). A key of either step, a grace or an
   * ornament is no stray. Without hold grading a step's results are in at its last press, so nothing counts as a stray. Known gap: in a looped
   * section a stray after the last step, once the next lap's first window is open, is not looked for.
   */
  private strayAfter(event: NoteEvent): NoteJudged | null {
    const step = this.steps[this.stepIndex - 1];
    if (!step || this.holdsLeft[step.index]! === 0) return null;
    const open = this.steps[this.stepIndex];
    const keyOf = (s: PlayStep | undefined) => s !== undefined && s.noteIndices.some((i) => this.chart.notes[i]!.midi === event.midi);
    if (keyOf(step) || keyOf(open)) return null;
    if (this.isGracePress(event.midi, event.timeMs) || this.isOrnamentPress(event.midi, event.timeMs)) return null;
    const diagnosis = classifyWrongNote(event.midi, step.noteIndices.map((i) => this.chart.notes[i]!.midi));
    this.tracker.recordMistake(step.index);
    const judged: NoteJudged = {
      v: JUDGE_EVENT_VERSION, type: 'NoteJudged', verdict: 'wrong', timeMs: event.timeMs, stepIndex: step.index, bar: step.bar,
      hints: { ...this.hints }, midi: event.midi, ...diagnosis,
    };
    this.lastJudged = judged;
    return judged;
  }

  /** A press of `midi` at `timeMs` is the grace note of the open step or a later one: at most `PRESS_RULES.graceEarlyMs` before its time. */
  private isGracePress(midi: number, timeMs: number): boolean {
    // before the note after a fermata its grace may come at any moment
    if (this.stepIndex < this.steps.length && this.standsBefore(this.stepIndex) && this.graces[this.stepIndex]!.has(midi)) return true;
    // the keys of a glissando, from its first note's time on
    if (slidOver(this.slides[this.stepIndex] ?? [], this.pressed, midi)) return true;
    for (let i = this.stepIndex; i < this.steps.length; i++) {
      const at = this.timeOf(i);
      if (at - PRESS_RULES.graceEarlyMs > timeMs) return false; // this step and every later one are too far ahead
      if (timeMs <= at && this.graces[i]!.has(midi)) return true;
    }
    return false;
  }

  /** The ornament sign written on a note, if any. */
  private signOf(noteIndex: number): NonNullable<Chart['ornaments']>[number] | undefined {
    const n = this.chart.notes[noteIndex]!;
    return (this.chart.ornaments ?? []).find((o) => o.track === n.track && o.voice === n.voice && o.tick === n.tick);
  }

  /** The awaited note of `step` whose ornament sign uses `midi`, if any (`ornamentNotes` of d306). */
  private ornamentedNote(step: PlayStep, awaiting: readonly number[], midi: number): number | undefined {
    if (!this.ornaments[step.index]!.has(midi)) return undefined;
    return awaiting.find((i) => {
      const sign = this.signOf(i);
      return sign !== undefined && (sign.upper?.midi === midi || sign.lower?.midi === midi);
    });
  }

  /** Whatever becomes of the key, one of the open ornament keeps it running: the awaited note too, pressed before its window. */
  private keepOrnament(event: NoteEvent): void {
    this.ornamentOpen = ornamentGoesOn(this.ornamentOpen, event.midi, event.timeMs) ?? this.ornamentOpen;
  }

  /**
   * A press of `midi` at `timeMs` is a note of an ornament sign (core_09.AC65, d306): a pitch the sign uses, from
   * `PRESS_RULES.graceEarlyMs` before its note's time to the next step's time, on the step before the open one or the open one.
   */
  private isOrnamentPress(midi: number, timeMs: number): boolean {
    if (ornamentGoesOn(this.ornamentOpen, midi, timeMs)) return true;
    for (let i = Math.max(0, this.stepIndex - 1); i <= this.stepIndex && i < this.steps.length; i++) {
      if (!this.ornaments[i]!.has(midi)) continue;
      const end = i + 1 < this.steps.length ? this.timeOf(i + 1) : Infinity;
      if (timeMs >= this.timeOf(i) - PRESS_RULES.graceEarlyMs && timeMs <= end) return true;
    }
    return false;
  }

  private openHold(noteIndex: number, stepIndex: number, pressMs: number, timing: NoteTiming): void {
    const writtenMs = this.timeOf(stepIndex);
    // the following clock goes on from an early press, so the note's length is counted from that press, not from where the
    // clock stood before it
    const startMs = this.follow ? Math.min(writtenMs, pressMs) : writtenMs;
    const endTick = this.endTicks[noteIndex]!;
    const stepTick = this.steps[stepIndex]!.tick;
    // a swing eighth may be played even too (core_09.AC80): its value is the shorter of the two
    // a fermata at its end is the student's to hold: the written length is full, and the hold is waited for as long as written
    const held = this.transport.heldMs(stepTick, endTick);
    const valueMs = Math.min(this.transport.timeOfTick(endTick)! - writtenMs - held, this.spanMs(stepTick, endTick));
    let fullAtMs = startMs + fullHoldMs(valueMs, this.holdRules), dueMs = fullAtMs + held;
    // AX-3 provisional: a looped section's last notes count as full once held to the wrap (at most 50 ms before the next
    // lap's first window opens, never before the last window closes), so the scene has wrapped on before that lap's first
    // press; a release before then is graded against that same moment
    if (this.loop) {
      const wrapMs = Math.max(this.windowOf(this.steps.length - 1).to, this.nextLapOpensMs() - LOOP_WRAP_SLACK_MS);
      dueMs = Math.min(dueMs, wrapMs);
      fullAtMs = Math.min(fullAtMs, wrapMs);
    }
    // a trill or turn lifts its own key again and again, so its note has no length to grade: no lift ends its hold, and played or
    // left out it scores the same (core_09.AC65). It stays open for its length all the same: a wrong key in it is a stray of it
    const key = this.signOf(noteIndex) ? -1 - noteIndex : this.chart.notes[noteIndex]!.midi;
    this.openHolds.set(key, { key, noteIndex, stepIndex, pressMs, dueMs: Math.max(dueMs, pressMs), fullAtMs: Math.max(fullAtMs, pressMs), timing });
    this.holdsLeft[stepIndex]!++;
  }

  getState(): PlayState {
    return playStateOf({
      stepIndex: this.stepIndex,
      steps: this.steps,
      pressed: this.pressed,
      progress: this.progress,
      held: this.held,
      lastJudged: this.lastJudged,
      timings: this.timings,
      retried: this.retried,
    });
  }
}
