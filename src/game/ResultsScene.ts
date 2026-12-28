import { songIdOfChart } from '../core/song/songChart';
import { passGrade } from '../core/scoring/grade';
import { lampRow, type Lamp, type YoungRunNumbers } from '../core/young/lightWait';
import { FADE_STEPS, placeLetter, type FadeChange } from '../core/young/fading';
import { youngHelpOn, type YoungPlayer } from '../core/young/youngPlayer';
import type { PieceResult } from '../core/judge';
import type { XpAwarded } from '../core/progression';
import { historyGraph, type GraphPoint, type HistoryGraph } from '../core/layout/historyGraph';
import { rectCentre, rectRight, type Rect } from '../core/layout/rect';
import { detailsTabPlace, graphDateXs, leftGraphPlot, resultsLayout, scoreGraphPlot, worksetAddPlace } from '../core/layout/resultsLayout';
import { GRADE_STARS, passStarsFor } from '../core/scoring/stars';
import { resultsTitleKey } from '../core/text/resultsTitle';
import { scoreLines } from '../core/text/rundown';
import type { FreePlaySummary } from '../core/scoring/freePlay';
import { t, type StringKey } from '../core/text/strings';
import { contextOf } from './context';
import { createBitmap, recolor, type Bitmap } from './ui/pixel/bitmap';
import type { CompletionOutcome } from './profile/ProfileService';
import { pulseShare } from '../core/sight/log';
import type { PieceSight } from '../core/sight/firstPlay';
import type { MarkPart } from './ui/pixel/PixelScene';
import { SIGHT_ICONS } from './ui/pixel/sightArt';
import { C } from './ui/pixel/palette';
import { PARCHMENT_PAPER } from './ui/pixel/paint/parchment';
import { drawFadedNote, letterStyle, YOUNG_INK } from './ui/young/colourDraw';
import { letterText } from '../core/young/colours';
import { CAP_HEIGHT, LINE_HEIGHT } from './ui/pixel/font';
import { titleLines } from '../core/text/clip';
import { Mascot, PixelButton, PixelImage, pixelStars, SHARP_INK_BOX } from './ui/pixel/PixelObjects';
import { drawPieceInfo } from './menu/PieceInfoCard';
import { drawVersionsCard, hasVersionsTab, versionsViewBack, type VersionsView } from './menu/VersionsCard';
import { fullAccess } from './fullAccess';
import { SharpImage } from './ui/sharp/SharpImage';
import { VERSION_SIGN, versionRow, versionRowWidth, versionSign } from './ui/sharp/versionShapes';
import type { VersionsByHand } from '../core/piece/versionsByHand';
import { OutcomeScene } from './results/OutcomeScene';
import type { PracticeData } from './PracticeScene';
import type { SongReturn } from './songReturn';
import { SPARKLE, STAR_FULL } from './ui/pixel/sprites';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { WORKSETS, type Workset } from '../core/progression/worksets';
import { songVersions, versionFacts } from './songVersions';
import { RIBBON_SLIDE, worksetAddIcon } from './menu/worksetIcons';
import { sharePercent } from '../core/text/sharePercent';
import { ICONS } from './ui/pixel/iconArt';
import { startScene } from './scenes';
import { motionAllowed } from './motion';

/** Kiur at twice the size (24 art pixels wide), centred in the left column, and the five grade stars at zoom 2 under it. */
const MASCOT_WIDTH = 48;
const MASCOT_Y = 30;
const STARS_GAP = 2;
const STARS_WIDTH = (GRADE_STARS * (STAR_FULL.width + STARS_GAP) - STARS_GAP) * 2;
/** Between two rows of the workset button's ribbon sliding down. */
const RIBBON_STEP_MS = 70;
const STARS_Y = 76;
const STARS_BOTTOM = STARS_Y + STAR_FULL.height * 2;
/** Between the stars and the auto-player's hand under them. */
const AUTO_GAP = 6;
/** Between the stars and the signs of the version under them (ft_1_80 rule 8), clear of the tabs. */
const VERSION_SIGNS_GAP = 8;
/** A press this soon after a change of the versions was kept is the second of a double one. */
const DOUBLE_PRESS_MS = 400;
/** The ribbon's face reaches this far past its title on each side (art pixels). */
const RIBBON_FACE = 9;
/** Row steps down the numbers column: one line of text, and a line with a gap after it. */
const LINE = 12;
/** The graph starts this far under the last line. */
const GRAPH_GAP = 3;
const MONTHS: readonly StringKey[] = ['month.1', 'month.2', 'month.3', 'month.4', 'month.5', 'month.6', 'month.7', 'month.8', 'month.9', 'month.10', 'month.11', 'month.12'];
const DOT: Record<GraphPoint['mode'], number> = { wait: C.featherStreak, tempo: C.redDark };

/** A play's date as the player reads it: day and month, in the player's own time zone. */
function dateLabel(at: string): string {
  const date = new Date(at);
  return t('stats.date', { day: date.getDate(), month: t(MONTHS[date.getMonth()]!) });
}

export interface ResultsData {
  chartId: string;
  /** A song's play (ft_1_36): Back and the pieces button lead to the songs list or song page it started from. */
  fromSong?: SongReturn | undefined;
  /** Played a semitone away (ft_1_59 rule 10): Play again plays it there again. */
  moved?: PracticeData['moved'];
  /** The session's keys and passes (ft_1_12); none for a single result. */
  summary?: FreePlaySummary;
  /** The last pass finished, if any. */
  result?: PieceResult;
  /** What the session's passes earned, added up (`mergeOutcomes`). */
  outcome?: CompletionOutcome | undefined;
  /** The power user's auto-player played in the session (ft_1_57): its hand stands under the stars. */
  auto?: true;
  /** A young player's lit run (ft_1_61.AC5): the time to the key, the notes that needed the light, the wait before and after. */
  young?: YoungRunNumbers;
  /** A young player's notes whose colours faded or came back in the session (ft_1_61 rule 17), and how their notes look. */
  faded?: { changes: readonly FadeChange[]; young: YoungPlayer };
  /**
   * Opened from a book card's stars (ft_1_12 rule 7), not after a session: the details screen's tab to show first, the
   * piece's info card or its stats. Absent reads as stats.
   */
  tab?: DetailsTab;
}

/** The details screen's tabs (ft_1_12 rule 7): what the piece is, how it was played, and the versions of its song (ft_1_80 rule 8). */
export type DetailsTab = 'info' | 'stats' | 'versions';

/**
 * The score screen (ft_1_12.AC4; the results screen and the Free play rundown before it): shown when the student leaves a
 * piece. Left: the stars of the best pass and the two buttons; Kiur cheers only at a milestone. Right: the session
 * (passes, best and last, wrong keys by reason), then the XP of all passes, the level and what opened up. Nothing says "failed".
 */
export class ResultsScene extends OutcomeScene {
  private chartId = '';
  private moved: PracticeData['moved'];
  private summary: FreePlaySummary | null = null;
  /** The last pass (kept for the tests and the autoplay director). */
  private result: PieceResult | null = null;
  private outcome: CompletionOutcome | null = null;
  /** The lamps lit in the row as drawn (ft_1_61.AC6), kept for the tests; 0 with no row. */
  protected lampsShown = 0;
  /** Whether the piece's first sight is written (ft_1_49 rule 9), kept for the tests. */
  protected sightShown = false;
  /** A young player's numbers (ft_1_61.AC5), kept for the tests; null for any other run. */
  protected young: YoungRunNumbers | null = null;
  /** The notes whose colours changed (ft_1_61.AC22), and how many of them the page shows. */
  private faded: ResultsData['faded'] | null = null;
  protected fadedShown = 0;
  /** The development graph as drawn (kept for the tests); null when there was no room for it. */
  protected graph: HistoryGraph | null = null;
  /** Whether the grade stars are drawn (kept for the tests): not before a pass was finished. */
  protected starsShown = false;
  /** Whether the auto-player's hand is shown (kept for the tests): the session was played by it (ft_1_57). */
  protected autoShown = false;
  /** The details tab open when the screen shows a piece's stats from the book (ft_1_12 rule 7); kept for the tests. */
  protected tab: DetailsTab = 'stats';
  /** The info card's Close while the info tab is open (kept for the tests and the keyboard), else null. */
  protected infoClose: PixelButton | null = null;
  /** The versions card's buttons while its tab is open (kept for the tests and the keyboard), else none, and what it shows. */
  protected versionButtons: PixelButton[] = [];
  protected versionsView: VersionsView = { show: 'list', page: 0 };
  private versionsFailed = false;
  private turnVersionsPage: ((step: number) => void) | null = null;
  /** What was joined and separated before the last change on this screen, for its undo; null when nothing was changed. */
  private versionsBefore: VersionsByHand | null = null;
  /** When the last change was kept: the second press of a double one must not press what the card shows next. */
  private versionsKeptAt = -Infinity;
  /** The tabs as drawn, by tab (kept for the tests). */
  protected tabButtons = new Map<DetailsTab, PixelButton>();
  /** Opened at the info tab from a book card's stars, and not turned since: Close and Esc go back to the book (ft_1_12 rule 7). */
  private infoFromBook = false;
  /**
   * After a session of a piece in no workset (ft_1_65 rule 7): the workset one press puts it into (the one opened last, else
   * 1), kept for the screen's visit so a second press takes it out again; null when the screen offers none.
   */
  protected addTo: Workset | null = null;
  /** The score screen's workset button (ft_1_65 rule 7), kept for the tests. */
  protected addButton: PixelButton | null = null;

  constructor() {
    super('results');
  }

  init(data: ResultsData): void {
    this.chartId = data.chartId;
    this.summary = data.summary ?? null;
    this.result = data.result ?? null;
    this.outcome = data.outcome ?? null;
    this.young = data.young ?? null;
    this.faded = data.faded ?? null;
    this.fadedShown = 0;
    this.lampsShown = 0;
    this.fromSong = data.fromSong;
    this.moved = data.moved;
    this.autoShown = data.auto === true;
    this.tab = data.tab ?? 'stats';
    this.infoFromBook = data.tab === 'info';
    this.versionsView = { show: 'list', page: 0 };
    this.versionsFailed = false;
    this.versionsBefore = null;
    this.addTo = null;
    const profiles = contextOf(this).profiles;
    const session = this.summary !== null || this.outcome !== null;
    // a book piece played from outside every workset: the screen offers to put it in (ft_1_65 rule 7)
    if (session && !this.autoShown && profiles.worksetsMade && contextOf(this).pieces.find(this.chartId) !== undefined
      && !this.heldAsSong()) this.addTo = profiles.lastWorkset ?? 1;
  }

  /**
   * Esc and Back close the info tab first (ft_1_12 rule 7): back to the book when the screen was opened at it from a card's
   * stars, else to the stats.
   */
  protected override back(): void {
    if (this.versionButtons.length > 0) {
      const before = versionsViewBack(this.versionsView);
      if (before) this.showVersions(before);
      else this.showTab('stats');
      return;
    }
    if (this.infoClose !== null && !this.infoFromBook) {
      this.showTab('stats');
      return;
    }
    super.back();
  }

  /** While the info card is open only its Close is reachable (ft_Y_13.AC2), while the versions card is, its buttons; otherwise the screen's buttons and the tabs. */
  protected override focusables(): PixelButton[] {
    if (this.infoClose !== null) return [this.infoClose];
    if (this.versionButtons.length > 0) return this.versionButtons;
    return [...super.focusables(), ...(this.addButton ? [this.addButton] : []), ...this.tabButtons.values()];
  }

  private showTab(tab: DetailsTab): void {
    if (tab !== this.tab) this.infoFromBook = false;
    this.tab = tab;
    this.versionsView = { show: 'list', page: 0 };
    this.versionsFailed = false;
    this.redraw();
  }

  override create(): void {
    this.input.on('wheel', (p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      if (dy !== 0 && !this.menuOpen && !this.pointerOnInventory(p)) this.turnVersionsPage?.(dy > 0 ? 1 : -1);
    });
    super.create();
  }

  /** Page Up and Page Down turn the versions card's pages. */
  protected override screenKey(e: KeyboardEvent): boolean {
    if (!this.turnVersionsPage || (e.key !== 'PageUp' && e.key !== 'PageDown')) return false;
    this.turnVersionsPage(e.key === 'PageDown' ? 1 : -1);
    return true;
  }

  private secondPress(): boolean {
    return this.time.now - this.versionsKeptAt < DOUBLE_PRESS_MS;
  }

  private showVersions(view: VersionsView): void {
    if (this.secondPress()) return;
    this.versionsView = view;
    this.versionsFailed = false;
    this.redraw();
  }

  /** The versions card (ft_1_80 rule 8): the song's versions, a press on one turns the screen to it; a superuser joins and separates them there. */
  private versionsCard(width: number, height: number): void {
    const context = contextOf(this);
    const before = this.versionsBefore;
    const { buttons, turnPage } = drawVersionsCard({
      scene: this, root: this.root, width, height, context, id: this.chartId, mayChange: fullAccess(this), failed: this.versionsFailed,
      view: (next) => this.showVersions(next),
      turn: (id) => {
        if (this.secondPress()) return;
        this.chartId = id;
        this.showTab('stats');
      },
      keep: (next) => void this.keepVersions(next, context.versionsByHand.now()),
      undo: before && (() => void this.keepVersions(before, null)),
      close: () => this.back(),
    }, this.versionsView);
    this.versionButtons = buttons.map((button) => this.own(button));
    this.turnVersionsPage = turnPage;
  }

  private async keepVersions(next: VersionsByHand, before: VersionsByHand | null): Promise<void> {
    const saved = await contextOf(this).versionsByHand.keep(next).then(() => true).catch((error: unknown) => {
      console.warn('keeping the versions failed', error);
      return false;
    });
    if (!this.scene.isActive()) return;
    this.versionsView = { show: 'list', page: 0 };
    this.versionsFailed = !saved;
    if (saved) this.versionsBefore = before;
    this.versionsKeptAt = this.time.now;
    this.redraw();
  }

  /** Play from the details: the version whose details these are is the one the song opens at from now on (ft_1_80 rule 3). */
  private play(): void {
    const context = contextOf(this);
    const versions = songVersions(context).get(this.chartId);
    const start = () => startScene(this, 'practice', { chartId: this.chartId, ...(this.fromSong ? { fromSong: this.fromSong } : {}), ...(this.moved ? { moved: this.moved } : {}) });
    if (!versions || this.summary !== null || this.outcome !== null) start();
    else void context.profiles.chooseVersion(this.chartId, versions).catch(() => false).then(() => { if (this.scene.isActive()) start(); });
  }

  /**
   * The details screen's tabs (ft_1_12 rule 7), one over the other between the mascot and the numbers they turn
   * (`detailsTabPlace`): the piece's info (i) and its stats (the graph's picture), the open one lit. The info tab lays the piece's info card over the stats; closing it shows the stats.
   * AX-3 provisional: the info as a card over the stats, not a page of its own (TODO(R2) in ft_1_12).
   */
  private detailsTabs(column: Rect): void {
    this.tabButtons.clear();
    const tabs: { tab: DetailsTab; label: string; icon?: Bitmap }[] = [
      { tab: 'info', label: t('results.tab.info') },
      { tab: 'stats', label: t('results.tab.stats'), icon: TOOL_ICONS.statsPane },
      ...(hasVersionsTab(contextOf(this), this.chartId, fullAccess(this)) ? [{ tab: 'versions' as const, label: t('results.tab.versions') }] : []),
    ];
    tabs.forEach(({ tab, label, icon }, i) => {
      const button = this.own(new PixelButton(this, this.root, {
        ...rectCentre(detailsTabPlace(column, i)), label: icon ? label : t('info.button'), tooltip: label, ...SHARP_INK_BOX,
        ...(icon ? { icon, iconOnly: true } : {}), ...(tab === 'versions' ? { ownLabel: true } : {}),
        onClick: () => { if (this.tab !== tab) this.showTab(tab); },
      }));
      button.setActive(this.tab === tab);
      if (tab === 'versions') {
        const { x, y } = rectCentre(detailsTabPlace(column, i));
        const sheets = new SharpImage(this, x - VERSION_SIGN.w / 2, y - VERSION_SIGN.h / 2, versionSign(songVersions(contextOf(this)).get(this.chartId)?.length ?? 1), new Map(), this.root.scaleX);
        this.root.add(sheets);
        button.attach(sheets);
      }
      this.tabButtons.set(tab, button);
    });
  }

  protected draw(): void {
    const { width, height } = this.px;
    // under the band the gear stands in the top right corner: the numbers end left of it (ft_1_20.AC2), a line beside the corner's other signs left of those
    const { left, again, back, more, numbers } = resultsLayout(width, height, this.bandShown ? { rightInset: width - this.cornerStrip.gear } : {});
    const mascotX = left.x + (left.w - MASCOT_WIDTH) / 2;
    const profiles = contextOf(this).profiles;
    const session = this.summary !== null || this.outcome !== null;
    this.sky();
    // the whole screen is a card on the desk, written in ink, its title on a ribbon (in the style of the parchment of the 1991 game)
    this.parchmentCard({ x: 5, y: 2, w: width - 10, h: height - 4 }, 2);
    this.inkWriting = true;
    // left: the celebration after a session; the piece's title and best stars when opened from its card (the stats, core_04)
    const milestone = this.milestone();
    // the ribbon's face starts right of the door in the top left corner, so the door never covers the title's first letter
    const from = this.bandShown ? Math.max(left.x, this.cornerStrip.left + RIBBON_FACE) : left.x;
    const room = rectRight(left) - RIBBON_FACE - from;
    // a piece's title too long for the ribbon is written smaller on two lines, as on its card (ft_1_12.AC14), never into the numbers
    const fitted = session ? null : titleLines(this.pieceTitle(this.chartId), room, (text) => this.textWidth(text), { height: 2 * LINE_HEIGHT, cap: CAP_HEIGHT, line: LINE_HEIGHT });
    let title = fitted ? this.label(left.x, left.y, fitted.lines.join('\n'), C.gold).setScale(fitted.scale) : this.label(left.x, left.y, t(resultsTitleKey(milestone)), C.gold, { big: true, maxWidth: left.w / 2 });
    let scale = fitted?.scale ?? 2;
    if (scale === 2 && title.width * 2 > room) {
      // a long title is written at the usual size rather than under the door or into the numbers
      title.destroy();
      title = this.label(left.x, left.y, t(resultsTitleKey(milestone)), C.gold, { maxWidth: room });
      scale = 1;
    }
    const titleW = Math.ceil(title.width * scale), titleH = Math.ceil(title.height * scale);
    // the title in the middle of its column, so the ribbon's tails stay on the card
    title.setPosition(Math.max(from, Math.round(left.x + (left.w - titleW) / 2)), left.y + 2);
    this.ribbon({ x: title.x, y: title.y, w: titleW, h: titleH });
    this.root.bringToTop(title);
    const mascot = this.own(new Mascot(this, this.root, mascotX, MASCOT_Y, 2));
    mascot.setMood(milestone ? 'cheer' : 'idle');
    // the practice screen always passes its rounds' grades; a bare result is graded as at the written tempo
    const best = session ? (this.summary?.bestAccuracy ?? (this.result ? passGrade(this.result, 100) : null)) : null;
    // with no pass finished (left mid-piece, or never played) no stars are shown: five empty ones would read as a grade of none
    const played = session ? best !== null : profiles.statsFor(this.chartId).plays > 0;
    const stars = best !== null ? passStarsFor(best) : (profiles.recordFor(this.chartId)?.bestGrade ?? 0);
    if (played) pixelStars(this, this.root, Math.round(left.x + (left.w - STARS_WIDTH) / 2), STARS_Y, stars, { gap: STARS_GAP, zoom: 2, ink: true });
    this.starsShown = played;
    // played by the power user's auto-player (ft_1_57): its hand under the stars, a mark and no words (d312)
    if (this.autoShown) this.iconImage(Math.round(rectCentre(worksetAddPlace(left)).x - ICONS.autoplay.width / 2), STARS_BOTTOM + AUTO_GAP, ICONS.autoplay);
    // a piece learned bar by bar: a third button opens what its measured runs showed (ft_1_32.AC9)
    const measured = !session && (profiles.learnProgressOf(this.chartId).tests ?? []).length > 0;
    this.againAndBack(again, back, t(session ? 'results.again' : 'results.play'), () => this.play(), measured ? {
      at: more, label: t('stats.toLearning'), icon: TOOL_ICONS.learnGraph, onClick: () => startScene(this, 'learn-stats', { chartId: this.chartId, ...(this.fromSong ? { fromSong: this.fromSong } : {}) }),
    } : undefined);
    this.playsColumn(numbers, session, mascotX, session ? left : null);
    this.infoClose = null;
    this.versionButtons = [];
    this.turnVersionsPage = null;
    this.addButton = null;
    if (session) {
      // at the left column's foot, beside the graph when it stands there (the strip holds again and the pieces)
      if (this.addTo !== null) this.worksetAdd(worksetAddPlace(left), this.addTo);
      return;
    }
    this.detailsTabs(left);
    this.versionSigns(left);
    this.tabCard(width, height);
  }

  /** Which of the song's versions these details are of (their titles are often the same): its signs under the stars. */
  private versionSigns(left: Rect): void {
    const context = contextOf(this);
    const ids = songVersions(context).get(this.chartId);
    if (!ids) return;
    const versions = ids.flatMap((id) => context.pieces.find(id) ?? []);
    const facts = versionFacts(versions)[versions.findIndex((p) => p.chart.id === this.chartId)];
    if (facts) this.root.add(new SharpImage(this, left.x + (left.w - versionRowWidth(facts)) / 2, STARS_BOTTOM + VERSION_SIGNS_GAP, versionRow(facts, true), new Map(), this.root.scaleX));
  }

  /** The card the open tab lays over the stats: the piece's info or the versions of its song. */
  private tabCard(width: number, height: number): void {
    if (this.tab === 'versions' && this.tabButtons.has('versions')) this.versionsCard(width, height);
    const piece = contextOf(this).pieces.find(this.chartId);
    if (this.tab === 'info' && piece) this.infoClose = this.own(drawPieceInfo({ scene: this, root: this.root, width, height, outsideCloses: false, close: () => this.back() }, piece, songIdOfChart(this.chartId) === null ? 'piece' : 'song'));
  }

  /** Whether a workset holds the piece or another version of its song (ft_1_80 rule 6). */
  private heldAsSong(): boolean {
    const context = contextOf(this);
    const versions = songVersions(context).get(this.chartId) ?? [this.chartId];
    return WORKSETS.some((n) => context.profiles.worksetIds(n).some((id) => versions.includes(id)));
  }

  /**
   * The score screen's workset button (ft_1_65 rule 7), under the stars: the ribbon with a plus and the numeral of the
   * workset it goes to; a press puts the piece in, and the button then shows that numeral drawn solid, lit; a second press
   * takes it out again.
   */
  private worksetAdd(at: Rect, n: Workset): void {
    const { profiles } = contextOf(this);
    const inside = profiles.worksetIds(n).includes(this.chartId);
    const button = this.own(new PixelButton(this, this.root, {
      x: at.x + at.w / 2, y: at.y + at.h / 2, width: at.w, height: at.h, ...SHARP_INK_BOX, iconOnly: true,
      icon: worksetAddIcon(n, inside), label: t(inside ? 'menu.outOfWorkset' : 'menu.intoWorkset', { n }),
      onClick: () => {
        // read again at the press: a press before the screen redrew must not repeat the last one
        const putIn = !profiles.worksetIds(n).includes(this.chartId);
        void profiles.setInWorkset(n, this.chartId, putIn).then(() => {
          if (!this.scene.isActive()) return;
          this.redraw();
          if (putIn) this.slideRibbon(n);
        });
      },
    }));
    button.setActive(inside);
    this.addButton = button;
  }

  /** The ribbon slides down into its place after the press that put the piece in; still scenery shows it there at once. */
  private slideRibbon(n: Workset): void {
    const button = this.addButton;
    if (!button || !motionAllowed()) return;
    let slide = 0;
    button.setIcon(worksetAddIcon(n, true, slide));
    // a screen drawn again has a new button, already in its place
    this.time.addEvent({ delay: RIBBON_STEP_MS, repeat: RIBBON_SLIDE - 1, callback: () => { if (this.addButton === button) button.setIcon(worksetAddIcon(n, true, ++slide)); } });
  }

  /**
   * Right: the session (or the piece's numbers), what it earned, then the piece's development graph to the bottom; a session
   * whose lines leave it no room there has its graph in the `left` column, under the stars.
   */
  private playsColumn(numbers: Rect, session: boolean, mascotX: number, left: Rect | null): void {
    let y = session ? this.sessionLines(numbers) : this.statsLines(numbers);
    if (this.outcome) y = this.earnedLines(numbers, y, mascotX);
    // a graph with no dot yet is only empty guides: it is left out until the piece was played to the end once
    const history = contextOf(this).profiles.historyFor(this.chartId);
    const plot = history.length > 0 ? scoreGraphPlot(numbers, y + GRAPH_GAP) ?? (left && leftGraphPlot(left, STARS_BOTTOM)) : null;
    this.graph = plot ? historyGraph(history, plot) : null;
    if (plot && this.graph) this.drawGraph(plot, this.graph);
  }

  /** A graph's own bitmap over `plot` with a pixel of room around it, and the function that sets a pixel of it by screen position. */
  private graphBox(plot: Rect): { box: Bitmap; set: (px: number, py: number, color: number) => void } {
    const box = createBitmap(plot.w + 2, plot.h + 2);
    const set = (px: number, py: number, color: number) => {
      const bx = px - plot.x + 1;
      const by = py - plot.y + 1;
      if (bx >= 0 && by >= 0 && bx < box.width && by < box.height) box.pixels[by * box.width + bx] = color;
    };
    return { box, set };
  }

  /** The first and the last date under a graph. */
  private graphDates(plot: Rect, first: string | undefined, last: string | undefined): void {
    const dateY = plot.y + plot.h + 3;
    const from = first ? dateLabel(first) : '', to = last ? dateLabel(last) : '';
    const at = graphDateXs(plot, this.textWidth(from), this.textWidth(to));
    // a single play's date stands at the plot's start
    if (first && (at.first !== null || !last)) this.label(last ? at.first! : plot.x, dateY, from, C.dim);
    if (last) this.label(at.last, dateY, to, C.dim);
  }

  /** A text line of the numbers column at `y`; returns the y under it. */
  private line(numbers: Rect, y: number, value: string, color: number, gap = 2): number {
    const { rows, right } = this.cornerStrip;
    const maxWidth = this.bandShown && y < rows ? Math.min(numbers.w, right - numbers.x) : numbers.w;
    return y + this.label(numbers.x, y, value, color, { maxWidth }).height + gap;
  }

  /** The session (ft_1_12): passes, the best (or the one) pass, wrong keys; the detail lines give their room to the graph. */
  private sessionLines(numbers: Rect): number {
    let y = numbers.y;
    if (!this.summary) return y;
    for (const row of scoreLines(this.summary).filter((r) => r.style !== 'detail')) {
      y = this.line(numbers, y, t(row.key, row.params), row.style === 'headline' ? C.gold : C.white, row.style === 'headline' ? 4 : 2);
    }
    y = this.sightLine(numbers, y, this.outcome?.sight ?? null);
    return this.fadedRow(numbers, this.youngLines(numbers, y)) + 4;
  }

  /**
   * The piece's first sight (ft_1_49 rule 9), in the marks First sight shows after a passage: the eye with the notes right
   * and, where the clock did not wait, the pulse kept and the slips recovered from. Returns the y under it.
   */
  private sightLine(numbers: Rect, y: number, sight: PieceSight | null): number {
    this.sightShown = sight !== null;
    if (!sight) return y;
    const inked = (icon: Bitmap) => recolor(icon, { [C.white]: C.ink });
    const parts: MarkPart[] = [inked(SIGHT_ICONS.eye), t('sight.count', { n: sight.right, of: sight.notes })];
    if (sight.kept) {
      parts.push('  ', inked(SIGHT_ICONS.pulse), t('practice.percent', { n: Math.round(pulseShare(sight.kept) * 100) }));
      if (sight.kept.slips > 0) parts.push('  ', inked(SIGHT_ICONS.recovery), t('sight.count', { n: sight.kept.recovered, of: sight.kept.slips }));
    }
    this.markLine(numbers.x + this.markWidth(parts) / 2, y, parts, C.white);
    return y + LINE;
  }

  /** A young player's lit run (ft_1_61.AC5): the middle time to the key, the notes that needed the light, the wait now. */
  private youngLines(numbers: Rect, top: number): number {
    const young = this.young;
    if (!young) return top;
    let y = top + 2;
    if (young.medianMs !== null) y = this.line(numbers, y, t('results.young.reach', { seconds: (young.medianMs / 1000).toFixed(1) }), C.white);
    y = this.line(numbers, y, t('results.young.needed', { count: young.needed, notes: young.notes }), C.white);
    const wait = (s: number | null) => (s === null ? t('results.young.off') : t('results.young.seconds', { n: s }));
    y = this.line(numbers, y, t('results.young.wait', { from: wait(young.fromS), to: wait(young.toS) }), young.toS !== young.fromS ? C.gold : C.white);
    return young.lamps ? this.lampRow(numbers, y + 2, lampRow(young.startS, young.toS)) : y;
  }

  /** Each note whose colours changed (ft_1_61 rule 17) on a slip of the staff's paper: as it looked, an arrow, as it looks from now on. */
  private fadedRow(numbers: Rect, top: number): number {
    const { faded } = this;
    if (!faded) return top;
    const set = faded.young.colours ?? 'classroom';
    const { width, height, gap, r } = FADED;
    const y = top + 3;
    const zoom = this.root.scaleX;
    // drawn in screen pixels, so its thin lines stay thin under the page's zoom
    const slips = this.add.container(numbers.x, y).setScale(1 / zoom);
    this.root.add(slips);
    const g = this.add.graphics();
    slips.add(g);
    const big = r * zoom;
    faded.changes.slice(0, Math.floor((numbers.w + gap) / (width + gap))).forEach(({ place, from, to }, i) => {
      const x = i * (width + gap) * zoom;
      const letter = placeLetter(place);
      const middle = (height * zoom) / 2;
      g.fillStyle(PARCHMENT_PAPER, 1).fillRoundedRect(x, 0, width * zoom, height * zoom, 2 * zoom);
      const [a, b] = [x + big * 1.7, x + width * zoom - big * 1.7];
      for (const [step, at] of [[from, a], [to, b]] as const) {
        drawFadedNote(g, letter, set, step, at, middle, big);
        if (step < FADE_STEPS.noLetter && youngHelpOn(faded.young, 'letters')) slips.add(this.add.text(at, middle, letterText(letter, contextOf(this).profiles.noteNaming), letterStyle(letter, set, big)).setOrigin(0.5));
      }
      const mid = (a + b) / 2;
      g.fillStyle(YOUNG_INK.ink, 1).fillTriangle(mid - big * 0.3, middle - big * 0.45, mid - big * 0.3, middle + big * 0.45, mid + big * 0.4, middle);
      this.fadedShown = i + 1;
    });
    return y + height + 2;
  }

  /** The key light's mark, then the lamps from the teacher's start to "off", lit up to the wait now (ft_1_61 rule 6), each with its seconds under it. */
  private lampRow(numbers: Rect, top: number, lamps: readonly Lamp[]): number {
    // the key light's own mark leads the row, so it reads as the light's way to off and not as a choice
    const mark = TOOL_ICONS.keyLight;
    this.iconImage(numbers.x, top + Math.round((LAMP.size - mark.height) / 2), mark);
    let x = numbers.x + mark.width + LAMP.gap + 2;
    let bottom = top;
    this.lampsShown = lamps.filter((l) => l.lit).length;
    for (const lamp of lamps) {
      const text = lamp.seconds === null ? t('results.young.off') : String(lamp.seconds);
      const column = Math.max(LAMP.size + LAMP.gap, this.textWidth(text) + LAMP.gap);
      if (x + column > numbers.x + numbers.w) break;
      this.iconImage(x + Math.round((column - LAMP.gap - LAMP.size) / 2), top, lampBitmap(lamp.lit));
      const under = this.label(x + Math.round((column - LAMP.gap - this.textWidth(text)) / 2), top + LAMP.size + 1, text, lamp.lit ? C.gold : C.dim);
      bottom = Math.max(bottom, top + LAMP.size + 1 + under.height);
      x += column;
    }
    return bottom + 2;
  }

  /** Opened from the piece's card: how often it was played, keeping it up, right the first time, the fastest (core_04). */
  private statsLines(numbers: Rect): number {
    let y = numbers.y;
    const stats = contextOf(this).profiles.statsFor(this.chartId);
    if (stats.plays === 0) return this.line(numbers, y, t('stats.notYet'), C.white) + 4;
    y = this.line(numbers, y, stats.plays === 1 ? t('stats.playsOne') : t('stats.plays', { count: stats.plays }), C.white);
    y = this.line(numbers, y, t('results.proficiency', { percent: stats.proficiency }), C.white);
    if (stats.accuracy !== null) y = this.line(numbers, y, t('stats.accuracy', { percent: sharePercent(stats.accuracy) }), C.white);
    if (stats.speed !== null) y = this.line(numbers, y, t('results.speed', { percent: stats.speed }), C.white);
    y = this.sightLine(numbers, y, contextOf(this).profiles.pieceSight(this.chartId));
    return y + 4;
  }

  /** The piece XP of the session, a new best, the piece's level and a piece level reached (ft_1_13); sparkles round Kiur at a piece level-up. */
  private earnedLines(numbers: Rect, top: number, mascotX: number): number {
    const outcome = this.outcome!;
    const { x, w: room } = numbers;
    let y = top;
    const awarded = this.awarded();
    if (awarded) {
      y = this.xpLines(x, y, room, awarded.xp.total, null, 4); // the XP alone, no breakdown of why
      if (awarded.newBest) {
        this.label(x, y, t('results.newBest'), C.gold);
        y += LINE;
      }
      y = this.levelLines(x, y + 2, room, awarded.piece.after, awarded.piece.xp);
      // a piece level reached: the level line already says it, so only Kiur and the title celebrate (no text that repeats it)
      if (awarded.piece.after.level > awarded.piece.before.level) this.sparkle(mascotX, MASCOT_Y);
    }
    y = this.risenLine(x, y, outcome);
    return this.saveLine(x, y, room, outcome);
  }

  /** The session's piece XP (the passes added up by `mergeOutcomes`), or null without a finished pass. */
  private awarded(): XpAwarded | null {
    const found = this.outcome?.events.find((e) => e.type === 'XpAwarded');
    return found?.type === 'XpAwarded' ? found : null;
  }

  /** The development graph (core_04's, on the stats page before ft_1_12): dashed guides at 0, 50 and 100 percent, the plays joined, a dot each. */
  private drawGraph(plot: Rect, graph: HistoryGraph): void {
    // one pixel of room around the plot, so the dots on its edges are whole
    const { box, set } = this.graphBox(plot);
    // drawn in ink on the card: no box of its own, dotted guides in the parchment's dark buff
    for (const guide of graph.lines) for (let gx = plot.x; gx < plot.x + plot.w; gx += 2) set(gx, guide.y, C.buffDeep);
    for (let i = 1; i < graph.points.length; i++) {
      const a = graph.points[i - 1]!;
      const b = graph.points[i]!;
      const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      for (let k = 0; k <= steps; k++) set(Math.round(a.x + ((b.x - a.x) * k) / steps), Math.round(a.y + ((b.y - a.y) * k) / steps), C.featherStreak);
    }
    for (const point of graph.points) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) set(point.x + dx, point.y + dy, DOT[point.mode]);
    this.root.add(new PixelImage(this, plot.x - 1, plot.y - 1, box));
    for (const guide of graph.lines) {
      const text = `${guide.percent}%`;
      this.label(plot.x - 3 - this.textWidth(text), guide.y - 3, text, C.dim);
    }
    this.graphDates(plot, graph.points[0]?.at, graph.points.length > 1 ? graph.points.at(-1)?.at : undefined);
  }

  /** A real milestone: a new piece level or a new best (AX-2.1). Only then the title and Kiur celebrate. */
  private milestone(): boolean {
    const awarded = this.awarded();
    return awarded !== null && (awarded.newBest || awarded.piece.after.level > awarded.piece.before.level);
  }

  /** A few sparkles around Kiur that blink, for a level-up. */
  private sparkle(x: number, y: number): void {
    const spots = [[-8, 4], [52, 0], [-4, 38], [50, 40]] as const;
    const sparkles = spots.map(([dx, dy]) => new PixelImage(this, x + dx, y + dy, SPARKLE));
    this.root.add(sparkles);
    let on = true;
    const timer = this.time.addEvent({
      delay: 450,
      loop: true,
      callback: () => {
        on = !on;
        sparkles.forEach((s, i) => s.setVisible(on === (i % 2 === 0)));
      },
    });
    this.own({ destroy: () => timer.remove() });
  }
}

/** A slip with a note as its colours were and are (ft_1_61 rule 17): its size, the room after it, a bubble's radius. */
const FADED = { width: 34, height: 15, gap: 4, r: 5 } as const;

/** A lamp of the row (ft_1_61 rule 6): its size and the room after it. */
const LAMP = { size: 9, gap: 4 } as const;

/** A round lamp: gold with a pale spark when lit, a dim glass when not (AX-3 provisional). */
function lampBitmap(lit: boolean): Bitmap {
  const out = createBitmap(LAMP.size, LAMP.size);
  const r = (LAMP.size - 1) / 2;
  for (let y = 0; y < LAMP.size; y++) {
    for (let x = 0; x < LAMP.size; x++) {
      const d = Math.hypot(x - r, y - r);
      if (d > r + 0.3) continue;
      out.pixels[y * LAMP.size + x] = d > r - 1 ? C.umberDark : lit ? (x < r && y < r && d > 1.2 && d < 2.6 ? C.white : C.gold) : C.dim;
    }
  }
  return out;
}
