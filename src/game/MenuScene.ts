import type Phaser from 'phaser';
import { pieceTitle } from '../core/text/pieceTitle';
import { cardGrid } from '../core/layout/cardGrid';
import { pageOf, stepItem, type PagingOptions } from '../core/layout/paging';
import { rectCentre } from '../core/layout/rect';
import { type StringKey, t } from '../core/text/strings';
import { contextOf } from './context';
import type { Piece } from './content';
import { BOOKMARKS, SUPERUSER_BOOKMARKS, byPlace, composersOf, groupsOf, isStudy, piecesByComposer, piecesByStyle, stylesIn, surnameOf, piecesUnderBookmark, piecesThatAreOn, type Bookmark, type PieceGroup } from './pieceList';
import { BOOK_ORDERS, orderBook, type BookOrder } from '../core/layout/bookOrder';
import { BOOK_PAGE } from '../core/layout/bookPages';
import type { MenuItem } from './ui/pixel/PixelScene';
import { curriculumMark, type CurriculumMark } from '../core/curriculum/bookMark';
import { dayNumber } from '../core/curriculum/evaluate';
import type { Medal } from '../core/curriculum/play';
import { CHARACTER_PIECES } from './adventure/scenesData';
import { pieceClef, pieceLearned } from '../core/learn/route';
import { barlinePrize, clefPrize, eyePrize, foxPrize, mendPrize, touchPrize, metronomePrize, signaturePrize } from './practice/rewardNotes';
import { performanceRewards } from '../core/learn/performance';
import { tempoRewards } from '../core/autotrain/prizes';
import { autotrainRulesFor } from '../core/autotrain/rules';
import { CHARACTER_INK } from './ui/pixel/talkArt';
import { teacherStatuses } from './teacher/teacherStatuses';
import { dayString } from '../io/teacher/teacherDesk';
import type { ToolbarItem } from './ui/pixel/PixelScene';
import type { PieceRecord } from '../core/progression';
import { C } from './ui/pixel/palette';
import { CAP_HEIGHT, LINE_HEIGHT } from './ui/pixel/font';
import type { PianoTarget } from './ui/piano/PianoNavigator';
import { NAV_TAG_SMALL } from './ui/sharp/pianoNavShapes';
import { PixelBar, PixelButton, PixelImage, SHARP_INK_BOX, type PixelButtonOptions } from './ui/pixel/PixelObjects';
import { panelBitmap } from './ui/pixel/frames';
import type { SceneText } from './ui/pixel/SharpText';
import { FOLD, MENU_GAP, MENU_PAD, PixelScene } from './ui/pixel/PixelScene';
import { complexityOf } from '../core/properties/complexity';
import { styleNameKeys } from '../core/properties/styles';
import { listGrid } from '../core/layout/dropMenu';
import { pieceStyles } from './menu/pieceStyles';
import { INSIGNIA_HEIGHT, INSIGNIA_WIDTH, insigniaIcon } from './ui/sharp/insigniaShapes';
import { SharpImage } from './ui/sharp/SharpImage';
import { VERSION_SIGN, versionSign } from './ui/sharp/versionShapes';
import { oneEntryPieces, songVersions } from './songVersions';
import { BUBBLE, DUMBBELL, ICONS, NEW_PIECE_HEIGHT, PENCIL, newPieceArt } from './ui/pixel/iconArt';
import { createBitmap, flipX, recolor, type Bitmap } from './ui/pixel/bitmap';
import { clipToWidth, titleLines } from '../core/text/clip';
import { pieceOutline } from '../core/song/outline';
import { pieceFactsOf } from '../core/song/resolve';
import { HAT, hatPicture } from './ui/pixel/menuArt';
import { ART_DETAIL } from '../core/layout/frame';
import { BOOK_PALETTE, BOOKMARK_FORK, DRAFTS_SILK, WORKSET_SILK, paintBookmark } from './ui/pixel/paint/book';
import { fullAccess } from './fullAccess';
import type { Rect } from '../core/layout/rect';
import { startScene } from './scenes';
import { learnBook } from './ui/pixel/standArt';
import { CLEF_FLIGHT, clefDrop, type Box } from '../core/layout/clefFlight';
import { barlineSpaceFor, clefSpaceFor, drawMedalBarline, drawMedalClef, drawMedalMark, drawMedalSignature, markSpaceFor, signatureSpaceFor } from './practice/prizeGlyphs';
import type { Medal as LearnMedal } from '../core/learn/progress';
import type { KeriScreen } from './visit/islandVisit';
import { motionAllowed } from './motion';
import { pinnedFirst } from '../core/progression/pieceSwitch';
import { TIDY_RULES, WORKSETS, firstFill, tidyCandidates, tidySongs, type TakenOut, type Workset } from '../core/progression/worksets';
import { learnedHand, tidyCardOn } from '../core/learn/progress';
import { trainerAsks } from '../core/exchange/trainer';
import { drawTidyCard, type TidyRow } from './menu/TidyCard';
import { WORKSET_ICON } from './menu/worksetIcons';
import { TOOL_ICONS } from './ui/pixel/toolArt';

/** Piece maker (from the main menu): the Make list opens directly, with Back to the main menu. Saves no progress. */
export const MAKER_KEY = 'maker';

/**
 * A piece picked to learn in Kiur's book (ft_1_32 rule 14), from the book or a song page: opened in learning, as a one-off
 * that leaves the piece in hand as it is unless the book `holds` (the room's empty sheet, ft_1_62 rule 1).
 */
export function learnPick(holds: boolean): { learn: true; oneOff?: true } {
  return holds ? { learn: true } : { learn: true, oneOff: true };
}

/**
 * `forKiur`: the piece picked goes to Kiur, not to the piano: `learn` opens it to be learned bar by bar (ft_1_32 rule 14),
 * `turns` takes it to the room for his questions (ft_1_21.AC14), `hand` makes it the piece in hand and goes back to its map (the
 * piece map's swap, ft_1_62 rule 8).
 */
export interface MenuData {
  forKiur?: 'learn' | 'turns' | 'hand';
  /**
   * With `forKiur: 'learn'`: the piece picked becomes the piece in hand (the room's empty sheet, ft_1_62 rule 1); absent, it is
   * a one-off learning from Kiur's board that leaves the piece in hand as it is.
   */
  holds?: boolean;
  /** A piece just learned: its clef drops onto its card (ft_1_32.AC22). */
  clefFlight?: ClefFlight;
}

/**
 * The learned piece's clef coming into the book (ft_1_32.AC22): the piece, its clef before and after learning, where the
 * practice screen left the grown clef (screen pixels), and the character the piece goes on to after the landing.
 */
export interface ClefFlight {
  chartId: string;
  before: LearnMedal | null;
  after: LearnMedal;
  from: Box;
  then?: KeriScreen | 'profile' | 'pieceMap';
  /** Pulse won (ft_1_64 rule 9): the piece's own time signature comes instead of the clef, onto its own sign; the medals are its. */
  signature?: { num: number; den: number };
  /** Tempo won (ft_1_35 rule 13): the piece's metronome mark (♩ = `bpm`) comes instead, onto its own sign; the medals are its. */
  mark?: { bpm: number };
  /** Performance's medal won or raised (ft_1_67 rule 8): the piece's final double barline comes instead, onto its own sign. */
  barline?: true;
}

/** The signs that say what kind of piece it is: a study's dumbbell (ft_1_59.AC5), a character's speech bubble in its colour. */
function kindSigns(piece: Piece): { bitmap: Bitmap; name: string }[] {
  const teacher = CHARACTER_PIECES.get(piece.chart.id);
  return [
    ...(isStudy(piece) ? [{ bitmap: DUMBBELL, name: 'studySign' }] : []),
    ...(teacher === undefined ? [] : [{ bitmap: recolor(BUBBLE, { [C.white]: CHARACTER_INK[teacher] ?? C.teal }), name: 'characterBubble' }]),
  ];
}

/** Which sign of the card a flight lands on. */
function flightKind(flight: ClefFlight): 'barline' | 'mark' | 'signature' | 'clef' {
  return flight.barline ? 'barline' : flight.mark ? 'mark' : flight.signature ? 'signature' : 'clef';
}

const CARD_HEIGHT = 32;
/** So many pieces have a note on the first page of notes (ft_1_90); its last one is for the turn of the page. */
const BOOK_NOTES = 7;
/** Under the band (ft_1_20) a card's row is at least 28 high; a page's rows share out its whole height (`cardGrid`'s `pageCell`). */
const BAND_CARD_ROW = 28;
const CARD_GAP = 2;
/** The New piece staff's room at each end of its card, so it starts where a piece's title does. */
const NEW_PIECE_INSET = 5;
/** The piece maker's New piece staff: short, so the card's words fit beside it. */
const MAKER_NEW_STAFF = 40;
const MARGIN = 6;
/** The open book's cover from the screen's sides, in cells; the list is written on its pages (`bookGrid`). */
const BOOK_SIDE = 1;
/** The group signs at the end of a title's line keep this far apart. */
const SIGN_GAP = 3;
/** The bar under a curriculum piece's days left: how near its level is to the expected one. */
const NEAR_BAR = { w: 14, h: 5 } as const;
/** A finished curriculum piece's hat (d139): its medal's colours, or strong green without one; light, mid, dark. */
const FINISHED_HAT: Readonly<Record<Medal | 'none', readonly [number, number, number]>> = {
  gold: [C.goldLight, C.gold, C.goldDark],
  silver: [C.cream, C.silver, C.silverDark],
  bronze: [C.orangeLight, C.orange, C.orangeDark],
  none: [C.leafLight, C.leaf, C.leafDark],
};
/** A prize on a piece's card, by the stage or quest it is of. */
interface CardSign { bitmap: Bitmap; name: string; kind: 'mend' | 'ear' | 'touch' | 'eye' | 'barline' | 'mark' | 'signature' | 'clef' }

/** Each bookmark's picture (ft_1_12.AC10): the book's whole list, the pencil of an own piece, the teacher's hat, a head for the characters'. */
const BOOKMARK_ICON: Readonly<Record<Bookmark, () => Bitmap>> = { all: () => TOOL_ICONS.bookOpen, own: () => ICONS.maker, curriculum: () => TOOL_ICONS.teacherHat, character: () => TOOL_ICONS.head, drafts: () => TOOL_ICONS.draftSeal };
/** Each bookmark's silk in the book's palette (`paintBookmark`): red, green, violet, teal, and orange for the drafts. */
const BOOKMARK_SILK: Readonly<Record<Bookmark, number>> = { all: 0, own: 1, curriculum: 2, character: 3, drafts: DRAFTS_SILK };
/**
 * On the left page the rules under the pieces start this much further in, clear of the bookmarks in its outer margin;
 * the right page's outer margin is free for more bookmarks later.
 */
const LEFT_SHIFT = 7;
/**
 * A bookmark's ribbon, in cells: a closed one hangs `shut` wide from `out` cells in; the open one is `open` wide from the
 * screen's edge, lying over the page's margin up to the pieces. Its height and the gap between two.
 */
const TAB = { shut: 16, open: 30, h: 19, gap: 3, out: 5 } as const;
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
/** How far the book's foot is lifted, so the page numbers stand on the screen's last rows. */
const FOOT_UP = 7;
/** Each order's picture in the order button's choices (ft_1_12.AC11). */
const ORDER_ICON: Readonly<Record<BookOrder, Bitmap>> = {
  book: TOOL_ICONS.orderBook, achieved: TOOL_ICONS.orderAchieved, deadline: TOOL_ICONS.orderDeadline, difficulty: TOOL_ICONS.steps, title: TOOL_ICONS.orderTitle, recent: TOOL_ICONS.orderRecent,
};
const ORDER_CELL = { w: 26, h: 20 } as const;
/** A choice of the composer filter (ft_1_12.AC15): a line wide enough for a composer's surname. AX-3 provisional. */
const COMPOSER_CELL = { w: 70, h: 13 } as const;
/** A choice of the style filter (core_05.AC6): a line wide enough for the longest style name in Estonian. AX-3 provisional. */
const STYLE_CELL = { w: 80, h: 13 } as const;
/** The chip of the composer or style the book is filtered to, at the top of the left page (ft_1_12.AC15): its height. */
const CHIP = { h: 11 } as const;
/** While an order choice is under the pointer, the cards it would move are drawn this faint (d286). */
const PREVIEW_FADE = 0.12;
/** The card just taken out of a workset, faint where it stood while it can be put back (ft_1_65 rule 5). */
const TAKEN_OUT_FADE = 0.55;

/**
 * A ribbon's symbol, drawn sharp (d338) at the ribbon's outer end (`right`: the right page's) where every ribbon shows it, open
 * or shut; the ribbon itself is painted (`paintBookmark`).
 */
function ribbonSymbol(icon: Bitmap, width: number, right = false): Pick<PixelButtonOptions, 'icon' | 'iconOnly' | 'iconAt' | 'picture' | 'sharp' | 'sharpIcon'> {
  const middle = 4 + Math.max(TAB.shut - 6, icon.width) / 2;
  return { icon, iconOnly: true, iconAt: right ? width - middle : middle, picture: createBitmap(width, TAB.h), sharp: true, sharpIcon: true };
}

/** The hat of a curriculum piece: in its usual colours, or in the colours of a finished piece's medal. */
function hatFor(mark: CurriculumMark): Bitmap {
  if (!mark.finished) return hatPicture();
  const [light, mid, dark] = FINISHED_HAT[mark.medal ?? 'none'];
  return recolor(hatPicture(), { [C.duskLight]: light, [C.dusk]: mid, [C.duskDark]: mid, [C.duskDeep]: dark });
}
/** The light rule between two pieces on a page, in the umber of the book's faded ink. */
const RULE_COLOUR = C.umberLight;
/** The cards start right under the toolbar's vine. */
const LIST_TOP = 4;
/** The line that says progress is not saved takes this much room above the cards. */
const NO_SAVE_ROOM = 9;
/** Rows the title of Kiur's book (`forKiurTitle`) takes at the top of the page, with the space under it. */
const KIUR_TITLE_ROOM = 13;
/** The title's top, under the book's top edge. */
const KIUR_TITLE_TOP = 6;
/** The "i" and "S" buttons on a card: big enough for a finger at the usual zoom (44 screen pixels at 4x). */
const INFO_SIZE = 11;
/** The "S" button sits this far left of the "i" button (centre to centre). */
const STATS_OFFSET = INFO_SIZE + 3;
/** The hide button stands this much further out than the other small buttons, so a finger reaching for i never takes a piece out. */
const HIDE_GAP = 8;
/** The piece's level stands at least this far from its title, so it never reads as part of it. */
const LEVEL_GAP = 10;
/**
 * The composer's name on a card's second line (ft_1_12.AC14): its letters this size, their top `at` below the card's top
 * (centred on the small buttons), in faded ink. AX-3 provisional.
 */
const COMPOSER = { scale: 0.6, at: 21, ink: C.umberDark } as const;
/** Stands before a song's name on the card of one of its parts. */
const SONG_MARK = '♪';
/** A closed ribbon of an empty workset is drawn this faint (ft_1_65 rule 1). */
const EMPTY_WORKSET_ALPHA = { silk: 0.5, numeral: 0.75 } as const;

/**
 * The piece picker: Kiur, the player's level and XP, and the pieces as cards in two columns, six to a page. A card shows
 * the title, how many stars were earned and which hand plays. No card is locked: levels gate nothing.
 * Drawn in art pixels, so everything stays crisp at any whole-number zoom.
 */
export class MenuScene extends PixelScene {
  /** The piece list is the application's (d338): its words and icons are sharp on the painted book; the book's frame and the days beside a curriculum hat stay pixel. */
  protected override sharpText = true;
  /** Which page of pieces is shown; kept when a piece is played and the player comes back. */
  private page = 0;
  /** The learned piece's clef on its way onto its card, the sign it lands on, and the clef in the air (ft_1_32.AC22). */
  private flight: ClefFlight | null = null;
  private flightSign: PixelImage | null = null;
  private flyer: Phaser.GameObjects.Graphics | null = null;
  /** Where the screen goes on after the clef lands (a character, or the room where Kiur waits); Back goes there at once. */
  private goOnTo: KeriScreen | 'profile' | 'pieceMap' | null = null;
  /** Each card's difficulty stars (ft_1_12 rule 7, d157), by piece id: a press opens the piece's details screen. */
  protected starsButtons = new Map<string, PixelButton>();
  /** An own piece's pencil, which opens it in the piece maker (ft_1_12), by piece id. */
  protected editButtons = new Map<string, PixelButton>();
  /**
   * The button at each card's outer end, by piece id: in a workset, take the piece out of it; elsewhere, open the workset
   * choices (ft_1_65 rules 4 and 5); a draft's Not yet under the Drafts bookmark.
   */
  protected hideButtons = new Map<string, PixelButton>();
  /** The open workset choices of one card (ft_1_65 rule 4), by workset. */
  protected worksetChoices = new Map<Workset, PixelButton>();
  /** Each card's pin (ft_1_12.AC13), by piece id. */
  protected pinButtons = new Map<string, PixelButton>();
  /** The piece whose workset choices are open (ft_1_65 rule 4), or null. */
  protected setsOpenFor: string | null = null;
  /** The workset the book is open at (ft_1_65), or null for the left page's bookmark; opened at the one used last on each visit. */
  protected workset: Workset | null = null;
  /** The worksets' ribbons as drawn, by workset (for the tests and the keyboard). */
  protected worksetButtons = new Map<Workset, PixelButton>();
  /**
   * The piece last taken out of the open workset (ft_1_65 rule 5): its card stays faint where it stood, its button putting
   * it back, until the book turns a page, opens elsewhere or is left; null for none. Kept for the tests.
   */
  protected putBackOf: (TakenOut & { card: string }) | null = null;
  /** A workset whose ribbon rings once as the book is drawn: a piece just went in or out of it (ft_1_65 rule 4). */
  private ringOn: Workset | null = null;
  /** The tidy card over the book (ft_1_65 rule 8): the workset and the pieces it offers, or null; kept for the tests. */
  protected tidy: { n: Workset; rows: TidyRow[] } | null = null;
  /** The tidy card's buttons while it is open: the keys reach only them. */
  private tidyButtons: PixelButton[] = [];
  /** Whether a bookmark or workset was pressed in this visit: the first fill, coming late, then opens nothing. */
  private markPressed = false;
  /** The parts button of a piece that has parts (core_06), by piece id. */
  protected partsButtons = new Map<string, PixelButton>();
  /** Piece maker (from the main menu): the Make list is shown, and Back goes to the main menu. Kept across restarts. */
  private maker = false;
  /**
   * Picking for Kiur, the book's title says what it is for, centred at the top of its left page (`x` to `x` + `width`) in the
   * book's red ink, or in gold on the desk when no book is open, so it is not taken for the piano's book.
   */
  private forKiurTitle(x: number, y: number, width: number): void {
    if (this.forKiur === null) return;
    const title = this.label(x, y, t(this.forKiur === 'turns' ? 'menu.forKiurTurns' : this.forKiur === 'hand' ? 'menu.forHand' : 'menu.forKiurLearn'), C.gold, { maxWidth: width, sharp: false }).setName('forKiur');
    if (this.inkWriting) title.x = Math.round(x + (width - title.width) / 2);
  }

  /** Picking for Kiur (`MenuData.forKiur`): a piece picked is learned with him, or taken to the room for his questions. */
  private forKiur: 'learn' | 'turns' | 'hand' | null = null;
  /** Picking to learn, the piece picked becomes the piece in hand (`MenuData.holds`). */
  private holds = false;

  /** This book as it was opened (for Kiur, holding), for the songs list and song page to give back. */
  private book(): { book?: MenuData } {
    if (this.forKiur === null) return {};
    return { book: { forKiur: this.forKiur, ...(this.holds ? { holds: true } : {}) } };
  }
  /** The title line of each piece on this page (and New piece), in reading order: what the wheel moves along. */
  private pieceButtons: PixelButton[] = [];
  /** How the list was cut into pages, as last drawn: the wheel and Page Up / Page Down turn its pages. */
  private paging: { total: number; options: PagingOptions; first: number } = { total: 0, options: {}, first: 0 };
  /**
   * The marks of the pieces in the curriculum of the player `curriculumPlayer` (ft_1_26.AC8), by piece id: read again on
   * each visit and kept from the last one, so a hat does not blink away while the read is out.
   */
  protected curriculumMarks: ReadonlyMap<string, CurriculumMark> = new Map();
  /** The bookmark the book is open at (ft_1_12.AC10): this visit of the game only, not saved (AX-3 provisional). */
  protected bookmark: Bookmark = 'all';
  /** The drafts approved under the Drafts bookmark in this visit: they stay listed there, ✓ lit, so a wrong press is taken back with ✗ (d293). */
  private approvedThisVisit: string[] = [];
  /** The order the book's pieces are read in (ft_1_12.AC11): this visit of the game only, not saved (AX-3 provisional). */
  protected order: BookOrder = 'book';
  /** The composer the book is filtered to, or null for every piece (ft_1_12.AC15): this visit of the game only, as the order. */
  protected composer: string | null = null;
  /** The songs of more than one version (ft_1_80), by each version's id; read again at every drawing. */
  private versions: ReadonlyMap<string, readonly string[]> = new Map();
  /** The style the book is filtered to, by its id, or null for every style (core_05.AC6): this visit of the game only, as the composer. */
  protected style: string | null = null;
  /** The ids of the styles of the pieces that are on, for the style filter's choices. */
  private styles: string[] = [];
  /** The composers of the pieces that are on, for the composer filter's choices. */
  private composers: string[] = [];
  /** The pieces in the book as drawn (under the bookmark, in the order), and each card on this page with its place among them. */
  private shown: Piece[] = [];
  private slots: { index: number; card: PixelButton; id: string }[] = [];
  /** What an order choice under the pointer draws (d286): the titles that would stand on this page, faint over the faded cards. */
  private orderPreview: Phaser.GameObjects.GameObject[] = [];
  /** The bookmarks as drawn, by mark (for the tests and the keyboard). */
  protected bookmarkButtons = new Map<Bookmark, PixelButton>();
  private curriculumPlayer: string | null = null;
  /** Counts the curriculum reads: a read that comes back after its visit ended draws nothing. */
  private curriculumRead = 0;

  protected override keyboardNavigation = true;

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

  /** One notch of the wheel: the focus moves to the next or previous piece (`pages`: the same place a page on), turning the page when it must. */
  private wheelStep(step: 1 | -1, pages: boolean): void {
    if (this.menuOpen) return;
    const { total, options, first } = this.paging;
    const focused = this.focusedButton;
    const at = focused ? this.pieceButtons.indexOf(focused) : -1;
    const target = stepItem(total, at < 0 ? null : first + at, at < 0 ? 0 : step, { ...options, page: this.page, pages });
    if (target === null) return;
    const page = pageOf(total, Math.floor(target / (options.perPage ?? 6)), options).page;
    if (page !== this.page) {
      this.page = page;
      this.putBackOf = null;
      this.redraw();
    }
    this.focusOn(this.pieceButtons[target - this.paging.first]);
  }

  /** The cards and their small buttons, the stars that open a piece's details, and the bookmarks. */
  protected override focusables(): PixelButton[] {
    if (this.tidy !== null) return this.tidyButtons;
    return [...this.buttons, ...this.partsButtons.values(), ...this.editButtons.values(), ...this.starsButtons.values(), ...this.hideButtons.values(), ...this.worksetChoices.values(), ...this.pinButtons.values(), ...this.bookmarkButtons.values(), ...this.worksetButtons.values()];
  }

  /** The first page of notes holds the pieces and the turn to the next page of the book; then its other pages and ribbons, and the small tools of the rows last. */
  protected override pianoTargets(): PianoTarget[] {
    const all = this.focusables();
    if (this.menuOpen || this.tidy !== null) return super.pianoTargets(all);
    const named = (key: StringKey) => all.filter((b) => b.labelText === t(key));
    const pieces = this.pieceButtons.filter((b) => b.labelText !== t('menu.newPiece'));
    const wanted = [
      // the sets a piece may be put in, while they are open over its row
      ...this.worksetChoices.values(),
      ...pieces.slice(0, BOOK_NOTES), ...named('menu.next'), ...pieces.slice(BOOK_NOTES), ...named('menu.previous'),
      ...this.bookmarkButtons.values(), ...this.worksetButtons.values(),
    ];
    const small = [...this.starsButtons.values(), ...this.partsButtons.values(), ...this.editButtons.values(), ...this.pinButtons.values(), ...this.hideButtons.values()];
    const targets = super.pianoTargets([...new Set([...wanted, ...all.filter((b) => !small.includes(b)), ...small])]);
    // a piece's tag stands under its own title, by the spine; the pieces go down the left page, then down the right
    const spine = this.px.width / 2;
    return targets.map((target) => {
      const { rect, name } = target, middle = rect.y + rect.height / 2;
      if (name === t('menu.next')) return { ...target, smallTagAt: { x: rect.x - NAV_TAG_SMALL.w / 2 - 1, y: middle } };
      const at = pieces.findIndex((b) => b.labelText === name && b.rect.x === rect.x && b.rect.y === rect.y);
      if (at < 0) return target;
      const x = rect.x + rect.width / 2 < spine ? rect.x + rect.width - NAV_TAG_SMALL.w / 2 - 2 : rect.x + NAV_TAG_SMALL.w / 2 + 2;
      return { ...target, order: at - pieces.length, smallTagAt: { x, y: rect.y + rect.height + NAV_TAG_SMALL.h / 2 - 2 } };
    });
  }

  /** The signs of the end keys stand over the turned-up corners, so the way on in the book stays in sight. */
  protected override pianoSignFoot(): number {
    return super.pianoSignFoot() - (this.menuOpen ? 0 : FOLD.size);
  }

  /** Esc and the toolbar's Back: go back to the player's room, or to the main menu from the piece maker. */
  protected override back(): void {
    // a learned piece's clef on its way: Back goes on at once to where the piece goes back to
    if (this.goOnTo) {
      this.goOn();
      return;
    }
    // the tidy card closes first (ft_1_65 rule 8)
    if (this.tidy !== null) {
      this.tidy = null;
      this.redraw();
      return;
    }
    // open workset choices close first (ft_1_65 rule 4)
    if (this.setsOpenFor !== null) {
      this.setsOpenFor = null;
      this.redraw();
      return;
    }
    // the piece map's swap: Back returns to the map with the piece in hand as it was (ft_1_62 rule 8); with none chosen, to
    // the room, so the map never opens the book again
    const { profiles, pieces } = contextOf(this);
    const chosen = profiles.chosenInHand;
    const toMap = this.forKiur === 'hand' && chosen !== undefined && pieces.find(chosen) !== undefined;
    startScene(this, this.maker ? 'profiles' : toMap ? 'pieceMap' : 'profile');
  }

  /** The piece picked for the piece map's swap becomes the piece in hand, and the map comes back with it (ft_1_62 rule 8). */
  private takeInHand(pieceId: string): void {
    const { profiles } = contextOf(this);
    void this.watchSave(`profile:${profiles.profile.id}`, profiles.holdPiece(pieceId)).then(() => {
      if (this.scene.isActive()) startScene(this, 'pieceMap');
    });
  }

  constructor() {
    super('menu');
  }

  init(data?: MenuData): void {
    this.setsOpenFor = null;
    this.tidy = null;
    this.putBackOf = null;
    this.ringOn = null;
    this.maker = this.registry.get(MAKER_KEY) === true && contextOf(this).flags.editor;
    this.forKiur = this.maker ? null : (data?.forKiur ?? null);
    this.holds = this.forKiur === 'learn' && data?.holds === true;
    this.flight = this.maker ? null : (data?.clefFlight ?? null);
    this.flyer = null;
    this.goOnTo = this.flight?.then ?? null;
    // the book opens at the page of the piece whose clef is coming
    if (this.flight) this.page = Number.POSITIVE_INFINITY;
    // the piece maker saves nothing for a player: the toolbar shows no name, level or settings
    this.toolbarPlayer = !this.maker;
    if (this.maker) {
      // the piece maker belongs to no player: no hats
      this.curriculumMarks = new Map();
      this.curriculumPlayer = null;
      return;
    }
    const { profiles } = contextOf(this);
    // each visit the book opens at the workset used last, when it holds pieces (ft_1_65 rule 2); the piece whose clef is
    // coming is looked for where it is
    const last = profiles.lastWorkset;
    this.workset = last !== null && profiles.worksetIds(last).length > 0 ? last : null;
    if (this.workset !== null && this.flight && !profiles.worksetIds(this.workset).includes(this.flight.chartId)) this.workset = null;
    this.markPressed = false;
    this.toolsOut = false;
    this.toolsByHover = false;
    const player = profiles.profile.id;
    if (player !== this.curriculumPlayer) this.curriculumMarks = new Map();
    this.curriculumPlayer = player;
    this.readCurriculum(player);
  }

  /**
   * Reads the player's curriculum and practice log and measures each curriculum piece as the teacher's screen does
   * (`teacherStatuses`), then draws the book again when that changes a hat (ft_1_26.AC8).
   */
  private readCurriculum(player: string): void {
    const read = ++this.curriculumRead;
    this.events.once('shutdown', () => { if (this.curriculumRead === read) this.curriculumRead++; });
    const { profiles, pieces, flags } = contextOf(this);
    void Promise.all([profiles.curriculumOf(player).catch(() => null), profiles.practiceLogOf(player).catch(() => null)]).then(([curriculum, log]) => {
      if (read !== this.curriculumRead) return;
      const marks = new Map<string, CurriculumMark>();
      if (curriculum !== null && curriculum.pieces.length > 0) {
        const today = dayString(new Date(flags.sky.now ?? Date.now()));
        const deadlines = new Map(curriculum.pieces.map((p) => [p.piece, p.deadline]));
        const statuses = log === null ? [] : teacherStatuses(curriculum, log, (id) => pieces.find(id)?.chart.bars.length, today, (iso) => dayString(new Date(iso)));
        for (const status of statuses) marks.set(status.piece, curriculumMark(status, deadlines.get(status.piece)!, today));
        // a log that cannot be read still shows which pieces are the teacher's, with nothing measured
        for (const p of curriculum.pieces) if (!marks.has(p.piece)) marks.set(p.piece, { finished: false, daysLeft: Math.max(0, dayNumber(p.deadline) - dayNumber(today)), closeness: 0 });
      }
      if (this.fillWorksets(curriculum?.pieces.map((p) => p.piece).filter((id) => marks.get(id)?.finished !== true) ?? [])) return;
      this.offerTidy(curriculum?.pieces.map((p) => p.piece) ?? []);
      if (JSON.stringify([...marks]) === JSON.stringify([...this.curriculumMarks])) return;
      this.curriculumMarks = marks;
      this.redraw();
    });
  }

  /**
   * The book's first open makes the player's worksets once (ft_1_65 rule 3): workset 1 holds the pinned pieces, the
   * teacher's `assigned` ones and those played lately, and the book opens there. True when it started the fill.
   */
  private fillWorksets(assigned: readonly string[]): boolean {
    const { profiles, pieces, flags } = contextOf(this);
    if (this.maker || profiles.worksetsMade) return false;
    const played = pieces.list().flatMap((p) => {
      const at = profiles.recordFor(p.chart.id)?.lastPlayedAt;
      return at === undefined ? [] : [{ id: p.chart.id, lastPlayedAt: at }];
    });
    const ids = flags.worksetFill === false ? [] : firstFill({ played, assigned, pinned: profiles.pinnedPieceIds, now: new Date(flags.sky.now ?? Date.now()) });
    void profiles.fillWorksetsOnce(ids).then(() => {
      if (!this.scene.isActive()) return;
      const last = profiles.lastWorkset;
      if (last !== null && !this.markPressed) {
        this.workset = last;
        this.page = 0;
      }
      this.redraw();
    });
    return true;
  }

  /**
   * The tidy card (ft_1_65 rule 8): at most once a day, when the open workset is longer than `TIDY_RULES.overPieces` and
   * holds pieces that rest; never the teacher's `assigned` pieces or a half-learned one (its recall check is due, AX-0), and
   * never while the teacher switched it off for the player, while picking for Kiur or while a clef flies in.
   */
  private offerTidy(assigned: readonly string[]): void {
    const context = contextOf(this);
    const { profiles, pieces, flags } = context;
    const n = this.workset;
    if (n === null || this.maker || this.forKiur !== null || this.flight || this.tidy !== null || !tidyCardOn(profiles.learnSettings)) return;
    const now = new Date(flags.sky.now ?? Date.now());
    const today = dayString(now);
    if (!profiles.tidyDueToday(today)) return;
    const learn = context.flags.learn;
    const kept = new Set(assigned);
    const mastered = new Set<string>();
    const ids = profiles.worksetIds(n).filter((id) => pieces.find(id) !== undefined);
    // a workset holds songs: a song rests when none of its versions is in use (ft_1_80 rule 6)
    this.versions = songVersions(context);
    for (const id of new Set(ids.flatMap((held) => this.versionsOf(held)))) {
      const piece = pieces.find(id)!;
      if (!learn) continue;
      const progress = profiles.learnProgressOf(id);
      if (progress.step > 0 && !pieceLearned(piece.chart, progress, profiles.learnSettings)) kept.add(id);
      if (pieceClef(piece.chart, progress, profiles.learnSettings, profiles.practiceFor(id)) === 'gold') mastered.add(id);
    }
    const found = tidyCandidates(tidySongs({ ids, lastPlayed: (id) => profiles.recordFor(id)?.lastPlayedAt, added: profiles.worksetAdded, mastered, kept, now }, (id) => this.versionsOf(id)));
    if (found.length === 0) return;
    this.tidy = { n, rows: found.map((c) => ({ ...c, title: pieceTitle(pieces.find(c.id)!.chart) })) };
    void profiles.setTidyShown(today);
    this.redraw();
  }

  /** The tidy card over the book, its buttons kept for the keyboard (ft_1_65 rule 8). */
  private drawTidy(): void {
    const tidy = this.tidy;
    this.tidyButtons = [];
    if (tidy === null) return;
    const { profiles } = contextOf(this);
    // the change holds at once (its save follows): the book and the card are drawn again with it now
    const after = (saved: Promise<boolean>, rows: TidyRow[]) => {
      void saved;
      this.tidy = rows.length > 0 ? { ...tidy, rows } : null;
      this.redraw();
    };
    this.tidyButtons = drawTidyCard({
      scene: this, root: this.root, width: this.px.width, height: this.px.height, n: tidy.n, rows: tidy.rows,
      count: new Set(profiles.worksetIds(tidy.n).filter((id) => contextOf(this).pieces.find(id) !== undefined).map((id) => this.versionsOf(id)[0])).size, limit: TIDY_RULES.overPieces,
      measure: (v) => this.textWidth(v),
      out: (id) => after(profiles.takeOutOfWorkset(tidy.n, this.versionsOf(id)), tidy.rows.filter((r) => r.id !== id)),
      all: () => after(profiles.takeOutOfWorkset(tidy.n, tidy.rows.flatMap((r) => this.versionsOf(r.id))), []),
      done: () => { this.tidy = null; this.redraw(); },
    }).map((b) => this.own(b));
  }

  /** The groups of a piece in the book (ft_1_12.AC10). */
  private groups(piece: Piece): PieceGroup[] {
    return groupsOf(piece, new Set(this.curriculumMarks.keys()), CHARACTER_PIECES);
  }

  /** The order button's choices, each a picture with its name in the tooltip; the one in use lit. */
  private orderItems(): MenuItem[] {
    return BOOK_ORDERS.map((order) => ({
      label: t(`menu.order.${order}`), icon: ORDER_ICON[order], tooltip: t(`menu.order.${order}`), active: order === this.order,
      preview: (on) => this.previewOrder(on ? order : null),
      onPick: () => {
        this.order = order;
        this.page = 0;
        this.putBackOf = null;
        this.setsOpenFor = null;
        this.redraw();
      },
    }));
  }

  /** What the book is filtered to, at the top of the left page: the composer (ft_1_12.AC15), under it the style (core_05.AC6): the page is too narrow for both on one line. */
  private filterChips(x: number, y: number): void {
    if (this.maker) return; // the maker lists every own piece, whatever the book is filtered to
    let top = y;
    if (this.composer !== null) {
      this.composerChipButton = this.filterChip(TOOL_ICONS.composer, surnameOf(this.composer), t('menu.composer.all'), { composer: null }, x, top);
      top += KIUR_TITLE_ROOM;
    }
    if (this.style !== null) this.styleChipButton = this.filterChip(TOOL_ICONS.style, this.styleName(this.style), t('menu.style.all'), { style: null }, x, top);
  }

  /** One chip: the filter's picture, then a cross and what it is set to, drawn in ink; a press on it takes that filter away. */
  private filterChip(picture: Bitmap, name: string, tooltip: string, clear: { composer: null } | { style: null }, x: number, y: number): PixelButton {
    // the picture in the book's ink, as the small signs on the cards
    const art = recolor(picture, { [C.white]: C.umberDark });
    const sign = this.iconImage(x, y + Math.floor((CHIP.h - art.height) / 2), art).setName('filterChipSign');
    const width = this.textWidth(name) + TOOL_ICONS.close.width + 14;
    const chip = this.own(new PixelButton(this, this.root, {
      x: x + picture.width + 3 + width / 2, y: y + CHIP.h / 2, width, height: CHIP.h, label: name, tooltip, keepCase: true,
      icon: TOOL_ICONS.close, ...SHARP_INK_BOX, align: 'left',
      onClick: this.orGoOn(() => this.filterBook(clear)),
    }));
    chip.attach(sign);
    return chip;
  }

  /** The composer chip on the page while the book is filtered (ft_1_12.AC15), or null; the tests press it. */
  private composerChipButton: PixelButton | null = null;
  /** The style's chip likewise (core_05.AC6). */
  private styleChipButton: PixelButton | null = null;

  /** The composer filter's choices (ft_1_12.AC15): every composer (the open book's picture), then each composer by name; the one in use lit. */
  private composerItems(): MenuItem[] {
    const pick = (composer: string | null) => () => this.filterBook({ composer });
    return [
      { label: t('menu.composer.all'), tooltip: t('menu.composer.all'), icon: TOOL_ICONS.bookOpen, active: this.composer === null, onPick: pick(null) },
      // by surname, so every name stands at one size; two of one surname keep their whole names; the whole name in the tooltip
      ...this.composers.map((name) => {
        const surname = surnameOf(name);
        const shared = this.composers.filter((other) => surnameOf(other) === surname).length > 1;
        return { label: shared ? name : surname, tooltip: name, keepCase: true, active: name === this.composer, onPick: pick(name) };
      }),
    ];
  }

  /** The style filter's choices (core_05.AC6): every style (the open book's picture), then each style by its name; the one in use lit. */
  private styleItems(): MenuItem[] {
    const pick = (style: string | null) => () => this.filterBook({ style });
    return [
      { label: t('menu.style.all'), tooltip: t('menu.style.all'), icon: TOOL_ICONS.bookOpen, active: this.style === null, onPick: pick(null) },
      ...this.styles.map((id) => ({ label: this.styleName(id), tooltip: this.styleName(id), active: id === this.style, onPick: pick(id) })),
    ];
  }

  private styleName(id: string): string {
    return styleNameKeys(pieceStyles, [id]).map((key) => t(key)).join('');
  }

  /** Filter the book to a composer or a style, or take that filter away (null), the other one kept; it opens at its first page. */
  private filterBook(change: { composer?: string | null; style?: string | null }): void {
    if (change.composer !== undefined) this.composer = change.composer;
    if (change.style !== undefined) this.style = change.style;
    this.page = 0;
    this.putBackOf = null;
    this.setsOpenFor = null;
    this.redraw();
  }

  /**
   * Shows what an order would do before it is picked (d286, ft_1_12.AC11): the cards on this page fade, and over each is
   * written faintly in red the title that order would put there. `null` takes the preview away.
   */
  private previewOrder(order: BookOrder | null): void {
    for (const o of this.orderPreview) if (o.scene) o.destroy();
    this.orderPreview = [];
    const fade = order === null || order === this.order ? 1 : PREVIEW_FADE;
    for (const { card, id } of this.slots) for (const b of [card, this.starsButtons.get(id), this.partsButtons.get(id), this.editButtons.get(id), this.hideButtons.get(id), this.pinButtons.get(id)]) b?.setAlpha(fade);
    if (order === null || order === this.order) return;
    const saved = this.order;
    this.order = order;
    const next = this.ordered(this.shown);
    this.order = saved;
    this.inkWriting = true;
    for (const { index, card } of this.slots) {
      const piece = next[index];
      if (!piece) continue;
      const { x, y, height } = card.rect;
      const text = this.label(x + 6, y + Math.floor(height / 2) - 4, pieceTitle(piece.chart), C.redDark, { maxWidth: card.rect.width - 8 }).setName('orderPreview');
      this.orderPreview.push(text);
    }
    this.inkWriting = false;
  }

  /**
   * Kiur's questions with no piece learned (ft_1_32 rule 15): under the line, Kiur's own Learn picture, which opens his Learn book
   * here, so the student need not go back to the room for it.
   */
  private learnInstead(x: number, y: number): void {
    const art = learnBook();
    const w = art.width / ART_DETAIL + 4, h = art.height / ART_DETAIL + 4;
    this.button({ x: x + w / 2, y: y + h / 2, width: w, height: h, label: t('room.kiur.learn'), icon: art, iconOnly: true, fineIcon: true, onClick: () => startScene(this, 'menu', { forKiur: 'learn' }) });
  }

  /** A bookmark's empty page: its own picture at `x`, `top` + 10, then the sentence under it, at most `maxWidth` wide. */
  private emptyPage(x: number, top: number, maxWidth: number): void {
    const picture = this.workset === null ? BOOKMARK_ICON[this.bookmark]() : TOOL_ICONS.toWorkset;
    this.iconImage(x, top + 10, picture).setName('emptyBookmark');
    this.inkWriting = true;
    const line = this.label(x, top + 16 + picture.height, t(this.forKiur === 'turns' ? 'menu.noneLearned' : this.workset !== null ? 'menu.worksetEmpty' : 'menu.noneHere'), C.umberDark, { maxWidth });
    this.inkWriting = false;
    if (this.forKiur === 'turns') this.learnInstead(x, line.y + line.height + 6);
  }

  /**
   * The pieces the book lists: the own ones in the piece maker; else those that are on, under the bookmark, of the composer
   * chosen (ft_1_12.AC15). The composers of the pieces that are on are kept for the composer's choices.
   */
  private listed(offered: readonly Piece[]): Piece[] {
    if (this.maker) {
      this.composers = [];
      this.styles = [];
      return offered.filter((p) => p.own);
    }
    // the drafts are listed whole: a superuser's turned-off pieces are the student's book, not the drafts to approve
    const { profiles } = contextOf(this);
    const shelved = this.bookmark === 'drafts' && this.workset === null ? [...offered] : piecesThatAreOn(offered, profiles.hiddenPieces);
    this.composers = composersOf(shelved);
    this.styles = stylesIn(shelved, pieceStyles.styles.map((s) => s.id));
    // a composer chosen earlier whose pieces are all gone now (turned off) filters nothing
    if (this.composer !== null && !this.composers.includes(this.composer)) this.composer = null;
    if (this.style !== null && !this.styles.includes(this.style)) this.style = null;
    // a workset lists its pieces in the order they were put in (ft_1_65 rule 1)
    const marked = this.workset === null
      ? piecesUnderBookmark(shelved, (p) => this.groups(p), this.bookmark)
      : this.worksetListed(this.workset).flatMap((id) => shelved.find((p) => p.chart.id === id) ?? []);
    return piecesByStyle(piecesByComposer(marked, this.composer), this.style);
  }

  /** The card just taken out of the open workset is drawn faint, all but its button that puts it back (ft_1_65 rule 5). */
  private fadeTakenOut(): void {
    const id = this.putBackOf?.card;
    if (id === undefined) return;
    for (const { card, id: shown } of this.slots) {
      if (shown !== id) continue;
      for (const b of [card, this.starsButtons.get(id), this.partsButtons.get(id), this.editButtons.get(id), this.pinButtons.get(id)]) b?.setAlpha(TAKEN_OUT_FADE);
    }
  }

  /** The ids workset `n` lists: its own, and the card just taken out at the place it stood, until it is put back or the book moves on (ft_1_65 rule 5). */
  private worksetListed(n: Workset): string[] {
    const ids = [...contextOf(this).profiles.worksetIds(n)];
    const back = this.putBackOf;
    if (back === null || back.n !== n || ids.includes(back.card)) return ids;
    ids.splice(Math.min(back.index, ids.length), 0, back.card);
    return ids;
  }

  /** The pieces in the order chosen (ft_1_12.AC11). */
  private ordered(pieces: readonly Piece[]): Piece[] {
    const { profiles } = contextOf(this);
    const entries = pieces.map((piece) => {
      const record = profiles.recordFor(piece.chart.id);
      const mark = this.curriculumMarks.get(piece.chart.id);
      // a song was last played when any of its versions was (ft_1_80)
      const lastPlayedAt = this.versionsOf(piece.chart.id).flatMap((id) => profiles.recordFor(id)?.lastPlayedAt ?? []).sort().at(-1) ?? null;
      return { piece, id: piece.chart.id, title: pieceTitle(piece.chart), level: piece.level, difficulty: piece.difficulty ?? null, stars: record?.bestGrade ?? 0, daysLeft: mark && !mark.finished ? mark.daysLeft : null, lastPlayedAt };
    });
    // pieces the player bumped stand first, whatever the order (ft_1_12.AC13)
    return pinnedFirst(orderBook(entries, this.order), (e) => this.pinnedVersion(e.id) ?? e.id, profiles.pinnedPieceIds).map((e) => e.piece);
  }

  /** The ids of a piece's song's versions, or the piece alone (ft_1_80): what a pin and a workset hold is the song. */
  private versionsOf(id: string): readonly string[] {
    return this.versions.get(id) ?? [id];
  }

  /** The latest pinned version of a piece's song, or undefined when none is pinned. */
  private pinnedVersion(id: string): string | undefined {
    const versions = this.versionsOf(id);
    return contextOf(this).profiles.pinnedPieceIds.find((pinned) => versions.includes(pinned));
  }

  /** Every song once, as the version it opens at (ft_1_80 rule 1); the piece maker and the drafts list each piece, to be edited or approved. */
  private songsOnce(pieces: readonly Piece[]): Piece[] {
    if (this.maker || (this.bookmark === 'drafts' && this.workset === null)) return [...pieces];
    return oneEntryPieces(contextOf(this), pieces, {
      groups: this.versions,
      strict: this.forKiur === 'turns' || (this.workset === null && this.bookmark !== 'all'),
      assigned: (id) => this.curriculumMarks.get(id)?.finished === false,
      shown: this.flight?.chartId,
    });
  }

  /**
   * What the tools bookmark holds (ft_1_12.AC11, ft_1_02c.AC9): the order, one button whose choices open as pictures under it,
   * all pieces (the catalogue of every piece, hidden ones too) and, with songs and not while picking for Kiur, the songs.
   */
  private toolItems(top: number): ToolbarItem[] {
    const order: ToolbarItem = {
      label: t('menu.order'), tooltip: t(`menu.order.${this.order}`), icon: TOOL_ICONS.order, iconOnly: true, onClick: () => undefined,
      menu: { items: () => this.orderItems(), cell: ORDER_CELL, columns: BOOK_ORDERS.length },
    };
    // the composer filter (ft_1_12.AC15), when any piece has a composer: its choices are the names, every composer first
    const composer: ToolbarItem[] = this.composers.length === 0 ? [] : [{
      label: t('menu.composer'), tooltip: this.composer ?? t('menu.composer.all'), icon: TOOL_ICONS.composer, iconOnly: true, onClick: () => undefined,
      menu: { items: () => this.composerItems(), ...listGrid(1 + this.composers.length, COMPOSER_CELL, { gap: MENU_GAP, pad: MENU_PAD, room: this.px.height - top - TAB.h, width: this.px.width }) },
    }];
    const all: ToolbarItem = { label: t('menu.allPieces'), icon: TOOL_ICONS.pieces, iconOnly: true, onClick: () => startScene(this, 'pieces', { back: this.book().book ?? {} }) };
    // picking a piece to learn or to hold, a song's pieces are picked on its song page (ft_1_32 rule 14); never for his questions
    const songs: ToolbarItem[] = this.forKiur !== 'turns' && contextOf(this).songs.list().length > 0
      ? [{ label: t('menu.songs'), icon: TOOL_ICONS.songs, iconOnly: true, onClick: () => startScene(this, 'songs', this.book()) }]
      : [];
    // the style filter (core_05.AC6) beside it, when the pieces are of more than one style
    const style: ToolbarItem[] = this.styles.length < 2 ? [] : [{
      label: t('menu.style'), tooltip: this.style === null ? t('menu.style.all') : this.styleName(this.style), icon: TOOL_ICONS.style, iconOnly: true, onClick: () => undefined,
      menu: { items: () => this.styleItems(), cell: STYLE_CELL, columns: 1 },
    }];
    return [order, ...composer, ...style, all, ...songs];
  }

  /** The tools bookmark's drawn things, raised over the cards once these are drawn (the pointer reaches the topmost). */
  private toolsObjects: Phaser.GameObjects.GameObject[] = [];

  private raiseTools(): void {
    for (const o of this.toolsObjects) if (o.scene) this.root.bringToTop(o);
  }

  /** The tools bookmark's timer to shut its drawer. */
  private toolsShut: Phaser.Time.TimerEvent | null = null;
  /** Whether the drawer is out: it stays out over a redraw, so a press on its way never lands on the page under it. */
  private toolsOut = false;
  /** The pointer's arrival drew the ribbon out: the press that follows means "open", so it does not shut it again, also when the page was drawn anew in between. */
  private toolsByHover = false;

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
    const shut = paintBookmark(TOOLS_SILK, TAB.shut * ART_DETAIL, TAB.h * ART_DETAIL, false);
    const drawn = paintBookmark(TOOLS_SILK, wide * ART_DETAIL, TAB.h * ART_DETAIL, true);
    const silk = this.fineImage(TAB.out * ART_DETAIL, top * ART_DETAIL, shut, BOOK_PALETTE).setName('bookmark:tools');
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
      silk.setPosition(open ? 0 : TAB.out, top);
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
      x: TAB.out + TAB.shut / 2, y: top + TAB.h / 2, width: TAB.shut, height: TAB.h, label: t('band.more'), tooltip: [this.composer, this.style && this.styleName(this.style)].filter(Boolean).join(', ') || t('band.more'), tooltipTop: this.cornerStrip.rows,
      // while the book is filtered the closed ribbon shows the quill or the style's label, so the missing pieces are never a mystery (ft_1_12.AC15, core_05.AC6)
      ...ribbonSymbol(this.composer !== null ? TOOL_ICONS.composer : this.style !== null ? TOOL_ICONS.style : TOOL_ICONS.more, TAB.shut), onClick: press, onHover: hover('handle'),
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
      const open = this.workset === null && mark === this.bookmark;
      const x = open ? 0 : TAB.out;
      const w = open ? TAB.open : TAB.shut;
      const y = top + (i + 1) * (TAB.h + TAB.gap);
      const silk = this.fineImage(x * ART_DETAIL, y * ART_DETAIL, paintBookmark(BOOKMARK_SILK[mark], w * ART_DETAIL, TAB.h * ART_DETAIL, open), BOOK_PALETTE).setName(`bookmark:${mark}`);
      // not one of the screen's `buttons`: those are the pieces and the pager, which the tests and the wheel walk
      const button = this.own(new PixelButton(this, this.root, {
        x: x + w / 2, y: y + TAB.h / 2, width: w, height: TAB.h, label: t(`menu.group.${mark}`), tooltip: t(`menu.group.${mark}`), ...ribbonSymbol(BOOKMARK_ICON[mark](), w),
        onClick: this.orGoOn(() => {
          if (open) return;
          this.bookmark = mark;
          this.workset = null;
          this.putBackOf = null;
          this.markPressed = true;
          this.page = 0;
          this.setsOpenFor = null;
          this.redraw();
        }),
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
      const open = n === this.workset;
      const w = open ? TAB.open : TAB.shut;
      const x = width - (open ? 0 : TAB.out) - w;
      // level with the left page's bookmarks under its tools ribbon, clear of the settings in the top right corner
      const y = top + n * (TAB.h + TAB.gap);
      const ribbon = flipX(paintBookmark(WORKSET_SILK, w * ART_DETAIL, TAB.h * ART_DETAIL, open));
      const silk = this.fineImage(x * ART_DETAIL, y * ART_DETAIL, ribbon, BOOK_PALETTE).setName(`workset:${n}`);
      const label = t('menu.workset', { n });
      const button = this.own(new PixelButton(this, this.root, {
        x: x + w / 2, y: y + TAB.h / 2, width: w, height: TAB.h, label, tooltip: label, ...ribbonSymbol(recolor(WORKSET_ICON[n], { [C.white]: C.umberDeep }), w, true),
        onClick: this.orGoOn(() => {
          if (open) return;
          this.workset = n;
          this.putBackOf = null;
          this.markPressed = true;
          this.page = 0;
          this.setsOpenFor = null;
          void contextOf(this).profiles.setWorksetOpened(n);
          this.redraw();
        }),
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

  /** The pieces the book offers: the catalogue's, or the drafts at the Drafts bookmark; a player who is no superuser (any longer) is never left there. */
  private bookPieces(): Piece[] {
    if (this.bookmark === 'drafts' && !this.markList().includes('drafts')) this.bookmark = 'all';
    return this.bookmark === 'drafts' && this.workset === null ? this.draftsListed() : contextOf(this).pieces.list();
  }

  /** The Drafts bookmark's pieces: the drafts, and those approved under it in this visit in their places among them. */
  private draftsListed(): Piece[] {
    const { pieces } = contextOf(this);
    const drafts = pieces.drafts();
    const approved = this.approvedThisVisit.filter((id) => !drafts.some((p) => p.chart.id === id)).flatMap((id) => pieces.find(id) ?? []);
    return [...drafts, ...approved].sort(byPlace);
  }

  /** The bookmarks this player sees: the Drafts bookmark only for a superuser (ft_0_11 rule 5), never while picking for Kiur. */
  private markList(): readonly Bookmark[] {
    return fullAccess(this) && this.forKiur === null ? SUPERUSER_BOOKMARKS : BOOKMARKS;
  }

  /** Whether the book starts with the new piece's staff: in the piece maker, and in the piano's book under All and own (never in a workset, never for Kiur). */
  private newPieceHere(): boolean {
    return this.forKiur === null && (this.maker || (this.workset === null && (this.bookmark === 'all' || this.bookmark === 'own')));
  }

  /** Whether the book is open at a narrower list than All (a bookmark, a workset, a composer or a style): it then shows its bookmarks even when empty. */
  private marked(): boolean {
    return !this.maker && (this.bookmark !== 'all' || this.workset !== null || this.composer !== null || this.style !== null);
  }

  override helpAreas(): ReturnType<PixelScene['helpAreas']> {
    const cards = this.pieceButtons.filter((b) => b.labelText !== t('menu.newPiece'));
    return { ...super.helpAreas(), piece: cards.map((b) => b.screenRect()), stars: [...this.starsButtons.values()].map((b) => b.screenRect()) };
  }

  protected draw(): void {
    const { width, height } = this.px;
    const context = contextOf(this);
    const profiles = context.profiles;
    // drawn again while the clef is in the air: it lands at once
    if (this.flyer) this.landFlight();
    this.flightSign = null;
    this.starsButtons.clear();
    this.editButtons.clear();
    this.partsButtons.clear();
    this.hideButtons.clear();
    this.worksetChoices.clear();
    this.pinButtons.clear();
    this.bookmarkButtons.clear();
    this.worksetButtons.clear();
    this.composerChipButton = null;
    this.styleChipButton = null;
    this.pieceButtons = [];
    this.slots = [];
    this.shown = [];
    this.orderPreview = [];
    this.paging = { total: 0, options: {}, first: 0 };
    // pieces turned off are hidden; the Make list keeps own pieces that are off, so they can still be edited
    // a song's pieces are not listed on their own: the song is, behind its bookmark (ft_1_36 rule 13)
    // a song's single part put into a workset is a card there (ft_1_65 rule 6)
    const inSongs = contextOf(this).songs.pieceIds();
    const offered = this.workset !== null ? this.bookPieces() : this.bookPieces().filter((p) => !inSongs.has(p.chart.id));
    // One list (ft_1_12): a card plays its piece, an own piece's pencil opens it in the editor. The piece maker (main
    // menu, no player) lists only own pieces, and a card opens the editor, so nothing is played (and saved) from it.
    const editable = context.flags.editor;
    this.versions = this.maker ? new Map() : songVersions(context);
    const listed = this.listed(offered);
    // picking for Kiur's questions: only the learned pieces (ft_1_32 rule 15; all with learning off) he finds questions in
    const askable = (p: Piece) => (!context.flags.learn || pieceLearned(p.chart, profiles.learnProgressOf(p.chart.id), profiles.learnSettings)) && trainerAsks(p.chart, learnedHand(profiles.learnProgressOf(p.chart.id)));
    const on = this.ordered(this.songsOnce(this.forKiur === 'turns' ? listed.filter(askable) : listed));
    this.shown = on;
    // a new piece is made from the piano's book only, never while picking for Kiur
    // at the bookmarks of the teacher's and the characters' pieces there is no new piece to make
    const pieces: (Piece | 'new')[] = editable && this.newPieceHere() ? ['new', ...on] : on;
    this.sky();

    // one list for everything (ft_1_12): no mode tabs and no hint
    const listTop = LIST_TOP;
    if (!context.savesPersist) this.label(MARGIN, listTop - 1, t('menu.noSave'), C.gold, { shadow: false, maxWidth: width - 2 * MARGIN });

    // a bookmark with no pieces still shows the book and its bookmarks, so another can be opened
    const marked = this.marked();
    if (pieces.length === 0 && !marked) {
      const why = this.forKiur === 'turns' && listed.length > 0 ? 'menu.noneLearned' : offered.length > 0 ? 'menu.allOff' : 'menu.noPieces';
      this.forKiurTitle(this.titleX(MARGIN), listTop + 3, this.cornerStrip.right - this.titleX(MARGIN));
      const line = this.label(MARGIN, listTop + 16, t(why), C.dim, { maxWidth: width - 2 * MARGIN });
      if (why === 'menu.noneLearned') this.learnInstead(MARGIN, line.y + line.height + 6);
      return;
    }

    // the cards: two columns, as many rows as fit; a pager row only when there are more pieces than fit
    const top = context.savesPersist ? listTop : listTop + NO_SAVE_ROOM;
    // the list is written in an open book on the desk, a column on each page
    const book = { x: BOOK_SIDE, y: top - 2, w: width - 2 * BOOK_SIDE, h: height - top + 2 + BOOK_PAGE.foot - FOOT_UP };
    this.openBook(book);
    if (!this.maker) {
      this.tools(top + TAB_TOP);
      this.bookmarks(top + TAB_TOP);
      this.worksetRibbons(top + TAB_TOP);
    }
    const bookRows = this.bookGrid(book);
    const { margin, columnGap } = bookRows;
    const shift = this.maker ? 0 : LEFT_SHIFT;
    // Kiur's book: its title at the top of the left page, the pieces under it; under it the composer the book is filtered to (ft_1_12.AC15)
    const kiurTitle = this.forKiur === null ? 0 : KIUR_TITLE_ROOM;
    const kiurRoom = kiurTitle + (this.maker ? 0 : (this.composer === null ? 0 : 1) + (this.style === null ? 0 : 1)) * KIUR_TITLE_ROOM;
    this.inkWriting = true;
    this.forKiurTitle(margin + shift, bookRows.top - 4 + KIUR_TITLE_TOP, width / 2 - margin - shift - columnGap / 2);
    this.inkWriting = false;
    this.filterChips(margin + shift + 6, bookRows.top - 4 + KIUR_TITLE_TOP + kiurTitle);
    if (pieces.length === 0) {
      this.emptyPage(margin + shift + 6, top + kiurRoom, width / 2 - margin - shift - columnGap / 2 - 6);
      this.raiseTools();
      return;
    }
    this.inkWriting = true;
    // under Kiur's title the rows end where they would without it, above the page numbers: a row fewer when it does not fit
    const grid = cardGrid({ width, ...bookRows, top: bookRows.top + kiurRoom, height: bookRows.height + FOOT_ROOM + FOOT_UP - kiurRoom, rowHeight: this.bandShown ? BAND_CARD_ROW : CARD_HEIGHT, rowGap: CARD_GAP });
    const { cardWidth } = grid;
    if (this.page === Number.POSITIVE_INFINITY) {
      const at = pieces.findIndex((p) => p !== 'new' && p.chart.id === this.flight?.chartId);
      this.page = at < 0 ? 0 : Math.floor(at / grid.perPage);
    }
    const slice = pageOf(pieces.length, this.page, { singlePageMax: grid.singlePageMax, perPage: grid.perPage });
    this.page = slice.page;
    this.paging = { total: pieces.length, options: { singlePageMax: grid.singlePageMax, perPage: grid.perPage }, first: slice.first };

    const capacity = slice.paged ? grid.perPage : grid.singlePageMax;
    pieces.slice(slice.first, slice.first + slice.count).forEach((piece, i) => {
      // read as a book: down the left page, then down the right
      const cell = grid.pageCell(i, capacity);
      const { x, y } = rectCentre(cell);
      // a light rule under a piece that has another under it on the same page; on the left page it stays clear of the bookmarks
      if (i + 1 < slice.count && grid.pageCell(i + 1, capacity).x === cell.x) this.rule(cell.x < width / 2 ? { ...cell, x: cell.x + shift, w: cell.w - shift } : cell, CARD_GAP);
      if (piece === 'new') {
        // an empty staff with a pencil, as wide as a piece card; the label stays for tests and the tooltip
        // on the left page it stays clear of the bookmarks, as the rules do
        const inset = cell.x < width / 2 ? shift : 0;
        // in the piece maker (no bookmarks to say where the player is) the card says its words beside a shorter staff
        const art = newPieceArt(this.maker ? MAKER_NEW_STAFF : cardWidth - inset - 2 * NEW_PIECE_INSET);
        this.pieceButtons.push(this.button({ x: x + inset / 2, y: y + 1, width: cardWidth - inset, height: NEW_PIECE_HEIGHT + 4, label: t('menu.newPiece'), icon: art, iconOnly: !this.maker, look: 'ink', onClick: () => startScene(this, 'editor', {}) }));
        // the piece maker with no own piece yet says where they will be
        if (this.maker && pieces.length === 1) {
          this.label(cell.x + shift + NEW_PIECE_INSET, y + NEW_PIECE_HEIGHT / 2 + 8, t('menu.maker.none'), C.umberDark, { maxWidth: cardWidth - shift - 2 * NEW_PIECE_INSET });
        }
        return;
      }
      // a card on the left page is mirrored, so every title is lined up to the spine
      const card = this.card(piece, x, y, cardWidth, profiles.recordFor(piece.chart.id) ?? null, cell.x < width / 2);
      this.pieceButtons.push(card);
      this.slots.push({ index: slice.first + i - (pieces[0] === 'new' ? 1 : 0), card, id: piece.chart.id });
    });

    if (slice.paged) {
      this.bookPager(slice, book, (page) => {
        this.page = page;
        this.setsOpenFor = null;
        this.putBackOf = null;
        // drawn again in place, so the ring stays on the corner and the next key is never lost to a restart (ft_Y_13.AC6)
        this.redraw();
      });
    }

    this.inkWriting = false;
    this.raiseTools();
    this.fadeTakenOut();
    this.startFlight();
    this.drawTidy();
  }

  /**
   * The learned piece's clef drops from where the practice screen left it onto the piece's clef sign, into the empty place
   * or onto the clef that was there (ft_1_32.AC22). With the piece not in the book, it simply shows in its new medal.
   */
  private startFlight(): void {
    const flight = this.flight;
    const sign = this.flightSign;
    if (!flight || this.flyer) return;
    if (!sign) {
      this.landFlight();
      return;
    }
    // drawn as the practice screen drew it, over the book, then on landing the book's own small clef
    const k = this.root.scaleX;
    const bitmap = this.flightPrize(flight);
    const to = { x: this.root.x + sign.x * k, y: this.root.y + sign.y * k, w: bitmap.width * k, h: bitmap.height * k };
    const { start, end } = clefDrop(flight.from, to);
    const sig = flight.signature;
    const flyer = (flight.barline
      ? drawMedalBarline(this, flight.after, { x: start.x, y: start.y }, barlineSpaceFor(flight.from.h))
      : flight.mark
      ? drawMedalMark(this, flight.mark.bpm, flight.after, true, { x: start.x, y: start.y }, markSpaceFor(flight.from.h))
      : sig
        ? drawMedalSignature(this, sig.num, sig.den, flight.after, { x: start.x, y: start.y }, signatureSpaceFor(flight.from.h))
        : drawMedalClef(this, flight.after, { x: start.x, y: start.y }, clefSpaceFor(flight.from.h))).setName('clefFlight').setDepth(10);
    this.flyer = flyer;
    if (!motionAllowed()) {
      this.landFlight();
      return;
    }
    this.tweens.add({ targets: flyer, x: end.x, y: end.y, scale: end.scale, delay: CLEF_FLIGHT.waitMs, duration: CLEF_FLIGHT.dropMs, ease: 'Quad.easeIn', onComplete: () => this.landFlight() });
  }

  /** The small sign a flight lands as: the book's clef, the piece's time signature for Pulse, its metronome mark for Tempo. */
  private flightPrize(flight: ClefFlight): Bitmap {
    if (flight.barline) return barlinePrize(flight.after);
    if (flight.mark) return metronomePrize(flight.mark.bpm, flight.after, true);
    return flight.signature ? signaturePrize(flight.signature.num, flight.signature.den, flight.after) : clefPrize(flight.after);
  }

  /** The clef is on its card: the sign shows its new medal, and the screen goes on to the character or the room. */
  private landFlight(): void {
    const flight = this.flight;
    if (!flight) return;
    if (this.flyer) {
      this.tweens.killTweensOf(this.flyer);
      this.flyer.destroy();
      this.flyer = null;
    }
    this.flight = null;
    this.flightSign?.setBitmap(this.flightPrize(flight)).setName(`${{ barline: 'barlinePrize', mark: 'metronomePrize', signature: 'signaturePrize', clef: 'clefPrize' }[flightKind(flight)]}:${flight.after}`);
    if (this.goOnTo) this.time.delayedCall(CLEF_FLIGHT.afterMs, () => this.goOn());
  }

  /**
   * A press on the book while a learned piece's clef drops and the screen waits to go on (ft_1_32.AC22) goes on at once,
   * whatever it pressed (a card, its i, S, parts, pencil or hide, a bookmark): the screen never changes under it to something the
   * student did not mean, nor opens a page the waiting go-on would close again. Otherwise the press does `act`.
   */
  private orGoOn(act: () => void): () => void {
    return () => {
      if (this.goOnTo) {
        this.landFlight();
        this.goOn();
        return;
      }
      act();
    };
  }

  /** On to the character or the room the learned piece goes back to (ft_1_32 rule 5), once. */
  private goOn(): void {
    const to = this.goOnTo;
    if (!to || !this.scene.isActive()) return;
    this.goOnTo = null;
    startScene(this, to, {});
  }

  /** The light rule in the gap under `cell`: one fine pixel high, a little shorter than the card at each end. */
  private rule(cell: Rect, gap: number): void {
    const inset = 4;
    const line = createBitmap((cell.w - 2 * inset) * ART_DETAIL, 1);
    line.pixels.fill(RULE_COLOUR);
    this.fineImage((cell.x + inset) * ART_DETAIL, (cell.y + cell.h) * ART_DETAIL + Math.floor((gap * ART_DETAIL - 1) / 2), line);
  }

  /**
   * A draft's ✓ Approve and ✗ Not yet (ft_0_11 rule 5), in the pin's and the hide's places. Approve keeps the decision on
   * this device (and in the piece's file where Pianor's own server runs): every player has the piece at once; it stays listed
   * here for this visit with its ✓ lit, so ✗ takes a wrong press back (d293). Not yet keeps it a draft, its ✗ lit, so a draft
   * heard and left is told from one not heard yet.
   */
  private draftButtons(id: string, at: (place: number) => { x: number; y: number }): void {
    const { pieceApprovals, pieces } = contextOf(this);
    const decide = (decision: 'approved' | 'notYet') => this.orGoOn(() => {
      if (decision === 'approved' && !this.approvedThisVisit.includes(id)) this.approvedThisVisit.push(id);
      void pieceApprovals.decide(id, decision).then(() => {
        pieces.refresh();
        if (this.scene.isActive()) this.redraw();
      });
    });
    const approve = this.own(new PixelButton(this, this.root, {
      ...at(3), width: INFO_SIZE, height: INFO_SIZE, label: t('menu.approve'), ...SHARP_INK_BOX, icon: TOOL_ICONS.tick, iconOnly: true, onClick: decide('approved'),
    }));
    const notYet = this.own(new PixelButton(this, this.root, {
      ...at(4), width: INFO_SIZE, height: INFO_SIZE, label: t('menu.notYet'), ...SHARP_INK_BOX, icon: TOOL_ICONS.close, iconOnly: true, onClick: decide('notYet'),
    }));
    approve.setActive(pieceApprovals.decision(id) === 'approved');
    notYet.setActive(pieceApprovals.decision(id) === 'notYet');
    this.pinButtons.set(id, approve);
    this.hideButtons.set(id, notYet);
  }

  /**
   * The button at a card's outer end (ft_1_65 rules 4 and 5). In a workset it takes the piece out of that workset at one
   * press (nothing is lost: it stays in the book). Elsewhere it opens the workset choices over the card: 1, 2 and 3, each lit
   * where the piece is, a press putting it in or taking it out; a press on the button again, or Esc, closes them.
   */
  private worksetButton(id: string, at: { x: number; y: number }, places: readonly { x: number; y: number }[]): void {
    const { profiles } = contextOf(this);
    const open = this.workset;
    const back = this.putBackOf;
    if (open !== null && back !== null && back.n === open && back.card === id) {
      // the card just taken out, faint where it stood: its button puts it back as it was (rule 5)
      const again = this.own(new PixelButton(this, this.root, {
        ...at, width: INFO_SIZE, height: INFO_SIZE, label: t('menu.putBack', { n: open }), ...SHARP_INK_BOX, icon: TOOL_ICONS.toWorkset, iconOnly: true,
        onClick: this.orGoOn(() => {
          this.putBackOf = null;
          this.ringOn = open;
          void profiles.putBack(back);
          this.redraw();
        }),
      }));
      // drawn lit (black ink), so it stands out of the faint card
      again.setActive(true);
      this.hideButtons.set(id, again);
      return;
    }
    if (open !== null) {
      const out = this.own(new PixelButton(this, this.root, {
        ...at, width: INFO_SIZE, height: INFO_SIZE, label: t('menu.outOfWorkset', { n: open }), ...SHARP_INK_BOX, icon: TOOL_ICONS.fromWorkset, iconOnly: true,
        onClick: this.orGoOn(() => {
          const taken = profiles.takenOut(open, this.versionsOf(id));
          this.putBackOf = taken === null ? null : { ...taken, card: id };
          this.ringOn = open;
          // the change holds at once (its save follows): the card is drawn faint with its way back now
          void profiles.takeOutOfWorkset(open, this.versionsOf(id));
          this.redraw();
        }),
      }));
      this.hideButtons.set(id, out);
      return;
    }
    const shown = this.setsOpenFor === id;
    const versions = this.versionsOf(id);
    const holds = (n: Workset): boolean => profiles.worksetIds(n).some((held) => versions.includes(held));
    const toggle = this.own(new PixelButton(this, this.root, {
      ...at, width: INFO_SIZE, height: INFO_SIZE, label: t('menu.toWorkset'), ...SHARP_INK_BOX, icon: TOOL_ICONS.toWorkset, iconOnly: true,
      onClick: this.orGoOn(() => {
        this.setsOpenFor = shown ? null : id;
        this.redraw();
      }),
    }));
    toggle.setActive(shown || WORKSETS.some(holds));
    this.hideButtons.set(id, toggle);
    if (!shown) return;
    // 1 2 3 from left to right on either page, on a slip of their own so they never read as the card's other buttons;
    // the workset the piece is in is filled with ink, its numeral cream
    const xs = [...places].sort((a, b) => a.x - b.x);
    const slipLeft = Math.round(xs[0]!.x - INFO_SIZE / 2 - 3), slipTop = Math.round(xs[0]!.y - INFO_SIZE / 2 - 3);
    const slip = new PixelImage(this, slipLeft, slipTop, panelBitmap(Math.round(xs.at(-1)!.x + INFO_SIZE / 2 + 3) - slipLeft, INFO_SIZE + 6, 'bubble')).setName('worksetSlip');
    slip.setInteractive(); // a press between the choices never reaches the card under it
    this.root.add(slip);
    WORKSETS.forEach((n, i) => {
      const inside = holds(n);
      const choice = this.own(new PixelButton(this, this.root, {
        ...xs[i]!, width: INFO_SIZE, height: INFO_SIZE, label: t(inside ? 'menu.outOfWorkset' : 'menu.intoWorkset', { n }), ...SHARP_INK_BOX,
        icon: WORKSET_ICON[n], iconOnly: true, inkFilled: true,
        onClick: this.orGoOn(() => {
          this.ringOn = n;
          void (inside ? profiles.takeOutOfWorkset(n, versions) : profiles.setInWorkset(n, id, true)).then(() => {
            if (this.scene.isActive()) this.redraw();
          });
        }),
      }));
      choice.setActive(inside);
      this.worksetChoices.set(n, choice);
    });
  }

  /** A card's row height: smaller under the band. */
  private get cardRow(): number {
    return this.bandShown ? BAND_CARD_ROW : CARD_HEIGHT;
  }

  /**
   * The clef prize of learning `piece` (ft_1_32.AC21), the rightmost sign of its card: in its medal once learned, an empty
   * placeholder before; none in the piece maker or with learning off.
   */
  private clefSigns(piece: Piece): CardSign[] {
    const context = contextOf(this);
    if (this.maker || !context.flags.learn) return [];
    const profiles = context.profiles;
    // the piece whose prize is coming shows the one it had until the new one lands
    const coming = this.flight?.chartId === piece.chart.id ? this.flight : null;
    const kept = profiles.learnProgressOf(piece.chart.id);
    const kind = coming ? flightKind(coming) : null;
    const medal = kind === 'clef' ? coming!.before : pieceClef(piece.chart, kept, profiles.learnSettings, profiles.practiceFor(piece.chart.id));
    const clef = { bitmap: clefPrize(medal), name: `clefPrize:${medal ?? 'empty'}`, kind: 'clef' as const };
    // Pulse's time signature before the clef once Pulse was played on the piece (ft_1_64 rule 9): its outline, then its medal
    const meter = piece.chart.meterMap[0];
    const signs: CardSign[] = [clef];
    if (kept.pulse && meter) {
      const sig = kind === 'signature' ? coming!.before : kept.pulse.signature ?? null;
      signs.unshift({ bitmap: signaturePrize(meter.num, meter.den, sig), name: `signaturePrize:${sig ?? 'empty'}`, kind: 'signature' });
    }
    // Tempo's metronome mark before them once the layer was opened on the piece (ft_1_35 rule 13): its outline, then its medal
    if (kept.tempo) {
      const mark = tempoRewards(piece.chart, kept.tempo, autotrainRulesFor(profiles.learnSettings)).mark;
      const shown = kind === 'mark' ? { ...mark, medal: coming!.before, won: coming!.before !== null } : mark;
      const state = shown.medal ?? (shown.won ? 'won' : 'empty');
      signs.unshift({ bitmap: metronomePrize(shown.bpm, shown.medal, shown.won), name: `metronomePrize:${state}`, kind: 'mark' });
    }
    // Performance's final barline before them once a run was played (ft_1_67 rule 8): its outline, then the stage's medal
    if (kept.performance) {
      const medal = kind === 'barline' ? coming!.before : performanceRewards(kept.performance).barline.medal;
      signs.unshift({ bitmap: barlinePrize(medal), name: `barlinePrize:${medal ?? 'empty'}`, kind: 'barline' });
    }
    return [...this.questSigns(piece), ...signs];
  }

  /** The side quests' prizes on a card, outside the stages' (ft_1_68): the Mend quest's note, the Ear quest's fox, Touch's sign, then First sight's eye, each an outline once begun. */
  private questSigns(piece: Piece): CardSign[] {
    const { profiles } = contextOf(this);
    const kept = profiles.learnProgressOf(piece.chart.id);
    const signs: CardSign[] = [];
    // the eye once a passage of the piece was counted (ft_1_68 rule 2): its outline, then won
    const sightWon = kept.quests?.firstSight !== undefined;
    if (sightWon || profiles.sightLog.passages.some((r) => r.focus === `piece-${piece.chart.id}`)) {
      signs.unshift({ bitmap: eyePrize(sightWon), name: `eyePrize:${sightWon ? 'won' : 'empty'}`, kind: 'eye' });
    }
    // and the Touch quest's sign once a run of it was played (ft_1_68 rule 3): its outline, then won
    if (kept.touch?.played) {
      const won = kept.quests?.touch !== undefined;
      signs.unshift({ bitmap: touchPrize(won, kept.touch.medal ?? null), name: `touchPrize:${won ? 'won' : 'empty'}`, kind: 'touch' });
    }
    // and the Ear quest's fox once a round of it was played (ft_1_68 rule 4): its outline, then won
    if (kept.ear && kept.ear.rounds > 0) {
      const won = kept.quests?.ear !== undefined;
      signs.unshift({ bitmap: foxPrize(won), name: `foxPrize:${won ? 'won' : 'empty'}`, kind: 'ear' });
    }
    // and the Mend quest's note once a round of it was played (ft_1_68 rule 6): its outline, then won
    if (kept.mend && kept.mend.rounds > 0) {
      const won = kept.quests?.mend !== undefined;
      signs.unshift({ bitmap: mendPrize(won), name: `mendPrize:${won ? 'won' : 'empty'}`, kind: 'mend' });
    }
    return signs;
  }

  /**
   * The piece's own level (ft_1_13) in the first of `places` it fits in, else not written; never over a button. A place
   * runs from `x` up to `limit` at `y`, the level at its start, or at its end with `end`, its letters as small as `scale` says.
   */
  private pieceLevel(button: PixelButton, record: PieceRecord, flip: (x: number, w?: number) => number, places: { x: number; y: number; limit: number; end?: boolean; scale?: number }[]): void {
    const text = t('menu.pieceLevel', { level: record.level.level });
    const widthAt = (p: { scale?: number }) => this.textWidth(text) * (p.scale ?? 1);
    const place = places.find((p) => p.x + widthAt(p) <= p.limit);
    if (!place) return;
    const width = widthAt(place);
    const x = place.end ? place.limit - width : place.x;
    const level = this.sceneText(flip(x, width), place.y, text, { color: C.umberDeep }).setScale(place.scale ?? 1).setName('pieceLevel');
    this.root.add(level);
    button.attach(level);
  }

  /**
   * A card's small buttons in a row on its second line, each in its own place whether or not it is there: parts, S and i
   * read in that order on both pages, and the hide button apart from them at the card's outer end.
   */
  private cardButtons(piece: Piece, at: (place: number) => { x: number; y: number }, mirrored: boolean): void {
    const small = (place: { x: number; y: number }, label: string, onClick: () => void): PixelButton =>
      this.own(new PixelButton(this, this.root, { ...place, width: INFO_SIZE, height: INFO_SIZE, label, ...SHARP_INK_BOX, onClick: this.orGoOn(onClick) }));
    // places count outward from the stars; the left page is mirrored, so its three run the other way out to read the same
    const place = (n: number) => at(mirrored ? 2 - n : n);
    // at the outer end, a gap past the others: the worksets (ft_1_65 rules 4 and 5); open, its choices stand where P, S and i do
    const drafts = this.bookmark === 'drafts' && this.workset === null;
    if (!this.maker && this.forKiur === null && !drafts) this.worksetButton(piece.chart.id, at(4), [place(0), place(1), place(2)]);
    if (this.setsOpenFor !== piece.chart.id || this.workset !== null) {
      // AX-3 provisional: the parts page (the song page with the piece at its root, ft_1_36.AC13) is reached by a small button, not by the card, so a tap still plays at once (core_06)
      if (!this.maker && pieceOutline(piece.chart.id, pieceFactsOf(piece.chart)).rows.length > 0) {
        this.partsButtons.set(piece.chart.id, small(place(0), t('parts.button'), () => startScene(this, 'song', { chartId: piece.chart.id })));
      }
    }
    // a draft's card under the Drafts bookmark: Approve and Not yet where the pin and the hide stand (ft_0_11 rule 5)
    if (drafts) {
      this.draftButtons(piece.chart.id, at);
      return;
    }
    // the pin stands beside the hide button, just inside it: put the piece first in the book, a second press lets it go (ft_1_12.AC13)
    if (!this.maker && this.forKiur === null) {
      const { profiles } = contextOf(this);
      const pinned = this.pinnedVersion(piece.chart.id) !== undefined;
      const pin = this.own(new PixelButton(this, this.root, {
        ...at(3), width: INFO_SIZE, height: INFO_SIZE, label: t(pinned ? 'menu.unpin' : 'menu.pin'), ...SHARP_INK_BOX, icon: TOOL_ICONS.pin, iconOnly: true,
        onClick: this.orGoOn(() => {
          void (pinned ? profiles.releasePins(this.versionsOf(piece.chart.id)) : profiles.setPiecePinned(piece.chart.id, true)).then(() => {
            if (this.scene.isActive()) this.redraw();
          });
        }),
      }));
      pin.setActive(pinned);
      this.pinButtons.set(piece.chart.id, pin);
    }
  }

  /**
   * One piece: its title (on two smaller lines when it is long, ft_1_12.AC14) with, at the outer end of its line, its groups'
   * signs: an own piece's pencil (which opens it in the piece maker), a study's dumbbell (ft_1_59.AC5), a character's speech bubble in its colour, and the
   * teacher's academic hat on a curriculum piece with the days left and a bar of how near it is, or, finished, the hat in its
   * medal's colours (ft_1_26.AC8), then its clef prizes and, outermost, its stars. On the line under it the composer in faded
   * ink, and the small buttons toward the outer edge. Once played, its own level (ft_1_13) after the title. No piece is
   * locked (ft_1_13.AC3).
   */
  private card(piece: Piece, x: number, y: number, width: number, record: PieceRecord | null, mirrored = false): PixelButton {
    // laid out as on the right page, then mirrored about the card's middle on the left page: a thing at x, w wide
    const cardLeft = x - width / 2;
    const flip = (at: number, w = 0): number => (mirrored ? 2 * cardLeft + width - at - w : at);
    const left = cardLeft;
    const top = y - this.cardRow / 4 - CARD_HEIGHT / 4;
    const line = CARD_HEIGHT / 2;
    const lineEnd = left + width - 5;
    // the small buttons in a row on the second line, out to the card's outer edge, so the composer has the line's start; `at` is a place's centre
    const buttonsEnd = Math.min(lineEnd, this.outerEnd(left, width, mirrored) - 1);
    const firstButton = buttonsEnd - (4 * STATS_OFFSET + HIDE_GAP + INFO_SIZE / 2);
    const at = (place: number) => ({ x: flip(firstButton + place * STATS_OFFSET + (place >= 3 ? HIDE_GAP : 0)), y: top + 23 });
    // written in the book: the title on the first line with its signs and stars at the line's outer end; the title is what plays the piece
    const mark = this.maker ? undefined : this.curriculumMarks.get(piece.chart.id);
    const marks = kindSigns(piece);
    const editable = piece.own === true && !this.maker && contextOf(this).flags.editor;
    const days = mark && !mark.finished ? String(mark.daysLeft) : null;
    const daysWidth = days === null ? 0 : Math.max(this.textWidth(days, false), NEAR_BAR.w);
    const prizes = this.clefSigns(piece);
    const versions = this.versionsOf(piece.chart.id).length;
    const signs = [
      ...(versions > 1 ? [VERSION_SIGN.w] : []),
      ...(piece.own === true ? [editable ? INFO_SIZE : PENCIL.width] : []),
      ...marks.map((m) => m.bitmap.width),
      ...(mark ? [HAT.w + (days === null ? 0 : daysWidth + SIGN_GAP)] : []),
      ...prizes.map((p) => p.bitmap.width),
      INSIGNIA_WIDTH,
    ];
    // the signs at the title line's outer end, clear of the turned corner; the title has the room before them
    const signsStart = lineEnd - 6 - signs.reduce((a, b) => a + b + SIGN_GAP, 0) + SIGN_GAP;
    const lineRoomEnd = signsStart - 4;
    const room = lineRoomEnd - (left + 6);
    // a title too long for its line is written smaller on two lines, and cut on the second only when that is not enough (ft_1_12.AC14)
    const whole = pieceTitle(piece.chart);
    const fitted = titleLines(whole, room, (text) => this.textWidth(text), { height: line, cap: CAP_HEIGHT, line: LINE_HEIGHT });
    const titleEnd = left + 6 + Math.max(...fitted.lines.map((l) => this.textWidth(l))) * fitted.scale;
    const buttonWidth = signsStart - 2 - left;
    // a cut title ends in an ellipsis; the whole title is in its tooltip
    const cut = fitted.lines.join(' ') !== whole;
    const button = this.button({
      x: flip(left + buttonWidth / 2), y: top + line / 2, width: buttonWidth, height: line, label: whole, fitted, look: 'ink', align: mirrored ? 'right' : 'left', labelWidth: room,
      ...(cut ? { tooltip: whole } : {}),
      onClick: this.orGoOn(() => {
        if (this.maker) startScene(this, 'editor', { id: piece.chart.id });
        else if (this.forKiur === 'turns') startScene(this, 'profile', { kiurAsks: piece.chart.id });
        else if (this.forKiur === 'learn') startScene(this, 'practice', { chartId: piece.chart.id, ...learnPick(this.holds) });
        else if (this.forKiur === 'hand') this.takeInHand(piece.chart.id);
        else startScene(this, 'practice', { chartId: piece.chart.id });
      }),
    });
    // the signs, outward: the pencil, the bubble, the days and bar with the hat, the prizes, the stars at the line's end
    let cursor = signsStart;
    const signImages: (PixelImage | SharpImage | SceneText)[] = [];
    // a song of more than one version (ft_1_80): its sheets first, nearest the title
    if (versions > 1) {
      const sheets = new SharpImage(this, flip(cursor, VERSION_SIGN.w), top + Math.floor((line - VERSION_SIGN.h) / 2), versionSign(versions), new Map(), this.root.scaleX).setName(`versions:${versions}`);
      this.root.add(sheets);
      signImages.push(sheets);
      cursor += VERSION_SIGN.w + SIGN_GAP;
    }
    const sign = (bitmap: Bitmap, name: string): PixelImage | SharpImage => {
      const image = this.iconImage(flip(cursor, bitmap.width), top + Math.floor((line - bitmap.height) / 2), bitmap).setName(name);
      signImages.push(image);
      cursor += bitmap.width + SIGN_GAP;
      return image;
    };
    if (piece.own === true && editable) {
      const pencil = this.own(new PixelButton(this, this.root, {
        x: flip(cursor + INFO_SIZE / 2), y: top + line / 2, width: INFO_SIZE, height: INFO_SIZE, label: t('menu.edit'), look: 'ink', sharpInk: true, sharp: true, sharpIcon: true, icon: PENCIL, iconOnly: true,
        onClick: this.orGoOn(() => startScene(this, 'editor', { id: piece.chart.id })),
      }));
      this.editButtons.set(piece.chart.id, pencil);
      cursor += INFO_SIZE + SIGN_GAP;
    } else if (piece.own === true) sign(PENCIL, 'ownPencil');
    for (const m of marks) sign(m.bitmap, m.name);
    if (mark) this.daysSign(mark, days, daysWidth, { top, cursor, flip }, signImages);
    if (mark) cursor += daysWidth === 0 ? 0 : daysWidth + SIGN_GAP;
    if (mark) sign(hatFor(mark), mark.finished ? `curriculumHat:${mark.medal ?? 'green'}` : 'curriculumHat');
    prizes.forEach((p) => {
      const image = sign(p.bitmap, p.name);
      if (this.flight?.chartId === piece.chart.id && image instanceof PixelImage && p.kind === flightKind(this.flight)) this.flightSign = image;
    });
    const stars = this.difficultyStars(piece, { cursor, top, flip });
    this.cardButtons(piece, at, mirrored);
    // a song's part standing on its own in a workset names its song there, as its title alone ("Verse") does not (ft_1_65 rule 6)
    const song = this.workset === null ? undefined : contextOf(this).songs.holding(piece.chart.id);
    const under = song ? `${SONG_MARK} ${pieceTitle(song)}` : piece.composer;
    const secondLineEnd = firstButton - INFO_SIZE / 2 - 4;
    const composer = under === undefined ? [] : [this.composerLine(under, song !== undefined, { left, top, room: secondLineEnd - (left + 6), flip })];
    // the short level stands after the title on its line, well apart from it so it never reads as part of it, before the signs; with no
    // room there, on the second line, after the composer
    if (record) {
      const afterComposer = composer.reduce((end, c) => end + c.width * COMPOSER.scale + LEVEL_GAP, left + 6);
      this.pieceLevel(button, record, flip, [{ x: titleEnd + LEVEL_GAP, y: top + 4, limit: lineRoomEnd, end: true }, { x: afterComposer, y: top + COMPOSER.at, limit: secondLineEnd, scale: COMPOSER.scale }]);
    }
    button.attach(...stars, ...signImages, ...composer);
    return button;
  }

  /**
   * How hard the piece is (ft_1_12 rule 7, d157), outermost on its title's line: its grade's insignia, drawn sharp (five
   * stars three over two in the grade's metal, filled partly from the left; laurel and wings by grade, `GRADE_INSIGNIA`),
   * five empty bronze stars for a piece with no difficulty. The insignia is one button: it opens the piece's details screen.
   */
  private difficultyStars(piece: Piece, at: { cursor: number; top: number; flip: (x: number, w?: number) => number }): Phaser.GameObjects.GameObject[] {
    const { cursor, top, flip } = at;
    const complexity = piece.difficulty === undefined ? null : complexityOf(piece.difficulty);
    const icon = insigniaIcon(complexity?.grade ?? null, complexity?.stars ?? 0);
    const y = top + Math.round((CARD_HEIGHT / 2 - INSIGNIA_HEIGHT) / 2);
    const image = new SharpImage(this, flip(cursor, INSIGNIA_WIDTH), y, icon, new Map(), this.root.scaleX).setName(`insignia:${complexity?.grade ?? 'none'}`);
    this.root.add(image);
    const label = complexity === null ? t('menu.details') : t('info.difficulty', { grade: t(`grade.${complexity.grade}`) });
    const button = this.own(new PixelButton(this, this.root, {
      // no box round the stars: under the pointer a red line is drawn under them, as under a title
      x: flip(cursor + INSIGNIA_WIDTH / 2), y: top + CARD_HEIGHT / 4, width: INSIGNIA_WIDTH + 4, height: CARD_HEIGHT / 2 + 2, label, tooltip: label, look: 'ink', sharpInk: true, sharp: true, iconOnly: true, icon: createBitmap(1, 1),
      onClick: this.orGoOn(() => startScene(this, 'results', { chartId: piece.chart.id, tab: 'info' })),
    }));
    this.starsButtons.set(piece.chart.id, button);
    return [image];
  }

  /**
   * The composer's name under a piece's title, where the stars stood before (ft_1_12.AC14): small, in faded ink, lined up
   * with the title (to the spine on the left page), in the `room` before the small buttons: the whole name, else the
   * surname, else the surname cut with an ellipsis.
   */
  private composerLine(name: string, whole: boolean, card: { left: number; top: number; room: number; flip: (x: number, w?: number) => number }): SceneText {
    const { left, top, room, flip } = card;
    const measure = (text: string) => this.textWidth(text);
    // a song's title is cut at its end; a composer falls back to the surname
    const surname = whole ? name : surnameOf(name);
    const shown = [name, surname].find((n) => measure(n) * COMPOSER.scale <= room) ?? clipToWidth(surname, room / COMPOSER.scale, measure);
    const text = this.label(0, top + COMPOSER.at, shown, COMPOSER.ink).setScale(COMPOSER.scale).setName('composer');
    text.x = Math.round(flip(left + 6, text.width * COMPOSER.scale));
    return text;
  }

  /** Where a card's free room ends toward the page's outer edge (laid out as on the right page): clear of the left page's bookmarks. */
  private outerEnd(left: number, width: number, mirrored: boolean): number {
    return left + width - (mirrored && !this.maker ? LEFT_SHIFT + 2 : 1);
  }

  /** A curriculum piece's days left, over a bar of how near the deadline is, at `cursor` on the title's line, before its hat. */
  private daysSign(mark: CurriculumMark, days: string | null, daysWidth: number, card: { top: number; cursor: number; flip: (x: number, w?: number) => number }, into: (PixelImage | SharpImage | SceneText)[]): void {
    if (days === null) return;
    const { top, cursor, flip } = card;
    const label = this.label(flip(cursor, this.textWidth(days, false)), top, days, C.featherStreak, { sharp: false });
    label.setName('curriculumDays');
    const bar = new PixelBar(this, flip(cursor, NEAR_BAR.w), top + 10, NEAR_BAR.w, NEAR_BAR.h, mark.closeness, 'ink');
    this.root.add(bar);
    into.push(label, bar);
  }
}
