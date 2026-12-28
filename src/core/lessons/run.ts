/**
 * One play of a lesson (ft_1_39, core_17): its steps in the order written, whatever their kinds and number (ft_1_43.AC2: a
 * teacher's lesson plays as written). A step with a task asks the student to play: the step's notes (its own staff, keys
 * or sound, else the last staff before it), or items made by a generator, so many of them or, with no count, until a clean
 * run. A step without one is watched (Kiur plays a show's notes) and the student goes on (`next`). The light is the kind's:
 * lit in Copy and the pitfall, fading in Try, none elsewhere; a keys block lights its keys too. The step with a counted task
 * (the check) gives the medal. Each finished step with a play becomes one evidence record (`takeEvidence`, core_14 rule 2).
 * The scene draws it and plays Kiur's show; this decides. Time is the injected clock's, in ms. Pure: no DOM, no engine.
 * Never saved.
 */
import { midiToSpelling } from '../chart/pitch';
import { classifyWrongNote } from '../judge/classify';
import type { NoteEvent, WrongReason } from '../judge/types';
import type { Evidence } from '../knowledge/evidence';
import { AnswerTally } from '../knowledge/tally';
import { medalOf, type Medal } from '../learn/progress';
import { flatPay, type LinePay } from '../progression/playXp';
import { skillOfTopic } from '../progression/skillLevels';
import { standingMarks, lessonItems, playedAs, spellingsOf, type LessonItem, type LessonItems, type LessonMark } from './lesson';
import { writingOf, type Block, type FingerMarkBlock, type KeptStroke, type LessonSource, type PickKind, type PickOption, type StepKind } from './source';
import { rhythmItems, strikes } from './rhythm';
import { asWritten, startsShown, strikeLeft, strikesOf, takeKey } from './strikes';
import { KEY_RANGE, type PitfallReason, type StaffWriting, wrongArcs, wrongChange } from './parts';
import { waysOf, type StepWay } from './flow';
import { onRoot, rootGroups, strokesAsWritten, type RootGroup } from './roots';
import { PlayedPick, pickOrder } from './pick';
import { trillGoesTo } from './ornament';
import { PHRASE_FIELDS, phraseWriting, wrongPhrase } from './phrase';
import { soundsOf } from './sounds';
import { holdAsks, onHeads, touchedAs, waitsForRelease, type KeyHeld, type NoteTouched } from './touch';
import { RELEASES } from '../judge/timing';
import type { MarksMode } from '../layout/fingerMarks';

export type LessonStep = StepKind | 'done';

type Task = Extract<Block, { type: 'task' }>;
/** A step as the runner plays it: its kind, words, notes (its own staff, or the last one before it), lit keys, sound and task. */
export interface PlayedStep {
  kind: StepKind;
  /** The evidence's name for the step: its id, else its kind. */
  ref: string;
  /** The first words said (a string key in a shipped lesson, the teacher's own words otherwise, d326). */
  say: string | null;
  staff: ({ notes: number[]; marks: LessonMark[] } & StaffWriting) | null;
  /** True when the staff is the step's own, not the one before it. */
  ownStaff: boolean;
  keys: number[];
  sound: { notes: number[]; shown: boolean } | null;
  /** The step's own finger marks (ft_1_44) and how they treat the marks before them; null when it places none. */
  fingers: { marks: FingerMarkBlock[]; mode: MarksMode } | null;
  task: Task | null;
  /** What stands in the light, the rest of the picture dimmed (core_17 rule 11); null when nothing is dimmed. */
  spotlight: Pick<Extract<Block, { type: 'spotlight' }>, 'on' | 'span'> | null;
  /** What the teacher's pen drew over the step and kept. */
  drawing: KeptStroke[];
  way: StepWay;
}

/** A step's own staff as it is played, without the writing that does not fit its notes. */
function playedStaff(own: Extract<Block, { type: 'staff' }>): NonNullable<PlayedStep['staff']> {
  const { rhythm, ties, slurs, change, ...rest } = writingOf(own), said = wrongPhrase(own.notes.length, own, own.notes) === null ? phraseWriting(rest) : {};
  const writing: StaffWriting = { ...rest };
  for (const field of PHRASE_FIELDS) delete writing[field];
  // a rhythm that does not strike the staff's notes gives way to them, as names do, and so do ties, slurs, a new key, and what is written over a phrase that is not over them
  const arcs = wrongArcs(own.notes.length, own) === null ? { ...(ties ? { ties } : {}), ...(slurs ? { slurs } : {}) } : {};
  const moved = change && wrongChange(own.notes.length, own) === null ? { change } : {};
  // the marks go by the signs that are left
  return { notes: [...own.notes], marks: standingMarks({ ...writing, ...(rhythm === undefined ? {} : { rhythm }), ...arcs, ...moved, ...said, notes: own.notes, marks: own.marks }), ...writing, ...arcs, ...moved, ...said, ...(rhythm !== undefined && strikes(rhythm, own.notes) ? { rhythm } : {}) };
}

/** The steps of a source as played: teacher-only blocks and the teacher's notes left out; a task with nothing to play is none. */
export function playedSteps(source: LessonSource): PlayedStep[] {
  let staff: PlayedStep['staff'] = null;
  const ways = waysOf(source);
  return source.steps.map((step, i) => {
    const blocks = step.blocks.filter((b) => !b.teacherOnly && b.type !== 'note');
    const first = <T extends Block['type']>(type: T) => blocks.find((b): b is Extract<Block, { type: T }> => b.type === type);
    const own = first('staff');
    if (own) staff = playedStaff(own);
    const keys = first('keys')?.notes ?? [];
    const sound = first('sound');
    const fingers = first('fingers'), spotlight = first('spotlight');
    const task = first('task') ?? null;
    const playable = task !== null && (task.items !== undefined || task.ask !== undefined || task.pick !== undefined || staff !== null || keys.length > 0 || sound !== undefined);
    return {
      kind: step.kind, ref: step.id ?? step.kind, say: first('say')?.text ?? null, staff, ownStaff: own !== undefined, keys: [...keys],
      sound: sound ? { notes: [...sound.notes], shown: sound.shown } : null, task: playable ? task : null, way: ways[i]!,
      spotlight: spotlight ? { on: spotlight.on, ...(spotlight.span ? { span: spotlight.span } : {}) } : null,
      drawing: blocks.flatMap((b) => (b.type === 'drawing' ? b.strokes : [])),
      fingers: fingers ? { marks: [...fingers.marks], mode: fingers.mode ?? 'fade' } : null,
    };
  });
}

/** A step's staff as an item: its notes played as they are written, bars repeated both times. */
export function staffItem(staff: NonNullable<PlayedStep['staff']>): LessonItem {
  const { notes, names, fifths, fingers, measure, firstBar, ties, slurs, change, clefs } = staff;
  const written = spellingsOf(notes, names), { spelled, ...asked } = playedAs(written ?? notes.map((midi) => midiToSpelling(midi)), staff), { path } = asked;
  const played = <T>(list: T[]): T[] => path?.map((at) => list[at]!) ?? list;
  return { shown: notes, ...asked, ...phraseWriting(staff), ...(asked.path && staff.symbols ? { turns: 'underTune' as const } : {}), ...(written || asked.lengths ? { spelled } : {}), ...(fifths === undefined ? {} : { fifths }), ...(measure ? { measure } : {}), ...(firstBar === undefined ? {} : { firstBar }), ...(ties ? { ties } : {}), ...(slurs ? { slurs } : {}), ...(change ? { change } : {}), ...(clefs ? { clefs } : {}), ...(fingers && !(asked.path && staff.symbols) ? { fingers: { shown: fingers, answer: played(fingers) } } : {}) };
}

/** What a step asks of its staff: its notes, or with a rhythm its bars one by one, tapped on any key but in the play-along. */
function staffAsked(staff: NonNullable<PlayedStep['staff']>, kind: LessonStep): LessonItem[] {
  return staff.rhythm === undefined ? [staffItem(staff)] : rhythmItems(staff.rhythm, kind === 'playAlong' ? staff.notes : null);
}

/** Several staves as one item to play, one after another: each written its own way, under the first one's key signature. */
export function staffsItem(staffs: readonly NonNullable<PlayedStep['staff']>[]): LessonItem {
  if (staffs.length === 1) return staffItem(staffs[0]!);
  const notes = staffs.flatMap((s) => s.notes);
  const written = staffs.flatMap((s) => spellingsOf(s.notes, s.names) ?? s.notes.map((midi) => midiToSpelling(midi)));
  const chords = staffs.flatMap((s) => strikesOf(s.notes.length, s.chords).map((strike) => strike.length));
  const from = staffs.map((_, i) => staffs.slice(0, i).reduce((sum, s) => sum + s.notes.length, 0));
  const ties = staffs.flatMap((s, i) => (s.ties ?? []).map((at) => from[i]! + at));
  const slurs = staffs.flatMap((s, i) => (s.slurs ?? []).map(([a, b]) => [from[i]! + a, from[i]! + b] as const));
  const { fifths, clefs } = staffs[0]!;
  return { shown: notes, answer: notes, spelled: { shown: written, answer: written }, chords, ...(ties.length > 0 ? { ties } : {}), ...(slurs.length > 0 ? { slurs } : {}), ...(fifths === undefined ? {} : { fifths }), ...(clefs !== undefined && staffs.every((s) => s.clefs === clefs) ? { clefs } : {}) };
}

/** Whether the asked item begins with the note it shows (a scale's tonic, not a chord's root) and that is still to be played: the cursor waits on it. */
export function awaitsShown(item: Pick<LessonItem, 'shown' | 'answer' | 'chords' | 'heard'> & { played: number }): boolean {
  return item.played === 0 && startsShown(item);
}

export const LESSON_RULES = {
  /** `AX-3 provisional:` clean items in a row that finish Try (AX-1: a run, not a total). */
  tryRun: 5,
  /** `AX-3 provisional:` how often a step's wrong way is taken; then its answer is lit and it is played until right (AX-1: more repetitions, never a dead end). */
  wrongWays: 2,
  /** `AX-3 provisional:` wrong picks after which the right one of the three is lit (AX-1: it is still to be picked). */
  pickLit: 2,
  /** `AX-3 provisional:` bars in a row, counted in and tapped whole, that finish Try in a lesson on rhythm. */
  rhythmRun: 3,
  /**
   * `AX-3 provisional:` how the light fades in Try, by the items finished in it: the awaited key is lit at once for the
   * first `litUntil`, then only after `afterWrong` wrong presses until `afterWrongUntil`, then only once
   * `stuck` wrong presses say the student does not find it (ft_Y_06's rule).
   */
  fade: { litUntil: 2, afterWrongUntil: 4, afterWrong: 2, stuck: 4 },
} as const;

/** What the staff shows now: its notes, what is to be played, how much of it is played, and the step's marks. */
/** How a bar asked in time went: whether it counts, and when its sounds were struck (ms). */
export interface BarPlayed {
  counts: boolean;
  ms: number[];
}

export interface LessonNow extends LessonItem {
  played: number;
  marks: readonly LessonMark[];
  /** Where in the answer a wrong key came first; none on a staff that is only shown. */
  slipped?: readonly number[];
}

export type LessonPress =
  | { verdict: 'ignored' }
  | { verdict: 'right'; itemDone: boolean; stepDone: boolean }
  /** A bar asked in time, or a phrase whose touch is asked, that does not count, or a wrong one of three picked: it is asked again; `away`, as below. */
  | { verdict: 'missed'; away?: true }
  /** The right one of three picked, or a sound found by ear, now written on the staff: it stands a moment, then `settle` goes on. */
  | { verdict: 'picked' }
  /** `pitfall`: the mistake has the reason of the lesson's pitfall, so its card comes back. */
  /** `away`: the step's wrong way is taken (core_17 rule 11): no key counts until `leave` goes there. */
  /** `from`: the item begins again from its first note, and the key was struck for this place in it. */
  | { verdict: 'wrong'; midi: number; reason: WrongReason; pitfall: boolean; away?: true; from?: number };

/** The three answers to pick from, as shown from left to right; `place`, an answer's own in the lesson. */
export interface PickNow {
  of: PickKind;
  options: { place: number; option: PickOption; lit: boolean; right: boolean; wrong: boolean }[];
}

/** The octaves a question may be answered in, the one written first. */
const OCTAVES = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6, -7, 7] as const;

/** How long after the key before it one is played, and how long it is then held, in beats: what the auto-player goes by. */
interface Awaited { beats: { after: number; hold: number } }
/** The share of its length each hold is played at: joined past the next key, the others well inside their bands. */
const PLAYED_SHARE = { joined: 1.2, lifted: 0.7, tight: 0.15, short: 0.3, apart: 0.75, held: 0.85, full: 0.95, long: 1 } as const;
function beatsAwaited(item: LessonItem, at: number): Awaited['beats'] {
  // each note's time as Kiur plays it, a fermata and a change of pace with it
  const { sounds, beats } = soundsOf(item), from = (i: number) => sounds[i]?.from ?? beats;
  return { after: at === 0 ? 1 : from(at) - from(at - 1), hold: (from(at + 1) - from(at)) * PLAYED_SHARE[holdAsks(item)[at] ?? 'held'] };
}

/** What is kept of a step left halfway (`LessonRun.replay`). */
interface PausedStep {
  missed: boolean;
  items: LessonItem[];
  itemIndex: number;
  wrongOnItem: number;
  finishedInStep: number;
  run: number;
  firstTry: number;
  tally: AnswerTally;
}

export class LessonRun {
  /** The steps on the roots they are played on now. */
  private steps: PlayedStep[];
  /** The steps that go round several roots, and which root each group is on. */
  private readonly groups: readonly RootGroup[];
  private readonly rounds = new Map<RootGroup, number>();
  /** The order the three answers of a pick stand in, the one just picked and the keys played towards one. */
  private order: number[] | null = null;
  private picked: number | null = null;
  private byPlaying: PlayedPick | null = null;
  /** The step whose counted task gives the medal (the last one), or -1. */
  private readonly medalStep: number;
  /** The reason of the lesson's pitfall: a wrong key with it in an asked step brings the pitfall card back. */
  private readonly pitfallReason: PitfallReason | null;
  private stepIndex = 0;
  /** The furthest place reached: a done step played again goes back here when it ends. */
  private reached = 0;
  /** The step left halfway to play a done one again, kept to go on with. */
  private paused: PausedStep | null = null;
  /** The step left to play a done one again by a press, where the lesson then goes on; null when none is played again. */
  private left: number | null = null;
  /** The steps played to their end, or passed over by starting at a later one. */
  private readonly done = new Set<number>();
  /** The steps begun at least once: begun again, a step asks other items. */
  private readonly visited = new Set<number>();
  /** How often each step's wrong way was taken. */
  private readonly wrongWays = new Map<number, number>();
  /** A wrong answer takes the step's wrong way once `leave` is called. */
  private leaving = false;
  /** Steps begun so far, so a step begun twice deals other items the second time. */
  private begun = 0;
  private items: LessonItem[] = [];
  private itemIndex = 0;
  private played = 0;
  private wrongOnItem = 0;
  /** An item of the step was not right at once. */
  private missed = false;
  private run = 0;
  private finishedInStep = 0;
  private firstTry = 0;
  /** The first tries of the last check played to its end: a check begun again and left keeps them. */
  private scored: number | null = null;
  private earned = 0;
  private result: Medal | null = null;
  private tryRound = 0;
  /** The answers of the step being played, and the steps finished since `takeEvidence` was last asked. */
  private tally: AnswerTally | null = null;
  /** When each right key of the item went down (ms on the key clock), for its pay. */
  private rightMs: number[] = [];
  /** The places of the answer still to strike in a strike where a wrong key came: their notes, right in the end, are drawn apart (d384). */
  private slipped: number[] = [];
  private finished: { ref: string; tally: AnswerTally }[] = [];
  /** The keys of a phrase whose touch is judged, and how the last one that did not count went, until it is begun again. */
  private keys: KeyHeld[] = [];
  private missedTouch: readonly NoteTouched[] | null = null;
  /** Whether the lesson asks how its phrases are touched: then every step does. */
  private readonly touches: boolean;

  /**
   * `pay` pays a finished item once, as a line read (`lesson:<id>:<notes>`, ft_0_10.AC10), by its notes, the times of its right
   * keys and its wrong ones;
   * `clock` times the answers for the evidence (ms).
   */
  constructor(
    private readonly lesson: LessonSource,
    private readonly seed: string,
    private readonly pay: LinePay = flatPay,
    private readonly clock: () => number = () => 0,
  ) {
    this.groups = rootGroups(lesson);
    this.steps = this.stepsNow();
    this.medalStep = this.steps.map((s) => s.task?.count !== undefined).lastIndexOf(true);
    this.pitfallReason = this.steps.find((s) => s.task?.reason !== undefined)?.task?.reason ?? null;
    this.touches = this.steps.some(({ task }) => task?.items?.kind === 'read' && task.items.touch === true);
    this.enter(0);
  }

  private stepsNow(): PlayedStep[] {
    return playedSteps(this.groups.reduce((made, group) => onRoot(made, group, this.rounds.get(group) ?? 0), this.lesson));
  }

  private groupNow(): RootGroup | null {
    return this.groups.find((g) => g.first <= this.stepIndex && this.stepIndex <= g.last) ?? null;
  }

  /** The root the step is played on, from 1, and how many there are; null where it is played as written. */
  round(): { at: number; of: number } | null {
    const group = this.groupNow();
    return group && group.roots.length > 1 ? { at: (this.rounds.get(group) ?? 0) + 1, of: group.roots.length } : null;
  }

  /** What turns strokes drawn over the step as it is now into strokes on the step as written, also once the lesson has gone on. */
  asWritten(): (strokes: readonly KeptStroke[]) => KeptStroke[] {
    const group = this.groupNow(), at = this.stepIndex;
    if (!group) return (strokes) => [...strokes];
    const round = this.rounds.get(group) ?? 0;
    return (strokes) => strokesAsWritten(this.lesson, group, round, at, strokes);
  }

  /** Where a right answer leads: out of steps with a root left, to the first of them on the next root (core_17 rule 11). */
  private nextRoot(right: number): number {
    const group = this.groupNow(), round = group ? (this.rounds.get(group) ?? 0) + 1 : 0;
    if (!group || (right >= group.first && right <= group.last) || round >= group.roots.length) return right;
    this.rounds.set(group, round);
    for (let i = group.first; i <= group.last; i++) this.wrongWays.delete(i);
    this.steps = this.stepsNow();
    return group.first;
  }

  step(): LessonStep {
    return this.steps[this.stepIndex]?.kind ?? 'done';
  }

  /** The step being played (null when the lesson is done), its place, and how many steps there are. */
  playing(): PlayedStep | null {
    return this.steps[this.stepIndex] ?? null;
  }

  /** Whether the staff writes the notes' letters now (`lettersSchema`). */
  letters(): boolean {
    const step = this.step();
    return this.lesson.letters === 'all' || (this.lesson.letters === 'taught' && (step === 'show' || step === 'copy' || step === 'pitfall'));
  }

  /** Every step as played. */
  all(): readonly PlayedStep[] {
    return this.steps;
  }

  /** Every step on every root it is played on, for a keyboard that never moves. */
  everyRoot(): readonly PlayedStep[] {
    return [...this.steps, ...this.groups.flatMap((group) => group.roots.flatMap((_, round) => playedSteps(onRoot(this.lesson, group, round)).slice(group.first, group.last + 1)))];
  }

  at(): number {
    return this.stepIndex;
  }

  count(): number {
    return this.steps.length;
  }

  /**
   * The finger marks to draw now (ft_1_44 rules 3 to 6): every step's marks as one chord of the progression, the number of
   * chords placed up to this step (the focus, shown as its index) and the mode of the last step that placed one; a step
   * with no marks of its own keeps that picture. Null before the first marks and when the lesson is done.
   * `AX-3 provisional:` a step's marks fade the ones before by default.
   */
  fingers(): { chords: FingerMarkBlock[][]; focus: number; mode: MarksMode } | null {
    if (this.stepIndex >= this.steps.length) return null;
    // marks left standing from the steps before could give a question's answer away
    const now = this.steps[this.stepIndex]!;
    if ((now.task?.ask || now.task?.pick) && !now.fingers) return null;
    const placed = this.steps.slice(0, this.stepIndex + 1).filter((s) => s.fingers !== null);
    const last = placed.at(-1)?.fingers;
    if (!last) return null;
    return { chords: this.steps.flatMap((s) => (s.fingers ? [s.fingers.marks] : [])), focus: placed.length, mode: last.mode };
  }

  /** The first step of the pitfall kind, for its card. */
  pitfall(): PlayedStep | null {
    return this.steps.find((s) => s.kind === 'pitfall') ?? null;
  }

  /** True when the step asks items (a question at a time, read from the staff with no help on the notes). */
  asked(): boolean {
    return this.playing()?.task?.items !== undefined;
  }

  /** The generator of the step's items, if it asks some. */
  itemsKind(): LessonItems['kind'] | null {
    return this.playing()?.task?.items?.kind ?? null;
  }

  /** A step with nothing to play is watched: the student goes on (Kiur's show is over, or the step was read). */
  next(): void {
    if (this.stepIndex < this.steps.length && !this.playing()!.task) this.onward();
  }

  /** The furthest place reached: the step after the last one done, or the number of steps when all are. */
  furthest(): number {
    return this.reached;
  }

  /** Whether a step was played to its end: it can be played again. */
  isDone(index: number): boolean {
    return this.done.has(index);
  }

  /** The step left to play a done one again, while there is one to go back to. */
  leftAt(): number | null {
    return this.replaying() ? this.left : null;
  }

  /** Plays the done step `index` again (ft_1_39.AC7); when it ends, or at `resume`, the lesson goes on where it was left. False when the step is not done. */
  replay(index: number): boolean {
    // a wrong way still to be gone is gone first: the lesson is then left where it leads
    if (this.isDone(index)) this.leave();
    if (!this.isDone(index) || index === this.stepIndex) return false;
    if (index === this.left) return this.resume();
    if (this.left === null) {
      this.left = this.stepIndex;
      if (this.tally) this.paused = { items: this.items, itemIndex: this.itemIndex, wrongOnItem: this.wrongOnItem, finishedInStep: this.finishedInStep, missed: this.missed, run: this.run, firstTry: this.firstTry, tally: this.tally };
    }
    this.enter(index);
    return true;
  }

  /** True while a done step is played again with a step still to finish where the lesson was left. */
  replaying(): boolean {
    return this.left !== null && this.left < this.steps.length;
  }

  /** Leaves the done step being played again for the step it was left at, as that was. False when none is played again. */
  resume(): boolean {
    if (!this.replaying()) return false;
    this.goTo(this.left!);
    return true;
  }

  /** The way on from the step being played: where the lesson was, when the step was played again by a press; else its wrong way after a wrong answer in it, or its right one. */
  private onward(missed = false): void {
    if (this.left !== null) return this.goTo(this.left);
    if (!this.leaving) this.done.add(this.stepIndex);
    const { right } = this.playing()!.way, wrong = missed ? this.wrongWay() : null;
    if (wrong !== null) this.wrongWays.set(this.stepIndex, (this.wrongWays.get(this.stepIndex) ?? 0) + 1);
    this.goTo(wrong ?? this.nextRoot(right));
  }

  /** Where a wrong answer in this step leads now; null when it is asked until it is right. The step with the medal has no wrong way: its first tries are the medal. */
  private wrongWay(): number | null {
    const { wrong } = this.playing()!.way;
    return this.left !== null || this.stepIndex === this.medalStep || (this.wrongWays.get(this.stepIndex) ?? 0) >= LESSON_RULES.wrongWays ? null : wrong;
  }

  /** Goes the wrong way a wrong answer opened (`away`), once it was shown; false when none is open. */
  leave(): boolean {
    if (!this.leaving) return false;
    if (this.tally) this.finished.push({ ref: this.playing()!.ref, tally: this.tally });
    this.onward(true);
    return true;
  }

  /** Enters `index`, going on with it where it was left halfway, the item then asked from its start. */
  private goTo(index: number): void {
    const paused = this.left !== null ? this.paused : null;
    this.left = null;
    this.enter(index);
    if (!paused) return;
    Object.assign(this, paused);
    this.paused = null;
    paused.tally.ask(this.clock());
  }

  /** Starts at `index` (Play this step and live mode, ft_1_43): the steps before it count as not played, and the lesson goes on from it to the one after. */
  startAt(index: number): void {
    this.paused = null;
    this.reached = 0;
    this.left = null;
    this.wrongWays.clear();
    this.rounds.clear();
    this.steps = this.stepsNow();
    const at = Math.max(0, Math.min(index, this.steps.length - 1));
    this.done.clear();
    for (let i = 0; i < at; i++) this.done.add(i);
    this.enter(at);
  }

  /** The item on the staff now, or null in the show and when the lesson is done. */
  current(): LessonNow | null {
    const item = this.items[this.itemIndex];
    if (!item) return null;
    return { ...item, played: this.played, marks: this.marksOf(), slipped: this.slipped };
  }

  /**
   * The keys to light now: a keys block's keys, and the awaited one in Copy and the pitfall, in Try as the help fades, never
   * in the play-along or the check.
   */
  lit(): number[] {
    const keys = this.playing()?.keys ?? [];
    return [...keys, ...this.help().filter((key) => !keys.includes(key))];
  }

  /** The keys the student is helped to: a chord's all together. */
  help(): number[] {
    const item = this.items[this.itemIndex];
    if (!item || item.rhythm) return [];
    const awaited = strikeLeft(item.answer.length, item.chords, this.played).map((i) => item.answer[i]!);
    const step = this.step();
    // the wrong way was walked as often as it is: the answer is shown
    if ((this.wrongWays.get(this.stepIndex) ?? 0) >= LESSON_RULES.wrongWays) return awaited;
    // a question of the teacher's own is lit only once the student does not find it
    if (this.playing()?.task?.ask) return this.wrongOnItem >= LESSON_RULES.fade.stuck ? awaited : [];
    if (step === 'copy' || step === 'pitfall') return awaited;
    if (step !== 'try') return [];
    // the ear, or the memory, is asked: the keys are shown only once it does not find them
    if (item.heard || item.memory) return this.wrongOnItem >= LESSON_RULES.fade.stuck ? awaited : [];
    const { litUntil, afterWrongUntil, afterWrong, stuck } = LESSON_RULES.fade;
    if (this.finishedInStep < litUntil || this.wrongOnItem >= stuck) return awaited;
    if (this.finishedInStep < afterWrongUntil && this.wrongOnItem >= afterWrong) return awaited;
    return [];
  }

  /**
   * The key the lesson awaits now and an id that changes with every right key, item and step (ft_1_57.AC5, the power
   * user's auto-player); null on a watched step and when the lesson is done.
   */
  awaited(): { key: number; id: string; beats?: Awaited['beats'] } | null {
    // while the last key is still to come up, it is the one the lesson waits on
    const item = this.items[this.itemIndex], at = item?.touch ? Math.min(this.played, item.answer.length - 1) : this.played;
    const key = this.playing()?.task === null || this.barAsked() !== null ? undefined : item?.answer[at];
    if (!item || key === undefined) return null;
    return { key, id: `${this.begun}:${this.stepIndex}:${this.tryRound}:${this.itemIndex}:${item.touch ? `${this.wrongOnItem}:` : ''}${at}`, ...(item.touch ? { beats: beatsAwaited(item, at) } : {}) };
  }

  /** Whether a scale is asked up and down, whose steps are more than the card's one. */
  private bothWays(): boolean {
    const items = this.playing()?.task?.items;
    return items?.kind === 'minorScale' && items.form === 'melodic';
  }

  /** How the phrase just played went, note by note, when its touch did not count: until its first key is struck again. */
  touched(): readonly NoteTouched[] | null {
    return this.missedTouch;
  }

  /** A key that came up: it ends its note, and a phrase that waited for it. */
  private release(event: NoteEvent): LessonPress {
    const item = this.items[this.itemIndex], key = this.keys.filter((k) => k.midi === event.midi && k.offMs === null).at(-1);
    if (!item?.touch || !key) return { verdict: 'ignored' };
    key.offMs = event.timeMs;
    return this.played >= item.answer.length && key === this.keys.at(-1) ? this.phraseTouched(item) : { verdict: 'ignored' };
  }

  /** A phrase whose touch is asked is played to its end: it counts, or is asked again. */
  private phraseTouched(item: LessonItem): LessonPress {
    const { notes, right } = touchedAs(item, this.keys, RELEASES.told);
    this.keys = [];
    if (right) return this.itemPlayed(item);
    this.missedTouch = onHeads(item, notes);
    this.played = 0;
    this.rightMs = [];
    this.slipped = [];
    return this.askAgain();
  }

  /** A phrase or a bar that does not count is asked again. */
  private askAgain(): LessonPress {
    this.wrongOnItem += 1;
    this.tally?.miss();
    if (this.untilRun()) this.run = 0;
    return { verdict: 'missed' };
  }

  press(event: NoteEvent): LessonPress {
    if (event.kind === 'off' || event.velocity === 0) return this.release(event);
    if (this.byPlaying) {
      const place = this.leaving || this.picked !== null ? null : this.byPlaying.press(event.midi);
      return place === null ? { verdict: 'ignored' } : this.pick(place);
    }
    const asked = this.items[this.itemIndex];
    // the last key's release was lost, or the student goes on with it down: the phrase is over
    if (asked?.touch && this.played >= asked.answer.length) {
      this.keys.at(-1)!.offMs = event.timeMs;
      return this.phraseTouched(asked);
    }
    if (this.leaving || !asked || asked.rhythm || this.played >= asked.answer.length) return { verdict: 'ignored' };
    const item = this.inOctaveOf(asked, event.midi);
    this.trillOn(item, event);
    const taken = takeKey(item, this.played, event.midi);
    if (!taken) return this.wrongKey(item, event.midi);
    this.items[this.itemIndex] = taken;
    this.played += 1;
    this.rightMs.push(event.timeMs);
    if (item.touch) {
      if (this.played === 1) this.missedTouch = null;
      this.keys.push({ midi: event.midi, onMs: event.timeMs, offMs: null, ...(event.loudness === undefined ? {} : { loudness: event.loudness }), slipped: false });
    }
    if (this.played < item.answer.length) return { verdict: 'right', itemDone: false, stepDone: false };
    if (item.touch) return waitsForRelease(item) && RELEASES.told ? { verdict: 'right', itemDone: false, stepDone: false } : this.phraseTouched(item);
    return item.heard ? { verdict: 'picked' } : this.itemPlayed(item);
  }

  /** The question found by ear that is asked now, under a name of its own for each time it is asked; null where none is, or it is found. */
  heardNow(): { id: string; item: LessonItem } | null {
    const item = this.items[this.itemIndex];
    return !this.leaving && item?.heard && this.played < item.answer.length ? { id: `${this.begun}:${this.tryRound}:${this.itemIndex}`, item } : null;
  }

  /** A trill played longer than the lesson counts it, or left for the next note sooner: what is played then stands where that key does in the answer. */
  private trillOn(item: LessonItem, { midi, timeMs }: NoteEvent): void {
    const to = trillGoesTo(item, this.played, midi);
    if (to === null) return;
    // nothing is told of the keys left out, nor of the one before them: the last key of a trill left early is held as its last
    if (item.touch) {
      this.keys.length = Math.min(this.keys.length, to);
      const last = this.keys.at(-1)!;
      last.slipped = true;
      for (let i = this.keys.length; i < to; i++) this.keys.push({ ...last, midi: item.answer[i]!, onMs: timeMs, offMs: timeMs });
    }
    this.played = to;
  }

  /** A key the item does not go on with. */
  private wrongKey(item: LessonItem, midi: number): LessonPress {
    this.slipped.push(...strikeLeft(item.answer.length, item.chords, this.played));
    this.wrongOnItem += 1;
    this.tally?.miss();
    if (this.untilRun()) this.run = 0;
    const before = this.keys.at(-1);
    if (before) before.slipped = true;
    const { reason } = classifyWrongNote(midi, strikeLeft(item.answer.length, item.chords, this.played).map((i) => item.answer[i]!));
    // from memory: the notes are shown again, and played from the first
    const from = item.memory && this.played > 0 ? { from: this.played } : {};
    if (item.memory && this.played > 0) {
      this.played = 0;
      this.rightMs = [];
      this.slipped = [];
    }
    // the one question of a step is answered: its wrong way is taken; a step of several is played to its end first
    if (this.items.length === 1 && !this.untilRun() && this.wrongWay() !== null) {
      this.leaving = true;
      return { verdict: 'wrong', midi, reason, pitfall: false, away: true, ...from };
    }
    // the card shows a step, so it comes back only where steps are what is asked
    const kind = this.itemsKind();
    return { verdict: 'wrong', midi, reason, pitfall: (kind === 'step' || kind === 'majorScale' || (kind === 'minorScale' && !this.bothWays())) && reason === this.pitfallReason, ...from };
  }

  /** Every note of the item is played: it is paid, and the next one comes. */
  private itemPlayed(item: LessonItem): LessonPress {
    this.earned += this.pay(`lesson:${this.lesson.id}:${asWritten(item.answer, item.chords).join('-')}`, { notes: item.answer, ms: this.rightMs, misses: this.wrongOnItem }, skillOfTopic(this.lesson.topic));
    return { verdict: 'right', itemDone: true, stepDone: this.finishItem() };
  }

  /** The three answers of a question to pick from; null where none is asked. */
  picks(): PickNow | null {
    const pick = this.playing()?.task?.pick;
    if (!pick || !this.order) return null;
    const lit = this.wrongOnItem >= LESSON_RULES.pickLit || (this.wrongWays.get(this.stepIndex) ?? 0) >= LESSON_RULES.wrongWays;
    return { of: pick.of, options: this.order.map((place) => ({ place, option: pick.options[place]!, lit: lit && place === pick.right, right: place === this.picked && place === pick.right, wrong: place === this.picked && place !== pick.right })) };
  }

  /**
   * The answer at `place` picked. A wrong one takes the step's wrong way (`leave`), or is asked again in another order once it
   * was shown; the right one goes on once it was (`settle`). `AX-3 provisional:` one of three is right by luck too often to pay XP or to be evidence.
   */
  pick(place: number): LessonPress {
    const pick = this.playing()?.task?.pick;
    if (!pick || this.leaving || this.picked !== null) return { verdict: 'ignored' };
    this.picked = place;
    if (place === pick.right) return { verdict: 'picked' };
    this.wrongOnItem += 1;
    this.leaving = this.wrongWay() !== null;
    return { verdict: 'missed', ...(this.leaving ? { away: true as const } : {}) };
  }

  /** The answer picked, or found by ear, was shown: a right one ends the question, after a wrong one the three are asked again in another order. */
  settle(): LessonPress {
    const { picked } = this, found = this.items[this.itemIndex];
    if (found?.heard && this.played >= found.answer.length) return this.itemPlayed(found);
    if (picked === null || this.leaving) return { verdict: 'ignored' };
    this.picked = null;
    if (picked === this.playing()?.task?.pick?.right) return { verdict: 'right', itemDone: true, stepDone: this.finishItem() };
    this.deal();
    return { verdict: 'ignored' };
  }

  private deal(): void {
    const pick = this.playing()?.task?.pick;
    this.order = pick ? pickOrder(`${this.seed}#pick${this.stepIndex}#${this.begun}#${this.wrongOnItem}`, this.order) : null;
    this.byPlaying = pick && pick.of !== 'words' ? new PlayedPick(pick) : null;
  }

  /** The teacher's own question in the octave the student plays it in, where any will do (`anyOctave`): the nearest one that holds the keys of its first strike played so far and this one. */
  private inOctaveOf(item: LessonItem, midi: number): LessonItem {
    const ask = this.playing()?.task?.ask, first = ask?.chords?.[0] ?? 1;
    if (!ask?.anyOctave || this.played >= first) return item;
    const struck = [...item.answer.slice(0, this.played), midi];
    for (const octave of OCTAVES) {
      const answer = ask.notes.map((note) => note + 12 * octave), rest = answer.slice(0, first);
      if (answer.some((key) => key < KEY_RANGE.low || key > KEY_RANGE.high)) continue;
      if (struck.every((key) => { const at = rest.indexOf(key); return at >= 0 && rest.splice(at, 1).length > 0; })) return { ...item, answer: [...struck, ...rest, ...answer.slice(first)] };
    }
    return item;
  }

  /** A bar asked in time is over (`RhythmRun` judged it): one that counts ends the item, any other is asked again. */
  bar({ counts, ms }: BarPlayed): LessonPress {
    const item = this.items[this.itemIndex];
    if (!item?.rhythm) return { verdict: 'ignored' };
    if (!counts) return this.askAgain();
    this.played = item.answer.length;
    const { lengths, meter, pickup, clicked, feel, left = [] } = item.rhythm, written = (all: typeof lengths) => all.map((l) => `${l.rest ? 'r' : ''}${l.ticks}${l.tie ? '~' : ''}`);
    const name = [...(meter === undefined ? [] : [meter.den === 4 ? `${meter.num}b` : `${meter.num}b${meter.den}`]), ...(pickup === undefined ? [] : [`p${pickup}`]), ...(feel === undefined ? [] : [feel]), ...written(lengths), ...(left.length > 0 ? ['left', ...written(left)] : []), ...(clicked === undefined ? [] : [`c${clicked}`])].join('-');
    this.earned += this.pay(`lesson:${this.lesson.id}:${name}`, { notes: item.answer, ms, misses: this.wrongOnItem }, skillOfTopic(this.lesson.topic));
    return { verdict: 'right', itemDone: true, stepDone: this.finishItem() };
  }

  /** The bar asked in time now, under a name of its own for each time it is asked; null where keys are asked. */
  barAsked(): string | null {
    return this.items[this.itemIndex]?.rhythm ? `${this.begun}:${this.stepIndex}:${this.tryRound}:${this.itemIndex}:${this.wrongOnItem}` : null;
  }

  /** Whether the beats' numbers help under a bar, and a cadence's chords after its name: while it is taught, and in Try as the light on the keys does, first always and then after a miss. */
  numbered(): boolean {
    const step = this.step();
    if (step === 'show' || step === 'copy' || step === 'pitfall') return true;
    return step === 'try' && (this.finishedInStep < LESSON_RULES.fade.litUntil || this.wrongOnItem > 0);
  }

  /** The clean items in a row that finish Try here. */
  runLength(): number {
    return this.itemsKind() === 'rhythm' ? LESSON_RULES.rhythmRun : LESSON_RULES.tryRun;
  }

  /** The place of the item asked in a counted step (the check), from 1, and how many there are; else null. */
  counted(): { at: number; of: number } | null {
    const of = this.playing()?.task?.count;
    return of === undefined || this.itemIndex >= of ? null : { at: this.itemIndex + 1, of };
  }

  /** Clean items in a row in Try. */
  cleanRun(): number {
    return this.run;
  }

  /** The check's items right the first time, so far while it is played, else in the last one ended, of all its items (0 of 0 in a lesson with no check). */
  checkScore(): { firstTry: number; of: number } {
    return { firstTry: this.stepIndex === this.medalStep ? this.firstTry : this.scored ?? this.firstTry, of: this.steps[this.medalStep]?.task?.count ?? 0 };
  }

  /** The lesson's medal once the check is played (gold, silver or bronze by its items not right the first time), else null. */
  medal(): Medal | null {
    return this.result;
  }

  xp(): number {
    return this.earned;
  }

  /**
   * One evidence record for each step finished since the last call (core_14 rule 2): the lesson's topic, the step's items, its
   * first tries and its median answer time; the check's record is the medal's. A step left halfway gives none.
   */
  takeEvidence(at: string): Evidence[] {
    const records = this.finished.flatMap(({ ref, tally }) => tally.evidence({ at, topics: [this.lesson.topic], source: 'lesson', ref: `${this.lesson.id}#${ref}` }) ?? []);
    this.finished = [];
    return records;
  }

  /** Ends the current item; true when that ends the step too. */
  private finishItem(): boolean {
    this.forgetTouch();
    const clean = this.wrongOnItem === 0;
    const untilRun = this.untilRun();
    if (!clean) this.missed = true;
    this.tally?.right(this.clock());
    this.finishedInStep += 1;
    if (untilRun) this.run = clean ? this.run + 1 : 0;
    const medal = this.stepIndex === this.medalStep;
    if (medal && clean) this.firstTry += 1;
    const stepDone = untilRun ? this.run >= this.runLength() : this.itemIndex + 1 >= this.items.length;
    if (stepDone) {
      if (this.tally) this.finished.push({ ref: this.playing()!.ref, tally: this.tally });
      if (medal) {
        this.scored = this.firstTry;
        this.result = medalOf(this.checkScore().of - this.firstTry);
      }
      // a run ends clean, so a step played until one has no wrong answer to go by
      this.onward(this.missed && !untilRun);
    } else {
      this.itemIndex += 1;
      if (untilRun && this.itemIndex >= this.items.length) this.moreItems();
      this.played = 0;
      this.wrongOnItem = 0;
      this.rightMs = [];
      this.slipped = [];
    }
    return stepDone;
  }

  private forgetTouch(): void {
    this.keys = [];
    this.missedTouch = null;
  }

  /** True when the step's items go on until a clean run (items with no count, as Try). */
  private untilRun(): boolean {
    const task = this.playing()?.task;
    return task?.items !== undefined && task.count === undefined;
  }

  private enter(index: number): void {
    // a check begun again counts its first tries from the start, on other items
    const again = this.visited.has(index);
    this.visited.add(index);
    this.begun += 1;
    if (index === this.medalStep) this.firstTry = 0;
    this.stepIndex = index;
    this.reached = Math.max(this.reached, index);
    this.itemIndex = 0;
    this.played = 0;
    this.wrongOnItem = 0;
    this.missed = false;
    this.leaving = false;
    this.picked = null;
    this.rightMs = [];
    this.slipped = [];
    this.forgetTouch();
    this.finishedInStep = 0;
    this.run = 0;
    const step = this.playing();
    const task = step?.task ?? null;
    this.tally = task && !task.pick ? new AnswerTally(this.clock()) : null;
    this.items = [];
    this.deal();
    if (!step || !task) return;
    if (task.items && task.count !== undefined) this.items = lessonItems(task.items, `${this.seed}#${step.ref}${again ? `#again${this.begun}` : ''}`, task.count);
    else if (task.items) this.moreItems();
    // what is picked from three stands beside the step's own staff, which is only read
    else if (task.pick) this.items = [{ shown: step.ownStaff ? step.staff!.notes : [], answer: [] }];
    else if (task.ask) this.items = [{ shown: [], answer: [...task.ask.notes], ...(task.ask.chords ? { chords: task.ask.chords } : {}) }];
    else {
      // the step's own notes: its staff, else its lit keys, else its sound (not on the staff when it is not shown); else the last staff before it
      if (step.staff && step.ownStaff) this.items = staffAsked(step.staff, step.kind);
      else if (step.keys.length > 0) this.items = [{ shown: step.keys, answer: step.keys }];
      else if (step.sound) this.items = [{ shown: step.sound.shown ? step.sound.notes : [], answer: step.sound.notes }];
      else if (step.staff) this.items = staffAsked(step.staff, step.kind);
      if (this.touches) this.items = this.items.map((item) => ({ ...item, touch: true }));
    }
  }

  /** Items with no count go on until the clean run: they come in batches, each from its own seed. */
  private moreItems(): void {
    const step = this.playing()!;
    this.tryRound += 1;
    const last = this.items.at(-1) ?? null;
    this.items = lessonItems(step.task!.items!, `${this.seed}#${step.ref}#${this.tryRound}`, LESSON_RULES.tryRun * 2, last);
    this.itemIndex = 0;
  }

  private marksOf(): readonly LessonMark[] {
    if (this.asked()) return [];
    return this.playing()?.staff?.marks ?? [];
  }
}
