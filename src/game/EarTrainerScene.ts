import { asWrittenPlan, octavesOff } from '../core/piano/standIn';
import earLevelsJson from '../../content/trainer/ear-levels.json';
import { earAnswerChart } from '../core/trainer/earChart';
import { EAR_TIMES, EAR_ROUND_STARS, chooseEarStep, earKeyAction, earAnswer, earRowFor, earStepOf, earStepReached, earWorth, isRepeatDue, pickQuestion, pointsForMisses, pressEar, roundStars, rowQuestions, startQuestion, type EarQuestion, type EarRow } from '../core/trainer/earTrainer';
import { loadEarLevels } from '../core/trainer/earLevels';
import {
  QUIZ_POINTS, activeCount, intervalNumber, pickSessionQuestion, questionSemitones, quizAnswerOf, quizApplies, quizRight, sessionQuestions, type EarSession,
} from '../core/trainer/earSession';
import { createQueue, drillItems, dueCount, ItemTally, nextInDrill, type DrillQueue, type PracticeRecord } from '../core/trainer/practiceRecord';
import { earItem, earNotesOf, earPairItem, intervalLabel, quizItem } from '../core/trainer/trainerItems';
import { dayString } from '../io/teacher/teacherDesk';
import { QUICK_MS, type ExercisePay } from '../core/progression/exercisePay';
import { AskByNeed } from '../core/trainer/askByNeed';
import { earAnswerLayout } from '../core/trainer/staffFrame';
import { displayText } from '../core/text/language';
import { t } from '../core/text/strings';
import { MARK, missMark, type Miss } from '../core/text/marks';
import { MS_PER_SECOND } from '../core/chart';
import { midiToSpelling } from '../core/chart/pitch';
import { noteLabel, type NoteNaming } from '../core/text/noteName';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { contextOf } from './context';
import { RoundEvidence } from './trainerEvidence';
import { ICONS } from './ui/pixel/iconArt';
import { fromAscii, recolor } from './ui/pixel/bitmap';
import { PixelBar, PixelImage, pixelStars } from './ui/pixel/PixelObjects';
import { STAR_FULL } from './ui/pixel/sprites';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { C } from './ui/pixel/palette';
import { PixelScene, type MarkPart, type MenuItem, type ToolbarItem } from './ui/pixel/PixelScene';
import { StaffView } from './ui/staff/StaffView';
import { openOverlay, startScene } from './scenes';
import { SessionKeeper } from './trainerSessionKeeper';
import { watchKeyBash } from './practice/bashDoor';
import { markTipFor } from './markTip';

const MARGIN = 8;
/** The line of the step reached at the top of the main area: the steps' symbol, its number and a bar of the points towards the next one.
 * Low enough that an accent over a capital (the Estonian Õ) stays on the light card, under its torn top edge. */
const LEVEL_Y = 8;
/** The steps' symbol of the strip, in ink. */
const STAIRS = recolor(TOOL_ICONS.steps, { [C.white]: C.featherStreak });
const LEVEL_BAR_WIDTH = 48;
const LEVEL_BAR_HEIGHT = 5;
/** The round's stars, twice the sprite size, centred above the staff. */
const STARS_Y = 14;
/** A two-note question's progress under the stars: one slot per note, filled once that note is found (no name). */
const SLOTS_Y = 33;
const SLOT_GAP = 4;
/** A slot, in the round stars' manner: an ink outline, empty while the note is to find, filled gold once it is found. */
const SLOT_ROWS = ['.kkkkkk.', 'kffffffk', 'kffffffk', 'kffffffk', 'kffffffk', 'kffffffk', 'kffffffk', '.kkkkkk.'];
const SLOT_EMPTY = fromAscii(SLOT_ROWS.map((r) => r.replace(/f/g, '.')), { k: C.ink });
const SLOT_FOUND = fromAscii(SLOT_ROWS.map((r, y) => (y === 1 ? r.replace('ff', 'hh') : r)), { k: C.ink, f: C.gold, h: C.goldLight });
/**
 * A new step reached (AC5's one bigger moment): its symbol and number between two gold stars on the top card, beside the
 * round's stars and clear of the staff, for this long, ms (the next question takes it away sooner). AX-3 provisional: two seconds, long enough to read, short enough to leave the answer to be read.
 */
const LEVEL_UP_MS = 2000;
const LEVEL_UP_DEPTH = 20;
/** A cell of the step menu, layout cells: a row number. */
const STEP_CELL = { w: 16, h: 16 };
const STARS_ZOOM = 2;
const STAR_GAP = 2;
/** The answer's staff, under the stars. */
const STAFF_TOP = 48;
/** The one miss with words, "right letter, wrong octave", under the stars while the question is open (no staff there yet). */
const WRONG_OCTAVE_Y = 50;
/** MIDI velocity of the question's notes, a comfortable mezzo-forte. */
const VELOCITY = 90;
/** How often the repeat check runs, ms. The rule itself is exact; this only decides how soon a repeat is noticed. */
const REPEAT_CHECK_MS = 250;
/** Keys that are never pressed alone on purpose: they do not continue (ft_1_10.AC11). */
/** A note event this soon after a quiz answer key is the same key (the computer keyboard piano uses the digits). */
const ANSWER_KEY_MS = 250; // a slow or busy machine delivers the two events of one key far apart (a stall of 40 ms was enough to continue instead of answer)
/** How long a note met while the quiz is open waits to see whether its key is an answer key (the two events may come in either order). */
const ANSWER_KEY_WAIT_MS = 60;
const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Escape', 'Tab']);

/** A note's name with its octave, as the trainer names it (C4 is middle C). */
const noteName = (midi: number, naming: NoteNaming): string => {
  const spelling = midiToSpelling(midi);
  return `${noteLabel(spelling, naming)}${spelling.octave}`;
};

const table = loadEarLevels(earLevelsJson).levels;

/** The student's local day of an ISO time, as the drill's cards count days (ft_1_51). */
const dayOf = (iso: string): string => dayString(new Date(iso));
const LENGTHS = [1, 2, 3] as const;

/**
 * The pitch trainer by ear (ft_1_10). The game sounds one note or two; the student finds them on the keys. The staff shows only
 * after the question is found, with the note names on it (ft_1_10.AC1, AC7). The rules are in `core/trainer`; this scene plays
 * the notes, shows the stars and hands each key press to the rule. Almost no text: the stars say how the
 * round went, the buttons are pictures on the toolbar.
 * The ear points and the two settings are the active player's, saved at once (version 16, ft_1_10 AC5, AC6, AC9).
 */
export class EarTrainerScene extends PixelScene {
  /** A screen of the application layer (d338): its words and icons sharp, Kiur, the frame and the prizes pixel. */
  protected override sharpText = true;
  protected override autoPlayHere = true;
  protected override keyboardNavigation = false;

  private questionNumber = 0;
  private seed = `${Date.now()}`;
  private notes: number[] = [];
  private question!: EarQuestion;
  /** The time the last sound ended or the student last pressed a key, on the scene clock (ms). */
  private lastActivityMs = 0;
  /** The question's notes still to start or stop, and the ones sounding now: a new sounding stops them first. */
  private soundTimers: Phaser.Time.TimerEvent[] = [];
  private sounding = new Set<number>();
  /** The finished question reached a new step: its number is gold until the next question (AC5's one bigger moment). */
  private levelUp = false;
  /** The rank and the skills the last question found raised, as marks (ft_1_79). */
  private rose: readonly MarkPart[] = [];
  /** Until when the new level's card shows, on the scene clock (ms); 0 when it does not. */
  private levelUpUntil = 0;
  private levelUpCard: Phaser.GameObjects.Container | null = null;
  /**
   * The step the student chose (a row of the table, from 1), or null to follow the points (ft_1_10.AC13). Kept for the visit
   * only: each visit starts on the step reached (AX-1).
   */
  private chosenStep: number | null = null;
  /** The last press was the right letter in the wrong octave: the one fact said in words (AC3); cleared by the next press. */
  private wrongOctave: Miss | null = null;
  /** The wrong octave's marks as its chip shows them, for tests; null with none. */
  missShown: string | null = null;
  /** The one-time tip naming the 8, until the next press (d312); null with none. */
  markTip: string | null = null;
  private unsubscribe: (() => void) | null = null;
  private repeatTimer: Phaser.Time.TimerEvent | null = null;
  /**
   * When the question was found, on `playNow` (ms); null while it is open (ft_1_10.AC11). Not on the scene's clock: that one
   * moves once a frame and falls behind when frames are slow, while keys arrive in real time.
   */
  private doneAtMs: number | null = null;
  /** When the open question starts to sound, on `playNow` (ms); keys before it are not answers (ft_1_10.AC11). */
  private soundsAtMs = 0;
  /** A two-note question's slots as last drawn, found or not (read by the end-to-end test). */
  private shownSlots: boolean[] = [];
  /** The round's stars as last drawn, lit of total (read by the end-to-end test). */
  private shownStars: { lit: number; total: number } | null = null;
  private staff: StaffView | null = null;
  /** The question's answers, kept as evidence when it is found or left (core_14.AC2): a question is the ear trainer's round. */
  private evidence: RoundEvidence | null = null;
  /** The visit as a session: kept when the student leaves, summed up for the summary screen (ft_0_10 reward signals). */
  private keeper!: SessionKeeper;
  /** The XP the question just found paid, written by the stars until the next question; 0 with none. */
  private earned = 0;
  private pay!: ExercisePay;
  private leaving = false;
  /** The questions asked and how they were found, for the player's practice record (ft_1_51 rule 1). */
  private readonly asked = new ItemTally();
  /** The player's record and drill as last read; null before it is read. */
  private book: PracticeRecord | null = null;
  /** What this visit asks next, by the student's need (ft_1_10.AC21). */
  private needs = new AskByNeed('ear', QUICK_MS.earTwo);
  /** The ear drill being played (ft_1_51 rule 5): the notes and intervals still to find; null outside a drill. */
  private drill: DrillQueue<string> | null = null;
  /** A drill being made: a second press while the record is read makes none. */
  private drillPending = false;
  /** The custom session being played (ft_1_10.AC15), kept for the visit; null on the steps. */
  private session: EarSession | null = null;
  /** The questions of the session found with no wrong key, this visit: the growth counts them (AC16). */
  private good = 0;
  /** The interval quiz of the question just found (AC17): none asked, waiting for its number, or answered. */
  private quiz: 'off' | 'open' | 'answered' = 'off';
  /** The number the student named, and whether it was right; null while none. */
  private quizGiven: { number: number; right: boolean } | null = null;
  /** Until when a note event from a computer key that is also a quiz answer is not a key press, on `playNow`. */
  private answerKeyUntil = 0;
  /** The quiz's number buttons, for tests. */
  quizShown: number[] = [];

  constructor() {
    super('earTrainer');
  }

  override create(): void {
    this.leaving = false; // the scene object is kept between visits
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    this.keeper = new SessionKeeper(contextOf(this).profiles, 'ear', () => this.playNow());
    this.needs = new AskByNeed('ear', QUICK_MS.earTwo);
    const waited = () => this.asked.waited(this.playNow());
    this.pay = this.needs.hears(this.exercisePay(waited), waited);
    this.book = null;
    this.drill = null;
    // each visit starts on the step reached (ft_1_10.AC13)
    this.chosenStep = null;
    this.session = null;
    this.good = 0;
    void this.readBook();
    this.events.once('shutdown', () => {
      contextOf(this).awaited?.(null);
      this.stopListening();
      this.evidence?.keep();
      // a question left with a wrong key keeps its miss
      void this.keepAsked(this.drill !== null);
      this.keeper.finish();
    });
    // key bashing brings Kiur to the door here too (ft_1_15.AC8); the door is the way out
    watchKeyBash(this, contextOf(this).keyboard, () => this.leave());
    // every piano key (the EZ-220, the on-screen keys, the computer keyboard's note keys) comes here
    this.unsubscribe = contextOf(this).keyboard.onNote((event) => {
      // nothing is judged while an overlay is open over the trainer (Kiur at the door)
      if (event.kind !== 'on' || event.velocity <= 0 || !this.scene.isActive()) return;
      // a digit key that answers the quiz is also a piano key on the computer keyboard: it is the quiz's, not a note (AC17). The
      // two events of one key may come in either order, so a note met while the quiz is open waits a moment for the digit's
      if (this.quiz === 'open') {
        const at = this.playNow();
        window.setTimeout(() => {
          if (at >= this.answerKeyUntil && this.scene.isActive()) this.onKey(event.midi);
        }, ANSWER_KEY_WAIT_MS);
      } else if (this.playNow() >= this.answerKeyUntil) this.onKey(event.midi);
    });
    // any other computer key (Space, Enter, ...) can only continue; a note key also arrives above, and is ignored there
    this.onWindowKey((e) => {
      // a key on an overlay over the trainer (Kiur at the door) is the overlay's
      if (e.repeat || MODIFIER_KEYS.has(e.key) || !this.scene.isActive()) return;
      const answer = this.quiz !== 'off' ? quizAnswerOf(e.key) : null;
      if (answer !== null) this.answerKeyUntil = this.playNow() + ANSWER_KEY_MS;
      this.onKey(null, answer);
    });
    // a click or touch on the screen (not on a button) goes on too, for a mouse or a tablet without the on-screen keys
    this.input.on('pointerdown', (_pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length === 0) this.onKey(null);
    });
    this.repeatTimer = this.time.addEvent({ delay: REPEAT_CHECK_MS, loop: true, callback: () => this.checkRepeat() });
    this.nextQuestion();
    super.create();
  }

  protected override back(): void {
    this.leave();
  }

  protected override clear(): void {
    this.staff?.destroy();
    this.staff = null;
    this.levelUpCard?.destroy(true);
    this.levelUpCard = null;
  }

  /** The active player's ear points, saved (version 16). */
  private get points(): number {
    return contextOf(this).profiles.earPoints;
  }

  private get seconds(): (typeof LENGTHS)[number] {
    return contextOf(this).profiles.earTrainerSettings.seconds;
  }

  private get repeatOn(): boolean {
    return contextOf(this).profiles.earTrainerSettings.repeat;
  }

  /** The step the student's points have reached. */
  private get level(): number {
    return earStepReached(this.points, table.length).step;
  }

  /** The row the questions come from: the chosen one, or the one reached (ft_1_10.AC13). */
  private get step(): number {
    return earStepOf(this.level, this.chosenStep, table.length);
  }

  private get row(): EarRow {
    if (this.session) {
      const keys = [...new Set(this.session.notes.flatMap((n) => [n.midi, ...(n.intervals.length > 0 ? n.intervals : [0]).map((i) => n.midi + i)]))]
        .filter((k) => k >= 36 && k <= 96);
      return { mode: sessionQuestions(this.session, 1e9).some((q) => q.length > 1) ? 'two' : 'single', keys };
    }
    return earRowFor(table, this.step);
  }

  /**
   * The screen's buttons are pictures on the toolbar (d088): play again, repeat, the note length (an hourglass and 1, 2 or 3 s,
   * cycling) and the step (stairs and its number, opening the rows to choose from, ft_1_10.AC13).
   */
  protected override toolbarItems(): ToolbarItem[] {
    const repeat = t(this.repeatOn ? 'ear.repeatOn' : 'ear.repeatOff');
    return [
      { label: displayText(t('ear.playAgain')), icon: TOOL_ICONS.sound, iconOnly: true, tooltip: t('ear.playAgain'), main: true, onClick: () => this.play() },
      { label: displayText(repeat), icon: TOOL_ICONS.listenRepeat, iconOnly: true, active: this.repeatOn, tooltip: repeat, onClick: () => this.toggleRepeat() },
      { label: displayText(t('ear.lengthTip')), value: displayText(t('ear.length', { n: this.seconds })), icon: TOOL_ICONS.orderDeadline, tooltip: t('ear.lengthTip'), onClick: () => this.cycleLength() },
      {
        label: displayText(t('theory.step', { n: this.step })), value: String(this.step), icon: TOOL_ICONS.steps, tooltip: t('ear.stepTip'), onClick: () => undefined,
        menu: { items: () => this.stepItems(), cell: STEP_CELL, columns: table.length },
      },
      { label: displayText(t('ear.sessionTip')), icon: ICONS.maker, tooltip: t('ear.sessionTip'), active: this.session !== null, onClick: () => void this.openSession() },
      { label: displayText(t('ear.statsTip')), icon: TOOL_ICONS.timePanel, tooltip: t('ear.statsTip'), onClick: () => void openOverlay(this, 'earStats') },
      // the ear drill, with the cards due today (the ones left while it runs), once the drill holds a note or an interval (ft_1_51 rule 5)
      ...(this.hasDrill() ? [{
        label: t('theory.drill'), value: String(this.drill ? this.drill.queue.length : dueCount(this.book!, 'ear', new Date().toISOString(), dayOf)), icon: TOOL_ICONS.drill,
        tooltip: t('ear.drillTip'), active: this.drill !== null, onClick: () => this.startDrill(),
      }] : []),
    ];
  }

  private hasDrill(): boolean {
    return this.book !== null && drillItems(this.book, 'ear').length > 0;
  }

  /** The player's record and drill, read again: the drill's button and its count follow it. */
  private readBook(): Promise<void> {
    return contextOf(this).profiles.practiceRecordOf().then((book) => {
      if (!this.scene.isActive()) return;
      this.book = book;
      this.needs.start(book);
      this.redraw();
    });
  }

  /** The answers so far into the player's practice record (ft_1_51 rule 1), a drill's as its cards' reviews (rule 4). */
  private keepAsked(drill: boolean): Promise<void> {
    const answers = this.asked.take();
    if (answers.length === 0) return Promise.resolve();
    return contextOf(this).profiles.keepAnswers(answers, drill).then(() => this.readBook());
  }

  /** A step or a session the student chose ends the drill (ft_1_10.AC13): what was answered in it is kept as its cards' reviews. */
  private endDrill(): void {
    // one still being made is not wanted any more
    this.drillPending = false;
    if (this.drill === null) return;
    this.asked.hide();
    void this.keepAsked(true);
    this.drill = null;
  }

  /** A new ear drill (ft_1_51 rule 5): the due cards, then the weakest; its questions come before the step's again. */
  private startDrill(): void {
    if (this.drillPending) return;
    this.drillPending = true;
    // the question left for the drill is the step's, or the drill's that is started over: what it holds is kept as such, and later presses are no one's
    this.asked.hide();
    void this.keepAsked(this.drill !== null).then(() => this.readBook()).then(() => {
      if (!this.drillPending || !this.scene.isActive() || !this.book) return;
      const queue = createQueue(this.book, 'ear', new Date().toISOString(), dayOf);
      if (queue.queue.length === 0) return;
      this.drill = queue;
      this.nextQuestion();
    }).finally(() => {
      this.drillPending = false;
    });
  }

  /** Every row of the table, up or down: levels never lock one (ft_1_10.AC13). The row in use is lit; the one reached has a pip. */
  private stepItems(): MenuItem[] {
    const earned = earStepOf(this.level, null, table.length);
    return table.map((row, i) => ({
      label: `${i + 1}`, active: i + 1 === this.step, marked: i + 1 === earned, tooltip: t(row.mode === 'two' ? 'ear.stepTwo' : 'ear.stepOne', { n: i + 1 }),
      onPick: () => this.chooseStep(i + 1),
    }));
  }

  /** The custom session's box (ft_1_10.AC15): Start plays the saved session, Steps goes back to the rows. */
  private async openSession(): Promise<void> {
    const outcome = await openOverlay(this, 'earSession', { session: this.session ?? contextOf(this).profiles.earSession });
    if (outcome === 'start') {
      this.endDrill();
      this.session = contextOf(this).profiles.earSession;
      this.good = 0;
      this.nextQuestion();
    } else if (outcome === 'steps' && (this.session !== null || this.drill !== null)) {
      this.endDrill();
      this.session = null;
      this.nextQuestion();
    }
  }

  /** A new step starts a new question from its row; the one reached follows the points again. */
  private chooseStep(step: number): void {
    this.endDrill();
    this.session = null;
    this.chosenStep = chooseEarStep(step, this.level, table.length);
    this.nextQuestion();
  }

  /** With the band (ft_1_20): play again and the length are actions; repeat is a worn item, lit while on. */
  protected override bandActions(): ToolbarItem[] {
    return this.toolbarItems().filter((_, i) => i !== 1);
  }

  protected override bandItems(): ToolbarItem[] {
    return [this.toolbarItems()[1]!];
  }

  protected draw(): void {
    this.tellAwaited();
    const { width } = this.px;
    const rows = this.mainRows;
    const { toNext } = earStepReached(this.points, table.length);
    this.sky();
    // the level and the round's stars on a card on the desk, written in ink; the staff lies under it
    this.parchmentCard({ x: 3, y: 2, w: width - 8, h: STAFF_TOP - 4 }, 3);
    this.inkWriting = true;

    // the step reached and a bar toward the next one (AC1, AC5), by the steps' own symbol: the ear's is the Ear skill's (ft_1_79)
    const stairs = this.iconImage(this.titleX(MARGIN), LEVEL_Y, STAIRS);
    const level = this.label(stairs.x + STAIRS.width + 4, LEVEL_Y, String(this.level), this.levelUp ? C.gold : C.white);
    this.root.add(new PixelBar(this, level.x + level.width + 6, LEVEL_Y + 1, LEVEL_BAR_WIDTH, LEVEL_BAR_HEIGHT, toNext, 'ink'));

    // the round's stars in the middle above the staff: 5 at the start, one dimmed per miss (AC3, AC10)
    this.shownStars = { lit: roundStars(this.question.misses), total: EAR_ROUND_STARS };
    const starsWidth = (EAR_ROUND_STARS * (STAR_FULL.width + STAR_GAP) - STAR_GAP) * STARS_ZOOM;
    pixelStars(this, this.root, Math.round((width - starsWidth) / 2), STARS_Y, this.shownStars.lit, { total: EAR_ROUND_STARS, gap: STAR_GAP, zoom: STARS_ZOOM, ink: true });
    this.takeTop((width - starsWidth) / 2, starsWidth);
    // the XP a question found with no wrong key paid, a number left of the stars (ft_1_10.AC14)
    if (this.question.done && this.earned > 0) {
      const paid = this.label(0, STARS_Y + 3, `+${this.earned}`, C.gold);
      paid.setPosition(Math.round((width - starsWidth) / 2) - paid.displayWidth - 6, paid.y);
    }
    // what the last found question raised (ft_1_79), right of the stars until the next question; over the trainer's own new level while that shows
    if (this.rose.length > 0) this.markLine(((width + starsWidth) / 2 + width - 24) / 2, this.time.now < this.levelUpUntil ? LEVEL_Y - 2 : STARS_Y + 3, this.rose, C.gold);
    // a two-note question: one slot per note under the stars, filled as each is found, with no name (the answer comes after)
    this.shownSlots = this.notes.length > 1 && !(this.question.done && this.quiz !== 'off') ? this.notes.map((_, i) => i < this.question.index) : [];
    const slotsWidth = this.shownSlots.length * (SLOT_EMPTY.width + SLOT_GAP) - SLOT_GAP;
    this.shownSlots.forEach((found, i) => {
      this.root.add(new PixelImage(this, Math.round((width - slotsWidth) / 2) + i * (SLOT_EMPTY.width + SLOT_GAP), SLOTS_Y, found ? SLOT_FOUND : SLOT_EMPTY));
    });
    // a given first note: its name stands left of the slots, for the student to hear the second one from (ft_1_10.AC20)
    if (this.session?.rootGiven && this.notes.length === 2 && !this.question.done) {
      const given = this.label(0, SLOTS_Y, noteName(this.notes[0]!, contextOf(this).profiles.noteNaming), C.white);
      given.setPosition(Math.round((width - slotsWidth) / 2) - given.displayWidth - 4, given.y);
    }

    // a growing session: the notes in the set of those picked, `3/5` (AC16)
    if (this.session?.grow.on) {
      const note = this.label(0, LEVEL_Y, `${activeCount(this.session, this.good)}/${this.session.notes.length}`, C.white);
      note.setPosition(this.titleX(MARGIN), LEVEL_Y + 25);
    }
    this.drawPot(this.drill ? null : earWorth(this.session ? sessionQuestions(this.session, 1e9) : rowQuestions(this.row)), LEVEL_Y + 11);
    this.inkWriting = false;
    // a wrong octave as a chip of marks, big on paper under the stars (d312)
    this.missShown = this.wrongOctave ? missMark(this.wrongOctave, contextOf(this).profiles.noteNaming) : null;
    if (this.missShown) {
      const chip = this.markChip(width / 2, WRONG_OCTAVE_Y, this.missShown);
      if (this.markTip !== null) this.markTipAt(width / 2, chip.y + chip.height + 2, this.markTip);
    }

    this.quizShown = [];
    if (this.question.done && this.session) this.drawInterval(width);
    if (this.question.done) this.drawAnswer(rows);
    if (this.time.now < this.levelUpUntil) this.drawLevelUp(Math.round((width + starsWidth) / 2));
  }

  /**
   * The next step's moment (AC5's one bigger moment, not by colour alone): the stairs and its number between two gold stars, on
   * the top card to the right of the round's stars, so the answer on the staff stays in view, for LEVEL_UP_MS.
   */
  private drawLevelUp(starsRight: number): void {
    const { width } = this.px;
    this.inkWriting = true;
    const text = this.label(0, 0, String(this.level), C.white);
    this.inkWriting = false;
    const gap = 5;
    const w = STAR_FULL.width * 2 + STAIRS.width + 4 + text.displayWidth + gap * 2;
    // centred in the room between the round's stars and the card's right end, level with the stars' middle
    const x = Math.max(starsRight + gap, Math.round((starsRight + width - 8 - w) / 2));
    const middle = STARS_Y + Math.round((STAR_FULL.height * STARS_ZOOM) / 2);
    const stairs = new PixelImage(this, x + STAR_FULL.width + gap, middle - Math.ceil(STAIRS.height / 2), STAIRS);
    text.setPosition(stairs.x + STAIRS.width + 4, middle - Math.round(text.displayHeight / 2));
    const stars = [x, x + w - STAR_FULL.width].map((sx) => new PixelImage(this, sx, middle - Math.ceil(STAR_FULL.height / 2), STAR_FULL));
    this.levelUpCard = this.add.container(this.root.x, this.root.y).setScale(this.px.scale).setDepth(LEVEL_UP_DEPTH);
    this.levelUpCard.add([text, stairs, ...stars]);
  }

  /**
   * A found interval, in a session (ft_1_10.AC17, AC18): with the quiz on, the numbers to name it by, 2 to 8, as buttons (the
   * keys 2 to 8 do the same), the right one gold once answered; with it off, the interval's name when the session shows it.
   */
  private drawInterval(width: number): void {
    const semitones = questionSemitones(this.notes);
    if (semitones === null || !this.session) return;
    if (this.quiz === 'off') {
      if (!this.session.showInterval) return;
      this.inkWriting = true;
      const text = this.label(0, SLOTS_Y, intervalLabel(semitones), C.white);
      text.setPosition(Math.round((width - text.displayWidth) / 2), text.y);
      this.inkWriting = false;
      return;
    }
    const numbers = [2, 3, 4, 5, 6, 7, 8];
    const size = 14;
    const gap = 2;
    const left = Math.round((width - (numbers.length * (size + gap) - gap)) / 2);
    const rightNumber = intervalNumber(semitones);
    this.quizShown = numbers;
    numbers.forEach((n, i) => {
      const b = this.button({ x: left + i * (size + gap) + size / 2, y: SLOTS_Y + 4, width: size, height: 10, label: this.quizGiven && !this.quizGiven.right && this.quizGiven.number === n ? `${MARK.wrong}${n}` : this.quizGiven?.right && this.quizGiven.number === n ? `${MARK.right}${n}` : String(n), look: 'tab', sharp: true, tooltip: t('ear.session.quizTip'), onClick: () => this.answerQuiz(n) });
      // answered: the right number lit; a wrong one the student named stays dark
      b.setActive(this.quiz === 'answered' && (n === rightNumber || (Math.abs(semitones) === 6 && n === 5)) );
    });
  }

  /** The answer on the staff, the note names on the notes, after the question is found (ft_1_10.AC7). */
  private drawAnswer(rows: number): void {
    const { scale } = this.px;
    const top = this.mainTop + STAFF_TOP * scale;
    const height = Math.max(1, (rows - STAFF_TOP - 4) * scale);
    const { profiles } = contextOf(this);
    const chart = earAnswerChart(this.notes);
    const options = { viewport: { width: this.scale.width, height }, ...staffSpaceLimits(this.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming };
    // room for every answer of the row, so the staff stands in the same place from one question to the next
    const layout = earAnswerLayout(chart, this.row.keys, options, profiles.staffSettings);
    this.staff = new StaffView(this, layout, undefined, { noteNames: true, fingers: false }, { x: 0, y: top }, []);
    this.staff.setStandIns(octavesOff(chart, asWrittenPlan()));
  }

  /** A new question from the level's row, seeded; the notes sound after `pauseMs` (0 for the button, a pause after a key). */
  private nextQuestion(pauseMs = 0): void {
    this.questionNumber += 1;
    const previous = this.notes.length > 0 ? this.notes : null;
    // in a drill its head is asked, an interval from a key of the step; else the step's own question
    const head = this.drill?.queue[0];
    this.notes = (head !== undefined ? earNotesOf(head, this.row.keys, `${this.seed}-${this.questionNumber}`) : null) ?? (this.session ? pickSessionQuestion(this.seed, this.questionNumber, this.session, this.good, previous, this.needs) : pickQuestion(this.seed, this.questionNumber, this.row, previous, this.needs));
    this.question = startQuestion(this.notes, this.session?.rootGiven && this.notes.length === 2 ? 1 : 0);
    this.quiz = 'off';
    this.quizGiven = null;
    this.levelUp = false;
    this.rose = [];
    this.levelUpUntil = 0;
    this.wrongOctave = null;
    this.earned = 0;
    this.keeper.session.nextItem();
    this.doneAtMs = null;
    this.soundsAtMs = this.playNow() + pauseMs;
    this.evidence?.keep();
    this.evidence = new RoundEvidence(contextOf(this).profiles, { kind: 'ear', mode: this.row.mode }, () => this.playNow(), this.soundsAtMs);
    // the answer time runs from the last note's sound (ft_1_51 rule 1)
    const pair = earPairItem(this.notes);
    this.asked.show(earItem(this.notes), this.soundsAtMs + (this.notes.length - 1) * this.seconds * MS_PER_SECOND, pair === null ? [] : [pair]);
    this.play(pauseMs);
    this.redraw();
  }

  /** Sound the notes one after another, each for the duration setting, starting `delayMs` from now (ft_1_10.AC2, AC6). */
  private play(delayMs = 0): void {
    const { piano } = contextOf(this).audio;
    const step = this.seconds * MS_PER_SECOND;
    // a question sounds alone: what is left of the last sounding (Play again, or the question before) stops first
    this.stopSounding();
    this.notes.forEach((midi, i) => {
      this.soundTimers.push(
        this.time.delayedCall(delayMs + i * step, () => {
          this.sounding.add(midi);
          piano.noteOn(midi, VELOCITY);
        }),
        this.time.delayedCall(delayMs + (i + 1) * step, () => {
          this.sounding.delete(midi);
          piano.noteOff(midi);
        }),
      );
    });
    this.lastActivityMs = this.time.now + delayMs + this.notes.length * step;
  }

  /**
   * One key, a piano key (`midi`) or another computer key (null). The rule decides: it answers an open question, continues
   * after a found one, or is ignored; the key that continued is never an answer in the next round (ft_1_10.AC11).
   */
  private onKey(midi: number | null, answerKey: number | null = null): void {
    const action = earKeyAction({ done: this.question.done, doneAtMs: this.doneAtMs, soundsAtMs: this.soundsAtMs, quiz: this.quiz }, this.playNow(), answerKey !== null);
    if (action === 'quiz' && answerKey !== null) this.answerQuiz(answerKey);
    else if (action === 'continue') this.nextQuestion(EAR_TIMES.nextPauseMs);
    else if (action === 'answer' && midi !== null) this.press(midi);
  }

  /** Repeat the question when nothing happened for twice its sounding time (the rule decides). */
  private checkRepeat(): void {
    if (this.question.done) return;
    const due = isRepeatDue({ now: this.time.now, lastActivityMs: this.lastActivityMs, seconds: this.seconds, notes: this.notes.length, repeatOn: this.repeatOn });
    if (due) this.play();
  }

  private toggleRepeat(): void {
    const { profiles } = contextOf(this);
    // a setting that could not be saved still holds for this visit: the screen is drawn again and the lost-save sign shows
    void this.watchSave(`profile:${profiles.profile.id}`, profiles.updateEarTrainer({ repeat: !this.repeatOn })).then(() => this.redraw());
  }

  /** One button for the note length: 1, 2, 3 s, then 1 again. */
  private cycleLength(): void {
    const seconds = LENGTHS[(LENGTHS.indexOf(this.seconds) + 1) % LENGTHS.length]!;
    const { profiles } = contextOf(this);
    void this.watchSave(`profile:${profiles.profile.id}`, profiles.updateEarTrainer({ seconds })).then(() => this.redraw());
  }

  /**
   * What the power user's auto-player plays here (ft_1_57.AC5): the note to find, after the question has sounded (the
   * written gap is the wait to its end), then any key to go on once a question is found.
   */
  private tellAwaited(): void {
    const awaited = contextOf(this).awaited;
    if (!awaited) return;
    const id = `${this.questionNumber}:${this.question.index}`;
    if (this.question.done) {
      awaited({ keys: [this.notes[0]!], id: `${id}:next`, gapMs: EAR_TIMES.answerMinMs * 2 });
      return;
    }
    const sounding = this.question.index === 0 ? Math.max(0, this.soundsAtMs - this.playNow()) + this.notes.length * this.seconds * 1000 : EAR_TIMES.answerMinMs;
    awaited({ keys: [this.question.notes[this.question.index]!], id, gapMs: sounding });
  }

  /** One key press goes to the rule. A wrong press dims a star; the last right one finishes the question and scores it. */
  private press(midi: number): void {
    if (this.question.done) return;
    const result = pressEar(this.question, midi);
    this.question = result.question;
    this.lastActivityMs = this.time.now;
    // a miss dims a star; only the wrong octave is also shown, as a mark: the letter played was right, the key an octave off (AC3, d312)
    this.wrongOctave = result.verdict === 'miss' && result.reason === 'wrong-octave' && result.direction ? { midi, expectedMidi: midi, reason: result.reason, direction: result.direction } : null;
    // the 8 is named in words the first time this player sees it (d312)
    this.markTip = this.wrongOctave ? markTipFor(this, 'octave') : null;
    if (result.verdict === 'miss') {
      this.asked.miss();
      this.evidence?.miss();
      this.keeper.session.miss();
    } else if (result.verdict === 'next' || result.verdict === 'done') this.evidence?.right();
    if (result.verdict === 'done') {
      this.evidence?.keep();
      this.doneAtMs = this.playNow();
      // the player's XP, by what the student has shown of this note or interval; fractions wait in the buffer and `earned` is
      // the whole XP it moved on (ft_1_10.AC14, ft_0_10.AC8). Paid before the answer's time is taken out of the tally
      const { progress } = contextOf(this).profiles;
      this.earned = this.pay(earItem(this.notes), earAnswer(this.notes, result.question.misses));
      this.rose = this.risen(progress) ?? [];
      this.asked.right(this.doneAtMs);
      // a drill's question leaves it when found with no wrong key, else it comes back a few questions later; an empty drill ends
      const drilled = this.drill !== null;
      if (this.drill) {
        this.drill = nextInDrill(this.drill, result.question.misses === 0);
        if (this.drill.queue.length === 0) this.drill = null;
      }
      void this.keepAsked(drilled);
      const before = this.level;
      const { profiles } = contextOf(this);
      void this.watchSave(`profile:${profiles.profile.id}`, profiles.addEarPoints(pointsForMisses(result.question.misses)));
      this.keeper.session.right(this.earned);
      if (result.question.misses === 0) this.good += 1;
      if (this.session && quizApplies(this.session, this.notes)) this.quiz = 'open';
      this.levelUp = this.level > before;
      if (this.levelUp) {
        this.levelUpUntil = this.time.now + LEVEL_UP_MS;
        this.time.delayedCall(LEVEL_UP_MS, () => this.redraw());
      }
    }
    this.redraw();
  }

  /**
   * The student names the found interval's number (ft_1_10.AC17). A first answer right pays a few more ear points; a wrong one
   * pays nothing and takes nothing, and shows the right number. The answer counts in the record by interval, not as a miss of the question.
   */
  private answerQuiz(number: number): void {
    const semitones = questionSemitones(this.notes);
    if (this.quiz !== 'open' || semitones === null) return;
    const right = quizRight(semitones, number);
    this.quiz = 'answered';
    this.quizGiven = { number, right };
    const { profiles } = contextOf(this);
    void profiles.keepAnswers([{ item: quizItem(semitones), firstTry: right }], false);
    if (right) void this.watchSave(`profile:${profiles.profile.id}`, profiles.addEarPoints(QUIZ_POINTS));
    this.redraw();
  }

  /** Cancels the notes of a sounding not yet started or stopped, and stops the ones sounding; the student's own keys keep sounding. */
  private stopSounding(): void {
    for (const timer of this.soundTimers) timer.remove();
    this.soundTimers = [];
    const { piano } = contextOf(this).audio;
    for (const midi of this.sounding) piano.noteOff(midi);
    this.sounding.clear();
  }

  private stopListening(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.repeatTimer?.remove();
    this.repeatTimer = null;
    this.stopSounding();
  }

  /** Leave for the room: the session is kept and, when it was one, its summary is read first (ft_0_10 reward signals). */
  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.stopListening();
    contextOf(this).audio.piano.allNotesOff();
    this.evidence?.keep();
    const summary = this.keeper.finish();
    if (summary) void openOverlay(this, 'trainerSummary', { summary }).then(() => startScene(this, 'profile'));
    else startScene(this, 'profile');
  }
}
