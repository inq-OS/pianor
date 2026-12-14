import { midiToSpelling } from '../core/chart/pitch';
import { noteLabel } from '../core/text/noteName';
import { t } from '../core/text/strings';
import { earStats, type EarIntervalRow } from '../core/trainer/earStats';
import { daysBefore, RECORD_WINDOWS, type ItemRow, type PracticeRecord, type RecordWindow } from '../core/trainer/practiceRecord';
import { intervalLabel } from '../core/trainer/trainerItems';
import { dayString } from '../io/teacher/teacherDesk';
import { contextOf } from './context';
import { panelBitmap } from './ui/pixel/frames';
import { C, PALETTE } from './ui/pixel/palette';
import { PixelImage } from './ui/pixel/PixelObjects';
import { PixelScene } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { CANCELLED, closeOverlay, settleOverlay } from './scenes';

const DIM_ALPHA = 0.8;
const PAD = 6;
const ROW = 9;
/** The share missed and the answer time, as a record page writes them: `25%`, `1.3s`, a dash for none. */
export const missText = (row: Pick<ItemRow, 'missShare'>): string => `${Math.round(row.missShare * 100)}%`;
export const timeText = (row: Pick<ItemRow, 'medianMs'>): string => (row.medianMs === null ? '-' : `${(row.medianMs / 1000).toFixed(1)}s`);

/**
 * What the ear trainer's record says (ft_1_10.AC19), an overlay over the paused trainer: each note, and each interval with how
 * the same interval went from every first note, over the last 7 or 30 days or all. Numbers only: asked, share missed, median
 * answer time, and for an interval the quiz's share missed. Read from the practice record the trainers keep (ft_1_51).
 */
export class EarStatsScene extends PixelScene {
  protected override framed = false;
  protected override keyboardNavigation = true;
  protected override sharpText = true;
  private book: PracticeRecord | null = null;
  private window: RecordWindow = 30;
  private page: 'notes' | 'intervals' = 'notes';
  private chosen: number | null = null;
  /** The cells as drawn, for tests. */
  cellsShown: string[] = [];

  constructor() {
    super('earStats');
  }

  override create(): void {
    this.scene.bringToTop();
    this.events.once('shutdown', () => settleOverlay('earStats', CANCELLED, this));
    void contextOf(this).profiles.practiceRecordOf().then((book) => {
      if (!this.scene.isActive()) return;
      this.book = book;
      this.redraw();
    });
    super.create();
  }

  protected override back(): void {
    closeOverlay(this, 'earStats', 'closed');
  }

  private name(midi: number): string {
    const spelling = midiToSpelling(midi);
    return `${noteLabel(spelling, contextOf(this).profiles.noteNaming)}${spelling.octave}`;
  }

  protected draw(): void {
    const { width, height, scale } = this.px;
    this.root.add(this.add.rectangle(0, -this.mainTop / scale, width, height + this.mainTop / scale, PALETTE[C.duskDeep], DIM_ALPHA).setOrigin(0, 0));
    const left = 4;
    const panelWidth = width - 8;
    this.root.add(new PixelImage(this, left, 4, panelBitmap(panelWidth, height - 8, 'panel')));
    this.cellsShown = [];
    let y = 4 + PAD;
    // the pages and the days read
    (['notes', 'intervals'] as const).forEach((page, i) => {
      this.button({ x: left + PAD + 30 + i * 64, y: y + 7, width: 60, height: 14, labelWidth: 56, label: t(page === 'notes' ? 'ear.stats.notes' : 'ear.stats.intervals'), look: 'tab', onClick: () => { this.page = page; this.redraw(); } }).setActive(this.page === page);
    });
    const close = left + panelWidth - PAD - 9;
    RECORD_WINDOWS.forEach((w, i) => {
      this.button({ x: close - 14 - (RECORD_WINDOWS.length - i) * 46 + 23, y: y + 7, width: 44, height: 14, labelWidth: 40, label: w === null ? t('teacher.notes.all') : t('teacher.notes.days', { n: w }), look: 'tab', onClick: () => { this.window = w; this.redraw(); } }).setActive(this.window === w);
    });
    this.button({ x: close, y: y + 7, width: 18, height: 14, label: t('card.close'), icon: TOOL_ICONS.tick, iconOnly: true, onClick: () => this.back() });
    y += 20;
    if (!this.book) return;
    const since = this.window === null ? null : daysBefore(dayString(new Date()), this.window);
    const stats = earStats(this.book, since);
    if (stats.notes.length === 0 && stats.intervals.length === 0) {
      this.label(left + PAD, y, t('ear.stats.none'), C.gold);
      return;
    }
    if (this.page === 'notes') this.drawNotes(stats.notes.map((n) => ({ name: this.name(n.midi), row: n.row })), left + PAD, y, panelWidth - 2 * PAD, height - 8 - y);
    else this.drawIntervals(stats.intervals, left + PAD, y, panelWidth - 2 * PAD);
  }

  /** Rows of name, asked, share missed and median time in as many columns as fit. */
  private drawNotes(rows: readonly { name: string; row: ItemRow }[], x: number, y: number, w: number, h: number): void {
    const perColumn = Math.max(1, Math.floor(h / ROW) - 1);
    const columns = Math.max(1, Math.ceil(rows.length / perColumn));
    const columnWidth = Math.floor(w / columns);
    rows.forEach(({ name, row }, i) => {
      const cx = x + Math.floor(i / perColumn) * columnWidth;
      const cy = y + (i % perColumn) * ROW;
      const text = `${name}  ${row.asked}  ${missText(row)}  ${timeText(row)}`;
      this.label(cx, cy, text, row.missShare >= 0.5 ? C.gold : C.white, { sharp: true });
      this.cellsShown.push(text);
    });
  }

  /** The intervals as a grid to choose from; under it, how the chosen one went from each first note. */
  private drawIntervals(intervals: readonly EarIntervalRow[], x: number, y: number, w: number): void {
    const columns = 3;
    const cellW = Math.floor(w / columns);
    const cellH = 11;
    if (this.chosen === null || !intervals.some((i) => i.semitones === this.chosen)) this.chosen = intervals[0]?.semitones ?? null;
    intervals.forEach((interval, i) => {
      const row = interval.row;
      const text = `${intervalLabel(interval.semitones)}  ${row ? `${row.asked}  ${missText(row)}` : '-'}${interval.quiz ? `  #${missText(interval.quiz)}` : ''}`;
      this.cellsShown.push(text);
      this.button({ x: x + (i % columns) * cellW + cellW / 2, y: y + Math.floor(i / columns) * (cellH + 1) + cellH / 2, width: cellW - 2, height: cellH, label: text, look: 'tab', keepCase: true, sharp: true, onClick: () => { this.chosen = interval.semitones; this.redraw(); } }).setActive(interval.semitones === this.chosen);
    });
    const shown = intervals.find((i) => i.semitones === this.chosen);
    if (!shown) return;
    let ry = y + Math.ceil(intervals.length / columns) * (cellH + 1) + 6;
    this.label(x, ry, `${intervalLabel(shown.semitones)}  ${t('ear.stats.fromEach')}`, C.gold, { sharp: true });
    ry += ROW + 2;
    const cells = shown.byRoot.map(({ midi, row }) => `${this.name(midi)}  ${row.asked}  ${missText(row)}  ${timeText(row)}`);
    cells.forEach((text, i) => {
      this.label(x + (i % 4) * cellW, ry + Math.floor(i / 4) * ROW, text, C.white, { sharp: true });
      this.cellsShown.push(text);
    });
  }
}
