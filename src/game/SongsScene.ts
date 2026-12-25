import { cardGrid } from '../core/layout/cardGrid';
import { pageOf } from '../core/layout/paging';
import { rectCentre } from '../core/layout/rect';
import { keyName } from '../core/song/outline';
import type { Song } from '../core/song/schema';
import { pieceTitle } from '../core/text/pieceTitle';
import { clipToWidth, plateLabel, wholeIfCut } from '../core/text/clip';
import { t } from '../core/text/strings';
import { beatQuarters } from '../core/chart/time';
import { beatTempo, tempoNote } from '../core/text/marks';
import { contextOf } from './context';
import { songChartId } from './songCatalogue';
import { addSongFile } from './songFiles';
import { startScene } from './scenes';
import { clefOf, learningOf } from './songLearning';
import { clefPrize } from './practice/rewardNotes';
import type { MenuData } from './MenuScene';
import { C } from './ui/pixel/palette';
import { CAP_HEIGHT, sharpMeasure } from './ui/pixel/font';
import { createBitmap } from './ui/pixel/bitmap';
import { PixelImage, pixelStars, SHARP_INK_BOX, type PixelButton } from './ui/pixel/PixelObjects';
import { drawPieceInfo } from './menu/PieceInfoCard';
import { openTextField } from './ui/textField';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';

/** A song's row: three lines (title; stars and buttons; bars written and parts), in the book's margins and gutter. */
const CARD_HEIGHT = 44;
const CARD_GAP = 2;
const LIST_TOP = 4;
const BOOK_SIDE = 1;
/** A row is set this far in from its page's cell. */
const ROW_INSET = 3;
/** The composer over a song's title: this much of the letters' size, as on a piece's card. */
const COMPOSER_SCALE = 0.6;
/** The small buttons of a row: a finger wide at the usual zoom, as the book's own. */
const SMALL = 11;
const SMALL_GAP = 3;
/** The new song's title field, in layout cells: a line of big letters. */
const FIELD_HEIGHT = 14;

/** What the songs list is opened with: `book`, Kiur's book it was opened from (to learn, or to pick the piece in hand). */
export interface SongsData {
  book?: MenuData;
}

/**
 * The songs list (ft_1_36 rule 13), behind the piece book's song bookmark: the same open book, one row a song with what to
 * know before opening it (title, tempo and key; best stars of the whole song, bars written of bars planned, its parts)
 * and its buttons (play the whole song, its stats, its info card). A press on a song's title opens its song page. A song
 * turned off in the library's drawers is not listed.
 */
export class SongsScene extends PixelScene {
  private page = 0;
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
  }

  /** Esc and Back: close an open info card, else back to the piece book. */
  protected override back(): void {
    if (this.infoId !== null) {
      this.showInfo(null);
      return;
    }
    this.toBook();
  }

  /** While the info card is open only its Close button is reachable. */
  protected override focusables(): PixelButton[] {
    if (this.infoId !== null) return this.infoClose ? [this.infoClose] : [];
    return super.focusables();
  }

  private showInfo(songId: string | null): void {
    this.infoId = songId;
    this.redraw();
  }

  /** The bookmark back to the pieces, where the song bookmark stood in the piece book. */
  protected override bandActions(): ToolbarItem[] {
    // in the piano's book a song kept as a file is added to the player's own (rule 14)
    const add: ToolbarItem[] = this.book ? [] : [{ label: t('songs.import'), icon: TOOL_ICONS.importFile, iconOnly: true, tooltip: t('songs.import'), onClick: () => void this.importFile() }];
    return [...add, { label: t('menu.group.all'), icon: TOOL_ICONS.bookOpen, iconOnly: true, main: true, onClick: () => this.toBook() }];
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
    const all = songs.list();
    const list = all.filter((song) => profiles.isPieceOn(songChartId(song.id)));
    this.sky();
    const book = { x: BOOK_SIDE, y: LIST_TOP - 2, w: width - 2 * BOOK_SIDE, h: height - LIST_TOP + 1 };
    this.openBook(book);
    this.inkWriting = true;
    const row = CARD_HEIGHT;
    const grid = cardGrid({ width, ...this.bookGrid(book), rowHeight: row, rowGap: CARD_GAP });
    // the first row makes a new song (rule 12), then the songs that are on; picking for Kiur, only the songs
    const rows: (Song | null)[] = this.book ? [...list] : [null, ...list];
    const slice = pageOf(rows.length, this.page, { singlePageMax: grid.singlePageMax, perPage: grid.perPage });
    this.page = slice.page;
    const capacity = slice.paged ? grid.perPage : grid.singlePageMax;
    rows.slice(slice.first, slice.first + slice.count).forEach((song, i) => {
      const { x, y } = rectCentre(grid.pageCell(i, capacity));
      // set in from the page's cell, so the row stays on the paper (as the piece book's cards do)
      if (song) this.songRow(song, x, y - row / 4, grid.cardWidth - 2 * ROW_INSET);
      else this.newSongRow(x, y, grid.cardWidth - 2 * ROW_INSET);
    });
    if (list.length === 0) {
      const { x, y } = rectCentre(grid.pageCell(1, capacity));
      this.label(x - grid.cardWidth / 2 + 6, y - 4, all.length > 0 ? t('songs.allOff') : t('songs.none'), C.umberDark, { shadow: false });
    }
    // the piece book's pager: its page numbers and turned-up corners
    if (slice.paged) {
      this.bookPager(slice, book, (page) => {
        this.page = page;
        this.redraw();
      });
    }
    this.infoClose = null;
    const open = this.infoId === null ? undefined : songs.pieceFor(songChartId(this.infoId));
    if (open) this.infoClose = this.own(drawPieceInfo({ scene: this, root: this.root, width, height, close: () => this.showInfo(null) }, open, 'song'));
  }

  /**
   * "+ New song" (rule 12): a press asks the title in a field on this row; Enter makes the song with the defaults and one
   * blank, kept on this device, and opens its song page. Esc, or an empty title, makes nothing.
   */
  private newSongRow(x: number, y: number, width: number): void {
    const button = this.button({
      x, y, width: width - 4, height: CARD_HEIGHT - 6, label: t('songs.new'), look: 'ink', align: 'left', labelWidth: width - 12,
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
      const fit = plateLabel(this.notice, width - 14, 1, sharpMeasure);
      this.root.add(this.sceneText(x - width / 2 + 8, y + CARD_HEIGHT / 2 - 12, fit.text, { color: C.redDark }).setScale(fit.scale).setName('songsNotice'));
    }
    const rule = createBitmap(width - 4, 1);
    rule.pixels.fill(C.umberLight);
    this.root.add(new PixelImage(this, x - width / 2 + 2, y + CARD_HEIGHT / 2 - 2, rule).setName('rowRule').setAlpha(0.6));
  }

  /** One song: its title (opens the song page) with its tempo and key, and under it the stars, the bars written of planned, the parts and the buttons. */
  private songRow(song: Song, x: number, y: number, width: number): void {
    const { songs, profiles } = contextOf(this);
    const resolved = songs.resolved(song);
    const parts = resolved.rows.filter((r) => r.depth === 0).length;
    const quarters = beatQuarters(song.meter);
    const facts = `${t('song.tempo', { note: tempoNote(quarters), bpm: beatTempo(song.bpm, quarters) })} ${keyName(song.key)}`;
    const factsWidth = sharpMeasure(facts);
    const room = width - factsWidth - 16;
    const whole = pieceTitle(song);
    const title = clipToWidth(whole, room, sharpMeasure);
    const button = this.button({
      x: x - (factsWidth + 6) / 2, y, width: width - factsWidth - 6, height: CARD_HEIGHT / 2, label: title, look: 'ink', align: 'left', labelWidth: room,
      // a cut title's whole words in its tooltip
      ...wholeIfCut(title, whole),
      onClick: () => startScene(this, 'song', { songId: song.id, ...(this.book ? { book: this.book } : {}) }),
    });
    const { x: left, y: top } = button.rect;
    const right = left + width - 5;
    // a thin rule under the row, so each song reads as one block
    const rule = createBitmap(width - 4, 1);
    rule.pixels.fill(C.umberLight);
    this.root.add(new PixelImage(this, left + 2, top + CARD_HEIGHT - 2, rule).setName('rowRule').setAlpha(0.6));
    const factsText = this.sceneText(right - factsWidth, top + 4, facts, { color: C.umberDark }).setName('songFacts');
    this.root.add(factsText);
    // who wrote it, small over the title (AX-3 provisional: the place and size), as a piece's card writes it under (ft_1_12.AC14)
    const composer = song.composer === undefined ? [] : [this.sceneText(left + 6, top + 1, plateLabel(song.composer, room / COMPOSER_SCALE, 1, sharpMeasure).text, { color: C.umberDark }).setScale(COMPOSER_SCALE).setName('composer')];
    this.root.add(composer);
    const record = profiles.recordFor(songChartId(song.id));
    const stars = pixelStars(this, this.root, left + 6, top + 19, record?.bestGrade ?? 0, { gap: 1, ink: true });
    const line = `${t('songs.written', { written: resolved.barsWritten, planned: resolved.bars })}, ${(parts === 1 ? t('songs.onePart') : t('songs.parts', { count: parts }))}`;
    // the sharp letters are wider than the pixel font's: the line is shrunk before it is cut (d338)
    const fit = plateLabel(line, width - 12, 1, sharpMeasure);
    const written = this.sceneText(left + 6, top + 31 + ((1 - fit.scale) * CAP_HEIGHT) / 2, fit.text, { color: C.umberDark }).setScale(fit.scale).setName('songWritten');
    this.root.add(written);
    button.attach(factsText, written, ...composer, ...stars);
    // picking for Kiur, a song is opened for its pieces: its whole play and stats stay in the piano's book
    if (this.book) this.learnedSoFar(song, right - SMALL - SMALL_GAP, top + 23 - SMALL / 2);
    else this.wholeSongButtons(song, right, top);
    // the song's info card, as a piece's (rule 13): tempo and what its written parts hold; none before a part is written
    this.button({
      x: right - SMALL / 2, y: top + 23, width: SMALL, height: SMALL, label: t('info.button'), ...SHARP_INK_BOX,
      disabled: songs.joinedChart(song) === null,
      onClick: () => this.showInfo(song.id),
    });
  }

  /** In Kiur's book, where the learning of a song is (rule 15): the pieces learned of its pieces, and the clef of the whole song. */
  private learnedSoFar(song: Song, right: number, top: number): void {
    const context = contextOf(this);
    const chart = context.songs.joinedChart(song)?.chart;
    if (!chart) return;
    const medal = clefOf(context, chart), clef = clefPrize(medal);
    this.root.add(new PixelImage(this, right - clef.width, top + Math.round((SMALL - clef.height) / 2), clef).setName(`clefPrize:${medal ?? 'empty'}`));
    const { learned, pieces } = learningOf(context, song);
    const text = this.sceneText(0, top + (SMALL - CAP_HEIGHT) / 2, t('song.count', { done: learned, of: pieces.length }), { color: C.umberDark }).setName('songLearned');
    text.setX(right - clef.width - 3 - text.width);
    this.root.add(text);
  }

  /** A song's play of the whole song and its stats, left of its info button. */
  private wholeSongButtons(song: Song, right: number, top: number): void {
    const { songs } = contextOf(this);
    this.button({
      x: right - SMALL / 2 - 2 * (SMALL + SMALL_GAP), y: top + 23, width: SMALL, height: SMALL, label: t('song.play', { name: pieceTitle(song) }), ...SHARP_INK_BOX, icon: TOOL_ICONS.play, iconOnly: true,
      disabled: songs.joinedChart(song) === null,
      onClick: () => startScene(this, 'practice', { chartId: songChartId(song.id), fromSong: 'songs' }),
    });
    this.button({
      x: right - SMALL / 2 - SMALL - SMALL_GAP, y: top + 23, width: SMALL, height: SMALL, label: t('stats.button'), ...SHARP_INK_BOX,
      onClick: () => startScene(this, 'results', { chartId: songChartId(song.id), fromSong: 'songs' }),
    });
  }
}
