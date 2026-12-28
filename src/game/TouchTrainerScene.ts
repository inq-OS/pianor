import { asWrittenPlan, keyFor, octavesOff } from '../core/piano/standIn';
import type { WrongReason } from '../core/judge/types';
import { layoutForSettings } from '../core/layout/staffSettings';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { playedMark } from '../core/layout/playedMark';
import { touchMarks, type TouchMark } from '../core/layout/touchMarks';
import type { StaffLayout } from '../core/layout/staffTypes';
import { noteLabel } from '../core/text/noteName';
import { displayText } from '../core/text/language';
import { t } from '../core/text/strings';
import { ItemTally } from '../core/trainer/practiceRecord';
import { roundResultLine } from '../core/trainer/trainerResult';
import { TRAINER_TOUCHES, TouchRound, type TouchChoice } from '../core/trainer/touchTrainer';
import { startScene } from './scenes';
import { PIANO_SHIFT } from '../core/piano/shiftWatch';
import { watchPianoShift } from './pianoShift';
import { contextOf } from './context';
import { C } from './ui/pixel/palette';
import { PixelScene, type MarkPart, type ToolbarItem } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { StaffView } from './ui/staff/StaffView';
import { watchKeyBash } from './practice/bashDoor';

/** The line under the top: the round's result once it is over (a wrong key is shown on the staff, d312). */
/** A tip's plate stands between the bar and the paper, clear of both. */
const TIP_Y = 22;
const WORDS_Y = 26;
/** The staff starts under the words, in art pixels, and fills the rest of the main area. */
const STAFF_TOP = 36;
/** After a round ends a key starts the next one, but not the key that ended it (ms of wall time). */
const AGAIN_PAUSE_MS = 1000;
const LEVEL_RIGHT = 8;
const LEVEL_HALF = 10;

/** The sign of each touch on its toolbar button, as practice draws it under three notes. */
const TOUCH_SIGNS = { portato: TOOL_ICONS.touch, staccato: TOOL_ICONS.touchStaccato, legato: TOOL_ICONS.touchLegato } as const;

/**
 * The touch trainer (ft_1_60 slice 1): a five-finger line marked with the touch asked (portato, staccato or legato), played
 * in Wait mode at the student's own pace. Under each note a bar shows how long its key was held against its time to the next
 * note, with the asked touch's band on it (`core/layout/touchMarks.ts`): the student sees at once whether the key came up too
 * early, in the band or too late (d312: no words while playing). No lives: a wrong key is shown and waited past. The round
 * pays once, when its last key comes up or it is left. The rules are `core/trainer/touch.ts` and `touchTrainer.ts`.
 */
export class TouchTrainerScene extends PixelScene {
  /** A screen of the application layer (d338): its words and icons sharp. */
  protected override sharpText = true;
  protected override keyboardNavigation = false;
  protected override autoPlayHere = true;

  private choice: TouchChoice = { touch: 'portato', hand: 'RH' };
  private round!: TouchRound;
  private staff: StaffView | null = null;
  /** The wrong key on the staff beside the awaited note (d312), until the next right key. */
  /** The tip shown while the sign of a piano on Transpose is new to this player (d312). */
  markTip: string | null = null;
  private playedWrong: { midi: number; reason: WrongReason } | null = null;
  private level: readonly MarkPart[] | null = null;
  private readonly asked = new ItemTally();
  private overAtMs: number | null = null;
  private roundCount = 0;
  private leaving = false;
  private unsubscribe: (() => void) | null = null;
  /** The live fill and target point (rule 7), a switch: `AX-3 provisional:` on by default, not saved, kept while on this screen. */
  private help = true;
  /** The layout drawn and whether a key filled its bar last frame, so a frame draws the bars again only while one fills. */
  private layoutNow: StaffLayout | null = null;
  private filling = false;
  /** The marks drawn (for tests). */
  get marksShown(): readonly TouchMark[] {
    return this.staff?.touchMarksShown ?? [];
  }

  constructor() {
    super('touchTrainer');
  }

  override create(): void {
    this.leaving = false;
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    this.events.once('shutdown', () => {
      contextOf(this).awaited?.(null);
      this.stopListening();
      this.settle();
    });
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
    const play = this.round.play();
    const chart = this.round.chart;
    // the keys awaited, for the power user's auto-player (ft_1_57.AC5)
    contextOf(this).awaited?.(state.done ? null : { keys: play.awaiting.map((i) => chart.notes[i]!.midi), id: `${this.roundCount}:${play.stepIndex}` });
    this.drawPot(this.round.worth);
    // after the round, one objective line: the notes played with the asked touch, of the line's, and the XP
    if (this.overAtMs !== null) this.label(0, WORDS_Y, roundResultLine({ unit: 'notes', right: state.right, total: chart.notes.length, xp: state.xp }), C.white).centerAt(width / 2);
    else if (this.markTip !== null) this.markTipAt(width / 2, TIP_Y, this.markTip);
    if (this.level !== null) this.markLine(width - LEVEL_RIGHT - LEVEL_HALF, WORDS_Y, this.level, C.gold);

    const top = this.mainTop + STAFF_TOP * scale;
    const height = Math.max(1, (this.mainRows - STAFF_TOP - 4) * scale);
    const options = { viewport: { width: this.scale.width, height }, ...staffSpaceLimits(this.scale.zoom), touchRoom: true, staffGap: profiles.staffGap, noteNaming: profiles.noteNaming };
    const layout = layoutForSettings(chart, options, profiles.staffSettings);
    this.staff = new StaffView(this, layout, undefined, { noteNames: false, fingers: false }, { x: 0, y: top }, []);
    this.staff.setPianoShift(PIANO_SHIFT.shift);
    this.staff.setStandIns(octavesOff(chart, asWrittenPlan()));
    this.staff.applyProgress(play.noteProgress, play.awaiting, play.retried);
    if (this.playedWrong) {
      const mark = playedMark(layout, chart, play.awaiting, this.playedWrong.midi);
      this.staff.setPlayed(mark, mark ? noteLabel(mark.spelling, profiles.noteNaming) : '', this.playedWrong.reason === 'wrong-octave');
    }
    // the hold bars over the notes (rule 3); the line is three bars, one page
    this.layoutNow = layout;
    this.drawMarks(this.help ? this.round.live(this.playTime(contextOf(this).audio.clock.nowMs())) : new Map());
    this.staff.tintByTouch(this.staff.touchMarksShown);
  }

  /** Every frame: while a key is down its bar fills (rule 7), at the pace of the round so far. */
  override update(): void {
    if (!this.help || !this.staff || this.overAtMs !== null) return;
    const live = this.round.live(this.playTime(contextOf(this).audio.clock.nowMs()));
    if (live.size === 0 && !this.filling) return;
    this.drawMarks(live);
  }

  private drawMarks(live: ReadonlyMap<number, number>): void {
    if (!this.staff || !this.layoutNow) return;
    this.filling = live.size > 0;
    const help = this.help ? { live } : null;
    this.staff.setTouchMarks(touchMarks(this.layoutNow, this.round.chart, this.round.state().touches, this.choice.touch, new Set(), help, this.round.paceMs));
  }

  /** A new round of the current choice: the cursor on the first note, nothing paid. */
  private startRound(): void {
    this.settle();
    this.stopListening();
    this.playedWrong = null;
    this.markTip = null;
    this.overAtMs = null;
    this.level = null;
    this.roundCount += 1;
    this.round = new TouchRound(this.choice, this.exercisePay());
    this.asked.show(this.round.item, this.playNow());
    this.unsubscribe = contextOf(this).keyboard.onNote((event) => {
      if (!this.scene.isActive()) return;
      if (this.overAtMs !== null) {
        if (event.kind === 'on' && event.velocity > 0) this.againIfOver();
        return;
      }
      const before = this.round.play();
      const result = this.round.press({ ...event, timeMs: this.playTime(event.timeMs) });
      if (result.verdict === 'ignored' || result.verdict === 'over') return;
      const note = before.awaiting.length === 1 ? this.round.chart.notes[before.awaiting[0]!]!.midi : null;
      if (result.verdict !== 'released') this.markTip = watchPianoShift(this, { source: event.source, midi: event.midi, verdict: result.verdict, stepIndex: before.stepIndex, run: `touch${this.roundCount}` }, note, note === null ? null : keyFor(note));
      if (result.verdict === 'wrong') {
        this.playedWrong = { midi: result.midi, reason: result.reason };
        this.asked.miss();
      } else if (result.verdict === 'correct') this.playedWrong = null;
      // the round is over once the last key is up: every hold is known
      if (this.round.finished) {
        this.overAtMs = this.playNow();
        // a line with no note in the asked touch does not show it
        if (this.round.right === 0) this.asked.miss();
        this.asked.right(this.playNow());
        this.level = this.settle() ?? this.level;
      }
      this.redraw();
    });
    this.redraw();
  }

  /** Pay the round once, ended or left; returns the rank or skill level reached, null when none. */
  private settle(): readonly MarkPart[] | null {
    if (!this.round || this.round.settled) return null;
    const { profiles } = contextOf(this);
    const before = profiles.progress;
    this.round.settle();
    // the line played or left goes into the practice record, whose days the pay reads (ft_0_10.AC11)
    void contextOf(this).profiles.keepAnswers(this.asked.take(), false);
    return this.risen(before);
  }

  private againIfOver(): void {
    if (this.overAtMs !== null && this.playNow() - this.overAtMs >= AGAIN_PAUSE_MS) this.startRound();
  }

  private choose(change: Partial<TouchChoice>): void {
    this.choice = { ...this.choice, ...change };
    this.startRound();
  }

  /** The touch and the hand, each a new round; after a round, the loop starts another. */
  protected override toolbarItems(): ToolbarItem[] {
    const { choice } = this;
    const next = TRAINER_TOUCHES[(TRAINER_TOUCHES.indexOf(choice.touch) + 1) % TRAINER_TOUCHES.length]!;
    const items: ToolbarItem[] = [
      { label: displayText(t(`touch.${choice.touch}`)), value: displayText(t(`touch.${choice.touch}`)), icon: TOUCH_SIGNS[choice.touch], tooltip: t('touch.touchTip'), onClick: () => this.choose({ touch: next }) },
      { label: displayText(t(choice.hand === 'RH' ? 'shapes.rh' : 'shapes.lh')), value: displayText(t(choice.hand === 'RH' ? 'shapes.rh' : 'shapes.lh')), icon: choice.hand === 'RH' ? TOOL_ICONS.handRight : TOOL_ICONS.handLeft, tooltip: t('shapes.handTip'), onClick: () => this.choose({ hand: choice.hand === 'RH' ? 'LH' : 'RH' }) },
    ];
    items.push({ label: t('touch.helpTip'), icon: TOOL_ICONS.touchFill, iconOnly: true, active: this.help, tooltip: t('touch.helpTip'), onClick: () => {
      this.help = !this.help;
      this.redraw();
    } });
    if (this.overAtMs !== null) items.push({ label: displayText(t('theory.again')), icon: TOOL_ICONS.repeat, iconOnly: true, tooltip: t('theory.again'), main: true, goesOn: true, onClick: () => this.startRound() });
    return items;
  }

  /** With the band (ft_1_20): every choice and Again are actions. */
  protected override bandActions(): ToolbarItem[] {
    return this.toolbarItems();
  }

  private stopListening(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.stopListening();
    this.settle();
    startScene(this, 'profile');
  }
}
