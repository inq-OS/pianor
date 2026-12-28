import { asWrittenPlan, octavesOff } from '../core/piano/standIn';
import { lessonChart } from '../core/lessons/chart';
import { ShoulderRun, type ShoulderDot, type ShoulderNow } from '../core/recall/shoulder';
import type { RecallCard } from '../core/recall/cards';
import { layoutForSettings, layoutWholeOnPaper } from '../core/layout/staffSettings';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { ART_DETAIL } from '../core/layout/frame';
import { MARK } from '../core/text/marks';
import { t } from '../core/text/strings';
import type { LessonItem } from '../core/lessons/lesson';
import { playedSoFar, soundsOf, type Heard } from '../core/lessons/sounds';
import { strikeLeft, strikeBegun, strikeOthers } from '../core/lessons/strikes';
import { cardLine, keysWaiting, lessonOfCard, drawGiven, drawRead, drawWrong, LESSON_FINGERS, type WrongNow } from './lessonAsk';
import { shortFormItem } from './lessonContent';
import { startScene } from './scenes';
import type { KeriScreen } from './visit/islandVisit';
import { contextOf } from './context';
import { exampleRate, exampleSpeedItem } from './exampleSpeed';
import { watchKeyBash } from './practice/bashDoor';
import { C } from './ui/pixel/palette';
import type { Bitmap } from './ui/pixel/bitmap';
import { KIUR_PERCHED } from './ui/pixel/kiur/kiurFrames';
import { KIUR_SIZE } from './ui/pixel/kiur/kiurModel';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { ICONS } from './ui/pixel/iconArt';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { StaffView } from './ui/staff/StaffView';

/** The screens Kiur's asking returns to. */
export type ShoulderBack = 'profile' | 'road' | KeriScreen;

export interface KiurAsksData {
  /** The cards due, most overdue first (`ProfileService.dueCards`); the scene asks the first few (`SHOULDER_RULES`). */
  cards: RecallCard[];
  /** Where leaving goes: the room (the default), the road (a review node, ft_1_45 rule 4), or the scene Kiur came to (rule 1). */
  back?: ShoulderBack;
}

/** The card's mark line and the dots at the top (art pixels from the main area's top). */
const LINE_Y = 6;
/** The staff starts under the line, right of Kiur, and fills the rest of the main area. */
const STAFF_TOP = 22;
/** Kiur's notes: one this long (ms of wall time), after a short breath before the first. */
const NOTE_MS = 700;
const START_MS = 500;
/** A wrong key flashes red this long (ms of wall time). */
const WRONG_FLASH_MS = 700;
/** How long the last answer stands when the visit raised a skill or the rank. */
const ROSE_MS = 2000;
/** The dots of the visit: right at the first try, missed, not answered yet (d312: marks, no words). */
const DOT: Record<ShoulderDot, { mark: string; colour: number }> = {
  right: { mark: MARK.right, colour: C.green },
  miss: { mark: MARK.wrong, colour: C.red },
  open: { mark: '•', colour: C.dim },
};

/**
 * Kiur asks on the shoulder (ft_1_46): the cards due today, at most three, each answered on the keys. The card's mark (the
 * lesson's check line: ½▲, 1▲, the scale) shows by Kiur, its note on the staff and a "?" where the answer goes. A wrong key
 * keeps the miss and Kiur plays the answer, which the student copies with each awaited key lit; then the next card. The
 * dots count the visit. Back, Esc or a bash on the keys sends him off at once: the answers given are kept, the rest stay
 * due. The rules are `core/recall/shoulder.ts`; this scene plays, lights and draws them.
 *
 * `AX-3 provisional:` a screen of its own over the sky, not yet Kiur perched on the room's shoulder; plain, for the painter
 * to dress. TODO(painter, R3) in ft_1_46.
 */
export class KiurAsksScene extends PixelScene {
  /** A screen of the application layer (d338): marks and the staff sharp, Kiur pixel. */
  protected override sharpText = true;
  protected override autoPlayHere = true;
  /** Cards begun on this visit: the auto-player's step ids change with each (ft_1_57.AC5). */
  private cardsBegun = 0;
  protected override keyboardNavigation = false;

  private run!: ShoulderRun;
  /** Answers already handed to the save. */
  private saved = 0;
  private backTo: ShoulderBack = 'profile';
  private staff: StaffView | null = null;
  private unsubscribe: (() => void) | null = null;
  /** What Kiur is playing of the answer (or of a `hear` card's notes): the notes by index, and their keys; null when he is not. */
  private playing: { at: readonly number[]; keys: readonly number[] } | null = null;
  private playTimers: Phaser.Time.TimerEvent[] = [];
  private timers: Phaser.Time.TimerEvent[] = [];
  private wrongUntil = 0;
  private wrongKey = 0;
  /** The card as it stood when its first wrong key came: it is seen with that key before the copy begins. */
  private missed: ShoulderNow | null = null;

  constructor() {
    super('kiurAsks');
  }

  init(data: KiurAsksData): void {
    // a finished card pays once, as a line read (ft_0_10.AC10)
    this.riseFrom();
    const pay = this.linePay();
    // a miss plays the card's lesson's short form (core_17 rule 6)
    this.run = new ShoulderRun(data.cards ?? [], `shoulder-${Date.now()}`, pay, () => this.playNow(), () => new Date().toISOString(), shortFormItem);
    this.saved = 0;
    this.playing = null;
    this.wrongUntil = 0;
    this.backTo = data.back ?? 'profile';
  }

  override create(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    this.events.once('shutdown', () => this.stop());
    watchKeyBash(this, contextOf(this).keyboard, () => this.leave());
    this.unsubscribe = contextOf(this).keyboard.onNote((event) => {
      if (!this.scene.isActive()) return;
      // a key while Kiur plays ends his playing: the student is ready to copy
      if (this.playing !== null) {
        if (event.kind === 'on' && event.velocity > 0) this.stopPlaying();
        else return;
      }
      const before = this.run.current();
      const result = this.run.press(event);
      if (result.verdict === 'ignored') return;
      this.keepAnswers();
      // a right key ends the red at once: it would stand by the next note awaited
      this.wrongUntil = 0;
      this.missed = result.verdict === 'wrong' && before?.phase === 'ask' ? before : null;
      if (result.verdict === 'wrong') {
        this.wrongUntil = this.playNow() + WRONG_FLASH_MS;
        this.wrongKey = result.midi;
        this.later(WRONG_FLASH_MS, () => this.redraw());
        // the first miss of a card: Kiur plays its answer, which the student copies (rule 3)
        if (before?.phase === 'ask') this.later(WRONG_FLASH_MS, () => this.playAnswer());
      } else if (result.cardDone) {
        // a level reached stays long enough to be read
        if (this.run.current() === null) this.later(this.roseOnVisit().length > 0 ? ROSE_MS : WRONG_FLASH_MS, () => this.leave());
        else this.later(0, () => this.startCard());
      }
      this.redraw();
    });
    super.create();
    this.startCard();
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
    const { profiles, lights } = contextOf(this);
    this.sky();
    const waiting = this.run.current();
    // the key awaited, for the power user's auto-player (ft_1_57.AC5); a key while Kiur plays stops him and counts, as a student's does
    const key = waiting?.item.answer[waiting.played];
    contextOf(this).awaited?.(waiting && key !== undefined ? { keys: [key], strike: strikeOthers({ ...waiting.item, played: waiting.played }), id: `${this.cardsBegun}:${waiting.phase}:${waiting.played}` } : null);
    lights.setLitKeys(this.playing?.keys ?? this.run.lit());
    // Kiur at the left, by the card's mark
    const kiurW = Math.ceil(KIUR_SIZE.w / ART_DETAIL);
    this.fineImage(4 * ART_DETAIL, (STAFF_TOP - 2) * ART_DETAIL, KIUR_PERCHED).setName('kiurShoulder');
    this.drawDots();
    const now = this.missed && this.playNow() < this.wrongUntil ? this.missed : waiting;
    // what the answers raised, once the last card is done, so it is never read as part of a question (ft_1_79)
    if (!now) return void this.markLine(width / 2, LINE_Y, this.roseOnVisit(), C.gold);
    this.markLine(width / 2, LINE_Y, this.lineParts(now), C.white);
    const asked = now.phase === 'ask';
    // the ask: the given note and the "?"; the copy: the given note and the whole answer, the cursor on the awaited one
    const chart = lessonChart({ ...now.item, played: asked ? now.played : now.item.answer.length }, true);
    const ties = now.item.ties ?? [], offset = chart.notes.length - now.item.answer.length - ties.length;
    const top = this.mainTop + STAFF_TOP * scale;
    const left = (kiurW + 8) * scale;
    const height = Math.max(1, (this.mainRows - STAFF_TOP - 4) * scale);
    const noteNames = lessonOfCard(now.card)?.letters === 'all';
    const options = { viewport: { width: this.scale.width - left, height }, nameRow: noteNames, ...staffSpaceLimits(this.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming };
    // a tune to find a place in is seen whole: no cursor turns its page
    const layout = (now.item.path ? layoutWholeOnPaper : layoutForSettings)(chart, options, profiles.staffSettings);
    this.staff = new StaffView(this, layout, undefined, { noteNames, ...LESSON_FINGERS }, { x: left, y: top }, []);
    this.staff.setStandIns(octavesOff(chart, asWrittenPlan()));
    const wrong: WrongNow | null = this.playNow() < this.wrongUntil ? { midi: this.wrongKey, layout, chart, naming: profiles.noteNaming } : null;
    if (asked && now.item.read) drawRead(this.staff, { ...now.item, played: now.played, slipped: now.slipped }, wrong, false);
    else if (asked) {
      const given = now.item.shown.length;
      drawGiven(this.staff, chart.notes.length, given, { ...now.item, played: now.played, slipped: now.slipped });
      this.drawAnswerSlot(layout, top, left, wrong !== null, keysWaiting({ ...now.item, played: now.played }), strikeBegun({ ...now.item, played: now.played }), now.item.under);
    } else if (now.item.read) {
      // his copy of a lesson's phrase with its own lengths, signs or repeats: the staff stands as it is written
      drawRead(this.staff, { ...now.item, played: this.playing?.at[0] ?? now.played, slipped: now.slipped }, wrong, true);
    } else {
      const at = (this.playing?.at ?? strikeLeft(now.item.answer.length, now.item.chords, now.played)).map((i) => offset + i);
      const right = (place: number) => (now.slipped.includes(place) ? 'retried' : 'correct');
      chart.notes.forEach((_, i) => this.staff!.setNoteState(i, i < offset || i >= offset + now.played ? 'pending' : right(i - offset)));
      // a tied note's second head, after all the others, is held on from the first
      ties.forEach((tie, i) => this.staff!.setNoteState(offset + now.item.answer.length + i, tie < now.played ? right(tie) : 'pending'));
      this.staff.setCursor(at.length > 0 ? at : null);
      drawWrong(this.staff, at, wrong);
    }
  }

  /** The visit's dots at the top right: one per card asked, left of the gear. */
  private drawDots(): void {
    const dots = this.run.dots();
    const right = this.px.width - 24;
    this.takeTop(right - dots.length * 9, dots.length * 9);
    dots.forEach((dot, i) => {
      const { mark, colour } = DOT[dot];
      this.label(right - (dots.length - i) * 9, LINE_Y, mark, colour).setName(`shoulderDot${i}`);
    });
  }

  /**
   * The card's mark line (d312): what it asks (½▲, 1▲, the scale icon before ▲), a `hear` card the ear;
   * while the answer is copied, listen again.
   */
  private lineParts({ card, phase, item }: { card: RecallCard; phase: 'ask' | 'copy'; item: LessonItem }): (string | Bitmap)[] {
    if (phase === 'copy') return [TOOL_ICONS.listenRepeat];
    if (card.ask.kind === 'hear') return [ICONS.ear];
    return cardLine(card, item);
  }

  /** A new card: a `hear` card's notes are played to it (rule 3); others wait for the answer. */
  private startCard(): void {
    this.cardsBegun += 1;
    const now = this.run.current();
    if (now?.card.ask.kind === 'hear') this.playHeard(now.item);
    this.redraw();
  }

  /** What a `hear` card asks back: the notes it gives, their keys lit, and then those to play, which light none. */
  private playHeard({ shown, given, answer, chords, read, ...rest }: LessonItem): void {
    if (read) return this.playNotes({ ...rest, answer, ...(chords ? { chords } : {}) }, 0);
    // a scale begins on the note given: it sounds once
    if (shown.length === 1 && answer[0] === shown[0] && !chords) return this.playNotes({ answer }, shown.length);
    const alone = (notes: readonly number[]) => notes.map(() => 1);
    this.playNotes({ answer: [...shown, ...answer], chords: [...(given ?? alone(shown)), ...(chords ?? alone(answer))] }, shown.length);
  }

  /** Kiur plays the answer to copy (the short form, `AX-3 provisional:` the item's own answer). */
  private playAnswer(): void {
    const now = this.run.current();
    if (now?.phase === 'copy') this.playNotes(now.item);
  }

  /** The card asks how long notes are held: its pace is the one asked. */
  private get timed(): boolean {
    return this.run.current()?.item.touch !== undefined;
  }

  /** Plays what sounded last again. */
  private sounds: (() => void) | null = null;

  /** Kiur plays `item`'s notes one after another, each lighting its key (the first `lit` of them; the others are for the student to find) and taking the staff's cursor. */
  private playNotes(item: Heard, lit = Infinity): void {
    const { piano } = contextOf(this).audio;
    this.stopPlaying();
    const { sounds, beats } = soundsOf(item), noteMs = this.timed ? NOTE_MS : NOTE_MS / exampleRate(this);
    this.sounds = () => this.playNotes(item, lit);
    for (const { notes, from, to, velocity } of sounds) {
      this.playTimers.push(
        this.time.delayedCall(START_MS + from * noteMs, () => {
          this.playing = { at: notes, keys: notes.filter((n) => n < lit).map((n) => item.answer[n]!) };
          notes.forEach((n) => piano.noteOn(item.answer[n]!, velocity));
          this.redraw();
        }),
        this.time.delayedCall(START_MS + to * noteMs, () => notes.forEach((n) => piano.noteOff(item.answer[n]!))),
      );
    }
    this.playTimers.push(this.time.delayedCall(START_MS + beats * noteMs, () => this.stopPlaying()));
  }

  private stopPlaying(): void {
    for (const timer of this.playTimers) timer.remove();
    this.playTimers = [];
    if (this.playing === null) return;
    this.playing = null;
    const { piano } = contextOf(this).audio;
    const now = this.run.current();
    for (const midi of [...(now?.item.shown ?? []), ...(now?.item.answer ?? [])]) piano.noteOff(midi);
    if (this.scene.isActive()) this.redraw();
  }

  /** The ear: Kiur plays again what is asked (a `hear` card's notes, the answer while it is copied). */
  private listenAgain(): void {
    const now = this.run.current();
    if (!now) return;
    // a phrase read from the staff sounds only as far as it was played: hearing it would answer it
    if (now.phase === 'copy') this.playNotes(now.item);
    else if (now.card.ask.kind === 'hear') this.playHeard(now.item);
    else if (now.item.read) this.playNotes(playedSoFar(now.item, now.played));
    else this.playNotes({ answer: now.item.shown, ...(now.item.given ? { chords: now.item.given } : {}) });
  }

  protected override toolbarItems(): ToolbarItem[] {
    return [{ label: t('ear.playAgain'), icon: ICONS.ear, iconOnly: true, tooltip: t('ear.playAgain'), onClick: () => this.listenAgain() }, exampleSpeedItem(this, () => { if (this.playing !== null) this.sounds?.(); else this.redraw(); }, this.timed)];
  }

  protected override bandActions(): ToolbarItem[] {
    return this.toolbarItems();
  }

  /** Hands the answers given since the last save to the knowledge document (rated, rescheduled, fitted when due). */
  private keepAnswers(): void {
    const answers = this.run.answers();
    if (answers.length === this.saved) return;
    const fresh = answers.slice(this.saved);
    this.saved = answers.length;
    void contextOf(this).profiles.reviewRecall(fresh);
  }

  private later(ms: number, then: () => void): void {
    this.timers.push(this.time.delayedCall(ms, then));
  }

  private stop(): void {
    contextOf(this).awaited?.(null);
    this.stopPlaying();
    for (const timer of this.timers) timer.remove();
    this.timers = [];
    this.unsubscribe?.();
    this.unsubscribe = null;
    contextOf(this).lights.setLitKeys([]);
  }

  /** One press sends Kiur off (rule 4): what was answered is kept, the rest stay due. */
  private leave(): void {
    this.keepAnswers();
    startScene(this, this.backTo, undefined);
  }
}
