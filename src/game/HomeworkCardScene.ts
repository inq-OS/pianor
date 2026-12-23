import { printedBar } from '../core/chart';
import { clipToWidth } from '../core/text/clip';
import { pieceTitle } from '../core/text/pieceTitle';
import { t, type StringKey } from '../core/text/strings';
import type { Helper } from '../core/plans/helper';
import { dayString } from '../io/teacher/teacherDesk';
import { contextOf } from './context';
import { CANCELLED, closeOverlay, settleOverlay, type OverlayOutcome } from './scenes';
import { helperAskOf, type HelperDraft } from './teacher/helperForm';
import { homeworkPreview, sendHomework } from './teacher/sendHomework';
import { C, PALETTE } from './ui/pixel/palette';
import { PixelScene } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { SharpImage } from './ui/sharp/SharpImage';
import { sharpIcon } from './ui/sharp/sharpIcons';

export interface HomeworkCardData {
  /** The player at the piano, who gets it. */
  player: string;
  draft: HelperDraft;
  /** The bars sent are not just the bars practised: one took its neighbour, a long section was cut. */
  cut: boolean;
}

/** The card: its size, its room inside, a line's height and its buttons' (layout cells), and the room under it for the strip. */
const CARD = { w: 190, h: 74, pad: 8, row: 11, button: { w: 56, h: 14, gap: 6 }, foot: 20 } as const;
/** A press on Send this soon after the card opened is a double tap, never a send (d293). */
const DOUBLE_TAP_MS = 600;
/** How long the card says it was sent before it closes (ms). */
const SENT_MS = 3000;

/**
 * Homework from the bars being practised (ft_1_55.AC17): a small card over the paused practice screen, whose staff shows the
 * bars, filled in with the hand, the plays and the day; Send writes it as the teacher's Helper page does, Change opens that
 * page with these numbers, and Esc or a press beside the card puts it away. Opened only past the teacher's password.
 */
export class HomeworkCardScene extends PixelScene {
  protected override sharpText = true;
  protected override framed = false;
  protected override keyboardNavigation = true;
  private card!: HomeworkCardData;
  private state: 'reading' | 'ready' | 'sending' | 'sent' | 'full' | 'same' | 'failed' = 'reading';
  /** The helper as it would be sent: its due day is told before the send. */
  private told: Helper | null = null;
  /** When the card opened (`performance.now`): the scene's own clock stands until its first frame. */
  private openedAt = 0;
  /** Counts the openings, so what an earlier card still waits for never lands on this one. */
  private opening = 0;

  constructor() {
    super('homeworkCard');
  }

  init(data: HomeworkCardData): void {
    this.card = data;
    this.state = 'reading';
    this.told = null;
    this.openedAt = performance.now();
    this.opening++;
  }

  override create(): void {
    this.scene.bringToTop();
    const { lock } = contextOf(this).teacher;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      lock.renew();
      if (!this.pointerOnButton(p) && !this.onCard(p) && !this.justOpened) this.back();
    });
    this.closeWhenLocked();
    this.events.once('shutdown', () => settleOverlay('homeworkCard', CANCELLED, this));
    super.create();
    void this.read();
  }

  private get justOpened(): boolean {
    return performance.now() - this.openedAt < DOUBLE_TAP_MS;
  }

  /** Her 30 minutes ran out under an open card: it goes, so a student left alone with it sends nothing. */
  private closeWhenLocked(): void {
    const left = contextOf(this).teacher.lock.unlockedFor();
    if (left > 0) this.time.delayedCall(left, () => this.closeWhenLocked());
    else this.close(CANCELLED);
  }

  /** The due day, and whether a place is free for another helper. */
  private async read(): Promise<void> {
    const { player, draft } = this.card;
    const { opening } = this;
    const ask = helperAskOf(draft);
    const curriculum = await contextOf(this).profiles.curriculumOf(player).catch(() => null);
    if (!this.scene.isActive() || opening !== this.opening) return;
    if (curriculum === null || ask === null) this.state = 'failed';
    else {
      const told = homeworkPreview(curriculum, player, ask, draft.barCount, dayString(new Date()));
      this.told = typeof told === 'string' ? null : told;
      this.state = typeof told === 'string' ? told : 'ready';
    }
    this.redraw();
  }

  protected override back(): void {
    // a card being saved stays until its outcome is known
    if (this.state === 'sending') return;
    this.close(this.state === 'sent' ? 'sent' : CANCELLED);
  }

  private close(result: OverlayOutcome<'homeworkCard'>): void {
    closeOverlay(this, 'homeworkCard', result);
  }

  private get box() {
    const { width, height } = this.px;
    return { x: Math.round((width - CARD.w) / 2), y: height - CARD.foot - CARD.h, w: CARD.w, h: CARD.h };
  }

  private onCard(p: Phaser.Input.Pointer): boolean {
    const at = this.artPoint(p), box = this.box;
    return at.x >= box.x && at.x < box.x + box.w && at.y >= box.y && at.y < box.y + box.h;
  }

  protected draw(): void {
    const { draft, player, cut } = this.card;
    const ask = helperAskOf(draft);
    const box = this.box;
    // the teacher's plain page (d338), cut to a card with an inked edge
    this.root.add(this.add.rectangle(box.x, box.y, box.w, box.h, PALETTE[C.cream]).setOrigin(0, 0).setStrokeStyle(1, PALETTE[C.ink]));
    const left = box.x + CARD.pad, room = box.w - 2 * CARD.pad;
    const width = (value: string) => this.textWidth(value);
    const line = (row: number, value: string, color: number, x = left) => this.label(x, box.y + 6 + row * CARD.row, value, color, { maxWidth: room - (x - left), shadow: false });
    // the sheet of the bubble's option, so the card reads as what was pressed
    const icon = sharpIcon('tool.homework');
    if (icon) this.root.add(new SharpImage(this, left, box.y + 5, icon, new Map([[C.white, C.ink], [C.gold, C.redDark]]), this.root.scaleX));
    const { pieces, profiles } = contextOf(this);
    const name = profiles.profiles.find((p) => p.id === player)?.name ?? '';
    const title = left + (icon ? icon.width + 4 : 0);
    line(0, clipToWidth(t('homework.for', { name }), box.x + box.w - 18 - title, width), C.redDark, title);
    this.button({ x: box.x + box.w - 9, y: box.y + 9, width: 14, height: 14, look: 'ink', label: t('homework.close'), icon: TOOL_ICONS.close, iconOnly: true, tooltip: t('homework.close'), onClick: () => this.back() });
    if (this.state === 'sent') {
      line(1, t('homework.sent', { name }), C.ink);
      return;
    }
    const chart = pieces.find(draft.piece)?.chart;
    const hand = `, ${t(`homework.hand.${draft.hand}`)}`;
    line(1, `${clipToWidth(chart ? pieceTitle(chart) : draft.piece, room - width(hand), width)}${hand}`, C.ink);
    // the bar numbers printed on the staff (a pick-up is bar 0)
    if (ask && chart) line(2, t(cut ? 'homework.cut' : 'homework.bars', { from: printedBar(chart, ask.from - 1), to: printedBar(chart, ask.to - 1) }), C.ink);
    if (this.state === 'full' || this.state === 'failed' || this.state === 'same') {
      line(3, t(this.state === 'failed' ? 'admin.failed' : `homework.${this.state}`), C.redDark);
      return;
    }
    const due = this.told?.due;
    const by = due ? ` ${t('homework.due', { date: t('stats.date', { day: Number(due.slice(8)), month: t(`month.${Number(due.slice(5, 7))}` as StringKey) }) })}` : '';
    line(3, `${t('homework.plays', { n: draft.plays })}${by}`, C.ink);
    const { w, h, gap } = CARD.button;
    const y = box.y + box.h - 6 - h / 2;
    const buttons: [string, boolean, () => void][] = [
      [t('teacher.snippet.send'), this.state !== 'ready', () => void this.send()],
      [t('teacher.snippet.change'), this.state === 'sending', () => this.close('change')],
    ];
    buttons.forEach(([label, disabled, onClick], k) => this.button({ x: left + k * (w + gap) + w / 2, y, width: w, height: h, look: 'ink', inkBox: true, label, disabled, onClick }));
  }

  private async send(): Promise<void> {
    const { player, draft } = this.card;
    const ask = helperAskOf(draft);
    if (this.state !== 'ready' || ask === null || this.justOpened) return;
    // the timer stands while the laptop sleeps, her 30 minutes do not
    if (contextOf(this).teacher.lock.unlockedFor() <= 0) {
      this.close(CANCELLED);
      return;
    }
    const { opening } = this;
    this.state = 'sending';
    this.redraw();
    const outcome = await sendHomework(contextOf(this).profiles, player, ask, draft.barCount, dayString(new Date()));
    if (!this.scene.isActive() || opening !== this.opening) return;
    this.state = outcome;
    this.redraw();
    if (this.state === 'sent') this.time.delayedCall(SENT_MS, () => this.close('sent'));
  }
}
