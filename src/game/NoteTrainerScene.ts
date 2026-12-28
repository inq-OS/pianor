import { TRAINER_LIVES } from '../core/trainer/lives';
import { keyFor, noteOfKey } from '../core/piano/standIn';
import stepsJson from '../../content/trainer/steps.json';
import { growingRange, nextNoteLevel, readingRange } from '../core/trainer/readingRound';
import type { TrainerRange } from '../core/trainer/noteTrainer';
import { QUICK_MS, type ExercisePay } from '../core/progression/exercisePay';
import { AskByNeed } from '../core/trainer/askByNeed';
import { createDrillRound, createRound, giveKey, noteWorth, pressKey, regrown, tellLost, type PressVerdict, type TrainerRound } from '../core/trainer/noteTrainer';
import { createDrillQueue, drillDue, drillNotes, itemMidi, keepNoteAnswers, noteAnswerItem, NoteTally, type PracticeRecord } from '../core/trainer/noteDrill';
import { dayString } from '../io/teacher/teacherDesk';
import { roundResultLine } from '../core/trainer/trainerResult';
import { loadTrainerSteps, rangeOf } from '../core/trainer/steps';
import { noteTrainerLayout, octaveRoom } from '../core/trainer/staffFrame';
import { displayText } from '../core/text/language';
import { t } from '../core/text/strings';
import { noteLabel } from '../core/text/noteName';
import { trainerChart } from '../core/trainer/noteChart';
import { playedMark } from '../core/layout/playedMark';
import { SPARKLE } from './ui/pixel/sprites';
import { contextOf } from './context';
import { levelWait, type LevelWait } from '../core/concepts';
import { waitSignOn } from '../core/learn/progress';
import { midiToSpelling } from '../core/chart/pitch';
import { rightToMark, timeToMark } from '../core/text/marks';
import { READING_LADDERS } from './profile/ladders';
import { ExerciseLight } from './young/ExerciseLight';
import { RoundEvidence } from './trainerEvidence';
import { SessionKeeper } from './trainerSessionKeeper';
import { recolor, type Bitmap } from './ui/pixel/bitmap';
import { C } from './ui/pixel/palette';
import { PixelScene, type MarkPart, type StripFree, type ToolbarItem } from './ui/pixel/PixelScene';
import { CAP_HEIGHT } from './ui/pixel/font';
import { heartRow, heartRowWidth } from './ui/pixel/hearts';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { noteSign, NOTE_SIGN } from './ui/sharp/noteSign';
import { SharpImage } from './ui/sharp/SharpImage';
import { StaffView } from './ui/staff/StaffView';
import { openOverlay, startScene } from './scenes';
import { circleItem } from './CircleOfFifthsScene';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { watchKeyBash } from './practice/bashDoor';
import { markTipFor } from './markTip';
import { watchPianoShift } from './pianoShift';
import { PIANO_SHIFT } from '../core/piano/shiftWatch';
import type { NoteEvent } from '../core/judge/types';

/** The one line under the hearts: the round's result once it is over, else a new player level. */
/** A tip's plate stands between the hearts and the paper, clear of both. */
const TIP_Y = 22;
const LINE_Y = 26;
/** The staff starts under the hearts and the words, in art pixels, and fills the rest of the main area. */
const STAFF_TOP = 36;
/**
 * After the last life a key press starts a new round, but not at once: the press that lost the last life (or one played with
 * it) must not start the next round before the empty hearts have been seen. Wall time in ms.
 */
const AGAIN_PAUSE_MS = 1000;

const steps = loadTrainerSteps(stepsJson).steps;
/** The step choice that asks at the student's reading level, before the four steps of content (ft_0_17.AC14). */
const LEVEL_STEP = -1;

/** The student's local day of an ISO time, as the drill's cards count days (ft_1_51). */
const dayOf = (iso: string): string => dayString(new Date(iso));

/** The room between the parts of the waiting key's sign in the strip (art pixels). */
const WAIT_GAP = 5;

/** How wide the drill's count at the top centre is (art pixels): the auto-player's hand stands right of it. */
const DRILL_MARK_WIDTH = 30;

/** The step whose staff a drill is drawn on: the first whose keys (white or not) hold every note of the drill, else the widest (ft_1_51 rule 5). */
export function drillStepIndex(midis: readonly number[]): number {
  const low = Math.min(...midis);
  const high = Math.max(...midis);
  const at = steps.findIndex((s) => s.range.low <= low && s.range.high >= high);
  return at < 0 ? steps.length - 1 : at;
}

/**
 * The note-name trainer (ft_0_17): one note on the staff, and the student presses its key. The name stays hidden until a wrong
 * press, which costs one life and puts the name on the note. The third lost life ends the round; a key, a click on the screen
 * or the toolbar's loop starts a new one. The rules are in `core/trainer`; this scene draws the staff and the hearts and hands
 * each key press to the rule. Almost no text: the hearts are the lives, and
 * the step and the letter naming are cycling buttons on the toolbar.
 * Each right name's XP is saved to the active profile at once (ft_0_17.AC3).
 */
export class NoteTrainerScene extends PixelScene {
  /** A screen of the application layer (d338): its words and icons sharp, Kiur, the frame and the prizes pixel. */
  protected override sharpText = true;
  protected override autoPlayHere = true;
  protected override keyboardNavigation = false;

  private stepIndex = LEVEL_STEP;
  /** The reading level's round range, from the levels when the round started (they may rise during it), growing as the round does (ft_0_17.AC15). */
  private levelRange: TrainerRange = readingRange(READING_LADDERS, {});
  private levelAt = 0;
  private round!: TrainerRound;
  private staff: StaffView | null = null;
  /** The last press was wrong: the shown note's name stands on it; null after a right press (AC1). */
  private wrong: { reason: string; midi: number } | null = null;
  /** The one-time tip naming the mark just shown, until the next press (d312); null with none. */
  markTip: string | null = null;
  /** When the round ended, on `playNow` (ms); null while it runs. */
  private overAtMs: number | null = null;
  private unsubscribe: (() => void) | null = null;
  private roundCount = 0;
  /** The round's answers, kept as evidence when it ends or is left (core_14.AC2). */
  private evidence: RoundEvidence | null = null;
  /** The visit as a session: kept when the student leaves, summed up for the summary screen (ft_0_10 reward signals). */
  private keeper!: SessionKeeper;
  /** The XP the last right name paid, shown under the hearts until the next press; 0 with none. */
  private lastEarned = 0;
  private leaving = false;
  /** The player level the trainer's XP reached in this round, shown under the hearts (ft_0_17.AC12); null when none. */
  private levelUp: readonly MarkPart[] | null = null;
  /** The lives as last drawn, lit of total (read by the end-to-end test). */
  private shownHearts: { lit: number; total: number } | null = null;
  /** Each shown note's answer, kept in the player's note record when a round ends or is left (ft_1_51 rule 1). */
  private notes = new NoteTally();
  /** A drill's staff: the step that holds all its notes (ft_1_51 rule 5); the step's own outside a drill. */
  private drillStep = 0;
  /** The player's note record and drill as last read; null before it is read. */
  private book: PracticeRecord | null = null;
  /** What this visit asks next, by the student's need (ft_0_17.AC15). */
  private needs = new AskByNeed('note', QUICK_MS.note);
  /** The round just lost, whose last note's miss the pay is still to hear (`tellLost`); null when none. */
  private lost: TrainerRound | null = null;
  /** The key the next level waits for, as last drawn in the strip (read by the end-to-end test). */
  private waitShown: LevelWait | null = null;
  /** A young player's key light (ft_1_61 rule 20). */
  private light!: ExerciseLight;

  constructor() {
    super('noteTrainer');
  }

  override create(): void {
    this.leaving = false; // the scene object is kept between visits
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    this.keeper = new SessionKeeper(contextOf(this).profiles, 'note', () => this.playNow());
    this.light = new ExerciseLight(this, { showWait: (fraction) => this.staff?.setWaitRing(fraction, 0) });
    this.events.once('shutdown', () => {
      this.stopListening();
      this.light.stop();
      this.endLost();
      this.evidence?.keep();
      void this.keepNotes();
      this.keeper.finish();
    });
    this.book = null;
    this.needs = new AskByNeed('note', QUICK_MS.note);
    void this.readBook();
    // key bashing brings Kiur to the door here too (ft_1_15.AC8); the door is the way out
    watchKeyBash(this, contextOf(this).keyboard, () => this.leave());
    // a click or touch on the screen (not on a button) after the round is over starts a new one, for a mouse or a tablet
    this.input.on('pointerdown', (_pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length === 0) this.againIfOver();
    });
    // each visit starts at the student's reading level (ft_0_17.AC14)
    this.startRound(LEVEL_STEP);
    super.create();
  }

  protected override back(): void {
    this.leave();
  }

  protected override clear(): void {
    this.staff?.destroy();
    this.staff = null;
  }

  protected draw(): void {
    const { width } = this.px;
    const { profiles } = contextOf(this);
    this.sky();

    // the lives as hearts in the middle above the staff, a lost one grey (AC3)
    const total = TRAINER_LIVES.note;
    // a drill has no lives: the cards still to name stand where the hearts are (ft_1_51 rule 5)
    if (this.round.drill) {
      this.shownHearts = null;
      this.markLine(width / 2, 8, [TOOL_ICONS.drill, String(this.round.drill.queue.length)], C.white);
      this.takeTop((width - DRILL_MARK_WIDTH) / 2, DRILL_MARK_WIDTH);
    } else {
      this.shownHearts = { lit: this.round.lives, total };
      for (const heart of heartRow(this, width, this.round.lives, total)) this.root.add(heart);
      this.takeTop((width - heartRowWidth(total)) / 2, heartRowWidth(total));
    }

    this.drawPot(this.round.drill ? null : noteWorth(this.rangeFor(this.stepIndex)));

    // one line under the hearts: the round's result once it is over (AC11), else a new level (AC12): the rank shield with
    // its number and a sparkle (d312: no sentence; a wrong key is shown on the staff)
    if (this.round.over) this.label(0, LINE_Y, roundResultLine({ unit: 'notes', right: this.round.found, xp: this.round.xp }), C.white).centerAt(width / 2);
    else if (this.levelUp !== null) this.markLine(width / 2, LINE_Y, [SPARKLE, ...this.levelUp, SPARKLE], C.gold);
    else if (this.markTip !== null) this.markTipAt(width / 2, TIP_Y, this.markTip);
    // the XP the last name paid, a number only: it grows with the run of right names (ft_0_17.AC13)
    else if (this.lastEarned > 0) this.label(0, LINE_Y, `+${this.lastEarned}`, C.gold).centerAt(width / 2);

    this.drawStaff(profiles);
  }

  /** The staff with the current target, laid out for the player's staff settings. The name stands on the note only after a wrong press (ft_0_17.AC1). */
  private drawStaff(profiles: ReturnType<typeof contextOf>['profiles']): void {
    const { scale } = this.px;
    const top = this.mainTop + STAFF_TOP * scale;
    const height = Math.max(1, (this.mainRows - STAFF_TOP - 4) * scale);
    const options = { viewport: { width: this.scale.width, height }, ...staffSpaceLimits(this.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming };
    // the same staff for every note and for the steps of the same size, so it never moves under the student (ft_0_17.AC7)
    const ranges = [...steps.map(rangeOf), octaveRoom(this.levelRange)];
    const layout = noteTrainerLayout(this.round.target, ranges, this.staffStep === LEVEL_STEP ? steps.length : this.staffStep, options, profiles.staffSettings);
    // the note shown is the key the microphone of an acoustic piano listens for first (ft_Y_25 rule 3), and the one the auto-player plays (ft_1_57)
    const asked = this.round.over ? null : { keys: [this.round.target], id: `${this.roundCount}:${this.round.found}:${this.round.target}` };
    contextOf(this).awaited?.(asked);
    this.light.ask(asked, keyFor);
    this.staff = new StaffView(this, layout, undefined, { noteNames: this.wrong !== null, fingers: false }, { x: 0, y: top }, []);
    this.staff.setPianoShift(PIANO_SHIFT.shift);
    this.staff.setStandIns([(keyFor(this.round.target) - this.round.target) / 12]);
    // a wrong key stands beside the note as practice shows it (d312): the played key's ghost with its name, an 8 for an octave off
    if (this.wrong) {
      const mark = playedMark(layout, trainerChart(this.round.target, this.rangeFor(this.staffStep)), [0], this.wrong.midi);
      this.staff.setPlayed(mark, mark ? noteLabel(mark.spelling, profiles.noteNaming) : '', this.wrong.reason === 'wrong-octave');
    }
  }

  /**
   * The key the next reading level waits for (core_22 rule 23), the round's answers so far included, so its numbers move as the
   * student plays; null in a drill and a step of content, and when nothing but more play is missing.
   */
  private waitingKey(): LevelWait | null {
    const { profiles } = contextOf(this);
    if (this.stepIndex !== LEVEL_STEP || this.drilling || this.book === null || !waitSignOn(profiles.learnSettings)) return null;
    const levels = profiles.ladderLevels;
    const to = nextNoteLevel(READING_LADDERS, levels);
    const ladder = READING_LADDERS.find((l) => l.id === to?.ladder);
    if (!ladder) return null;
    const record = keepNoteAnswers(this.book, this.notes.soFar, new Date().toISOString(), dayOf);
    return levelWait(ladder, record, (levels[ladder.id] ?? 0) + 1, READING_LADDERS);
  }

  /**
   * The waiting key stands in the strip, off the staff: the next level's number after the level's symbol, the key as a note to
   * read (its name would give the asked note away), then how many of its answers were right or its time, and the number to reach.
   */
  protected override afterFrame(free: StripFree | null): void {
    this.waitShown = free && this.waitingKey();
    if (!free || !this.waitShown) return;
    const wait = this.waitShown, midi = itemMidi(wait.item)!;
    const dim = (icon: Bitmap) => recolor(icon, { [C.white]: C.dim });
    const level: MarkPart[] = [dim(TOOL_ICONS.noteNames), String(this.levelAt + 1)];
    const numbers: MarkPart[] = wait.why === 'missed' ? [rightToMark(wait.right, wait.goal, wait.asked)] : [dim(wait.pieces ? TOOL_ICONS.pieces : TOOL_ICONS.wait), timeToMark(wait.ms, wait.ownMs)];
    const [levelWidth, numbersWidth] = [this.markWidth(level), this.markWidth(numbers)];
    const left = free.left + WAIT_GAP, noteAt = left + levelWidth + WAIT_GAP, numbersAt = noteAt + NOTE_SIGN.w + WAIT_GAP;
    if (numbersAt + numbersWidth > free.right) return;
    const y = free.top + Math.floor((free.rows - CAP_HEIGHT) / 2);
    const drawn = this.root.length;
    this.markLine(left + levelWidth / 2, y, level, C.dim);
    this.root.add(new SharpImage(this, noteAt, free.top + Math.floor((free.rows - NOTE_SIGN.h) / 2), noteSign(midiToSpelling(midi), midi < 60 ? 'bass' : 'treble'), new Map(), this.root.scaleX));
    this.markLine(numbersAt + numbersWidth / 2, y, numbers, C.dim);
    for (const part of this.root.list.slice(drawn)) part.setName('levelWait');
  }

  /** The keys of a step choice: the reading level's, or a step's of content. */
  private rangeFor(index: number): TrainerRange {
    return index === LEVEL_STEP ? this.levelRange : rangeOf(steps[index]!);
  }

  /** A drill is drawn on its own step's staff; a step's round on the step's. */
  private get staffStep(): number {
    return this.drilling ? this.drillStep : this.stepIndex;
  }

  /** The round is the note drill's (ft_1_51 rule 5), not a step's. */
  private get drilling(): boolean {
    return this.round?.drill !== undefined;
  }

  /**
   * A new round on step `index`: three lives, no XP and a fresh seed. Choosing the step again starts over too. With `drill`,
   * the drill's round instead (ft_1_51 rule 5); the step stays the one to go back to.
   */
  private startRound(index: number, drill: TrainerRound | null = null): void {
    this.stepIndex = index;
    const levels = contextOf(this).profiles.ladderLevels;
    this.levelAt = this.readingLevel();
    this.roundCount += 1;
    this.wrong = null;
    this.levelUp = null;
    this.lastEarned = 0;
    this.overAtMs = null;
    this.stopListening();
    this.endLost();
    // after the lost round's last miss is told: what is unsure decides how far ahead the round goes (ft_0_17.AC15)
    const growing = growingRange(READING_LADDERS, levels, (item) => this.needs.unsure(item));
    this.levelRange = growing();
    this.evidence?.keep();
    this.keeper.session.nextItem();
    // a right name pays by what the student has shown of that note, saved at once (ft_0_17.AC13, AC3)
    void this.keepNotes();
    this.round = drill ?? createRound(index === LEVEL_STEP ? growing : this.rangeFor(index), `${Date.now()}-${this.roundCount}`, this.notePay(), this.needs);
    this.notes.show(this.round.target, this.playNow());
    this.evidence = new RoundEvidence(contextOf(this).profiles, { kind: 'noteNames', step: this.staffStep === LEVEL_STEP ? `reading-${this.levelAt}` : steps[this.staffStep]!.id }, () => this.playNow());
    this.unsubscribe = contextOf(this).keyboard.onNote((event) => {
      // nothing is judged while the circle of fifths is open over the trainer (ft_1_28)
      if (event.kind !== 'on' || event.velocity === 0 || !this.scene.isActive()) return;
      // a key pressed with the one that lost the last life can still be the right one (AC8), so the rule hears it first
      if (this.press(event) === 'over') this.againIfOver();
    });
    this.redraw();
  }

  /**
   * The screen's buttons are on the toolbar (d088): the step (stairs and its number, cycling 1 to 4, each press
   * a new round), the letter naming (B or H), and after the last life the loop that starts a new round.
   */
  protected override toolbarItems(): ToolbarItem[] {
    // in a drill the step button goes back to the step it left, unchanged (ft_1_51 rule 5)
    const items: ToolbarItem[] = [
      // the step: the reading level first (the note-names symbol and the level, no number before level 1: a 0 reads as
      // nothing, ergonomics review), then the four steps (stairs and the number),
      // each press the next, round again to the level (ft_0_17.AC14)
      this.stepIndex === LEVEL_STEP
        ? { label: displayText(t('theory.readingLevel', { n: this.levelAt })), ...(this.levelAt > 0 ? { value: String(this.levelAt) } : {}), icon: TOOL_ICONS.noteNames, tooltip: t('theory.readingLevelTip'), active: !this.drilling && this.hasDrill(), onClick: () => this.startRound(this.drilling ? this.stepIndex : 0) }
        : { label: displayText(t('theory.step', { n: this.stepIndex + 1 })), value: String(this.stepIndex + 1), icon: TOOL_ICONS.steps, tooltip: t('theory.stepTip'), active: !this.drilling && this.hasDrill(), onClick: () => this.startRound(this.drilling ? this.stepIndex : this.stepIndex + 1 < steps.length ? this.stepIndex + 1 : LEVEL_STEP) },
      { label: displayText(t('theory.naming', { n: contextOf(this).profiles.noteNaming })), tooltip: t('theory.namingTip'), onClick: () => this.toggleNaming() },
      // the circle of fifths, with no key marked (ft_1_28 rule 3)
      circleItem(() => void openOverlay(this, 'circle', { key: null }).then(() => this.redraw())),
    ];
    // the note drill, with the cards due today, once the drill holds a note (ft_1_51 rule 5)
    if (this.hasDrill()) items.push({ label: t('theory.drill'), value: String(drillDue(this.book!, new Date().toISOString(), dayOf)), icon: TOOL_ICONS.drill, tooltip: t('theory.drillTip'), active: this.drilling, onClick: () => this.startDrill() });
    if (this.round.over) items.push({ label: displayText(t('theory.again')), icon: TOOL_ICONS.repeat, iconOnly: true, tooltip: t('theory.again'), main: true, goesOn: true, onClick: () => this.again() });
    return items;
  }

  private notePay(): ExercisePay {
    const waited = () => this.notes.waited(this.playNow());
    return this.needs.hears(this.exercisePay(waited), waited);
  }

  /** The reading level a player sees: the sum over the branches (core_22 rule 19). */
  private readingLevel(): number {
    const levels = contextOf(this).profiles.ladderLevels;
    return READING_LADDERS.reduce((sum, l) => sum + (levels[l.id] ?? 0), 0);
  }

  private hasDrill(): boolean {
    return this.book !== null && drillNotes(this.book).length > 0;
  }

  /** The player's note record and drill, read again (after a round's answers were kept): the drill's button and its count follow it. */
  private readBook(): Promise<void> {
    return contextOf(this).profiles.practiceRecordOf().then((book) => {
      if (!this.scene.isActive()) return;
      this.book = book;
      // the answers just kept may have raised the level
      this.levelAt = this.readingLevel();
      // the visit's first reading, just after its first note was shown: that note stays, the next ones come by need (ft_0_17.AC15)
      // its notes and what they hold are counted with it at once, so the XP goal never jumps at the first answer
      if (this.needs.start(book) && !this.drilling) {
        this.round = regrown(this.round);
        if (this.stepIndex === LEVEL_STEP) this.levelRange = this.round.range;
      }
      this.redraw();
    });
  }

  /**
   * The round's answers so far into the player's note record (ft_1_51 rule 1), a drill's as its cards' reviews (rule 4); the
   * record is read again once they are written. Resolves then.
   */
  private keepNotes(): Promise<void> {
    const answers = this.notes.take();
    if (answers.length === 0) return Promise.resolve();
    const drill = this.round?.drill !== undefined;
    return contextOf(this).profiles.keepAnswers(answers.map(noteAnswerItem), drill).then(() => this.readBook());
  }

  /** A drill being made: a second press while the last round's answers are written makes none. */
  private drillPending = false;

  /**
   * A new drill (ft_1_51 rule 5): the due cards, then the weakest, on the staff of the smallest step that holds them all. The
   * last round's answers are written and the record read first, so a card just named is not asked again as if still due.
   */
  private startDrill(): void {
    if (this.drillPending) return;
    this.drillPending = true;
    void this.keepNotes().then(() => {
      this.drillPending = false;
      if (!this.scene.isActive() || !this.book || drillNotes(this.book).length === 0) return;
      const queue = createDrillQueue(this.book, new Date().toISOString(), dayOf);
      this.drillStep = drillStepIndex(queue.queue);
      this.startRound(this.stepIndex, createDrillRound(rangeOf(steps[this.drillStep]!), queue, this.notePay()));
    });
  }

  /** After the round: the same kind again, a drill or the step. */
  private again(): void {
    if (this.drilling) this.startDrill();
    else this.startRound(this.stepIndex);
  }

  /** With the band (ft_1_20): the step and, after the last life, Again are actions; the letter naming and the circle of fifths are items (they stay as set). */
  protected override bandActions(): ToolbarItem[] {
    return this.toolbarItems().filter((_, i) => i !== 1 && i !== 2);
  }

  protected override bandItems(): ToolbarItem[] {
    return this.toolbarItems().slice(1, 3);
  }

  /** A key or a click after the last life starts a new round, once the pause is over (AC3: the student can retry at once). */
  private againIfOver(): void {
    if (this.overAtMs !== null && this.playNow() - this.overAtMs >= AGAIN_PAUSE_MS) this.again();
  }

  /** The letter naming, B or H (ft_0_17.AC4): saved to the active player, and the name on the note after a wrong press follows it. */
  private toggleNaming(): void {
    const { profiles } = contextOf(this);
    void profiles.updateNoteNaming(profiles.noteNaming === 'B' ? 'H' : 'B').then(() => this.redraw());
  }

  /**
   * One key press goes to the rule, with its time so keys pressed together are one press (AC8). A wrong press puts the name
   * on the note (and words for a wrong octave); a right one clears them and the next note comes. Returns the rule's verdict.
   */
  private press({ midi: key, timeMs, source }: NoteEvent): PressVerdict {
    const { target, found } = this.round, midi = noteOfKey(key, target);
    const before = contextOf(this).profiles.progress;
    // a key that was lit is given away, as a name is (ft_1_61 rule 20)
    const { given } = this.light;
    const result = pressKey(given ? giveKey(this.round) : this.round, midi, timeMs);
    if (result.verdict === 'over' || result.verdict === 'joined') return result.verdict;
    // the 8 of a wrong octave is named in words the first time this player sees it (d312)
    this.markTip = result.verdict === 'wrong' && result.reason === 'wrong-octave' ? markTipFor(this, 'octave') : null;
    this.markTip = watchPianoShift(this, { source, midi, verdict: result.verdict, stepIndex: found, run: `notes${this.roundCount}` }, target, keyFor(target)) ?? this.markTip;
    if (result.verdict === 'wrong' && result.reason) {
      this.wrong = { reason: result.reason, midi };
      this.evidence?.miss();
      this.notes.miss();
      this.keeper.session.miss();
      this.lastEarned = 0;
    } else if (result.verdict === 'correct') {
      this.wrong = null;
      // a name read without help is a first try (a key pressed with a wrong one takes the miss back, AC8)
      this.evidence?.right(result.firstTry);
      this.light.noteRead(result.firstTry);
      if (given) this.notes.miss();
      this.notes.right(result.firstTry, this.playNow());
      this.keeper.session.right(result.earned, result.firstTry);
      this.lastEarned = result.earned;
      // the round's pay saved the XP of a right name at once (ft_0_17.AC3); a name given away earns none (AC9)
      this.showLevel(this.risen(before));
    }
    this.round = result.round;
    if (this.stepIndex === LEVEL_STEP && !this.drilling) this.levelRange = this.round.range;
    // the next note is shown: its answer time runs from now (ft_1_51 rule 1)
    if (result.verdict === 'correct' && !this.round.over) this.notes.show(this.round.target, this.playNow());
    // a right key pressed with the last life's wrong one takes the end back (AC8)
    this.overAtMs = this.round.over ? (this.overAtMs ?? this.playNow()) : null;
    this.lost = this.round.over ? this.round : null;
    if (this.round.over) this.evidence?.keep();
    this.redraw();
    return result.verdict;
  }

  /** A new rank or skill level reached with the trainer's XP (ft_0_17.AC12, ft_1_79): a real milestone, said under the hearts for the rest of the round. */
  private showLevel(level: readonly MarkPart[] | null): void {
    if (level === null || !this.scene.isActive()) return;
    this.levelUp = level;
    this.redraw();
  }

  /** The lost round is behind: its last note was missed for good. */
  private endLost(): void {
    if (this.lost) tellLost(this.lost);
    this.lost = null;
  }

  private stopListening(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    contextOf(this).awaited?.(null);
  }

  /** Leave for the room: the session is kept and, when it was one, its summary is read first (ft_0_10 reward signals). */
  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.stopListening();
    this.evidence?.keep();
    void this.keepNotes();
    const summary = this.keeper.finish();
    if (summary) void openOverlay(this, 'trainerSummary', { summary }).then(() => startScene(this, 'profile'));
    else startScene(this, 'profile');
  }
}
