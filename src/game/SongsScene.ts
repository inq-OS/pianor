import { cardGrid } from '../core/layout/cardGrid';
import { pageOf } from '../core/layout/paging';
import { rectCentre } from '../core/layout/rect';
import type { Workset } from '../core/progression/worksets';
import { keyName } from '../core/song/outline';
import type { Song } from '../core/song/schema';
import { pieceTitle } from '../core/text/pieceTitle';
import { plateLabel } from '../core/text/clip';
import { t } from '../core/text/strings';
import { beatQuarters } from '../core/chart/time';
import { beatTempo, tempoNote } from '../core/text/marks';
import type { Piece } from './content';
import { contextOf } from './context';
import { fullAccess } from './fullAccess';
import { bookmarksFor, surnameOf, type Bookmark } from './pieceList';
import { songChartId } from './songCatalogue';
import { addSongFile } from './songFiles';
import { startScene } from './scenes';
import { clefOf, learningOf } from './songLearning';
import { clefPrize } from './practice/rewardNotes';
import type { MenuData } from './MenuScene';
import { BookScene, CARD_GAP, CARD_HEIGHT, COMPOSER, INFO_SIZE, KIUR_TITLE_ROOM, KIUR_TITLE_TOP, LEFT_SHIFT, type BookCard, type BookPlace } from './menu/BookScene';
import { drawPieceInfo } from './menu/PieceInfoCard';
import type { Bitmap } from './ui/pixel/bitmap';
import { CAP_HEIGHT, sharpMeasure } from './ui/pixel/font';
import { NEW_PIECE_HEIGHT, newPieceArt } from './ui/pixel/iconArt';
import { C } from './ui/pixel/palette';
import { PixelImage, SHARP_INK_BOX, type PixelButton } from './ui/pixel/PixelObjects';
import type { PianoTarget } from './ui/piano/PianoNavigator';
import { BOOK_LIST_TOP, type PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import type { SceneText } from './ui/pixel/SharpText';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { INSIGNIA_WIDTH } from './ui/sharp/insigniaShapes';
import { openTextField } from './ui/textField';

/** The two lines of small writing under a song's title, this far under its row's top: who wrote it with its tempo and key, then its bars and parts. */
const FACTS_AT = 18;
const BARS_AT = 25;
/** Between the composer and the tempo on their line. */
const FACTS_GAP = 4;
/** Between two signs at the end of a title's line, as on a piece's card. */
const SIGN_GAP = 3;
/** The new song's staff: short, so the words fit beside it, and its room at each end of the row. */
const NEW_STAFF = 40;
const NEW_INSET = 5;
/** The new song's title field, in layout cells: a line of big letters. */
const FIELD_HEIGHT = 14;

/** What the songs list is opened with: `book`, Kiur's book it was opened from (to learn, or to pick the piece in hand). */
export interface SongsData {
  book?: MenuData;
}

/**
 * The songs list (ft_1_36 rule 13): the piece book open at its songs (`BookScene`, d385), so its place, ribbons, cards and
 * page turns are the piece book's. A row has the song's title, which opens its song page, how hard the whole of it is (its
 * stars open the details), who wrote it, its tempo and key, the bars written of the bars planned, its parts, and a button
 * that plays it. A ribbon goes back to the pieces, at that ribbon. A song turned off in the library's drawers is not listed.
 */
export class SongsScene extends BookScene {
  /** Each song's stars, by song id: a press opens its details. */
  protected starsButtons = new Map<string, PixelButton>();
  /** The song whose info card is open, or null. */
  private infoId: string | null = null;
  private infoClose: PixelButton | null = null;
  /** The new song's title field is open. */
  private naming = false;
  /** Opened from Kiur's book (`SongsData.book`), or null. */
  private book: MenuData | null = null;
  /** Why a file was not added, on the first row until the next visit. */
  private notice: string | null = null;

  /** The piece book this list came from, to go back to. */
  private toBook(): void {
    startScene(this, 'menu', this.book ?? undefined);
  }

  protected override keyboardNavigation = true;
  /** A screen of the application layer (d338): its words and icons sharp on the book's picture, the stars and the frame pixel. */
  protected override sharpText = true;

  constructor() {
    super('songs');
  }

  init(data?: SongsData): void {
    this.book = data?.book ?? null;
    this.page = 0;
    this.infoId = null;
    this.naming = false;
    this.notice = null;
    this.toolsOut = false;
    this.toolsByHover = false;
  }

  /** The info card and the new song's title field lie on the page they were opened from. */
  protected override pagesHeld(): boolean {
    return this.infoId !== null || this.naming;
  }

  /** Esc and Back: close an open info card, else back to the piece book. */
  protected override back(): void {
    if (this.infoId !== null) {
      this.showInfo(null);
      return;
    }
    this.toBook();
  }

  /** The rows, their small buttons and the ribbons; while the info card is open only its Close. */
  protected override focusables(): PixelButton[] {
    if (this.infoId !== null) return this.infoClose ? [this.infoClose] : [];
    return [...this.buttons, ...this.starsButtons.values(), ...this.bookmarkButtons.values(), ...this.worksetButtons.values()];
  }

  /** The first page of notes holds the songs and the turn to the next page, as in the piece book; the tools in the shut drawer and the stars come last. */
  protected override pianoTargets(): PianoTarget[] {
    const all = this.focusables();
    if (this.menuOpen || this.infoId !== null) return super.pianoTargets(all);
    const named = (label: string) => all.filter((b) => b.labelText === label);
    const songs = this.pieceButtons.filter((b) => b.labelText !== t('songs.new'));
    const last = [...this.toolItems().flatMap((item) => named(item.label)), ...this.starsButtons.values()];
    const ribbons = [...this.bookmarkButtons.values(), ...this.worksetButtons.values()];
    return this.bookTargets([...songs, ...named(t('menu.next')), ...all.filter((b) => !last.includes(b) && !ribbons.includes(b)), ...ribbons, ...last], songs);
  }

  override helpAreas(): ReturnType<PixelScene['helpAreas']> {
    return { ...super.helpAreas(), stars: [...this.starsButtons.values()].map((b) => b.screenRect()), book: [...this.bookmarkButtons.values()].map((b) => b.screenRect()) };
  }

  private showInfo(songId: string | null): void {
    this.infoId = songId;
    this.redraw();
  }

  /** The tools ribbon, the one the songs lie in: a song file added to the player's own (rule 14, the piano's book only), and the drawers where songs are turned on and off. */
  protected override toolItems(): ToolbarItem[] {
    const add: ToolbarItem[] = this.book ? [] : [{ label: t('songs.import'), icon: TOOL_ICONS.importFile, iconOnly: true, tooltip: t('songs.import'), onClick: () => void this.importFile() }];
    return [...add, { label: t('menu.allPieces'), icon: TOOL_ICONS.pieces, iconOnly: true, onClick: () => startScene(this, 'pieces', { songs: this.book ? { book: this.book } : {} }) }];
  }

  protected override toolsLook(): { icon: Bitmap; tooltip: string } {
    return { icon: TOOL_ICONS.songs, tooltip: t(this.book ? 'menu.songs' : 'songs.tools') };
  }

  protected override markList(): readonly Bookmark[] {
    return bookmarksFor(fullAccess(this) && !this.book?.forKiur);
  }

  protected override openAt(): BookPlace {
    return 'songs';
  }

  protected override openBookAt(at: Bookmark | Workset): void {
    startScene(this, 'menu', { ...this.book, at });
  }

  /** A song file chosen on this device becomes a new own song, its page opened; a file that is not one says why on the first row. */
  private async importFile(): Promise<void> {
    const context = contextOf(this);
    const text = await context.files.pick({ accept: '.json,application/json', id: 'song-import-file' });
    if (text === null) return;
    const added = await addSongFile(context, text);
    if (!this.scene.isActive()) return;
    if (added.ok) {
      if (!added.saved) void this.watchSave(`song:${added.song.id}`, Promise.resolve(false), 'pieces.saveFailed');
      return startScene(this, 'song', { songId: added.song.id });
    }
    this.notice = t(`songs.import.${added.reason}`);
    this.page = 0;
    this.redraw();
  }

  protected draw(): void {
    const { width, height } = this.px;
    const { songs, profiles } = contextOf(this);
    this.starsButtons.clear();
    this.pieceButtons = [];
    const all = songs.list();
    const list = all.filter((song) => profiles.isPieceOn(songChartId(song.id)));
    this.sky();
    const book = this.bookOnScreen(BOOK_LIST_TOP);
    this.openBook(book);
    this.ribbons(BOOK_LIST_TOP);
    this.inkWriting = true;
    const forKiur = this.book?.forKiur ?? null, room = forKiur === null ? 0 : KIUR_TITLE_ROOM;
    const { margin, columnGap, top } = this.bookRows(book);
    this.kiurTitle(forKiur, margin + LEFT_SHIFT, top - 4 + KIUR_TITLE_TOP, width / 2 - margin - LEFT_SHIFT - columnGap / 2);
    const grid = cardGrid({ width, ...this.bookRows(book, room) });
    // the first row makes a new song (rule 12), then the songs that are on; picking for Kiur, only the songs
    const rows: (Song | null)[] = this.book ? [...list] : [null, ...list];
    // the rows always share out a paged page's height: a song's three lines need it, and the rows stand as the piece book's do
    const paging = { singlePageMax: grid.perPage, perPage: grid.perPage };
    const slice = pageOf(rows.length, this.page, paging);
    this.page = slice.page;
    this.paging = { total: rows.length, options: paging, first: slice.first };
    const capacity = grid.perPage;
    rows.slice(slice.first, slice.first + slice.count).forEach((song, i) => {
      const cell = grid.pageCell(i, capacity), { x, y } = rectCentre(cell), leftPage = cell.x < width / 2;
      if (i + 1 < slice.count && grid.pageCell(i + 1, capacity).x === cell.x) this.rule(leftPage ? { ...cell, x: cell.x + LEFT_SHIFT, w: cell.w - LEFT_SHIFT } : cell, CARD_GAP);
      this.pieceButtons.push(song ? this.songRow(song, this.bookCard(x, y, grid.cardWidth, leftPage)) : this.newSongRow(x + LEFT_SHIFT / 2, y, grid.cardWidth - LEFT_SHIFT));
    });
    if (list.length === 0) {
      const cell = grid.pageCell(this.book ? 0 : 1, capacity);
      this.label(cell.x + LEFT_SHIFT + 6, rectCentre(cell).y - 4, all.length > 0 ? t('songs.allOff') : t('songs.none'), C.umberDark, { shadow: false, maxWidth: cell.w - LEFT_SHIFT - 12 });
    }
    // the piece book's pager: its page numbers and turned-up corners
    if (slice.paged) {
      this.bookPager(slice, book, (page) => {
        this.page = page;
        this.redraw();
      });
    }
    this.inkWriting = false;
    this.raiseTools();
    this.infoClose = null;
    const open = this.infoId === null ? undefined : this.wholeSong(this.infoId);
    if (open) this.infoClose = this.own(drawPieceInfo({ scene: this, root: this.root, width, height, close: () => this.showInfo(null) }, open, 'song'));
  }

  /** The whole song as a piece, as far as it is written, or undefined before a part is. */
  private wholeSong(songId: string): Piece | undefined {
    return contextOf(this).pieces.find(songChartId(songId));
  }

  /**
   * "+ New song" (rule 12): a press asks the title in a field on this row; Enter makes the song with the defaults and one
   * blank, kept on this device, and opens its song page. Esc, or an empty title, makes nothing.
   */
  private newSongRow(x: number, y: number, width: number): PixelButton {
    const button = this.button({
      x, y: y + 1, width: width - 2 * NEW_INSET, height: NEW_PIECE_HEIGHT + 4, label: t('songs.new'), icon: newPieceArt(NEW_STAFF), look: 'ink',
      onClick: () => {
        // one field at a time: a second press keeps the one open
        if (this.naming) return;
        this.naming = true;
        const r = button.rect;
        openTextField(
          { scene: this, root: this.root, scale: this.px.scale, x: r.x, y: r.y + (r.height - FIELD_HEIGHT) / 2, w: r.width, h: FIELD_HEIGHT },
          {
            value: '', label: t('song.titleLabel'), maxLength: 60,
            onCancel: () => {
              this.naming = false;
            },
            onDone: (title) => {
              this.naming = false;
              if (title === '') return;
              void contextOf(this).ownSongs.create(title, t('song.newPart', { n: 1 })).then((song) => startScene(this, 'song', { songId: song.id }));
            },
          },
        );
      },
    });
    if (this.notice) {
      const fit = plateLabel(this.notice, width - 2 * NEW_INSET, 1, sharpMeasure);
      this.root.add(this.sceneText(x - width / 2 + NEW_INSET, y - this.cardRow / 2 - 1, fit.text, { color: C.redDark }).setScale(fit.scale).setName('songsNotice'));
    }
    return button;
  }

  /** One song, as a piece's card is written: its title and stars on the first line, the small writing and its button under them. */
  private songRow(song: Song, card: BookCard): PixelButton {
    const { songs } = contextOf(this);
    const whole = this.wholeSong(song.id);
    const chart = songs.joinedChart(song)?.chart;
    // in Kiur's book the clef of learning the whole song stands before the stars, as on a piece's card (rule 15)
    const medal = this.book && chart ? clefOf(contextOf(this), chart) : null;
    const clef = this.book && chart ? clefPrize(medal) : null;
    const signsStart = card.lineEnd - 6 - INSIGNIA_WIDTH - (clef ? clef.width + SIGN_GAP : 0);
    const { button } = this.cardTitle(card, pieceTitle(song), signsStart, () => startScene(this, 'song', { songId: song.id, ...(this.book ? { book: this.book } : {}) }));
    if (clef) {
      const sign = new PixelImage(this, card.flip(signsStart, clef.width), card.top + Math.floor((CARD_HEIGHT / 2 - clef.height) / 2), clef).setName(`clefPrize:${medal ?? 'empty'}`);
      this.root.add(sign);
      button.attach(sign);
    }
    const stars = this.difficultyStars(card, whole?.difficulty, card.lineEnd - 6 - INSIGNIA_WIDTH, () => this.openDetails(song));
    this.starsButtons.set(song.id, stars.button);
    if (!whole) stars.button.setDisabled(true);
    button.attach(stars.image, ...this.facts(song, card));
    if (this.book) this.learnedSoFar(song, card, button);
    else {
      this.button({
        ...card.at(4), width: INFO_SIZE, height: INFO_SIZE, label: t('song.play', { name: pieceTitle(song) }), ...SHARP_INK_BOX, icon: TOOL_ICONS.play, iconOnly: true, disabled: !whole,
        onClick: () => startScene(this, 'practice', { chartId: songChartId(song.id), fromSong: 'songs' }),
      });
    }
    return button;
  }

  /** What to know before opening a song, small under its title: who wrote it, its tempo and key; the bars written of the bars planned, and its parts. */
  private facts(song: Song, card: BookCard): SceneText[] {
    const resolved = contextOf(this).songs.resolved(song);
    const parts = resolved.rows.filter((r) => r.depth === 0).length;
    const quarters = beatQuarters(song.meter);
    const tempo = `${t('song.tempo', { note: tempoNote(quarters), bpm: beatTempo(song.bpm, quarters) })} ${keyName(song.key)}`;
    const end = card.secondLineEnd(this.book ? 3 : 4), room = sharpMeasure(tempo) * COMPOSER.scale;
    const composer = song.composer === undefined ? [] : [this.smallLine(card, [song.composer, surnameOf(song.composer)], end - room - FACTS_GAP, { at: FACTS_AT }).setName('composer')];
    const from = 6 + composer.reduce((w, c) => w + c.width * COMPOSER.scale + FACTS_GAP, 0);
    return [
      ...composer,
      this.smallLine(card, [tempo], end, { at: FACTS_AT, from }).setName('songFacts'),
      this.smallLine(card, [`${t('songs.written', { written: resolved.barsWritten, planned: resolved.bars })}, ${parts === 1 ? t('songs.onePart') : t('songs.parts', { count: parts })}`], end, { at: BARS_AT }).setName('songWritten'),
    ];
  }

  /** The stars open the song's details, as a piece's do; in Kiur's book its info card over the list, so the picking goes on. */
  private openDetails(song: Song): void {
    if (this.book) this.showInfo(song.id);
    else startScene(this, 'results', { chartId: songChartId(song.id), fromSong: 'songs', tab: 'info' });
  }

  /** In Kiur's book, where the learning of a song is (rule 15): the pieces learned of its pieces, at the row's outer end. */
  private learnedSoFar(song: Song, card: BookCard, button: PixelButton): void {
    const { learned, pieces } = learningOf(contextOf(this), song);
    const at = card.at(4), text = this.sceneText(0, at.y - CAP_HEIGHT / 2, t('song.count', { done: learned, of: pieces.length }), { color: C.umberDark }).setName('songLearned');
    text.setX(card.flip(card.flip(at.x) + INFO_SIZE / 2 - text.width, text.width));
    this.root.add(text);
    button.attach(text);
  }
}
