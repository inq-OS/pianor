import { lessonChart } from '../core/lessons/chart';
import { ShoulderRun, type ShoulderDot } from '../core/recall/shoulder';
import type { RecallCard } from '../core/recall/cards';
import { layoutForSettings } from '../core/layout/staffSettings';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import type { StaffLayout } from '../core/layout/staffTypes';
import { ART_DETAIL } from '../core/layout/frame';
import { MARK } from '../core/text/marks';
import { t, type StringKey } from '../core/text/strings';
import { LESSONS, shortFormNotes } from './lessonContent';
import { startScene } from './scenes';
import { contextOf } from './context';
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
export type ShoulderBack = 'profile' | 'road' | 'knoll' | 'crossroads' | 'docks';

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
const VELOCITY = 90;
/** A wrong key flashes red this long (ms of wall time). */
const WRONG_FLASH_MS = 700;
const QUESTION_FILL = 0xe3ecf7;
const WRONG_FILL = 0xf4c7c3;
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
  /** Kiur is playing the answer (or a `hear` card's notes): the note by index, null when he is not. */
  private playing: number | null = null;
  private playTimers: Phaser.Time.TimerEvent[] = [];
  private timers: Phaser.Time.TimerEvent[] = [];
  private wrongUntil = 0;

  constructor() {
    super('kiurAsks');
  }

  init(data: KiurAsksData): void {
    // a finished card pays once, as a line read (ft_0_10.AC10)
    const pay = this.linePay();
    // a miss plays the card's lesson's short form (core_17 rule 6)
    this.run = new ShoulderRun(data.cards ?? [], `shoulder-${Date.now()}`, pay, () => performance.now(), () => new Date().toISOString(), shortFormNotes);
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
      if (result.verdict === 'wrong') {
        this.wrongUntil = performance.now() + WRONG_FLASH_MS;
        this.later(WRONG_FLASH_MS, () => this.redraw());
        // the first miss of a card: Kiur plays its answer, which the student copies (rule 3)
        if (before?.phase === 'ask') this.later(WRONG_FLASH_MS, () => this.playAnswer());
      } else if (result.cardDone) {
        if (this.run.current() === null) this.later(WRONG_FLASH_MS, () => this.leave());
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
    const now = this.run.current();
    // the key awaited, for the power user's auto-player (ft_1_57.AC5); a key while Kiur plays stops him and counts, as a student's does
    const key = now?.item.answer[now.played];
    contextOf(this).awaited?.(now && key !== undefined ? { keys: [key], id: `${this.cardsBegun}:${now.phase}:${now.played}` } : null);
    const shownNotes = now ? (now.phase === 'copy' ? now.item.answer : now.item.shown) : [];
    lights.setLitKeys(this.playing === null ? this.run.lit() : shownNotes.slice(this.playing, this.playing + 1));
    // Kiur at the left, by the card's mark
    const kiurW = Math.ceil(KIUR_SIZE.w / ART_DETAIL);
    this.fineImage(4 * ART_DETAIL, (STAFF_TOP - 2) * ART_DETAIL, KIUR_PERCHED).setName('kiurShoulder');
    this.drawDots();
    if (!now) return;
    this.markLine(width / 2, LINE_Y, this.lineParts(now.card, now.phase), C.white);
    const asked = now.phase === 'ask';
    // the ask: the given note and the "?"; the copy: the given note and the whole answer, the cursor on the awaited one
    const chart = lessonChart({ ...now.item, played: asked ? now.played : now.item.answer.length }, true);
    const offset = chart.notes.length - now.item.answer.length;
    const top = this.mainTop + STAFF_TOP * scale;
    const left = (kiurW + 8) * scale;
    const height = Math.max(1, (this.mainRows - STAFF_TOP - 4) * scale);
    const options = { viewport: { width: this.scale.width - left, height }, ...staffSpaceLimits(this.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming };
    const layout = layoutForSettings(chart, options, profiles.staffSettings);
    this.staff = new StaffView(this, layout, undefined, { noteNames: false, fingers: false }, { x: left, y: top }, []);
    const wrong = performance.now() < this.wrongUntil;
    if (asked) {
      const given = now.item.shown.length;
      chart.notes.forEach((_, i) => this.staff!.setNoteState(i, i < given ? 'pending' : 'correct'));
      this.drawQuestion(layout, top, left, wrong);
    } else {
      const at = offset + (this.playing ?? now.played);
      chart.notes.forEach((_, i) => this.staff!.setNoteState(i, i >= offset && i < offset + now.played ? 'correct' : 'pending'));
      this.staff.setCursor(at < chart.notes.length ? [at] : null);
      if (wrong) this.staff.flashWrong([at]);
    }
  }

  /** The visit's dots at the top right: one per card asked, left of the gear. */
  private drawDots(): void {
    const dots = this.run.dots();
    const right = this.px.width - 24;
    dots.forEach((dot, i) => {
      const { mark, colour } = DOT[dot];
      this.label(right - (dots.length - i) * 9, LINE_Y, mark, colour).setName(`shoulderDot${i}`);
    });
  }

  /** The "?" where the answer goes, after the notes on the staff (on the layer over the staff). */
  private drawQuestion(layout: StaffLayout, top: number, left: number, wrong: boolean): void {
    const last = layout.notes.at(-1);
    if (!last) return;
    const layer = this.overStaff();
    const k = 1 / this.px.scale;
    const S = layout.staffSpace * k;
    const lines = layout.staffLines.map((l) => (l.y + top - this.mainTop) * k);
    const y1 = Math.round(Math.min(...lines) - S), y2 = Math.round(Math.max(...lines) + S);
    const x = Math.round((last.x + left) * k + 3 * S), w = Math.round(2.4 * S);
    const g = this.add.graphics();
    layer.add(g);
    g.fillStyle(wrong ? WRONG_FILL : QUESTION_FILL, 1);
    g.fillRect(x, y1, w, y2 - y1);
    const mark = this.sceneText(0, 0, '?', { color: wrong ? C.red : C.blue });
    mark.setScale(2);
    mark.setPosition(Math.round(x + w / 2 - mark.width), Math.round((y1 + y2) / 2 - mark.height));
    layer.add(mark);
  }

  /**
   * The card's mark line (d312): a lesson's card its check line (½▲, 1▲, the scale icon before ▲), a `hear` card the ear;
   * while the answer is copied, listen again.
   */
  private lineParts(card: RecallCard, phase: 'ask' | 'copy'): (string | Bitmap)[] {
    if (phase === 'copy') return [TOOL_ICONS.listenRepeat];
    if (card.ask.kind === 'hear') return [ICONS.ear];
    const lesson = LESSONS.find((l) => `${l.id}#check` === card.id);
    if (!lesson) return ['?'];
    const text = t(lesson.check.line as StringKey);
    return lesson.check.items.kind === 'majorScale' ? [TOOL_ICONS.scale, text] : [text];
  }

  /** A new card: a `hear` card's notes are played to it (rule 3); others wait for the answer. */
  private startCard(): void {
    this.cardsBegun += 1;
    const now = this.run.current();
    if (now?.card.ask.kind === 'hear') this.playNotes(now.item.shown);
    this.redraw();
  }

  /** Kiur plays the answer to copy (the short form, `AX-3 provisional:` the item's own answer). */
  private playAnswer(): void {
    const now = this.run.current();
    if (now?.phase === 'copy') this.playNotes(now.item.answer);
  }

  /** Kiur plays `notes` one after another, each lighting its key and taking the staff's cursor. */
  private playNotes(notes: readonly number[]): void {
    const { piano } = contextOf(this).audio;
    this.stopPlaying();
    notes.forEach((midi, i) => {
      this.playTimers.push(
        this.time.delayedCall(START_MS + i * NOTE_MS, () => {
          this.playing = i;
          piano.noteOn(midi, VELOCITY);
          this.redraw();
        }),
        this.time.delayedCall(START_MS + (i + 1) * NOTE_MS - 50, () => piano.noteOff(midi)),
      );
    });
    this.playTimers.push(this.time.delayedCall(START_MS + notes.length * NOTE_MS, () => this.stopPlaying()));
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
    this.playNotes(now.phase === 'copy' ? now.item.answer : now.item.shown);
  }

  protected override toolbarItems(): ToolbarItem[] {
    return [{ label: t('ear.playAgain'), icon: ICONS.ear, iconOnly: true, tooltip: t('ear.playAgain'), onClick: () => this.listenAgain() }];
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
