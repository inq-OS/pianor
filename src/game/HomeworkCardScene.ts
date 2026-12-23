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
}

/** The card: its size, its room inside, a line's height and its buttons' (layout cells), and the room under it for the strip. */
const CARD = { w: 190, h: 74, pad: 8, row: 11, button: { w: 56, h: 14, gap: 6 }, foot: 20 } as const;
/** A press on Send this soon after the card opened is a double tap, never a send (d293). */
const DOUBLE_TAP_MS = 600;
/** How long the card says it was sent before it closes (ms). */
const SENT_MS = 1600;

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
  private state: 'reading' | 'ready' | 'sending' | 'sent' | 'full' | 'failed' = 'reading';
  /** The helper as it would be sent: its due day is told before the send. */
  private told: Helper | null = null;
  private openedAt = 0;

  constructor() {
    super('homeworkCard');
  }

  init(data: HomeworkCardData): void {
    this.card = data;
    this.state = 'reading';
    this.told = null;
    this.openedAt = 0;
  }

  override create(): void {
    this.scene.bringToTop();
    this.openedAt = this.time.now;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.pointerOnButton(p) && !this.onCard(p)) this.back();
    });
    this.events.once('shutdown', () => settleOverlay('homeworkCard', CANCELLED, this));
    super.create();
    void this.read();
  }

  /** The due day, and whether a place is free for another helper. */
  private async read(): Promise<void> {
    const { player, draft } = this.card;
    const ask = helperAskOf(draft);
    const curriculum = await contextOf(this).profiles.curriculumOf(player).catch(() => null);
    if (!this.scene.isActive()) return;
    if (curriculum === null || ask === null) this.state = 'failed';
    else {
      this.told = homeworkPreview(curriculum, player, ask, draft.barCount, dayString(new Date()));
      this.state = this.told === null ? 'full' : 'ready';
    }
    this.redraw();
  }

  protected override back(): void {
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
    const { draft, player } = this.card;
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
    line(0, t('homework'), C.redDark, left + (icon ? icon.width + 4 : 0));
    this.button({ x: box.x + box.w - 9, y: box.y + 9, width: 14, height: 14, look: 'ink', label: t('homework.close'), icon: TOOL_ICONS.close, iconOnly: true, tooltip: t('homework.close'), onClick: () => this.back() });
    const { pieces, profiles } = contextOf(this);
    if (this.state === 'sent') {
      line(1, t('homework.sent', { name: profiles.profiles.find((p) => p.id === player)?.name ?? '' }), C.ink);
      return;
    }
    const chart = pieces.find(draft.piece)?.chart;
    const bars = ask ? t('homework.bars', { from: ask.from, to: ask.to }) : '';
    line(1, `${clipToWidth(chart ? pieceTitle(chart) : draft.piece, room - width(`, ${bars}`), width)}, ${bars}`, C.ink);
    if (this.state === 'full' || this.state === 'failed') {
      line(2, t(this.state === 'full' ? 'homework.full' : 'admin.failed'), C.redDark);
      return;
    }
    line(2, t(`homework.hand.${draft.hand}`), C.ink);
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
    if (this.state !== 'ready' || ask === null || this.time.now - this.openedAt < DOUBLE_TAP_MS) return;
    this.state = 'sending';
    this.redraw();
    this.state = await sendHomework(contextOf(this).profiles, player, ask, draft.barCount, dayString(new Date()));
    if (!this.scene.isActive()) return;
    this.redraw();
    if (this.state === 'sent') this.time.delayedCall(SENT_MS, () => this.close('sent'));
  }
}
