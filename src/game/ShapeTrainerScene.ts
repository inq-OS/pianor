import { TRAINER_LIVES } from '../core/trainer/lives';
import { awaitedKeys, keyPlanOf, octavesOff, plannedKey } from '../core/piano/standIn';
import { keyName } from '../core/editor/key';
import type { WrongReason } from '../core/judge/types';
import { layoutForSettings } from '../core/layout/staffSettings';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { ShapeRound, shapeChart, type ShapeChoice } from '../core/trainer/shapeTrainer';
import { playedMark } from '../core/layout/playedMark';
import { noteLabel } from '../core/text/noteName';
import { roundResultLine } from '../core/trainer/trainerResult';
import { switcherChart } from '../core/trainer/scaleSwitcher';
import chordsJson from '../../content/trainer/chords.json';
import { nameChord } from '../core/trainer/chordNamer';
import { chordLabel, loadChordContent, type Chord } from '../core/trainer/chordTrainer';
import { displayText } from '../core/text/language';
import { t } from '../core/text/strings';
import { CANCELLED, openOverlay, startScene } from './scenes';
import { contextOf } from './context';
import { ExerciseLight } from './young/ExerciseLight';
import { RoundEvidence } from './trainerEvidence';
import { SessionKeeper } from './trainerSessionKeeper';
import { C } from './ui/pixel/palette';
import { heartRow, heartRowWidth } from './ui/pixel/hearts';
import { PixelScene, type MarkPart, type ToolbarItem } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { StaffView } from './ui/staff/StaffView';
import { watchKeyBash } from './practice/bashDoor';
import { markTipFor } from './markTip';
import { watchPianoShift } from './pianoShift';
import { PIANO_SHIFT } from '../core/piano/shiftWatch';
import { createQueue, drillItems, dueCount, ItemTally, nextInDrill, type DrillQueue, type PracticeRecord } from '../core/trainer/practiceRecord';
import { shapeItem, shapeOfItem } from '../core/trainer/trainerItems';
import { dayString } from '../io/teacher/teacherDesk';

/** The student's local day of an ISO time, as the drill's cards count days (ft_1_51). */
const dayOf = (iso: string): string => dayString(new Date(iso));

/** The line under the hearts: the switcher's key, or the round's result (a wrong key is shown on the staff, d312). */
/** A tip's plate stands between the hearts and the paper, clear of both, in the place of the key's name. */
const TIP_Y = 22;
const WORDS_Y = 26;
/** The staff starts under the hearts and the words, in art pixels, and fills the rest of the main area. */
const STAFF_TOP = 36;
/** A wrong key flashes the awaited notes this long (ms of wall time). */
const WRONG_FLASH_MS = 400;
/** After a round ends a key starts the next one, but not the key that ended it (ms of wall time). */
const AGAIN_PAUSE_MS = 1000;
/** The live chord name of the keys held (slice D): at the left, level with the words; a new level at the right. */
const HELD_X = 8;
const LEVEL_RIGHT = 8;
/** About half the width of the level's shield and number, to centre them. */
const LEVEL_HALF = 10;
const CHORDS = loadChordContent(chordsJson);

export interface ShapeTrainerData {
  /** The scale or triad to open at (core_26 rule 11); the one last chosen when left out. */
  readonly choice?: ShapeChoice;
}

/**
 * Play a scale or a chord (ft_1_29 slice A): a key, a shape (the scale up and down, or the triad) and a hand, drawn on the
 * staff and played in Wait mode. Three lives; a wrong key costs one, flashes the awaited note and puts the names on the
 * notes (ft_0_17.AC1); every right note's XP is saved at once, so a lost round keeps it. The rules are `core/trainer/
 * shapeTrainer.ts`; this scene draws the staff and the hearts and hands each key to the round. The key is chosen on the
 * circle of fifths; the shape and the hand are buttons on the toolbar. The shape button's third choice is the scale switcher
 * (slice C, `core/trainer/scaleSwitcher.ts`): a scale a bar, the key changing every bar, its name above the staff. The
 * chord the keys held make is named live at the left (slice D, `core/trainer/chordNamer.ts`).
 */
export class ShapeTrainerScene extends PixelScene {
  /** A screen of the application layer (d338): its words and icons sharp, Kiur, the frame and the prizes pixel. */
  protected override sharpText = true;
  protected override keyboardNavigation = false;

  private choice: ShapeChoice = { fifths: 0, mode: 'major', shape: 'scale', hand: 'RH' };
  /** The shapes played and how, for the player's practice record (ft_1_51 rule 1): a round is one ask of its shape. */
  private readonly asked = new ItemTally();
  /** The player's record and drill as last read; null before it is read. */
  private book: PracticeRecord | null = null;
  /** The scale drill being played (ft_1_51 rule 5): the shapes still to play; null outside a drill. */
  private drill: DrillQueue<string> | null = null;
  /** The round being played is the drill's: its end moves the drill on. */
  private drillRound = false;
  private drillPending = false;
  /** The scale switcher instead of the chosen shape (slice C). */
  private switcher = false;
  /** The switcher's key of every bar, as fifths; empty for a shape. */
  private barKeys: number[] = [];
  private roundCount = 0;
  protected override autoPlayHere = true;
  /** The round's answers, kept as evidence when it ends or is left (core_14.AC2). */
  private evidence: RoundEvidence | null = null;
  /** The visit as a session: kept when the student leaves, summed up for the summary screen (ft_0_10 reward signals). */
  private keeper!: SessionKeeper;
  private leaving = false;
  /** The chord the keys held make, named live at the left (ft_1_29 slice D); null when they make none. */
  private held: Chord | null = null;
  private round!: ShapeRound;
  /** A young player's key light (ft_1_61 rule 20). */
  private light!: ExerciseLight;
  private staff: StaffView | null = null;
  /** The last key was wrong: its reason, and the names stand on the notes; null until then. */
  private wrong: { reason: WrongReason; direction: 'higher' | 'lower' } | null = null;
  /** The wrong key on the staff beside the awaited note (d312), until the next right key. */
  private playedWrong: { midi: number; reason: WrongReason } | null = null;
  /** The one-time tip naming the mark just shown, until the next press (d312); null with none. */
  markTip: string | null = null;
  /** The level this round's XP took the player up to, shown until the next round; null when it stayed. */
  private level: readonly MarkPart[] | null = null;
  private overAtMs: number | null = null;
  private unsubscribe: (() => void) | null = null;
  private flashTimer: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super('shapeTrainer');
  }

  init(data?: ShapeTrainerData): void {
    if (!data?.choice) return;
    this.choice = data.choice;
    this.switcher = false;
  }

  override create(): void {
    this.leaving = false; // the scene object is kept between visits
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    this.keeper = new SessionKeeper(contextOf(this).profiles, 'shape', () => this.playNow());
    this.light = new ExerciseLight(this, { showWait: (fraction) => this.staff?.setWaitRing(fraction) });
    this.events.once('shutdown', () => {
      this.light.stop();
      contextOf(this).awaited?.(null);
      this.stopListening();
      this.evidence?.keep();
      this.settle();
      void this.keepAsked();
      this.keeper.finish();
    });
    this.book = null;
    this.drill = null;
    void this.readBook();
    // key bashing brings Kiur to the door here too (ft_1_15.AC8); the door is the way out
    watchKeyBash(this, contextOf(this).keyboard, () => this.leave());
    this.input.on('pointerdown', (_pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length === 0) this.againIfOver();
    });
    this.startRound();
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
    const { width, scale } = this.px;
    const { profiles } = contextOf(this);
    this.sky();
    const state = this.round.state();
    for (const heart of heartRow(this, width, state.lives, TRAINER_LIVES.shape)) this.root.add(heart);
    this.takeTop((width - heartRowWidth(TRAINER_LIVES.shape)) / 2, heartRowWidth(TRAINER_LIVES.shape));
    this.drawPot(this.drillRound ? null : this.round.worth);
    const play = this.round.play();
    // the keys awaited, for the power user's auto-player (ft_1_57.AC5)
    const chart = this.round.chart;
    const asked = state.outcome !== 'playing' || play.done ? null : { keys: play.awaiting.map((i) => chart.notes[i]!.midi), id: `${this.roundCount}:${play.stepIndex}` };
    const plan = keyPlanOf(chart);
    contextOf(this).awaited?.(awaitedKeys(asked, plan));
    this.light.ask(asked, (midi) => plannedKey(midi, plan));
    // after the round, its result in one line: the notes played right of the round's, and the XP (won or lost)
    if (state.outcome !== 'playing') this.label(0, WORDS_Y, roundResultLine({ unit: 'notes', right: state.right, total: this.round.chart.notes.length, xp: state.xp }), C.white).centerAt(width / 2);
    else if (this.markTip !== null) this.markTipAt(width / 2, TIP_Y, this.markTip);
    else if (this.switcher) {
      // the key of the bar the cursor is in: the name changes as the bar does (AC3)
      this.label(0, WORDS_Y, keyName(this.keyOnScreen(), 'major', profiles.noteNaming), C.white).centerAt(width / 2);
    }
    // a new level: its rank shield and number at the right (d312)
    if (this.level !== null) this.markLine(width - LEVEL_RIGHT - LEVEL_HALF, WORDS_Y, this.level, C.gold);

    const top = this.mainTop + STAFF_TOP * scale;
    const height = Math.max(1, (this.mainRows - STAFF_TOP - 4) * scale);
    const options = { viewport: { width: this.scale.width, height }, ...staffSpaceLimits(this.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming };
    const layout = layoutForSettings(this.round.chart, options, profiles.staffSettings);
    this.staff = new StaffView(this, layout, undefined, { noteNames: this.wrong !== null, fingers: false }, { x: 0, y: top }, []);
    this.staff.setPianoShift(PIANO_SHIFT.shift);
    this.staff.setStandIns(octavesOff(this.round.chart, plan), plan?.move !== 0);
    this.staff.applyProgress(play.noteProgress, play.awaiting);
    // the wrong key as practice shows it: its ghost beside the awaited note with its name and sharp or flat, an 8 for an octave off
    if (this.playedWrong) {
      const mark = playedMark(layout, this.round.chart, play.awaiting, this.playedWrong.midi);
      this.staff.setPlayed(mark, mark ? noteLabel(mark.spelling, profiles.noteNaming) : '', this.playedWrong.reason === 'wrong-octave');
    }
    if (this.held) this.label(HELD_X, WORDS_Y, chordLabel(this.held, profiles.noteNaming), C.white);
  }

  /** A new round of the current choice: three lives, no XP, the cursor on the first note. */
  private startRound(): void {
    this.wrong = null;
    this.playedWrong = null;
    this.overAtMs = null;
    this.stopListening();
    this.roundCount += 1;
    this.held = null;
    this.level = null;
    this.evidence?.keep();
    this.settle();
    void this.keepAsked();
    this.asked.hide();
    this.keeper.session.nextItem();
    // in a drill its head is played (ft_1_51 rule 5)
    const head = this.drill?.queue[0];
    const drilled = head === undefined ? null : shapeOfItem(head);
    this.drillRound = drilled !== null;
    if (drilled) {
      this.choice = drilled;
      this.switcher = false;
    }
    const { fifths, mode, shape, hand } = this.choice;
    const evidence = new RoundEvidence(contextOf(this).profiles, this.switcher ? { kind: 'switcher', hand } : { kind: 'shape', shape, mode, fifths, hand }, () => this.playNow());
    this.evidence = evidence;
    if (this.switcher) {
      const { chart, keys } = switcherChart(`${Date.now()}-${this.roundCount}`, this.choice.hand);
      // a round pays once, when it ends or is left: by the chart's difficulty (the estimator counts the keys' sharps and flats),
      // the tempo's evenness and what the student has shown of it before (ft_0_10 reward signals, ft_1_29.AC9)
      const item = `switcher:${this.choice.hand}`;
      this.round = new ShapeRound(chart, item, this.exercisePay());
      this.barKeys = keys;
      this.asked.show(item, this.playNow());
    } else {
      this.round = new ShapeRound(shapeChart(this.choice), shapeItem(this.choice), this.exercisePay());
      this.barKeys = [];
      this.asked.show(shapeItem(this.choice), this.playNow());
    }
    this.unsubscribe = contextOf(this).keyboard.onNote((event) => {
      // nothing is judged while the circle of fifths is open over the trainer
      if (!this.scene.isActive()) return;
      if (this.round.state().outcome !== 'playing') {
        // the round no longer follows the keys: the held chord's name goes with the first key after it
        if (this.held) {
          this.held = null;
          this.redraw();
        }
        if (event.kind === 'on' && event.velocity > 0) this.againIfOver();
        return;
      }
      const before = this.round.play();
      const lit = this.light.given;
      const result = this.round.press({ ...event, timeMs: this.playTime(event.timeMs) }, lit);
      const held = nameChord(CHORDS, this.round.play().heldKeys, { fifths: this.keyOnScreen() });
      const heldChanged = held?.name !== this.held?.name;
      this.held = held;
      if (result.verdict === 'ignored') {
        if (heldChanged) this.redraw();
        return;
      }
      // the 8 of a wrong octave is named in words the first time this player sees it (d312)
      this.markTip = result.verdict === 'wrong' && result.reason === 'wrong-octave' ? markTipFor(this, 'octave') : null;
      const { chart } = this.round, plan = keyPlanOf(chart), note = before.awaiting.length === 1 ? chart.notes[before.awaiting[0]!]!.midi : null;
      // the wrong keys of a line moved whole come moved back
      this.markTip = watchPianoShift(this, { source: event.source, midi: result.verdict === 'wrong' ? result.midi : event.midi, verdict: result.verdict, stepIndex: before.stepIndex, run: `shape${this.roundCount}` }, note, note !== null && plan?.move === 0 ? plannedKey(note, plan) : note) ?? this.markTip;
      if (result.verdict === 'wrong') {
        this.wrong = { reason: result.reason, direction: result.direction };
        this.playedWrong = { midi: result.midi, reason: result.reason };
        evidence.miss();
        this.asked.miss();
        this.keeper.session.miss();
      } else if (result.verdict === 'correct') {
        this.playedWrong = null;
        // a note whose key was lit was shown, not read
        evidence.right(lit ? false : undefined);
        if (lit) this.asked.miss();
        this.keeper.session.right(0, result.firstTry);
      }
      if (this.round.state().outcome !== 'playing') {
        this.overAtMs = this.playNow();
        evidence.keep();
        this.endOfShape();
        // the round pays now, for the notes played right, so a lost round keeps their XP
        this.level = this.settle() ?? this.level;
      }
      this.redraw();
      if (result.verdict === 'wrong') this.flash();
    });
    this.redraw();
  }

  /**
   * Pay the round once, whether it ended or is being left (`ShapeRound.settle`): its XP goes to the profile and the session.
   * Returns the rank or skill level the XP reached, null when it reached none or the round was already paid.
   */
  private settle(): readonly MarkPart[] | null {
    if (!this.round || this.round.settled) return null;
    const { profiles } = contextOf(this);
    const before = profiles.progress;
    const paid = this.round.settle();
    this.keeper.session.pay(paid);
    this.keeper.session.even(this.round.state().even);
    return this.risen(before);
  }

  /** The key on screen, as fifths: the switcher's bar the cursor is in, else the chosen key. The held chord is spelled in it. */
  private keyOnScreen(): number {
    if (!this.switcher) return this.choice.fifths;
    const bar = this.round.chart.notes[this.round.play().awaiting[0] ?? 0]?.bar ?? 0;
    return this.barKeys[bar] ?? this.choice.fifths;
  }

  /** The awaited notes flash red for a moment after a wrong key. */
  private flash(): void {
    this.flashTimer?.remove();
    this.staff?.flashWrong(this.round.play().awaiting);
    this.flashTimer = this.time.delayedCall(WRONG_FLASH_MS, () => this.staff?.flashWrong(null));
  }

  /**
   * The round is over: its shape into the record (ft_1_51 rule 1); in a drill, played with no wrong key it leaves the drill,
   * else it comes back a few shapes later, and an empty drill ends (rule 5).
   */
  private endOfShape(): void {
    if (this.round.state().outcome === 'won') this.asked.right(this.playNow());
    const drill = this.drillRound;
    if (this.drill && this.drillRound) {
      this.drill = nextInDrill(this.drill, this.round.clean);
      if (this.drill.queue.length === 0) this.drill = null;
    }
    void this.keepAsked(drill);
  }

  private hasDrill(): boolean {
    return this.book !== null && drillItems(this.book, 'shape').length > 0;
  }

  /** The player's record and drill, read again: the drill's button and its count follow it. */
  private readBook(): Promise<void> {
    return contextOf(this).profiles.practiceRecordOf().then((book) => {
      if (!this.scene.isActive()) return;
      this.book = book;
      this.redraw();
    });
  }

  /** The shapes played so far into the player's practice record, a drill's as its cards' reviews (ft_1_51 rules 1, 4). */
  private keepAsked(drill = this.drillRound): Promise<void> {
    const answers = this.asked.take();
    if (answers.length === 0) return Promise.resolve();
    return contextOf(this).profiles.keepAnswers(answers, drill).then(() => this.readBook());
  }

  /** A new scale drill (ft_1_51 rule 5): the due cards, then the weakest, each a round of its own. */
  private startDrill(): void {
    if (this.drillPending) return;
    this.drillPending = true;
    void this.keepAsked().then(() => this.readBook()).finally(() => {
      this.drillPending = false;
    }).then(() => {
      if (!this.scene.isActive() || !this.book) return;
      const queue = createQueue(this.book, 'shape', new Date().toISOString(), dayOf);
      if (queue.queue.length === 0) return;
      this.drill = queue;
      this.startRound();
    });
  }

  /** A key or a click after the round starts a new one, once the pause is over. */
  private againIfOver(): void {
    if (this.overAtMs !== null && this.playNow() - this.overAtMs >= AGAIN_PAUSE_MS) this.startRound();
  }

  /** Change the choice and start over with it. */
  private choose(change: Partial<ShapeChoice>, switcher = this.switcher): void {
    // a choice of the student's own ends the drill
    this.drill = null;
    this.choice = { ...this.choice, ...change };
    this.switcher = switcher;
    this.startRound();
  }

  /** The circle of fifths, opened to choose: the key taken there is the next round's. */
  private chooseKey(): void {
    void openOverlay(this, 'circle', { key: { fifths: this.choice.fifths, mode: this.choice.mode }, choose: true }).then((key) => {
      if (key !== 'closed' && key !== CANCELLED) this.choose({ fifths: key.fifths, mode: key.mode });
      else this.redraw();
    });
  }

  /** The key (on the circle of fifths), the shape and the hand, each a new round; after a round, the loop starts another. */
  protected override toolbarItems(): ToolbarItem[] {
    const { choice } = this;
    // the shape button goes scale, triad, switcher and round again; the switcher picks its own keys, so it has no key button
    const shapeLabel = this.switcher ? 'shapes.switcher' : choice.shape === 'scale' ? 'shapes.scale' : 'shapes.triad';
    const nextShape = () => (this.switcher ? this.choose({ shape: 'scale' }, false) : choice.shape === 'scale' ? this.choose({ shape: 'triad' }) : this.choose({}, true));
    const items: ToolbarItem[] = [
      ...(this.switcher ? [] : [{ label: displayText(keyName(choice.fifths, choice.mode, contextOf(this).profiles.noteNaming)), tooltip: t('shapes.keyTip'), onClick: () => this.chooseKey() }]),
      { label: displayText(t(shapeLabel)), tooltip: t('shapes.shapeTip'), onClick: nextShape },
      // the hand's picture before its word, so the button reads as a hand
      { label: displayText(t(choice.hand === 'RH' ? 'shapes.rh' : 'shapes.lh')), value: displayText(t(choice.hand === 'RH' ? 'shapes.rh' : 'shapes.lh')), icon: choice.hand === 'RH' ? TOOL_ICONS.handRight : TOOL_ICONS.handLeft, tooltip: t('shapes.handTip'), onClick: () => this.choose({ hand: choice.hand === 'RH' ? 'LH' : 'RH' }) },
    ];
    // the scale drill, with the cards due today (the ones left while it runs), once the drill holds a shape (ft_1_51 rule 5)
    if (this.hasDrill()) {
      items.push({
        label: t('theory.drill'), value: String(this.drill ? this.drill.queue.length : dueCount(this.book!, 'shape', new Date().toISOString(), dayOf)), icon: TOOL_ICONS.drill,
        tooltip: t('shapes.drillTip'), active: this.drill !== null, onClick: () => this.startDrill(),
      });
    }
    if (this.round.state().outcome !== 'playing') items.push({ label: displayText(t('theory.again')), icon: TOOL_ICONS.repeat, iconOnly: true, tooltip: t('theory.again'), main: true, onClick: () => this.startRound() });
    return items;
  }

  /** With the band (ft_1_20): every choice and Again are actions, each starts a round. */
  protected override bandActions(): ToolbarItem[] {
    return this.toolbarItems();
  }

  private stopListening(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  /** Leave for the room: the round is paid, the session is kept and, when it was one, its summary is read first (ft_0_10 reward signals). */
  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.stopListening();
    this.evidence?.keep();
    this.settle();
    const summary = this.keeper.finish();
    if (summary) void openOverlay(this, 'trainerSummary', { summary }).then(() => startScene(this, 'profile'));
    else startScene(this, 'profile');
  }
}
