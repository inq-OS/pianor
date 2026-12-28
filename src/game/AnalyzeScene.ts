import { printedBar } from '../core/chart';
import { buildSteps } from '../core/judge/steps';
import { barSeries, sectionPlan } from '../core/analysis/sectionPlan';
import { hottestBar, pieceHeat, weakestSections } from '../core/analysis/barHeat';
import { notesCutShort } from '../core/analysis/cutShort';
import { heatWithStops, stoppedAt, withLeadIn } from '../core/analysis/stoppedAt';
import { analyzeLayout, heatColour, pageOfBar } from '../core/layout/analyzeLayout';
import { historyGraph } from '../core/layout/historyGraph';
import { layoutForSettings } from '../core/layout/staffSettings';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import type { Rect } from '../core/layout/rect';
import { t } from '../core/text/strings';
import { piecePlays, type BarPlay } from '../core/progression';
import { pieceTitle } from '../core/text/pieceTitle';
import { contextOf } from './context';
import type { RecordWindow } from '../core/trainer/practiceRecord';
import type { PracticeData } from './PracticeScene';
import { startScene, type SceneData } from './scenes';
import { giving } from './teacher/giving';
import { createBitmap } from './ui/pixel/bitmap';
import { drawnText, measure } from './ui/pixel/font';
import { C } from './ui/pixel/palette';
import { PixelImage } from './ui/pixel/PixelObjects';
import { PixelScene } from './ui/pixel/PixelScene';
import { hourglassShape } from './ui/sharp/grindShapes';
import { SharpImage } from './ui/sharp/SharpImage';
import { StaffView } from './ui/staff/StaffView';

export interface AnalyzeData {
  /** The piece that is analysed, for the active player (or `teacher`'s). */
  chartId: string;
  /** How the piece was being practised (its section, hand, tempo, the song it was opened from): Back opens it so again. */
  from?: Pick<PracticeData, 'section' | 'hand' | 'percent' | 'ramp' | 'fromSong' | 'lap' | 'moved'>;
  /** Opened by the teacher from This week (ft_1_26.AC12) for this player, who need not be the active one: Back goes there. */
  teacher?: string;
  /** Opened from a note on the teacher's Notes page (ft_1_26.AC14): the staff opens at this bar with its graph, and Back goes to that note. */
  note?: { midi: number; bar: number; window: RecordWindow };
}

/**
 * The Analyze screen (core_10): the whole piece with every bar tinted by how it has been played (warm reds, never a
 * cross or a count of mistakes), the three weakest sections each with a proposed practice (a start tempo and a tempo ramp),
 * and the graph of how the hottest bar of the chosen section was played over time against the ideal (100 percent right the
 * first time). All numbers come from the practice log through the pure functions in `core/analysis`.
 */
export class AnalyzeScene extends PixelScene {
  /** A screen of the application layer (d338): its words and icons sharp, Kiur, the frame and the prizes pixel. */
  protected override sharpText = true;
  private chartId = '';
  /** The weakest section whose graph is shown (index into the cards). */
  private selected = 0;
  /** The page of the staff on screen, for a piece too long to show whole (Previous and Next); null until it is known, then the chosen section's. */
  private page: number | null = null;
  private from: AnalyzeData['from'];
  private teacher: string | undefined;
  private noteAt: AnalyzeData['note'];
  /** The bar the graph shows from the note it was opened from; null once a section is chosen: that one's hottest bar. */
  private noteBar: number | null = null;
  /** The bar plays of the player looked at; null while another player's are read. */
  private plays: BarPlay[] | null = null;
  /** Why another player's plays are not shown or cannot be added to, said in the title's place. */
  private notice: 'menu.playerBusy' | 'admin.failed' | null = null;

  protected override keyboardNavigation = true;

  constructor() {
    super('analyze');
  }

  init(data: AnalyzeData): void {
    this.chartId = data.chartId;
    this.selected = 0;
    this.page = null;
    this.from = data.from;
    this.teacher = data.teacher;
    this.noteAt = data.note;
    this.noteBar = data.note?.bar ?? null;
    this.plays = null;
    this.notice = null;
    // the gear opens the active player's settings: not beside another player's name
    this.toolbarPlayer = data.teacher === undefined;
  }

  override create(): void {
    const { profiles } = contextOf(this);
    if (this.teacher === undefined) this.plays = profiles.practiceFor(this.chartId);
    super.create();
    if (this.teacher === undefined) return;
    const visit = this.visit;
    void profiles.practiceLogOf(this.teacher).catch(() => null).then((log) => {
      if (this.visit !== visit) return;
      this.plays = log === null ? [] : piecePlays(log, this.chartId);
      if (log === null) this.notice = 'admin.failed';
      this.redraw();
    });
  }

  protected override back(): void {
    if (this.teacher === undefined) startScene(this, 'practice', { ...this.from, chartId: this.chartId });
    else if (this.noteAt) startScene(this, 'teacherNotes', { player: this.teacher, window: this.noteAt.window, midi: this.noteAt.midi });
    else startScene(this, 'teacher', { player: this.teacher, view: 'week' });
  }

  /**
   * Practises the proposed section, as the player looked at: from the teacher's page that player is opened first, through
   * their own gate when they have a password (d316), as the main menu asks even for the player opened last; one open in
   * another window stays there and is said so.
   */
  private async practise(data: PracticeData): Promise<void> {
    const { profiles, profileLocks } = contextOf(this);
    const id = this.teacher;
    if (id !== undefined) {
      const visit = this.visit;
      if (await profileLocks.hasActivePassword(id).catch(() => false)) {
        if (this.visit === visit) this.leaveTeacher('profileGate', { id, practice: data });
        return;
      }
      const result = id === profiles.profile.id ? 'ok' : await profiles.switchTo(id).catch(() => 'unreadable' as const);
      if (this.visit !== visit) return;
      if (result !== 'ok') {
        this.notice = result === 'busy' ? 'menu.playerBusy' : 'admin.failed';
        this.redraw();
        return;
      }
    }
    this.leaveTeacher('practice', data);
  }

  /** On to a player's screen: a piece given from the manager's page does not wait for whoever opens the teacher's next (`giving`). */
  private leaveTeacher<K extends 'practice' | 'profileGate'>(key: K, data: SceneData[K]): void {
    if (this.teacher !== undefined) giving.piece = null;
    startScene(this, key, data);
  }

  protected draw(): void {
    const { width, height, scale } = this.px;
    const { profiles, pieces } = contextOf(this);
    const chart = pieces.find(this.chartId)?.chart;
    if (!chart) return;
    const layout = analyzeLayout(width, height);
    this.sky();
    // right of the door under the band (ft_1_20), not under it
    const titleX = this.titleX(layout.graphTitle.x);
    const plays = this.plays ?? [];
    const stops = stoppedAt(plays);
    const heat = heatWithStops(pieceHeat(plays, chart.bars.length), stops);
    const sections = weakestSections(heat);
    const steps = stops.length > 0 ? buildSteps(chart) : [];
    const opens = (bar: number) => (steps.find((s) => s.bar === bar)?.tick ?? 0) - chart.bars[bar]!.startTick;
    // opened from a note: the section that holds its bar is the chosen one, or none
    const noteBar = this.noteBar;
    if (noteBar !== null) this.selected = sections.findIndex((s) => s.first <= noteBar && noteBar <= s.last);

    // the staff at screen resolution, every bar tinted by its heat
    const options = {
      viewport: { width: this.scale.width, height: layout.staff.h * scale },
      ...staffSpaceLimits(this.scale.zoom),
      staffGap: profiles.staffGap,
      noteNaming: profiles.noteNaming,
    };
    // the whole piece when it fits; a long piece one line at a time, with page buttons beside the title (never over the cards)
    let staffLayout = layoutForSettings(chart, options, { lines: 'all', barsPerLine: 'auto' });
    if (!staffLayout.fits) staffLayout = layoutForSettings(chart, options, { lines: 1, barsPerLine: 'auto' });
    const pages = staffLayout.pageCount;
    // it opens on the page of the chosen section, the weakest first (or of the note's bar); choosing another turns to its page
    const page = Math.min(this.page ?? pageOfBar(staffLayout.systems, noteBar ?? sections[this.selected]?.first ?? 0), pages - 1);
    const count = pages > 1 ? `${page + 1}/${pages}` : null;
    // the page buttons stand left of the signs in the corner, never under them
    const nextX = Math.min(width - 40, this.cornerStrip.right - 8), previousX = nextX - 18;
    const countRight = previousX - 8 - 4;
    const titleEnd = count === null ? layout.title.x + layout.title.w : countRight - this.textWidth(count) - 4;
    this.label(titleX, layout.title.y, this.fitLabel([this.heading(pieceTitle(chart))], titleEnd - titleX), C.gold);
    const view = new StaffView(this, staffLayout, undefined, { noteNames: false, fingers: false }, { x: 0, y: this.mainTop + layout.staff.y * scale });
    view.showPage(page, false);
    if (count !== null) {
      this.label(countRight - this.textWidth(count), layout.title.y, count, C.white).setName('pageCount');
      const turn = (to: number) => { this.page = to; this.redraw(); };
      this.button({ x: previousX, y: layout.title.y + 4, width: 16, height: 12, label: '<', disabled: page === 0, onClick: () => turn(page - 1) });
      this.button({ x: nextX, y: layout.title.y + 4, width: 16, height: 12, label: '>', disabled: page === pages - 1, onClick: () => turn(page + 1) });
    }
    const fills = new Map<number, number>();
    heat.forEach((h, bar) => {
      const colour = heatColour(h);
      if (colour !== null) fills.set(bar, colour);
    });
    view.setSectionMarks({ tint: [], letters: [], fills });
    // an hourglass over each note the student keeps stopping at, with how often (core_10 rule 5)
    view.setSpots(stops.flatMap(({ bar, tick, times }) => {
      const start = chart.bars[bar]?.startTick;
      const notes = chart.notes.flatMap((n, i) => (start !== undefined && n.tick === start + tick ? [i] : []));
      return notes.length > 0 ? [{ steps: [notes], stage: 'stop' as const, count: times, current: false, meter: chart.meterMap[0]! }] : [];
    }));
    this.own(view);

    // no plays yet, or no tricky spot: the plain staff says it, with no line of text
    if (plays.length === 0 || (sections.length === 0 && noteBar === null)) return;

    this.selected = Math.min(this.selected, sections.length - 1);
    sections.forEach((section, i) => {
      const card = layout.cards[i]!;
      // the speed is read from the section itself, the bar before it is only the way in
      const plan = withLeadIn(sectionPlan(plays, section.first, section.last), stops, opens);
      // numbered as printed: a pick-up is bar 0 (core_09.AC25)
      const bars = plan.first === plan.last ? t('analyze.bar', { n: printedBar(chart, plan.first) }) : t('analyze.bars', { first: printedBar(chart, plan.first), last: printedBar(chart, plan.last) });
      // one row: the bars (a tap chooses them and shows their graph); the chosen ones alone have Practise, with the proposed start tempo
      const barsWidth = Math.max(40, measure(drawnText(bars)) + 10);
      const practise = t('analyze.practise', { percent: plan.startPercent });
      const practiseWidth = Math.min(card.w - barsWidth - 4, Math.max(40, measure(drawnText(practise)) + 10));
      this.button({ x: card.x + barsWidth / 2, y: card.y + card.h / 2, width: barsWidth, height: card.h, label: bars, onClick: () => { this.selected = i; this.noteBar = null; this.page = pageOfBar(staffLayout.systems, section.first); this.redraw(); } }).setActive(i === this.selected);
      if (i === this.selected) this.button({
        x: card.x + card.w - practiseWidth / 2, y: card.y + card.h / 2, width: practiseWidth, height: card.h, label: practise,
        onClick: () => void this.practise({ chartId: this.chartId, section: { first: plan.first, last: plan.last }, percent: plan.startPercent, ramp: plan.ramp }),
      });
      // why these bars: the staff's hourglass where the student stops in them, when there is room between the two buttons
      const glass = hourglassShape(card.h - 4, C.gold), room = card.w - barsWidth - practiseWidth;
      if (room >= glass.width + 4 && stops.some((s) => s.bar >= section.first && s.bar <= section.last)) {
        this.root.add(new SharpImage(this, card.x + barsWidth + (room - glass.width) / 2, card.y + 2, glass, new Map(), this.root.scaleX).setName(`stops:${i}`));
      }
    });

    // the graph of the hottest bar of the chosen section, or of the bar of the note it was opened from
    const chosen = sections[this.selected];
    const hottest = noteBar ?? hottestBar(heat, chosen!.first, chosen!.last);
    this.label(layout.graphTitle.x, layout.graphTitle.y, t('analyze.graph', { n: printedBar(chart, hottest) }), C.gold, { maxWidth: layout.graphTitle.w });
    // under the cards what the graph cannot show: where the student stopped in that bar, though right, and in Tempo mode with hold
    // grading how many of its notes were let go too early over its plays (core_01 f3)
    const stopped = stops.filter((s) => s.bar === hottest).reduce<(typeof stops)[number] | null>((most, s) => (most === null || s.times > most.times ? s : most), null);
    const short = notesCutShort(plays.filter((play) => play.bar === hottest));
    const n = printedBar(chart, hottest);
    const said = [...(stopped ? [t('analyze.stopped', { n, times: stopped.times, of: stopped.of })] : []), ...(short ? [t('analyze.cutShort', { n, short })] : [])];
    const below = layout.cards[Math.max(0, sections.length - 1)]!;
    let y = below.y + below.h + 6;
    for (const line of said) y += this.label(below.x, y, line, C.white, { maxWidth: below.w }).height + 1;
    this.drawGraph(layout.plot, hottest, plays);
  }

  /** The piece's title, after the player's name where the teacher looks; or that the player cannot be opened here. */
  private heading(title: string): string {
    if (this.notice) return t(this.notice);
    const name = contextOf(this).profiles.profiles.find((p) => p.id === this.teacher)?.name;
    return name === undefined ? title : `${name}: ${title}`;
  }

  /** The plot: guide lines at 0, 50 and the ideal 100 percent (gold), a dot per play of the bar, oldest left. */
  private drawGraph(plot: Rect, bar: number, plays: readonly BarPlay[]): void {
    const graph = historyGraph(barSeries(plays, bar), plot);
    const box = createBitmap(plot.w + 2, plot.h + 2);
    const set = (x: number, y: number, color: number) => {
      const bx = x - plot.x + 1;
      const by = y - plot.y + 1;
      if (bx >= 0 && by >= 0 && bx < box.width && by < box.height) box.pixels[by * box.width + bx] = color;
    };
    box.pixels.fill(C.ink);
    for (const line of graph.lines) for (let x = plot.x; x < plot.x + plot.w; x += 2) set(x, line.y, line.percent === 100 ? C.gold : C.lock);
    for (const point of graph.points) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) set(point.x + dx, point.y + dy, point.mode === 'tempo' ? C.gold : C.blueLight);
    this.root.add(new PixelImage(this, plot.x - 1, plot.y - 1, box));
    for (const line of graph.lines) {
      const text = `${line.percent}%`;
      this.label(plot.x - 3 - measure(text), line.y - 3, text, line.percent === 100 ? C.gold : C.dim);
    }
    if (graph.total === 0) this.label(plot.x + 2, plot.y + 2, t('analyze.graphEmpty'), C.dim, { maxWidth: plot.w - 4 });
  }
}
