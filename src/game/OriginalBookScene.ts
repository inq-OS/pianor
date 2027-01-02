import type { Chart } from '../core/chart';
import { sliceChart } from '../core/chart/section';
import { bookSubtitleKey, bookTitleKey, chapterKey, chaptersOf, movesOf, numberSpreads, remarkKey, spreadOf, type Chapter, type NumberSpread, type OriginalBook } from '../core/books/originalBook';
import { semitoneAway } from '../core/books/semitone';
import { lessonsAmong } from '../core/books/lessonTies';
import type { Medal } from '../core/learn/progress';
import { topicNameKey } from '../core/lessons/catalog';
import { BOOKS_A_SPREAD, lessonSlip, numberPages, stackPage, titlePage, type NumberPage, type NumberRow } from '../core/layout/originalBook';
import { rectCentre, type Rect } from '../core/layout/rect';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { layoutStaff } from '../core/layout/staff';
import type { StaffLayout } from '../core/layout/staffTypes';
import { pieceClef } from '../core/learn/route';
import type { Workset } from '../core/progression/worksets';
import { MARK } from '../core/text/marks';
import { isStringKey, t, type StringKey } from '../core/text/strings';
import { contextOf } from './context';
import { drawChoicesSlip, type SlipTool } from './menu/ChoicesSlip';
import { INFO_SIZE } from './menu/BookScene';
import { keepLastBook, openBookNumber } from './bookNumber';
import { LESSONS } from './lessonContent';
import { bookStanding, learnedNumbers, type BookStanding } from './bookStanding';
import { ORIGINAL_BOOKS, originalBook } from './originalBooks';
import type { Piece } from './pieceList';
import { watchKeyBash } from './practice/bashDoor';
import { clefSpaceFor, drawMedalClef } from './practice/prizeGlyphs';
import { startScene } from './scenes';
import { INKS } from './ui/lettering/lettering';
import { createBitmap, recolor } from './ui/pixel/bitmap';
import { CAP_HEIGHT } from './ui/pixel/font';
import { panelBitmap } from './ui/pixel/frames';
import { C, PALETTE } from './ui/pixel/palette';
import { PixelButton, PixelImage } from './ui/pixel/PixelObjects';
import { PixelScene } from './ui/pixel/PixelScene';
import type { SceneText } from './ui/pixel/SharpText';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { namedIcon } from './ui/sharp/namedIcon';
import { StaffView } from './ui/staff/StaffView';

export interface OriginalBookData {
  /** The book's id. */
  book: string;
  /** Open it at the page of this number: the student comes back from it. Left out, at the next number, or at the title page with nothing learned yet. */
  number?: number;
  /** Open it at its title page, whatever is learned: the student came from another book's, where the way back is. */
  title?: boolean;
}

/** A chapter's name in the display lettering, as the lesson book's heading (`LessonBookScene`), and the title's; layout cells. AX-3 provisional: the sizes. */
const HEADING = { xHeight: 4.5, least: 3.5, baseline: 8.5 } as const;
const TITLE = { xHeight: 7, least: 4 } as const;
/** Sizes of the writing against the usual line: a number, the count of the learned, the composer, a small line. */
const SCALE = { number: 1.35, learned: 1.6, composer: 1.25, small: 0.85, chapter: 0.8 } as const;
/** The layout keeps so much bare paper round a staff (cells, across and up): the page has its own, so the staff is laid out that much larger. */
const BARE = { x: 1.5, y: 1.5 } as const;
/** The prize in front of a number: its height, and the room the figures have after it. */
const PRIZE = { h: 13, clear: 3.5 } as const;
/** The sign of a number moved a semitone, against the usual line, inside its box in the choices. */
const MOVE_SIGN = 0.75;
/** In the list of books the red mark's room in front of a composer. */
const BOOK_INDENT = 8;
/** The pips of a number in parts: their size, from one to the next, under their press's top. */
const PIP = { radius: 1.2, step: 3.8, under: 5.5 } as const;
/** A number shows so many bars at its start, or fewer where its notes would be smaller than `least` layout cells a staff space. AX-3 provisional. */
const BARS = { most: 4, least: 0.95 } as const;
/** The sign on the heading's line that opens the pages' lessons, and a lesson's line on a slip: its medal's room, its number's at the line's end, the most its name takes, the room round it and its size against the usual line. */
const LESSONS_SIGN = { w: 15, h: 12 } as const;
const LESSON_LINE = { medal: 7, number: 13, most: 130, pad: 10, scale: 0.85 } as const;
/** The pairs of pages the list of books fills. */
const STACK_SPREADS = Math.ceil(ORIGINAL_BOOKS.length / BOOKS_A_SPREAD);
/** How long "not in the game yet" stays by a number that was pressed (ms of wall time). */
const NOT_HERE_MS = 1500;

/** The first bars of `chart` as big as they stand in `size` pixels: four, or fewer where four are too small to read. */
function firstBars(chart: Chart, size: { width: number; height: number }, limits: { maxStaffSpace: number }, least: number): StaffLayout {
  let best: StaffLayout | null = null;
  for (let bars = Math.min(BARS.most, chart.bars.length); bars >= 1; bars--) {
    const layout = layoutStaff(sliceChart(chart, 0, bars - 1), { viewport: size, ...limits, minStaffSpace: 1, barsPerLine: bars, staffGap: 'short' });
    if (best === null || (layout.fits && !best.fits) || (layout.fits === best.fits && layout.staffSpace > best.staffSpace * 1.05)) best = layout;
    if (best.fits && best.staffSpace >= least) break;
  }
  return best!;
}

/**
 * An old teaching book, open (ft_1_59 rules 1, 9 and 10), from the stack by the room's door: first its title page with the
 * chapters, then its numbers in print order, each by its first bars, with its medal, the next one in red with ▶ by the spine.
 * A press on a number opens it, to be learned until it is; its three dots open the worksets and how it was played. Nothing is
 * locked; a number the game has not yet, or one turned off, stands pale. Left and Right turn the page, of the list of books too, Enter goes to the next number, Up and Down walk the presses, Esc leaves.
 */
export class OriginalBookScene extends PixelScene {
  /** A screen of the application layer (d338): its words, signs and staves sharp on the painted book. */
  protected override sharpText = true;
  protected override keyboardNavigation = true;
  protected override pianoNavigation = true;
  protected override pianoByLine = true;
  private book: OriginalBook = ORIGINAL_BOOKS[0]!;
  private spreads: readonly NumberSpread[] = [];
  /** The pages it is open at: 0 the title page, then `spreads`. */
  private open = 0;
  /** The stack's books stand on the pages instead, to pick another. */
  private stack = false;
  /** The two pages the list of books is open at. */
  private stackAt = 0;
  private standing: BookStanding = { held: new Map(), parts: new Map(), learned: new Set(), next: null };
  /** The number whose three dots are open, `lessons` with the open pages' lessons open, or null. */
  private slipOf: number | 'lessons' | null = null;
  /** The student's medals by lesson id, for the slips; empty until they are read. */
  private medals: Readonly<Record<string, Medal>> = {};
  /** The book was picked in the list and no page of it is turned yet: Back shows the list again. */
  private picked = false;
  /** The list is shown by Back from such a book: Back again goes to the room. */
  private listIsBack = false;
  /** The number pressed last that the game has not yet. */
  private notHere: number | null = null;
  private notHereTimer: Phaser.Time.TimerEvent | null = null;
  private staves: StaffView[] = [];
  private slipLayer: Phaser.GameObjects.Container | null = null;
  /** What the slip holds, while it is open: the keyboard and the piano's keys go only there. */
  private slipButtons: PixelButton[] = [];
  /** The things of the page as drawn, for the help and the tests. */
  protected chapterButtons: PixelButton[] = [];
  protected otherBooks: PixelButton[] = [];
  protected numberButtons = new Map<number, PixelButton>();
  protected moreButtons = new Map<number, PixelButton>();
  protected remarkButtons = new Map<number, PixelButton>();
  protected partButtons = new Map<number, PixelButton>();
  /** The sign by the heading that opens the lessons of the open pages. */
  protected lessonsButton: PixelButton | null = null;
  /** The part the student turned a number to. */
  private readonly partOf = new Map<number, number>();

  constructor() {
    super('originalBook');
  }

  init(data: OriginalBookData): void {
    this.book = originalBook(data.book) ?? ORIGINAL_BOOKS[0]!;
    this.partOf.clear();
    this.spreads = numberSpreads(this.book);
    this.standing = bookStanding(contextOf(this), this.book);
    const { learned, next } = this.standing;
    const at = data.title ? null : data.number ?? (learned.size > 0 ? next : null);
    this.open = at === null ? 0 : spreadOf(this.book, at);
    this.stack = false;
    this.picked = data.title === true;
    this.listIsBack = false;
    this.slipOf = null;
    this.notHere = null;
  }

  override create(): void {
    watchKeyBash(this, contextOf(this).keyboard, () => this.leave());
    this.input.on('wheel', (p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      if (dy !== 0 && !this.menuOpen && !this.pointerOnInventory(p)) this.turnTo(this.openAt + (dy > 0 ? 1 : -1));
    });
    super.create();
    void contextOf(this).profiles.knowledge().then(({ medals }) => {
      this.medals = medals;
      if (this.slipOf !== null && this.scene.isActive()) this.redraw();
    });
  }

  protected override clear(): void {
    this.staves.forEach((s) => s.destroy());
    this.staves = [];
    this.slipLayer?.destroy();
    this.slipLayer = null;
    this.slipButtons = [];
  }

  /** Back closes the open choices or the list of books first, and leads from a book just picked in the list to the list; then it goes to the room. */
  protected override back(): void {
    if (this.stack) return this.listIsBack ? this.leave() : this.showStack(false);
    if (this.slipOf === null && this.picked) {
      this.showStack(true);
      this.listIsBack = true;
      return;
    }
    if (this.slipOf === null) return this.leave();
    this.slipOf = null;
    this.redraw();
  }

  protected override focusables(): PixelButton[] {
    return this.slipOf === null ? super.focusables() : this.slipButtons;
  }

  override helpAreas(): ReturnType<PixelScene['helpAreas']> {
    const boxes = (buttons: Iterable<PixelButton>) => [...buttons].map((b) => b.screenRect());
    return { ...super.helpAreas(), chapter: boxes(this.chapterButtons), book: boxes(this.otherBooks), number: boxes(this.numberButtons.values()), more: boxes(this.moreButtons.values()), lessons: boxes(this.lessonsButton ? [this.lessonsButton] : []) };
  }

  protected draw(): void {
    this.sky();
    this.chapterButtons = [];
    this.otherBooks = [];
    this.numberButtons.clear();
    this.moreButtons.clear();
    this.remarkButtons.clear();
    this.partButtons.clear();
    this.lessonsButton = null;
    const book = this.bookOnScreen();
    this.openBook(book);
    this.inkWriting = true;
    if (this.stack) {
      this.books(book);
      this.inkWriting = false;
      return;
    }
    const spread = this.spreads[this.open - 1];
    if (spread) this.numbers(spread, book);
    else this.title(book);
    this.bookPager({ page: this.open, pages: this.spreads.length + 1 }, book, (to) => this.turnTo(to));
    this.inkWriting = false;
    if (this.slipOf === null) return;
    if (this.slipOf === 'lessons') return this.pageLessons(spread!);
    const piece = this.shown(this.slipOf);
    if (piece) this.slip(this.slipOf, piece, this.moreButtons.get(this.slipOf)!);
  }

  /** The title page: whose book it is and how much of it is learned; on the right page the chapters, the one of the next number in red. */
  private title(book: Rect): void {
    const { held, learned, next } = this.standing;
    const chapters = chaptersOf(this.book), at = titlePage(book, chapters.length);
    const centred = (y: number, value: string, colour: number, scale: number): void => {
      const text = this.label(0, y, value, colour), size = Math.min(scale, at.w / text.width);
      text.setScale(size).setX(at.centre - (text.width * size) / 2);
    };
    centred(at.composer, this.book.composer, C.umberDark, SCALE.composer);
    // the title on two lines, broken where they are most alike
    const words = t(bookTitleKey(this.book.id) as StringKey).split(' ');
    const lines = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')] as const);
    const longer = (pair: readonly [string, string]) => Math.max(...pair.map((l) => this.textWidth(l)));
    lines.sort((a, b) => longer(a) - longer(b))[0]!.forEach((line, i) => {
      const lettered = this.lettering(0, at.title[i]!, [line], { set: 'front', ink: INKS.book, xHeight: TITLE.xHeight, least: TITLE.least, room: at.w });
      if (lettered) lettered.centreOn(at.centre);
      else centred(at.title[i]! - CAP_HEIGHT, line, C.white, SCALE.composer);
    });
    const subtitle = bookSubtitleKey(this.book.id);
    if (isStringKey(subtitle)) centred(at.subtitle, t(subtitle), C.umberDark, 1);
    centred(at.opus, this.book.opus, C.umberDark, 1);
    centred(at.learned, `${learned.size} / ${this.book.numbers}`, C.gold, SCALE.learned);
    this.otherBooks.push(this.button({
      ...rectCentre(at.others), width: at.others.w, height: at.others.h, label: t('book.others'), keepCase: true, look: 'ink', inkBox: true, icon: TOOL_ICONS.bookOpen, onClick: () => this.showStack(true),
    }));
    chapters.forEach((chapter, i) => {
      const row = at.chapters[i]!, here = next !== null && next >= chapter.from && next <= chapter.to;
      const some = [...held.keys()].some((n) => n >= chapter.from && n <= chapter.to);
      const y = row.y + Math.floor((row.h - CAP_HEIGHT) / 2), colour = here ? C.gold : some ? C.white : C.umber;
      // a chapter without a name is its numbers alone
      const name = this.chapterName(chapter), range = `${chapter.from}-${chapter.to}`;
      const numbers = this.line(0, y, chapter.id === null ? '' : range, row.w, here ? C.gold : some ? C.umberDark : C.umber, SCALE.chapter);
      numbers.setX(row.x + row.w - numbers.width * numbers.scaleX - 1);
      const text = this.line(row.x + 6, y, chapter.id === null ? range : name, numbers.x - row.x - 9, colour, SCALE.chapter);
      const sign = here ? this.label(row.x, y, MARK.late, C.gold) : null;
      const button = this.button({
        ...rectCentre(row), width: row.w, height: row.h, label: name, keepCase: true, ownLabel: true, look: 'ink', picture: createBitmap(row.w, row.h),
        onClick: () => this.turnTo(spreadOf(this.book, chapter.from)),
      });
      button.attach(text, numbers, ...(sign ? [sign] : []));
      this.chapterButtons.push(button);
    });
  }

  /** A chapter's name, or its numbers where the print names none. */
  private chapterName({ id, from, to }: Chapter): string {
    return id === null ? t('book.tens', { from, to }) : t(chapterKey(this.book.id, id) as StringKey);
  }

  /** The list of books, open at the pages the open book stands on, or back to that book. */
  private showStack(shown: boolean): void {
    this.stack = shown;
    this.listIsBack = false;
    this.stackAt = Math.floor(ORIGINAL_BOOKS.indexOf(this.book) / BOOKS_A_SPREAD);
    this.hideFocus();
    this.redraw();
  }

  /** The books of the stack to pick from, the easiest first, eight on two pages: whose each is, its title and how much of it is learned; the open one in red. */
  private books(book: Rect): void {
    const from = this.stackAt * BOOKS_A_SPREAD, rows = stackPage(book, ORIGINAL_BOOKS.length - from), titles = ORIGINAL_BOOKS.map((b) => t(bookTitleKey(b.id) as StringKey));
    // the titles in one size, the one the longest needs
    const size = Math.min(SCALE.chapter, (rows[0]!.w - BOOK_INDENT - 1) / Math.max(...titles.map((title) => this.textWidth(title))));
    ORIGINAL_BOOKS.slice(from, from + BOOKS_A_SPREAD).forEach((other, i) => {
      const row = rows[i]!, open = other === this.book, learned = learnedNumbers(contextOf(this), other.id);
      const done = learned > 0 ? this.label(0, row.y + 5, `${learned} / ${other.numbers}`, C.umberDark) : null;
      done?.setScale(SCALE.chapter).setX(row.x + row.w - done.width * SCALE.chapter - 1);
      const x = row.x + BOOK_INDENT, room = (done?.x ?? row.x + row.w) - x - 4;
      const name = this.line(x, row.y + 5, other.composer, room, open ? C.gold : C.white);
      const title = this.line(x, row.y + 18, titles[from + i]!, row.x + row.w - x - 1, C.umberDark, size);
      const button = this.button({
        ...rectCentre(row), width: row.w, height: row.h, label: `${other.composer}, ${other.opus}`, keepCase: true, ownLabel: true, look: 'ink', picture: createBitmap(row.w, row.h),
        onClick: () => (open ? this.showStack(false) : startScene(this, 'originalBook', { book: other.id, title: true })),
      });
      button.attach(name, title, ...(done ? [done] : []), ...(open ? [this.label(row.x, row.y + 5, MARK.late, C.gold)] : []));
      this.otherBooks.push(button);
    });
    if (STACK_SPREADS > 1) this.bookPager({ page: this.stackAt, pages: STACK_SPREADS }, book, (to) => this.turnTo(to));
  }

  /** Two pages of numbers under their chapter's heading, which leads back to the chapters. */
  private numbers(spread: NumberSpread, book: Rect): void {
    const pages = numberPages(book), { id } = spread.chapter, more = id === null ? '' : `${chapterKey(this.book.id, id)}.more`;
    const name = id === null ? t(bookTitleKey(this.book.id) as StringKey) : this.chapterName(spread.chapter), { heading } = pages.left;
    const x = Math.max(heading.x, this.titleX(heading.x)), room = heading.x + heading.w - x - LESSONS_SIGN.w;
    const lettered = this.lettering(x, heading.y + HEADING.baseline, [name], { set: 'front', ink: INKS.book, xHeight: HEADING.xHeight, least: HEADING.least, room });
    const written = lettered ?? this.line(x, heading.y + 2, name, room, C.white);
    const back = { x, y: heading.y - 1, w: Math.min(room, Math.ceil(lettered ? lettered.letterBox.right : this.textWidth(name)) + 2), h: 12 };
    this.button({
      ...rectCentre(back), width: back.w, height: back.h, label: t('book.chapters'), tooltip: t('book.chapters'), keepCase: true, ownLabel: true, look: 'ink', picture: createBitmap(back.w, back.h),
      onClick: () => this.turnTo(0),
    }).attach(written);
    this.lessonsSign(spread, { x: heading.x + heading.w - LESSONS_SIGN.w, y: back.y });
    if (spread.begins && isStringKey(more)) this.line(pages.right.heading.x + 1, heading.y + 3, t(more), pages.right.heading.w - 45, C.umberDark, SCALE.small);
    this.page(spread.left, pages.left);
    this.page(spread.right, pages.right);
  }

  private page(numbers: readonly number[], page: NumberPage): void {
    numbers.forEach((number, i) => this.row(number, page.rows[i]!));
  }

  private row(number: number, row: NumberRow): void {
    const held = this.shown(number), off = held !== undefined && !contextOf(this).profiles.isPieceOn(held.chart.id);
    const piece = off ? undefined : held, next = number === this.standing.next;
    const figures = this.label(0, row.number.y, String(number), next ? C.gold : piece ? C.white : C.umber);
    const size = Math.min(SCALE.number, (row.number.right - row.prize.x - PRIZE.clear) / figures.width);
    figures.setScale(size).setX(row.number.right - figures.width * size);
    const remark = this.book.remarks.find((r) => r.number === number);
    const button = this.button({
      ...rectCentre(row.open), width: row.open.w, height: row.open.h, label: t('book.number', { n: number }), ownLabel: true, look: 'ink', picture: createBitmap(row.open.w, row.open.h),
      onClick: () => (piece ? this.openNumber(number, piece) : this.sayNotHere(number)),
    });
    button.attach(figures);
    if (!piece) {
      // a number the print joins to another one has its remark to say, not that it is missing
      const missing = remark ? remarkKey(this.book.id, remark.id) as StringKey : 'book.notHere';
      if (this.notHere === number) this.line(row.staff.x + 2, row.number.y + 2, t(off ? 'book.off' : missing), row.staff.w - 4, C.umberDark);
      return;
    }
    this.numberButtons.set(number, button);
    if (next) button.attach(this.label(row.open.x - 8, row.number.y + 1, MARK.late, C.gold).setName('nextNumber'));
    if (remark) {
      // the book's remark behind an asterisk, as in the print: a press, or the pointer on it, says its one line
      const said = t(remarkKey(this.book.id, remark.id) as StringKey);
      const sign: PixelButton = this.button({ ...rectCentre(row.remark), width: row.remark.w, height: row.remark.h, label: said, tooltip: said, look: 'ink', ownLabel: true, keepCase: true, picture: createBitmap(row.remark.w, row.remark.h), onClick: () => (remark.moves ? this.openMovesOf(number) : sign.sayName()) });
      sign.attach(this.label(row.remarkSign.x, row.remarkSign.y, '*', C.white).setScale(SCALE.number));
      this.remarkButtons.set(number, sign);
    }
    this.partPips(number, piece, row);
    if (!next) this.prize(piece, row.prize);
    this.staff(piece.chart, row.staff);
    const more = this.button({
      ...rectCentre(row.dots), width: row.dots.w, height: row.dots.h, label: t('menu.cardMore'), tooltip: t('menu.cardMore'), look: 'ink', icon: TOOL_ICONS.cardMore, iconOnly: true,
      onClick: () => this.openSlipOf(number),
    });
    this.moreButtons.set(number, more);
  }

  /**
   * What the student won on a played number, one sign in front of it: the clef of learning it in its medal, its outline while
   * it is not learned yet; all else it won is in its details. None on a number never played, nor with learning off.
   */
  private prize({ chart }: Piece, at: NumberRow['prize']): void {
    const { profiles, flags } = contextOf(this), kept = profiles.learnProgressOf(chart.id);
    if (!flags.learn || (kept.lastDay === null && !profiles.recordFor(chart.id))) return;
    const medal = pieceClef(chart, kept, profiles.learnSettings, profiles.practiceFor(chart.id));
    this.root.add(drawMedalClef(this, medal, at, clefSpaceFor(PRIZE.h), C.umber).setName(`prize:${medal ?? 'empty'}`));
  }

  /** Under a number in parts a pip for each, filled once it is learned, the one the row shows ringed in red; a press shows the next part. */
  private partPips(number: number, piece: Piece, row: NumberRow): void {
    const parts = this.standing.parts.get(number);
    if (!parts) return;
    const at = parts.findIndex((p) => p.piece === piece), label = t('book.part', { n: at + 1, of: parts.length });
    const press: PixelButton = this.button({
      ...rectCentre(row.parts), width: row.parts.w, height: row.parts.h, label, tooltip: label, ownLabel: true, look: 'ink', picture: createBitmap(row.parts.w, row.parts.h),
      onClick: () => {
        this.partOf.set(number, (at + 1) % parts.length);
        this.redraw();
      },
    });
    parts.forEach(({ learned }, i) => {
      const x = row.number.right - PIP.radius - (parts.length - 1 - i) * PIP.step, shown = i === at;
      const pip = this.add.circle(x, row.parts.y + PIP.under, PIP.radius).setStrokeStyle(shown ? 0.9 : 0.5, PALETTE[shown ? C.redDark : C.umberDark]);
      if (learned) pip.setFillStyle(PALETTE[C.umberDark]);
      this.root.add(pip);
    });
    this.partButtons.set(number, press);
  }

  /** The piece a number's row shows: of a number in parts the one the student turned to, else the one `bookStanding` opens. */
  private shown(number: number): Piece | undefined {
    const turned = this.partOf.get(number);
    return (turned === undefined ? undefined : this.standing.parts.get(number)?.[turned]?.piece) ?? this.standing.held.get(number);
  }

  /** The number's first bars on the page itself, no sheet under them. */
  private staff(chart: Chart, rect: Rect): void {
    const k = this.root.scaleX, { maxStaffSpace } = staffSpaceLimits(this.scale.zoom);
    const layout = firstBars(chart, { width: (rect.w + 2 * BARE.x) * k, height: (rect.h + 2 * BARE.y) * k }, { maxStaffSpace }, BARS.least * k);
    this.staves.push(new StaffView(this, layout, undefined, undefined, { x: this.root.x + (rect.x - BARE.x) * k, y: this.root.y + (rect.y - BARE.y) * k }, [], null));
  }

  /** A number's choices beside its dots, over the page (rule 9): how it was played, the pin and the worksets, as on the piece book's card, and under them its lessons by name (rule 12). A press anywhere else closes them. */
  private slip(number: number, piece: Piece, dots: PixelButton): void {
    const { profiles } = contextOf(this), id = piece.chart.id, { rect } = dots, pinned = profiles.pinnedPieceIds.includes(id);
    const saved = (change: Promise<unknown>): void => void change.then(() => {
      if (this.scene.isActive()) this.redraw();
    });
    const layer = this.openSlip();
    // the number they belong to, framed, as the slip may lie over its neighbour
    const row = this.numberButtons.get(number)!.rect;
    layer.add(this.add.rectangle(row.x, row.y, row.width, row.height).setOrigin(0, 0).setStrokeStyle(0.5, PALETTE[C.gold]));
    const moves = this.moveTools(number, piece);
    const slip = drawChoicesSlip({
      scene: this, root: layer, width: this.px.width, outer: { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, size: INFO_SIZE,
      tools: [{ label: t('info.button'), look: { tooltip: t('menu.details'), keepCase: true }, onClick: () => startScene(this, 'results', { chartId: id, tab: 'info', fromSong: this.comeBack(number) }) },
        ...moves,
        { label: t(pinned ? 'book.unpin' : 'book.pin'), look: { icon: TOOL_ICONS.pin, iconOnly: true, inkFilled: true }, active: pinned, onClick: () => saved(profiles.setPiecePinned(id, !pinned)) }],
      inside: (n) => profiles.worksetIds(n).includes(id),
      toggle: (n: Workset, inside) => saved(inside ? profiles.takeOutOfWorkset(n, [id]) : profiles.setInWorkset(n, id, true)),
    });
    const lessons = this.lessonLines(layer, contextOf(this).pieces.lessonsOf(id).map(({ topic }) => ({ topic, number })), slip.box);
    this.slipButtons = [...slip.tools, ...slip.sets.values(), ...lessons];
  }

  private openSlipOf(number: number): void {
    this.slipOf = number;
    this.redraw();
  }

  /** From the number's asterisk: its choices, at the first one the remark asks for. */
  private openMovesOf(number: number): void {
    this.openSlipOf(number);
    const first = this.slipButtons[1]; // after the details (`slip`)
    if (first) this.focusOn(first);
  }

  /** The number a semitone higher or lower, where the book asks for it (rule 10): a press plays it there. */
  private moveTools(number: number, { chart }: Piece): SlipTool[] {
    const asked = movesOf(this.book, number);
    return (asked?.by ?? []).filter((by) => semitoneAway(chart, by, asked!.fingers) !== null).map((by) => {
      const sign = t(by > 0 ? 'book.higherSign' : 'book.lowerSign');
      return {
        label: t(by > 0 ? 'book.higher' : 'book.lower'), look: { tooltip: t(by > 0 ? 'book.higher' : 'book.lower'), keepCase: true, fitted: { lines: [sign], scale: MOVE_SIGN } },
        onClick: () => {
          keepLastBook(contextOf(this), this.book.id);
          startScene(this, 'practice', { chartId: chart.id, moved: { by, fingers: asked!.fingers }, fromSong: this.comeBack(number) });
        },
      };
    });
  }

  /** A layer for a slip over the page; a press beside the slip closes it. */
  private openSlip(): Phaser.GameObjects.Container {
    const layer = (this.slipLayer = this.overlayLayer().setName('choices'));
    const close = this.add.rectangle(0, 0, this.px.width, this.px.height, 0x000000, 0).setOrigin(0, 0).setInteractive();
    close.on('pointerup', () => this.back());
    layer.add(close);
    return layer;
  }

  /** The lessons the numbers of the open pages lead to (rule 12), each once, with the first number that does. */
  private lessonsOn({ left, right }: NumberSpread): { topic: string; number: number }[] {
    const { pieces, profiles } = contextOf(this);
    const held = [...left, ...right].flatMap((number) => (this.standing.parts.get(number)?.map((p) => p.piece) ?? [this.standing.held.get(number)]).flatMap((p) => (p && profiles.isPieceOn(p.chart.id) ? [{ number, ties: pieces.lessonsOf(p.chart.id) }] : [])));
    return lessonsAmong(held.map((h) => h.ties)).map((topic) => ({ topic, number: held.find((h) => h.ties.some((l) => l.topic === topic))!.number }));
  }

  /** One sign at the end of the chapter's heading line, over the numbers' dots: a press lists the lessons of the open pages, so no row of a number carries one. */
  private lessonsSign(spread: NumberSpread, at: { x: number; y: number }): void {
    if (this.lessonsOn(spread).length === 0) return;
    const { w, h } = LESSONS_SIGN;
    this.lessonsButton = this.button({
      x: at.x + w / 2, y: at.y + h / 2, width: w, height: h, label: t('book.lessons'), tooltip: t('book.lessons'), look: 'ink', inkBox: true, icon: TOOL_ICONS.bookOpen, iconOnly: true,
      onClick: () => {
        this.slipOf = 'lessons';
        this.redraw();
      },
    });
  }

  /** The lessons of the open pages, by name under their sign. */
  private pageLessons(spread: NumberSpread): void {
    const { rect } = this.lessonsButton!;
    this.slipButtons = this.lessonLines(this.openSlip(), this.lessonsOn(spread), { x: rect.x, y: rect.y, w: rect.width, h: rect.height });
  }

  /** The names of lessons on a slip hung from `by`, each a press that opens the lesson, with its medal before it once the student has one, and on the pages' list the number that needs it at the line's end; the lesson leads back to that number's page. */
  private lessonLines(layer: Phaser.GameObjects.Container, topics: readonly { topic: string; number: number }[], by: Rect): PixelButton[] {
    const lessons = topics.flatMap(({ topic, number }) => LESSONS.filter((l) => l.topic === topic).map((l) => ({ id: l.id, topic, number })));
    if (lessons.length === 0) return [];
    const names = lessons.map((l) => t(topicNameKey(l.topic) as StringKey)), some = lessons.some((l) => this.medals[l.id]);
    const signed = this.slipOf !== 'lessons', end = signed ? 0 : LESSON_LINE.number;
    const inset = some ? LESSON_LINE.medal : 0, w = Math.min(LESSON_LINE.most, Math.ceil(LESSON_LINE.scale * Math.max(...names.map((n) => this.textWidth(n)))) + LESSON_LINE.pad) + inset + end;
    const at = lessonSlip(lessons.length, w, by, { w: this.px.width, h: this.px.height }, signed);
    const panel = new PixelImage(this, at.panel.x, at.panel.y, panelBitmap(at.panel.w, at.panel.h, 'bubble')).setName('lessonSlip');
    panel.setInteractive(); // a press between the lines never reaches the page
    layer.add(panel);
    const sign = recolor(TOOL_ICONS.bookOpen, { [C.white]: C.umberDeep });
    if (at.sign) layer.add(namedIcon(this, Math.round(at.sign.x - sign.width / 2), Math.round(at.sign.y - sign.height / 2), sign, this.root.scaleX));
    return lessons.map((lesson, i) => {
      const line = at.lines[i]!, medal = this.medals[lesson.id];
      if (medal) layer.add(drawMedalClef(this, medal, { x: line.x + LESSON_LINE.medal / 2 - 1, y: line.y + line.h / 2 }, clefSpaceFor(line.h - 3)).setName(`medal:${medal}`));
      if (!signed) {
        const figures = this.sceneText(0, line.y + (line.h - CAP_HEIGHT * SCALE.small) / 2, String(lesson.number), { color: C.umber }).setScale(SCALE.small);
        layer.add(figures.setX(line.x + line.w - 2 - figures.width * SCALE.small));
      }
      // the whole line is the press, its medal too: the name starts after an empty picture as wide as the medal
      return new PixelButton(this, layer, {
        ...rectCentre(line), width: line.w, height: line.h, ...(some ? { icon: createBitmap(LESSON_LINE.medal - 3, 1) } : {}), label: names[i]!, keepCase: true, look: 'ink', sharp: true, sharpInk: true, align: 'left', fitted: { lines: [names[i]!], scale: Math.min(LESSON_LINE.scale, (line.w - inset - end - LESSON_LINE.pad) / this.textWidth(names[i]!)) },
        onClick: () => startScene(this, 'lesson', { id: lesson.id, from: this.comeBack(lesson.number) }),
      });
    });
  }

  /** A line of the page `room` wide, written smaller where it is too long. */
  private line(x: number, y: number, value: string, room: number, colour: number, scale = 1): SceneText {
    const text = this.label(x, y, value, colour), size = Math.min(scale, room / Math.max(1, text.width));
    return text.setScale(size).setY(y + ((1 - size) * CAP_HEIGHT) / 2);
  }

  /** The keys the book takes before the focus ring: with no ring shown Left and Right turn the page and Enter goes to the next number; Up and Down show the ring. */
  protected override screenKey(event: KeyboardEvent): boolean {
    if (this.slipOf !== null) return false;
    if (event.key === 'PageUp') this.turnTo(this.openAt - 1);
    else if (event.key === 'PageDown') this.turnTo(this.openAt + 1);
    else if (event.key === 'Home') this.turnTo(0);
    else if (this.focusedButton) return false;
    else if (event.key === 'ArrowLeft') this.turnTo(this.openAt - 1);
    else if (event.key === 'ArrowRight') this.turnTo(this.openAt + 1);
    else if (event.key === 'Enter' && !event.repeat && !this.stack) this.toNext();
    else return false;
    return true;
  }

  /** To the page of the next number; from there, the number itself. */
  private toNext(): void {
    const { next } = this.standing;
    if (next === null) return;
    const page = spreadOf(this.book, next), piece = this.shown(next);
    if (page !== this.open) this.turnTo(page);
    else if (piece) this.openNumber(next, piece);
  }

  /** The pages turned to: of the list of books while it is shown, else of the book. */
  private get openAt(): number {
    return this.stack ? this.stackAt : this.open;
  }

  private turnTo(page: number): void {
    const to = Math.max(0, Math.min(this.stack ? STACK_SPREADS - 1 : this.spreads.length, page));
    if (to === this.openAt) return;
    if (this.stack) this.stackAt = to;
    else {
      this.open = to;
      this.picked = false;
    }
    this.slipOf = null;
    this.notHere = null;
    this.hideFocus();
    this.redraw();
  }

  private sayNotHere(number: number): void {
    this.notHere = number;
    this.notHereTimer?.remove();
    this.notHereTimer = this.time.delayedCall(NOT_HERE_MS, () => {
      this.notHere = null;
      this.redraw();
    });
    this.redraw();
  }

  private comeBack(number: number): { original: string; number: number } {
    return { original: this.book.id, number };
  }

  /** A number, or the part of it shown, not learned yet opens to be learned bar by bar, and is the piece in hand from then on; a learned one is played. */
  private openNumber(number: number, piece: Piece): void {
    const part = this.standing.parts.get(number)?.find((p) => p.piece === piece);
    openBookNumber(this, piece, this.comeBack(number), part?.learned ?? this.standing.learned.has(number));
  }

  private leave(): void {
    startScene(this, 'profile');
  }
}
