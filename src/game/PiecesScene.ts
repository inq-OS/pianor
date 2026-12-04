import { cabinetLayout, libraryDrawers, openDrawerLayout, type Box, type Drawer } from '../core/layout/libraryDrawers';
import { pieceTitle } from '../core/text/pieceTitle';
import { pageOf } from '../core/layout/paging';
import { rectCentre } from '../core/layout/rect';
import { t } from '../core/text/strings';
import { contextOf } from './context';
import { songChartId } from './songCatalogue';
import { C } from './ui/pixel/palette';
import { CAP_HEIGHT, LINE_GAP, LINE_HEIGHT, sharpMeasure } from './ui/pixel/font';
import { plateLabel } from '../core/text/clip';
import { createBitmap, recolor } from './ui/pixel/bitmap';
import { ART_DETAIL } from '../core/layout/frame';
import { PixelImage } from './ui/pixel/PixelObjects';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { PixelScene } from './ui/pixel/PixelScene';
import type { SceneText } from './ui/pixel/SharpText';
import { INKS } from './ui/lettering/lettering';
import { CABINET_PALETTE, drawerLabelBox, paintCabinet, paintDrawerFront, paintDrawerInside, paintIndexCard } from './ui/pixel/paint/cabinet';
import { paintedOnce } from './ui/pixel/paintedOnce';
import { startScene } from './scenes';
import type { MenuData } from './MenuScene';
import type { SettingsData } from './SettingsScene';

const MARGIN = 12;
/** The list starts this far down, or lower when a notice takes more than one line; it keeps this much room under the notice. */
const LIST_TOP = 38;
const LIST_GAP = 3;
/** The header lines: title, player name, and the notice line (hint or why a tap did nothing); Back sits level with them. */
const TITLE_Y = 8;
const NOTICE_Y = 26;
/** The on/off word at a card's right end: this far in from the edge, in cells. */
const STATE_INSET = 6;
/**
 * A drawer's label and a card's title in the display lettering (d321), in layout cells: the small letters' height, the least
 * it is written at before it is cut, and its baseline under where the sharp text's capitals stood. AX-3 provisional: the
 * sizes; TODO(architect, R2) in ft_1_48.
 */
const LABEL_LETTERING = { xHeight: 4.2, least: 3, baseline: 7 } as const;
/** The drawers' labels and the cards' titles are written in the display lettering; false writes them in the sharp text again (one switch, ft_1_48). */
const LABELS_LETTERED = true;
/** The room a drawer's letters leave free on its label, in cells: a cell each side inside the brass rim. */
const DRAWER_LABEL_INSET = 4;

/** `back`: the catalogue was opened from the book (ft_1_02c.AC9), and Back goes to that book again, not to Settings. */
export interface PiecesData {
  back?: MenuData;
  /** Opened from Settings: the settings screen as it was (where it goes back to, its page), given back on the way out. */
  settings?: SettingsData;
}

/** One index card: a piece, or a whole song filed by its title and turned on and off as one (ft_1_36 rule 13). */
interface Filed { id: string; title: string; song?: true }

/**
 * Every piece (hand-written, generated and own), where the active player turns each one on or off, as a library's card
 * catalogue (ft_1_02c.AC7): a cabinet of drawers sorted by first letter (`libraryDrawers`), a
 * drawer with no pieces a blank front that takes no tap; an open drawer shows its index cards, one per piece, and a tap
 * on a card turns its piece on or off. A piece that is off is hidden from the menu and from the tugs; its stars stay.
 * The last piece that is on cannot be turned off. The rules live in `core/progression/pieceSwitch`; this screen only
 * draws them and saves through `ProfileService`.
 */
export class PiecesScene extends PixelScene {
  private page = 0;
  /** The open drawer's place in the cabinet (labels can repeat: a full `#` drawer), or null while the cabinet is shown. */
  private open: number | null = null;
  /** What the line under the title says: the hint, or why a tap did nothing. */
  private notice: 'hint' | 'lastOne' | 'saveFailed' = 'hint';

  protected override keyboardNavigation = true;
  /**
   * A screen of the application layer painted as a picture (d338): the cabinet and its drawers stay painted, the words on
   * them are sharp, the drawers' labels and the cards' titles in the display lettering (d321). AX-3 provisional: the screen's
   * title on the wood stays sharp (no lettering ink reads on it); TODO(architect, R2) in ft_1_48.
   */
  protected override sharpText = true;

  constructor() {
    super('pieces');
  }

  /** The book the catalogue was opened from, if any (ft_1_02c.AC9). */
  private fromBook: MenuData | null = null;
  private fromSettings: SettingsData = {};

  init(data?: PiecesData): void {
    this.fromBook = data?.back ?? null;
    this.fromSettings = data?.settings ?? {};
    this.page = 0;
    this.open = null;
    this.notice = 'hint';
  }

  /** Back closes an open drawer first, then goes to Settings, or to the book it was opened from. */
  protected override back(): void {
    if (this.open !== null) {
      this.open = null;
      this.redraw();
      return;
    }
    if (this.fromBook) startScene(this, 'menu', this.fromBook);
    else startScene(this, 'settings', this.fromSettings);
  }

  /** The drawer that holds the piece with this title, its label and its place in the cabinet (for the end-to-end tests), or null. */
  drawerOf(title: string): { label: string; index: number } | null {
    const index = this.drawers().findIndex((d) => d.pieces.some((p) => p.title === title));
    return index < 0 ? null : { label: this.drawers()[index]!.label, index };
  }

  /** The page of drawers shown now (for the end-to-end tests). */
  get cabinetPage(): number {
    return this.page;
  }

  private drawers(): Drawer<Filed>[] {
    const { pieces, songs } = contextOf(this);
    // a song's pieces are not filed on their own: the song is, by its title
    const inSongs = songs.pieceIds();
    const filed: Filed[] = pieces.list().filter((piece) => !inSongs.has(piece.chart.id)).map((piece) => ({ id: piece.chart.id, title: pieceTitle(piece.chart) }));
    return libraryDrawers([...filed, ...songs.list().map((song): Filed => ({ id: songChartId(song.id), title: song.title, song: true }))]);
  }

  protected draw(): void {
    const { width, height } = this.px;
    this.sky();
    const title = this.label(this.titleX(MARGIN), TITLE_Y, t('pieces.title'), C.gold, { big: true });
    const notices = { hint: t(this.open === null ? 'pieces.cabinet' : 'pieces.hint'), lastOne: t('pieces.lastOne'), saveFailed: t('pieces.saveFailed') };
    const noticeWidth = width - 2 * MARGIN;
    this.label(MARGIN, NOTICE_Y, notices[this.notice], this.notice === 'hint' ? C.dim : C.gold, { maxWidth: noticeWidth });
    // the cabinet starts under the longest notice, so it stays in place when a tap changes the notice (a wrapped Estonian hint)
    const noticeLines = Math.max(...Object.values(notices).map((n) => this.textLines(n, noticeWidth).length));
    const top = Math.max(LIST_TOP, NOTICE_Y + noticeLines * LINE_HEIGHT - LINE_GAP + LIST_GAP);
    const drawers = this.drawers();
    const open = this.open === null ? undefined : drawers[this.open];
    if (open) {
      this.label(title.x + title.width * 2 + 10, TITLE_Y, open.label, C.goldLight, { big: true });
      this.drawOpen(open, width, height, top);
    } else {
      this.open = null;
      this.drawCabinet(drawers, width, height, top);
    }
  }

  /** A painted picture on the fine grid over `box` (cells), from the catalogue's painter, kept by its size. */
  private painted(box: Box, key: string, paint: (w: number, h: number) => ReturnType<typeof paintCabinet>): PixelImage {
    const w = box.w * ART_DETAIL, h = box.h * ART_DETAIL;
    return this.fineImage(box.x * ART_DETAIL, box.y * ART_DETAIL, paintedOnce(`${key}:${w}x${h}`, () => paint(w, h)), CABINET_PALETTE);
  }

  /** The cabinet: a front for each drawer, labelled and pullable where it holds pieces, blank where it does not. */
  private drawCabinet(drawers: Drawer<Filed>[], width: number, height: number, top: number): void {
    const { cabinet, fronts } = cabinetLayout(width, height, top);
    const slice = pageOf(drawers.length, this.page, { singlePageMax: fronts.length, perPage: fronts.length });
    this.page = slice.page;
    this.painted(cabinet, 'cabinet', paintCabinet);
    fronts.forEach((front, i) => {
      const drawer = i < slice.count ? drawers[slice.first + i] : undefined;
      if (!drawer) {
        this.painted(front, `front-blank-${i % 5}`, (w, h) => paintDrawerFront(w, h, false, false, i % 5));
        return;
      }
      const seed = (slice.first + i) % 5;
      const image = this.painted(front, `front-${seed}`, (w, h) => paintDrawerFront(w, h, true, false, seed));
      const pulled = paintedOnce(`front-pulled-${seed}:${front.w * ART_DETAIL}x${front.h * ART_DETAIL}`, () => paintDrawerFront(front.w * ART_DETAIL, front.h * ART_DETAIL, true, true, seed));
      const rest = paintedOnce(`front-${seed}:${front.w * ART_DETAIL}x${front.h * ART_DETAIL}`, () => paintDrawerFront(front.w * ART_DETAIL, front.h * ART_DETAIL, true, false, seed));
      const box = drawerLabelBox(front.w * ART_DETAIL, seed);
      // the drawer's label in the display lettering's front set, in black ink as on a card catalogue's drawer (d321, d338);
      // a long range (an Estonian "Sõ-Sä") is written smaller onto its label, and the sharp text writes what the lettering cannot
      const room = Math.floor(box.w / ART_DETAIL) - DRAWER_LABEL_INSET;
      const capTop = front.y + Math.floor(box.y / ART_DETAIL) + 2;
      const centre = front.x + (box.x + box.w / 2) / ART_DETAIL;
      const label = (LABELS_LETTERED ? this.lettering(0, capTop + LABEL_LETTERING.baseline, [drawer.label], { set: 'front', ink: INKS.book, ...LABEL_LETTERING, room })?.centreOn(centre) : null) ?? this.sharpLabel(drawer.label, room, capTop, centre);
      const button = this.button({
        ...rectCentre(front), width: front.w, height: front.h, label: drawer.label, picture: createBitmap(front.w, front.h),
        onHover: (over) => image.setBitmap(over ? pulled : rest, CABINET_PALETTE),
        onClick: () => {
          this.open = slice.first + i;
          this.notice = 'hint';
          this.redraw();
        },
      });
      // the letters on the label are the drawer's own
      button.attach(label);
    });
    if (slice.paged) {
      this.pager(slice, (page) => {
        this.page = page;
        this.redraw();
      });
    }
  }

  /** A drawer's label in the sharp text, shrunk onto its plate when the sharp letters are too wide for it (d338). */
  private sharpLabel(text: string, room: number, capTop: number, centre: number): SceneText {
    this.inkWriting = true;
    const fit = plateLabel(text, room, 1, sharpMeasure);
    const label = this.label(0, capTop + ((1 - fit.scale) * CAP_HEIGHT) / 2, fit.text, C.white).setScale(fit.scale);
    label.x = Math.floor(centre - (label.width * fit.scale) / 2);
    this.inkWriting = false;
    return label;
  }

  /** An open drawer: its index cards, each with the piece's title over the red rule and its state; a tap turns the piece on or off. */
  private drawOpen(drawer: Drawer<Filed>, width: number, height: number, top: number): void {
    const profiles = contextOf(this).profiles;
    const { drawer: box, cards } = openDrawerLayout(width, height, top);
    this.painted(box, 'drawer-inside', paintDrawerInside);
    drawer.pieces.forEach((filed, i) => {
      const card = cards[i]!;
      const on = profiles.isPieceOn(filed.id);
      this.painted(card, `index-${on ? 'on' : 'off'}-${i}`, (w, h) => paintIndexCard(w, h, on, i));
      this.inkWriting = true;
      const state = this.label(0, 0, on ? t('pieces.on') : t('pieces.off'), on ? C.gold : C.lock);
      state.setPosition(card.x + card.w - STATE_INSET - state.width, card.y + Math.max(1, Math.round(card.h * 0.62) - state.height - 1));
      // a song's card carries the songs bookmark's picture, so it is not taken for one piece (ft_1_36 rule 13)
      const markIcon = recolor(TOOL_ICONS.songs, { [C.white]: C.umberDark });
      const mark = filed.song ? this.iconImage(card.x + STATE_INSET, state.y, markIcon).setName('songMark') : null;
      const nameX = card.x + STATE_INSET + (mark ? markIcon.width + 3 : 0);
      const nameRoom = card.x + card.w - 2 * STATE_INSET - state.width - nameX;
      // the piece's title written on its card in the display lettering, as the drawer's label (d321); the sharp text when it lacks a letter
      const name = (LABELS_LETTERED ? this.lettering(nameX, state.y + LABEL_LETTERING.baseline, [filed.title], { set: 'front', ink: INKS.book, ...LABEL_LETTERING, room: nameRoom }) : null)
        ?? this.label(nameX, state.y, filed.title, C.white, { maxWidth: nameRoom });
      this.inkWriting = false;
      const button = this.button({
        ...rectCentre(card), width: card.w, height: card.h, label: filed.title, keepCase: true, picture: createBitmap(card.w, card.h),
        onClick: () => {
          // a switch that threw is a switch not saved: the screen says so, as for a refused save
          void profiles.setPieceOn(filed.id, !on).catch((error: unknown) => {
            console.warn('setPieceOn failed', error);
            return { changed: false, saved: false };
          }).then(({ changed, saved }) => {
            this.notice = !saved ? 'saveFailed' : !changed && on ? 'lastOne' : 'hint';
            if (this.sys.isActive()) this.redraw();
          });
        },
      });
      button.attach(state);
      button.attach(name);
      if (mark) button.attach(mark);
    });
  }
}
