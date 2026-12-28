import type { HelpColours } from '../core/help/topics';
import { asWrittenPlan, octavesOff } from '../core/piano/standIn';
import { knownMarks, saysTerm } from '../core/lessons/knownMarks';
import { midiToSpelling, type Spelling } from '../core/chart/pitch';
import { isCadence, isChord, isNumeral, isScale, isTone, type MarkKind } from '../core/lessons/parts';
import { blackGroups, earOn, keyboardOn, keyboardRange } from '../core/lessons/keyboard';
import { headOf, isLoudness, isSuddenSign, phraseWriting } from '../core/lessons/phrase';
import { heardPlaces, heardWhole } from '../core/lessons/heardQuestions';
import { isNamedUnder } from '../core/lessons/signMarks';
import { BEAT_MS, playedSoFar, soundsOf, type Heard } from '../core/lessons/sounds';
import { strikeLeft, strikeBegun, strikeOthers } from '../core/lessons/strikes';
import { showsBars } from '../core/lessons/touch';
import { drawTouched } from './lessonTouch';
import { rhythmItems } from '../core/lessons/rhythm';
import { LessonBar } from './lessonRhythm';
import { inkOf, MARK_INK, markText, signOf, underMark } from './markText';
import { askLine, keysWaiting, drawGiven, drawRead, LESSON_FINGERS, type WrongNow } from './lessonAsk';
import { lessonChart, remindsOfSigns } from '../core/lessons/chart';
import { LessonRun, staffItem, type LessonNow, type LessonPress, type LessonStep, type PickNow, type PlayedStep } from '../core/lessons/run';
import type { KeptStroke, LessonSource } from '../core/lessons/source';
import { resolveLesson } from '../core/lessons/variant';
import type { HoldStrokes } from '../core/studio/live';
import { flatPay } from '../core/progression/playXp';
import { suggestedLesson } from '../core/lessons/path';
import { lessonCards } from '../core/recall/cards';
import type { Chart } from '../core/chart/schema';
import { spellingsOf, type Lesson, type LessonItem, type LessonMark } from '../core/lessons/lesson';
import { rhythmOn, type Medal } from '../core/learn/progress';
import { rectCentre, type Rect } from '../core/layout/rect';
import { cleanRunColour, noteColours } from '../core/layout/noteColours';
import { keepStroke, placeStroke, type DrawnOn } from '../core/layout/keptDrawing';
import { keysSpot, staffSpot } from '../core/layout/lessonSpot';
import { pickCards, pickStaffLayout } from '../core/layout/pickCards';
import { lightIn } from '../core/layout/spotlight';
import { layoutOnPaper, layoutOverFoot, layoutWholeOnPaper } from '../core/layout/staffSettings';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import type { StaffLayout } from '../core/layout/staffTypes';
import { lessonTrack, lineMiddle } from '../core/layout/lessonTrack';
import { MARK } from '../core/text/marks';
import { t, type StringKey } from '../core/text/strings';
import { LESSON_BOOK_PLAN, LESSON_CATALOG, LESSON_SOURCES, LESSONS, RECALL_CONFIG } from './lessonContent';
import { numberForLesson, openBookNumber, type LessonNumber } from './bookNumber';
import { startScene } from './scenes';
import { goBackFrom, type OriginalBookReturn } from './songReturn';
import { goOnByKey } from './adventure/goOnByKey';
import { contextOf } from './context';
import { exampleRate, exampleSpeedItem } from './exampleSpeed';
import { watchKeyBash } from './practice/bashDoor';
import { drawMedalClef } from './practice/prizeGlyphs';
import { CAP_HEIGHT } from './ui/pixel/font';
import { panelBitmap } from './ui/pixel/frames';
import { C } from './ui/pixel/palette';
import { BAR_BUTTON_HEIGHT } from './ui/pixel/playBars';
import { PixelImage, type PixelButton } from './ui/pixel/PixelObjects';
import { createBitmap, type Bitmap } from './ui/pixel/bitmap';
import { keyPictogram, type KeyPictogram } from '../core/layout/keyPictogram';
import { markLabelX, markPieces, markSides } from '../core/layout/lessonMarks';
import { HAND_UNITS, handPicture } from '../core/layout/handPicture';
import { FINGER_COLOURS, fingerView } from '../core/layout/fingerMarks';
import { lessonKeyRange, lessonKeys, type LessonKeys } from '../core/layout/lessonKeys';
import { PixelScene, QUESTION_FILL, type AnswerSlot, type ToolbarItem } from './ui/pixel/PixelScene';
import { ICONS } from './ui/pixel/iconArt';
import { PEN_COLOURS, penOutline } from './ui/penStroke';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { RhythmBarView } from './ui/staff/RhythmBarView';
import { DEFAULT_THEME, StaffView } from './ui/staff/StaffView';
import { areaRound } from './help/areas';

export interface LessonData {
  /** The lesson's id (`content/lessons/<id>.json`). */
  id: string;
  /** Play this step (ft_1_43): a lesson from the studio, played from its step `step`, saving nothing. */
  preview?: LessonPreview;
  /**
   * A teacher's own lesson given to the student (ft_1_43.AC7), opened from the road: played and kept as a shipped one (its
   * evidence, its medal, its XP), with no recall cards yet (TODO(R3) in ft_1_43); leaving goes back to the road.
   */
  own?: LessonSource;
  /** Opened from the rhythm trainer, on a value new there: leaving goes back to it, at the level the student had picked. From an old teaching book (ft_1_59 rule 12): back to its page. */
  from?: { scene: 'rhythm'; picked: number | null } | OriginalBookReturn;
}

/** An item as its staff is written: its lengths and signs, not the order it is played in. */
const plainly = (item: LessonItem): Omit<Heard, 'answer'> => ({ ...phraseWriting(item), ...(item.slurs ? { slurs: item.slurs } : {}), ...(item.measure ? { measure: item.measure } : {}) });

export interface LessonPreview {
  source: LessonSource;
  step: number;
  /** Live mode (ft_1_43 rule 7): the teacher's window, which hears where the lesson is and sends it to a step. */
  live?: LiveLesson;
}

export interface LiveLesson {
  /** The screen shows step `step` of `count` (`count` itself: the lesson is done). */
  entered(step: number, count: number): void;
  /** `go` is called with the step the teacher pressed; the answer ends it. */
  onStep(go: (step: number) => void): () => void;
  /** `held` gives what says how strokes drawn over the step in sight (in parts of the screen) are kept in the lesson, good after the step has gone too; null when none are. The answer ends it. */
  onKeep(held: () => HoldStrokes | null): () => void;
}

/** The step's line under the frame, and the step track at its right (art pixels from the main area's top). */
const LINE_Y = 6;
/** The question before a lesson is left halfway: the least width of its card, its rows, the room at its edge and an answer's width. */
const LEAVE = { width: 140, height: 44, pad: 6, answer: 50 } as const;
/** The staff starts under the line and the marks' labels, and fills the rest of the main area. */
const STAFF_TOP = 30;
/** Kiur's show: one note this long (ms of wall time), after a short breath before the first. */
const SHOW_NOTE_MS = BEAT_MS;
const SHOW_START_MS = 600;
/** A wrong key flashes the awaited note (or the "?") this long (ms of wall time). */
const WRONG_FLASH_MS = 700;
/** How long the right one of three stands green before the lesson goes on. */
const PICKED_MS = 500;
/** `AX-3 provisional:` what was found by ear stands on the staff this long, and the next question sounds so long after it is asked. */
const FOUND_MS = 1100, HEARD_AFTER_MS = 400;
/** The places still to be found by ear after the one asked: how pale they are, and how far apart in widths of the box. */
const LATER_ALPHA = 0.4, LATER_STEP = 1.5;
/** The "?" breathes while it waits for the answer: one breath this long (ms of wall time). */
const PULSE_MS = 600;
const MARK_LABEL = { half: C.red, whole: C.blue, interval: C.purpleDark, sign: C.purpleDark } as const;
const INK = 0x1a1a2a;
/** The keyboard with the finger marks (ft_1_44): this many rows at the foot of the main area, when the lesson has marks. */
const KEYS_ROWS = 62;
/** The keyboard with no finger marks, its keys only lit; and the row over it where the black keys' groups are numbered. */
const PLAIN_KEYS_ROWS = 34;
const GROUPS_ROWS = 10;
/** The keyboard between the two numbered hands (`keyboard: 'hands'`), a little higher so the numbers read. */
const HANDS_ROWS = 44;
/** Room between a watched or asked phrase's cursor arrow and the clean run under it (art pixels). */
const RUN_GAP = 4;
/** A label over the staff keeps this far from the paper's worn sides (art pixels). */
const PAPER_EDGE = 6;
const SIGN_INK = '#1b1b2f';
/** Try's clean run stands this far from the foot, on the sheet under the lanes. */
const BAR_RUN_ROWS = 15;
/** A clean-run box's side for a staff space of `S` cells. */
const runBox = (S: number) => Math.max(5, Math.round(S * 1.4));
const KEY_INK = { white: 0xfbf6ea, black: 0x22222c, edge: 0x6a6258, index: 0xffffff, idle: 0xa39a86, lit: 0xf2b632, litEdge: 0x8a5a00, group: 0xffffff } as const;
/** Room between the three answers of a pick and what stands over them. */
const PICK_GAP = 4;
/** An answer's frame: at rest, the right one lit to be picked, and the one just picked, right or wrong. */
const PICK_FRAME = { rest: 0x6a6258, lit: 0xf2b632, right: 0x2f8a4a, wrong: 0xc0392b } as const;
/** Round what a lesson's spotlight lights. */
const SPOT = { dark: 0.55, frame: 0xf2b632 } as const;
/** Over the desk and the staff, as the frame's layer over the staff. */
const OVER_DEPTH = 20;

/** Lesson visits so far, for the auto-player's step ids. */
let lessonRuns = 0;
/** The key the auto-player presses to go on from a watched step, and how long it watches first (ms). */
const WATCHED_GO_KEY = 60;
const WATCHED_GO_MS = 1000;

/**
 * One lesson (ft_1_39 rules 3 to 6, core_17): its steps on one screen, as many and of what kinds it has (ft_1_43.AC2). Kiur plays the show while the keys light and the
 * staff's cursor follows; the student copies it with the keys lit, plays the pitfall, tries new items while the light fades,
 * plays the tune, and answers the check from the staff with no light. Marks name what lies between two notes (a half or
 * a whole step) above the staff. A wrong key with the pitfall's reason brings the pitfall card back. Every right note's
 * theory XP is saved at once. A step with nothing to play is watched: Kiur plays its notes, its sound sounds, and a key or ▶
 * goes on. A teacher's words show by the academic hat, said by no one (d326). Played from the studio (Play this step), nothing
 * is saved. The rules are `core/lessons/run.ts`; this scene plays, lights and draws them.
 */
export class LessonScene extends PixelScene {
  /** A screen of the application layer (d338): its words and icons sharp, Kiur, the frame and the prizes pixel. */
  protected override sharpText = true;
  protected override autoPlayHere = true;
  /** This visit's mark on the auto-player's step ids: a lesson played again is a new run. */
  private runMark = 0;
  protected override keyboardNavigation = false;

  /** The shipped lesson (format 1) behind the run, for its recall cards and its place in the list; null for a teacher's own. */
  private lesson: Lesson | null = null;
  private source!: LessonSource;
  private preview: LessonPreview | null = null;
  /** The trainer it was opened from. */
  private from: LessonData['from'] | null = null;
  /** A teacher's own lesson given to the student, kept as a shipped one; null otherwise. */
  private ownLesson: LessonSource | null = null;
  private run!: LessonRun;
  private staff: StaffView | null = null;
  private unsubscribe: (() => void) | null = null;
  /** The note Kiur is playing in the show, by index on the staff; null when he is not. */
  private showing: number[] | null = null;
  /** The bar of a lesson on rhythm on the staff now, in the show the one the game plays; null where keys are asked. */
  private bar: LessonBar | null = null;
  /** The tap the auto-player was last told of. */
  private awaitedId: string | number | null = null;
  /** Which of the bars the game plays, and in which step: another step begins with its first. */
  private showBar = 0;
  private showAt = -1;
  /** A step was reached and has not begun yet (`enterStep`), while how the last answer went still stands. */
  private toEnter = false;
  /** The question found by ear that sounded last (`LessonRun.heardNow`). */
  private heardId = '';
  /** The small staves on the answers of a pick. */
  private pickStaves: StaffView[] = [];
  private showTimers: Phaser.Time.TimerEvent[] = [];
  /** A wrong key, or a bar missed, shows until this time (wall ms). */
  private wrongUntil = 0;
  /** The wrong key just pressed, red on the staff and on the keyboard under it; null for a bar missed. */
  private wrongKey: number | null = null;
  /** The place in the answer it was struck for, when the phrase begins again after it. */
  private wrongFrom: number | undefined;
  /** The pitfall card shows until this time (wall ms). */
  private cardUntil = 0;
  /** The clean run a wrong key just emptied: its boxes flash red while the wrong key flashes. */
  private lostRun = 0;
  private pulse: Phaser.Tweens.Tween | null = null;
  private timers: Phaser.Time.TimerEvent[] = [];
  /** What `playNotes` still has to play, the keys it holds down now, and which strike of a question found by ear sounds. */
  private soundTimers: Phaser.Time.TimerEvent[] = [];
  /** Plays what `playNotes` played last again. */
  private soundsAgain: (() => void) | null = null;
  private readonly sounding = new Set<number>();
  private heardAt: number | null = null;
  /** The finger marks laid out on the keyboard at the foot as last drawn (ft_1_44), for the tests; null with none. */
  private laidFingers: LessonKeys | null = null;
  /** The keys lit on the keyboard under the staff as last drawn and the sizes of the groups numbered over it, for the tests; null with no keyboard. */
  /** The step's staff, keys and paper as last drawn; null while something else stands there. */
  private picture: DrawnOn | null = null;
  /** How many notes of the staff as last drawn are struck, the second heads of tied ones left out. */
  private struck = 0;
  /** The keyboard's keys as last drawn, and what the spotlight lights, in layout cells. */
  private drawnKeyboard: LessonKeys['keys'] | null = null;
  private shownSpot: Rect | null = null;
  private drawnKeys: { lit: number[]; groups: number[] } | null = null;
  /** The lesson's medal as kept in the knowledge document (the better of this check's and the one held, ft_1_39.AC5); null until kept. */
  private keptMedal: Medal | null = null;
  /** The lesson the book suggests once this one's medal is kept; null when it suggests none, or another place opened this one. */
  private nextLesson: Lesson | null = null;
  /** The number of an old piano book the lesson's end offers; null when none practises it, for a teacher's own lesson and in the studio. */
  private number: LessonNumber | null = null;
  /** The question "Leave the lesson?" stands over the lesson, with its two answers; null when it does not. */
  private leaveAsk: { no: PixelButton; yes: PixelButton; on: PixelButton } | null = null;
  private asking = false;

  /** The marks whose term the student has learned in a lesson with a medal: Show writes them as ½ or 1 alone (ft_1_39.AC8). */
  private known: ReadonlySet<MarkKind> = new Set();

  constructor() {
    super('lesson');
  }

  init(data: LessonData): void {
    this.preview = data.preview ?? null;
    this.from = data.from ?? null;
    this.ownLesson = this.preview ? null : data.own ?? null;
    const master = this.preview?.source ?? this.ownLesson ?? LESSON_SOURCES.get(data.id) ?? LESSON_SOURCES.get(LESSONS[0]!.id)!;
    this.source = resolveLesson(master, [], { role: 'student' });
    const lesson = this.preview || this.ownLesson ? null : LESSONS.find((l) => l.id === master.id) ?? null;
    this.lesson = lesson;
    this.number = lesson ? numberForLesson(contextOf(this), lesson.topic, this.from && 'original' in this.from ? this.from : null) : null;
    // a right note is paid by the lesson's place in the list and how new the note is, and saved at once (ft_0_10 reward
    // signals); a lesson played from the studio pays nothing. `AX-3 provisional:` a teacher's own lesson pays as the
    // shipped lesson on its topic, else as the middle of the list
    const like = lesson ?? (this.ownLesson ? LESSONS.find((l) => l.topic === master.topic) ?? LESSONS[Math.floor(LESSONS.length / 2)] : undefined);
    const pay = like && !this.preview ? this.linePay() : flatPay;
    this.run = new LessonRun(this.source, `${master.id}-${Date.now()}`, pay, () => this.playNow());
    if (this.preview) this.run.startAt(this.preview.step);
    this.riseFrom();
    this.keptMedal = null;
    this.nextLesson = null;
    this.asking = false;
    this.showing = null;
    this.wrongUntil = 0;
    this.cardUntil = 0;
    this.lostRun = 0;
    this.showAt = -1;
    this.toEnter = false;
    this.heardId = '';
  }

  override create(): void {
    this.input.keyboard?.on('keydown-ESC', () => (this.asking ? this.stay() : this.askLeave()));
    this.onWindowKey((event) => this.answerKey(event));
    this.events.once('shutdown', () => this.stop());
    this.runMark = ++lessonRuns;
    watchKeyBash(this, contextOf(this).keyboard, () => this.leave(), { held: () => this.dropBar(), back: () => this.takeUp() });
    // in a rhythm bar that runs every key is a tap, the low ones too: heard at once, and no call (ft_1_90 rule 11)
    this.playsPiano({ when: () => !this.bar?.running || this.bar.waits, held: () => this.dropBar(), back: () => this.takeUp(), anew: () => this.barAnew() });
    this.unsubscribe = contextOf(this).keyboard.onNote((event) => {
      if (!this.scene.isActive()) return;
      // a piano key under the question stays in the lesson, and is not an answer to it
      if (this.asking) {
        if (event.kind === 'on' && event.velocity > 0) this.stay();
        return;
      }
      // a key while Kiur plays ends his show: the student is ready to copy (the ergonomics review)
      if (this.showing !== null) {
        // but the game's bars are waited out: a student taps along with them, and the new sign comes last
        if (event.kind === 'on' && event.velocity > 0 && !this.bar) this.endShow();
        return;
      }
      // a key soon after a bar's end is a late tap, and does not end the step that comes next
      if (this.bar?.standing) return this.bar.key(event);
      // a watched step: a key goes on
      if (this.watched()) {
        if (event.kind === 'on' && event.velocity > 0) this.goOn();
        return;
      }
      if (this.bar) return this.bar.key(event);
      // the answer being played stops what sounds of the question
      if (event.kind === 'on' && event.velocity > 0 && this.run.heardNow()) this.stopSound(event.midi);
      this.answered(this.run.cleanRun(), this.run.press(event));
    });
    goOnByKey(this, () => (this.run.step() === 'done' && !this.asking ? { atEnd: true, press: () => this.goesOnNow()?.() } : null));
    if (this.preview?.live) {
      this.events.once('shutdown', this.preview.live.onStep((step) => this.goToStep(step)));
      this.events.once('shutdown', this.preview.live.onKeep(() => this.heldTo()));
    }
    this.known = new Set();
    super.create();
    this.enterStep();
    void this.readKnown().then(() => {
      if (this.known.size > 0 && this.scene.isActive()) this.redraw();
    });
  }

  /** What a key, or a bar played in time, made of the item asked: it is kept, paid and drawn; `runBefore`, the clean run it met. */
  private answered(runBefore: number, result: LessonPress): void {
    if (result.verdict === 'ignored') return;
    this.keepAnswer(result);
    this.showAnswer(runBefore, result);
  }

  private showAnswer(runBefore: number, result: LessonPress): void {
    // the pitfall card stays until the next key (the ergonomics review)
    if (!(result.verdict === 'wrong' && result.pitfall)) this.cardUntil = 0;
    // a right key ends the red at once: it would stand by the next note awaited
    if (result.verdict === 'right') this.wrongUntil = 0;
    if (result.verdict === 'right' && result.stepDone) this.later(0, () => this.enterStep());
    if (result.verdict === 'missed') {
      this.lostRun = runBefore;
      this.wrongUntil = this.playNow() + WRONG_FLASH_MS;
      this.wrongKey = null;
      // the step is left: its example does not sound on into the next
      if (result.away) this.hush();
      this.later(WRONG_FLASH_MS, () => {
        if (result.away) return this.takeWrongWay();
        this.run.settle();
        this.redraw();
      });
    } else if (result.verdict === 'picked') {
      const found = this.run.current()?.heard;
      if (!found) this.hush();
      this.later(found ? FOUND_MS : PICKED_MS, () => this.answered(this.run.cleanRun(), this.run.settle()));
    } else if (result.verdict === 'wrong') {
      this.wrongUntil = this.playNow() + WRONG_FLASH_MS;
      this.wrongKey = result.midi;
      this.wrongFrom = result.from;
      this.lostRun = runBefore;
      this.later(WRONG_FLASH_MS, () => (result.away ? this.takeWrongWay() : this.redraw()));
      if (result.pitfall) this.cardUntil = Number.POSITIVE_INFINITY;
    }
    this.redraw();
    this.soundQuestion();
  }

  private keepAnswer(result: LessonPress): void {
    if (result.verdict !== 'right') return;
    if (result.stepDone) this.toEnter = true;
    if (!this.preview && (this.lesson || this.ownLesson)) {
      const { lesson, source } = this;
      const { profiles } = contextOf(this);
      // a finished step is kept as evidence, and the check's medal and the lesson's recall cards in the knowledge document (core_14, core_15, ft_1_39 slice 2)
      if (result.stepDone) void profiles.addEvidence(this.run.takeEvidence(new Date().toISOString()));
      const medal = this.run.medal();
      if (result.stepDone && medal) {
        const cards = lesson ? lessonCards(lesson, new Date().toISOString(), RECALL_CONFIG.firstReviewDays) : [];
        void profiles.keepLessonMedal(source.id, medal, cards).then(async (kept) => {
          this.keptMedal = kept;
          await this.readKnown();
          if (lesson) await this.findNext(lesson);
          if (this.scene.isActive() && !this.bar?.standing) this.redraw();
        });
      }
    }
  }

  /** Reads the marks the student knows by their medals; a lesson tried from the studio shows the words, as a new student sees it. */
  private async readKnown(): Promise<void> {
    if (!this.preview) this.known = knownMarks(LESSONS, (await contextOf(this).profiles.knowledge()).medals);
  }

  protected override back(): void {
    this.askLeave();
  }

  /** The book's next lesson now that `lesson` has its medal: what the end offers first. */
  private async findNext(lesson: Lesson): Promise<void> {
    const { medals } = await contextOf(this).profiles.knowledge();
    const next = suggestedLesson(LESSON_BOOK_PLAN, LESSONS, medals);
    this.nextLesson = next && next.id !== lesson.id ? next : null;
  }

  /**
   * The corner Back and Esc: a lesson halfway through asks once before it is left, as its steps begin again next time; one
   * not begun, a finished one and a step played from the studio are left at once. AX-3 provisional: one question, two answers.
   */
  private askLeave(): void {
    const begun = this.run.furthest() > 0 || (this.run.current()?.played ?? 0) > 0;
    const finished = this.run.furthest() >= this.run.count();
    if (this.preview || !begun || finished) return this.leave();
    if (this.asking) return;
    this.hush();
    this.asking = true;
    this.redraw();
    this.focusOn(this.leaveAsk?.no);
  }

  /** No: the lesson goes on where it was; a watched step plays from its start. */
  private stay(): void {
    this.asking = false;
    // the question's ring goes with it, so Space goes on in the lesson again
    this.hideFocus();
    this.takeUp();
  }

  /** Goes the wrong way that is open, the step's misses kept as evidence. */
  private leaveWrong(): boolean {
    if (!this.run.leave()) return false;
    if (!this.preview && (this.lesson || this.ownLesson)) void contextOf(this).profiles.addEvidence(this.run.takeEvidence(new Date().toISOString()));
    return true;
  }

  /** The wrong answer was seen: the step it leads to begins (core_17 rule 11). */
  private takeWrongWay(): void {
    if (!this.leaveWrong()) return;
    this.redraw();
    this.enterStep();
  }

  /** The lesson goes on after it was held: the step on the staff, which begins if it is watched or had not begun. */
  private takeUp(): void {
    // held while a wrong answer was shown: its way is taken now
    if (!this.asking && this.leaveWrong()) this.toEnter = true;
    if (!this.asking) this.keepAnswer(this.run.settle());
    this.redraw();
    // under the question whether to leave nothing plays; its No comes here again
    if (this.asking) return;
    if (this.watched() || this.toEnter) this.enterStep();
    else this.soundQuestion();
  }

  /** The question's keys: Left and Right move between its answers, Enter and Space press one. */
  private answerKey(event: KeyboardEvent): void {
    if (!this.leaveAsk || this.sys.isPaused()) return;
    const ask = this.leaveAsk;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      ask.on = event.key === 'ArrowLeft' ? ask.no : ask.yes;
      this.focusOn(ask.on);
    } else if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) ask.on.press();
    else return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  private drawLeaveQuestion(): void {
    const { width, height } = this.px;
    const ask = t('lessons.leave.ask');
    const w = Math.max(LEAVE.width, this.textWidth(ask) + 2 * LEAVE.pad), h = LEAVE.height;
    const x = Math.floor((width - w) / 2), y = Math.max(0, Math.floor((this.mainRows - h) / 2));
    const shade = this.add.rectangle(0, 0, width, height, 0x000000, 0.5).setOrigin(0, 0).setInteractive();
    shade.on('pointerup', () => this.stay());
    this.root.add(shade);
    this.root.add(new PixelImage(this, x, y, panelBitmap(w, h, 'panel')).setInteractive().setName('leavePanel'));
    this.label(0, y + LEAVE.pad + 2, ask).centerAt(x + w / 2);
    const row = { y: y + h - LEAVE.pad - BAR_BUTTON_HEIGHT / 2, width: LEAVE.answer, height: BAR_BUTTON_HEIGHT };
    // No, on the left, the keyboard's first and the louder, stays
    const no = this.button({ ...row, x: x + w / 2 - LEAVE.answer / 2 - 4, label: t('room.leave.no'), onClick: () => this.stay() });
    const yes = this.button({ ...row, x: x + w / 2 + LEAVE.answer / 2 + 4, label: t('room.leave.yes'), look: 'card', onClick: () => this.leave() });
    this.leaveAsk = { no, yes, on: no };
  }

  /** Kiur's show and the step's sound stop. */
  private hush(): void {
    this.silenceShow();
    this.dropBar();
    for (const timer of this.timers) timer.remove();
    this.timers = [];
    this.stopSound();
    // a question cut short sounds again when the lesson goes on
    this.heardId = '';
    const { piano } = contextOf(this).audio;
    for (const midi of [...(this.run.playing()?.sound?.notes ?? []), ...(this.run.current()?.answer ?? [])]) piano.noteOff(midi);
  }

  /** A done step's number pressed (ft_1_39.AC7): it plays again, then the lesson goes on where it was; the furthest step's own number goes back to it at once. */
  private playAgain(index: number): void {
    this.hush();
    this.wrongUntil = 0;
    this.cardUntil = 0;
    // a right answer still standing green counts
    this.keepAnswer(this.run.settle());
    if (!(index === this.run.leftAt() ? this.run.resume() : this.run.replay(index))) return this.takeUp();
    this.redraw();
    this.enterStep();
  }

  /** The teacher's press in live mode (ft_1_43 rule 7): step `index` begins, played before or not. */
  private goToStep(index: number): void {
    this.hush();
    this.wrongUntil = 0;
    this.cardUntil = 0;
    this.showAt = -1;
    this.run.startAt(index);
    this.redraw();
    this.enterStep();
  }

  /** The finger marks on the keyboard at the foot as drawn now (ft_1_44), for the tests. */
  get shownFingers(): LessonKeys | null {
    return this.laidFingers;
  }

  get shownKeys(): { lit: number[]; groups: number[] } | null {
    return this.drawnKeys;
  }

  protected override clear(): void {
    this.drawnKeys = null;
    this.shownSpot = null;
    this.pulse?.remove();
    this.pulse = null;
    this.staff?.destroy();
    this.staff = null;
    for (const view of this.pickStaves) view.destroy();
    this.pickStaves = [];
    if (this.bar) {
      this.bar.view?.destroy();
      this.bar.view = null;
    }
    this.leaveAsk = null;
  }

  protected draw(): void {
    const { width, scale } = this.px;
    const { lights } = contextOf(this);
    this.sky();
    const step = this.run.step();
    this.preview?.live?.entered(this.run.at(), this.run.count());
    this.tellAwaited(step);
    // the step's line in marks (d312): the ear for Show, listen again for Copy, ½▲ or 1▲ for a step, ▶ for Play-along
    const round = this.run.round();
    // the root the step is on, of those it goes round
    const parts = [...this.lineParts(step), ...(round ? [`${round.at}/${round.of}`] : [])], line = this.markLine(lineMiddle(width, this.run.count(), this.markWidth(parts), this.cornerStrip.right), LINE_Y, parts, C.white);
    this.drawTrack(line.x + line.width);
    if (this.asking) {
      lights.setLitKeys([]);
      this.drawLeaveQuestion();
      return;
    }
    // how a bar went stands before what comes next is shown
    if (this.bar?.standing) return this.drawBar();
    const litKeys = this.showing === null ? this.run.lit() : this.showing.map((i) => this.showItem()!.answer[i]!);
    lights.setLitKeys(litKeys);

    if (step === 'done') {
      this.dropBar();
      this.drawDone();
      return;
    }
    // the finger marks of the steps so far, on a keyboard at the foot (ft_1_44); the staff keeps the room above it
    const fingers = this.run.fingers();
    this.laidFingers = null;
    const playing = this.run.playing()!, picks = this.run.picks();
    const keysRows = fingers ? KEYS_ROWS : keyboardOn(playing) ? this.plainKeysRows() : 0;
    // the three answers of a pick stand at the foot, under the staff and the keys
    const cards = picks ? pickCards(width, this.mainRows - STAFF_TOP, picks.of, playing.ownStaff || keysRows > 0) : [];
    const foot = cards.length > 0 && (playing.ownStaff || keysRows > 0) ? this.mainRows - STAFF_TOP - cards[0]!.y + PICK_GAP : 0;
    this.drawnKeyboard = null;
    this.picture = null;
    if (keysRows > 0) this.drawKeys(fingers, litKeys, keysRows, foot);
    const rhythm = this.rhythmNow();
    if (rhythm) this.drawBar();
    else this.dropBar();
    const layout = rhythm ? null : this.drawStaffNow(step, keysRows + foot);
    const picture: DrawnOn = {
      staff: layout ? { layout, page: this.staff!.currentPage, x: 0, y: STAFF_TOP, k: 1 / scale, struck: this.struck } : null,
      keys: this.drawnKeyboard, page: { x: 0, y: STAFF_TOP, w: width, h: this.mainRows - STAFF_TOP - foot },
    };
    this.picture = picture;
    if (playing.spotlight) this.drawSpotlight(playing.spotlight, picture);
    if (playing.drawing.length > 0) this.drawKept(playing.drawing, picture);
    if (rhythm) return;
    if (picks) this.drawPicks(picks, cards.map((c) => ({ ...c, y: c.y + STAFF_TOP })));
    if (this.playNow() < this.cardUntil) this.drawPitfallCard();
  }

  /** The staff of the step with its marks and what is asked on it, `under` rows left free at the foot; null for a step with nothing on the staff. */
  private drawStaffNow(step: LessonStep, under: number): StaffLayout | null {
    const { scale } = this.px;
    const asked = this.run.asked();
    const watched = this.watched();
    // a watched step draws only its own staff (a staff before it is the one its task would ask)
    const staff = this.run.playing()?.ownStaff ? this.run.playing()!.staff : null;
    const now: LessonNow | null = watched ? (staff ? { ...staffItem(staff), played: 0, marks: staff.marks } : null) : this.pickedFrom(staff) ?? this.run.current();
    // a step with nothing on the staff (a sound asked back by ear) draws none
    if (!now || now.shown.length === 0) return null;
    const chart = lessonChart(now, asked);
    this.struck = chart.notes.length - chart.notes.filter((n) => n.tieNext).length;
    const top = this.mainTop + STAFF_TOP * scale;
    const height = Math.max(1, (this.mainRows - STAFF_TOP - 4 - under) * scale);
    const runs = asked && step === 'try', runFloor = this.mainRows - under - 12;
    const named = asked ? undefined : now.marks.filter((mark) => isNamedUnder(mark.kind));
    const layout = this.laidOut(chart, { width: this.scale.width, height }, { touchRoom: now.touch === true && showsBars(now), whole: asked && now.path !== undefined }, runs ? (drawn) => this.runUnder(drawn, top) + runBox(drawn.staffSpace / scale) - runFloor : named?.length ? (drawn) => this.namesUnder(drawn, top, named) - (this.mainRows - under - 8) : null);
    // loudness signs are what is read here, so they are as dark as the notes
    const theme = now.signs?.some(([, sign]) => isLoudness(sign) || isSuddenSign(sign)) ? { ...DEFAULT_THEME, hint: SIGN_INK } : undefined;
    this.staff = new StaffView(this, layout, theme, { noteNames: this.run.letters(), ...LESSON_FINGERS }, { x: 0, y: top }, []);
    this.staff.setStandIns(octavesOff(chart, asWrittenPlan()));
    const wrong = this.playNow() < this.wrongUntil;
    this.drawStep(this.staff, now, { layout, chart, top, asked, watched, wrong, floor: this.mainRows - under - 8 });
    if (runs) this.drawRunUnder(layout, top, wrong, runFloor);
    return layout;
  }

  /** A phrase on the paper as big as it fits, all of it at once where a place in it is asked (`whole`); what stands under the cursor's arrow (the clean run, or the marks' names) reaches `past` its floor by so many rows, and the staff makes room for it. */
  private laidOut(chart: Chart, viewport: { width: number; height: number }, { touchRoom, whole }: { touchRoom: boolean; whole: boolean }, past: ((layout: StaffLayout) => number) | null): StaffLayout {
    const { profiles } = contextOf(this);
    const options = { ...staffSpaceLimits(this.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming, reminders: remindsOfSigns(this.source), allPlayTracks: true, nameRow: this.run.letters(), ...(touchRoom ? { touchRoom } : {}), dynamicRoom: true };
    const lay = whole ? layoutWholeOnPaper : layoutOnPaper;
    return layoutOverFoot((height) => lay(chart, { ...options, viewport: { ...viewport, height } }, profiles.staffSettings), viewport.height, (layout) => (past ? past(layout) * this.px.scale : 0), options.minStaffSpace);
  }

  /** The row the names of these marks end at, under the arrow of the last line of music, with a bracket where one goes over several notes. */
  private namesUnder(layout: StaffLayout, top: number, marks: readonly LessonMark[]): number {
    const k = 1 / this.px.scale, probe = this.sceneText(0, 0, 'Ag', { color: MARK_LABEL.sign }), { height } = probe;
    probe.destroy();
    return (Math.max(...layout.systems.map((sys) => sys.cursorTipY)) + top - this.mainTop + layout.staffSpace) * k + height + (marks.some((mark) => mark.to > mark.from) ? layout.staffSpace * k * 0.6 + 5 : 1);
  }

  /** What stands on the staff now: how a phrase was touched, the notes read so far, the question, or the notes with their marks. */
  private drawStep(staff: StaffView, now: LessonItem & { played: number; marks: readonly LessonMark[] }, on: { layout: StaffLayout; chart: Chart; top: number; asked: boolean; watched: boolean; wrong: boolean; floor: number }): void {
    const { layout, chart, top, asked, watched, floor } = on;
    const wrong: WrongNow | null = on.wrong ? { midi: this.wrongKey, layout, chart, naming: contextOf(this).profiles.noteNaming, at: this.wrongFrom === undefined ? undefined : headOf(now, this.wrongFrom) } : null;
    const touched = watched ? null : this.run.touched();
    if (touched) {
      drawTouched(this, { staff, layout, chart, top: top - this.mainTop, layer: this.overStaff(), scale: this.px.scale }, touched);
    } else if (this.run.picks()) {
      // read, not played: no note waits
      staff.setLabelled(now.marks.length > 0);
      this.drawMarks(layout, top, now.marks, false, [], floor);
    } else if (now.read) {
      // where the way through the notes is what is asked, the cursor shows it only while the keys are lit
      // from memory: what is still to come is seen until the first key
      if (now.memory && now.played > 0) staff.setHidden(now.shown.map((_, i) => i).slice(now.played));
      drawRead(staff, now, wrong, now.path && (!now.lengths || now.lower) ? this.run.help().length > 0 : !!now.lengths || this.run.step() !== 'check');
    } else if (asked) {
      drawGiven(staff, chart.notes.length, now.shown.length, now);
      // what was found by ear stands a moment, and asks nothing more
      if (now.played < now.answer.length) this.drawQuestion(staff, layout, top, on.wrong, now);
    } else {
      const at = (this.showing ?? strikeLeft(now.answer.length, now.chords, now.played)).map((i) => headOf(now, i));
      staff.setLabelled(now.marks.length > 0);
      // a bar played twice turns green as Kiur plays it too, so its second time is told from the first
      drawRead(staff, watched ? { ...now, played: now.path ? this.showing?.[0] ?? 0 : 0 } : now, wrong, true);
      staff.setCursor(at.length > 0 ? at : null);
      if (now.firstBar !== undefined) this.drawBarNumbers(layout, top, now.firstBar);
      this.drawMarks(layout, top, now.marks, watched, watched ? this.showing ?? [] : at, floor);
    }
  }

  /** The step's own staff where an answer is picked beside it. */
  private pickedFrom(staff: PlayedStep['staff']): LessonNow | null {
    return this.run.picks() && staff ? { ...staffItem(staff), played: 0, marks: staff.marks } : null;
  }

  /** The dark round what the step's spotlight lights (core_17 rule 11), the step's line and the answers left out of it; nothing where that is not there. */
  private drawSpotlight({ on, span }: NonNullable<PlayedStep['spotlight']>, { staff, keys, page }: DrawnOn): void {
    let spot: Rect | null = null;
    if (on === 'keys') spot = keys && keysSpot(keys, span);
    else if (staff) {
      const box = staffSpot(staff.layout, span, staff.page);
      spot = box && { x: staff.x + box.x * staff.k, y: staff.y + box.y * staff.k, w: box.w * staff.k, h: box.h * staff.k };
    }
    this.shownSpot = spot;
    if (spot) this.darkRound(spot, page);
  }

  /** The step's light on the ear in the strip, drawn once the strip is: the whole screen goes dark round it, the step's line too. */
  private lightEar(ear: PixelButton): void {
    const on = this.picture;
    if (!on || this.run.playing()?.spotlight?.on !== 'ear') return;
    const { x, y, width: w, height: h } = ear.rect;
    this.shownSpot = { x, y, w, h };
    this.darkRound(this.shownSpot, { x: 0, y: 0, w: on.page.w, h: Math.max(on.page.y + on.page.h, y + h) });
  }

  private darkRound(spot: Rect, area: Rect): void {
    const { light, shades } = lightIn(area, spot), g = this.add.graphics();
    g.fillStyle(0x000000, SPOT.dark);
    for (const r of shades) g.fillRect(r.x, r.y, r.w, r.h);
    g.lineStyle(1, SPOT.frame, 1).strokeRect(light.x, light.y, light.w, light.h);
    this.overStaff().add(g);
  }

  /** What holds strokes drawn over the screen in live mode to the notes or the keys they stand by now, on the step as written; null where the step's picture is not there. */
  private heldTo(): HoldStrokes | null {
    const on = this.picture, { x: left, y: top } = this.root, { width, height } = this.scale, written = this.run.asWritten(), k = this.px.scale, round = (n: number) => Math.round(n * 1000) / 1000;
    if (!on || this.run.playing() === null) return null;
    return (strokes) => written(strokes.map(({ ink, points }) => keepStroke(ink, points.map(([x, y]) => [(x * width - left) / k, (y * height - top) / k]), on))).map((s) => ({ ...s, points: s.points.map(([x, y]) => [round(x), round(y)]) }));
  }

  /** What the teacher's pen drew over the step, at the notes or the keys it was drawn by. */
  private drawKept(strokes: readonly KeptStroke[], on: DrawnOn): void {
    const g = this.add.graphics();
    this.overStaff().add(g);
    for (const stroke of strokes) {
      const points = placeStroke(stroke, on), outline = points ? penOutline(points, this.px.width) : [];
      if (outline.length > 2) g.fillStyle(PEN_COLOURS[stroke.ink], 1).fillPoints(outline.map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
    }
  }

  /** The three answers to pick from: each a press, and one of notes picked by playing it too. */
  private drawPicks({ of, options }: PickNow, cards: readonly Rect[]): void {
    const range = keyboardRange(this.run.everyRoot());
    options.forEach(({ place, option, lit, right, wrong }, i) => {
      const box = cards[i]!, words = option.text ?? String(i + 1);
      const button = this.button({ ...rectCentre(box), width: box.w, height: box.h, label: words, fitted: { lines: [], scale: 1 }, look: 'card', onClick: () => this.answered(this.run.cleanRun(), this.run.pick(place)) });
      const layer = this.overStaff(), g = this.add.graphics();
      if (of === 'words') {
        const text = this.label(0, 0, words, C.white, { maxWidth: box.w - 8 });
        text.setPosition(Math.round(box.x + (box.w - text.width) / 2), Math.round(box.y + (box.h - text.height) / 2));
        button.attach(text);
      } else if (of === 'staff') this.pickStaves.push(this.pickStaff(option.notes!, option.chords, box));
      else {
        const { keys } = lessonKeys(fingerView([], 0, 'fade'), range, { x: box.x + 4, y: box.y + 4, w: box.w - 8, h: box.h - 8 });
        this.drawKeyShapes(g, keys, option.notes!, null);
      }
      layer.add(g);
      g.lineStyle(lit || right || wrong ? 2 : 1, wrong ? PICK_FRAME.wrong : right ? PICK_FRAME.right : lit ? PICK_FRAME.lit : PICK_FRAME.rest, 1).strokeRect(box.x, box.y, box.w, box.h);
      if (!right && !wrong) return;
      // a sign beside the colour, on a plate that shows on wood and on paper
      const sign = this.sceneText(box.x + 6, box.y + 5, right ? MARK.right : MARK.wrong, { color: C.white });
      g.fillStyle(right ? PICK_FRAME.right : PICK_FRAME.wrong, 1).fillRect(box.x, box.y, sign.width + 12, sign.height + 8);
      layer.add(sign);
    });
  }

  /** An answer's notes on a small staff in `box`. */
  private pickStaff(notes: number[], chords: number[] | undefined, box: Rect): StaffView {
    const { scale } = this.px, { profiles } = contextOf(this);
    const layout = pickStaffLayout({ notes, ...(chords ? { chords } : {}) }, { width: box.w * scale, height: box.h * scale }, { staffGap: profiles.staffGap, noteNaming: profiles.noteNaming }, profiles.staffSettings);
    return new StaffView(this, layout, undefined, { noteNames: false, fingers: false }, { x: this.root.x + box.x * scale, y: this.root.y + box.y * scale }, [], { x: this.root.x + box.x * scale, width: box.w * scale });
  }

  /** The keys themselves, the black over the white: those to play gold, a wrong one red. */
  private drawKeyShapes(g: Phaser.GameObjects.Graphics, keys: LessonKeys['keys'], lit: readonly number[], wrongKey: number | null): void {
    for (const k of [...keys.filter((k) => !k.black), ...keys.filter((k) => k.black)]) {
      const on = lit.includes(k.midi), missed = k.midi === wrongKey;
      g.fillStyle(on ? KEY_INK.litEdge : KEY_INK.edge, 1).fillRect(k.x, k.y, k.w, k.h);
      g.fillStyle(missed ? noteColours().wrong : on ? KEY_INK.lit : k.black ? KEY_INK.black : KEY_INK.white, 1).fillRect(k.x + (k.black ? 0 : 0.25), k.y, k.w - (k.black ? 0 : 0.5), k.h - (k.black ? 0 : 0.5));
      // a lit black key keeps a dark rim, so it still reads as black
      if (k.black && (on || missed)) g.lineStyle(0.75, KEY_INK.black, 1).strokeRect(k.x + 0.375, k.y + 0.375, k.w - 0.75, k.h - 0.75);
      // middle C carries a dot, so the student finds the same octave on the piano
      if (k.midi === 60) g.fillStyle(KEY_INK.black, 1).fillCircle(k.x + k.w / 2, k.y + k.h - 5, 1.5);
    }
  }

  /** The groups of black keys bracketed and numbered over the keyboard, at `y`. */
  private drawGroups(g: Phaser.GameObjects.Graphics, layer: Phaser.GameObjects.Container, laid: LessonKeys, range: { low: number; high: number }, y: number): void {
    for (const group of blackGroups(range)) {
      const first = laid.keys.find((k) => k.midi === group[0])!, last = laid.keys.find((k) => k.midi === group.at(-1))!;
      const number = this.sceneText(0, 0, String(group.length), { color: C.white });
      const x1 = first.x, x2 = last.x + last.w;
      g.fillStyle(KEY_INK.group, 1).fillRect(x1, y, x2 - x1, 1);
      number.setPosition((x1 + x2 - number.width) / 2, y - number.height).setName('blackGroup');
      layer.add(number);
    }
  }

  /** How high the keyboard with no finger marks stands, by what the lesson shows with it. */
  private plainKeysRows(): number {
    const { keyboard } = this.source;
    return keyboard === 'hands' ? HANDS_ROWS : PLAIN_KEYS_ROWS + (keyboard === 'groups' ? GROUPS_ROWS : 0);
  }

  /** The two hands at the sides of the keyboard, each finger with its number; the one that plays the lit key is gold (ft_1_39.AC12). */
  private drawHands(g: Phaser.GameObjects.Graphics, layer: Phaser.GameObjects.Container, box: { x: number; y: number; w: number; h: number }, lit: boolean): void {
    const plays = this.fingerNow();
    for (const hand of ['L', 'R'] as const) {
      const picture = handPicture(hand, { x: hand === 'L' ? 10 : box.x + box.w + 10, y: box.y, h: box.h });
      const { width } = picture;
      // the hand that does not play now steps back
      const skin = plays && plays.hand !== hand ? KEY_INK.idle : KEY_INK.white;
      g.fillStyle(skin, 1).fillPoints(picture.palm as Phaser.Math.Vector2[], true);
      for (const { finger, tip, base } of picture.fingers) {
        g.lineStyle(width, skin, 1).lineBetween(tip.x, tip.y, base.x, base.y);
        const on = lit && plays?.hand === hand && plays.finger === finger;
        g.fillStyle(on ? KEY_INK.lit : skin, 1).fillCircle(tip.x, tip.y, width / 2);
        const number = this.sceneText(0, 0, String(finger), { color: C.ink });
        const k = Math.min(1, (width * 0.95) / number.height);
        number.setScale(k).setPosition(tip.x - (number.width * k) / 2, tip.y - (number.height * k) / 2).setName('handFinger');
        layer.add(number);
      }
    }
  }

  /** The finger and the hand the note now shown or awaited asks for, when the lesson numbers it: below middle C the left hand's. */
  private fingerNow(): { finger: number; hand: 'R' | 'L' } | null {
    const staff = this.run.playing()?.staff;
    const now = this.watched() ? (staff ? staffItem(staff) : null) : this.run.current();
    const at = this.watched() ? this.showing?.[0] : this.run.current()?.played;
    const finger = at === undefined ? undefined : now?.fingers?.answer[at];
    return !now || at === undefined || finger === undefined ? null : { finger, hand: now.hand ?? (now.answer[at]! < 60 ? 'L' : 'R') };
  }

  /**
   * The keyboard at the foot, the keys to play lit in gold (ft_1_39 rule 5) and, in a lesson that asks for it, the groups of
   * its black keys bracketed and numbered. With finger marks (ft_1_44 rules 1 to 5): a mark is a disc in its
   * finger's colour with the finger's number, a left hand's a rounded square; older steps' marks fade, a tie joins a
   * finger's marks in two steps, a ring shows a finger that stays, and a small number by each mark is its step in the
   * progression. A mark off the keyboard is an arrow at that edge with its fingers' numbers (d312). Laid out by `lessonKeys`.
   */
  private drawKeys(fingers: ReturnType<LessonRun['fingers']>, lit: readonly number[], rows: number, foot = 0): void {
    const layer = this.overStaff();
    const groups = !fingers && this.source.keyboard === 'groups';
    const over = groups ? GROUPS_ROWS : 0;
    const hands = !fingers && this.source.keyboard === 'hands';
    const h = rows - over - 4, side = hands ? 20 + (h * HAND_UNITS.w) / HAND_UNITS.h : 16;
    const box = { x: side, y: this.mainRows - foot - rows + over, w: this.px.width - 2 * side, h };
    const { chords, focus, mode } = fingers ?? { chords: [], focus: 0, mode: 'fade' as const };
    const range = fingers ? lessonKeyRange(chords) : keyboardRange(this.run.everyRoot());
    const laid = lessonKeys(fingerView(chords, focus, mode), range, box);
    this.drawnKeyboard = laid.keys;
    if (fingers) this.laidFingers = laid;
    this.drawnKeys = { lit: [...lit], groups: groups ? blackGroups(range).map((group) => group.length) : [] };
    const g = this.add.graphics();
    layer.add(g);
    this.drawKeyShapes(g, laid.keys, lit, this.playNow() < this.wrongUntil ? this.wrongKey : null);
    if (hands) this.drawHands(g, layer, box, lit.length > 0);
    if (groups) this.drawGroups(g, layer, laid, range, box.y - 2);
    // a tie: the finger's colour over a dark edge, so it reads on the white keys
    for (const tie of laid.ties) {
      g.lineStyle(2.2, INK, tie.opacity * 0.6).lineBetween(tie.x1, tie.y1, tie.x2, tie.y2);
      g.lineStyle(1.4, FINGER_COLOURS[tie.finger]!, tie.opacity).lineBetween(tie.x1, tie.y1, tie.x2, tie.y2);
    }
    for (const m of [...laid.marks].sort((a, b) => a.chord - b.chord)) {
      g.fillStyle(FINGER_COLOURS[m.finger]!, m.opacity);
      g.lineStyle(0.5, INK, m.opacity);
      if (m.hand === 'L') g.fillRoundedRect(m.x - m.r, m.y - m.r, 2 * m.r, 2 * m.r, m.r / 3).strokeRoundedRect(m.x - m.r, m.y - m.r, 2 * m.r, 2 * m.r, m.r / 3);
      else g.fillCircle(m.x, m.y, m.r).strokeCircle(m.x, m.y, m.r);
      if (m.ring) g.lineStyle(0.5, INK, m.opacity).strokeCircle(m.x, m.y, m.r + 1.2);
      // the finger's number fills the mark; the step's index, small on a white tag, at its lower right
      const number = this.sceneText(0, 0, String(m.finger), { color: C.ink });
      const big = Math.min(1, (m.r * 1.5) / number.height);
      number.setScale(big).setPosition(m.x - (number.width * big) / 2, m.y - (number.height * big) / 2).setAlpha(Math.max(m.opacity, 0.6));
      layer.add(number);
      const index = this.sceneText(0, 0, String(m.chord), { color: C.ink });
      const small = Math.min(1, m.r / index.height);
      const tag = { x: m.x + m.r * 0.6, y: m.y + m.r * 0.25, w: index.width * small + 0.8, h: index.height * small + 0.4 };
      g.fillStyle(KEY_INK.index, 0.9 * m.opacity).fillRect(tag.x, tag.y, tag.w, tag.h);
      index.setScale(small).setPosition(tag.x + 0.4, tag.y + 0.2);
      layer.add(index);
    }
    // marks off the keyboard: an arrow at that edge and their fingers' numbers
    for (const [side, list] of [['below', laid.off.below], ['above', laid.off.above]] as const) {
      if (list.length === 0) continue;
      const x = side === 'below' ? box.x - 2 : box.x + box.w + 2;
      const dir = side === 'below' ? -1 : 1;
      const y = box.y + box.h * 0.75;
      g.fillStyle(INK, 1).fillTriangle(x + dir * 6, y, x, y - 4, x, y + 4);
      list.forEach((finger, i) => {
        const number = this.sceneText(0, 0, String(finger), { color: C.white });
        number.setPosition(Math.round(x + dir * 3 - number.width / 2), Math.round(y - 10 - i * 8 - number.height / 2));
        layer.add(number);
      });
    }
  }

  /** Where the numbered steps stand, for the help. */
  private track: readonly Rect[] = [];

  /** A rhythm runs on a clock; a phrase shown as it was touched has colours of its own. */
  override helpColours(): HelpColours | null {
    if (this.rhythmNow()) return 'clock';
    return !this.watched() && this.run.touched() ? null : super.helpColours();
  }

  override helpAreas(): ReturnType<PixelScene['helpAreas']> {
    return { ...super.helpAreas(), steps: areaRound(this.track.map((box) => this.screenArea(box))) };
  }

  /**
   * The numbered steps at the top right, beside the line that ends at `lineRight`: done steps in green on a plate, pressed to
   * play again (ft_1_39.AC7), the current one in gold, the step left for a done one on a plate to go back to, the rest dim.
   */
  private drawTrack(lineRight: number): void {
    const current = this.run.at(), left = this.run.leftAt();
    const boxes = lessonTrack(this.px.width, this.run.count(), lineRight, this.cornerStrip.right);
    this.track = boxes;
    this.takeTop(boxes[0]?.x ?? lineRight, this.px.width);
    boxes.forEach((box, i) => {
      const number = String(i + 1);
      const back = i === left, done = this.run.isDone(i) && !back;
      const pressable = (done || back) && i !== current && !this.asking;
      const button = pressable
        ? this.button({ ...rectCentre(box), width: box.w, height: box.h, label: '', look: 'card', tooltip: t(back ? 'lessons.stepBack' : 'lessons.stepAgain', { step: number }), onClick: () => this.playAgain(i) })
        : null;
      const text = this.label(0, box.y + Math.floor((box.h - CAP_HEIGHT) / 2), number, i === current ? C.gold : done ? C.green : back ? C.white : C.dim);
      text.centerAt(box.x + box.w / 2);
      button?.attach(text);
    });
  }

  /** The names of the notes on the step's staff: as they are written there, else sharps for the black keys. */
  private staffNames(): readonly Spelling[] {
    const { notes, names } = this.run.playing()!.staff!;
    return spellingsOf(notes, names) ?? notes.map((midi) => midiToSpelling(midi));
  }

  /** The number of each bar over its beginning, where the bars are counted (the twelve-bar blues): small and dim, beside the chords' signs. */
  private drawBarNumbers(layout: StaffLayout, top: number, first: number): void {
    const k = 1 / this.px.scale;
    for (const bar of layout.bars) {
      const line = layout.systems[bar.system]!;
      if (line.page !== this.staff!.currentPage) continue;
      const number = this.sceneText(0, 0, String(first + bar.index), { color: C.lock });
      this.overStaff().add(number.setPosition(Math.round((bar.system > 0 || bar.index > 0 ? bar.x : line.left) * k) + 2, Math.round((line.topLineY + top - this.mainTop) * k) - number.height - 2));
    }
  }

  /** The marks above the staff: a bracket over the two notes and its name over it, in the mark's colour (on the layer over the staff); `now`, the notes that sound or are awaited; `floor`, where the paper ends. */
  private drawMarks(layout: StaffLayout, top: number, marks: readonly LessonMark[], words: boolean, now: readonly number[], floor: number): void {
    if (marks.length === 0) return;
    const layer = this.overStaff();
    const k = 1 / this.px.scale;
    const S = layout.staffSpace * k;
    const g = this.add.graphics();
    layer.add(g);
    // each line of music has its own staff lines and its own cursor's arrow to keep clear of
    const lines = layout.systems.map((sys) => {
      const ys = layout.staffLines.filter((l) => l.system === sys.index).map((l) => (l.y + top - this.mainTop) * k);
      // both staves together have an arrow over them too: a label stands over it
      const over = sys.staves[0]!.arrow;
      return { page: sys.page, topLine: Math.min(...ys), bottomLine: Math.max(...ys), above: over.direction === 'down' ? (over.tipY + top - this.mainTop) * k - S : Infinity, arrow: (sys.cursorTipY + top - this.mainTop) * k };
    });
    const scaled = marks.some((mark) => isScale(mark.kind));
    // brackets stop short of a shared note so two never meet; a crowded label goes under the staff (`markSides`)
    // a mark that runs on to the next line of music has a bracket on each, and its name on one
    const placed = marks.flatMap((mark) => markPieces(layout.notes, mark.from, mark.to, (system) => lines[system]!.page).flatMap(({ a, b, named }) => {
      if (lines[a.system]!.page !== this.staff!.currentPage) return [];
      // the term in words in Show until its own lesson has a medal, its mark after: ½ or 1 (d312, ft_1_39.AC8)
      // a cadence's in every step that marks it: Try asks it by that name
      const inWords = (words || isCadence(mark.kind)) && saysTerm(mark.kind, marks, this.known);
      const label = this.sceneText(0, 0, markText(mark, { written: this.staffNames(), marks: this.run.playing()!.staff!.marks, fingers: this.run.playing()!.staff!.fingers }, inWords, contextOf(this).profiles.noteNaming), { color: MARK_LABEL[inkOf(mark.kind)] });
      // a name with its sign under the staff is long: it is over the staff while its own notes are played, so it meets no other
      const beneath = inWords ? underMark(mark) : [];
      if (!named || (beneath.length > 0 && !now.some((i) => i >= mark.from && i <= mark.to))) label.setText('');
      return [{ mark, a, b, label, line: a.system, under: (scaled && !isScale(mark.kind)) || isNamedUnder(mark.kind), beneath, from: Math.round(a.x * k - S * 0.3), to: Math.round(b.x * k + S * 0.3), width: label.width }];
    }));
    // a chord's two thirds share a note at two heights: their brackets, not only their labels, must stay apart
    const sides = markSides(placed, marks.some((mark) => isChord(mark.kind) || isNumeral(mark.kind)));
    // the two notes of a second struck together stand side by side: that is one place, with nothing to tie
    const apart = (a: { x: number }, b: { x: number }) => Math.abs(a.x - b.x) > 2 * layout.staffSpace;
    placed.forEach((p, i) => {
      const { mark, a, b, label, beneath } = p, { page, topLine, bottomLine, above } = lines[p.line]!;
      // the arrow's foot is a staff space under its tip: a name that always goes under it keeps clear of all of it
      const arrow = lines[p.line]!.arrow + (isNamedUnder(mark.kind) ? S : 0);
      const x1 = p.from, x2 = p.to, labelX = Math.max(PAPER_EDGE, Math.min(this.px.width - PAPER_EDGE - p.width, markLabelX(p)));
      const below = sides[i] === 'below';
      const leg = Math.max(2, Math.round(S * 0.6));
      g.fillStyle(MARK_INK[inkOf(mark.kind)], 1);
      if (below) {
        const end = (n: typeof a) => Math.max(n.y + n.headRy, n.stem && !n.stem.up ? n.stem.y2 : n.y);
        // under the notes and under the cursor's arrow, so the arrow never stands on the label
        const bracket = apart(a, b), y = Math.round(Math.min(floor - label.height - (bracket ? 3 : 1), Math.max(bottomLine + 1.2 * S, (Math.max(end(a), end(b)) + top - this.mainTop) * k + 1.2 * S, bracket ? arrow + leg + 2 : arrow)));
        if (bracket) {
          g.fillRect(x1, y, x2 - x1 + 1, 1);
          g.fillRect(x1, y - leg + 1, 1, leg);
          g.fillRect(x2, y - leg + 1, 1, leg);
        }
        // a chord's name has no bracket over it, so it stands close under the arrow, on the paper
        label.setPosition(labelX, bracket ? y + 3 : y + 1);
      } else {
        const tip = (n: typeof a) => Math.min(n.y, n.stem?.up ? n.stem.y2 : n.y);
        // over every note between its ends, not these two alone: a cadence's first chord may stand higher
        // and a chord's stem may stand on another of its notes
        const highest = Math.min(tip(a), tip(b), ...layout.notes.filter((n) => (n.index > a.index && n.index < b.index) || (n.system === a.system && n.column === a.column && n.staff === a.staff)).map(tip), ...(layout.articulations ?? []).filter((sign) => sign.note >= a.index && sign.note <= b.index).map((sign) => sign.y - sign.height / 2));
        // nor on the cursor's arrow of the line of music before
        const ceiling = lines[p.line - 1]?.page === page ? lines[p.line - 1]!.arrow + label.height + 3 : STAFF_TOP + label.height + 8;
        // and over the bracket of a first or second ending it stands on
        const ending = Math.min(Infinity, ...(layout.endings ?? []).filter((e) => e.system === p.line && e.x1 <= b.x && e.x2 >= a.x).map((e) => (e.y + top - this.mainTop) * k - (apart(a, b) ? leg : 0)));
        const y = Math.max(ceiling, Math.round(Math.min(above, ending, Math.min(topLine, (highest + top - this.mainTop) * k) - 1.2 * S)));
        // a sign over one note, or the name of a chord, has nothing to tie together, so no bracket
        if (apart(a, b)) {
          g.fillRect(x1, y, x2 - x1 + 1, 1);
          g.fillRect(x1, y, 1, leg);
          g.fillRect(x2, y, 1, leg);
        }
        label.setPosition(labelX, y - label.height - 2);
      }
      // a name is wider than its note: a ring says which one it names
      if (isTone(mark.kind) || mark.kind === 'newNote') g.lineStyle(1, MARK_INK[inkOf(mark.kind)], 1).strokeCircle(a.x * k, (a.y + top - this.mainTop) * k, S);
      layer.add(label);
      for (const { text, from, to } of beneath) {
        const sign = this.sceneText(0, 0, text, { color: MARK_LABEL[inkOf(mark.kind)] }), xs = [from, to].map((at) => layout.notes.find((n) => n.index === at)!.x * k);
        layer.add(sign.setPosition(Math.round((xs[0]! + xs[1]!) / 2 - sign.width / 2), Math.round(arrow) + 1));
      }
    });
  }

  /** The "?" where the answer goes, after the notes on the staff. */
  private drawQuestion(staff: StaffView, layout: StaffLayout, top: number, wrong: boolean, now: LessonItem & { played: number }): void {
    const slot = this.drawAnswerSlot(layout, top, 0, wrong, keysWaiting(now), strikeBegun(now), now.under);
    if (slot && now.heard) {
      const { later, sounding, shown } = heardPlaces(now, this.heardAt);
      // how many more are to be found after this one, and which of them sounds
      const boxes = [[slot.g, ...slot.marks], ...later.map((keys, i) => this.laterSlot(slot, i + 1, keys))];
      if (this.heardAt !== null) {
        boxes.forEach((box, i) => box.forEach((part) => part.setAlpha(i === sounding ? 1 : LATER_ALPHA)));
        staff.setCursor(shown.length > 0 ? shown : null);
        return;
      }
    }
    // the box breathes while it waits, and stands still red after a wrong key
    if (slot && !wrong) this.pulse = this.tweens.add({ targets: [slot.g, ...slot.marks], alpha: 0.45, duration: PULSE_MS, yoyo: true, repeat: -1 });
  }

  /** The place of a note or chord found by ear after the one that is asked now: its box, paler, `at` places to the right. */
  private laterSlot(slot: AnswerSlot, at: number, keys: number): (Phaser.GameObjects.Graphics | AnswerSlot['marks'][number])[] {
    const x = slot.x + Math.round(at * slot.w * LATER_STEP), g = this.add.graphics().setAlpha(LATER_ALPHA);
    slot.layer.add(g.fillStyle(QUESTION_FILL, 1).fillRect(x, slot.y1, slot.w, slot.y2 - slot.y1));
    return [g, ...this.answerMarks({ ...slot, x }, keys).map((mark) => mark.setAlpha(LATER_ALPHA))];
  }

  /** Where the clean run stands clear under the staff and the cursor's arrow. */
  private runUnder(layout: StaffLayout, top: number): number {
    const k = 1 / this.px.scale, y = Math.max(...layout.systems.map((sys) => sys.cursorTipY));
    return Math.round((y + top - this.mainTop) * k + layout.staffSpace * k) + RUN_GAP;
  }

  /** In Try: the clean run in the middle, under the staff and the cursor's arrow. */
  private drawRunUnder(layout: StaffLayout, top: number, wrong: boolean, floor: number): void {
    const k = 1 / this.px.scale;
    const g = this.add.graphics();
    this.overStaff().add(g);
    const S = layout.staffSpace * k;
    const by = Math.min(this.runUnder(layout, top), floor - runBox(S));
    this.drawCleanRun(g, this.px.width / 2, by, S, wrong);
  }

  /** The clean run, a box a clean item, its middle at `middle`: a wrong key empties it at once (the ergonomics review). */
  private drawCleanRun(g: Phaser.GameObjects.Graphics, middle: number, by: number, S: number, wrong: boolean): void {
    const box = runBox(S), gap = Math.max(2, Math.round(S * 0.5));
    const length = this.run.runLength(), total = length * box + (length - 1) * gap;
    for (let i = 0; i < length; i++) {
      const bx = Math.round(middle - total / 2 + i * (box + gap));
      g.fillStyle(INK, 1).fillRect(bx, by, box, box);
      const fill = cleanRunColour(i, this.run.cleanRun(), wrong ? this.lostRun : 0) ?? QUESTION_FILL;
      g.fillStyle(fill, 1).fillRect(bx + 1, by + 1, box - 2, box - 2);
    }
  }

  /**
   * The pitfall card over the staff (d312): the pitfall's first marked pair, or its first two notes, lit on a few keys drawn
   * small (E and F with no black key between them), and the mark, if there is one, beside them in its colour.
   */
  private drawPitfallCard(): void {
    const { width } = this.px;
    const pitfall = this.run.pitfall()?.staff ?? { notes: [], marks: [] };
    const mark = pitfall.marks[0];
    const [a, b = a] = mark ? [pitfall.notes[mark.from], pitfall.notes[mark.to]] : pitfall.notes;
    const keys = a === undefined || b === undefined ? null : keyPictogram(a, b, this.source.keyboard === 'groups');
    const sign = mark ? this.sceneText(0, 0, signOf(mark.kind), { color: MARK_LABEL[inkOf(mark.kind)] }) : null;
    const signWidth = sign ? sign.width + 4 : 0;
    const w = Math.min(width - 16, Math.max(96, signWidth + (keys?.width ?? 0) + 16)), h = (keys?.height ?? 8) + 8;
    const rect = { x: Math.floor((width - w) / 2), y: STAFF_TOP - 6, w, h };
    const layer = this.overStaff();
    layer.add(this.parchmentCard(rect, 3));
    if (!keys) return;
    const x = Math.round(width / 2 - (signWidth + keys.width) / 2), y = rect.y + 4;
    if (sign) {
      sign.setPosition(x, y + Math.round((keys.height - sign.height) / 2));
      layer.add(sign);
    }
    layer.add(new PixelImage(this, x + signWidth, y, pictogramBitmap(keys)).setName('pitfallKeys'));
  }

  /**
   * The check's result: the lesson's medal as kept (never lowered, ft_1_39.AC5) as a clef in gold, silver or bronze, and this
   * check's first-try count in the line above.
   */
  private drawDone(): void {
    // the skill and the rank the lesson raised, under the medal (ft_1_79)
    this.markLine(this.px.width / 2, this.mainRows - 14, this.roseOnVisit(), C.gold);
    const medal = this.keptMedal ?? this.run.medal();
    const S = (this.mainRows * this.px.scale) / 14;
    // over the desk, removed when the screen is drawn again
    this.own(drawMedalClef(this, medal, { x: this.scale.width / 2, y: this.mainTop + (this.mainRows / 2) * this.px.scale }, S).setDepth(OVER_DEPTH));
  }

  /**
   * The step's line as marks and icons (d312): Show the ear, Copy listen again, a scale's items the scale icon first. A shipped lesson's words are string keys; a teacher's words show by the academic hat (d326).
   */
  private lineParts(step: LessonStep): (string | Bitmap)[] {
    const playing = this.run.playing();
    if (step === 'done' || !playing) return this.run.checkScore().of > 0 ? [t('lessons.line.done', this.lineParams())] : [TOOL_ICONS.tick];
    const words = playing.say === null ? [] : this.lesson ? [t(playing.say as StringKey, this.lineParams())] : [TOOL_ICONS.teacherHat, playing.say];
    // three answers to pick from say themselves what to do: nothing is heard or played back
    if (playing.task?.pick) return words;
    if (step === 'show' && !playing.task) return [ICONS.ear, ...words];
    if (step === 'copy' && playing.say === null) return [TOOL_ICONS.listenRepeat];
    const kind = this.run.itemsKind(), item = this.run.current() ?? undefined;
    const counted = this.run.counted(), count = counted ? [` (${counted.at}/${counted.of})`] : [];
    if (step === 'pitfall' && this.run.barAsked() !== null) return [TOOL_ICONS.click];
    // the pitfall's finger numbers stand after the hand they belong to
    if (step === 'pitfall' && this.source.keyboard === 'hands') return [...askLine(null, '', { hand: this.fingerNow()?.hand ?? 'R' }), ...words];
    if (this.lesson && words.length > 0) return [...askLine(kind, words[0] as string, item, kind === 'interval' && this.run.numbered()), ...count];
    // what a cadence's name means helps as the beats' numbers do under a bar
    if (kind !== null) return [...askLine(kind, '', item, this.run.numbered()), ...words, ...count];
    if (playing.say !== null) return words;
    if (step === 'playAlong') return [t('lessons.line.playAlong')];
    // only with notes on the staff to read: a teacher's pitfall may be watched, or heard with nothing shown
    if (step === 'pitfall' && item && item.shown.length > 0) return [TOOL_ICONS.staff];
    // a watched step's way on is the ▶ press at the foot (the ergonomics review: a ▶ in the line read as a button)
    return [];
  }

  private lineParams(): Record<string, number> {
    const { firstTry, of } = this.run.checkScore();
    return { right: firstTry, of };
  }

  /** What Kiur plays in a watched step: its own staff. */
  private showItem(): LessonItem | null {
    const playing = this.run.playing();
    return playing?.ownStaff ? staffItem(playing.staff!) : null;
  }

  /** The notes Kiur plays in a watched step: its own staff's. */
  private showNotes(): number[] {
    const playing = this.run.playing();
    return playing?.ownStaff ? playing.staff!.notes : [];
  }

  /** A step with nothing to play: it is watched, and a key or ▶ goes on. */
  private watched(): boolean {
    const playing = this.run.playing();
    return playing !== null && playing.task === null;
  }

  /**
   * A step begins: a watched step's notes are played by Kiur (the show), and a step's sound sounds. `AX-3 provisional:` a
   * sound is played one note after another, as the show (a chord played at once waits on a block flag; TODO in ft_1_43).
   */
  private enterStep(): void {
    this.toEnter = false;
    if (this.run.step() === 'done') return;
    const playing = this.run.playing()!;
    if (this.watched() && this.rhythmNow()) this.playBars();
    else if (this.watched() && this.showNotes().length > 0) this.playShow();
    else if (playing.sound) this.playNotes({ answer: playing.sound.notes });
    this.soundQuestion();
  }

  /** A question found by ear sounds once by itself as it is asked; the ear button sounds it again. */
  private soundQuestion(): void {
    const heard = this.toEnter ? null : this.run.heardNow();
    if (!heard || heard.id === this.heardId) return;
    this.heardId = heard.id;
    this.playQuestion(heard.item, HEARD_AFTER_MS);
  }

  /** A watched step is over (Kiur's show cut short with it): the next one begins. */
  private goOn(): void {
    this.hush();
    this.run.next();
    this.enterStep();
    this.redraw();
  }

  /** The lesson's notes are to be held or tapped in time: what sounds has the pace asked. */
  private get timed(): boolean {
    return this.rhythmNow() || this.run.current()?.touch !== undefined;
  }

  /** How long a beat of what Kiur plays is (ms), at the player's own speed of examples (ft_1_20.AC34). */
  private get noteMs(): number {
    return this.timed ? SHOW_NOTE_MS : SHOW_NOTE_MS / exampleRate(this);
  }

  /** Another speed was chosen: what sounds begins again with it. */
  private playAnew(): void {
    if (this.showing !== null) this.playShow();
    else if (this.soundTimers.length > 0) this.soundsAgain?.();
    this.redraw();
  }

  /** Plays an item's notes in place of what sounded before; `strike` is told which of them begins, and null when they are over. */
  private playNotes(item: Heard, afterMs = 0, strike?: (at: number | null) => void): void {
    this.stopSound();
    this.soundsAgain = () => this.playNotes(item, 0, strike);
    const { piano } = contextOf(this).audio, { sounds, beats } = soundsOf(item), { noteMs } = this;
    const at = (ms: number, then: () => void): void => void this.soundTimers.push(this.time.delayedCall(afterMs + ms, then));
    sounds.forEach(({ notes, from, to, velocity }, i) => {
      const keys = notes.map((n) => item.answer[n]!);
      at(from * noteMs, () => {
        for (const key of keys) {
          piano.noteOn(key, velocity);
          this.sounding.add(key);
        }
        strike?.(i);
      });
      at(to * noteMs, () => {
        for (const key of keys) {
          piano.noteOff(key);
          this.sounding.delete(key);
        }
      });
    });
    at(beats * noteMs, () => {
      this.soundTimers = [];
      strike?.(null);
    });
  }

  /** What `playNotes` plays stops, and only that; the key the student just struck, `struck`, is theirs and sounds on. */
  private stopSound(struck?: number): void {
    for (const timer of this.soundTimers) timer.remove();
    this.soundTimers = [];
    const { piano } = contextOf(this).audio;
    for (const key of this.sounding) if (key !== struck) piano.noteOff(key);
    this.sounding.clear();
    this.heardAt = null;
  }

  /** The question's notes sound, each one's place on the staff lit with it. */
  private playQuestion(item: LessonItem, afterMs = 0): void {
    this.playNotes(heardWhole(item), afterMs, (at) => {
      this.heardAt = at;
      this.redraw();
    });
  }

  /** Whether the step is one of rhythm: its bars are heard, tapped or played in time. */
  private rhythmNow(): boolean {
    const playing = this.run.playing();
    return this.watched() ? playing!.ownStaff && playing!.staff?.rhythm !== undefined : this.run.barAsked() !== null;
  }

  /** The show of a rhythm: the game plays its bars one after another, each with a bar of clicks before it. */
  private playBars(): void {
    this.dropBar();
    // no key is lit: any key taps
    this.showing = [];
    this.showBar = 0;
    this.redraw();
  }

  /** The bar of the step made anew unless it is the one on the screen: the show's, or the one asked. */
  private barNow(): LessonBar {
    if (this.bar?.standing) return this.bar;
    const { audio } = contextOf(this), shows = this.watched();
    if (shows && this.showAt !== this.run.at()) {
      this.showAt = this.run.at();
      this.showBar = 0;
    }
    const id = shows ? `show:${this.showAt}:${this.showBar}` : this.run.barAsked()!;
    if (this.bar?.id === id) return this.bar;
    this.dropBar();
    if (!shows) {
      let before = 0, result: LessonPress = { verdict: 'ignored' };
      return (this.bar = new LessonBar(id, this.run.current()!, audio, false, {
        judged: (played) => {
          before = this.run.cleanRun();
          result = this.run.bar(played);
          this.keepAnswer(result);
        },
        over: () => this.showAnswer(before, result),
      }));
    }
    const bars = rhythmItems(this.run.playing()!.staff!.rhythm!);
    const bar = this.bar = new LessonBar(id, bars[this.showBar]!, audio, true, { over: () => {
      // the last bar stays on the staff where the step waits to be read
      if (this.showBar + 1 >= bars.length) return this.endShow();
      this.showBar += 1;
      this.redraw();
    } });
    bar.begin();
    return bar;
  }

  /** The bar that ran begins again from its count; in the show the one the game was playing. */
  private barAnew(): void {
    this.dropBar();
    this.redraw();
  }

  private dropBar(): void {
    this.bar?.drop();
    this.bar = null;
  }

  /** A bar of rhythm in place of the staff: its notes, the beats' numbers while they help, the lanes under it, and Try's clean run. */
  private drawBar(): void {
    const { profiles, audio } = contextOf(this), { scale } = this.px, tries = this.run.step() === 'try';
    // a rhythm to play back: neither its notes nor the "+" of its half beats tell it
    const bar = this.barNow(), unseen = !this.watched() && this.run.current()?.unseen === true;
    const top = this.mainTop + STAFF_TOP * scale, height = Math.max(1, (this.mainRows - STAFF_TOP - 2) * scale);
    bar.view = new RhythmBarView(this, bar.run, {
      top, height, width: this.scale.width, zoom: this.scale.zoom, scale, layer: this.overStaff(), layerTop: STAFF_TOP, noteNaming: profiles.noteNaming, numbers: this.run.numbered() && !unseen, boxes: this.run.numbered(), unseen,
    });
    bar.view.paint(audio.clock.nowMs(), { running: bar.running, asks: bar.running && bar.waits });
    if (!tries) return;
    const g = this.add.graphics();
    this.overStaff().add(g);
    this.drawCleanRun(g, this.px.width / 2, this.mainRows - BAR_RUN_ROWS, BAR_RUN_ROWS / 4, this.playNow() < this.wrongUntil);
  }

  /** Every frame of a bar in time: its clock, its sound, its lanes, and the tap the auto-player awaits. */
  override update(time: number): void {
    super.update(time);
    const { bar } = this;
    if (!bar || this.asking) return;
    bar.update();
    if (this.bar !== bar || this.showing !== null || this.watched()) return;
    const awaited = bar.running ? bar.run.awaited(`${this.runMark}:${bar.id}`) : null;
    if ((awaited?.id ?? null) === this.awaitedId) return;
    this.awaitedId = awaited?.id ?? null;
    contextOf(this).awaited?.(awaited);
  }

  /** Kiur plays the show: each note sounds, lights its key and takes the staff's cursor; then the student copies it. */
  private playShow(): void {
    const { piano } = contextOf(this).audio;
    this.stopShow();
    const item = this.showItem();
    if (!item) return;
    const { sounds, beats } = soundsOf(item), { noteMs } = this;
    for (const { notes, from, to, velocity } of sounds) {
      this.showTimers.push(
        this.time.delayedCall(SHOW_START_MS + from * noteMs, () => {
          this.showing = [...notes];
          notes.forEach((n) => piano.noteOn(item.answer[n]!, velocity));
          this.redraw();
        }),
        this.time.delayedCall(SHOW_START_MS + to * noteMs, () => notes.forEach((n) => piano.noteOff(item.answer[n]!))),
      );
    }
    this.showTimers.push(this.time.delayedCall(SHOW_START_MS + beats * noteMs, () => this.endShow()));
  }

  /** Kiur's show is over (played through, or cut short by a key): after a Show the student copies it; another watched step waits for a key or ▶. */
  private endShow(): void {
    this.silenceShow();
    if (this.run.step() === 'show') this.goOn();
    else this.redraw();
  }

  private silenceShow(): void {
    this.stopShow();
    const { piano } = contextOf(this).audio;
    for (const midi of this.showItem()?.answer ?? []) piano.noteOff(midi);
    this.showing = null;
  }

  /** The ear: Kiur plays the notes on the staff again (in the show, the show from its start). */
  private listenAgain(): void {
    if (this.watched()) {
      this.enterStep();
      return;
    }
    const now = this.run.current();
    if (!now) return;
    // a question of the teacher's own is not answered by the ear: only its example is heard again
    const { task, sound } = this.run.playing()!;
    if (task?.ask || task?.pick) return sound ? this.playNotes({ answer: sound.notes }) : undefined;
    if (this.run.asked() && now.heard) return this.run.heardNow() ? this.playQuestion(now) : undefined;
    // the shown notes of a question; the notes to copy, or a sound asked back by ear. A phrase read in the check, or at first sight, sounds only as
    // far as it was played, since hearing it would answer it
    if (now.read && (this.run.step() === 'check' || now.firstSight)) this.playNotes(playedSoFar(now, now.played));
    else if (!this.run.asked()) this.playNotes(now);
    // a phrase to find something in sounds as it is written: the order asked is the student's to know
    else if (!now.read || (now.path && !now.repeats && !now.road && !now.lengths)) this.playNotes({ ...(now.read ? plainly(now) : {}), answer: now.shown, ...(now.given ? { chords: now.given } : {}) });
    else this.playNotes(now);
  }

  protected override toolbarItems(): ToolbarItem[] {
    if (this.asking) return [];
    const playing = this.run.playing(), rhythm = this.rhythmNow() || this.lesson?.check.items.kind === 'rhythm';
    const items: ToolbarItem[] = [];
    // from memory, in the check, there is nothing to hear: it would be the answer
    const mute = this.run.step() === 'check' && this.run.current()?.memory === true;
    if (!mute && (playing ? earOn(playing, rhythm) : !rhythm)) items.push({ label: t('ear.playAgain'), icon: ICONS.ear, iconOnly: true, tooltip: t('ear.playAgain'), ref: (ear) => this.lightEar(ear), onClick: () => this.listenAgain() }, exampleSpeedItem(this, () => this.playAnew(), this.timed));
    if (this.run.step() === 'show' && this.rhythmNow()) items.push({ label: t('lessons.next'), icon: TOOL_ICONS.play, iconOnly: true, tooltip: t('lessons.next'), main: true, onClick: () => this.endShow() });
    if (this.watched() && this.run.step() !== 'show') items.push({ label: t('lessons.next'), icon: TOOL_ICONS.play, iconOnly: true, tooltip: t('lessons.next'), main: true, goesOn: this.showing === null, onClick: () => this.goOn() });
    if (this.run.step() === 'done') {
      // a teacher's own lesson is not in the lesson book: the back arrow takes it to the road
      // and one played from the studio is over: Again, or its window is closed
      if (!this.ownLesson && !this.preview) items.push({ label: t('room.lessons'), icon: TOOL_ICONS.bookOpen, iconOnly: true, tooltip: t('room.lessons'), onClick: () => this.toBook() });
      const next = this.nextLesson;
      // the book's next lesson, the way on; Again keeps its place at the right, where it is on every screen
      if (next) items.push({ label: t('lessons.nextLesson'), icon: TOOL_ICONS.skip, iconOnly: true, tooltip: t('lessons.nextLesson'), main: true, goesOn: true, onClick: () => startScene(this, 'lesson', { id: next.id }) });
      // a number of an old piano book that practises it, by its number beside the staff's sign (ft_1_59 rule 12)
      const { number } = this;
      if (number) items.push({ label: this.numberName(number), icon: TOOL_ICONS.staff, value: t('lessons.numberShort', { n: number.number }), tooltip: this.numberName(number), onClick: () => openBookNumber(this, number.piece, { original: number.book.id, number: number.number }, number.learned) });
      // a lesson on rhythm leads into the trainer that asks its lengths in new bars (ft_1_78), where the teacher has it on
      if (this.lesson?.check.items.kind === 'rhythm' && rhythmOn(contextOf(this).profiles.learnSettings)) items.push({ label: t('room.rhythm'), icon: TOOL_ICONS.click, iconOnly: true, tooltip: t('room.rhythm'), onClick: () => startScene(this, 'rhythm') });
      items.push({ label: t('theory.again'), icon: TOOL_ICONS.repeat, iconOnly: true, tooltip: t('theory.again'), ...(next ? {} : { main: true, goesOn: true }), onClick: () => this.again() });
    }
    return items;
  }

  protected override bandActions(): ToolbarItem[] {
    return this.toolbarItems();
  }

  private numberName({ book, number }: LessonNumber): string {
    return t('lessons.playNumber', { composer: book.composer, opus: book.opus, n: number });
  }

  private again(): void {
    this.init({ id: this.source.id, ...(this.preview ? { preview: this.preview } : {}), ...(this.ownLesson ? { own: this.ownLesson } : {}), ...(this.from ? { from: this.from } : {}) });
    this.redraw();
    this.enterStep();
  }

  private later(ms: number, then: () => void): void {
    this.timers.push(this.time.delayedCall(ms, then));
  }

  private stopShow(): void {
    for (const timer of this.showTimers) timer.remove();
    this.showTimers = [];
  }

  /**
   * What the power user's auto-player plays here (ft_1_57.AC5): the answer key the lesson awaits; on a watched step, once
   * Kiur's show is over, a key to go on; nothing while he shows or when the lesson is done.
   */
  private tellAwaited(step: LessonStep): void {
    const awaited = contextOf(this).awaited;
    if (!awaited) return;
    const now = this.run.awaited();
    // a bar in time tells its own, frame by frame (`update`)
    if (this.bar && !this.asking && this.showing === null && !this.watched()) return;
    if (this.asking || this.showing !== null || step === 'done') awaited(null);
    else if (now) awaited({ keys: [now.key], strike: strikeOthers(this.run.current()!), id: `${this.runMark}:${now.id}`, ...(now.beats ? { gapMs: now.beats.after * SHOW_NOTE_MS, holdMs: now.beats.hold * SHOW_NOTE_MS } : {}) });
    else if (this.watched()) awaited({ keys: [WATCHED_GO_KEY], id: `${this.runMark}:${this.run.at()}:watched`, gapMs: WATCHED_GO_MS });
    else awaited(null);
  }

  private stop(): void {
    contextOf(this).awaited?.(null);
    this.dropBar();
    this.stopShow();
    for (const timer of this.timers) timer.remove();
    this.timers = [];
    this.stopSound();
    this.unsubscribe?.();
    this.unsubscribe = null;
    contextOf(this).lights.setLitKeys([]);
  }

  private leave(): void {
    // from the studio: back to the studio's tab (this one closes; if the browser keeps it, the players' screen)
    if (this.preview) {
      window.close();
      startScene(this, 'profiles');
      return;
    }
    if (this.from && 'original' in this.from) return goBackFrom(this, this.from);
    if (this.from) {
      startScene(this, this.from.scene, { picked: this.from.picked });
      return;
    }
    // a teacher's own lesson is not in the lesson book: back to the road it was opened from
    if (this.ownLesson) {
      startScene(this, 'road', undefined);
      return;
    }
    this.toBook();
  }

  /** The lesson book, at this lesson's area. */
  private toBook(): void {
    const area = LESSON_CATALOG.areas.findIndex((a) => a.topics.some((topic) => topic.id === this.source.topic));
    startScene(this, 'lessonBook', { area: Math.max(0, area) });
  }
}

/** The keys of a pitfall card as a bitmap: white keys in cream with an ink edge, black keys in ink, the two lit ones gold. */
function pictogramBitmap(p: KeyPictogram): Bitmap {
  const b = createBitmap(p.width, p.height);
  const fill = (x: number, y: number, w: number, h: number, colour: number) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (xx >= 0 && xx < b.width && yy >= 0 && yy < b.height) b.pixels[yy * b.width + xx] = colour;
  };
  for (const key of p.keys) {
    fill(key.x, 0, key.w, key.h, C.ink);
    fill(key.x + 1, 0, key.w - 2, key.h - 1, key.lit ? (key.black ? C.goldDark : C.gold) : key.black ? C.ink : C.cream);
  }
  return b;
}
