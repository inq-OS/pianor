import { cardGrid } from '../core/layout/cardGrid';
import { BOOK_PAGE } from '../core/layout/bookPages';
import { pageOf } from '../core/layout/paging';
import { rectCentre } from '../core/layout/rect';
import { keyName, meterName, pieceOutline, rowPlay, shownRows, startFolded, type ShownRow } from '../core/song/outline';
import { pieceFactsOf, type ResolvedSong, type RowValue, type SongRow } from '../core/song/resolve';
import { walkSong, type Song, type SongMeter, type SongNode, type SongValues } from '../core/song/schema';
import type { Chart } from '../core/chart/schema';
import { beatQuarters } from '../core/chart/time';
import { beatTempo, tempoNote } from '../core/text/marks';
import { addNode, canAdd, freeNodeId, freeNodeName, moveNode, moveTo, removeNode, renameNode, retitle, setBlankBars, linkTargets, NEW_BLANK_BARS, type MoveKind, type Place } from '../core/song/edit';
import { changeValue, followers, type SongChange } from '../core/song/change';
import { EDITOR_METERS, MAX_BARS, meterOf, type EditorPiece } from '../core/editor/model';
import { sliceChart } from '../core/chart';
import { layoutStaff } from '../core/layout/staff';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { amend, canRedo, canUndo, push, redo, startHistory, undo, type History } from '../core/editor/history';
import { openTextField } from './ui/textField';
import { keepOnePartOn, keepsLastPartOn, labelCount, pressLabel, setPartOn, type LabelMix } from '../core/song/switches';
import { CUT_MARK, clipToWidth, plateLabel, wholeIfCut } from '../core/text/clip';
import { pieceTitle } from '../core/text/pieceTitle';
import { strings, t, type StringKey } from '../core/text/strings';
import { contextOf } from './context';
import { WORKSETS } from '../core/progression/worksets';
import { WORKSET_ICON } from './menu/worksetIcons';
import { songChartId } from './songCatalogue';
import { songIdOfChart } from '../core/song/songChart';
import { compileOwn } from './editor/OwnPieces';
import { saveSongFile } from './songFiles';
import { StaffView } from './ui/staff/StaffView';
import { CANCELLED, openOverlay, startScene } from './scenes';
import { clefOf, learningOf, wholePlays } from './songLearning';
import { clefPrize } from './practice/rewardNotes';
import { learnPick, type MenuData } from './MenuScene';
import { createBitmap, type Bitmap } from './ui/pixel/bitmap';
import { CAP_HEIGHT, sharpMeasure } from './ui/pixel/font';
import { C } from './ui/pixel/palette';
import { panelBitmap, tinted } from './ui/pixel/frames';
import { PixelImage, pixelStars, SHARP_INK_BOX, type PixelButton } from './ui/pixel/PixelObjects';
import { PixelScene, type MenuItem, type ToolbarItem } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { STAR_FULL } from './ui/pixel/sprites';
import { GRADE_STARS } from '../core/scoring/stars';
import { partStars } from '../core/analysis/partStars';

/** The book's rows (`MenuScene`): the same height, a smaller one under the strip, the same margins and gutter. */
const CARD_HEIGHT = 32;
const BAND_CARD_ROW = 28;
const CARD_GAP = 2;
const LIST_TOP = 4;
const BOOK_SIDE = 1;
/** A switch, a fold triangle and a play button: a finger wide at the usual zoom, as the book's own small buttons. */
const SMALL = 11;
const GAP = 2;
/** The gap between a row's name and its play button. */
const PLAY_GAP = 5;
/** The widest name the strip's Play names. */
const STRIP_NAME = 120;
/** A row is set this far in from its page's cell, so its switch, numbers and play button stay on the paper, as the piece book's cards do. */
const ROW_INSET = 1;
/** Each level of the outline is set in this far. */
const INDENT = 6;
/** A row that is off is drawn this pale over its whole height; the switch of the last written part on this faded. */
const OFF_FADE = 0.45;
/** A row's values in the order they stand, and the gap between two of the whole song's. */
const FIELDS = ['bpm', 'key', 'meter'] as const;
const VALUE_GAP = 5;
/** The smallest a value is drawn while it is tried. */
const PREVIEW_MIN = 0.7;
/** The five grade stars, one pixel apart. */
const STARS = GRADE_STARS * (STAR_FULL.width + 1) - 1;
/** How long "One part must stay on." stays. */
const NOTICE_MS = 3000;
/** How often a notice that is over looks again whether the choices opened over it are closed. */
const NOTICE_WAIT_MS = 250;
/** A choice of one short value, in layout cells. */
const CHOICE_CELL = { w: 64, h: 12 };
/** A choice with words (a value's, a place's, a piece's title): wide enough for Follow the song on one line. */
const VALUE_CELL = { w: 112, h: 12 };
/**
 * The tempos slot 2 offers beside Follow the song (rule 12): `AX-3 provisional:` a short list; a tempo set otherwise is
 * offered too. The key comes from the circle of fifths, the meters are those the piece maker writes.
 */
const TEMPOS: readonly number[] = [60, 70, 80, 90, 100, 110, 120];
const METERS = EDITOR_METERS.map(meterOf);
/** The planned bars a blank may have, up to what one piece holds. */
const BLANK_BARS: readonly number[] = [4, 8, 12, 16, 24, MAX_BARS];
/** How many own pieces slot 0 offers at a time (rule 18), with < and > to the others. */
const OWN_PIECES_SHOWN = 6;
/** The slip with the first bar of the first piece a new key would move, in art pixels high. */
const BAR_SLIP = 58;

/** The song as it is edited, with the player's own pieces its edits wrote into (rule 4), so one Undo takes back both. */
interface SongState {
  readonly song: Song;
  readonly pieces: ReadonlyMap<string, EditorPiece>;
}

/**
 * What the song page is opened with: a song, or a piece with parts and no song (its phrases as the rows, ft_1_36.AC13).
 * `placing` is an own piece just saved from the piece maker to go into this own song: the page asks where (rule 17).
 */
export type SongData = ({ songId: string; placing?: string } | { chartId: string }) & {
  /** Opened from Kiur's book (ft_1_32 rule 14): a piece's row learns it (or, for the piece in hand, takes it), and Back returns there. */
  book?: MenuData;
};

/** A row of the page: the whole song (or piece) first, then the outline's rows. */
type PageItem = ShownRow | null;

/**
 * The song page (ft_1_36 rule 10), in the piece book's look: the whole song first, then its tree as a numbered outline.
 * A row's switch puts it in the song or takes it out for this player (rule 5), its triangle folds the rows under it, and
 * its play button plays it (rule 6); a press on the rest of a row only selects it. Up and Down walk the rows, Right and
 * Left unfold and fold, Space turns the switch, Enter plays. The strip holds a switch for each label of the song (rule 16)
 * and Play at its right end, naming what it plays. A piece with parts and no song opens here with its phrases as the rows.
 */
export class SongScene extends PixelScene {
  private opened: SongData = { songId: '' };
  private folded = new Set<string>();
  /** The part row whose workset choices 1 2 3 are open (ft_1_65 rule 6), by its piece's id. */
  private setsOpenFor: string | null = null;
  /** The selected row's id, or null for the whole song. */
  private selected: string | null = null;
  private page = 0;
  private notice: string | null = null;
  /** The notice is the first visit's hint on the tick (rule 10): in plain ink, as it reports no mistake, until a switch is pressed. */
  private tickHint = false;
  /** What is drawn after every row: the open workset choices, which hang over the row's second line (ft_1_65 rule 6). */
  private drawnLast: (() => void)[] = [];
  /** The row the notice stands on (null: the whole song's row). */
  private noticeRow: string | null = null;
  /** The keys walk the rows only after a first key has shown where the selection is, so no key plays by surprise. */
  private keysShown = false;
  private noticeTimer: Phaser.Time.TimerEvent | null = null;
  /** The items of the page, as last drawn, in order: what Up and Down walk. */
  private items: PageItem[] = [];
  /** Where each row on the page was drawn, by its id ('' for the whole song's): for a press, a field and a landing line. */
  private rowRects = new Map<string, { left: number; top: number; width: number; depth: number }>();
  /** An own song's edits on this visit (rule 12), for Undo and Redo; null for a bundled song or a lone piece. */
  private history: History<SongState> | null = null;
  /** The own row being moved to a place still to be picked (rule 12, slot 6). */
  private moving: string | null = null;
  /** Where each value of a row on this page is drawn, by row id ('' the song) and field. */
  private valueRects = new Map<string, { x: number; y: number; width: number }>();
  /** What a value being picked would change, drawn over the rows (d286). */
  private shownChange: { destroy(): void }[] = [];
  /** The faint line where a move would put the row (d286), while the pointer rests on the choice. */
  private landing: PixelImage | null = null;
  /** The open title or name field's closer, while one is open. */
  private closeField: (() => void) | null = null;
  /** The own piece the page is placing (rule 17), or null. */
  private placing: string | null = null;
  private perPage = 6;
  /** The item whose page the next drawing opens at (its page is known once the rows are laid out), or null. */
  private pageOfItem: number | null = null;

  protected override keyboardNavigation = true;
  /** A screen of the application layer (d338): its words and icons sharp on the book's picture, the stars and the frame pixel. */
  protected override sharpText = true;

  constructor() {
    super('song');
  }

  init(data: SongData): void {
    this.opened = data;
    this.selected = null;
    this.page = 0;
    this.notice = null;
    this.noticeRow = null;
    this.keysShown = false;
    this.noticeTimer = null;
    this.tickHint = false;
    this.labelMix = null;
    this.folded = startFolded(this.outline()?.rows ?? []);
    const own = 'songId' in data ? contextOf(this).ownSongs.get(data.songId) : undefined;
    this.history = own ? startHistory<SongState>({ song: own, pieces: new Map() }) : null;
    this.moving = null;
    this.shownChange = [];
    this.closeField = null;
    this.landing = null;
    this.placing = own && 'placing' in data ? data.placing ?? null : null;
    if (this.placing !== null) {
      // the page asks where the piece goes, on the whole song's row, until it is placed or kept on its own
      this.notice = t('song.placeHint', { name: this.pieceName(this.placing) });
      this.noticeRow = null;
      return;
    }
    // picking for Kiur what the song asks to learn next is selected (rule 15), so the strip's button learns it at once
    if (data.book) {
      const outline = this.outline(), song = this.song;
      const next = song ? learningOf(contextOf(this), song).next : null;
      const first = outline?.rows.find((row) => rowPlay(row, outline.rows)?.kind === 'piece')?.id ?? null;
      // the whole song's row when the song is what is next; learned already, or only a piece can be picked: its first piece
      this.selected = next?.kind === 'piece' ? next.row : next && data.book.forKiur === 'learn' ? null : first;
      if (outline) this.pageToSelected(outline);
      return;
    }
    // a player's first song page says once what a tick does (rule 10): on the first part's row, beside its box, until a switch is pressed
    const profiles = contextOf(this).profiles;
    const first = 'songId' in data && !profiles.songTickTold ? this.outline()?.rows[0] : undefined;
    if (first) {
      this.notice = t('song.tickHint');
      this.noticeRow = first.id;
      this.tickHint = true;
      void profiles.markSongTickTold();
    }
  }

  protected override back(): void {
    // placing a piece: Back keeps it on its own and returns to the piece maker
    if (this.placing !== null) return startScene(this, 'editor', { id: this.placing });
    if (this.moving !== null) return this.endMove();
    const book = this.opened.book;
    if ('songId' in this.opened) startScene(this, 'songs', book ? { book } : undefined);
    else startScene(this, 'menu', book);
  }

  /**
   * Opened from Kiur's book: what a row does there (ft_1_32 rule 14), a piece's row learning it or taking it in hand, and
   * a group or a phrase nothing (they are not pieces to learn or hold). The whole song's row does what the song asks next
   * (ft_1_36 rule 15): its next piece not learned, then the song as a whole, which is learned but never held. Undefined in
   * the piano's book. `AX-3 provisional:` the book's open-book picture on the buttons.
   */
  private kiurPick(outline: ResolvedSong, row: SongRow | undefined): { piece: string; name: string } | null | undefined {
    const { book } = this.opened;
    if (!book) return undefined;
    if (row) {
      const what = rowPlay(row, outline.rows);
      return what?.kind === 'piece' ? { piece: what.piece, name: row.name } : null;
    }
    const { song } = this;
    if (!song) return null;
    const { next, pieces } = learningOf(contextOf(this), song);
    if (next?.kind === 'piece') return { piece: next.piece, name: outline.rows.find((r) => r.id === next.row)!.name };
    return pieces.length > 0 && book.forKiur === 'learn' ? { piece: songChartId(song.id), name: pieceTitle(song) } : null;
  }

  /** Turns to the page the selected row is on, its groups being open. */
  private pageToSelected(outline: ResolvedSong): void {
    const at = this.selected === null ? 0 : shownRows(outline.rows, this.folded).findIndex((r) => r.row.id === this.selected) + 1;
    this.pageOfItem = Math.max(0, at);
  }

  /** A piece's row picked in Kiur's book: learned (a one-off unless the book holds), or taken as the piece in hand (ft_1_62 rule 8). */
  private pickForKiur(piece: string): void {
    const book = this.opened.book;
    if (!book) return;
    if (book.forKiur === 'hand') {
      const { profiles } = contextOf(this);
      void this.watchSave(`profile:${profiles.profile.id}`, profiles.holdPiece(piece)).then(() => {
        if (this.scene.isActive()) startScene(this, 'pieceMap');
      });
      return;
    }
    // a whole song is learned but never the piece in hand, whose map has stages a song has not
    const holds = book.holds === true && songIdOfChart(piece) === null;
    startScene(this, 'practice', { fromSong: this.opened, chartId: piece, ...learnPick(holds) });
  }

  private get song(): Song | undefined {
    return 'songId' in this.opened ? contextOf(this).songs.find(this.opened.songId) : undefined;
  }

  /** The outline: the song's with the player's switches, or a lone piece's phrases. */
  private outline(): ResolvedSong | null {
    const context = contextOf(this);
    if ('songId' in this.opened) {
      const song = this.song;
      return song ? context.songs.resolved(song) : null;
    }
    const piece = context.pieces.find(this.opened.chartId);
    return piece ? pieceOutline(piece.chart.id, pieceFactsOf(piece.chart)) : null;
  }

  private get off(): readonly string[] {
    return 'songId' in this.opened ? contextOf(this).profiles.songPartsOff(this.opened.songId) : [];
  }

  /**
   * Up and Down walk the rows (turning the page at its end), Right and Left unfold and fold, Space switches, Enter plays,
   * Page Up and Page Down turn the page. The first key only shows the selection. A key that does nothing on the rows (Up on
   * the first, Down on the last, Left or Right on a row that does not fold) goes to the focus ring, which reaches the strip,
   * the pager and the corners; while the ring is shown, the keys are its own until a press on a row, all but Page Up and
   * Page Down, which always turn the page and give the keys back to the rows.
   */
  protected override screenKey(e: KeyboardEvent): boolean {
    const outline = this.outline();
    if (this.undoKey(e) || this.moveKey(e) || this.deleteKey(e)) return true;
    if (!outline || (this.focusedButton && !this.pageKeyTakesBack(e))) return false;
    const ours = ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', ' ', 'Enter', 'PageUp', 'PageDown'];
    if (!ours.includes(e.key)) return false;
    if (!this.keysShown) {
      this.keysShown = true;
      this.redraw();
      return true;
    }
    const at = this.items.findIndex((item) => (item === null ? this.selected === null : item.row.id === this.selected));
    const row = this.selectedRow(outline);
    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowUp':
      case 'PageDown':
      case 'PageUp': {
        const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : e.key === 'PageDown' ? this.perPage : -this.perPage;
        const next = Math.max(0, Math.min(this.items.length - 1, at + step));
        if (next === at) return e.key.startsWith('Page');
        const item = this.items[next]!;
        this.select(item === null ? null : item.row.id, Math.floor(next / this.perPage));
        return true;
      }
      case 'ArrowRight':
      case 'ArrowLeft':
        if (!row || !outline.rows.some((r) => r.parent === row.id)) return false;
        this.fold(row.id, e.key === 'ArrowLeft');
        return true;
      case ' ':
        if (row && !e.repeat) this.toggle(outline, row);
        return true;
      case 'Enter':
        // placing a piece, Enter asks where by the selected row instead of playing it
        if (!e.repeat && (this.placing !== null || this.moving !== null)) this.askPlace();
        else if (!e.repeat) this.play(outline, row);
        return true;
      default:
        return false;
    }
  }

  /** Delete takes the selected row out of an own song; false for any other key, and with no row to take. */
  private deleteKey(e: KeyboardEvent): boolean {
    const song = this.ownSong;
    const node = e.key === 'Delete' && song && this.hasBubbleAt() ? this.selectedNode(song) : undefined;
    if (!song || !node) return false;
    this.remove(song, node);
    return true;
  }

  /** Page Up and Page Down, while the focus ring is shown: it goes, so they turn the page; false for any other key. */
  private pageKeyTakesBack(e: KeyboardEvent): boolean {
    if (e.key !== 'PageUp' && e.key !== 'PageDown') return false;
    this.hideFocus();
    this.keysShown = true;
    return true;
  }

  private selectedRow(outline: ResolvedSong): SongRow | undefined {
    return this.selected === null ? undefined : outline.rows.find((r) => r.id === this.selected);
  }

  private select(id: string | null, page = this.page): void {
    if (id !== this.selected) this.setsOpenFor = null;
    this.selected = id;
    this.keysShown = true;
    this.page = page;
    this.redraw();
  }

  /** A press on a row's name: it is selected; while a piece is being placed, the places by that row open (rule 17). */
  private pressRow(id: string | null): void {
    // a press on a row gives the keys back to the rows (rule 10)
    this.hideFocus();
    this.select(id);
    this.askPlace();
  }

  private askPlace(): void {
    const song = this.ownSong;
    if (!song) return;
    if (this.placing !== null) this.choicesUnderRow(this.placeChoices(song, this.placing, this.selected), 2, VALUE_CELL);
    else if (this.moving !== null && this.selected !== null) this.choicesUnderRow(this.moveHere(song, this.moving, this.selected), 2, VALUE_CELL);
  }

  private fold(id: string, folded: boolean): void {
    if (folded) this.folded.add(id);
    else this.folded.delete(id);
    this.redraw();
  }

  /**
   * A press on a row's switch (rule 5): the last written part on stays on, and says why. A part inside a group that is off
   * is off with it: its box is empty and a press says which group to turn on, keeping the part's own switch as it was.
   */
  private toggle(outline: ResolvedSong, row: SongRow): void {
    if (row.kind === 'phrase' || !('songId' in this.opened) || this.opened.book) return;
    const group = offGroup(outline.rows, row);
    if (group) {
      this.say(t('song.groupOff'), row.id);
      return;
    }
    const step = setPartOn(outline.rows, this.off, row.id, !row.switchOn);
    if (!step.changed) {
      this.say(t('song.lastPart'), row.id);
      return;
    }
    this.saveOff(step.off);
  }

  /** The mixed choice of a label's parts its last presses covered: a third press brings it back. */
  private labelMix: LabelMix | null = null;

  /** A label's switch in the strip (rule 16): every part with that label on or off at once, then a mixed choice as it was. */
  private toggleLabel(outline: ResolvedSong, label: string): void {
    // every part of it inside a group that is off: its switches change nothing to be seen
    const inside = outline.rows.filter((r) => r.labels.includes(label));
    if (inside.every((r) => offGroup(outline.rows, r))) {
      this.sayOnRow(t('song.groupOff'), inside[0]!.id);
      return;
    }
    const step = pressLabel(outline.rows, this.off, label, this.labelMix);
    this.labelMix = step.mix;
    if (step.changed) this.saveOff(step.off);
    // turning off, a part with the label may have been kept on as the last written part: the notice stands on it
    const kept = step.turnedOff ? outline.rows.find((r) => r.labels.includes(label) && !step.off.includes(r.id)) : undefined;
    if (!kept) return;
    this.sayOnRow(t('song.lastPart'), kept.id);
  }

  /** A notice on a row, its page turned to; on the song's own first row while the row is folded away. */
  private sayOnRow(notice: string, id: string): void {
    const at = this.items.findIndex((item) => item?.row.id === id);
    this.page = at >= 0 ? Math.floor(at / this.perPage) : 0;
    this.say(notice, at >= 0 ? id : null);
  }

  private saveOff(off: readonly string[]): void {
    if (!('songId' in this.opened)) return;
    if (this.tickHint) this.notice = null;
    this.tickHint = false;
    void contextOf(this).profiles.setSongPartsOff(this.opened.songId, off).then(() => {
      if (this.scene.isActive()) this.redraw();
    });
    this.redraw();
  }

  private say(notice: string, row: string | null): void {
    this.notice = notice;
    this.tickHint = false;
    this.noticeRow = row;
    this.noticeTimer?.remove();
    this.noticeTimer = this.time.delayedCall(NOTICE_MS, () => {
      this.notice = null;
      this.clearNotice();
    });
    this.redraw();
  }

  /** The page drawn again without its notice, once no choices are open: drawing it again would shut them under the player's hand. */
  private clearNotice(): void {
    if (this.menuOpen) this.noticeTimer = this.time.delayedCall(NOTICE_WAIT_MS, () => this.clearNotice());
    else this.redraw();
  }

  /** Plays the row (rule 6), or the whole song or piece with no row selected. */
  private play(outline: ResolvedSong, row: SongRow | undefined): void {
    const pick = this.kiurPick(outline, row);
    if (pick !== undefined) {
      if (pick) this.pickForKiur(pick.piece);
      return;
    }
    const context = contextOf(this);
    const song = this.song;
    if (!row) {
      if (song) {
        if (context.songs.joinedChart(song)) startScene(this, 'practice', { fromSong: this.opened, chartId: songChartId(song.id) });
      } else if ('chartId' in this.opened) startScene(this, 'practice', { fromSong: this.opened, chartId: this.opened.chartId });
      return;
    }
    const what = rowPlay(row, outline.rows);
    if (!what) return;
    if (what.kind === 'piece') startScene(this, 'practice', { fromSong: this.opened, chartId: what.piece });
    else if (what.kind === 'phrase') startScene(this, 'practice', { fromSong: this.opened, chartId: what.piece, section: { first: what.first, last: what.last } });
    else if (what.kind === 'group' && song) {
      // a group is a section of the whole song: it earns no XP (rule 9)
      const part = context.songs.joinedChart(song)?.parts.find((p) => p.node === what.node);
      if (part) startScene(this, 'practice', { fromSong: this.opened, chartId: songChartId(song.id), section: { first: part.startBar, last: part.endBar } });
    }
  }

  /** The own song being edited (rule 12), or null: a bundled song, and a piece's own parts, are read only. */
  private get ownSong(): Song | null {
    return this.history?.present.song ?? null;
  }

  /** The selected row's node in the own song, or undefined for the whole song. */
  private selectedNode(song: Song): SongNode | undefined {
    return this.selected === null ? undefined : walkSong(song.nodes).find(({ node }) => node.id === this.selected)?.node;
  }

  /** Keep an edit: one step to undo, saved on this device at once, the page drawn again. */
  private commit(next: Song, changed: ReadonlyMap<string, EditorPiece> = new Map()): void {
    if (!this.history) return;
    const { ownPieces } = contextOf(this);
    // the step before knows the changed pieces as they were, so Undo writes them back
    const before = new Map(this.history.present.pieces);
    for (const id of changed.keys()) before.set(id, ownPieces.get(id)!.piece);
    this.history = push(amend(this.history, { ...this.history.present, pieces: before }), { song: next, pieces: new Map([...before, ...changed]) });
    this.keep();
  }

  private keep(): void {
    if (!this.history) return;
    // an open name field belongs to the tree as it was: it goes; so does the first visit's hint, once the song is being written
    this.closeField?.();
    if (this.tickHint) this.notice = null;
    this.tickHint = false;
    this.closeField = null;
    // an edit or Undo while a place is asked for ends the asking, its notice with it
    if (this.moving !== null) this.notice = null;
    this.moving = null;
    const { song, pieces } = this.history.present;
    const { ownPieces, ownSongs, profiles } = contextOf(this);
    void this.watchSave(`song:${song.id}`, ownSongs.save(song), 'pieces.saveFailed');
    for (const [id, piece] of pieces) {
      const record = ownPieces.get(id);
      if (record && record.piece !== piece && JSON.stringify(record.piece) !== JSON.stringify(piece)) void this.watchSave(`piece:${id}`, ownPieces.save(piece, { id, author: record.author }).then((r) => r.ok && r.saved), 'pieces.saveFailed');
    }
    const ids = new Set(walkSong(song.nodes).map(({ node }) => node.id));
    if (this.selected !== null && !ids.has(this.selected)) this.selected = null;
    // the player's switches forget rows that left the song, so a row put back or made again comes back on
    const off = profiles.songPartsOff(song.id);
    if (off.some((id) => !ids.has(id))) void profiles.setSongPartsOff(song.id, off.filter((id) => ids.has(id)));
    this.redraw();
  }

  /** Ctrl+Z undoes an edit of an own song, Ctrl+Y and Ctrl+Shift+Z redo it; false for any other key. */
  private undoKey(e: KeyboardEvent): boolean {
    if (!this.history || !(e.ctrlKey || e.metaKey) || !['z', 'Z', 'y'].includes(e.key)) return false;
    if (e.key === 'y' || e.shiftKey) this.redoEdit();
    else this.undoEdit();
    return true;
  }

  private undoEdit(): void {
    if (!this.history || !canUndo(this.history)) return;
    this.history = undo(this.history);
    this.keep();
  }

  private redoEdit(): void {
    if (!this.history || !canRedo(this.history)) return;
    this.history = redo(this.history);
    this.keep();
  }

  /** The row under a press (art pixels): its id, '' mapped to null for the whole song; undefined over no row. */
  private rowAt(at: { x: number; y: number }): string | null | undefined {
    for (const [id, r] of this.rowRects) {
      if (at.x >= r.left && at.x < r.left + r.width && at.y >= r.top && at.y < r.top + CARD_HEIGHT) return id === '' ? null : id;
    }
    return undefined;
  }

  protected override hasBubbleAt(): boolean {
    return this.history !== null && this.placing === null && this.moving === null;
  }

  /**
   * An own song's editing in the bubble, in fixed slots (rule 12): 0 add, 1 name, 2 tempo, 3 key, 4 meter, 5 write or
   * edit, 6 move, 7 remove. A press on a row selects it first; on empty paper the whole
   * song is selected, so Add puts a part at the end. A bundled song has no bubble. An option's choices open in a row under
   * the selected row, never over other rows' names.
   */
  protected override bubbleOptions(at: { x: number; y: number } | null): (ToolbarItem | null)[] | null {
    const song = this.ownSong;
    if (!song || !this.hasBubbleAt()) return null;
    if (at) {
      const hit = this.rowAt(at);
      const id = hit === undefined ? null : hit;
      if (id !== this.selected) {
        this.selected = id;
        this.redraw();
      }
    }
    const node = this.selectedNode(song);
    const moves = node ? this.moveChoices(song, node) : [];
    const value = (key: StringKey, icon: ToolbarItem['icon'], field: keyof SongValues): ToolbarItem => ({
      label: t(key), ...(icon ? { icon } : {}), disabled: !this.setsValue(node, field), onClick: () => this.askValue(field),
    });
    return [
      { label: t('song.add'), icon: TOOL_ICONS.add, onClick: () => this.choicesUnderRow(this.addChoices(song, node), 2, VALUE_CELL) },
      { label: t('song.rename'), icon: TOOL_ICONS.rename, onClick: () => this.rename(song, node) },
      value('song.tempoOption', TOOL_ICONS.tempo, 'bpm'),
      value('song.keyOption', TOOL_ICONS.circle, 'key'),
      value('song.meterOption', TOOL_ICONS.meter, 'meter'),
      this.writeOption(song, node),
      { label: t('song.move'), icon: TOOL_ICONS.move, disabled: moves.every((m) => m.disabled), onClick: () => this.choicesUnderRow(moves, 2, VALUE_CELL) },
      { label: t('song.remove'), icon: TOOL_ICONS.trash, disabled: !node, onClick: () => node && this.remove(song, node) },
    ];
  }

  /** An option's choices in a row (or a few) under the selected row (rule 12), `columns` wide at most. */
  private choicesUnderRow(items: MenuItem[], columns = 2, cell = CHOICE_CELL, shows?: (open: boolean) => void): void {
    const r = this.rowRects.get(this.selected ?? '');
    if (!r) return;
    this.openMenu({ rect: { x: r.left, y: r.top, width: r.width, height: CARD_HEIGHT - 4 } }, items, { cell, columns: Math.min(columns, items.length), open: 'below', tapShows: true, ...(shows ? { shows } : {}) });
  }

  /** The meter a node takes (its own or its parent's), or the song's for the whole song. */
  private meterOf(song: Song, node: SongNode | undefined): SongMeter {
    const row = node ? contextOf(this).songs.resolved(song).rows.find((r) => r.id === node.id) : undefined;
    return row?.meter.value ?? song.meter;
  }

  /**
   * Whether a row sets a value (rule 12): the song and a group and a blank all three; the player's own piece its tempo and
   * key, written in the piece itself (its meter is never rewritten, rule 4); a link none, as it plays its piece as it is.
   */
  private setsValue(node: SongNode | undefined, field: keyof SongValues): boolean {
    if (node?.kind === 'piece') return field !== 'meter' && contextOf(this).ownPieces.get(node.piece) !== null;
    return node?.kind !== 'link';
  }

  /** The choices of a value of the selected row (slots 2 to 4, or a press on the value, rule 10). */
  private askValue(field: keyof SongValues): void {
    const song = this.ownSong;
    if (!song) return;
    const node = this.selectedNode(song);
    if (field === 'key') this.askKey(song, node);
    else if (field === 'bpm') {
      const tempos = this.valueChoices(song, node, 'bpm', TEMPOS, (v) => tempoText(v, this.meterOf(song, node)));
      if (node) this.choicesUnderRow(tempos, 2, VALUE_CELL);
      else this.choicesUnderRow(tempos, 3, CHOICE_CELL);
    } else {
      const meters = this.valueChoices(song, node, 'meter', METERS, meterName);
      if (!node) this.choicesUnderRow(meters, 3, CHOICE_CELL);
      else this.choicesUnderRow(node.kind === 'blank' ? [...meters, ...this.barChoices(song, node.id, node.bars)] : meters, 2, VALUE_CELL);
    }
  }

  /** How long a blank is planned to be, with its meter's choices or on a press on its bars. */
  private barChoices(song: Song, id: string, bars: number): MenuItem[] {
    const offered = BLANK_BARS.includes(bars) ? BLANK_BARS : [...BLANK_BARS, bars].sort((a, b) => a - b);
    return offered.map((n) => ({ label: t('song.blankBars', { bars: n }), active: n === bars, preview: (on) => this.showBars(on ? { id, by: n - bars } : null), onPick: () => n !== bars && this.commit(setBlankBars(song, id, n)) }));
  }

  /** The bars a blank and the whole song would have with the blank `by` bars longer, drawn over those they have now; null takes them away. */
  private showBars(change: { id: string; by: number } | null): void {
    this.showChange(null);
    const outline = this.outline();
    const row = change && outline?.rows.find((r) => r.id === change.id);
    if (!row || !outline) return;
    this.showValue(':bars', t('song.barRange', { first: 1, last: outline.bars + change.by }));
    this.showValue(`${row.id}:bars`, t('song.barRange', { first: row.startBar, last: row.endBar + change.by }));
  }

  /** Draws `value` in red on a pale ground over the value that stands there now (`valueRects`); nothing when it is not on this page. */
  private showValue(key: string, value: string): void {
    const at = this.valueRects.get(key);
    if (!at) return;
    const text = this.sceneText(at.x + 2, at.y, value, { color: C.redDark }).setName('changePreview');
    // a little smaller rather than over the next value
    const scale = Math.max(PREVIEW_MIN, Math.min(1, (at.width + VALUE_GAP - 3) / text.width));
    const width = Math.ceil(Math.max(at.width, text.width * scale + 4));
    text.setScale(scale).setY(at.y + ((1 - scale) * CAP_HEIGHT) / 2);
    const ground = createBitmap(width, 11);
    ground.pixels.fill(C.cream);
    const patch = new PixelImage(this, at.x, at.y - 2, ground);
    this.root.add([patch, text]);
    this.shownChange.push(patch, text);
  }

  /** A row (the song itself with no node) with a value set, and the own pieces that change with it (rule 4). */
  private changeOf<F extends keyof SongValues>(song: Song, node: SongNode | undefined, field: F, value: SongValues[F] | undefined): SongChange {
    const { ownPieces, songs } = contextOf(this);
    return changeValue(song, songs.resolved(song).rows, node?.id ?? null, field, value, (id) => ownPieces.get(id)?.piece);
  }

  /**
   * The tempos or meters of a row (rule 12): Follow the song (the group, inside one) first, then the values, the one in use
   * lit. Each shows on the rows it would change while the pointer rests on it (d286). A value equal to the one the row would
   * follow makes it follow, so a row never sets its parent's value again. With no row the song's own default is set.
   */
  private valueChoices<F extends 'bpm' | 'meter'>(song: Song, node: SongNode | undefined, field: F, offered: readonly SongValues[F][], name: (v: SongValues[F]) => string): MenuItem[] {
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    const row = node ? contextOf(this).songs.resolved(song).rows.find((r) => r.id === node.id) : undefined;
    const current = (row ? row[field] : { value: song[field], own: true, parent: song[field] }) as RowValue<SongValues[F]>;
    const choice = (label: string, active: boolean, value: SongValues[F] | undefined): MenuItem => ({
      label, active,
      preview: (on) => this.showChange(on ? { song, id: node?.id ?? null, field, text: name(value ?? current.parent) } : null),
      onPick: () => {
        const { song: next, pieces } = this.changeOf(song, node, field, value);
        if (pieces.size > 0 || !same(next, song)) this.commit(next, pieces);
      },
    });
    const values = offered.some((v) => same(v, current.value)) ? offered : [current.value, ...offered];
    const follow = node ? [choice(t(row?.parent ? 'song.followGroup' : 'song.follow'), !current.own, undefined)] : [];
    return [...follow, ...values.map((v) => choice(name(v), current.own && same(v, current.value), v))];
  }

  /** Slot 3: the key from the circle of fifths (rule 12); a row with a key of its own may follow the song again first. */
  private askKey(song: Song, node: SongNode | undefined): void {
    const row = node ? contextOf(this).songs.resolved(song).rows.find((r) => r.id === node.id) : undefined;
    const now = row?.key.value ?? song.key;
    const circle = () => void openOverlay(this, 'circle', { key: now, choose: true }).then((key) => {
      if (key === 'closed' || key === CANCELLED) this.redraw();
      else if (key.fifths !== now.fifths || key.mode !== now.mode) this.askApply(song, node, { fifths: key.fifths, mode: key.mode });
    });
    if (!row?.key.own) return circle();
    this.choicesUnderRow([
      { label: t(row.parent ? 'song.followGroup' : 'song.follow'), preview: (on) => this.showChange(on ? { song, id: row.id, field: 'key', text: keyName(row.key.parent) } : null), onPick: () => this.askApply(song, node, undefined) },
      { label: t('song.keyOption'), onPick: circle },
    ], 2, VALUE_CELL);
  }

  /**
   * A new key before it is taken (rule 4): every row that would change shows it, the first bar of the first piece that moves
   * is drawn in it on a slip, and Apply names how many pieces it moves. A key that no written piece follows is taken at
   * once; one that puts a note off the keyboard is refused, naming the piece and the bar.
   */
  private askApply(song: Song, node: SongNode | undefined, key: SongValues['key'] | undefined): void {
    const change = this.changeOf(song, node, 'key', key);
    const [refused] = change.refused;
    if (refused) return this.say(t('song.keyRefused', { name: refused.name, bar: refused.bar }), this.selected);
    if (change.pieces.size === 0) return this.commit(change.song);
    const row = node ? contextOf(this).songs.resolved(song).rows.find((r) => r.id === node.id) : undefined;
    const text = keyName(key ?? row?.key.parent ?? song.key);
    this.redraw();
    this.choicesUnderRow([
      { label: t('song.apply', { count: change.pieces.size }), onPick: () => this.commit(change.song, change.pieces) },
      { label: t('song.applyNot'), onPick: () => undefined },
    ], 2, VALUE_CELL, (open) => this.showChange(open ? { song, id: node?.id ?? null, field: 'key', text, piece: [...change.pieces][0]! } : null));
  }

  /** Draws a value on each row that would take it, over the one it has now, and a moved piece's first bar on a slip; null takes them away. */
  private showChange(change: { song: Song; id: string | null; field: keyof SongValues; text: string; piece?: readonly [string, EditorPiece] } | null): void {
    this.shownChange.forEach((o) => o.destroy());
    this.shownChange = [];
    if (!change) return;
    const { id, field, song } = change;
    const rows = followers(contextOf(this).songs.resolved(song).rows, id, field).map((r) => r.id);
    for (const row of id === null ? ['', ...rows] : rows) this.showValue(`${row}:${field}`, change.text);
    if (change.piece) this.showFirstBar(...change.piece);
  }

  /** The first bar of a piece, on a slip at the foot of the page the selected row is not on. */
  private showFirstBar(id: string, piece: EditorPiece): void {
    const chart = compileOwn(piece, { id, author: '' }).chart;
    const row = this.rowRects.get(this.selected ?? '');
    if (!chart || !row) return;
    const { scale, width } = this.px;
    const x = width - row.left - row.width;
    const y = this.mainRows - BAR_SLIP - 4;
    const slip = new PixelImage(this, x, y, panelBitmap(row.width, BAR_SLIP, 'bubble')).setName('barSlip');
    this.root.add(slip);
    const inset = 4;
    const layout = layoutStaff(sliceChart(chart, 0, 0), { viewport: { width: (row.width - 2 * inset) * scale, height: (BAR_SLIP - 2 * inset) * scale }, ...staffSpaceLimits(this.scale.zoom), minStaffSpace: 1, barsPerLine: 1 });
    const view = new StaffView(this, layout, undefined, undefined, { x: this.root.x + (x + inset) * scale, y: this.root.y + (y + inset) * scale });
    this.shownChange.push(slip, view);
  }

  /**
   * Slot 5 (rules 11 and 12): Write a blank, or Edit an own piece, in the piece maker; Back there returns to this page.
   * Shown and greyed on any other row and on the whole song.
   */
  private writeOption(song: Song, node: SongNode | undefined): ToolbarItem {
    if (node?.kind === 'piece' && contextOf(this).ownPieces.get(node.piece)) {
      const piece = node.piece;
      return { label: t('song.edit'), icon: TOOL_ICONS.write, onClick: () => startScene(this, 'editor', { id: piece, song: { songId: song.id, nodeId: node.id } }) };
    }
    const blank = node?.kind === 'blank' ? node : undefined;
    return { label: t('song.write'), icon: TOOL_ICONS.write, disabled: !blank, onClick: () => blank && this.write(song, blank.id) };
  }

  /** The piece maker writes the blank (rule 11): a new piece of its bars in the values it takes. */
  private write(song: Song, nodeId: string): void {
    startScene(this, 'editor', { song: { songId: song.id, nodeId } });
  }

  /**
   * Slot 0's choices: a new part or group after the selected row (at the end with none), and into a selected group; on a
   * group the part after it and the part inside it are named apart, and a row inside a group may add a part after its
   * group, beside it (ft_1_36.AC23).
   */
  private addChoices(song: Song, node: SongNode | undefined): MenuItem[] {
    const place = node ? { after: node.id } : ('end' as const);
    const rows = contextOf(this).songs.resolved(song).rows;
    const parent = node ? rows.find((r) => r.id === node.id)?.parent ?? null : null;
    const parentRow = parent === null ? undefined : rows.find((r) => r.id === parent && r.kind === 'group');
    const blank = (): SongNode => {
      const name = freeNodeName(song, (n) => t('song.newPart', { n }));
      return { kind: 'blank', id: freeNodeId(song, name), name, bars: NEW_BLANK_BARS };
    };
    const group = (): SongNode => {
      const name = freeNodeName(song, (n) => t('song.newGroup', { n }));
      return { kind: 'group', id: freeNodeId(song, name), name, nodes: [blank()] };
    };
    // each choice shows where the new row will stand while the pointer rests on it (d286)
    const choice = (label: string, at: Place, make: () => SongNode): MenuItem => this.addAt(song, label, at, make());
    return [
      choice(t(node?.kind === 'group' ? 'song.addAfter' : 'song.addPart'), place, blank),
      choice(t('song.addGroup'), place, group),
      ...(node?.kind === 'group' ? [choice(t('song.addInside'), { inside: node.id }, blank)] : []),
      ...(parentRow ? [choice(clipToWidth(t('song.addAfterGroup', { name: parentRow.name }), VALUE_CELL.w - 8, fits), { after: parentRow.id }, blank)] : []),
      // a new piece is written in the piece maker in the values it takes here, and added here when saved (rule 17)
      { label: t('song.addPiece'), onPick: () => startScene(this, 'editor', { song: { songId: song.id, at: place } }) },
      { label: t('song.addOwn'), onPick: () => this.choicesUnderRow(this.ownPieceChoices(song, place), 2, VALUE_CELL) },
      { label: t('song.addLink'), disabled: this.linkChoices(song, place).length === 0, onPick: () => this.choicesUnderRow(this.linkChoices(song, place), 2, VALUE_CELL) },
    ];
  }

  /** A row added at `place`, shown where it lands while the pointer rests on it (d286), selected once picked. */
  private addAt(song: Song, label: string, place: Place, made: SongNode): MenuItem {
    const next = addNode(song, place, made);
    // a group past the fourth level is not offered (rule 1): greyed, as an option that cannot apply there
    if (!canAdd(song, place, made)) return { label, disabled: true, onPick: () => undefined };
    return {
      label,
      preview: (on) => this.showLanding(on ? next : null, made.id),
      onPick: () => {
        this.selected = made.id;
        this.commit(next);
      },
    };
  }

  /**
   * Slot 0's own pieces (rule 18): each own piece that stands on its own (in no song), by title, a few at a time with < and
   * > to the others. A piece in a song leaves the piece book's list (rule 13).
   */
  private ownPieceChoices(song: Song, place: Place, page = 0): MenuItem[] {
    const { ownPieces, songs } = contextOf(this);
    const inSongs = songs.pieceIds();
    const all = ownPieces.list().filter((r) => !inSongs.has(r.id));
    const pages = Math.ceil(all.length / OWN_PIECES_SHOWN);
    const free = all.slice(page * OWN_PIECES_SHOWN, (page + 1) * OWN_PIECES_SHOWN);
    const turn = (to: number): MenuItem => ({
      label: to < page ? '<' : '>', tooltip: t(to < page ? 'editor.pagePrevious' : 'editor.pageNext'), disabled: to < 0 || to >= pages,
      onPick: () => this.choicesUnderRow(this.ownPieceChoices(song, place, to), 2, VALUE_CELL),
    });
    if (free.length === 0) return [{ label: t('song.noOwnPieces'), disabled: true, onPick: () => undefined }];
    // a title is shown as written, never in the small capitals of the game's own words
    const titled = free.map((r): MenuItem => {
      const label = clipToWidth(r.piece.title, VALUE_CELL.w - 8, fits);
      return { ...this.addAt(song, label, place, { kind: 'piece', id: freeNodeId(song, r.piece.title), piece: r.id }), keepCase: true, ...(label !== r.piece.title ? { tooltip: r.piece.title } : {}) };
    });
    return pages > 1 ? [...titled, turn(page - 1), turn(page + 1)] : titled;
  }

  /** Slot 0's links (rule 1): each piece row before the place, played again here. */
  private linkChoices(song: Song, place: Place): MenuItem[] {
    return linkTargets(contextOf(this).songs.resolved(song).rows, place).map((r) => ({ ...this.addAt(song, r.name, place, { kind: 'link', id: freeNodeId(song, `${r.id}-again`), to: r.id }), keepCase: true }));
  }

  /**
   * Where the piece being placed goes (rule 17), under the row pressed: after it, inside it (a group), or in a new group
   * after it; under the whole song's row, at the end or in a new group there. Picked, the piece is in the song and the
   * piece maker opens it again, so Back there returns to this page.
   */
  private placeChoices(song: Song, pieceId: string, id: string | null): MenuItem[] {
    const node = id === null ? undefined : walkSong(song.nodes).find(({ node: n }) => n.id === id)?.node;
    if (id !== null && !node) return [];
    const name = this.pieceName(pieceId);
    const piece: SongNode = { kind: 'piece', id: freeNodeId(song, name), piece: pieceId };
    const groupName = freeNodeName(song, (n) => t('song.newGroup', { n }));
    const group: SongNode = { kind: 'group', id: freeNodeId(addNode(song, 'end', piece), groupName), name: groupName, nodes: [piece] };
    const place: Place = node ? { after: node.id } : 'end';
    const choice = (label: string, at: Place, made: SongNode): MenuItem => {
      const next = addNode(song, at, made);
      if (!canAdd(song, at, made)) return { label, disabled: true, onPick: () => undefined };
      return {
        label,
        preview: (on) => this.showLanding(on ? next : null, made.id),
        onPick: () => {
          this.commit(next);
          startScene(this, 'editor', { id: pieceId, song: { songId: song.id, nodeId: piece.id } });
        },
      };
    };
    return [
      choice(t(node ? 'song.placeAfter' : 'song.placeEnd'), place, piece),
      ...(node?.kind === 'group' ? [choice(t('song.placeInside'), { inside: node.id }, piece)] : []),
      choice(t('song.placeGroup'), place, group),
    ];
  }

  /** An own piece's title. */
  private pieceName(pieceId: string): string {
    return contextOf(this).ownPieces.get(pieceId)?.piece.title ?? pieceId;
  }

  /** Slot 6's choices: each move, shown as a faint line where the row would land while the pointer rests on it (d286). */
  private moveChoices(song: Song, node: SongNode): MenuItem[] {
    const kinds: { kind: MoveKind; key: StringKey }[] = [
      { kind: 'up', key: 'song.moveUp' }, { kind: 'down', key: 'song.moveDown' }, { kind: 'into', key: 'song.moveInto' }, { kind: 'out', key: 'song.moveOut' },
    ];
    const steps = kinds.map(({ kind, key }) => this.moved(t(key), moveNode(song, node.id, kind), node.id));
    // to anywhere else: the page then asks by which row (AX-3 provisional: in place of dragging the row by its picture)
    return [...steps, { label: t('song.moveElsewhere'), disabled: !walkSong(song.nodes).some(({ node: by }) => moveTo(song, node.id, { after: by.id }) ?? (by.kind === 'group' && moveTo(song, node.id, { inside: by.id }))), onPick: () => {
      this.moving = node.id;
      // it stands until a place is picked: an earlier notice's end does not take it away
      this.noticeTimer?.remove();
      this.notice = t('song.placeHint', { name: this.selectedRowName() });
      this.noticeRow = null;
      this.redraw();
    } }];
  }

  /** A choice that leaves the song as `moved`, the row's landing line shown first; greyed when there is no such move. */
  private moved(label: string, moved: Song | null, id: string): MenuItem {
    return { label, disabled: moved === null, preview: (on) => this.showLanding(on && moved ? moved : null, id), onPick: () => moved && this.moveIn(moved, id) };
  }

  private moveIn(moved: Song, id: string): void {
    this.selected = id;
    this.commit(moved);
  }

  /** Where the row being moved goes by the row pressed: after it, or inside it when it is a group. */
  private moveHere(song: Song, id: string, by: string): MenuItem[] {
    const group = walkSong(song.nodes).find(({ node }) => node.id === by)?.node.kind === 'group';
    return [
      this.moved(t('song.placeAfter'), moveTo(song, id, { after: by }), id),
      ...(group ? [this.moved(t('song.placeInside'), moveTo(song, id, { inside: by }), id)] : []),
    ];
  }

  /** The move given up: the row stays where it is. */
  private endMove(): void {
    this.selected = this.moving;
    this.moving = null;
    this.notice = null;
    this.redraw();
  }

  /** Alt with an arrow moves the selected row of an own song: up, down, into the group above (Right) and out of its group (Left). */
  private moveKey(e: KeyboardEvent): boolean {
    const song = this.ownSong;
    const kind = ({ ArrowUp: 'up', ArrowDown: 'down', ArrowRight: 'into', ArrowLeft: 'out' } as const)[e.key];
    if (!e.altKey || !kind || !song || !this.hasBubbleAt()) return false;
    const moved = this.selected === null ? null : moveNode(song, this.selected, kind);
    if (moved) this.moveIn(moved, this.selected!);
    return true;
  }

  /**
   * The faint line where a moved row lands: under the row it will follow in the moved song (the whole song's row when it
   * goes first), set in to its new depth. Nothing when that row is not on this page.
   */
  private showLanding(moved: Song | null, id: string): void {
    this.landing?.destroy();
    this.landing = null;
    if (!moved) return;
    const rows = shownRows(contextOf(this).songs.resolved(moved).rows, this.folded).map((r) => r.row);
    const at = rows.findIndex((r) => r.id === id);
    if (at < 0) return;
    // the row it follows: the nearest one above it that is not inside it
    const inside = new Set([id]);
    for (const r of rows) if (r.parent !== null && inside.has(r.parent)) inside.add(r.id);
    const before = rows.slice(0, at).reverse().find((r) => !inside.has(r.id));
    const anchor = this.rowRects.get(before?.id ?? '');
    if (!anchor) return;
    const depth = rows[at]!.depth;
    const x = anchor.left + 2 + depth * INDENT;
    const line = createBitmap(Math.max(4, anchor.left + anchor.width - 4 - x), 2);
    line.pixels.fill(C.redDark);
    this.landing = new PixelImage(this, x, anchor.top + CARD_HEIGHT - 4, line).setName('landingLine').setAlpha(0.7);
    this.root.add(this.landing);
  }

  /** Slot 1: a field over the row's name (the song's title with no row selected); Enter keeps it, Esc does not. */
  private rename(song: Song, node: SongNode | undefined): void {
    const rect = this.rowRects.get(node?.id ?? '');
    if (!rect) return;
    this.closeField?.();
    const current = node ? ('name' in node && node.name ? node.name : this.selectedRowName()) : pieceTitle(song);
    this.closeField = openTextField(
      { scene: this, root: this.root, scale: this.px.scale, x: rect.left + 2, y: rect.top + 1, w: rect.width - SMALL - 6, h: CARD_HEIGHT / 2 - 2 },
      {
        value: current, label: t(node ? 'song.partName' : 'song.titleLabel'), maxLength: 60,
        onDone: (value) => {
          this.closeField = null;
          const now = this.ownSong;
          if (!now || value === '' || value === current) return;
          this.commit(node ? renameNode(now, node.id, value) : retitle(now, value));
        },
        onCancel: () => {
          this.closeField = null;
        },
      },
    );
  }

  private selectedRowName(): string {
    const outline = this.outline();
    return (outline && this.selectedRow(outline)?.name) ?? '';
  }

  /** Slot 7: the row leaves the song at once (no question: Undo is in the strip), and the page says so (rule 12). */
  private remove(song: Song, node: SongNode): void {
    const next = removeNode(song, node.id);
    const name = 'name' in node && node.name ? node.name : this.selectedRowName();
    if (!next) {
      this.say(t('song.lastRow'), null);
      return;
    }
    this.commit(next);
    // the part removed may have been the last written one on: then the first written part left is turned on (rule 5)
    const off = keepOnePartOn(contextOf(this).songs.resolved(next).rows, this.off);
    if (off.length !== this.off.length) this.saveOff(off);
    this.say(t('song.removed', { name }), null);
  }

  /** The labels of the song's parts, in the order of the ready-made list first: a switch each in the strip (rule 16). */
  private labels(outline: ResolvedSong): string[] {
    const words = [...new Set(outline.rows.flatMap((r) => r.labels))];
    return words;
  }

  protected override bandActions(): ToolbarItem[] {
    const outline = this.outline();
    if (!outline) return [];
    if (this.placing !== null) return [{ label: t('song.placeCancel'), main: true, onClick: () => this.back() }];
    if (this.moving !== null) return [{ label: t('song.moveCancel'), main: true, onClick: () => this.back() }];
    const row = this.selectedRow(outline);
    const pick = this.kiurPick(outline, row);
    const name = clipToWidth(pick ? pick.name : row ? row.name : (this.song ? pieceTitle(this.song) : outline.title), STRIP_NAME, fits);
    const playable = pick !== undefined ? pick !== null : row ? rowPlay(row, outline.rows) !== null : true;
    const labels = 'songId' in this.opened && !this.opened.book ? this.labels(outline) : [];
    const history = this.history;
    const edits: ToolbarItem[] = history
      ? [
        { label: t('editor.undo'), icon: TOOL_ICONS.undo, disabled: !canUndo(history), onClick: () => this.undoEdit() },
        { label: t('editor.redo'), icon: TOOL_ICONS.redo, disabled: !canRedo(history), onClick: () => this.redoEdit() },
        { label: t('song.export'), icon: TOOL_ICONS.exportFile, onClick: () => this.say(t('editor.exported', { file: saveSongFile(contextOf(this), history.present.song) }), null) },
      ]
      : [];
    return [
      ...edits,
      ...labels.map((label): ToolbarItem => {
        // of several parts how many are in the song, always, so a mixed choice never looks like all off and the strip never moves
        const { on, of } = labelCount(outline.rows, this.off, label);
        return { label: of > 1 ? `${labelText(label)} ${t('song.count', { done: on, of })}` : labelText(label), active: on === of, onClick: () => this.toggleLabel(outline, label) };
      }),
      // named, never the picture alone: the strip draws an item with a picture as the picture only (rule 10)
      { label: t(this.pickKey(), { name }), main: true, disabled: !playable, onClick: () => this.play(outline, row) },
    ];
  }

  protected draw(): void {
    const { width, height } = this.px;
    const outline = this.outline();
    this.sky();
    // the book runs on under the band, its foot out of sight (as the settings' book): its pages reach the band, so a page
    // holds as many rows as the piece book's
    const bookTop = LIST_TOP - 2;
    const book = { x: BOOK_SIDE, y: bookTop, w: width - 2 * BOOK_SIDE, h: Math.max(height - LIST_TOP + 1, this.mainRows - 1 + BOOK_PAGE.foot - bookTop) };
    this.openBook(book);
    this.inkWriting = true;
    if (!outline) return;
    const rowHeight = this.bandShown ? BAND_CARD_ROW : CARD_HEIGHT;
    const grid = cardGrid({ width, ...this.bookGrid(book), rowHeight, rowGap: CARD_GAP });
    this.items = [null, ...shownRows(outline.rows, this.folded)];
    this.rowRects.clear();
    this.valueRects.clear();
    this.shownChange = [];
    this.landing = null;
    // as many rows a page as the piece book shows, so the two read alike
    if (this.pageOfItem !== null) this.page = Math.floor(this.pageOfItem / grid.perPage);
    this.pageOfItem = null;
    const slice = pageOf(this.items.length, this.page, { singlePageMax: grid.perPage, perPage: grid.perPage });
    this.page = slice.page;
    this.perPage = grid.perPage;
    this.items.slice(slice.first, slice.first + slice.count).forEach((item, i) => {
      const { x, y } = rectCentre(grid.pageCell(i, this.perPage));
      const rowWidth = grid.cardWidth - 2 * ROW_INSET;
      const left = x - rowWidth / 2;
      const top = y - rowHeight / 2;
      this.rowRects.set(item === null ? '' : item.row.id, { left, top, width: rowWidth, depth: item === null ? -1 : item.row.depth });
      if (item === null) this.wholeRow(outline, left, top, rowWidth);
      else this.nodeRow(outline, item, left, top, rowWidth);
    });
    // the open workset choices last, over the row's second line they hang across (ft_1_65 rule 6)
    for (const draw of this.drawnLast.splice(0)) draw();
    // the piece book's pager: its page numbers and turned-up corners (rule 10)
    if (slice.paged) {
      this.bookPager(slice, book, (page) => {
        this.page = page;
        this.redraw();
      });
    }
  }

  /** The first row: the whole song (or piece), its bars, tempo, key and meter, its best stars and its play button. */
  private wholeRow(outline: ResolvedSong, left: number, top: number, width: number): void {
    const { profiles } = contextOf(this);
    const song = this.song;
    const piece = 'chartId' in this.opened ? contextOf(this).pieces.find(this.opened.chartId) : undefined;
    const title = song ? pieceTitle(song) : piece ? pieceTitle(piece.chart) : outline.title;
    this.lit(left, top, width, this.selected === null);
    const chartId = song ? songChartId(song.id) : 'chartId' in this.opened ? this.opened.chartId : '';
    const end = SMALL + GAP + this.clefRoom;
    const shown = plateLabel(title, width - end - 14, 1, fits).text;
    // not chosen, the row has no button and is pressed up to its end
    const pressed = this.selected === null ? width - end : width;
    const name = this.button({
      x: left + pressed / 2, y: top + CARD_HEIGHT / 4, width: pressed, height: CARD_HEIGHT / 2, look: 'ink', align: 'left',
      label: shown, labelWidth: width - end - 10, ...wholeIfCut(shown, title), onClick: () => this.pressRow(null),
    });
    name.setActive(this.selected === null);
    // picking for Kiur the button learns what the song asks next (rule 15), and there is none when that is nothing
    const pick = this.kiurPick(outline, undefined);
    // only the chosen row has its button (rule 6)
    if (pick !== null && this.selected === null) this.playButton(left + width - SMALL / 2 - 2, top + CARD_HEIGHT / 4, t(this.pickKey(), { name: pick?.name ?? title }), true, () => this.play(outline, undefined));
    const whole = this.opened.book && song ? contextOf(this).songs.joinedChart(song)?.chart : undefined;
    if (whole) this.clefSign(whole, left + width - 2 - SMALL - GAP, top + CARD_HEIGHT / 4);
    const line = top + 19;
    if (this.notice && this.noticeRow === null) {
      // written smaller where the sentence is longer than the row
      const fit = plateLabel(this.notice, width - 10, 1, fits);
      this.root.add(this.sceneText(left + 6, line, fit.text, { color: C.redDark }).setScale(fit.scale).setName('songNotice'));
      return;
    }
    let x = left + 6;
    const barsEnd = this.text(x, line, t('song.barRange', { first: 1, last: outline.bars }), C.umberDark);
    this.valueRects.set(':bars', { x, y: line, width: barsEnd - x });
    x = barsEnd + 5;
    // in Kiur's book how far the learning is, in place of the stars of playing it
    if (this.opened.book && song) {
      this.learnedSoFar(song, left + width - 2, line);
      return;
    }
    // the tempo, key and meter as far as they fit before the stars
    const starsLeft = left + width - 2 - STARS;
    const words = [tempoText(outline.values.bpm, outline.values.meter), keyName(outline.values.key), meterName(outline.values.meter)];
    // whole words only: the meter, then the key, give way before the stars rather than end in a cut
    while (words.length > 1 && fits(words.join(' ')) > starsLeft - 4 - x) words.pop();
    words.forEach((word, i) => {
      const end = this.text(x, line, word, C.umberDark);
      this.valueZone(null, FIELDS[i]!, x, line, end);
      x = end + VALUE_GAP;
    });
    const stars = pixelStars(this, this.root, starsLeft, line, profiles.recordFor(chartId)?.bestGrade ?? 0, { gap: 1, ink: true });
    // the stars are for every written part (rule 9): with one off a play does not change them, so they are as pale as the part, and say why when pressed
    if (!song || !outline.rows.some((r) => (r.kind === 'piece' || r.kind === 'link') && r.written && !r.on)) return;
    const box = { x: starsLeft - 1, y: line - 2, w: STARS + 2, h: STAR_FULL.height + 4 };
    const why = this.button({
      ...rectCentre(box), width: box.w, height: box.h, look: 'ink', label: t('song.starsWait'), tooltip: t('song.starsWait'), iconOnly: true, picture: createBitmap(box.w, box.h),
      onClick: () => this.say(t('song.starsWait'), null),
    });
    why.attach(...stars.map((s) => s.setAlpha(OFF_FADE).setName('starsWait')));
  }

  /** The room a row's clef takes before its button in Kiur's book; none in the piano's. */
  private get clefRoom(): number {
    return this.opened.book ? clefPrize(null).width + 2 * GAP + 1 : 0;
  }

  /** The clef of learning `chart` (ft_1_32.AC21), its right edge at `right`, as on a piece's card: in its medal, or an empty outline. */
  private clefSign(chart: Chart, right: number, mid: number): PixelImage {
    const medal = clefOf(contextOf(this), chart);
    const clef = clefPrize(medal);
    const sign = new PixelImage(this, right - clef.width - GAP, Math.round(mid - clef.height / 2), clef).setName(`clefPrize:${medal ?? 'empty'}`);
    this.root.add(sign);
    return sign;
  }

  /**
   * The pieces learned of those to learn ("3/11"); once they all are, beside it, the plays the whole song is learned by, a
   * triangle each: dark when it counted, pale while still to play.
   */
  private learnedSoFar(song: Song, right: number, line: number): void {
    const context = contextOf(this);
    const { learned, pieces, next } = learningOf(context, song);
    const whole = next?.kind === 'whole' ? context.songs.joinedChart(song)?.chart : undefined;
    let end = right;
    if (whole) {
      const { done, of } = wholePlays(context, whole);
      for (let i = of - 1; i >= 0; i--) {
        const mark = tinted(TOOL_ICONS.play, i < done ? C.umberDeep : C.umberLight);
        end -= mark.width + 1;
        this.root.add(new PixelImage(this, end, Math.round(line + CAP_HEIGHT / 2 - mark.height / 2), mark).setName(i < done ? 'songPlay:done' : 'songPlay:left'));
      }
      end -= GAP + 1;
    }
    const icon = clefPrize('gold');
    const text = this.sceneText(0, line, t('song.count', { done: learned, of: pieces.length }), { color: C.umberDark }).setName('songLearned');
    text.setX(end - text.width);
    this.root.add(text);
    this.root.add(new PixelImage(this, Math.floor(end - text.width - icon.width - 3), Math.round(line + CAP_HEIGHT / 2 - icon.height / 2), icon));
  }

  /** A notice on a row, from under its switch so a whole sentence fits the row. */
  private rowNotice(notice: string, line: number, left: number, width: number): void {
    // the sharp letters are wider than the pixel font's: the sentence is shrunk before it is cut (d338)
    const fit = plateLabel(notice, width - 2, 1, fits);
    this.root.add(this.sceneText(left + 2, line + ((1 - fit.scale) * CAP_HEIGHT) / 2, fit.text, { color: this.tickHint ? C.umberDark : C.redDark }).setScale(fit.scale).setName('songNotice'));
  }

  /** One row of the outline (rule 10). */
  private nodeRow(outline: ResolvedSong, item: ShownRow, left: number, top: number, width: number): void {
    const { row } = item;
    // picking for Kiur the page only picks a piece: no switches, which are for playing the song (rule 5)
    const inSong = 'songId' in this.opened && !this.opened.book;
    this.lit(left, top, width, this.selected === row.id);
    const faded: { setAlpha(a: number): unknown }[] = [];
    let x = left + 2 + row.depth * INDENT;
    const mid = top + CARD_HEIGHT / 4;
    if (inSong && row.kind !== 'phrase') {
      this.switchBox(outline, row, x, mid);
      x += SMALL + GAP + 1;
    }
    // the fold sign, answering over the row's whole height
    if (item.folds) {
      this.button({
        x: x + SMALL / 2, y: top + CARD_HEIGHT / 2, width: SMALL, height: CARD_HEIGHT - 2, look: 'ink',
        label: t(item.hidden > 0 ? 'song.unfold' : 'song.fold'), icon: item.hidden > 0 ? TOOL_ICONS.folded : TOOL_ICONS.unfolded, iconOnly: true,
        onClick: () => this.fold(row.id, item.hidden === 0),
      });
    }
    x += SMALL + GAP;
    // the name: number, mark of a link or a blank, name and labels; a press selects the row
    const mark = row.kind === 'link' ? TOOL_ICONS.link : row.kind === 'blank' ? TOOL_ICONS.blank : null;
    const right = left + width - 2;
    // a wide gap before the play button, so a press near the end of a name never starts play (rule 6)
    const nameRight = right - SMALL - PLAY_GAP - this.worksetRoom(outline, row) - this.clefRoom;
    // a folded row's count of the rows it hides, in pale ink apart from the name, so it never reads as part of it
    const hidden = item.hidden > 0 ? t('song.hidden', { count: item.hidden }) : '';
    // the letters start 6 in, after the mark and its 3 of room, and stop 2 short of the plate's edge; the name comes first:
    // the count of hidden rows is drawn only in what the name leaves (below), never by cutting the name
    const room = nameRight - x - 8 - (mark ? mark.width + 3 : 0);
    const { text: label, scale } = rowLabel(row.number, row.name, room);
    // not chosen, a row has no play button and is pressed up to its end (a blank keeps its pen)
    const pressEnd = this.selected === row.id || row.kind === 'blank' ? nameRight : right;
    const nameButton = this.button({
      x: (x + pressEnd) / 2, y: mid, width: pressEnd - x, height: CARD_HEIGHT / 2, look: 'ink', align: 'left',
      label, labelWidth: room, ...(mark ? { icon: mark } : {}),
      // a name cut short is read whole in its tooltip (ft_1_36.AC23)
      ...wholeIfCut(label, `${row.number} ${row.name}`),
      onClick: () => this.pressRow(row.id),
    });
    nameButton.setActive(this.selected === row.id);
    faded.push(nameButton);
    let tx = x + 6 + (mark ? mark.width + 3 : 0) + Math.ceil(fits(label) * scale) + 4;
    // only while it fits before the buttons: a name cut to two lines leaves it no room (the workset choices open)
    if (hidden && tx + 1 + fits(hidden) <= nameRight) tx = this.text(tx + 1, top + 4, hidden, C.umberLight, faded) + 5;
    // the labels, as small tabs after the name while they fit
    for (const word of row.labels) {
      const text = labelText(word);
      if (tx + fits(text) + 4 > nameRight) break;
      tx = this.tab(tx, top + 3, text, faded);
    }
    this.rowEnd(outline, row, right - SMALL / 2, mid);
    const learns = this.opened.book && row.kind !== 'phrase' && row.piece ? contextOf(this).pieces.find(row.piece)?.chart : undefined;
    if (learns) faded.push(this.clefSign(learns, right - SMALL - GAP, mid));
    // the line under it: song bars, tempo, key and meter (an own value on a red chip beside the crossed-out one it
    // replaces); a follower's value only while it fits, an own value always
    const line = top + 19;
    if (this.notice && this.noticeRow === row.id) {
      // the notice stands on the row it is about, in place of its values
      this.rowNotice(this.notice, line, left, width);
      if (!row.on) faded.forEach((o) => o.setAlpha(OFF_FADE));
      return;
    }
    this.rowValues(outline, row, x + 4, line, right, faded);
    if (!row.on) faded.forEach((o) => o.setAlpha(OFF_FADE));
  }

  /** The line under a row's name: its song bars, tempo, key and meter, and a piece's or a part's best stars while they fit. */
  private rowValues(outline: ResolvedSong, row: SongRow, x: number, line: number, right: number, faded: { setAlpha(a: number): unknown }[]): void {
    let vx = x;
    if (row.bars > 0) {
      const end = this.text(vx, line, t('song.barRange', { first: row.startBar, last: row.endBar }), C.umberDark, faded);
      if (row.kind === 'blank') this.valueZone(row, 'bars', vx, line, end);
      vx = end + 5;
    }
    if (row.kind !== 'phrase') {
      const tempo = (v: number) => tempoText(v, row.meter.value);
      // own values that do not all fit with the values they replace drop the crossed-out ones: the chips alone
      const compact = vx + valueWidth(row.bpm, tempo) + valueWidth(row.key, keyName) + valueWidth(row.meter, meterName) > right;
      vx = this.value(vx, line, row.bpm, tempo, faded, right, compact, (from, to) => this.valueZone(row, 'bpm', from, line, to));
      vx = this.value(vx, line, row.key, keyName, faded, right, compact, (from, to) => this.valueZone(row, 'key', from, line, to));
      vx = this.value(vx, line, row.meter, meterName, faded, right, compact, (from, to) => this.valueZone(row, 'meter', from, line, to));
    }
    // a piece's best stars, at the line's end while they fit
    if ((row.kind === 'piece' || row.kind === 'link') && row.piece && vx + STARS <= right) {
      faded.push(...pixelStars(this, this.root, right - STARS, line, contextOf(this).profiles.recordFor(row.piece)?.bestGrade ?? 0, { gap: 1, ink: true }));
    }
    // a part's best stars, from its full plays, kept while its piece is off as the piece's are (core_06.AC7, core_06.AC8)
    const part = row.kind === 'phrase' ? rowPlay({ ...row, on: true }, outline.rows) : null;
    if (part?.kind === 'phrase' && vx + STARS <= right) {
      const plays = contextOf(this).profiles.practiceFor(part.piece);
      const earned = partStars(plays, part.first, part.last);
      faded.push(...pixelStars(this, this.root, right - STARS, line, earned, { gap: 1, ink: true }).map((star, i) => star.setName(i < earned ? 'partStar:full' : 'partStar:empty')));
    }
  }

  /**
   * A row's switch: a box, ticked while the part is in the song. A part inside a group that is off shows an empty box
   * while the group is off, its own switch kept for when the group is on again.
   */
  private switchBox(outline: ResolvedSong, row: SongRow, x: number, y: number): void {
    const ticked = row.switchOn && row.on;
    const box = this.button({
      x: x + SMALL / 2, y, width: SMALL, height: SMALL, ...SHARP_INK_BOX, label: t(ticked ? 'song.switchOn' : row.switchOn ? 'song.switchGroupOff' : 'song.switchOff'),
      ...(ticked ? { icon: TOOL_ICONS.tick, iconOnly: true } : { icon: createBitmap(1, 1), iconOnly: true }),
      onClick: () => this.toggle(outline, row),
    });
    if (keepsLastPartOn(outline.rows, this.off, row.id)) box.setAlpha(OFF_FADE);
  }

  /** The buttons at a row's right end: play and the workset on the chosen row alone (rule 6), or on a blank of an own song a pen that writes it in the piece maker (rule 11). */
  private rowEnd(outline: ResolvedSong, row: SongRow, x: number, y: number): void {
    const chosen = this.selected === row.id;
    const sets = this.worksetPiece(outline, row);
    if (chosen && sets !== null) this.worksetButtons(sets, x - SMALL - 2 * PLAY_GAP, y);
    if (rowPlay(row, outline.rows)) {
      if (chosen) this.playButton(x, y, t(this.pickKey(), { name: row.name }), this.kiurPick(outline, row) !== null, () => this.play(outline, row));
      return;
    }
    const own = this.ownSong;
    if (row.kind !== 'blank' || !own) return;
    this.button({ x, y, width: SMALL, height: SMALL, ...SHARP_INK_BOX, icon: TOOL_ICONS.write, iconOnly: true, label: t('song.writePart', { name: row.name }), onClick: () => this.write(own, row.id) });
  }

  /**
   * The piece a part row puts into a workset (ft_1_65 rule 6): a song's single piece, on a song page opened from the songs
   * (not in Kiur's book, not a lone piece's own parts, which are in the book already); null for any other row.
   */
  private worksetPiece(outline: ResolvedSong, row: SongRow): string | null {
    if (!('songId' in this.opened) || this.opened.book) return null;
    const what = rowPlay(row, outline.rows);
    return what?.kind === 'piece' ? what.piece : null;
  }

  /** The room a part row's workset button takes before the play button's gap; its choices open on a slip over the name, which keeps its room. */
  private worksetRoom(outline: ResolvedSong, row: SongRow): number {
    return this.worksetPiece(outline, row) === null ? 0 : SMALL + 2 * GAP + PLAY_GAP;
  }

  /**
   * A part row's workset button, left of its play button and twice the name's gap from it, so a press meant for one never plays (ft_1_65 rule 6), as on a book card: the ribbon with a plus, lit
   * while the piece is in a workset; a press opens the choices 1 2 3 on a slip hanging from it over the row's second line,
   * so the part's name stays readable (ft_1_65 rule 6), the one the piece is in drawn solid, and a press on a choice puts the piece in or takes it out.
   */
  private worksetButtons(pieceId: string, x: number, y: number): void {
    const { profiles } = contextOf(this);
    const shown = this.setsOpenFor === pieceId;
    const toggle = this.button({
      x, y, width: SMALL, height: SMALL, ...SHARP_INK_BOX, icon: TOOL_ICONS.toWorkset, iconOnly: true, label: t('menu.toWorkset'),
      onClick: () => {
        this.setsOpenFor = shown ? null : pieceId;
        // the first visit's line on what a tick does stands where the slip hangs: it has been read by now
        if (this.tickHint) this.notice = null;
        this.redraw();
      },
    });
    toggle.setActive(shown || WORKSETS.some((n) => profiles.worksetIds(n).includes(pieceId)));
    if (!shown) return;
    this.drawnLast.push(() => {
      // the slip hangs from the button over the row's second line (bars, tempo, key), so the part's name stays readable
      const below = y + SMALL + 2;
      const slipLeft = x - (WORKSETS.length - 1) * (SMALL + GAP) - SMALL / 2 - 3, slipTop = below - SMALL / 2 - 3;
      const slip = new PixelImage(this, slipLeft, slipTop, panelBitmap(x + SMALL / 2 + 3 - slipLeft, SMALL + 6, 'bubble')).setName('worksetSlip');
      slip.setInteractive(); // a press on the slip between the choices never reaches the row under it
      this.root.add(slip);
      WORKSETS.forEach((n, i) => {
        const inside = profiles.worksetIds(n).includes(pieceId);
        const choice = this.button({
          x: x - (WORKSETS.length - 1 - i) * (SMALL + GAP), y: below, width: SMALL, height: SMALL, ...SHARP_INK_BOX, iconOnly: true,
          icon: WORKSET_ICON[n], inkFilled: true, label: t(inside ? 'menu.outOfWorkset' : 'menu.intoWorkset', { n }),
          onClick: () => {
            void profiles.setInWorkset(n, pieceId, !inside).then(() => {
              if (this.scene.isActive()) this.redraw();
            });
          },
        });
        choice.setActive(inside);
      });
    });
  }

  /** A row's ground: a thin rule under it, so each row reads as one block, and the gold band while it is selected. */
  private lit(left: number, top: number, width: number, selected: boolean): void {
    this.rule({ x: left, y: top, w: width, h: CARD_HEIGHT - 3 }, 1);
    if (!selected) return;
    const band = createBitmap(width, CARD_HEIGHT - 4);
    band.pixels.fill(C.goldLight);
    this.root.add(new PixelImage(this, left, top, band).setName('selectedRow').setAlpha(0.6));
  }

  /** A row's button: play, or in Kiur's book the open book that learns the piece (or takes it in hand). */
  private playButton(x: number, y: number, label: string, enabled: boolean, onClick: () => void): PixelButton {
    const icon = this.opened.book ? TOOL_ICONS.bookOpen : TOOL_ICONS.play;
    return this.button({ x, y, width: SMALL, height: SMALL, ...SHARP_INK_BOX, icon, iconOnly: true, label, disabled: !enabled, onClick });
  }

  /** What a row's button says: play it, or in Kiur's book learn it or take it in hand. */
  private pickKey(): 'song.play' | 'song.learn' | 'song.hold' {
    const book = this.opened.book;
    return !book ? 'song.play' : book.forKiur === 'hand' ? 'song.hold' : 'song.learn';
  }

  /** Text at (x, y); returns where it ends. */
  private text(x: number, y: number, value: string, color: number, faded?: { setAlpha(a: number): unknown }[]): number {
    const text = this.sceneText(x, y, value, { color });
    this.root.add(text);
    faded?.push(text);
    return x + text.width;
  }

  /**
   * A value of a row (rule 3): a follower's in pale ink; an own value in red ink on a chip, beside its parent's crossed
   * out. Returns where it ends.
   */
  private value<T>(x: number, y: number, value: RowValue<T>, format: (v: T) => string, faded: { setAlpha(a: number): unknown }[], right: number, compact: boolean, drawn: (from: number, to: number) => void): number {
    const upTo = (end: number): number => {
      drawn(x, end);
      return end + 5;
    };
    if (!value.own) return x + fits(format(value.value)) > right ? x : upTo(this.text(x, y, format(value.value), C.umberLight, faded));
    if (compact) return upTo(this.chip(x, y, format(value.value), faded));
    const before = format(value.parent);
    const end = this.text(x, y, before, C.umberLight, faded);
    const strike = createBitmap(Math.max(1, end - x + 2), 1);
    strike.pixels.fill(C.redDark);
    const struck = new PixelImage(this, x - 1, y + 3, strike).setName('struck');
    this.root.add(struck);
    faded.push(struck);
    return upTo(this.chip(end + 3, y, format(value.value), faded));
  }

  /**
   * A value of a row answers a press on it with its choices (rule 10), on an own song's page: the row is selected and slot 2, 3
   * or 4 opens (a blank's bars their own choices). Elsewhere, and on a value the row cannot set, the press selects nothing.
   */
  private valueZone(row: SongRow | null, field: keyof SongValues | 'bars', from: number, line: number, to: number): void {
    this.valueRects.set(`${row?.id ?? ''}:${field}`, { x: from, y: line, width: to - from });
    const song = this.ownSong;
    if (!song || !this.hasBubbleAt()) return;
    const node = row ? walkSong(song.nodes).find(({ node: n }) => n.id === row.id)?.node : undefined;
    if (row && !node) return;
    if (field !== 'bars' && !this.setsValue(node, field)) return;
    // a finger wide at the least, a short key's letter too
    const width = Math.max(SMALL, to - from + 4);
    const zone = this.add.zone((from + to - width) / 2, line - 4, width, SMALL + 3).setOrigin(0).setInteractive({ useHandCursor: true });
    zone.setName(`value:${row?.id ?? ''}:${field}`);
    zone.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (p.button !== 0 || this.menuOpen) return;
      this.pressRow(row?.id ?? null);
      if (field !== 'bars') this.askValue(field);
      else if (node?.kind === 'blank') this.choicesUnderRow(this.barChoices(song, node.id, node.bars), 2, VALUE_CELL);
    });
    this.root.add(zone);
  }

  /** A small chip with red ink (an own value). */
  private chip(x: number, y: number, value: string, faded: { setAlpha(a: number): unknown }[]): number {
    const text = this.sceneText(x + 2, y, value, { color: C.redDark }).setName('ownValue');
    const box = outlineBox(text.width + 4, 11, C.redDark);
    const image = new PixelImage(this, x, y - 2, box);
    this.root.add(image);
    this.root.add(text);
    faded.push(image, text);
    return x + box.width;
  }

  /** A label as a small tab (rule 16). */
  private tab(x: number, y: number, value: string, faded: { setAlpha(a: number): unknown }[]): number {
    const text = this.sceneText(x + 2, y, value, { color: C.umberDark }).setName('labelTab');
    const box = outlineBox(text.width + 4, 11, C.umberLight);
    const image = new PixelImage(this, x, y - 2, box);
    this.root.add(image);
    this.root.add(text);
    faded.push(image, text);
    return x + box.width + 3;
  }
}

/** How wide a text of the page is drawn: the page is of the application layer, its words sharp (d338). */
const fits = (text: string): number => sharpMeasure(text);

/**
 * A row's number and name in `room` art pixels: the sharp letters are wider than the pixel font's, so a long name is shrunk
 * before it is cut (d338), and the number is never cut while it fits alone: a deep row keeps its place in the outline.
 */
function rowLabel(number: string, name: string, room: number): { text: string; scale: number } {
  const whole = plateLabel(`${number} ${name}`, room, 1, fits);
  if (whole.text.startsWith(`${number} `)) return whole;
  const marked = plateLabel(`${number} ${CUT_MARK}`, room, 1, fits);
  return marked.text.startsWith(`${number} `) ? marked : plateLabel(number, room, 1, fits);
}

/** The nearest group above `row` that is switched off, which takes the row out of the song with it; undefined when none is. */
function offGroup(rows: readonly SongRow[], row: SongRow): SongRow | undefined {
  for (let id = row.parent; id !== null;) {
    const parent = rows.find((r) => r.id === id);
    if (!parent) return undefined;
    if (!parent.switchOn) return parent;
    id = parent.parent;
  }
  return undefined;
}

/** A tempo kept in quarter BPM, in the note of the beat of `meter` (d332, core_09.AC74): "♩·60" in 6/8 for 90. */
function tempoText(bpm: number, meter: SongMeter): string {
  const quarters = beatQuarters(meter);
  return t('song.tempo', { note: tempoNote(quarters), bpm: beatTempo(bpm, quarters) });
}

/** How wide a row's value is drawn: an own value with the crossed-out one it replaces, a follower's alone. */
function valueWidth<T>(value: RowValue<T>, format: (v: T) => string): number {
  return value.own ? fits(format(value.parent)) + 3 + fits(format(value.value)) + 4 + 5 : fits(format(value.value)) + 5;
}

/** A label's name: the ready-made list's own string, or the author's word as written. */
function labelText(word: string): string {
  const key = `song.label.${word}`;
  return key in strings ? t(key as StringKey) : word;
}

/** A one-pixel outline of `w` by `h` in `colour`. */
function outlineBox(w: number, h: number, colour: number): Bitmap {
  const box = createBitmap(w, h);
  for (let i = 0; i < w; i++) box.pixels[i] = box.pixels[(h - 1) * w + i] = colour;
  for (let j = 0; j < h; j++) box.pixels[j * w] = box.pixels[j * w + w - 1] = colour;
  return box;
}
