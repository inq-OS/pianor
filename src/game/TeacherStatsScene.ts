import type { Curriculum } from '../core/curriculum/curriculum';
import { DEFAULT_EVALUATION_RULES } from '../core/curriculum/evaluate';
import { playResultsFromLog } from '../core/curriculum/fromLog';
import { firstChoice, pieceStatistics, STATS_MODES, STATS_TEMPOS, STATS_WINDOWS, type HandShare, type PieceStatistics, type StatsChoice } from '../core/curriculum/pieceStatistics';
import type { PlayResult } from '../core/curriculum/play';
import { REGISTER } from '../core/layout/register';
import { histogramBars, scoreChart, spacedLabels } from '../core/layout/scoreChart';
import { fitScale, SMALLEST_BUTTON_SCALE } from '../core/text/fitText';
import { t } from '../core/text/strings';
import { dayString } from '../io/teacher/teacherDesk';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { pieceNames } from './pieceNames';
import { startScene } from './scenes';
import { dayAndMonth } from './teacher/dayAndMonth';
import { TeacherPage } from './TeacherPage';
import { C } from './ui/pixel/palette';
import { CHART_MARGIN, paintChartKey, paintHistogram, paintScoreChart, SCORE_CHART_PALETTE } from './ui/pixel/paint/scoreChart';

/** Whose piece, and the page of the Homework list it was opened from. */
export interface TeacherStatsData {
  player: string;
  piece: string;
  page?: number;
}

/** The picture's scale numbers at its left, the dates under it, and the block of numbers and choices under those (cells). */
const CHART = { scale: 20, dates: 10, under: 5 * REGISTER.row } as const;
/** The histogram's height and width (cells), and the gap between its bars in fine pixels. */
const HISTOGRAM = { h: 26, w: 126, gap: 4 } as const;
const KEY_WIDTH = 16;
const DAY_MS = 86_400_000;

/** The day a `dayNumber` stands for, as she reads it. */
const dateOf = (day: number): string => dayAndMonth(new Date(day * DAY_MS).toISOString().slice(0, 10));

/**
 * The statistics of one curriculum piece (ft_1_26.AC5), opened from its marks on Homework: every whole play's score over the
 * days with the goal, the trend and its band to the deadline; under it the median, mean, spread and histogram of the plays
 * she chooses to count, and how each hand does in them. The numbers are `core/curriculum/pieceStatistics.ts`. Read only.
 */
export class TeacherStatsScene extends TeacherPage {
  /** An administrative screen, no gameplay: the toolbar, no band. */
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private start: TeacherStatsData = { player: '', piece: '' };
  private read: { curriculum: Curriculum; plays: PlayResult[] } | null = null;
  private failed = false;
  private choice: StatsChoice | null = null;

  constructor() {
    super('teacherStats');
  }

  init(data: TeacherStatsData): void {
    this.start = data;
    this.read = null;
    this.failed = false;
    this.choice = null;
  }

  override create(): void {
    super.create();
    guardTeacher(this);
    const { start } = this;
    const { profiles, pieces } = contextOf(this);
    void Promise.all([profiles.curriculumOf(start.player), profiles.practiceLogOf(start.player).catch(() => null)]).then(([curriculum, log]) => {
      if (!this.scene.isActive() || this.start !== start) return;
      const bars = pieces.find(start.piece)?.chart.bars.length;
      if (curriculum === null || log === null || bars === undefined) this.failed = true;
      else {
        const plays = playResultsFromLog(log, start.piece, bars, (iso) => dayString(new Date(iso)), DEFAULT_EVALUATION_RULES);
        this.read = { curriculum, plays };
        this.choice = firstChoice(plays, start.piece);
      }
      this.redraw();
    });
  }

  protected override back(): void {
    const { player, page } = this.start;
    startScene(this, 'teacher', { player, view: 'homework', ...(page === undefined ? {} : { page }) });
  }

  /** The numbers as the page shows them; null while they are read, or when they cannot be. */
  get shown(): PieceStatistics | null {
    const { read, choice } = this;
    const set = read?.curriculum.pieces.find((p) => p.piece === this.start.piece);
    if (!read || !choice || !set) return null;
    return pieceStatistics(set, read.plays, dayString(new Date()), read.curriculum, DEFAULT_EVALUATION_RULES, choice);
  }

  protected draw(): void {
    this.sky();
    const book = this.register({ across: true });
    const { left } = book;
    const end = book.right.x + book.right.w;
    const { profiles, pieces } = contextOf(this);
    const name = profiles.profiles.find((p) => p.id === this.start.player)?.name ?? '';
    const nameAt = end - this.textWidth(name);
    this.label(nameAt, book.top, name, C.umberDark);
    this.label(left.x, book.top, pieceNames(pieces).fit(this.start.piece, nameAt - left.x - 8, (v) => this.textWidth(v)), C.gold);
    const top = book.top + REGISTER.row;
    if (this.failed) this.label(left.x, top, t('admin.failed'), C.redDark, { maxWidth: left.w });
    const stats = this.shown;
    if (stats === null || this.choice === null) return;
    const under = book.bottom - CHART.under;
    this.drawKey(stats, left.x, end, top);
    this.drawChart(stats, { x: left.x, end }, top + REGISTER.row - 1, under - CHART.dates - 2);
    this.drawNumbers(stats, { x: left.x, w: end - left.x }, under);
    const from = left.x + HISTOGRAM.w + 14;
    this.drawHistogram(stats, left.x, under + 2 * REGISTER.row);
    this.drawChoices(this.choice, { x: from, w: end - from }, under + 2 * REGISTER.row);
  }

  /** What the lines and the dots are, each beside its sign, with the goal's and the trend's numbers. */
  private drawKey(stats: PieceStatistics, x: number, end: number, y: number): void {
    const { expected, predicted, spread } = stats.status;
    const signs = [
      { what: 'goal', words: t('teacher.stats.goal', { n: expected }) },
      ...(predicted === null ? [] : [{ what: 'trend', words: t(stats.deadline < stats.today ? 'teacher.stats.trendNow' : 'teacher.stats.trend', { n: Math.round(predicted), spread: Math.round(spread ?? 0) }) } as const]),
      { what: 'counted', words: t('teacher.stats.counted') },
      ...(stats.plays.some((p) => !p.counted) ? [{ what: 'other', words: t('teacher.stats.other') } as const] : []),
    ] as const;
    const gap = 10, sign = KEY_WIDTH / 2 + 4;
    const scale = fitScale(signs.reduce((sum, s) => sum + this.textWidth(s.words), 0), end - x - signs.length * (sign + gap), SMALLEST_BUTTON_SCALE);
    for (const { what, words } of signs) {
      this.fineImage(Math.round(x * 2), y * 2 + 1, paintChartKey(what, KEY_WIDTH), SCORE_CHART_PALETTE);
      this.scaled(x + sign, y, words, C.umberDark, scale);
      x += sign + this.textWidth(words) * scale + gap;
    }
  }

  private drawChart(stats: PieceStatistics, line: { x: number; end: number }, top: number, bottom: number): void {
    const x = line.x + CHART.scale;
    const plot = { x: x * 2, y: top * 2, w: (line.end - x) * 2, h: (bottom - top) * 2 };
    const chart = scoreChart(stats, stats.status.expected, plot);
    this.fineImage(plot.x - CHART_MARGIN, plot.y - CHART_MARGIN, paintScoreChart(chart, plot), SCORE_CHART_PALETTE);
    for (const { value, y } of chart.guides) {
      const text = String(value);
      this.scaled(x - 4 - this.textWidth(text) * SMALLEST_BUTTON_SCALE, y / 2 - 3.5, text, C.umberDark, SMALLEST_BUTTON_SCALE);
    }
    // the deadline's date first, then today, then where the picture begins: one that would touch another is left out
    const dates = [
      { at: chart.deadlineX / 2, text: t('teacher.stats.due', { day: dateOf(stats.deadline) }), color: C.ink },
      { at: chart.todayX / 2, text: t('teacher.stats.today'), color: C.umberDark },
      { at: x, text: dateOf(chart.firstDay), color: C.umberDark },
    ];
    const xs = spacedLabels(dates.map((d) => ({ at: d.at, width: this.textWidth(d.text) * SMALLEST_BUTTON_SCALE })), x, line.end, 6);
    dates.forEach((d, i) => { if (xs[i] !== null) this.scaled(xs[i]!, bottom + 2, d.text, d.color, SMALLEST_BUTTON_SCALE); });
  }

  /** The middle, the mean and the spread of the plays counted; then how each hand does in them, right the first time and, from Tempo mode, on time. */
  private drawNumbers(stats: PieceStatistics, page: { x: number; w: number }, top: number): void {
    const { count, median, mean, spread } = stats.stats;
    if (count === 0) {
      // never played whole, or only the choices leave nothing to count
      this.note(page, top, t(this.read?.plays.length ? 'teacher.stats.noneChosen' : 'teacher.stats.none'), C.umberDark);
      return;
    }
    const n = (value: number | null) => (value === null ? '-' : String(Math.round(value)));
    const said = (key: 'teacher.stats.right' | 'teacher.stats.left', share: HandShare | undefined) =>
      share === undefined ? [] : [`${t(key)} ${t('teacher.stats.share', { n: share.right })}${share.onTime === null ? '' : `, ${t('teacher.stats.onTime', { n: share.onTime })}`}`];
    const hands = [...said('teacher.stats.right', stats.hands.right), ...said('teacher.stats.left', stats.hands.left)].join('   ');
    [t('teacher.stats.numbers', { count, median: n(median), mean: n(mean), spread: n(spread) }), hands].forEach((line, i) => {
      if (line) this.scaled(page.x, top + i * REGISTER.row, line, C.ink, fitScale(this.textWidth(line), page.w, SMALLEST_BUTTON_SCALE));
    });
  }

  /** The plays counted by their score, ten points a bar, each with how many. */
  private drawHistogram(stats: PieceStatistics, x: number, top: number): void {
    const small = SMALLEST_BUTTON_SCALE;
    const base = top + HISTOGRAM.h;
    // room over the tallest for its number, and for what the bars are
    const height = HISTOGRAM.h * 2 - 22;
    this.scaled(x, top - 5, t('teacher.stats.histogram'), C.umberDark, small);
    const bars = histogramBars(stats.stats.histogram, HISTOGRAM.w * 2, height, HISTOGRAM.gap);
    this.fineImage(x * 2, base * 2 - height, paintHistogram(bars, height), SCORE_CHART_PALETTE);
    bars.forEach((bar, i) => {
      const middle = x + (bar.x + bar.w / 2) / 2;
      if (bar.count > 0) this.scaled(middle - (this.textWidth(String(bar.count)) * small) / 2, base - bar.h / 2 - 8, String(bar.count), C.ink, small);
      // the points a bar begins at
      const from = String(i * 10);
      this.scaled(middle - (this.textWidth(from) * small) / 2, base + 2, from, C.umberDark, small);
    });
  }

  /** What is counted: which plays, in which mode, from which tempo; one press each. */
  private drawChoices(choice: StatsChoice, page: { x: number; w: number }, top: number): void {
    const choose = (change: Partial<StatsChoice>) => {
      this.choice = { ...choice, ...change };
      this.redraw();
    };
    const rows = [
      STATS_WINDOWS.map((window) => ({ label: t(`teacher.stats.window.${window}`), chosen: choice.window === window, onClick: () => choose({ window }) })),
      STATS_MODES.map((mode) => ({ label: t(`teacher.stats.mode.${mode}`), chosen: choice.mode === mode, onClick: () => choose({ mode }) })),
      STATS_TEMPOS.map((minTempo) => ({ label: minTempo === 0 ? t('teacher.stats.tempo.any') : t('teacher.stats.tempo.from', { n: minTempo }), chosen: choice.minTempo === minTempo, onClick: () => choose({ minTempo }) })),
    ];
    rows.forEach((row, i) => this.choiceBoxes(page, page.x, top + i * REGISTER.row, row));
  }
}
