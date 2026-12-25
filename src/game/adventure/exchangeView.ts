import type Phaser from 'phaser';
import { PLAYBACK_VELOCITY, playbackNotes, type Chart } from '../../core/chart';
import { playsPlainly, type Plays } from '../../core/voices/playing';
import { answer, leave, startExchange, tokenNow, type ExchangeRules, type ExchangeState } from '../../core/exchange/answer';
import type { TurnCharts } from '../../core/exchange/exchangePlay';
import type { ExchangeWarmUp } from '../../core/exchange/warmUp';
import { showEndable, showSteps, type ShowOnset, type ShowStep } from '../../core/exchange/show';
import { isEcho } from '../../core/exchange/trial';
import type { JudgeEvent, NoteJudged, NoteProgress, PlayState } from '../../core/judge';
import { conceptPlate, madeMark, tallyRings } from '../../core/layout/exchangeStrip';
import { playedMark } from '../../core/layout/playedMark';
import { awaitedStep } from '../../core/autoplay';
import type { Rect } from '../../core/layout/rect';
import type { StaffLayout } from '../../core/layout/staffTypes';
import { noteLabel, type NoteNaming } from '../../core/text/noteName';
import { contextOf } from '../context';
import { motionAllowed } from '../motion';
import { markStandIns, phraseMark, tellAwaited } from './awaitedKeys';
import { barReader, notesReadInto } from '../practice/notesRead';
import { PracticeController } from '../practice/PracticeController';
import { ChartPlayer } from '../preview/ChartPlayer';
import { exchangeToken } from '../ui/pixel/errandArt';
import { hexCss } from '../ui/pixel/palette';
import { markChipBitmap } from '../ui/pixel/markChip';
import { PixelImage } from '../ui/pixel/PixelObjects';
import { STAFF_FONT } from '../ui/staff/staffFont';
import { DEFAULT_THEME, type StaffView } from '../ui/staff/StaffView';
import { overlayCatcher } from './overlayExit';
import type { TalkPlace } from './talkView';
import type { TugDevices } from './tugView';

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
 * The visitor's ink (program-concepts section 3): never green, red, orange or blue, which mean right, wrong, right after a
 * wrong key and the student. AX-3 provisional: violet for a visitor with no ink of its own, and its box a pale violet.
 */
export const VISITOR_INK = 0x7b3fc4;
const VISITOR_BOX = 0xe8def5;
/** The student's answer: the cursor's blue. */
export const STUDENT_INK = DEFAULT_THEME.cursor;
/** The line of the open heads and stems of a concept's mark. */
const MARK_LINE = 3;
/** The concept's plate (ft_1_52 rule 8): a level not reached yet, and the oak leaf's brown with its rib. */
const LEVEL_AHEAD = 0xa8966f;
const OAK_LEAF = { blade: 0x96702a, rib: 0x5e4216 };

/** A staff the scene made for a chart: the view, its layout and the screen rectangle of its parchment (the exchange's strip over the staff included). */
export interface ExchangeStaff {
  readonly view: StaffView;
  readonly layout: StaffLayout;
  readonly area: Rect;
}

export interface ExchangeHandlers {
  /** The visitor plays (true) or listens (false): its figure shows its state. */
  playing(on: boolean): void;
  /** The view is over: won, lost or left; the scene keeps what was played. */
  ended(state: ExchangeState): void;
  /** An answer was played to its end: its judge events, kept as practice (ft_1_21.AC29). */
  answered?(events: readonly JudgeEvent[], turn: TurnCharts): void;
  /** The warm-up's echo was played to its end or left midway (ft_1_52 rule 4): practice, with its notes right first try. */
  warmedUp?(events: readonly JudgeEvent[], turn: TurnCharts, firstTry: number): void;
  /** Kiur's showing was played to its end (ft_1_21.AC27): the scene marks it shown, so it does not come again. */
  shown?(): void;
}

export interface ExchangeQuestion {
  readonly pair: string;
  readonly turn: TurnCharts;
  /** Made for the student (ft_1_52 rule 2): at their level on the character's ladder, or at the next one. */
  readonly made?: 'level' | 'next';
}

/** The concept a character stands for as the exchange shows it (ft_1_52 rule 8). */
export interface ExchangeConcept {
  readonly ladder: string;
  /** The student's level on the ladder now: read at every drawing, so a level risen in the exchange shows at once. */
  level(): number;
  readonly top: number;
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
 * leaf, then its half with the change in blue for the student to echo, with no token over the cursor.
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

  private constructor(
    private readonly scene: Phaser.Scene,
    private layer: Phaser.GameObjects.Container,
    private readonly questions: ReadonlyMap<string, ExchangeQuestion>,
    private readonly concept: ExchangeConcept | undefined,
    private readonly rules: ExchangeRules,
    private readonly place: TalkPlace,
    private readonly devices: Pick<TugDevices, 'piano' | 'clock' | 'keyboard'> & { readonly naming?: NoteNaming },
    private readonly makeStaff: (chart: Chart, level?: Chart) => ExchangeStaff,
    private readonly handlers: ExchangeHandlers,
    private readonly door: Rect | undefined,
    visitor: string,
    seed: string,
    order: readonly string[],
    show: boolean,
    private readonly warmUp: ExchangeWarmUp | undefined,
    private readonly plays: Plays,
  ) {
    this.state = startExchange({ visitor, seed, questions: order }, rules);
    this.player = new ChartPlayer(devices.piano, devices.clock);
    this.showing = show;
    this.warmStage = warmUp ? 'plain' : null;
  }

  /** Starts the exchange: the visitor asks its first question at once. */
  static open(
    scene: Phaser.Scene,
    layer: Phaser.GameObjects.Container,
    input: {
      visitor: string; seed: string; questions: readonly ExchangeQuestion[]; rules: ExchangeRules; place: TalkPlace;
      devices: Pick<TugDevices, 'piano' | 'clock' | 'keyboard'> & { readonly naming?: NoteNaming };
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
    },
    handlers: ExchangeHandlers,
  ): ExchangeView {
    const charts = new Map(input.questions.map((q) => [q.pair, q]));
    const view = new ExchangeView(scene, layer, charts, input.concept, input.rules, input.place, input.devices, input.staff, handlers, input.door, input.visitor, input.seed, input.questions.map((q) => q.pair), input.show ?? false, input.warmUp, input.plays ?? playsPlainly);
    if (view.showing) view.beginShow();
    view.ask();
    return view;
  }

  /** What the exchange shows now, for the tests and the self-playing demo. */
  get view(): { showing: boolean; who: 'visitor' | 'student' | null; turn: number; pair: string | null; student: number; visitor: number; token: 'whole' | 'cracked' | 'visitor' | null; fact: string | null; done: ExchangeState['done']; staffPair: string | null; made: 'level' | 'next' | null; level: number | null; warmUp: 'plain' | 'changed' | 'echo' | null } {
    const pair = this.state.done ? null : this.state.questions[this.state.turns.length] ?? null;
    return {
      showing: this.showing, who: this.playingNow, turn: this.state.turns.length, pair, student: this.state.student, visitor: this.visitorTokens(),
      token: this.playingNow === 'student' && !this.warmStage ? tokenNow(this.wrong, this.rules) : null, fact: this.fact, done: this.state.done, staffPair: this.shownPair() ?? null,
      made: this.questions.get(this.shownPair() ?? '')?.made ?? null, level: this.concept?.level() ?? null, warmUp: this.warmStage,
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
    else if (e.key !== 'Tab') return false;
    return true;
  }

  /** A press on the screen: once the exchange is over it ends the view; the question is never skipped (AX-0). */
  press(): void {
    if (this.showing) this.stopShow();
    else if (this.state.done) this.finish();
  }

  /** The last line stands and waits for a press (`goOnByKey`). */
  get atEnd(): boolean {
    return this.state.done !== undefined && !this.showing;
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
    if (this.done || this.fact !== null) return;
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
    if (this.warmStage === 'echo') this.warmStage = 'changed';
    if (this.showing) this.beginShow();
    this.ask();
  }

  /** The tests and the demo: Kiur's showing ends now, as a key or a press ends it. */
  skipShow(): void {
    if (this.showing) this.endShow();
  }

  /** The tests and the demo: the visitor's playing ends now, as if it had been played. */
  endPhrase(): void {
    if (!this.player.isPlaying) return;
    this.player.stop();
    this.afterVisitor();
  }

  clear(): void {
    this.objects.forEach((o) => o.destroy());
    this.objects.length = 0;
    this.staff?.view.destroy();
    this.staff = null;
  }

  redrawIn(layer: Phaser.GameObjects.Container): void {
    this.layer = layer;
    this.draw();
  }

  /** The scene closes under it: silence it and stop listening, with nothing more kept. */
  stop(): void {
    this.done = true;
    this.halt();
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
    const pair = this.shownPair();
    return pair === undefined ? undefined : this.questions.get(pair)?.turn;
  }

  private turn(): TurnCharts | undefined {
    const warm = this.warmTurn();
    if (warm) return warm;
    const pair = this.state.questions[this.state.turns.length];
    return pair === undefined ? undefined : this.questions.get(pair)?.turn;
  }

  private halt(): void {
    this.playingNow = null;
    this.timer?.remove();
    this.timer = null;
    this.follow?.remove();
    this.follow = null;
    this.player.stop();
    this.controller?.dispose();
    this.controller = null;
    tellAwaited(this.scene, null);
    this.silenceShow();
    this.stopKeys?.();
    this.stopKeys = null;
    this.stopTurnKeys?.();
    this.stopTurnKeys = null;
  }

  /** The visitor plays the question; its box follows the note it plays. */
  private ask(): void {
    const turn = this.turn();
    if (!turn) return this.finish();
    this.fact = null;
    this.played = null;
    this.wrong = this.firstTry = this.notes = this.outOfTurn = this.echoes = 0;
    this.playingNow = 'visitor';
    // a key before the answer shows is out of turn (ft_1_21.AC36): counted, never judged
    this.stopTurnKeys?.();
    this.stopTurnKeys = this.devices.keyboard.onNote((event) => {
      if (event.kind === 'on' && event.velocity > 0 && !this.showing && this.playingNow !== 'student') this.outOfTurn += 1;
    });
    this.draw();
    this.handlers.playing(true);
    // Kiur shows both sides plainly; the visitor asks by its own nature (ft_1_82.AC15)
    const { notes, lengthMs } = (this.showing ? playsPlainly : this.plays)(turn.question);
    let hopped = false;
    this.player.start(notes, lengthMs, () => this.afterVisitor());
    this.follow = this.scene.time.addEvent({
      delay: FOLLOW_MS, loop: true, callback: () => {
        const at = this.player.elapsedMs();
        if (at === null || !this.staff) return;
        const now = notes.filter((n) => n.startMs <= at).at(-1);
        const on = now?.noteIndexes.map((i) => turn.questionOnStaff[i]!) ?? null;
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
    const steps = showSteps(ordered, this.rules);
    this.playingNow = 'student';
    this.wrong = 0;
    const progress: NoteProgress[] = turn.answer.notes.map(() => 'pending');
    const retried: boolean[] = turn.answer.notes.map(() => false);
    const awaitingOf = (i: number): readonly number[] => steps.slice(i).find((s) => s.kind === 'key')?.noteIndexes ?? [];
    this.played = { noteProgress: [...progress], awaiting: awaitingOf(0), retried: [...retried] };
    this.draw();
    steps.forEach((step, i) => {
      this.showTimers.push(this.scene.time.delayedCall(SHOW_STEP_MS * (i + 1), () => this.showStep(step, progress, retried, awaitingOf(i + 1))));
    });
    this.showTimers.push(this.scene.time.delayedCall(SHOW_STEP_MS * (steps.length + 1) + FACT_MS, () => {
      this.handlers.shown?.();
      this.endShow();
    }));
  }

  private showStep(step: ShowStep, progress: NoteProgress[], retried: boolean[], next: readonly number[]): void {
    const { piano } = this.devices;
    for (const midi of step.midis) {
      piano.noteOn(midi, PLAYBACK_VELOCITY);
      this.sounding.add(midi);
    }
    this.showTimers.push(this.scene.time.delayedCall(SHOW_STEP_MS - 80, () => step.midis.forEach((m) => {
      piano.noteOff(m);
      this.sounding.delete(m);
    })));
    if (step.kind === 'wrong') {
      this.wrong = step.wrong;
      this.showWrongKey(step.midis[0], step.noteIndexes);
      this.draw();
      return;
    }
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
        tellAwaited(this.scene, awaitedStep(turn.answer, state, mark), turn.answer);
        this.showAnswer();
      },
      onJudged: (event: NoteJudged, state) => {
        this.staff?.view.breathe(false);
        if (event.verdict === 'wrong') {
          this.wrong += 1;
          if (isEcho(turn.question, turn.answer, state.awaiting, event.midi)) this.echoes += 1;
          this.showWrongKey(event.midi, state.awaiting);
          this.drawToken();
        } else {
          this.notes += 1;
          if (event.firstTry) this.firstTry += 1;
          this.staff?.view.setPlayed(null);
        }
      },
      onCompleted: () => {
        this.heard = null;
        this.keepHeard(heard, turn);
        this.afterAnswer();
      },
      onEvents: (events) => {
        heard.push(...events);
        const log = contextOf(this.scene)?.timingLog;
        if (log) for (const event of events) log.judged(event);
        // the notes read go to the player's note record, the values and steps to their ladders (ft_1_51 rule 1, ft_1_21.AC29)
        notesRead(events);
      },
    });
    tellAwaited(this.scene, awaitedStep(turn.answer, this.controller.getState(), mark), turn.answer);
    this.draw();
  }

  /** The answer's notes as judged, on the staff's own notes. */
  private showAnswer(): void {
    const turn = this.shownTurn();
    if (!this.staff || !turn || !this.played) return;
    const progress: NoteProgress[] = turn.staff.notes.map(() => 'pending');
    const retried: boolean[] = turn.staff.notes.map(() => false);
    turn.answerOnStaff.forEach((at, i) => {
      progress[at] = this.played!.noteProgress[i] ?? 'pending';
      retried[at] = this.played!.retried?.[i] ?? false;
    });
    this.staff.view.applyProgress(progress, this.played.awaiting.map((i) => turn.answerOnStaff[i]!), retried);
    this.drawToken();
  }

  /** A wrong key: the key played, faint, with its name beside the awaited note (Learn's mark). */
  private showWrongKey(midi: number, awaiting: readonly number[]): void {
    const turn = this.turn();
    if (!this.staff || !turn) return;
    const onStaff = awaiting.map((i) => turn.answerOnStaff[i]!);
    const mark = playedMark(this.staff.layout, turn.staff, onStaff, midi);
    this.staff.view.setPlayed(mark, mark ? noteLabel(mark.spelling, this.devices.naming ?? 'B') : '');
  }

  private afterAnswer(): void {
    this.controller?.dispose();
    this.controller = null;
    tellAwaited(this.scene, null);
    this.playingNow = null;
    // the warm-up is no turn: nothing won or lost
    const warmed = this.warmStage !== null;
    if (!warmed) this.state = answer(this.state, { wrong: this.wrong, firstTry: this.firstTry, notes: this.notes, outOfTurn: this.outOfTurn, echoes: this.echoes }, this.rules);
    // the count only (d312): notes right at the first key of the notes
    this.fact = `${this.firstTry}/${this.notes}`;
    this.staff?.view.setPlayed(null);
    this.draw();
    this.timer = this.scene.time.delayedCall(this.state.done ? END_MS : FACT_MS, () => {
      this.timer = null;
      if (this.done) return;
      if (warmed) this.warmStage = null;
      if (this.state.done) this.finish();
      else this.ask();
    });
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.halt();
    this.clear();
    this.handlers.playing(false);
    this.handlers.ended(this.state);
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

  private tokenImage: PixelImage | null = null;
  private leaf: Phaser.GameObjects.Graphics | null = null;

  /** The token over the cursor's note while the answer is played: whole, cracked, or gone at the visitor's wrong key. */
  private drawToken(): void {
    this.tokenImage?.destroy();
    this.tokenImage = null;
    const turn = this.turn();
    if (this.playingNow !== 'student' || this.warmStage || !this.staff || !turn || !this.played) return;
    const token = tokenNow(this.wrong, this.rules);
    if (token === 'visitor') return;
    const awaited = this.played.awaiting.map((i) => turn.answerOnStaff[i]!);
    const glyph = this.staff.layout.notes.find((n) => awaited.includes(n.index));
    if (!glyph) return;
    const top = this.staff.layout.systems[glyph.system]!.staves[glyph.staff]!.topLineY;
    const S = this.staff.layout.staffSpace;
    const bitmap = exchangeToken(token === 'cracked');
    const at = this.cell(this.staff.view.origin.x + glyph.column, this.staff.view.origin.y + top - 1.6 * S);
    this.tokenImage = this.add(new PixelImage(this.scene, at.x - Math.floor(bitmap.width / 2), at.y - bitmap.height, bitmap).setName('exchangeToken'));
  }

  /** Graphics in the screen's pixels from (x, y), inside the layer. */
  private sharp(x: number, y: number, name: string): Phaser.GameObjects.Graphics {
    const scale = this.layer.scaleX || 1;
    return this.add(this.scene.add.graphics().setName(name)).setPosition((x - this.layer.x) / scale, (y - this.layer.y) / scale).setScale(1 / scale);
  }

  /** The tally at the right end of the strip over the staff: the visitor's rings, then the student's, a won token a coin in its ring. */
  private drawTally(): void {
    if (!this.staff) return;
    const { area } = this.staff;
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
    if (!this.staff || !this.concept) return;
    const { area, layout, view } = this.staff;
    const level = this.concept.level();
    const plate = conceptPlate({ width: area.w, height: area.h }, this.concept.ladder, level, this.concept.top);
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

  private draw(): void {
    this.objects.forEach((o) => o.destroy());
    this.objects.length = 0;
    this.tokenImage = null;
    this.leaf = null;
    this.staff?.view.destroy();
    this.staff = null;
    if (this.done) return;
    const turn = this.shownTurn();
    // a press anywhere is the exchange's, the corner Back's aside: the scene under it takes none while it is open
    overlayCatcher(this.scene, (o) => this.add(o), this.place.area, this.door, () => this.press());
    if (!turn) return;
    // the warm-up's staff stands still from the pair as written to the pair changed: only the changed note moves
    this.staff = this.makeStaff(turn.staff, this.warmStage === 'plain' ? this.warmUp?.changed.staff : undefined);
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
      if (!this.warmStage) view.setHidden(turn.answerOnStaff);
    } else {
      view.setCursorInk(null);
      this.showAnswer();
      // the lit note breathes until the first key, as at a lesson's start: your turn
      if (this.playingNow === 'student' && !this.showing) view.breathe(true);
    }
    this.drawTally();
    this.drawConcept();
    if (this.fact !== null) {
      // the count, on a chip just over the staff, at the answer's side (d312)
      const chip = markChipBitmap(this.fact);
      const at = this.cell(this.staff.area.x + this.staff.area.w * 0.7, this.staff.area.y);
      this.add(new PixelImage(this.scene, at.x - Math.floor(chip.width / 2), at.y - chip.height - 3, chip).setName('exchangeFact'));
    }
    this.drawToken();
  }
}
