import { cabinetLayout, libraryDrawers, openDrawerLayout, type Box, type Drawer } from '../core/layout/libraryDrawers';
import { pieceTitle } from '../core/text/pieceTitle';
import { pageOf } from '../core/layout/paging';
import { rectCentre } from '../core/layout/rect';
import { t } from '../core/text/strings';
import type { OwnRecord } from './editor/OwnPieces';
import { contextOf } from './context';
import { pieceNames } from './pieceNames';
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
import { CABINET_PALETTE, drawerLabelBox, paintCabinet, paintDrawerFront, paintDrawerInside, paintIndexCard } from './ui/pixel/paint/cabinet';
import { paintedOnce } from './ui/pixel/paintedOnce';
import { startScene } from './scenes';
import type { MenuData } from './MenuScene';
import type { SongsData } from './SongsScene';
import type { SettingsData } from './SettingsScene';

const MARGIN = 12;
/** The list starts this far down, or lower when a notice takes more than one line; it keeps this much room under the notice. */
const LIST_TOP = 38;
const LIST_GAP = 3;
/** The header lines: title, player name, and the notice line (hint or why a tap did nothing); Back sits level with them. */
const TITLE_Y = 8;
const NOTICE_Y = 26;
/** the Undo button (40 wide) and its gap at the right end of the notice line */
const UNDO_ROOM = 44;
/** The on/off word at a card's right end: this far in from the edge, in cells. */
const STATE_INSET = 6;
/** The room a drawer's letters leave free on its label, in cells: a cell each side inside the brass rim. */
const DRAWER_LABEL_INSET = 4;
/** A drawer's label may be smaller than other plates': a book's numbers (`Be 9-10`) stay whole. */
const DRAWER_LABEL_SCALE = 0.58;
/** An own piece's bin button on its card, in cells. */
const BIN_WIDTH = 12;

/** `back`: the catalogue was opened from the book (ft_1_02c.AC9), and Back goes to that book again, not to Settings. */
export interface PiecesData {
  back?: MenuData;
  /** Opened from the songs list: Back goes to it again. */
  songs?: SongsData;
  /** Opened from Settings: the settings screen as it was (where it goes back to, its page), given back on the way out. */
  settings?: SettingsData;
}

/** One index card: a piece, or a whole song filed by its title and turned on and off as one (ft_1_36 rule 13). */
interface Filed { id: string; title: string; song?: true }

/**
 * Every piece (hand-written, generated and own), where the active player turns each one on or off, as a library's card
 * catalogue (ft_1_02c.AC7): a cabinet of drawers sorted by first letter (`libraryDrawers`), a
 * drawer with no pieces a blank front that takes no tap; an open drawer shows its index cards, one per piece, and a tap
 * on a card turns its piece on or off. A piece that is off is hidden from the menu and from the exchanges; its stars stay.
 * The last piece that is on cannot be turned off. The rules live in `core/progression/pieceSwitch`; this screen only
 * draws them and saves through `ProfileService`.
 */
export class PiecesScene extends PixelScene {
  private page = 0;
  /** The open drawer's place in the cabinet (labels can repeat: a full `#` drawer), or null while the cabinet is shown. */
  private open: number | null = null;
  /** What the line under the title says: the hint, or why a tap did nothing. */
  private notice: 'hint' | 'lastOne' | 'saveFailed' | 'deleted' = 'hint';
  /** The own piece whose card asks "delete?" now (ft_1_02b.AC9), or null. */
  private asking: string | null = null;
  /** The own piece deleted last, kept until the screen is left so Undo can put it back (ft_1_02b.AC9). */
  private deletedPiece: OwnRecord | null = null;

  protected override keyboardNavigation = true;
  /**
   * A screen of the application layer painted as a picture (d338): the cabinet and its drawers stay painted, the words on
   * them are sharp: the drawers' labels, the cards' titles and the screen's title on the wood.
   */
  protected override sharpText = true;

  constructor() {
    super('pieces');
  }

  /** The book the catalogue was opened from, if any (ft_1_02c.AC9). */
  private fromBook: MenuData | null = null;
  private fromSongs: SongsData | null = null;
  private fromSettings: SettingsData = {};

  init(data?: PiecesData): void {
    this.fromBook = data?.back ?? null;
    this.fromSongs = data?.songs ?? null;
    this.fromSettings = data?.settings ?? {};
    this.page = 0;
    this.open = null;
    this.notice = 'hint';
    this.asking = null;
    this.deletedPiece = null;
  }

  /** Back closes an open drawer first, then goes to Settings, or to the book it was opened from. */
  protected override back(): void {
    if (this.asking !== null) {
      this.asking = null;
      this.redraw();
      return;
    }
    if (this.open !== null) {
      this.open = null;
      this.redraw();
      return;
    }
    if (this.fromSongs) startScene(this, 'songs', this.fromSongs);
    else if (this.fromBook) startScene(this, 'menu', this.fromBook);
    else startScene(this, 'settings', this.fromSettings);
  }

  /** The drawer that holds the piece with this title, its label and its place in the cabinet (for the end-to-end tests), or null. */
  drawerOf(title: string): { label: string; index: number } | null {
    const index = this.drawers().findIndex((d) => d.pieces.some((p) => p.title === title));
    return index < 0 ? null : { label: this.drawers()[index]!.label, index };
  }

  private drawers(): Drawer<Filed>[] {
    const { pieces, songs } = contextOf(this);
    // a song's pieces are not filed on their own: the song is, by its title
    const inSongs = songs.pieceIds();
    const filed: Filed[] = pieces.list().filter((piece) => !inSongs.has(piece.chart.id)).map((piece) => ({ id: piece.chart.id, title: pieceTitle(piece.chart) }));
    return libraryDrawers([...filed, ...songs.list().map((song): Filed => ({ id: songChartId(song.id), title: pieceTitle(song), song: true }))]);
  }

  protected draw(): void {
    const { width, height } = this.px;
    this.sky();
    const title = this.label(this.titleX(MARGIN), TITLE_Y, t('pieces.title'), C.gold, { big: true });
    const notices = { deleted: t('pieces.deleted'), hint: t(this.open === null ? 'pieces.cabinet' : 'pieces.hint'), lastOne: t('pieces.lastOne'), saveFailed: t('pieces.saveFailed') };
    // Undo holds the right end of the notice line while a deleted piece can come back, so the notice wraps short of it
    const noticeWidth = width - 2 * MARGIN - (this.deletedPiece ? UNDO_ROOM : 0);
    this.label(MARGIN, NOTICE_Y, notices[this.notice], this.notice === 'hint' ? C.dim : C.gold, { maxWidth: noticeWidth });
    // the cabinet starts under the longest notice, so it stays in place when a tap changes the notice (a wrapped Estonian hint)
    const noticeLines = Math.max(...Object.values(notices).map((n) => this.textLines(n, noticeWidth).length));
    const top = Math.max(LIST_TOP, NOTICE_Y + noticeLines * LINE_HEIGHT - LINE_GAP + LIST_GAP);
    // Undo stays until the screen is left (ft_1_02b.AC9), whatever tap changed the notice since
    if (this.deletedPiece) {
      this.button({ x: width - MARGIN - 20, y: NOTICE_Y + 4, width: 40, height: 12, label: t('pieces.undo'), icon: TOOL_ICONS.undo, onClick: () => void this.restore() });
    }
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

  override helpAreas(): ReturnType<PixelScene['helpAreas']> {
    const labels = new Set(this.drawers().map((d) => d.label));
    return { ...super.helpAreas(), drawer: this.open === null ? this.buttons.filter((b) => labels.has(b.labelText)).map((b) => b.screenRect()) : null };
  }

  /** The cabinet: a front for each drawer, labelled and pullable where it holds pieces, blank where it does not. */
  private drawCabinet(drawers: Drawer<Filed>[], width: number, height: number, top: number): void {
    // more drawers than fronts: the cabinet makes room for the pager under it
    const single = cabinetLayout(width, height, top);
    const { cabinet, fronts } = drawers.length > single.fronts.length ? cabinetLayout(width, height, top, true) : single;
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
      // the drawer's label in the sharp text (d338); a long range (an Estonian "Sõ-Sä") is shrunk onto its label
      const room = Math.floor(box.w / ART_DETAIL) - DRAWER_LABEL_INSET;
      const capTop = front.y + Math.floor(box.y / ART_DETAIL) + 2;
      const centre = front.x + (box.x + box.w / 2) / ART_DETAIL;
      const label = this.sharpLabel(drawer.label, room, capTop, centre);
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
    const fit = plateLabel(text, room, 1, sharpMeasure, DRAWER_LABEL_SCALE);
    const label = this.label(0, capTop + ((1 - fit.scale) * CAP_HEIGHT) / 2, fit.text, C.white).setScale(fit.scale);
    label.x = Math.floor(centre - (label.width * fit.scale) / 2);
    this.inkWriting = false;
    return label;
  }

  /** An open drawer: its index cards, each with the piece's title over the red rule and its state; a tap turns the piece on or off. */
  private drawOpen(drawer: Drawer<Filed>, width: number, height: number, top: number): void {
    const profiles = contextOf(this).profiles;
    const names = pieceNames(contextOf(this).pieces);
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
      const { ownPieces, powerUsers } = contextOf(this);
      // only a superuser (ft_Y_20) may delete; any player may still turn a piece off to hide it
      const own = !filed.song && powerUsers.fullAccess(profiles.profile.id) && ownPieces.has(filed.id);
      const asking = own && this.asking === filed.id;
      const nameX = card.x + STATE_INSET + (mark ? markIcon.width + 3 : 0);
      // an own piece's card also holds a bin (or, asked, Yes and No) at its right end
      const binRoom = own ? (asking ? 2 * BIN_WIDTH + 12 : BIN_WIDTH + 2) : 0;
      const nameRoom = card.x + card.w - 2 * STATE_INSET - state.width - nameX - binRoom;
      // the piece's title written on its card in the sharp text (d338)
      const name = this.label(nameX, state.y, filed.song ? filed.title : names.fit(filed.id, nameRoom, sharpMeasure), C.white, { maxWidth: nameRoom });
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
      if (own) this.deleteControls(filed, card, state.x, asking);
    });
  }

  /**
   * An own piece's bin on its card (ft_1_02b.AC9): a tap asks on the card itself with a tick and a cross, the tick deletes,
   * the cross, Back or a tap elsewhere leaves it. Only a superuser sees the bin (the maintainer's rule); Undo (kept until
   * this screen is left) puts the piece back.
   */
  private deleteControls(filed: Filed, card: Box, stateX: number, asking: boolean): void {
    const y = card.y + card.h / 2;
    if (!asking) {
      this.button({ x: stateX - BIN_WIDTH / 2 - 3, y, width: BIN_WIDTH, height: Math.min(card.h, 12), label: t('pieces.delete'), icon: TOOL_ICONS.trash, iconOnly: true, onClick: () => { this.asking = filed.id; this.redraw(); } });
      return;
    }
    // the cross keeps the bin's place (a second tap there is safe) and the tick stands apart from it
    this.button({ x: stateX - BIN_WIDTH / 2 - 3, y, width: BIN_WIDTH, height: Math.min(card.h, 12), label: t('admin.no'), icon: TOOL_ICONS.close, iconOnly: true, onClick: () => { this.asking = null; this.redraw(); } });
    this.button({ x: stateX - BIN_WIDTH * 1.5 - 12, y, width: BIN_WIDTH, height: Math.min(card.h, 12), label: t('admin.yes'), icon: TOOL_ICONS.tick, iconOnly: true, onClick: () => void this.remove(filed.id) });
  }

  private async remove(id: string): Promise<void> {
    const { ownPieces } = contextOf(this);
    const record = ownPieces.get(id);
    this.asking = null;
    if (!record) return;
    try {
      await ownPieces.remove(id);
      this.deletedPiece = record;
      this.notice = 'deleted';
      // the drawer may be gone with its last card, and the next drawer would slide under the open one: show the cabinet
      this.open = null;
    } catch (error) {
      console.warn('delete own piece failed', error);
      this.notice = 'saveFailed';
    }
    if (this.sys.isActive()) this.redraw();
  }

  private async restore(): Promise<void> {
    const record = this.deletedPiece;
    if (!record) return;
    const result = await contextOf(this).ownPieces.save(record.piece, { newId: record.id, author: record.author });
    this.deletedPiece = null;
    this.open = null;
    this.notice = result.ok ? 'hint' : 'saveFailed';
    if (this.sys.isActive()) this.redraw();
  }
}
