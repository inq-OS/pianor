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
import { standingMarks, lessonItems, spellingsOf, type LessonItem, type LessonItems, type LessonMark } from './lesson';
import { writingOf, type Block, type FingerMarkBlock, type LessonSource, type StepKind } from './source';
import { rhythmItems, strikes } from './rhythm';
import { asWritten, startsShown, strikeLeft, strikesOf, takeKey } from './strikes';
import { type PitfallReason, type StaffWriting, wrongArcs, wrongChange } from './parts';
import { headOf, playedPath, wrongPhrase } from './phrase';
import { FERMATA_FACTOR } from './sounds';
import { holdAsks, touchedAs, waitsForRelease, type KeyHeld, type NoteTouched } from './touch';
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
}

/** The steps of a source as played: teacher-only blocks and the teacher's notes left out; a task with nothing to play is none. */
export function playedSteps(source: LessonSource): PlayedStep[] {
  let staff: PlayedStep['staff'] = null;
  return source.steps.map((step) => {
    const blocks = step.blocks.filter((b) => !b.teacherOnly && b.type !== 'note');
    const first = <T extends Block['type']>(type: T) => blocks.find((b): b is Extract<Block, { type: T }> => b.type === type);
    const own = first('staff');
    if (own) {
      const { rhythm, ties, slurs, change, beats, signs, repeats, ...writing } = writingOf(own);
      // a rhythm that does not strike the staff's notes gives way to them, as names do, and so do ties, slurs, a new key, lengths, signs and repeats that are not over them
      const arcs = wrongArcs(own.notes.length, own) === null ? { ...(ties ? { ties } : {}), ...(slurs ? { slurs } : {}) } : {};
      const moved = change && wrongChange(own.notes.length, own) === null ? { change } : {};
      const said = wrongPhrase(own.notes.length, own) === null ? { ...(beats ? { beats } : {}), ...(signs ? { signs } : {}), ...(repeats ? { repeats } : {}) } : {};
      // the marks go by the signs that are left
      staff = { notes: [...own.notes], marks: standingMarks({ ...writing, ...arcs, ...moved, ...said, notes: own.notes, marks: own.marks }), ...writing, ...arcs, ...moved, ...said, ...(rhythm !== undefined && strikes(rhythm, own.notes) ? { rhythm } : {}) };
    }
    const keys = first('keys')?.notes ?? [];
    const sound = first('sound');
    const fingers = first('fingers');
    const task = first('task') ?? null;
    const playable = task !== null && (task.items !== undefined || staff !== null || keys.length > 0 || sound !== undefined);
    return {
      kind: step.kind, ref: step.id ?? step.kind, say: first('say')?.text ?? null, staff, ownStaff: own !== undefined, keys: [...keys],
      sound: sound ? { notes: [...sound.notes], shown: sound.shown } : null, task: playable ? task : null,
      fingers: fingers ? { marks: [...fingers.marks], mode: fingers.mode ?? 'fade' } : null,
    };
  });
}

/** A step's staff as an item: its notes played as they are written, bars repeated both times. */
export function staffItem(staff: NonNullable<PlayedStep['staff']>): LessonItem {
  const { notes, names, fifths, fingers, chords, measure, firstBar, ties, slurs, change, beats, signs, repeats } = staff;
  const path = playedPath(notes.length, staff), played = <T>(list: T[]): T[] => path?.map((at) => list[at]!) ?? list;
  const written = spellingsOf(notes, names);
  return { shown: notes, answer: played(notes), ...(path ? { path } : {}), ...(beats ? { beats } : {}), ...(signs ? { signs } : {}), ...(repeats ? { repeats } : {}), ...(written ? { spelled: { shown: written, answer: played(written) } } : {}), ...(fifths === undefined ? {} : { fifths }), ...(chords ? { chords } : {}), ...(measure ? { measure } : {}), ...(firstBar === undefined ? {} : { firstBar }), ...(ties ? { ties } : {}), ...(slurs ? { slurs } : {}), ...(change ? { change } : {}), ...(fingers ? { fingers: { shown: fingers, answer: played(fingers) } } : {}) };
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
  const fifths = staffs[0]?.fifths;
  return { shown: notes, answer: notes, spelled: { shown: written, answer: written }, chords, ...(ties.length > 0 ? { ties } : {}), ...(slurs.length > 0 ? { slurs } : {}), ...(fifths === undefined ? {} : { fifths }) };
}

/** Whether the asked item begins with the note it shows (a scale's tonic, not a chord's root) and that is still to be played: the cursor waits on it. */
export function awaitsShown(item: Pick<LessonItem, 'shown' | 'answer' | 'chords'> & { played: number }): boolean {
  return item.played === 0 && startsShown(item);
}

export const LESSON_RULES = {
  /** `AX-3 provisional:` clean items in a row that finish Try (AX-1: a run, not a total). */
  tryRun: 5,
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
}

export type LessonPress =
  | { verdict: 'ignored' }
  | { verdict: 'right'; itemDone: boolean; stepDone: boolean }
  /** A bar asked in time, or a phrase whose touch is asked, that does not count: it is asked again. */
  | { verdict: 'missed' }
  /** `pitfall`: the mistake has the reason of the lesson's pitfall, so its card comes back. */
  | { verdict: 'wrong'; midi: number; reason: WrongReason; pitfall: boolean };

/** How long after the key before it one is played, and how long it is then held, in beats: what the auto-player goes by. */
interface Awaited { beats: { after: number; hold: number } }
/** The share of its length each hold is played at: joined past the next key, the others well inside their bands. */
const PLAYED_SHARE = { joined: 1.2, lifted: 0.7, short: 0.3, held: 0.85, long: FERMATA_FACTOR } as const;
function beatsAwaited(item: LessonItem, at: number): Awaited['beats'] {
  const asks = holdAsks(item), length = (i: number) => item.beats?.[headOf(item, i)] ?? 1;
  return { after: at === 0 ? 1 : length(at - 1) * (asks[at - 1] === 'long' ? FERMATA_FACTOR : 1), hold: length(at) * PLAYED_SHARE[asks[at] ?? 'held'] };
}

/** What is kept of a step left halfway (`LessonRun.replay`). */
interface PausedStep {
  items: LessonItem[];
  itemIndex: number;
  wrongOnItem: number;
  finishedInStep: number;
  run: number;
  firstTry: number;
  tally: AnswerTally;
}

export class LessonRun {
  private readonly steps: PlayedStep[];
  /** The step whose counted task gives the medal (the last one), or -1. */
  private readonly medalStep: number;
  /** The reason of the lesson's pitfall: a wrong key with it in an asked step brings the pitfall card back. */
  private readonly pitfallReason: PitfallReason | null;
  private stepIndex = 0;
  /** The furthest place reached: a done step played again goes back here when it ends. */
  private reached = 0;
  /** The step left halfway to play a done one again, kept to go on with. */
  private paused: PausedStep | null = null;
  /** Steps begun so far, so a step begun twice deals other items the second time. */
  private begun = 0;
  private items: LessonItem[] = [];
  private itemIndex = 0;
  private played = 0;
  private wrongOnItem = 0;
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
  private finished: { ref: string; tally: AnswerTally }[] = [];
  /** The keys of a phrase whose touch is judged, and how the last one that did not count went, until it is begun again. */
  private keys: KeyHeld[] = [];
  private missedTouch: NoteTouched[] | null = null;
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
    this.steps = playedSteps(lesson);
    this.medalStep = this.steps.map((s) => s.task?.count !== undefined).lastIndexOf(true);
    this.pitfallReason = this.steps.find((s) => s.task?.reason !== undefined)?.task?.reason ?? null;
    this.touches = this.steps.some(({ task }) => task?.items?.kind === 'read' && task.items.touch === true);
    this.enter(0);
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

  /** Plays the done step `index` again (ft_1_39.AC7); when it ends, or at `resume`, the lesson goes on where it was at the furthest place. False when the step is not done. */
  replay(index: number): boolean {
    if (index < 0 || index >= this.reached || index === this.stepIndex) return false;
    if (this.stepIndex === this.reached && this.tally) {
      this.paused = { items: this.items, itemIndex: this.itemIndex, wrongOnItem: this.wrongOnItem, finishedInStep: this.finishedInStep, run: this.run, firstTry: this.firstTry, tally: this.tally };
    }
    this.enter(index);
    return true;
  }

  /** True while a done step is played again with a step still to finish at the furthest place. */
  replaying(): boolean {
    return this.stepIndex < this.reached && this.reached < this.steps.length;
  }

  /** Leaves the done step being played again for the furthest place, where that was left. False when none is played again. */
  resume(): boolean {
    if (!this.replaying()) return false;
    this.goTo(this.reached);
    return true;
  }

  /** The place after the step being played: the furthest when it was done before. */
  private onward(): void {
    this.goTo(Math.max(this.stepIndex + 1, this.reached));
  }

  /** Enters `index`, going on with it where it was left halfway, the item then asked from its start. */
  private goTo(index: number): void {
    const paused = index === this.reached ? this.paused : null;
    this.enter(index);
    if (!paused) return;
    Object.assign(this, paused);
    this.paused = null;
    paused.tally.ask(this.clock());
  }

  /** Starts at `index` (Play this step, ft_1_43): the steps before it count as not played. */
  startAt(index: number): void {
    this.paused = null;
    this.enter(Math.max(0, Math.min(index, this.steps.length - 1)));
  }

  /** The item on the staff now, or null in the show and when the lesson is done. */
  current(): LessonNow | null {
    const item = this.items[this.itemIndex];
    if (!item) return null;
    return { ...item, played: this.played, marks: this.marksOf() };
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
    if (step === 'copy' || step === 'pitfall') return awaited;
    if (step !== 'try') return [];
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
    this.missedTouch = notes;
    this.played = 0;
    this.rightMs = [];
    return this.missed();
  }

  /** A phrase or a bar that does not count is asked again. */
  private missed(): LessonPress {
    this.wrongOnItem += 1;
    this.tally?.miss();
    if (this.untilRun()) this.run = 0;
    return { verdict: 'missed' };
  }

  press(event: NoteEvent): LessonPress {
    if (event.kind === 'off' || event.velocity === 0) return this.release(event);
    const item = this.items[this.itemIndex];
    // the last key's release was lost, or the student goes on with it down: the phrase is over
    if (item?.touch && this.played >= item.answer.length) {
      this.keys.at(-1)!.offMs = event.timeMs;
      return this.phraseTouched(item);
    }
    if (!item || item.rhythm || this.played >= item.answer.length) return { verdict: 'ignored' };
    const taken = takeKey(item, this.played, event.midi);
    if (!taken) {
      this.wrongOnItem += 1;
      this.tally?.miss();
      if (this.untilRun()) this.run = 0;
      const before = this.keys.at(-1);
      if (before) before.slipped = true;
      const { reason } = classifyWrongNote(event.midi, strikeLeft(item.answer.length, item.chords, this.played).map((i) => item.answer[i]!));
      // the card shows a step, so it comes back only where steps are what is asked
      const kind = this.itemsKind();
      return { verdict: 'wrong', midi: event.midi, reason, pitfall: (kind === 'step' || kind === 'majorScale' || (kind === 'minorScale' && !this.bothWays())) && reason === this.pitfallReason };
    }
    this.items[this.itemIndex] = taken;
    this.played += 1;
    this.rightMs.push(event.timeMs);
    if (item.touch) {
      if (this.played === 1) this.missedTouch = null;
      this.keys.push({ midi: event.midi, onMs: event.timeMs, offMs: null, ...(event.loudness === undefined ? {} : { loudness: event.loudness }), slipped: false });
    }
    if (this.played < item.answer.length) return { verdict: 'right', itemDone: false, stepDone: false };
    if (item.touch) return waitsForRelease(item) && RELEASES.told ? { verdict: 'right', itemDone: false, stepDone: false } : this.phraseTouched(item);
    return this.itemPlayed(item);
  }

  /** Every note of the item is played: it is paid, and the next one comes. */
  private itemPlayed(item: LessonItem): LessonPress {
    this.earned += this.pay(`lesson:${this.lesson.id}:${asWritten(item.answer, item.chords).join('-')}`, { notes: item.answer, ms: this.rightMs, misses: this.wrongOnItem }, skillOfTopic(this.lesson.topic));
    return { verdict: 'right', itemDone: true, stepDone: this.finishItem() };
  }

  /** A bar asked in time is over (`RhythmRun` judged it): one that counts ends the item, any other is asked again. */
  bar({ counts, ms }: BarPlayed): LessonPress {
    const item = this.items[this.itemIndex];
    if (!item?.rhythm) return { verdict: 'ignored' };
    if (!counts) return this.missed();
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
      this.onward();
    } else {
      this.itemIndex += 1;
      if (untilRun && this.itemIndex >= this.items.length) this.moreItems();
      this.played = 0;
      this.wrongOnItem = 0;
      this.rightMs = [];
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
    const again = index < this.reached || this.begun > index;
    this.begun += 1;
    if (index === this.medalStep) this.firstTry = 0;
    this.stepIndex = index;
    this.reached = Math.max(this.reached, index);
    this.itemIndex = 0;
    this.played = 0;
    this.wrongOnItem = 0;
    this.rightMs = [];
    this.forgetTouch();
    this.finishedInStep = 0;
    this.run = 0;
    const step = this.playing();
    const task = step?.task ?? null;
    this.tally = task ? new AnswerTally(this.clock()) : null;
    this.items = [];
    if (!step || !task) return;
    if (task.items && task.count !== undefined) this.items = lessonItems(task.items, `${this.seed}#${step.ref}${again ? `#again${this.begun}` : ''}`, task.count);
    else if (task.items) this.moreItems();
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
