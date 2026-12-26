import Phaser from 'phaser';
import { HELP_ROWS, helpPartKey, helpRowKey, helpTitleKey, type HelpRow } from '../core/help/help';
import type { HelpTopic } from '../core/help/topics';
import { HELP_LAYOUT, helpNote, type ArrowWay } from '../core/layout/helpCard';
import type { Rect } from '../core/layout/rect';
import { noteLines, SMALLEST_SCALE } from '../core/text/fitText';
import { t } from '../core/text/strings';
import { motionAllowed } from './motion';
import { CANCELLED, closeOverlay, settleOverlay, type OverlayOutcome } from './scenes';
import type { Bitmap } from './ui/pixel/bitmap';
import { panelBitmap } from './ui/pixel/frames';
import { C, PALETTE } from './ui/pixel/palette';
import { PixelImage, type PixelButton } from './ui/pixel/PixelObjects';
import { PixelScene } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { namedIcon } from './ui/sharp/namedIcon';

/** A place on the game's picture, in screen pixels. */
export interface ScreenArea { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }

/** One thing of the screen the help points at, and where it is now. */
export interface HelpSpot { readonly part: string; readonly area: ScreenArea }

export interface HelpData {
  readonly topic: HelpTopic;
  /** The things to point at that are on the screen now; asked again when the window changes its size. */
  readonly spots: () => readonly HelpSpot[];
  /** The screen's own doors on its card ("Intro again"): what is pressed is the overlay's result, by its place. */
  readonly doors: readonly string[];
}

const DIM_ALPHA = 0.8;
const CARD_WIDTH = 288;
/** A row of the card: its icon's room, the heading, a line of its words, and the room under it. */
const ROW = { icon: 20, heading: 10, line: 9, gap: 5 } as const;
const TITLE = 22;
const BUTTON = { h: 16, gap: 4, pad: 14 } as const;
/** The widest the words beside a thing are written, and the buttons under them. */
const NOTE = { words: 150, button: 18, count: 26, h: 13 } as const;
const ROW_ICONS: Readonly<Record<HelpRow, Bitmap>> = { what: TOOL_ICONS.eye, do: TOOL_ICONS.play, end: TOOL_ICONS.tick };
/** How far the arrow bobs towards the light, and how long a bob takes. */
const BOB = { cells: 2, ms: 420 } as const;

/**
 * The help over any screen (ft_1_97), an overlay (d070) over the standing game: first a card with what the screen is for, what to
 * do and how it ends; then the screen itself with one thing after another lit, an arrow at it and a few words beside it. A
 * press, Space, Enter or the right arrow goes on, the left arrow back, Esc and F1 close it.
 */
export class HelpScene extends PixelScene {
  protected override framed = false;
  protected override keyboardNavigation = true;
  protected override sharpText = true;
  private help: HelpData | null = null;
  /** Which thing is shown; null while the card is. */
  private step: number | null = null;
  private arrow: Phaser.GameObjects.Graphics | null = null;
  /** The button that goes on: the tour, the next thing, or Close where there is nothing to show. */
  private onward: PixelButton | null = null;

  constructor() {
    super('help');
  }

  init(data: HelpData): void {
    this.help = data;
    this.step = null;
  }

  override create(): void {
    this.scene.bringToTop();
    this.events.once('shutdown', () => settleOverlay('help', CANCELLED, this));
    this.onWindowKey((e) => {
      const move = this.step === null ? undefined : { ' ': 1, Enter: 1, ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (move === undefined) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) this.go(move);
    });
    super.create();
  }

  /** What shows now, for the tests: the topic, the thing pointed at (null: the card) and all there are. */
  get showing(): { topic: HelpTopic; part: string | null; parts: readonly string[] } | null {
    const parts = this.help?.spots().map((s) => s.part) ?? [];
    return this.help ? { topic: this.help.topic, part: this.step === null ? null : parts[this.step] ?? null, parts } : null;
  }

  /** On to the next thing, or back; before the first is the card, after the last the help is over. */
  go(by: number): void {
    const next = (this.step ?? -1) + by;
    if (next >= (this.help?.spots().length ?? 0)) return this.close('closed');
    this.step = next < 0 ? null : next;
    this.redraw();
    // drawn anew, the focus goes back to where it stood in the row; here it belongs on the way on
    this.focusOn(this.onward ?? undefined);
  }

  protected override back(): void {
    this.close('closed');
  }

  close(result: OverlayOutcome<'help'>): void {
    closeOverlay(this, 'help', result);
  }

  protected draw(): void {
    const { help } = this;
    if (!help) return;
    const screen = { w: this.px.width, h: Math.floor(this.scale.height / this.px.scale) };
    const spot = this.step === null ? undefined : help.spots()[this.step];
    if (spot) this.drawSpot(screen, help, spot);
    else this.drawCard(screen, help);
  }

  /** The beetle of the screen under it stays the one in the corner; F8 reports the help itself. */
  protected override showsReportButton(): boolean {
    return false;
  }

  /** The root starts under the toolbar's rows; everything here is placed on the whole screen. */
  private at(y: number): number {
    return y - this.mainTopRows;
  }

  private drawCard(screen: { w: number; h: number }, help: HelpData): void {
    this.step = null;
    const { pad, margin } = HELP_LAYOUT, w = Math.min(CARD_WIDTH, screen.w - 2 * margin), room = w - 2 * pad - ROW.icon;
    const measure = (words: string) => this.textWidth(words);
    const rows = (scale: number) => HELP_ROWS.map((row) => ({ row, lines: scale === 1 ? this.linesOf(t(helpRowKey(help.topic, row)), room) : noteLines(t(helpRowKey(help.topic, row)), room, measure).lines }));
    const tall = (list: ReturnType<typeof rows>) => TITLE + list.reduce((sum, r) => sum + ROW.heading + r.lines.length * ROW.line + ROW.gap, 0) + BUTTON.h + 2 * pad;
    const full = rows(1), scale = tall(full) <= screen.h - 2 * margin ? 1 : SMALLEST_SCALE, list = scale === 1 ? full : rows(scale), h = tall(list);
    const x = Math.round((screen.w - w) / 2), top = Math.round((screen.h - h) / 2);
    this.root.add(this.add.rectangle(0, this.at(0), screen.w, screen.h + 1, PALETTE[C.duskDeep], DIM_ALPHA).setOrigin(0).setInteractive());
    this.root.add(new PixelImage(this, x, this.at(top), panelBitmap(w, h, 'panel')).setName('helpCard'));
    this.label(x + pad, this.at(top + pad), t(helpTitleKey(help.topic)), C.gold).setScale(1.5);
    let y = top + pad + TITLE;
    for (const { row, lines } of list) {
      this.root.add(namedIcon(this, x + pad, this.at(y), ROW_ICONS[row], this.root.scaleX));
      this.label(x + pad + ROW.icon, this.at(y), t(`help.${row}`), C.goldLight);
      lines.forEach((words, i) => this.label(x + pad + ROW.icon, this.at(y + ROW.heading + i * ROW.line), words, C.white).setScale(scale));
      y += ROW.heading + lines.length * ROW.line + ROW.gap;
    }
    this.cardButtons(help, { x: x + pad, y: this.at(top + h - pad - BUTTON.h), w: w - 2 * pad, h: BUTTON.h });
  }

  /** The tour at the right end as the main action, Close beside it, the screen's own doors from the left. */
  private cardButtons(help: HelpData, row: Rect): void {
    const wide = (label: string, icon: boolean) => this.textWidth(label) + BUTTON.pad + (icon ? 14 : 0);
    const put = (x: number, label: string, icon: Bitmap | null, main: boolean, onClick: () => void): PixelButton => {
      const width = wide(label, icon !== null);
      return this.button({ x: x + width / 2, y: row.y + row.h / 2, width, height: row.h, label, ...(icon ? { icon } : {}), main, onClick });
    };
    let right = row.x + row.w, left = row.x;
    const tour = help.spots().length > 0;
    if (tour) put(right -= wide(t('help.show'), true), t('help.show'), TOOL_ICONS.play, true, () => this.go(1));
    if (tour) right -= BUTTON.gap;
    put(right - wide(t('help.close'), true), t('help.close'), TOOL_ICONS.close, false, () => this.back());
    help.doors.forEach((label, i) => {
      put(left, label, null, false, () => this.close(i));
      left += wide(label, false) + BUTTON.gap;
    });
    // the arrow keys and Enter begin at the tour
    this.onward = this.buttons[0] ?? null;
    this.focusOn(this.buttons[0]);
  }

  private drawSpot(screen: { w: number; h: number }, help: HelpData, { part, area }: HelpSpot): void {
    const { pad } = HELP_LAYOUT, { scale } = this.px, step = this.step!, parts = help.spots().length;
    const lines = this.linesOf(t(helpPartKey(help.topic, part)), NOTE.words);
    const buttons = 3 * NOTE.button + NOTE.count, w = Math.round(Math.max(buttons, ...lines.map((l) => this.textWidth(l)))) + 2 * pad, h = lines.length * ROW.line + 3 + NOTE.h + 2 * pad;
    const spot = { x: area.left / scale, y: area.top / scale, w: (area.right - area.left) / scale, h: (area.bottom - area.top) / scale };
    const { light, shades, box, arrow } = helpNote(screen, spot, { w, h });
    // a press anywhere goes on: the screen under it takes none while the help is up
    const catcher = this.add.zone(0, this.at(0), screen.w, screen.h).setOrigin(0).setInteractive();
    catcher.on('pointerup', () => this.go(1));
    this.root.add(catcher);
    for (const shade of shades) this.root.add(this.add.rectangle(shade.x, this.at(shade.y), shade.w, shade.h, PALETTE[C.duskDeep], DIM_ALPHA).setOrigin(0));
    this.root.add(this.add.rectangle(light.x, this.at(light.y), light.w, light.h).setOrigin(0).setStrokeStyle(1, PALETTE[C.gold]).setName('helpLight'));
    if (arrow) this.drawArrow(arrow, arrow.points);
    this.root.add(new PixelImage(this, box.x, this.at(box.y), panelBitmap(w, h, 'panel')).setName('helpNote'));
    lines.forEach((words, i) => this.label(box.x + pad, this.at(box.y + pad + i * ROW.line), words, C.white));
    const y = this.at(box.y + h - pad - NOTE.h / 2), right = box.x + w - pad;
    const small = (x: number, label: string, icon: Bitmap | null, main: boolean, onClick: () => void) =>
      this.button({ x, y, width: NOTE.button - 2, height: NOTE.h, label, ...(icon ? { icon, iconOnly: true, tooltip: '' } : { tooltip: '' }), main, onClick });
    const last = step === parts - 1;
    const next = small(right - NOTE.button / 2 + 1, last ? t('help.done') : '>', last ? TOOL_ICONS.tick : null, true, () => this.go(1));
    small(right - NOTE.button * 1.5 + 1, '<', null, false, () => this.go(-1));
    if (!last) small(box.x + pad + NOTE.button / 2 - 1, t('help.close'), TOOL_ICONS.close, false, () => this.back());
    const count = this.label(0, y - 3, `${step + 1}/${parts}`, C.gold);
    count.x = right - 2 * NOTE.button - 3 - count.width * count.scaleX;
    this.onward = next;
    this.focusOn(next);
  }

  /** `AX-3 provisional:` a plain wedge, gold with an ink edge; `TODO(painter)` in ft_1_97. */
  private drawArrow({ x, y, w, h }: Rect, points: ArrowWay): void {
    const g = this.arrow = this.add.graphics().setName('helpArrow');
    const across = points === 'up' || points === 'down', tip = points === 'up' || points === 'left' ? 0 : 1;
    const corner = (along: number, side: number) => (across ? new Phaser.Math.Vector2(x + side * w, this.at(y + along * h)) : new Phaser.Math.Vector2(x + along * w, this.at(y + side * h)));
    const wedge = [corner(tip, 0.5), corner(1 - tip, 0), corner(1 - tip, 1)];
    g.fillStyle(PALETTE[C.gold]!).fillPoints(wedge, true).lineStyle(1, PALETTE[C.ink]!).strokePoints(wedge, true, true);
    this.root.add(g);
    if (!motionAllowed()) return;
    const by = tip === 0 ? -BOB.cells : BOB.cells;
    this.tweens.add({ targets: g, ...(across ? { y: by } : { x: by }), duration: BOB.ms, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  private linesOf(text: string, room: number): string[] {
    return noteLines(text, room * SMALLEST_SCALE, (words) => this.textWidth(words)).lines;
  }

  protected override clear(): void {
    if (this.arrow) this.tweens.killTweensOf(this.arrow);
    this.arrow = null;
  }
}
