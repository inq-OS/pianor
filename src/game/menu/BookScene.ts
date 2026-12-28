import type Phaser from 'phaser';
import { pageOf, stepItem, type PagingOptions } from '../../core/layout/paging';
import type { Rect } from '../../core/layout/rect';
import { ART_DETAIL } from '../../core/layout/frame';
import { WORKSETS, type Workset } from '../../core/progression/worksets';
import { complexityOf } from '../../core/properties/complexity';
import { clipToWidth, titleLines } from '../../core/text/clip';
import { t } from '../../core/text/strings';
import { contextOf } from '../context';
import type { Bookmark } from '../pieceList';
import { createBitmap, flipX, recolor, type Bitmap } from '../ui/pixel/bitmap';
import { CAP_HEIGHT, LINE_HEIGHT } from '../ui/pixel/font';
import { ICONS } from '../ui/pixel/iconArt';
import { BOOK_PALETTE, BOOKMARK_FORK, DRAFTS_SILK, WORKSET_SILK, paintBookmark } from '../ui/pixel/paint/book';
import { C } from '../ui/pixel/palette';
import { PixelButton, type PixelButtonOptions } from '../ui/pixel/PixelObjects';
import type { PianoTarget } from '../ui/piano/PianoNavigator';
import { BOOK_LIFT, FOLD, PixelScene, type ToolbarItem } from '../ui/pixel/PixelScene';
import type { SceneText } from '../ui/pixel/SharpText';
import { TOOL_ICONS } from '../ui/pixel/toolArt';
import { INSIGNIA_HEIGHT, INSIGNIA_WIDTH, insigniaIcon } from '../ui/sharp/insigniaShapes';
import { NAV_TAG_SMALL } from '../ui/sharp/pianoNavShapes';
import { SharpImage } from '../ui/sharp/SharpImage';
import { WORKSET_ICON } from './worksetIcons';

export const CARD_HEIGHT = 32;
/** Under the band (ft_1_20) a card's row is at least 28 high; a page's rows share out its whole height (`cardGrid`'s `pageCell`). */
export const BAND_CARD_ROW = 28;
export const CARD_GAP = 2;
/** Each bookmark's picture (ft_1_12.AC10): the book's whole list, the pencil of an own piece, the teacher's hat, a head for the characters'. */
export const BOOKMARK_ICON: Readonly<Record<Bookmark, () => Bitmap>> = { all: () => TOOL_ICONS.bookOpen, own: () => ICONS.maker, curriculum: () => TOOL_ICONS.teacherHat, character: () => TOOL_ICONS.head, drafts: () => TOOL_ICONS.draftSeal };
/** Each bookmark's silk in the book's palette (`paintBookmark`): red, green, violet, teal, and orange for the drafts. */
const BOOKMARK_SILK: Readonly<Record<Bookmark, number>> = { all: 0, own: 1, curriculum: 2, character: 3, drafts: DRAFTS_SILK };
/**
 * On the left page the rules under the pieces start this much further in, clear of the bookmarks in its outer margin;
 * the right page's outer margin is free for more bookmarks later.
 */
export const LEFT_SHIFT = 7;
/**
 * A bookmark's ribbon, in cells: a closed one hangs `shut` wide from `out` cells in; the open one is `open` wide from the
 * screen's edge, lying over the page's margin up to the pieces. Its height and the gap between two.
 */
export const TAB = { shut: 16, open: 30, h: 19, gap: 3, out: 5 } as const;
/** The bookmarks start this far under the book's top, clear of the door in the screen's top left corner. */
const TAB_TOP = 22;
/**
 * The tools bookmark's drawer, in cells: it opens from the first ribbon in the column, over the page's margin, with the
 * order, all pieces and the songs as pictures `button` wide and `gap` apart, and `fork` of silk beyond the last, so the whole forked end lies past it. Its silk is
 * `TOOLS_SILK` of the book's palette. AX-3 provisional: opens on hover and on keyboard focus, shuts `shutMs` after both leave.
 */
const TOOLS = { button: { w: 16, h: 15 }, gap: 1, fork: BOOKMARK_FORK / ART_DETAIL + 1, shutMs: 260 } as const;
const TOOLS_SILK = 4;
/**
 * The book runs off the screen's foot: its pages end at the screen's last row, and the leaves under them, the cover and
 * the desk are never seen. The page numbers sit in the foot's reserve, which the grid counts as room for a row of cards.
 */
const FOOT_ROOM = 4;
/**
 * A ribbon's symbol, drawn sharp (d338) at the ribbon's outer end (`right`: the right page's) where every ribbon shows it, open
 * or shut; the ribbon itself is painted (`paintBookmark`).
 */
function ribbonSymbol(icon: Bitmap, width: number, right = false): Pick<PixelButtonOptions, 'icon' | 'iconOnly' | 'iconAt' | 'picture' | 'sharp' | 'sharpIcon'> {
  const middle = 4 + Math.max(TAB.shut - 6, icon.width) / 2;
  return { icon, iconOnly: true, iconAt: right ? width - middle : middle, picture: createBitmap(width, TAB.h), sharp: true, sharpIcon: true };
}

/** The "i" and "S" buttons on a card: big enough for a finger at the usual zoom (44 screen pixels at 4x). */
export const INFO_SIZE = 11;
/** The "S" button sits this far left of the "i" button (centre to centre). */
const STATS_OFFSET = INFO_SIZE + 3;
/** The hide button stands this much further out than the other small buttons, so a finger reaching for i never takes a piece out. */
const HIDE_GAP = 8;
/**
 * The composer's name on a card's second line (ft_1_12.AC14): its letters this size, their top `at` below the card's top
 * (centred on the small buttons), in faded ink. AX-3 provisional.
 */
export const COMPOSER = { scale: 0.6, at: 21, ink: C.umberDark } as const;
/** A closed ribbon of an empty workset is drawn this faint (ft_1_65 rule 1). */
const EMPTY_WORKSET_ALPHA = { silk: 0.5, numeral: 0.75 } as const;

/** Rows the title of Kiur's book (`forKiurTitle`) takes at the top of the page, with the space under it. */
export const KIUR_TITLE_ROOM = 13;
/** The title's top, under the book's top edge. */
export const KIUR_TITLE_TOP = 6;

/** What the book is open at: a bookmark of the left page, a workset of the right, or the songs. */
export type BookPlace = Bookmark | Workset | 'songs';

/** How a card of the book is laid out: as on the right page, mirrored about its middle on the left one, so titles line up to the spine. */
export interface BookCard {
  readonly left: number;
  readonly top: number;
  readonly mirrored: boolean;
  /** Where the title line's signs end, at the card's outer end. */
  readonly lineEnd: number;
  /** Where a thing `w` wide at `x` of the right page's layout stands on this page. */
  flip(x: number, w?: number): number;
  /** The centre of the small button at a place of the second line, outward up to 4; 3 and 4 stand a gap past the others. */
  at(place: number): { x: number; y: number };
  /** Where the second line's writing ends when its first button is at `place`. */
  secondLineEnd(place: number): number;
}

/**
 * A page of the student's one big book (d385): the piece book and its songs list are the same book, so the book's place on
 * the screen, its ribbons, its cards (title, difficulty, small second line, small buttons) and its rules are drawn here
 * once. A screen says what is listed and what a ribbon does.
 */
export abstract class BookScene extends PixelScene {
  /** A screen of the application layer (d338): its words and icons sharp on the book's picture, the frame pixel. */
  protected override sharpText = true;
  /** The bookmarks as drawn, by mark (for the tests and the keyboard). */
  protected bookmarkButtons = new Map<Bookmark, PixelButton>();
  /** The worksets' ribbons as drawn, by workset (for the tests and the keyboard). */
  protected worksetButtons = new Map<Workset, PixelButton>();
  /** A workset whose ribbon rings once as the book is drawn: a piece just went in or out of it (ft_1_65 rule 4). */
  protected ringOn: Workset | null = null;

  /** Which page of pieces is shown; kept when a piece is played and the player comes back. */
  protected page = 0;
  /** The title line of each piece on this page (and New piece), in reading order: what the wheel moves along. */
  protected pieceButtons: PixelButton[] = [];
  /** How the list was cut into pages, as last drawn: the wheel and Page Up / Page Down turn its pages. */
  protected paging: { total: number; options: PagingOptions; first: number } = { total: 0, options: {}, first: 0 };

  /** What the tools bookmark holds, its ribbon at `top`. */
  protected abstract toolItems(top: number): ToolbarItem[];
  /** The tools bookmark at rest: its picture, and what its tooltip says. */
  protected abstract toolsLook(): { icon: Bitmap; tooltip: string };
  /** The bookmarks this player sees on the left page. */
  protected abstract markList(): readonly Bookmark[];
  /** What the book is open at: its ribbon reaches over the page. */
  protected abstract openAt(): BookPlace;
  /** A ribbon was pressed, the open one too. */
  protected abstract openBookAt(place: Bookmark | Workset): void;

  override create(): void {
    // the wheel moves along the pieces, Ctrl + wheel turns the pages; Ctrl also keeps the browser from zooming
    this.input.on('wheel', (p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      if (dy !== 0 && !this.pointerOnInventory(p)) this.wheelStep(dy > 0 ? 1 : -1, p.event.ctrlKey || p.event.metaKey);
    });
    super.create();
  }

  /** Page Up and Page Down turn the book's pages, keeping the focus's place on the page. */
  protected override screenKey(e: KeyboardEvent): boolean {
    if (e.key !== 'PageUp' && e.key !== 'PageDown') return false;
    this.wheelStep(e.key === 'PageDown' ? 1 : -1, true);
    return true;
  }

  /** Whether something open over the pages keeps them from turning. */
  protected pagesHeld(): boolean {
    return false;
  }

  /** One notch of the wheel: the focus moves to the next or previous piece (`pages`: the same place a page on), turning the page when it must. */
  private wheelStep(step: 1 | -1, pages: boolean): void {
    if (this.menuOpen || this.pagesHeld()) return;
    const { total, options, first } = this.paging;
    const focused = this.focusedButton;
    const at = focused ? this.pieceButtons.indexOf(focused) : -1;
    const target = stepItem(total, at < 0 ? null : first + at, at < 0 ? 0 : step, { ...options, page: this.page, pages });
    if (target === null) return;
    const page = pageOf(total, Math.floor(target / (options.perPage ?? 6)), options).page;
    if (page !== this.page) {
      this.page = page;
      this.pageTurned();
      this.redraw();
    }
    this.focusOn(this.pieceButtons[target - this.paging.first]);
  }

  /** The signs of the end keys stand over the turned-up corners, so the way on in the book stays in sight. */
  protected override pianoSignFoot(): number {
    return super.pianoSignFoot() - (this.menuOpen ? 0 : FOLD.size);
  }

  /** The page was turned by the wheel or the keys. */
  protected pageTurned(): void {}

  /**
   * Picking for Kiur, the book's title says what it is for, centred at the top of its left page (`x` to `x` + `width`) in the
   * book's red ink, or in gold on the desk when no book is open, so it is not taken for the piano's book.
   */
  protected kiurTitle(forKiur: 'learn' | 'turns' | 'hand' | null, x: number, y: number, width: number): void {
    if (forKiur === null) return;
    const title = this.label(x, y, t(forKiur === 'turns' ? 'menu.forKiurTurns' : forKiur === 'hand' ? 'menu.forHand' : 'menu.forKiurLearn'), C.gold, { maxWidth: width, sharp: false }).setName('forKiur');
    if (this.inkWriting) title.x = Math.round(x + (width - title.width) / 2);
  }

  /** Where the cards are written in that book, for `cardGrid`: `room` rows at the head of the pages are left to a title. */
  protected bookRows(book: Rect, room = 0): { margin: number; columnGap: number; top: number; height: number; rowHeight: number; rowGap: number } {
    const pages = this.bookGrid(book);
    return { ...pages, top: pages.top + room, height: pages.height + FOOT_ROOM + BOOK_LIFT - room, rowHeight: this.cardRow, rowGap: CARD_GAP };
  }

  /** The book's ribbons, under one another in both margins: the tools, the bookmarks, the worksets. */
  protected ribbons(top: number): void {
    this.bookmarkButtons.clear();
    this.worksetButtons.clear();
    this.tools(top + TAB_TOP);
    this.bookmarks(top + TAB_TOP);
    this.worksetRibbons(top + TAB_TOP);
  }

  /** A card's row height: smaller under the band. */
  protected get cardRow(): number {
    return this.bandShown ? BAND_CARD_ROW : CARD_HEIGHT;
  }

  /** The card centred at `x`, `y`, `width` wide; `ribbons`: the book has its ribbons, which the left page's buttons stay clear of. */
  protected bookCard(x: number, y: number, width: number, mirrored: boolean, ribbons = true): BookCard {
    const left = x - width / 2, top = y - this.cardRow / 4 - CARD_HEIGHT / 4, lineEnd = left + width - 5;
    const flip = (at: number, w = 0): number => (mirrored ? 2 * left + width - at - w : at);
    // the small buttons in a row on the second line, out to the card's outer edge, so the writing has the line's start
    const buttonsEnd = Math.min(lineEnd, left + width - (mirrored && ribbons ? LEFT_SHIFT + 2 : 1) - 1);
    const firstButton = buttonsEnd - (4 * STATS_OFFSET + HIDE_GAP + INFO_SIZE / 2);
    const along = (place: number) => firstButton + place * STATS_OFFSET + (place >= 3 ? HIDE_GAP : 0);
    return { left, top, mirrored, lineEnd, flip, at: (place) => ({ x: flip(along(place)), y: top + 23 }), secondLineEnd: (place) => along(place) - INFO_SIZE / 2 - 4 };
  }

  /**
   * A card's title, on two smaller lines when it is long and cut only when that is not enough, its whole words then in its
   * tooltip (ft_1_12.AC14). It takes the line up to `signsStart`; `end` is where its letters end, laid out as on the right page.
   */
  protected cardTitle(card: BookCard, whole: string, signsStart: number, onClick: () => void): { button: PixelButton; end: number } {
    const { left, top, mirrored, flip } = card;
    const line = CARD_HEIGHT / 2, room = signsStart - 4 - (left + 6), width = signsStart - 2 - left;
    const fitted = titleLines(whole, room, (text) => this.textWidth(text), { height: line, cap: CAP_HEIGHT, line: LINE_HEIGHT });
    const button = this.button({
      x: flip(left + width / 2), y: top + line / 2, width, height: line, label: whole, fitted, look: 'ink', align: mirrored ? 'right' : 'left', labelWidth: room,
      ...(fitted.lines.join(' ') === whole ? {} : { tooltip: whole }), onClick,
    });
    return { button, end: left + 6 + Math.max(...fitted.lines.map((l) => this.textWidth(l))) * fitted.scale };
  }

  /** A line of a card's small, faded writing `at` rows under its top, `from` cells in, the first of `candidates` that fits before `end`, else the last one cut. */
  protected smallLine(card: BookCard, candidates: readonly string[], end: number, { at = COMPOSER.at, from = 6 }: { at?: number; from?: number } = {}): SceneText {
    const measure = (text: string) => this.textWidth(text), room = end - (card.left + from);
    const shown = candidates.find((n) => measure(n) * COMPOSER.scale <= room) ?? clipToWidth(candidates.at(-1) ?? '', room / COMPOSER.scale, measure);
    const text = this.label(0, card.top + at, shown, COMPOSER.ink).setScale(COMPOSER.scale);
    text.x = Math.round(card.flip(card.left + from, text.width * COMPOSER.scale));
    return text;
  }

  /**
   * How hard the music is (ft_1_12 rule 7, d157), outermost on its title's line: its grade's insignia, drawn sharp (five
   * stars three over two in the grade's metal, filled partly from the left; laurel and wings by grade, `GRADE_INSIGNIA`),
   * five empty bronze stars with no difficulty known. The insignia is one button, which opens the details.
   */
  protected difficultyStars(card: BookCard, difficulty: number | undefined, cursor: number, onClick: () => void): { button: PixelButton; image: SharpImage } {
    const complexity = difficulty === undefined ? null : complexityOf(difficulty);
    const icon = insigniaIcon(complexity?.grade ?? null, complexity?.stars ?? 0);
    const y = card.top + Math.round((CARD_HEIGHT / 2 - INSIGNIA_HEIGHT) / 2);
    const image = new SharpImage(this, card.flip(cursor, INSIGNIA_WIDTH), y, icon, new Map(), this.root.scaleX).setName(`insignia:${complexity?.grade ?? 'none'}`);
    this.root.add(image);
    const label = complexity === null ? t('menu.details') : t('info.difficulty', { grade: t(`grade.${complexity.grade}`) });
    const button = this.own(new PixelButton(this, this.root, {
      // no box round the stars: under the pointer a red line is drawn under them, as under a title
      x: card.flip(cursor + INSIGNIA_WIDTH / 2), y: card.top + CARD_HEIGHT / 4, width: INSIGNIA_WIDTH + 4, height: CARD_HEIGHT / 2 + 2, label, tooltip: label, look: 'ink', sharpInk: true, sharp: true, iconOnly: true, icon: createBitmap(1, 1),
      onClick,
    }));
    return { button, image };
  }

  /** The tools bookmark's drawn things, raised over the cards once these are drawn (the pointer reaches the topmost). */
  private toolsObjects: Phaser.GameObjects.GameObject[] = [];

  protected raiseTools(): void {
    for (const o of this.toolsObjects) if (o.scene) this.root.bringToTop(o);
  }

  /** The tools bookmark's timer to shut its drawer. */
  private toolsShut: Phaser.Time.TimerEvent | null = null;
  /** Whether the drawer is out: it stays out over a redraw, so a press on its way never lands on the page under it. */
  protected toolsOut = false;
  /** The pointer's arrival drew the ribbon out: the press that follows means "open", so it does not shut it again, also when the page was drawn anew in between. */
  protected toolsByHover = false;

  /**
   * The tools bookmark (the book's one ribbon for what the strip held): a closed ribbon at the top of the column; the
   * pointer on it, or the keyboard on one of its buttons, draws the silk out to the right over the page's margin, the
   * buttons lying on it. It shuts when both have left (and no order choice is open).
   */
  private tools(top: number): void {
    this.toolsShut?.remove();
    this.toolsShut = null;
    this.toolsObjects = [];
    const items = this.toolItems(top);
    const { button: size, gap, fork } = TOOLS;
    const first = TAB.out + TAB.shut + 1;
    const wide = first + items.length * (size.w + gap) - gap + fork;
    // in the songs this is the ribbon the book is open at (their button lies in it), so it reaches out as an open one does
    const here = this.openAt() === 'songs', rest = here ? { x: 0, w: TAB.open } : { x: TAB.out, w: TAB.shut };
    const look = this.toolsLook();
    const shut = paintBookmark(TOOLS_SILK, rest.w * ART_DETAIL, TAB.h * ART_DETAIL, here);
    const drawn = paintBookmark(TOOLS_SILK, wide * ART_DETAIL, TAB.h * ART_DETAIL, true);
    const silk = this.fineImage(rest.x * ART_DETAIL, top * ART_DETAIL, shut, BOOK_PALETTE).setName('bookmark:tools');
    const buttons: PixelButton[] = [];
    const inside = new Set<string>();
    const kept = this.toolsOut;
    // after a redraw no button has told of the pointer yet: it is looked for itself
    const stillOver = (): boolean => {
      const at = this.artPoint(this.input.activePointer);
      return kept && at.x >= 0 && at.x < wide && at.y >= top && at.y < top + TAB.h;
    };
    let out = false;
    const press = (): void => {
      if (out && this.toolsByHover) this.toolsByHover = false;
      else draw(!out);
    };
    const draw = (open: boolean) => {
      if (open === out) return;
      out = open;
      this.toolsOut = open;
      if (!open) this.toolsByHover = false;
      silk.setPosition(open ? 0 : rest.x, top);
      silk.setBitmap(open ? drawn : shut, BOOK_PALETTE);
      for (const b of buttons) b.setShown(open);
    };
    const hover = (name: string) => (over: boolean) => {
      if (over) {
        inside.add(name);
        this.toolsShut?.remove();
        this.toolsShut = null;
        if (!out) this.toolsByHover = true;
        draw(true);
        return;
      }
      inside.delete(name);
      if (this.toolsShut) return;
      const check = (): void => {
        this.toolsShut = null;
        if (inside.size > 0 || this.menuOpen || stillOver()) this.toolsShut = this.time.delayedCall(TOOLS.shutMs, check);
        else draw(false);
      };
      this.toolsShut = this.time.delayedCall(TOOLS.shutMs, check);
    };
    // the closed ribbon's own picture and press area: the drawer's handle, which stays where it was
    const handle = this.own(new PixelButton(this, this.root, {
      x: rest.x + rest.w / 2, y: top + TAB.h / 2, width: rest.w, height: TAB.h, label: t('band.more'), tooltip: look.tooltip, tooltipTop: this.cornerStrip.rows,
      ...ribbonSymbol(look.icon, rest.w), onClick: press, onHover: hover('handle'),
    }));
    handle.attach(silk);
    // the silk first, so the handle's picture lies on it
    this.toolsObjects.push(silk, ...handle.objects.filter((o) => o !== silk));
    items.forEach((item, i) => {
      const x = first + i * (size.w + gap);
      const button: PixelButton = this.button({
        x: x + size.w / 2, y: top + TAB.h / 2, width: size.w, height: size.h, label: item.label, tooltip: item.tooltip ?? item.label, iconOnly: true, picture: createBitmap(size.w, size.h), icon: item.icon!,
        onClick: item.menu ? () => this.openMenu(button, item.menu!.items(), { cell: item.menu!.cell, columns: item.menu!.columns, open: 'below' }) : item.onClick,
        onHover: hover(item.label),
      });
      this.toolsObjects.push(...button.objects);
      button.setShown(false);
      buttons.push(button);
    });
    if (kept) {
      draw(true);
      hover('kept')(false);
    }
  }

  /**
   * The bookmarks (ft_1_12.AC10) in the left page's outer margin, one under another: All, Own, the teacher's, the
   * characters'. The one the book is open at reaches out past the book's edge in full colour; a press on another opens the book there.
   */
  private bookmarks(top: number): void {
    this.markList().forEach((mark, i) => {
      const open = mark === this.openAt();
      const x = open ? 0 : TAB.out;
      const w = open ? TAB.open : TAB.shut;
      const y = top + (i + 1) * (TAB.h + TAB.gap);
      const silk = this.fineImage(x * ART_DETAIL, y * ART_DETAIL, paintBookmark(BOOKMARK_SILK[mark], w * ART_DETAIL, TAB.h * ART_DETAIL, open), BOOK_PALETTE).setName(`bookmark:${mark}`);
      // not one of the screen's `buttons`: those are the pieces and the pager, which the tests and the wheel walk
      const button = this.own(new PixelButton(this, this.root, {
        x: x + w / 2, y: y + TAB.h / 2, width: w, height: TAB.h, label: t(`menu.group.${mark}`), tooltip: t(`menu.group.${mark}`), ...ribbonSymbol(BOOKMARK_ICON[mark](), w),
        onClick: () => this.openBookAt(mark),
      }));
      button.setActive(open);
      button.attach(silk);
      this.bookmarkButtons.set(mark, button);
    });
  }

  /**
   * The worksets' ribbons (ft_1_65 rule 1) in the right page's outer margin, one under another, as the left page's
   * bookmarks mirrored: cream silk with the numeral in the book's ink at the outer end. The one the book is open at reaches
   * over the page's margin; a press on another opens the book there and keeps it as the one opened last.
   */
  private worksetRibbons(top: number): void {
    const { width } = this.px;
    for (const n of WORKSETS) {
      const open = n === this.openAt();
      const w = open ? TAB.open : TAB.shut;
      const x = width - (open ? 0 : TAB.out) - w;
      // level with the left page's bookmarks under its tools ribbon, clear of the settings in the top right corner
      const y = top + n * (TAB.h + TAB.gap);
      const ribbon = flipX(paintBookmark(WORKSET_SILK, w * ART_DETAIL, TAB.h * ART_DETAIL, open));
      const silk = this.fineImage(x * ART_DETAIL, y * ART_DETAIL, ribbon, BOOK_PALETTE).setName(`workset:${n}`);
      const label = t('menu.workset', { n });
      const button = this.own(new PixelButton(this, this.root, {
        x: x + w / 2, y: y + TAB.h / 2, width: w, height: TAB.h, label, tooltip: label, ...ribbonSymbol(recolor(WORKSET_ICON[n], { [C.white]: C.umberDeep }), w, true),
        onClick: () => this.openBookAt(n),
      }));
      button.setActive(open);
      button.attach(silk);
      // an empty workset's ribbon hangs faint, its numeral a little less: a child sees at a glance which ones hold pieces
      if (!open && contextOf(this).profiles.worksetIds(n).length === 0) {
        button.setAlpha(EMPTY_WORKSET_ALPHA.numeral);
        silk.setAlpha(EMPTY_WORKSET_ALPHA.silk);
      }
      this.worksetButtons.set(n, button);
      // a piece just went in or out of this workset: its ribbon blinks three times, so the choice and the ribbon read as one
      if (this.ringOn === n) {
        this.ringOn = null;
        this.tweens.add({ targets: silk, alpha: { from: 0.3, to: silk.alpha }, duration: 220, yoyo: false, repeat: 2 });
      }
    }
  }

  /**
   * The book's buttons for the piano's keys, in `order` (one named twice keeps its first place), the rows' `titles` first:
   * down the left page, then down the right. A row's tag stands under its own title, by the spine.
   */
  protected bookTargets(order: readonly PixelButton[], titles: readonly PixelButton[]): PianoTarget[] {
    const spine = this.px.width / 2;
    return super.pianoTargets([...new Set(order)]).map((target) => {
      const { rect, name } = target, middle = rect.y + rect.height / 2;
      if (name === t('menu.next')) return { ...target, smallTagAt: { x: rect.x - NAV_TAG_SMALL.w / 2 - 1, y: middle } };
      const at = titles.findIndex((b) => b.labelText === name && b.rect.x === rect.x && b.rect.y === rect.y);
      if (at < 0) return target;
      const x = rect.x + rect.width / 2 < spine ? rect.x + rect.width - NAV_TAG_SMALL.w / 2 - 2 : rect.x + NAV_TAG_SMALL.w / 2 + 2;
      return { ...target, order: at - titles.length, smallTagAt: { x, y: rect.y + rect.height + NAV_TAG_SMALL.h / 2 - 2 } };
    });
  }
}
