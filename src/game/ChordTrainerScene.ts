import { TRAINER_LIVES } from '../core/trainer/lives';
import chordsJson from '../../content/trainer/chords.json';
import { keyFor } from '../core/piano/standIn';
import { ChordRound, chordLabel, chordWorth, itemOfChord, loadChordContent, wrongKeySpelling, type ChordPair, type ChordTransition } from '../core/trainer/chordTrainer';
import { AskByNeed } from '../core/trainer/askByNeed';
import { QUICK_MS } from '../core/progression/exercisePay';
import { createQueue, drillItems, dueCount, ItemTally, type PracticeRecord } from '../core/trainer/practiceRecord';
import { dayString } from '../io/teacher/teacherDesk';
import { roundResultLine } from '../core/trainer/trainerResult';
import { displayText } from '../core/text/language';
import { noteLabel, type NoteNaming } from '../core/text/noteName';
import { notInMark } from '../core/text/marks';
import { t } from '../core/text/strings';
import { contextOf } from './context';
import { drawWaitRing } from './ui/young/colourDraw';
import { ExerciseLight } from './young/ExerciseLight';
import { RoundEvidence } from './trainerEvidence';
import { SessionKeeper } from './trainerSessionKeeper';
import { C, PALETTE } from './ui/pixel/palette';
import { motionAllowed } from './motion';
import { heartRow, heartRowWidth } from './ui/pixel/hearts';
import { PixelScene, type MarkPart, type ToolbarItem } from './ui/pixel/PixelScene';
import type { SceneText } from './ui/pixel/SharpText';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { openOverlay, startScene } from './scenes';
import { watchKeyBash } from './practice/bashDoor';
import { StaffView } from './ui/staff/StaffView';
import { noteTrainerLayout } from '../core/trainer/staffFrame';
import { staffSpaceLimits } from '../core/layout/canvasSize';

/** The chord's name: big, in the middle of the main area (art pixels: its top, and how many times the font size). */
const NAME_Y = 40;
const NAME_ZOOM = 5;
/** The ring of the key light's wait: its radius, and from its middle to the chord's name. */
const RING = { r: 8, gap: 15 } as const;
/** A pair's two names and the arrow between them are a size smaller, to fit side by side. */
const PAIR_ZOOM = 4;
/** The words under the hearts: the wrong note named, or how many chords were played. */
const WORDS_Y = 26;
/** After the round, its result under the chord's name, and a new level under that (art pixels). */
const RESULT_Y = NAME_Y + 7 * NAME_ZOOM + 8;
const LEVEL_Y = RESULT_Y + 12;
/** The faint timer bar under a pair, below where a new level shows, and its height (art pixels). */
const BAR_Y = RESULT_Y + 14;
const BAR_H = 3;
/** After the last life a key starts a new round, but not the key that lost it (ms of wall time). */
const AGAIN_PAUSE_MS = 1000;

/** The staff note's range (ft_1_29.AC6): middle C up to the B above, on the treble staff. */
const STAFF_RANGE = { low: 60, high: 71 };
/** The staff under the chord's name, to the main area's foot less this (art pixels). */
const STAFF_FOOT = 4;

const content = loadChordContent(chordsJson);

/** The student's local day of an ISO time, as the drill's cards count days (ft_1_51). */
const dayOf = (iso: string): string => dayString(new Date(iso));

/** How wide the drill's count at the top centre is (art pixels): the auto-player's hand stands right of it. */
const DRILL_MARK_WIDTH = 30;

export interface ChordTrainerData {
  /** The step to open at, by its place in the content (core_26 rule 11); the one last played when left out. */
  readonly step?: number;
  /** The chords to ask every other time on that step, by their items. */
  readonly wanted?: readonly string[];
}

/**
 * Chord from its name (ft_1_29 slice B): the name stands large, and the student plays the chord, any inversion, any octave,
 * all its notes held together. A key outside the chord costs one of three lives and is named; every right chord's XP is saved
 * at once. The rules are `core/trainer/chordTrainer.ts`, the chords and steps `content/trainer/chords.json`; this scene draws
 * the name and the hearts and hands each key to the round.
 */
export class ChordTrainerScene extends PixelScene {
  /** A screen of the application layer (d338): its words and icons sharp, Kiur, the frame and the prizes pixel. */
  protected override sharpText = true;
  protected override keyboardNavigation = false;

  private stepIndex = 0;
  /** The chords the piece in hand asks (core_26 rule 11), on the step the trainer was opened at. */
  private wanted: readonly string[] = [];
  private wantedOn = 0;
  private round!: ChordRound;
  private roundCount = 0;
  /** A young player's key light (ft_1_61 rule 20), and the ring that fills while it waits, left of the chord's name. */
  private light!: ExerciseLight;
  private ring: { readonly g: Phaser.GameObjects.Graphics; readonly x: number; readonly y: number; shown: number } | null = null;
  protected override autoPlayHere = true;
  /** The round's answers, kept as evidence when it ends or is left (core_14.AC2). */
  private evidence: RoundEvidence | null = null;
  /** The visit as a session: kept when the student leaves, summed up for the summary screen (ft_0_10 reward signals). */
  private keeper!: SessionKeeper;
  private leaving = false;
  /** The last key outside the chord, named under the hearts; null after a right chord. */
  private wrong: number | null = null;
  /** The key not in the chord as its chip shows it ("C#✗"), for tests; null with none. */
  notInShown: string | null = null;
  /** The faint bar under a pair's names (its state and how full it is, 0 to 1), for tests; null with none. */
  timerBar: { state: 'idle' | 'running' | 'in' | 'late'; fraction: number } | null = null;
  /** When the first chord of the pair was completed (`playNow`), the start of the bar's run; null before it. */
  private barStartedAt: number | null = null;
  private overAtMs: number | null = null;
  /** The level this round's XP took the player up to, shown until the next round; null when it stayed. */
  private level: readonly MarkPart[] | null = null;
  private unsubscribe: (() => void) | null = null;
  private staff: StaffView | null = null;
  /** The chords asked and how they were played, for the player's practice record (ft_1_51 rule 1). */
  private readonly chords = new ItemTally();
  /** The player's record and drill as last read; null before it is read. */
  private book: PracticeRecord | null = null;
  /** What this visit asks next, by the student's need (ft_1_29.AC12). */
  private needs = new AskByNeed('chord', QUICK_MS.chord);
  /** A drill being made: a second press while the last round's answers are written makes none. */
  private drillPending = false;

  constructor() {
    super('chordTrainer');
  }

  init(data?: ChordTrainerData): void {
    if (data?.step !== undefined) this.stepIndex = data.step;
    this.wanted = data?.wanted ?? [];
    this.wantedOn = this.stepIndex;
  }

  override create(): void {
    this.leaving = false; // the scene object is kept between visits
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    this.keeper = new SessionKeeper(contextOf(this).profiles, 'chord', () => this.playNow());
    this.light = new ExerciseLight(this, { showWait: (fraction) => this.showWait(fraction) });
    this.events.once('shutdown', () => {
      this.light.stop();
      contextOf(this).awaited?.(null);
      this.stopListening();
      this.evidence?.keep();
      void this.keepChords();
      this.keeper.finish();
    });
    this.book = null;
    this.needs = new AskByNeed('chord', QUICK_MS.chord);
    void this.readBook();
    // key bashing brings Kiur to the door here too (ft_1_15.AC8); the door is the way out
    watchKeyBash(this, contextOf(this).keyboard, () => this.leave());
    this.input.on('pointerdown', (_pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length === 0) this.againIfOver();
    });
    this.startRound(this.stepIndex);
    super.create();
  }

  protected override back(): void {
    this.leave();
  }

  protected override clear(): void {
    this.staff?.destroy();
    this.staff = null;
    this.ring = null;
  }

  protected draw(): void {
    const { width } = this.px;
    const naming = contextOf(this).profiles.noteNaming;
    this.sky();
    const state = this.round.state();
    // the chord awaited, for the power user's auto-player (ft_1_57.AC5)
    const asked = state.over ? null : { keys: this.round.awaitedKeys(), id: `${this.roundCount}:${state.solved}:${this.round.target().name}` };
    contextOf(this).awaited?.(asked);
    // any octave of a letter is right, so on a short piano a key past its end lights on one it has
    this.light.ask(asked, keyFor);
    // a drill has no lives: the chords still to play stand where the hearts are (ft_1_51 rule 5)
    const left = this.round.drillLeft();
    if (left === null) {
      for (const heart of heartRow(this, width, state.lives, TRAINER_LIVES.chord)) this.root.add(heart);
      this.takeTop((width - heartRowWidth(TRAINER_LIVES.chord)) / 2, heartRowWidth(TRAINER_LIVES.chord));
    } else {
      this.markLine(width / 2, 8, [TOOL_ICONS.drill, String(left)], C.white);
      this.takeTop((width - DRILL_MARK_WIDTH) / 2, DRILL_MARK_WIDTH);
    }
    this.drawPot(left === null ? chordWorth(content, this.stepIndex) : null);
    this.notInShown = null;
    if (this.wrong === null && state.solved > 0) this.markLine(width / 2, WORDS_Y, [TOOL_ICONS.triad, String(state.solved)]);
    const pair = this.round.pair();
    const name = this.label(0, NAME_Y, chordLabel(this.round.target(), naming), state.over ? C.lock : C.white, { shadow: false });
    name.setScale(NAME_ZOOM);
    name.x = Math.floor(width / 2 - name.displayWidth / 2);
    if (pair) this.drawPair(name, pair, state.over, naming);
    const ring = this.add.graphics();
    this.root.add(ring);
    this.ring = { g: ring, x: name.x - RING.gap, y: NAME_Y + Math.round(3.5 * NAME_ZOOM), shown: -1 };
    if (this.wrong !== null) {
      // the wrong key spelled on the side of the chord's key: with flats for F or c
      const chord = this.round.target();
      const note = noteLabel(wrongKeySpelling(chord, this.wrong), naming).replace(/(?<=.)b/, '♭');
      // the key played, crossed, on a chip right beside the chord's name (d312)
      this.notInShown = notInMark(note);
      const chip = this.markChipSize(this.notInShown);
      const left = Math.min(width - chip.width - 2, name.x + name.displayWidth + 6);
      this.markChip(left + chip.width / 2, Math.round(NAME_Y + (7 * NAME_ZOOM - chip.height) / 2), this.notInShown);
    }
    this.timerBar = null;
    if (pair && !state.over) this.drawTimerBar(width / 2, BAR_Y, pair, state.transition);
    if (!state.over) this.drawStaffNote();
    if (state.over) this.markLine(width / 2, RESULT_Y, [TOOL_ICONS.triad, roundResultLine({ unit: 'chords', right: state.solved, xp: state.xp })]);
    // a new level: its rank shield and number (d312)
    if (this.level !== null) this.markLine(width / 2, state.over ? LEVEL_Y : RESULT_Y, this.level, C.gold);
  }

  /** The ring by the chord to play now fills while its light waits; null takes it away. */
  private showWait(fraction: number | null): void {
    const { ring } = this;
    const shown = fraction === null ? -1 : Math.round(fraction * 48);
    if (!ring || ring.shown === shown) return;
    ring.shown = shown;
    ring.g.clear();
    if (shown >= 0) drawWaitRing(ring.g, ring.x, ring.y, RING.r, shown / 48);
  }

  /**
   * A pair (ft_1_29.AC11): the first chord, an arrow and the second side by side at the chord name's size; the one to play
   * now is white, the other dim (gold stays for a change made in time). `name` (the current chord's text) is moved into its place.
   */
  private drawPair(name: SceneText, pair: ChordPair, over: boolean, naming: NoteNaming): void {
    const { width } = this.px;
    const first = pair.phase === 0 ? name : this.label(0, NAME_Y, chordLabel(pair.first, naming), C.dim, { shadow: false });
    const second = pair.phase === 1 ? name : this.label(0, NAME_Y, chordLabel(pair.second, naming), over ? C.lock : C.dim, { shadow: false });
    const arrow = this.label(0, NAME_Y, '→', C.dim, { shadow: false });
    const parts = [first, arrow, second];
    for (const text of parts) text.setScale(PAIR_ZOOM);
    const gap = 5 * PAIR_ZOOM;
    const total = parts.reduce((sum, text) => sum + text.displayWidth, 0) + gap * (parts.length - 1);
    let x = Math.floor(width / 2 - total / 2);
    for (const text of parts) {
      text.x = x;
      x += text.displayWidth + gap;
    }
  }

  /**
   * The time of a change, under a pair (ft_1_29.AC11), as a faint bar and no number: the empty track is the time the step
   * allows; once the first chord is complete the bar fills from the left at the clock's pace, so its end is the limit.
   * After the pair it stays at the time the change took, gold with a tick and the bonus when it was in time, white and full
   * when it was late, until the next pair's first chord is complete.
   */
  private drawTimerBar(cx: number, y: number, pair: ChordPair, last: ChordTransition | null): void {
    const w = Math.min(this.px.width * 0.4, 120);
    const left = Math.round(cx - w / 2);
    const track = this.add.rectangle(left, y, w, BAR_H, PALETTE[C.dim], 0.25).setOrigin(0, 0);
    const fill = this.add.rectangle(left, y, 0, BAR_H, PALETTE[C.white], 0.5).setOrigin(0, 0);
    this.root.add([track, fill]);
    const show = (fraction: number, state: 'idle' | 'running' | 'in' | 'late'): void => {
      const f = Math.min(1, Math.max(0, fraction));
      fill.width = Math.round(w * f);
      this.timerBar = { state, fraction: f };
    };
    if (pair.phase === 1 && this.barStartedAt !== null) {
      const started = this.barStartedAt;
      const run = (): void => show((this.playNow() - started) / pair.limitMs, 'running');
      run();
      if (motionAllowed()) this.animators.push(run);
      return;
    }
    if (!last) return show(0, 'idle');
    show(last.ms / pair.limitMs, last.inTime ? 'in' : 'late');
    if (last.inTime) {
      fill.setFillStyle(PALETTE[C.gold], 0.6);
      this.markLine(cx, y + BAR_H + 3, ['✓', ...(last.bonus > 0 ? [`+${last.bonus}`] : [])], C.gold);
    }
  }

  /**
   * The chord's note on the staff (ft_1_29.AC6), under its name: a whole note on the treble staff, read as the note trainer's
   * is, whose key must be among the chord's. None on a step without one, and none once the round is over (its result stands there).
   */
  private drawStaffNote(): void {
    const note = this.round.staffNote();
    if (!note) return;
    const { profiles } = contextOf(this);
    const { scale } = this.px;
    const topRow = RESULT_Y - 4;
    const top = this.mainTop + topRow * scale;
    const height = Math.max(1, (this.mainRows - topRow - STAFF_FOOT) * scale);
    const options = { viewport: { width: this.scale.width, height }, ...staffSpaceLimits(this.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming };
    const layout = noteTrainerLayout(note.midi, [STAFF_RANGE], 0, options, { ...profiles.staffSettings, lines: 1 }, note.spelling);
    this.staff = new StaffView(this, layout, undefined, { noteNames: false, fingers: false }, { x: 0, y: top }, []);
    this.staff.setStandIns([(keyFor(note.midi) - note.midi) / 12]);
  }

  /**
   * A new round on step `index`: three lives, no XP and a fresh seed. With `drill`, the chord drill's queue instead (ft_1_51
   * rule 5); the step stays the one to go back to.
   */
  private startRound(index: number, drill: string[] | null = null): void {
    this.stepIndex = index;
    this.roundCount += 1;
    this.wrong = null;
    this.overAtMs = null;
    this.level = null;
    this.barStartedAt = null;
    this.stopListening();
    this.evidence?.keep();
    void this.keepChords();
    this.keeper.session.nextItem();
    // a right chord is paid by its notes and what the student has shown of it (a pair's quick change also), and saved at once (ft_0_10 reward signals)
    const seed = `${Date.now()}-${this.roundCount}`;
    const waited = () => this.chords.waited(this.playNow());
    const pay = this.needs.hears(this.exercisePay(waited), waited);
    this.round = drill ? new ChordRound(content, { queue: drill, returns: {} }, seed, pay) : new ChordRound(content, index, seed, pay, index === this.wantedOn ? this.wanted : [], this.needs);
    this.chords.show(itemOfChord(content, this.round.target()), this.playNow());
    // a drill's answers are its cards' reviews; a step's round is the step's evidence (core_14.AC2)
    const evidence = drill ? null : new RoundEvidence(contextOf(this).profiles, { kind: 'chords', step: content.steps[index]!.id }, () => this.playNow());
    this.evidence = evidence;
    this.unsubscribe = contextOf(this).keyboard.onNote((event) => {
      if (!this.scene.isActive()) return;
      if (this.round.state().over) {
        if (event.kind === 'on' && event.velocity > 0) this.againIfOver();
        return;
      }
      const before = contextOf(this).profiles.progress;
      const xpBefore = this.round.state().xp;
      const lit = this.light.given;
      if (lit) this.round.giveKeys();
      const result = this.round.press({ ...event, timeMs: this.playTime(event.timeMs) });
      if (result.verdict === 'wrong') {
        this.wrong = result.midi;
        evidence?.miss();
        this.chords.miss();
        this.keeper.session.miss();
        if (this.round.state().over) {
          this.overAtMs = this.playNow();
          evidence?.keep();
        }
      } else if (result.verdict === 'correct') {
        this.wrong = null;
        // the first chord of a pair starts the bar's clock; the second ends it (the round's own clock is the keys')
        this.barStartedAt = this.round.pair()?.phase === 1 ? this.playNow() : null;
        // a chord whose keys were lit was shown, not known
        evidence?.right(lit ? false : undefined);
        if (lit) this.chords.miss();
        this.chords.right(this.playNow());
        if (this.round.state().over) {
          // a drill played through: its answers kept, so the cards' count is right for Again
          this.overAtMs = this.playNow();
          void this.keepChords();
        } else this.chords.show(itemOfChord(content, this.round.target()), this.playNow());
        this.keeper.session.right(this.round.state().xp - xpBefore, lit ? false : undefined);
        // the round's pay saved the XP of a right chord at once, so a lost round cannot take it away
        this.level = this.risen(before) ?? this.level;
      } else {
        return;
      }
      this.redraw();
    });
    this.redraw();
  }

  private againIfOver(): void {
    if (this.overAtMs !== null && this.playNow() - this.overAtMs >= AGAIN_PAUSE_MS) this.again();
  }

  /** The round is the chord drill's (ft_1_51 rule 5), not a step's. */
  private get drilling(): boolean {
    return (this.round?.drillLeft() ?? null) !== null;
  }

  private hasDrill(): boolean {
    return this.book !== null && drillItems(this.book, 'chord').length > 0;
  }

  /** After the round: the same kind again, a drill or the step. */
  private again(): void {
    if (this.drilling) this.startDrill();
    else this.startRound(this.stepIndex);
  }

  /** The player's record and drill, read again (after a round's answers were kept): the drill's button and its count follow it. */
  private readBook(): Promise<void> {
    return contextOf(this).profiles.practiceRecordOf().then((book) => {
      if (!this.scene.isActive()) return;
      this.book = book;
      this.needs.start(book);
      this.redraw();
    });
  }

  /**
   * The round's chords so far into the player's practice record (ft_1_51 rule 1), a drill's as its cards' reviews (rule 4);
   * the record is read again once they are written. Resolves then.
   */
  private keepChords(): Promise<void> {
    const answers = this.chords.take();
    if (answers.length === 0) return Promise.resolve();
    return contextOf(this).profiles.keepAnswers(answers, this.drilling).then(() => this.readBook());
  }

  /**
   * A new chord drill (ft_1_51 rule 5): the due cards, then the weakest. The last round's answers are written and the record
   * read first, so a card just played is not asked again as if still due.
   */
  private startDrill(): void {
    if (this.drillPending) return;
    this.drillPending = true;
    void this.keepChords().then(() => {
      this.drillPending = false;
      if (!this.scene.isActive() || !this.book) return;
      const queue = createQueue(this.book, 'chord', new Date().toISOString(), dayOf).queue;
      if (queue.length > 0) this.startRound(this.stepIndex, [...queue]);
    });
  }

  /** The step, named (cycling through the content's steps, each press a new round) and, after the last life, the loop. */
  protected override toolbarItems(): ToolbarItem[] {
    const items: ToolbarItem[] = [
      // the stairs and the step's name, as every trainer's step reads (the note and ear trainers' stairs and number)
      // in a drill the step button goes back to the step it left, unchanged (ft_1_51 rule 5)
      { label: displayText(t(content.steps[this.stepIndex]!.nameKey)), value: displayText(t(content.steps[this.stepIndex]!.nameKey)), icon: TOOL_ICONS.steps, tooltip: t('chords.stepTip'), active: !this.drilling && this.hasDrill(), onClick: () => this.startRound(this.drilling ? this.stepIndex : (this.stepIndex + 1) % content.steps.length) },
    ];
    // the chord drill, with the cards due today, once the drill holds a chord (ft_1_51 rule 5)
    if (this.hasDrill()) items.push({ label: t('theory.drill'), value: String(dueCount(this.book!, 'chord', new Date().toISOString(), dayOf)), icon: TOOL_ICONS.drill, tooltip: t('chords.drillTip'), active: this.drilling, onClick: () => this.startDrill() });
    if (this.round.state().over) items.push({ label: displayText(t('theory.again')), icon: TOOL_ICONS.repeat, iconOnly: true, tooltip: t('theory.again'), main: true, goesOn: true, onClick: () => this.again() });
    return items;
  }

  protected override bandActions(): ToolbarItem[] {
    return this.toolbarItems();
  }

  private stopListening(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  /** Leave for the room: the session is kept and, when it was one, its summary is read first (ft_0_10 reward signals). */
  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.stopListening();
    this.evidence?.keep();
    void this.keepChords();
    const summary = this.keeper.finish();
    if (summary) void openOverlay(this, 'trainerSummary', { summary }).then(() => startScene(this, 'profile'));
    else startScene(this, 'profile');
  }
}
