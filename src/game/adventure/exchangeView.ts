import type Phaser from 'phaser';
import { PLAYBACK_VELOCITY, playbackNotes, type Chart } from '../../core/chart';
import { playsPlainly, type Plays } from '../../core/voices/playing';
import type { DotState } from '../../core/exchange/concept';
import { answer, leave, startExchange, tokenNow, type ExchangeRules, type ExchangeState } from '../../core/exchange/answer';
import { answerWorth, type TurnCharts } from '../../core/exchange/exchangePlay';
import { characterEnds, choiceOf, moveDue, openAnswers, studentFirst, type Move, type MoveTurn } from '../../core/exchange/moves';
import type { ExchangeWarmUp } from '../../core/exchange/warmUp';
import { showEndable, showSteps, type ShowOnset, type ShowStep } from '../../core/exchange/show';
import { isEcho } from '../../core/exchange/trial';
import { buildSteps, type JudgeEvent, type NoteJudged, type NoteProgress, type PlayState } from '../../core/judge';
import { againButton, conceptPlate, exchangeStrip, madeMark, tallyRings, turnBlocks } from '../../core/layout/exchangeStrip';
import { playedMark } from '../../core/layout/playedMark';
import { awaitedStep, type AwaitedStep } from '../../core/autoplay';
import { keyPlanOf, plannedKey } from '../../core/piano/standIn';
import type { Rect } from '../../core/layout/rect';
import type { StaffLayout } from '../../core/layout/staffTypes';
import { rightMark } from '../../core/text/marks';
import { noteLabel } from '../../core/text/noteName';
import { contextOf } from '../context';
import { exampleRate } from '../exampleSpeed';
import { motionAllowed } from '../motion';
import { markStandIns, phraseMark, tellAwaited } from './awaitedKeys';
import { barReader, notesReadInto } from '../practice/notesRead';
import type { ExerciseLight } from '../young/ExerciseLight';
import { PracticeController } from '../practice/PracticeController';
import { ChartPlayer } from '../preview/ChartPlayer';
import { exchangeToken } from '../ui/pixel/errandArt';
import { hexCss } from '../ui/pixel/palette';
import { markChipBitmap } from '../ui/pixel/markChip';
import { PixelImage } from '../ui/pixel/PixelObjects';
import { SharpImage } from '../ui/sharp/SharpImage';
import { sharpIcon } from '../ui/sharp/sharpIcons';
import { STAFF_FONT } from '../ui/staff/staffFont';
import { TREBLE_CLEF_STROKE } from '../ui/staff/glyphs';
import { DEFAULT_THEME, type StaffView } from '../ui/staff/StaffView';
import { overlayCatcher } from './overlayExit';
import type { TalkPlace } from './talkView';
import type { SceneDevices } from './sceneDevices';

/** How long the count after an answer stays before the next question, and the pause after the visitor's playing. */
const FACT_MS = 2000;
const AFTER_QUESTION_MS = 500;
/** How long the finished tally stays before the view ends by itself. */
const END_MS = 3000;
/** Kiur's showing (ft_1_21.AC27): one step (a key, or a wrong key) this long. */
const SHOW_STEP_MS = 700;
/** How often the box follows the note the visitor plays. */
const FOLLOW_MS = 40;
/** The leaf's hop over the changed note: how high in staff spaces, and how long one way. */
const LEAF_HOP = 0.8;
const LEAF_HOP_MS = 160;
/**
 * The visitor's ink (program-concepts section 3): never green, red, orange or blue, which mean right, wrong, off the
 * beat (d384) and the student. AX-3 provisional: violet for a visitor with no ink of its own, and its box a pale violet.
 */
export const VISITOR_INK = 0x7b3fc4;
export const VISITOR_BOX = 0xe8def5;
/** The student's answer: the cursor's blue. */
export const STUDENT_INK = DEFAULT_THEME.cursor;
/** The line of the open heads and stems of a concept's mark. */
const MARK_LINE = 3;
/** The concept's plate (ft_1_52 rule 8): a level not reached yet, and the oak leaf's brown with its rib. */
const LEVEL_AHEAD = 0xa8966f;
const OAK_LEAF = { blade: 0x96702a, rib: 0x5e4216 };

/** The answer not played: how far it fades under the parchment's colour, and the cross of a wrong choice. AX-3 provisional. */
const PASSED = { paper: 0xf6e7bd, alpha: 0.75, cross: 0xc0392b, crossWidth: 8 } as const;
/** The strip's blocks: the one playing filled, one played faint, one to come outlined (`TurnBlock`). */
const BLOCK_LOOK = { now: 1, done: 0.35, line: 3, dark: 0x2c1d10 } as const;
/** The again button: the student's blue in a light rim, clear of any picture and unlike the gold tokens. */
const AGAIN = { fill: STUDENT_INK, rim: 0xfdf6e3, rimWidth: 8 } as const;
/** A dark note (the move `ahead`) lights again after this long with no key, so nobody is stuck. `AX-3 provisional:` */
const RELIGHT_MS = 5000;

/** A staff the scene made for a chart: the view, its layout and the screen rectangle of its parchment (the exchange's strip over the staff included). */
export interface ExchangeStaff {
  readonly view: StaffView;
  readonly layout: StaffLayout;
  readonly area: Rect;
}

export interface ExchangeHandlers {
  /** The visitor plays (true) or listens (false): its figure shows its state. */
  playing(on: boolean): void;
  /** The view is over: won, lost or left; the scene keeps what was played. `again`: the student asks for another one at once. */
  ended(state: ExchangeState, again: boolean): void;
  /** Lost: its result stands until a press, so what was played is kept now (ft_1_21.AC28). */
  lost?(state: ExchangeState): void;
  /** An answer was played to its end: its judge events, kept as practice (ft_1_21.AC29). */
  answered?(events: readonly JudgeEvent[], turn: TurnCharts): void;
  /** The warm-up's echo was played to its end or left midway (ft_1_52 rule 4): practice, with its notes right first try. */
  warmedUp?(events: readonly JudgeEvent[], turn: TurnCharts, firstTry: number): void;
  /** Kiur's showing of the exchange, or of the character's `move`, was played to its end (ft_1_21.AC27): the scene marks it shown, so it does not come again. */
  shown?(move?: Move): void;
}

export interface ExchangeQuestion {
  readonly pair: string;
  readonly turn: TurnCharts;
  /** Made for the student (ft_1_52 rule 2): at their level on the character's ladder, or at the next one. */
  readonly made?: 'level' | 'next';
}

/** The visitor's own move (ft_1_21.AC37). */
export interface ExchangeMove {
  /** The pair as the move asks it, or null when it cannot. */
  readonly turnOf: (pair: string) => MoveTurn | null;
  /** Kiur has shown it to the student. */
  readonly shown: boolean;
}

/** The concept a character stands for as the exchange shows it (ft_1_52 rule 8). */
export interface ExchangeConcept {
  readonly ladder: string;
  /** The student's level on the ladder now: read at every drawing, so a level risen in the exchange shows at once. */
  level(): number;
  /** The dots after it (`conceptDots`), now. */
  dots(): readonly DotState[];
}

/**
 * The exchange drawn over a scene (ft_1_21.AC26 on `core/exchange/answer.ts`, the look of program-concepts section 3): the
 * staff holds a pair, the question in the visitor's ink and the answer's bars empty; the visitor plays the question, a box of
 * its ink on the note it plays; then the answer shows in blue and the student reads and plays it in Wait mode (Learn's judge:
 * the cursor waits on the right key, a wrong key shows faint red with its name). A token stands over the cursor: whole,
 * cracked at the first wrong key, gone to the visitor at the second; the answer is always played to its end. The tally in
 * the strip over the staff, where it covers no note: three rings of the visitor's, then three of the student's, a won token a coin in its ring. After
 * each answer the count of notes right first try (`3/5`), never a sentence (d312). Esc or the corner Back leaves, with what
 * was played kept. A concept character's exchange also shows its level and marks the made questions (ft_1_52 rule 8), and
 * starts the day with a warm-up (rule 4): a pair in the visitor's ink as written, then with the changed note under the oak
 * leaf, then its half with the change in blue for the student to echo, with no token over the cursor. After an answer with no
 * wrong key a character with a move of its own asks the next question by it (ft_1_21.AC37, `core/exchange/moves.ts`). In the
 * middle of the strip a block for each playing of the turn says whose it is now.
 */
export class ExchangeView {
  private state: ExchangeState;
  private readonly player: ChartPlayer;
  private controller: PracticeController | null = null;
  private staff: ExchangeStaff | null = null;
  private timer: Phaser.Time.TimerEvent | null = null;
  private follow: Phaser.Time.TimerEvent | null = null;
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private playingNow: 'visitor' | 'student' | null = null;
  /** The answer's keys so far: wrong ones, notes right at the first key, notes right. */
  private wrong = 0;
  private firstTry = 0;
  private notes = 0;
  /** The trial's counts of this question (ft_1_21.AC36): keys pressed before the answer showed, wrong keys echoing the question. */
  private outOfTurn = 0;
  private echoes = 0;
  private stopTurnKeys: (() => void) | null = null;
  /** The answer's state as last judged, by the answer chart's notes. */
  private played: Pick<PlayState, 'noteProgress' | 'awaiting' | 'retried'> | null = null;
  /** The count said after an answer, or null. */
  private fact: string | null = null;
  private done = false;
  /** The answer being played now: its judge events so far, kept if it is left midway. */
  private heard: { events: JudgeEvent[]; turn: TurnCharts } | null = null;
  /** Kiur's showing is on (ft_1_21.AC27): he plays both sides of the first question before the exchange begins. */
  private showing = false;
  /** When the showing began (the scene's clock): a key or a press in its first moment does not end it. */
  private showBegan = 0;
  /** Kiur stands at the door over the exchange (`hold`): it waits, silent, and starts the turn again after. */
  private held = false;
  private readonly showTimers: Phaser.Time.TimerEvent[] = [];
  private stopKeys: (() => void) | null = null;
  private readonly sounding = new Set<number>();
  /** The warm-up while it lasts: the pair as written, the pair changed, the student's echo. */
  private warmStage: 'plain' | 'changed' | 'echo' | null = null;
  /** The turn as the visitor's move asks it, until the next question; null when asked plainly. */
  private moved: MoveTurn | null = null;
  /** The visitor's move needs no showing by Kiur: the student saw it. */
  private moveShown: boolean;
  /** What comes once what the visitor plays is over. */
  private afterPlaying: () => void = () => this.afterVisitor();
  /** The visitor plays after the student (`studentFirst`). */
  private replaying = false;
  /** Of two written answers: the second one's staff, and the one chosen by the keys so far. */
  private otherStaff: ExchangeStaff | null = null;
  private choice: 'right' | 'other' | null = null;
  /** The parchment, the strip over the staff included. */
  private parchment: Rect | null = null;
  /** The step whose dark note is lit again, after a wrong key or a long wait (`ahead`). */
  private relit = 0;
  private relight: Phaser.Time.TimerEvent | null = null;
  /** A young player's key light over the answers (ft_1_61 rule 20); null without one. */
  private readonly light: ExerciseLight | null;

  private constructor(
    private readonly scene: Phaser.Scene,
    private layer: Phaser.GameObjects.Container,
    private readonly questions: ReadonlyMap<string, ExchangeQuestion>,
    private readonly concept: ExchangeConcept | undefined,
    private readonly rules: ExchangeRules,
    private readonly place: TalkPlace,
    private readonly devices: Omit<SceneDevices, 'metronome'>,
    private readonly makeStaff: (chart: Chart, level?: Chart) => ExchangeStaff,
    private readonly handlers: ExchangeHandlers,
    private readonly door: Rect | undefined,
    visitor: string,
    seed: string,
    order: readonly string[],
    show: boolean,
    private readonly warmUp: ExchangeWarmUp | undefined,
    private readonly plays: Plays,
    private readonly move: ExchangeMove | undefined,
    private readonly makeAnswers: ((charts: readonly Chart[]) => ExchangeStaff[]) | undefined,
    private readonly once: boolean,
  ) {
    this.state = startExchange({ visitor, seed, questions: order }, rules);
    this.player = new ChartPlayer(devices.piano, devices.clock);
    this.showing = show;
    this.warmStage = warmUp ? 'plain' : null;
    this.moveShown = move?.shown ?? true;
    this.light = devices.light?.((fraction) => this.staff?.view.setWaitRing(fraction)) ?? null;
  }

  /** Starts the exchange: the visitor asks its first question at once. */
  static open(
    scene: Phaser.Scene,
    layer: Phaser.GameObjects.Container,
    input: {
      visitor: string; seed: string; questions: readonly ExchangeQuestion[]; rules: ExchangeRules; place: TalkPlace;
      devices: Omit<SceneDevices, 'metronome'>;
      /** How the visitor plays its questions (ft_1_82 rule 11); absent, plainly. */
      plays?: Plays;
      /** The staff for a chart; with `level`, its top line stands where that chart's would. */
      staff: (chart: Chart, level?: Chart) => ExchangeStaff; door?: Rect;
      /** Kiur shows the exchange first (ft_1_21.AC27). */
      show?: boolean;
      /** The concept the visitor stands for, its level shown over the staff (ft_1_52 rule 8). */
      concept?: ExchangeConcept;
      /** The day's warm-up, before the first question (ft_1_52 rule 4). */
      warmUp?: ExchangeWarmUp;
      /** The visitor's own move, and the staves of two answers side by side on one parchment (ft_1_21.AC37). */
      move?: ExchangeMove;
      answers?: (charts: readonly Chart[]) => ExchangeStaff[];
      /** Asked once: a lost one ends by itself as a won one does, with no again button (the teacher in the intro, ft_1_31). */
      once?: boolean;
    },
    handlers: ExchangeHandlers,
  ): ExchangeView {
    const charts = new Map(input.questions.map((q) => [q.pair, q]));
    const view = new ExchangeView(scene, layer, charts, input.concept, input.rules, input.place, input.devices, input.staff, handlers, input.door, input.visitor, input.seed, input.questions.map((q) => q.pair), input.show ?? false, input.warmUp, input.plays ?? playsPlainly, input.move, input.answers, input.once ?? false);
    if (view.showing) view.beginShow();
    view.ask();
    return view;
  }

  /** What the exchange shows now, for the tests and the self-playing demo. */
  get view(): { showing: boolean; who: 'visitor' | 'student' | null; turn: number; pair: string | null; student: number; visitor: number; token: 'whole' | 'cracked' | 'visitor' | null; fact: string | null; done: ExchangeState['done']; staffPair: string | null; made: 'level' | 'next' | null; level: number | null; warmUp: 'plain' | 'changed' | 'echo' | null; move: Move | null; replaying: boolean; choice: 'right' | 'other' | null } {
    const pair = this.state.done ? null : this.state.questions[this.state.turns.length] ?? null;
    return {
      showing: this.showing, who: this.playingNow, turn: this.state.turns.length, pair, student: this.state.student, visitor: this.visitorTokens(),
      token: this.playingNow === 'student' && !this.warmStage ? tokenNow(this.wrong, this.rules) : null, fact: this.fact, done: this.state.done, staffPair: this.shownPair() ?? null,
      made: this.questions.get(this.shownPair() ?? '')?.made ?? null, level: this.concept?.level() ?? null, warmUp: this.warmStage,
      move: this.moved?.move ?? null, replaying: this.replaying, choice: this.choice,
    };
  }

  /** The answer the student plays now (for the demo's player); null in the visitor's turn and between turns. */
  get studentPhrase(): Chart | null {
    return this.playingNow === 'student' && !this.showing ? this.turn()?.answer ?? null : null;
  }

  /** Keys while it is open: Esc leaves; Tab never reaches the buttons under it. */
  key(e: KeyboardEvent): boolean {
    if (this.done) return false;
    if (e.key === 'Escape') this.leave();
    else if ((e.key === ' ' || e.key === 'Enter') && this.lostStands) this.again();
    else if (e.key !== 'Tab') return false;
    return true;
  }

  /**
   * A press on the screen: once the exchange is won it ends the view; the question is never skipped (AX-0). A lost one stands:
   * a press that misses its again button does nothing, and Back or Esc leaves.
   */
  press(): void {
    if (this.showing) this.stopShow();
    else if (this.atEnd && !this.lostStands) this.finish();
  }

  /** The last line stands and waits for a press (`goOnByKey`); the visitor's part after the student's is heard out first. */
  get atEnd(): boolean {
    return this.state.done !== undefined && !this.showing && !this.replaying;
  }

  /** A key of the piano at the end: a lost exchange starts again, a won one goes on. */
  byKey(): void {
    if (this.lostStands) this.again();
    else this.press();
  }

  /** A lost exchange's result stands until the student goes or tries again. */
  private get lostStands(): boolean {
    return this.state.done === 'lost' && !this.once && this.atEnd;
  }

  /** The one press after a lost exchange: another one at once (ft_1_21.AC28). */
  private again(): void {
    this.finish(true);
  }

  /** Esc or Back: the exchange ends here; what was played is kept. */
  leave(): void {
    // the bars of an answer left midway that were finished are practice too (AC29)
    if (this.heard) this.keepHeard(this.heard.events, this.heard.turn);
    this.heard = null;
    this.state = leave(this.state);
    this.finish();
  }

  /**
   * Kiur comes to the door after key bashing (ft_1_15 rule 6): the exchange falls silent and what the bash played of an
   * answer counts nowhere. While a count is said nothing runs but the scene's own clock, which waits with the scene.
   */
  hold(): void {
    if (this.done || (this.fact !== null && !this.replaying)) return;
    this.held = true;
    this.heard = null;
    this.halt();
    this.staff?.view.setPlayed(null);
    this.handlers.playing(false);
  }

  /** Back from Kiur's door: the visitor asks the question again (its clock ran on), Kiur shows or the warm-up plays again. */
  goOn(): void {
    if (!this.held || this.done) return;
    this.held = false;
    // the count was said: what the visitor played after it is not played again
    if (this.fact !== null) return this.next();
    if (this.warmStage === 'echo') this.warmStage = 'changed';
    if (this.showing) this.beginShow();
    this.ask();
  }

  /** Another speed of examples was chosen: what the character plays now begins again with it (ft_1_20.AC34). */
  playAnew(): void {
    // Kiur's keys are struck one by one, not by the player
    if ((!this.player.isPlaying && this.showTimers.length === 0) || this.held || this.replaying) return;
    this.hold();
    this.goOn();
  }

  /** The tests and the demo: Kiur's showing ends now, as a key or a press ends it. */
  skipShow(): void {
    if (this.showing) this.endShow();
  }

  /** The tests and the demo: the visitor's playing ends now, as if it had been played. */
  endPhrase(): void {
    if (!this.player.isPlaying) return;
    this.player.stop();
    this.afterPlaying();
  }

  clear(): void {
    this.objects.forEach((o) => o.destroy());
    this.objects.length = 0;
    this.clearStaves();
  }

  private clearStaves(): void {
    this.staff?.view.destroy();
    this.otherStaff?.view.destroy();
    this.staff = this.otherStaff = null;
  }

  redrawIn(layer: Phaser.GameObjects.Container): void {
    this.layer = layer;
    this.draw();
  }

  /** The scene closes under it: silence it and stop listening, with nothing more kept. */
  stop(): void {
    this.done = true;
    this.halt();
    this.light?.stop();
    this.clear();
  }

  /** The visitor's tokens: in Kiur's showing a lost token fills its first ring for the moment (AC27). */
  private visitorTokens(): number {
    return this.state.visitorTokens + (this.showing && this.wrong >= this.rules.wrongToLose ? 1 : 0);
  }

  /** What was played of an answer goes to the practice; a warm-up's echo apart, as it is no turn of the exchange. */
  private keepHeard(events: readonly JudgeEvent[], turn: TurnCharts): void {
    if (this.warmStage) this.handlers.warmedUp?.(events, turn, this.firstTry);
    else this.handlers.answered?.(events, turn);
  }

  /** The warm-up's pair on the staff now, or undefined once it is over. */
  private warmTurn(): TurnCharts | undefined {
    return this.warmStage === 'plain' ? this.warmUp?.plain : this.warmStage ? this.warmUp?.changed : undefined;
  }

  /** The pair on the staff: the one just answered while its count is said, else the one asked now; none in the warm-up. */
  private shownPair(): string | undefined {
    if (this.warmStage) return undefined;
    return this.fact !== null ? this.state.turns.at(-1)?.pair : this.state.questions[this.state.turns.length];
  }

  private shownTurn(): TurnCharts | undefined {
    const warm = this.warmTurn();
    if (warm) return warm;
    if (this.moved) return this.moved.turn;
    const pair = this.shownPair();
    return pair === undefined ? undefined : this.questions.get(pair)?.turn;
  }

  private turn(): TurnCharts | undefined {
    const warm = this.warmTurn();
    if (warm) return warm;
    if (this.moved) return this.moved.turn;
    const pair = this.state.questions[this.state.turns.length];
    return pair === undefined ? undefined : this.questions.get(pair)?.turn;
  }

  /** The awaited keys to the auto-player and to the key light, which never says which of two open answers is right. */
  private tellAwaited(step: AwaitedStep | null, chart?: Chart): void {
    tellAwaited(this.scene, step, chart);
    const plan = chart ? keyPlanOf(chart) : null;
    this.light?.ask(this.moved?.other && !this.choice ? null : step, (midi) => plannedKey(midi, plan));
  }

  private halt(): void {
    this.playingNow = null;
    this.replaying = false;
    this.relight?.remove();
    this.relight = null;
    this.timer?.remove();
    this.timer = null;
    this.follow?.remove();
    this.follow = null;
    this.player.stop();
    this.controller?.dispose();
    this.controller = null;
    this.tellAwaited(null);
    this.silenceShow();
    this.stopKeys?.();
    this.stopKeys = null;
    this.stopTurnKeys?.();
    this.stopTurnKeys = null;
  }

  /** The visitor plays the question; its box follows the note it plays. */
  private ask(): void {
    const pair = this.state.questions[this.state.turns.length];
    this.moved = this.move && pair !== undefined && !this.warmStage && moveDue(this.state.turns) ? this.move.turnOf(pair) : null;
    this.choice = null;
    this.relit = 0;
    if (this.moved && !this.moveShown) {
      // Kiur plays the turn first, the first time the student meets the move
      this.moveShown = true;
      this.showing = true;
      this.beginShow();
    }
    const turn = this.turn();
    if (!turn) return this.finish();
    this.fact = null;
    this.played = null;
    this.wrong = this.firstTry = this.notes = this.outOfTurn = this.echoes = 0;
    if (studentFirst(this.moved?.move)) return this.showing ? this.playShow() : this.listen();
    this.playingNow = 'visitor';
    // a key before the answer shows is out of turn (ft_1_21.AC36): counted, never judged
    this.stopTurnKeys?.();
    this.stopTurnKeys = this.devices.keyboard.onNote((event) => {
      if (event.kind === 'on' && event.velocity > 0 && !this.showing && this.playingNow !== 'student') this.outOfTurn += 1;
    });
    this.draw();
    this.handlers.playing(true);
    // two answers to tell apart by ear: the visitor plays the right one after its question
    if (this.moved?.move === 'heard') this.sound(turn.staff, turn.staff.notes.map((_, i) => i), turn.answerOnStaff, () => this.afterVisitor());
    else this.sound(turn.question, turn.questionOnStaff, [], () => this.afterVisitor());
  }

  /** The visitor plays `chart`, its box on the note that sounds; none on the notes `unseen`. */
  private sound(chart: Chart, onStaff: readonly number[], unseen: readonly number[], then: () => void): void {
    this.afterPlaying = then;
    // Kiur shows both sides plainly; the visitor asks by its own nature (ft_1_82.AC15)
    const { notes, lengthMs } = (this.showing ? playsPlainly : this.plays)(chart, exampleRate(this.scene));
    let hopped = false;
    this.player.start(notes, lengthMs, then);
    this.follow = this.scene.time.addEvent({
      delay: FOLLOW_MS, loop: true, callback: () => {
        const at = this.player.elapsedMs();
        if (at === null || !this.staff) return;
        const now = notes.filter((n) => n.startMs <= at).at(-1);
        const on = now?.noteIndexes.map((i) => onStaff[i]!).filter((i) => !unseen.includes(i)) ?? null;
        this.staff.view.setCursor(on);
        const changed = this.warmStage === 'changed' ? this.warmUp?.moved[0] : undefined;
        if (changed !== undefined && !hopped && on?.includes(changed)) {
          hopped = true;
          this.hopLeaf();
        }
      },
    });
  }

  /** The leaf hops once as its changed note sounds (ft_1_52 rule 4), so the sign and the sound are seen as one. */
  private hopLeaf(): void {
    if (!this.leaf || !motionAllowed()) return;
    const by = (this.staff!.layout.staffSpace * LEAF_HOP) / (this.layer.scaleY || 1);
    this.scene.tweens.add({ targets: this.leaf, y: this.leaf.y - by, duration: LEAF_HOP_MS, yoyo: true, ease: 'Sine.easeOut' });
  }

  private afterVisitor(): void {
    this.follow?.remove();
    this.follow = null;
    this.handlers.playing(false);
    this.playingNow = null;
    this.staff?.view.setCursor(null);
    this.timer = this.scene.time.delayedCall(AFTER_QUESTION_MS, () => {
      this.timer = null;
      if (this.done) return;
      if (this.showing) this.playShow();
      else if (this.warmStage === 'plain') {
        this.warmStage = 'changed';
        this.ask();
      } else {
        if (this.warmStage) this.warmStage = 'echo';
        this.listen();
      }
    });
  }

  /** After the student who began, the visitor plays its part (`lead`: the answer, `whole`: all of it back); then `then`. */
  private replay(turn: TurnCharts, then: () => void): void {
    this.replaying = true;
    this.playingNow = 'visitor';
    this.draw();
    this.handlers.playing(true);
    this.sound(turn.question, turn.questionOnStaff, [], () => {
      this.follow?.remove();
      this.follow = null;
      this.replaying = false;
      this.playingNow = null;
      this.handlers.playing(false);
      this.staff?.view.setCursor(null);
      then();
    });
  }

  /** Kiur's showing begins; a key on the keyboard or a press ends it (the student is ready). */
  private beginShow(): void {
    this.showBegan = this.scene.time.now;
    this.stopKeys = this.devices.keyboard.onNote((event) => {
      if (event.kind === 'on' && event.velocity > 0 && this.showing) this.stopShow();
    });
  }

  /** A key or a press ends the showing, but not in its first moment (a stray one), nor for good: only one played out is marked shown. */
  private stopShow(): void {
    if (showEndable(this.scene.time.now - this.showBegan)) this.endShow();
  }

  /** Kiur plays the answer: a wrong key before its next notes until the token is lost, played on to its end (AC27). */
  private playShow(): void {
    const turn = this.turn();
    if (!turn) return this.endShow();
    const onsets = new Map<number, { midis: number[]; noteIndexes: number[] }>();
    // the keys to play: the answer's own notes, not a resting hand's (heard in the question only)
    const play = new Set(turn.answer.tracks.filter((t) => t.role === 'play').map((t) => t.id));
    for (const note of playbackNotes(turn.answer)) {
      if (note.grace || note.ornament || !note.noteIndexes.some((i) => play.has(turn.answer.notes[i]!.track))) continue;
      const at = onsets.get(note.startMs) ?? { midis: [], noteIndexes: [] };
      at.midis.push(note.midi);
      at.noteIndexes.push(...note.noteIndexes.slice(0, 1));
      onsets.set(note.startMs, at);
    }
    const ordered: ShowOnset[] = [...onsets.entries()].sort((a, b) => a[0] - b[0]).map(([, o]) => o);
    // a move is shown as it goes right: what a wrong key does was shown before
    const steps = showSteps(ordered, this.moved ? { wrongToLose: 0 } : this.rules);
    this.playingNow = 'student';
    this.wrong = 0;
    const progress: NoteProgress[] = turn.answer.notes.map(() => 'pending');
    const retried: boolean[] = turn.answer.notes.map(() => false);
    const awaitingOf = (i: number): readonly number[] => steps.slice(i).find((s) => s.kind === 'key')?.noteIndexes ?? [];
    this.played = { noteProgress: [...progress], awaiting: awaitingOf(0), retried: [...retried] };
    this.draw();
    const stepMs = SHOW_STEP_MS / exampleRate(this.scene);
    steps.forEach((step, i) => {
      this.showTimers.push(this.scene.time.delayedCall(stepMs * (i + 1), () => this.showStep(step, stepMs, progress, retried, awaitingOf(i + 1))));
    });
    const over = () => {
      this.handlers.shown?.(this.moved?.move);
      this.endShow();
    };
    const move = this.moved?.move;
    this.showTimers.push(this.scene.time.delayedCall(stepMs * (steps.length + 1) + (studentFirst(move) ? 0 : FACT_MS), () => (studentFirst(move) ? this.replay(turn, over) : over())));
  }

  private showStep(step: ShowStep, stepMs: number, progress: NoteProgress[], retried: boolean[], next: readonly number[]): void {
    const { piano } = this.devices;
    for (const midi of step.midis) {
      piano.noteOn(midi, PLAYBACK_VELOCITY);
      this.sounding.add(midi);
    }
    this.showTimers.push(this.scene.time.delayedCall(stepMs - 80, () => step.midis.forEach((m) => {
      piano.noteOff(m);
      this.sounding.delete(m);
    })));
    if (step.kind === 'wrong') {
      this.wrong = step.wrong;
      this.showWrongKey(step.midis[0], step.noteIndexes);
      this.draw();
      return;
    }
    if (step.noteIndexes[0] !== undefined) step.midis.forEach((midi) => this.choose(step.noteIndexes[0]!, midi));
    for (const i of step.noteIndexes) {
      progress[i] = 'correct';
      retried[i] = step.retried;
    }
    this.played = { noteProgress: [...progress], awaiting: next, retried: [...retried] };
    this.staff?.view.setPlayed(null);
    this.draw();
  }

  /** Kiur's showing is over (played through, or ended by a key or a press): the exchange begins with its first question. */
  private endShow(): void {
    if (!this.showing) return;
    this.showing = false;
    this.halt();
    this.wrong = 0;
    this.played = null;
    this.ask();
  }

  private silenceShow(): void {
    this.showTimers.forEach((t) => t.remove());
    this.showTimers.length = 0;
    for (const midi of this.sounding) this.devices.piano.noteOff(midi);
    this.sounding.clear();
  }

  /** The student's answer: Learn's Wait judge on the answer's bars, shown on the staff beside the question. */
  private listen(): void {
    const turn = this.turn();
    if (!turn) return this.finish();
    this.stopTurnKeys?.();
    this.stopTurnKeys = null;
    this.playingNow = 'student';
    const notesRead = notesReadInto(this.scene, turn.answer, barReader(() => contextOf(this.scene).profiles.profile.practice, turn.piece, turn.answer, (bar) => bar + turn.answerInPiece.first));
    const heard: JudgeEvent[] = [];
    this.heard = { events: heard, turn };
    const mark = phraseMark('exchange');
    this.controller = new PracticeController(turn.answer, this.devices.keyboard, {
      onChange: (state) => {
        this.played = state;
        this.tellAwaited(awaitedStep(turn.answer, state, mark), turn.answer);
        this.showAnswer();
      },
      onJudged: (event: NoteJudged, state) => {
        this.staff?.view.breathe(false);
        this.otherStaff?.view.breathe(false);
        this.otherStaff?.view.setPlayed(null);
        if (event.verdict === 'wrong') {
          this.wrong += 1;
          this.lightAgain(state.awaiting[0]);
          if (state.awaiting[0] !== undefined) this.choose(state.awaiting[0], event.midi);
          if (!studentFirst(this.moved?.move) && isEcho(turn.question, turn.answer, state.awaiting, event.midi)) this.echoes += 1;
          this.showWrongKey(event.midi, state.awaiting);
          this.drawToken();
        } else {
          this.choose(event.noteIndex, event.midi);
          this.notes += 1;
          this.light?.noteRead(event.firstTry);
          // a lit key was shown, not read
          if (event.firstTry && !this.light?.given) this.firstTry += 1;
          this.staff?.view.setPlayed(null);
        }
      },
      onCompleted: () => {
        this.heard = null;
        this.keepHeard(heard, turn);
        this.afterAnswer(answerWorth(turn.answer, heard, this.rules));
      },
      onEvents: (events) => {
        heard.push(...events);
        const log = contextOf(this.scene)?.timingLog;
        if (log) for (const event of events) log.judged(event);
        // the notes read go to the player's note record, the values and steps to their ladders (ft_1_51 rule 1, ft_1_21.AC29)
        notesRead(events, this.light?.given === true);
      },
    });
    // lit from the start, before any key: the cursor and the token say where to begin
    const start = this.controller.getState();
    this.played = start;
    this.tellAwaited(awaitedStep(turn.answer, start, mark), turn.answer);
    this.draw();
  }

  /** The answer's notes as judged, on the staff's own notes. */
  private showAnswer(): void {
    const turn = this.shownTurn();
    if (!this.staff || !turn || !this.played) return;
    const { chart, places } = this.onStaff(turn);
    const progress: NoteProgress[] = chart.notes.map(() => 'pending');
    const retried: boolean[] = chart.notes.map(() => false);
    places.forEach((at, i) => {
      progress[at] = this.played!.noteProgress[i] ?? 'pending';
      retried[at] = this.played!.retried?.[i] ?? false;
    });
    if (!this.showOpen(turn)) this.staff.view.applyProgress(progress, this.played.awaiting.map((i) => places[i]!), retried);
    this.darken(turn);
    this.drawToken();
  }

  /** The chart on the student's staff, and where the answer's notes stand on it: of two answers each has a staff of its own. */
  private onStaff(turn: TurnCharts): { chart: Chart; places: readonly number[] } {
    return this.otherStaff ? { chart: turn.answer, places: turn.answer.notes.map((_, i) => i) } : { chart: turn.staff, places: turn.answerOnStaff };
  }

  /** The step of the answer that holds its note `note`. */
  private stepOf(note: number | undefined): number {
    const answer = this.turn()?.answer;
    return note === undefined || !answer ? -1 : buildSteps(answer).findIndex((s) => s.noteIndices.includes(note));
  }

  /** The move `ahead`: the note to play is dark, the first of the phrase and one lit again aside. */
  private darken(turn: TurnCharts): void {
    if (this.moved?.move !== 'ahead' || !this.staff || !this.played) return;
    const step = this.stepOf(this.played.awaiting[0]), dark = step > 0 && step !== this.relit && this.playingNow === 'student';
    this.staff.view.setHidden(dark ? this.played.awaiting.map((i) => turn.answerOnStaff[i]!) : [], true);
    this.relight?.remove();
    this.relight = dark && !this.showing ? this.scene.time.delayedCall(RELIGHT_MS, () => {
      this.relit = step;
      this.showAnswer();
    }) : null;
  }

  private lightAgain(note: number | undefined): void {
    if (this.moved?.move !== 'ahead') return;
    this.relit = this.stepOf(note);
    this.showAnswer();
  }

  /** A key while two answers are open: the one it belongs to is chosen, the other one fades (crossed out when it was the one played). */
  private choose(note: number, midi: number): void {
    const other = this.moved?.other;
    if (!other || this.choice) return;
    this.choice = choiceOf(other.fork, this.stepOf(note), midi);
    if (!this.choice) return;
    this.showAnswer();
    this.drawPassed();
  }

  /** Two answers with the choice open show alike (`openAnswers`); true while it is. Else the second one waits for nothing. */
  private showOpen(turn: TurnCharts): boolean {
    const other = this.moved?.other;
    if (!other || !this.otherStaff || !this.staff || !this.played) return false;
    const at = this.choice || this.playingNow !== 'student' ? -1 : this.stepOf(this.played.awaiting[0]);
    if (at < 0) {
      this.otherStaff.view.applyProgress(other.chart.notes.map(() => 'pending'), []);
      return false;
    }
    const shown = openAnswers(turn.answer, other.chart, at, { progress: this.played.noteProgress, retried: this.played.retried ?? [] });
    for (const [staff, { progress, awaiting, retried }] of [[this.staff, shown.right], [this.otherStaff, shown.other]] as const) staff.view.applyProgress(progress, awaiting, retried);
    return true;
  }

  /** The answer not to be played, faded; a cross over it when the student's key chose it. */
  private drawPassed(): void {
    if (!this.choice || !this.otherStaff) return;
    // the strip over it stays clear
    const { area } = this.otherStaff, strip = exchangeStrip(area.h), w = area.w, h = area.h - strip, g = this.sharp(area.x, area.y + strip, 'exchangePassed');
    g.fillStyle(PASSED.paper, PASSED.alpha).fillRect(strip / 2, 0, w - strip, h - strip / 2);
    if (this.choice === 'other') {
      const r = h / 5;
      g.lineStyle(PASSED.crossWidth, PASSED.cross, 1).lineBetween(w / 2 - r, h / 2 - r, w / 2 + r, h / 2 + r).lineBetween(w / 2 + r, h / 2 - r, w / 2 - r, h / 2 + r);
    }
    this.otherStaff.view.breathe(false);
  }

  /** A wrong key: the key played, faint, with its name beside the awaited note (Learn's mark). */
  private showWrongKey(midi: number, awaiting: readonly number[]): void {
    const turn = this.turn();
    if (!this.staff || !turn) return;
    const { chart } = this.onStaff(turn), waited = this.waitedOn(turn, awaiting);
    const mark = playedMark(this.staff.layout, chart, waited.here, midi);
    const name = mark ? noteLabel(mark.spelling, this.devices.naming ?? 'B') : '';
    this.staff.view.setPlayed(mark, name);
    // while both answers are open the wrong key shows on both
    const other = this.moved?.other;
    if (other && this.otherStaff && waited.there) this.otherStaff.view.setPlayed(playedMark(this.otherStaff.layout, other.chart, waited.there, midi), name);
  }

  /**
   * The notes on the student's staff that wait, of the answer's `awaiting`; while two answers are open the whole step on
   * both staves, so a chord begun moves nothing on the right one alone.
   */
  private waitedOn(turn: TurnCharts, awaiting: readonly number[]): { here: readonly number[]; there?: readonly number[] } {
    const other = this.moved?.other, step = this.stepOf(awaiting[0]);
    if (other && this.otherStaff && !this.choice && step >= 0) return { here: buildSteps(turn.answer)[step]!.noteIndices, there: buildSteps(other.chart)[step]?.noteIndices ?? [] };
    const { places } = this.onStaff(turn);
    return { here: awaiting.map((i) => places[i]!) };
  }

  private afterAnswer(worth: number): void {
    this.controller?.dispose();
    this.controller = null;
    this.tellAwaited(null);
    this.playingNow = null;
    // the warm-up is no turn: nothing won or lost
    const warmed = this.warmStage !== null;
    if (!warmed) this.state = answer(this.state, { wrong: this.wrong, firstTry: this.firstTry, notes: this.notes, worth, outOfTurn: this.outOfTurn, echoes: this.echoes, move: this.moved?.move }, this.rules);
    // the count only (d312): notes right at the first key of the notes
    this.fact = rightMark(this.firstTry, this.notes);
    this.staff?.view.setPlayed(null);
    // its result stands until a press, so it is kept at once
    if (this.state.done === 'lost') this.handlers.lost?.(this.state);
    const wait = () => {
      this.timer = this.scene.time.delayedCall(this.state.done ? END_MS : FACT_MS, () => {
        this.timer = null;
        if (this.done) return;
        if (warmed) this.warmStage = null;
        this.next();
      });
    };
    const turn = this.shownTurn();
    if (studentFirst(this.moved?.move) && turn) return this.replay(turn, wait);
    this.draw();
    wait();
  }

  /** After a count: the next question, or the end; a lost exchange stands with its again button until a press. */
  private next(): void {
    if (!this.state.done) this.ask();
    else if (this.state.done !== 'lost' || this.once) this.finish();
    else this.draw();
  }

  private finish(again = false): void {
    if (this.done) return;
    this.done = true;
    this.halt();
    this.light?.stop();
    this.clear();
    this.handlers.playing(false);
    this.handlers.ended(this.state, again);
  }

  private add<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.layer.add(object);
    this.objects.push(object);
    return object;
  }

  /** A point in screen pixels as the layer's cells. */
  private cell(x: number, y: number): { x: number; y: number } {
    const scale = this.layer.scaleX || 1;
    return { x: Math.round((x - this.layer.x) / scale), y: Math.round((y - this.layer.y) / scale) };
  }

  private readonly tokenImages: PixelImage[] = [];
  private leaf: Phaser.GameObjects.Graphics | null = null;

  /** The token over the cursor's note while the answer is played: whole, cracked, or gone at the visitor's wrong key. */
  private drawToken(): void {
    this.tokenImages.forEach((image) => image.destroy());
    this.tokenImages.length = 0;
    const turn = this.turn();
    if (this.playingNow !== 'student' || this.warmStage || !this.staff || !turn || !this.played) return;
    const token = tokenNow(this.wrong, this.rules);
    if (token === 'visitor') return;
    const waited = this.waitedOn(turn, this.played.awaiting);
    this.tokenOver(this.staff, waited.here, token);
    if (this.otherStaff && waited.there) this.tokenOver(this.otherStaff, waited.there, token);
  }

  private tokenOver({ view, layout }: ExchangeStaff, awaited: readonly number[], token: 'whole' | 'cracked'): void {
    const glyph = layout.notes.find((n) => awaited.includes(n.index));
    if (!glyph) return;
    const top = layout.systems[glyph.system]!.staves[glyph.staff]!.topLineY;
    const S = layout.staffSpace;
    const bitmap = exchangeToken(token === 'cracked');
    const at = this.cell(view.origin.x + glyph.column, view.origin.y + top - 1.6 * S);
    this.tokenImages.push(this.add(new PixelImage(this.scene, at.x - Math.floor(bitmap.width / 2), at.y - bitmap.height, bitmap).setName('exchangeToken')));
  }

  /** Graphics in the screen's pixels from (x, y), inside the layer. */
  private sharp(x: number, y: number, name: string): Phaser.GameObjects.Graphics {
    const scale = this.layer.scaleX || 1;
    return this.add(this.scene.add.graphics().setName(name)).setPosition((x - this.layer.x) / scale, (y - this.layer.y) / scale).setScale(1 / scale);
  }

  /** The tally at the right end of the strip over the staff: the visitor's rings, then the student's, a won token a coin in its ring. */
  private drawTally(): void {
    const area = this.parchment;
    if (!area) return;
    const g = this.sharp(area.x, area.y, 'exchangeTally');
    const rings = tallyRings({ width: area.w, height: area.h }, this.rules.tokensToWin);
    for (const [row, ink, won] of [[rings.visitor, VISITOR_INK, this.visitorTokens()], [rings.student, STUDENT_INK, this.state.student]] as const) {
      row.forEach((ring, i) => {
        g.lineStyle(3, ink, 1).strokeCircle(ring.x, ring.y, ring.r);
        if (i < won) g.fillStyle(0xf2b630, 1).fillCircle(ring.x, ring.y, ring.r - 3).lineStyle(2, 0x9a5b13, 1).strokeCircle(ring.x, ring.y, ring.r - 3);
      });
    }
  }

  /**
   * The concept's level at the left end of the strip, and the leaf on a made question (ft_1_52 rule 8), where
   * `conceptPlate` and `madeMark` put them. TODO(painter, R2) in ft_1_52: the leaf is a plain outline.
   */
  private drawConcept(): void {
    const area = this.parchment;
    if (!this.staff || !area || !this.concept) return;
    const { layout, view } = this.staff;
    const level = this.concept.level();
    const plate = conceptPlate({ width: area.w, height: area.h }, this.concept.ladder, this.concept.dots());
    const g = this.sharp(area.x, area.y, 'conceptPlate');
    g.lineStyle(2, DEFAULT_THEME.ink, 1);
    for (const l of plate.lines) g.lineBetween(l.x1, l.y, l.x2, l.y);
    g.fillStyle(VISITOR_INK, 1);
    g.lineStyle(MARK_LINE, VISITOR_INK, 1);
    for (const h of plate.heads) {
      if (h.open) g.strokeEllipse(h.x, h.y, h.rx * 2 - MARK_LINE, h.ry * 2);
      else g.fillEllipse(h.x, h.y, h.rx * 2, h.ry * 2);
    }
    for (const s of plate.stems) g.lineBetween(s.x - MARK_LINE / 2, s.y1, s.x - MARK_LINE / 2, s.y2);
    if (plate.clef) {
      const { x, y, space } = plate.clef;
      TREBLE_CLEF_STROKE.forEach((p, i) => (i === 0 ? g.beginPath().moveTo(x + p.x * space, y + p.y * space) : g.lineTo(x + p.x * space, y + p.y * space)));
      g.strokePath();
    }
    for (const d of plate.dots) {
      if (d.state === 'next') g.lineStyle(Math.max(3, d.r * 0.4), VISITOR_INK, 1).strokeCircle(d.x, d.y, d.r * 0.9);
      else g.fillStyle(d.state === 'reached' ? VISITOR_INK : LEVEL_AHEAD, 1).fillCircle(d.x, d.y, d.r * (d.state === 'reached' ? 1 : 0.85));
    }
    const { number } = plate;
    this.add(this.scene.add.text(g.x + number.x * g.scaleX, g.y + number.y * g.scaleY, String(level), { fontFamily: STAFF_FONT, fontStyle: 'bold', fontSize: `${number.size}px`, color: hexCss(VISITOR_INK) }).setName('conceptLevel')).setOrigin(0, 0.5).setScale(g.scaleX);
    const made = this.questions.get(this.shownPair() ?? '')?.made;
    // in the warm-up the leaf stands over the note the character changed
    const changed = this.warmStage && this.warmStage !== 'plain' ? this.warmUp?.moved[0] : undefined;
    if (!made && changed === undefined) return;
    const mark = madeMark(layout, { height: area.h }, made === 'next', changed);
    const m = this.leaf = this.sharp(view.origin.x, view.origin.y, 'madeMark');
    m.fillStyle(OAK_LEAF.blade, 1).beginPath();
    mark.leaf.forEach((p, i) => (i === 0 ? m.moveTo(p.x, p.y) : m.lineTo(p.x, p.y)));
    m.closePath().fillPath();
    m.lineStyle(2, OAK_LEAF.rib, 1).lineBetween(mark.rib.x1, mark.rib.y1, mark.rib.x2, mark.rib.y2);
    if (mark.up) m.fillStyle(VISITOR_INK, 1).fillTriangle(mark.up.x, mark.up.top, mark.up.x - mark.up.half, mark.up.bottom, mark.up.x + mark.up.half, mark.up.bottom);
  }

  /** Whose turn it is (ft_1_21.AC26): a block for each playing of the turn in its order, the one now filled. */
  private drawTurn(): void {
    const area = this.parchment;
    if (!area || this.warmStage) return;
    const blocks = turnBlocks({ width: area.w, height: area.h }, this.moved?.move);
    const g = this.sharp(area.x, area.y, 'exchangeTurn');
    const first = studentFirst(this.moved?.move);
    // before the count the one who begins and then the other; after it the visitor who plays after the student, or nobody
    const now = this.playingNow === null ? (this.fact === null ? 1 : 2) : (this.playingNow === 'student') === first ? 0 : 1;
    for (const { x, y, w, h, who, step, dark } of blocks) {
      const ink = who === 'visitor' ? VISITOR_INK : STUDENT_INK, r = h / 4;
      if (step <= now) g.fillStyle(ink, step === now ? BLOCK_LOOK.now : BLOCK_LOOK.done).fillRoundedRect(x, y, w, h, r);
      // the notes go dark from the left as they are played
      if (dark) g.fillStyle(BLOCK_LOOK.dark, step < now ? BLOCK_LOOK.done : 1).fillRoundedRect(x, y, w / 2, h, r);
      g.lineStyle(BLOCK_LOOK.line, ink, step < now ? BLOCK_LOOK.done : 1).strokeRoundedRect(x, y, w, h, r);
    }
  }

  /** The again button of a lost exchange, on the picture over the middle of the parchment (ft_1_21.AC28). */
  private drawAgain(): void {
    const area = this.parchment;
    if (!area || !this.lostStands) return;
    const { x, y, r } = againButton({ width: area.w, height: area.h });
    this.sharp(area.x, area.y, 'exchangeAgain').fillStyle(AGAIN.fill, 1).fillCircle(x, y, r).lineStyle(AGAIN.rimWidth, AGAIN.rim, 1).strokeCircle(x, y, r);
    const scale = this.layer.scaleX || 1, icon = sharpIcon('tool.repeat')!, size = 0.85 * r;
    const at = { x: (area.x + x - this.layer.x) / scale, y: (area.y + y - this.layer.y) / scale };
    this.add(new SharpImage(this.scene, at.x - (size * icon.width) / icon.height / 2 / scale, at.y - size / 2 / scale, icon, new Map(), scale, size / icon.height / scale).setName('exchangeAgainIcon'));
    this.add(this.scene.add.zone(at.x, at.y, (2 * r) / scale, (2 * r) / scale)).setName('exchangeAgainPress').setInteractive({ useHandCursor: true }).on('pointerup', () => this.again());
  }

  private draw(): void {
    this.objects.forEach((o) => o.destroy());
    this.objects.length = 0;
    this.tokenImages.length = 0;
    this.leaf = null;
    this.clearStaves();
    if (this.done) return;
    const turn = this.shownTurn();
    // a press anywhere is the exchange's, the corner Back's aside: the scene under it takes none while it is open
    overlayCatcher(this.scene, (o) => this.add(o), this.place.area, this.door, () => this.press());
    if (!turn) return;
    // the warm-up's staff stands still from the pair as written to the pair changed: only the changed note moves
    const other = this.moved?.other;
    if (other && this.makeAnswers && this.playingNow !== 'visitor' && (this.playingNow === 'student' || this.fact !== null)) return this.drawAnswers(turn, other);
    this.staff = this.makeStaff(turn.staff, this.warmStage === 'plain' ? this.warmUp?.changed.staff : undefined);
    this.parchment = this.staff.area;
    const view = this.staff.view;
    const inks = new Map<number, number>();
    for (const i of turn.questionOnStaff) inks.set(i, VISITOR_INK);
    // in the warm-up the visitor plays the whole pair, the half to echo too
    const visitors = this.warmStage !== null && this.playingNow !== 'student' && this.fact === null;
    if (!visitors) for (const i of turn.answerOnStaff) inks.set(i, STUDENT_INK);
    view.setInks(inks);
    if (!visitors && this.playingNow !== 'visitor') markStandIns(view, [{ chart: turn.answer, onStaff: turn.answerOnStaff }]);
    if (this.playingNow === 'visitor') {
      view.setCursorInk({ box: VISITOR_BOX, arrow: VISITOR_INK });
      // the answer's bars stay empty until the student's turn
      if (this.replaying) this.showAnswer();
      else if (!this.warmStage) view.setHidden(turn.answerOnStaff);
    } else {
      view.setCursorInk(null);
      this.showAnswer();
      // the visitor's part after the student's stays empty until it is played
      if (characterEnds(this.moved?.move) && this.fact === null) view.setHidden(turn.questionOnStaff);
      // the lit note breathes until the first key, as at a lesson's start: your turn
      if (this.playingNow === 'student' && !this.showing) view.breathe(true);
    }
    this.drawOver();
  }

  /** Two written answers side by side, each on a staff of its own; the question was heard and seen before. */
  private drawAnswers(turn: TurnCharts, other: NonNullable<MoveTurn['other']>): void {
    const charts = other.left ? [other.chart, turn.answer] : [turn.answer, other.chart];
    const staves = this.makeAnswers!(charts);
    [this.staff, this.otherStaff] = other.left ? [staves[1]!, staves[0]!] : [staves[0]!, staves[1]!];
    const [a, b] = staves.map((s) => s.area) as [Rect, Rect];
    this.parchment = { x: a.x, y: a.y, w: b.x + b.w - a.x, h: a.h };
    for (const [{ view }, chart] of [[this.staff, turn.answer], [this.otherStaff, other.chart]] as const) {
      view.setInks(new Map(chart.notes.map((_, i) => [i, STUDENT_INK])));
      markStandIns(view, [{ chart }]);
      if (this.playingNow === 'student' && !this.showing && !this.choice) view.breathe(true);
    }
    this.showAnswer();
    this.drawPassed();
    this.drawOver();
  }

  /** What lies over the staff: the strip, the count, the token, and the again button of a lost exchange. */
  private drawOver(): void {
    this.drawTally();
    this.drawTurn();
    this.drawConcept();
    if (this.fact !== null && this.parchment) {
      // the count, on a chip just over the staff, at the answer's side (d312)
      const chip = markChipBitmap(this.fact);
      const at = this.cell(this.parchment.x + this.parchment.w * 0.7, this.parchment.y);
      this.add(new PixelImage(this.scene, at.x - Math.floor(chip.width / 2), at.y - chip.height - 3, chip).setName('exchangeFact'));
    }
    this.drawToken();
    this.drawAgain();
  }
}
