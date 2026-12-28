import { t } from '../core/text/strings';
import { C } from './ui/pixel/palette';
import { PixelScene } from './ui/pixel/PixelScene';
import { guardAdmin } from './adminGuard';
import type { Bitmap } from './ui/pixel/bitmap';

const MARGIN = 6;
const TITLE_Y = 6;
const STATUS_X = 150;
const CARD = { w: 200, h: 58 };
const ANSWER_WIDTH = 40;
/** A button is its label and this much on each side, no wider. */
const SIDE_ROOM = 8;
/** An icon's room at a label's left: the button's own pad beside it (`PixelObjects`). */
const ICON_PAD = 3;

/** One button of a row laid out by `flow`. */
export interface FlowCell {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  icon?: Bitmap;
}

/**
 * An admin screen (ft_1_07): its title, what last happened at the top right, and the question card every critical action
 * asks on first (ft_1_07.AC15). While the card is up only Yes and No are drawn; Escape and Back answer No, and so does Enter
 * on a fresh card. Kept behind the admin password (ft_1_07.AC8).
 */
export abstract class AdminAskScene extends PixelScene {
  /** No player here yet (d088): the toolbar shows no name, rank, XP or settings. */
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  protected override pianoByLine = true;
  /** An administrative screen: the application layer, its words and icons sharp (d338). */
  protected override sharpText = true;
  /** What last happened (exported, deleted, why an import failed). */
  protected status = '';
  private asking: { question: string; yes: () => void } | null = null;

  protected abstract title(): string;
  /** The screen under the card. */
  protected abstract drawPage(): void;
  /** Where Back goes when no card is up. */
  protected abstract leave(): void;

  override create(): void {
    super.create();
    guardAdmin(this);
  }

  /** Clears the card; subclasses call it from their `init`. */
  protected reset(status = ''): void {
    this.status = status;
    this.asking = null;
  }

  protected override back(): void {
    if (this.asking) {
      this.asking = null;
      this.redraw();
      return;
    }
    this.leave();
  }

  /** A symbol on its own, not on a button (an indicator: power user, password), its top-left at `x`, `y`. */
  protected symbol(x: number, y: number, bitmap: Bitmap, tooltip?: string): void {
    const image = this.iconImage(x, y, bitmap);
    if (tooltip) image.setName(tooltip);
  }

  /** How wide a button must be to hold `label` and the action's symbol in front of it: no wider. */
  protected fit(label: string, icon?: Bitmap): number {
    return this.textWidth(label) + 2 * SIDE_ROOM + (icon ? icon.width + ICON_PAD : 0);
  }

  /**
   * `cells` from `left` along a row from `top`, each button as wide as its label, wrapping before `right`; `height` tall,
   * `gap` between them and, unless `rowGap` says less, between rows. Returns the row under the last one.
   */
  protected flow(cells: readonly FlowCell[], area: { left: number; right: number; top: number }, height: number, gap: number, rowGap = gap): number {
    let x = area.left;
    let top = area.top;
    for (const cell of cells) {
      const w = Math.min(this.fit(cell.label, cell.icon), area.right - area.left);
      if (x > area.left && x + w > area.right) {
        x = area.left;
        top += height + rowGap;
      }
      this.button({
        x: x + w / 2, y: top + height / 2, width: w, height, label: cell.label, onClick: cell.onClick,
        ...(cell.disabled ? { disabled: true } : {}), ...(cell.icon ? { icon: cell.icon } : {}),
      });
      x += w + gap;
    }
    return cells.length ? top + height + rowGap : top;
  }

  /** Puts `question` up; Yes runs `yes`. */
  protected ask(question: string, yes: () => void): void {
    this.asking = { question, yes };
    this.status = '';
    this.redraw();
  }

  protected draw(): void {
    const { width } = this.px;
    this.sky();
    this.label(this.titleX(MARGIN), TITLE_Y, this.title(), C.gold, { big: true });
    if (this.status) this.label(STATUS_X, TITLE_Y + 4, this.status, C.dim, { maxWidth: width - STATUS_X - MARGIN });
    if (this.asking) this.drawCard(this.asking);
    else this.drawPage();
  }

  /** The question in ink on parchment, Yes and No under it. */
  private drawCard(asking: { question: string; yes: () => void }): void {
    const { width } = this.px;
    const card = { x: Math.round((width - CARD.w) / 2), y: 50, w: CARD.w, h: CARD.h };
    this.parchmentCard(card, 2);
    this.inkWriting = true;
    this.label(card.x + 10, card.y + 10, asking.question, C.white, { maxWidth: card.w - 20 });
    const answerY = card.y + card.h - 16;
    this.button({
      x: card.x + card.w / 2 - ANSWER_WIDTH / 2 - 4, y: answerY, width: ANSWER_WIDTH, height: 14, label: t('admin.yes'), inkBox: true,
      onClick: () => {
        if (this.asking !== asking) return;
        this.asking = null;
        asking.yes();
      },
    });
    const no = this.button({
      x: card.x + card.w / 2 + ANSWER_WIDTH / 2 + 4, y: answerY, width: ANSWER_WIDTH, height: 14, label: t('admin.no'), inkBox: true,
      onClick: () => this.back(),
    });
    // Enter on a fresh card answers No: a Yes is always a deliberate click or a move to it first. Put once the screen is
    // built, as the rebuild moves the focus to the button nearest the one pressed before.
    this.time.delayedCall(0, () => { if (this.asking === asking) this.focusOn(no); });
  }
}
