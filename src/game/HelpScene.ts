import Phaser from 'phaser';
import { HELP_ROWS, helpRowKey, helpTitleKey, type HelpRow } from '../core/help/help';
import type { HelpTopic } from '../core/help/topics';
import { HELP_LAYOUT, helpNote, helpPanel, shadesRound, type ArrowWay } from '../core/layout/helpCard';
import { rectCentre, type Rect } from '../core/layout/rect';
import { noteLines, SMALLEST_SCALE } from '../core/text/fitText';
import { colourWords } from '../core/text/colourWords';
import { t } from '../core/text/strings';
import { motionAllowed } from './motion';
import { CANCELLED, closeOverlay, settleOverlay, type OverlayOutcome } from './scenes';
import { createBitmap, type Bitmap } from './ui/pixel/bitmap';
import { panelBitmap } from './ui/pixel/frames';
import { C, PALETTE } from './ui/pixel/palette';
import { PixelImage, type PixelButton } from './ui/pixel/PixelObjects';
import { PixelScene } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { namedIcon } from './ui/sharp/namedIcon';

/** A place on the game's picture, in screen pixels. */
export interface ScreenArea { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }

/** One thing of the screen that can be asked about: its name, what the help says of it, first its own line, where it is now, and the others just like it (the other pieces of a page). */
export interface HelpSpot { readonly part: string; readonly says: readonly string[]; readonly area: ScreenArea; readonly alike?: readonly ScreenArea[] }

export interface HelpData {
  readonly topic: HelpTopic;
  /** The things that can be asked about on the screen now; asked again when the window changes its size. */
  readonly spots: () => readonly HelpSpot[];
  /** The screen's own doors on its card ("Intro again"): what is pressed is the overlay's result, by its place. */
  readonly doors: readonly string[];
}

const DIM_ALPHA = 0.8;
/** With everything lit the rest is a little less dark, and beside a chosen thing the others are half lit. */
const ALL_ALPHA = 0.68, REST_ALPHA = 0.5;
const CARD_WIDTH = 288;
/** A row of the card: its icon's room, the heading, a line of its words, and the room under it. */
const ROW = { icon: 20, heading: 10, line: 9, gap: 5 } as const;
const TITLE = 22;
const BUTTON = { h: 16, gap: 4, pad: 14 } as const;
/** The widest the words beside a thing are written, with one line to say and with more; the room between two; and the buttons under them. */
const NOTE = { words: 150, more: 228, between: 3, button: 18, count: 38, h: 13 } as const;
/** Room left round a lit thing. */
const LIGHT_PAD = 2;
const ROW_ICONS: Readonly<Record<HelpRow, Bitmap>> = { what: TOOL_ICONS.eye, do: TOOL_ICONS.play, end: TOOL_ICONS.tick };
/** The title over everything lit: the room of its name and of the line under it; the edge of the one in a row. */
const HEAD = { title: 13, line: 13, flat: 4 } as const;
/** How far the arrow bobs towards the light, and how long a bob takes. */
const BOB = { cells: 2, ms: 420 } as const;

/**
 * The help over any screen (ft_1_97), an overlay (d070) over the standing game: everything that can be asked about is lit, and a
 * press on it says what it does, with an arrow at it; a press on another goes to that one, a press beside them back to all. The
 * card says what the screen is for, what to do and how it ends; a screen with nothing to light begins with it. The right arrow
 * key goes from thing to thing, Esc and F1 close.
 */
export class HelpScene extends PixelScene {
  protected override framed = false;
  protected override keyboardNavigation = true;
  protected override sharpText = true;
  private help: HelpData | null = null;
  /** What is shown: the card, everything lit, or one thing by its place among them. */
  private view: 'card' | 'all' | number = 'all';
  /** Which of the things alike the note stands by: the one pressed. */
  private pressed = 0;
  private arrow: Phaser.GameObjects.Graphics | null = null;
  /** The button that goes on: the tour, the next thing, or Close where there is nothing to show. */
  private onward: PixelButton | null = null;

  constructor() {
    super('help');
  }

  init(data: HelpData): void {
    this.help = data;
    this.view = 'all';
  }

  override create(): void {
    this.scene.bringToTop();
    this.events.once('shutdown', () => settleOverlay('help', CANCELLED, this));
    this.onWindowKey((e) => {
      const move = this.view === 'card' ? undefined : { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (move === undefined) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) this.go(move);
    });
    super.create();
    // the way on, not the button nearest the corner
    this.focusOn(this.onward ?? undefined);
  }

  /** What shows now, for the tests: the topic, the card, all or the thing told of, and the things there are. */
  get showing(): { topic: HelpTopic; view: string; parts: readonly string[]; says: readonly string[] } | null {
    if (!this.help) return null;
    const spots = this.help.spots(), { view } = this;
    return { topic: this.help.topic, view: typeof view === 'number' ? spots[view]?.part ?? 'all' : view, parts: spots.map((s) => s.part), says: spots.map((s) => s.says.join(' ')) };
  }

  /** On to the next thing, or back; before the first and after the last is the whole screen. */
  go(by: number): void {
    const count = this.help?.spots().length ?? 0;
    const next = typeof this.view === 'number' ? this.view + by : by > 0 ? 0 : count - 1;
    this.show(next >= 0 && next < count ? next : 'all');
  }

  private show(view: HelpScene['view'], pressed = 0): void {
    this.view = view;
    this.pressed = pressed;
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
    const spots = help.spots();
    if (this.view === 'card' || spots.length === 0) this.drawCard(screen, help);
    else this.drawLights(screen, help, spots);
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
    this.view = 'card';
    const { pad, margin } = HELP_LAYOUT, w = Math.min(CARD_WIDTH, screen.w - 2 * margin), room = w - 2 * pad - ROW.icon;
    const measure = (words: string) => this.textWidth(words);
    const rows = (scale: number) => HELP_ROWS.map((row) => ({ row, lines: scale === 1 ? this.linesOf(t(helpRowKey(help.topic, row), colourWords()), room) : noteLines(t(helpRowKey(help.topic, row), colourWords()), room, measure).lines }));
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

  /** The screen with its things lit at the right end as the main action, Close beside it, the screen's own doors from the left. */
  private cardButtons(help: HelpData, row: Rect): void {
    const wide = (label: string, icon: boolean) => this.textWidth(label) + BUTTON.pad + (icon ? 14 : 0);
    const put = (x: number, label: string, icon: Bitmap | null, main: boolean, onClick: () => void): PixelButton => {
      const width = wide(label, icon !== null);
      return this.button({ x: x + width / 2, y: row.y + row.h / 2, width, height: row.h, label, ...(icon ? { icon } : {}), main, onClick });
    };
    let right = row.x + row.w, left = row.x;
    const tour = help.spots().length > 0;
    if (tour) put(right -= wide(t('help.show'), true), t('help.show'), TOOL_ICONS.play, true, () => this.show('all'));
    if (tour) right -= BUTTON.gap;
    put(right - wide(t('help.close'), true), t('help.close'), TOOL_ICONS.close, false, () => this.back());
    help.doors.forEach((label, i) => {
      put(left, label, null, false, () => this.close(i));
      left += wide(label, false) + BUTTON.gap;
    });
    // the arrow keys and Enter begin there
    this.onward = this.buttons[0] ?? null;
    this.focusOn(this.buttons[0]);
  }

  /** Everything lit, each a button, with the screen's name where it hides the least; or one of them told of. */
  private drawLights(screen: { w: number; h: number }, help: HelpData, spots: readonly HelpSpot[]): void {
    const { scale } = this.px;
    const things = spots.flatMap(({ area, alike = [] }, spot) => [area, ...alike].map((place, one) => ({ spot, one, place })));
    const lights = things.map(({ place: area }) => {
      const x = Math.max(0, Math.floor(area.left / scale) - LIGHT_PAD), y = Math.max(0, Math.floor(area.top / scale) - LIGHT_PAD);
      return { x, y, w: Math.min(screen.w, Math.ceil(area.right / scale) + LIGHT_PAD) - x, h: Math.min(screen.h, Math.ceil(area.bottom / scale) + LIGHT_PAD) - y };
    });
    const { view } = this, found = typeof view === 'number' ? things.findIndex((l) => l.spot === view && l.one === this.pressed) : -1;
    const chosen = found < 0 ? null : found;
    // a press beside the things goes back to all of them; the screen under it takes none while the help is up
    const beside = this.add.zone(0, this.at(0), screen.w, screen.h).setOrigin(0).setInteractive();
    beside.on('pointerup', () => { if (chosen !== null) this.show('all'); });
    this.root.add(beside);
    const dark = (r: Rect, alpha: number) => this.root.add(this.add.rectangle(r.x, this.at(r.y), r.w, r.h, PALETTE[C.duskDeep], alpha).setOrigin(0));
    for (const shade of shadesRound(screen, lights)) dark(shade, chosen === null ? ALL_ALPHA : DIM_ALPHA);
    if (chosen !== null) for (const rest of shadesRound(screen, [lights[chosen]!, ...shadesRound(screen, lights)])) dark(rest, REST_ALPHA);
    // the smaller of two that lie over one another takes the press
    const order = lights.map((_, i) => i).sort((a, b) => lights[b]!.w * lights[b]!.h - lights[a]!.w * lights[a]!.h);
    const pressed = new Map(order.map((i) => {
      const r = lights[i]!, glow = this.add.rectangle(r.x, this.at(r.y), r.w, r.h, PALETTE[C.white], 0.18).setOrigin(0).setVisible(false);
      const frame = this.add.rectangle(r.x, this.at(r.y), r.w, r.h).setOrigin(0).setStrokeStyle(i === chosen ? 2 : 1, PALETTE[C.gold], i === chosen || chosen === null ? 1 : 0.6).setName(`helpLight:${spots[things[i]!.spot]!.part}`);
      this.root.add([glow, frame]);
      const button = this.button({ ...rectCentre({ ...r, y: this.at(r.y) }), label: spots[things[i]!.spot]!.says[0] ?? '', tooltip: '', picture: createBitmap(r.w, r.h), onHover: (over) => glow.active && glow.setVisible(over), onClick: () => this.show(things[i]!.spot, things[i]!.one) });
      return [i, button] as const;
    }));
    if (chosen === null) this.drawHead(screen, help, lights, pressed.get(0)!);
    else this.drawNote(screen, spots, things[chosen]!.spot, lights[chosen]!, lights.filter((_, i) => i !== chosen));
  }

  /**
   * What to do here and the ways to the card, to the screen's own doors and out, over everything lit: under the screen's name, or
   * all in one row where that hides less.
   */
  private drawHead(screen: { w: number; h: number }, help: HelpData, lights: readonly Rect[], first: PixelButton): void {
    const { pad } = HELP_LAYOUT, title = t(helpTitleKey(help.topic)), press = t('help.press');
    const doors = [t('help.about'), ...help.doors], wide = (label: string) => this.textWidth(label) + BUTTON.pad;
    const row = doors.reduce((sum, label) => sum + wide(label) + BUTTON.gap, 0) + NOTE.button, says = this.textWidth(press);
    const shapes = [
      { flat: false, w: Math.round(Math.max(row, this.textWidth(title), says)) + 2 * pad, h: HEAD.title + HEAD.line + NOTE.h + 2 * pad },
      { flat: true, w: Math.round(says + 2 * BUTTON.gap + row) + 2 * HEAD.flat, h: NOTE.h + 2 * HEAD.flat },
    ].filter((shape) => !shape.flat || shape.w <= screen.w - 2 * HELP_LAYOUT.edge).map((shape) => ({ ...shape, ...helpPanel(screen, lights, shape) }));
    const { flat, box } = shapes.sort((a, b) => a.hides - b.hides)[0]!, edge = flat ? HEAD.flat : pad;
    this.root.add(new PixelImage(this, box.x, this.at(box.y), panelBitmap(box.w, box.h, 'panel')).setInteractive().setName('helpHead'));
    const y = this.at(box.y + box.h - edge - NOTE.h / 2);
    if (!flat) this.label(box.x + pad, this.at(box.y + pad), title, C.gold);
    this.label(box.x + edge, flat ? y - 3 : this.at(box.y + pad + HEAD.title), press, C.white);
    let left = box.x + edge + (flat ? says + 2 * BUTTON.gap : 0);
    doors.forEach((label, i) => {
      const width = wide(label);
      this.button({ x: left + width / 2, y, width, height: NOTE.h, label, tooltip: '', onClick: () => (i === 0 ? this.show('card') : this.close(i - 1)) });
      left += width + BUTTON.gap;
    });
    this.small(box.x + box.w - edge - NOTE.button / 2 + 1, y, t('help.close'), TOOL_ICONS.close, false, () => this.back());
    this.onward = first;
    this.focusOn(first);
  }

  private small(x: number, y: number, label: string, icon: Bitmap | null, main: boolean, onClick: () => void): PixelButton {
    return this.button({ x, y, width: NOTE.button - 2, height: NOTE.h, label, ...(icon ? { icon, iconOnly: true } : {}), tooltip: '', main, onClick });
  }

  /** What one thing does, beside it, hiding as little of the others as it can. */
  private drawNote(screen: { w: number; h: number }, spots: readonly HelpSpot[], chosen: number, light: Rect, others: readonly Rect[]): void {
    const { pad } = HELP_LAYOUT, { says } = spots[chosen]!, told = says.map((words) => this.linesOf(words, says.length > 1 ? NOTE.more : NOTE.words)), lines = told.flat();
    const buttons = 3 * NOTE.button + NOTE.count, w = Math.round(Math.max(buttons, ...lines.map((l) => this.textWidth(l)))) + 2 * pad, h = lines.length * ROW.line + told.length * NOTE.between + NOTE.h + 2 * pad;
    const { box, arrow } = helpNote(screen, light, { w, h }, others);
    if (arrow) this.drawArrow(arrow, arrow.points);
    this.root.add(new PixelImage(this, box.x, this.at(box.y), panelBitmap(w, h, 'panel')).setInteractive().setName('helpNote'));
    let line = this.at(box.y + pad);
    told.forEach((rows, i) => {
      for (const words of rows) {
        this.label(box.x + pad, line, words, i === 0 && told.length > 1 ? C.goldLight : C.white);
        line += ROW.line;
      }
      line += NOTE.between;
    });
    const y = this.at(box.y + h - pad - NOTE.h / 2), right = box.x + w - pad;
    this.onward = this.small(right - NOTE.button / 2 + 1, y, '>', null, true, () => this.go(1));
    this.small(right - NOTE.button * 1.5 + 1, y, '<', null, false, () => this.go(-1));
    this.small(box.x + pad + NOTE.button / 2 - 1, y, t('help.close'), TOOL_ICONS.close, false, () => this.back());
    // the count is the way back to all of them
    this.button({ x: right - 2 * NOTE.button - NOTE.count / 2 - 1, y, width: NOTE.count, height: NOTE.h, label: `${chosen + 1}/${spots.length}`, tooltip: '', onClick: () => this.show('all') });
    this.focusOn(this.onward);
  }

  /** `AX-3 provisional:` a plain wedge, gold with an ink edge. */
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
