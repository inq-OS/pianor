import { lastDays, playedLately, type BarMark, type PlayedPiece } from '../core/analysis/weekPlay';
import { printedBar } from '../core/chart';
import { pageOf } from '../core/layout/paging';
import { flowLine, placeColumns, REGISTER, registerRows, type RegisterLayout } from '../core/layout/register';
import { weekBars } from '../core/layout/weekBars';
import type { Medal, PieceStatus, StatusColour } from '../core/curriculum/play';
import { clipToWidth } from '../core/text/clip';
import { fitScale, noteLines, SMALLEST_BUTTON_SCALE, SMALLEST_SCALE } from '../core/text/fitText';
import type { Curriculum, CurriculumPiece } from '../core/curriculum/curriculum';
import { language } from '../core/text/language';
import { t } from '../core/text/strings';
import { markStudioOpen } from '../studio/gate';
import { stuckNow } from '../core/learn/stepRows';
import { formatBarList } from '../core/piece/barList';
import { EMPTY_PRACTICE_LOG, type PracticeLog } from '../core/progression';
import { lastLesson } from '../core/curriculum/calendar';
import { practiceMinutesOn } from '../core/progression/practiceTime';
import { dayString } from '../io/teacher/teacherDesk';
import { teacherStatuses } from './teacher/teacherStatuses';
import { guardTeacher, leaveFor } from './adminGuard';
import { contextOf } from './context';
import { pieceNames, type PieceNames } from './pieceNames';
import { dayAndMonth } from './teacher/dayAndMonth';
import { giving } from './teacher/giving';
import { keyLightsOnDevice } from './keyLightsOnDevice';
import { startScene } from './scenes';
import { C } from './ui/pixel/palette';
import { barBoxes, BAR_MARK_PALETTE, inkDot } from './ui/pixel/paint/register';
import { type ToolbarItem } from './ui/pixel/PixelScene';
import { TeacherPage } from './TeacherPage';
import { ICONS } from './ui/pixel/iconArt';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { LOCK } from './ui/pixel/sprites';
import { SharpImage } from './ui/sharp/SharpImage';
import { ellipse, text } from './ui/sharp/shapes';

/** The teacher's three pages of a player: what was played this week, the pieces set, and how the game is set up for them. */
export type TeacherView = 'week' | 'homework' | 'setup';
const VIEWS = ['week', 'homework', 'setup'] as const satisfies readonly TeacherView[];

/** Which player the teacher is looking at, which of the pages, and the page of its list. */
export interface TeacherData {
  player?: string;
  view?: TeacherView;
  page?: number;
}

/** A player's name in the row of names at the head of the left page: its height, and the room between two names. */
const NAME = { h: 11, gap: 8 } as const;
/** The room between the names and the table's headings. */
const UNDER_NAMES = 3;
/** The dot of a piece's status at the line's start, the room it takes, and its medal's dot, in fine pixels and cells. */
const DOT = { fine: 11, cells: 8 } as const;
const MEDAL = { fine: 9, cells: 7 } as const;
/** The mark of a piece the student is stuck in now (ft_1_64 rule 18), and the room it takes after the name. */
const STUCK = { size: 8, cells: 11 } as const;
/** The room between two columns of marks, and between a column's words and the rule before it. */
const COLUMN = { gap: 8, rule: 4 } as const;
/** The room at the end of a line of marks for the arrow that says it opens. */
const OPENS = 6;
/** Bare paper between a piece's name and the rule before its date. */
const NAME_ROOM = 9;
/** How far in from its box a line written as an ink button starts (`PixelButton`, left aligned): the box starts that much before the name. */
const INK_INDENT = 6;
/** The columns on the right page, after the piece and its date on the left (ft_1_26.AC2): a class register's marks. */
const MARKS = ['priority', 'level', 'expected', 'predicted', 'delta'] as const;
type Column = 'piece' | 'deadline' | (typeof MARKS)[number];
/** A medal's dot after the piece's name (d139). */
const MEDAL_COLOUR: Readonly<Record<Medal, number>> = { bronze: C.orange, silver: C.cream, gold: C.gold };

/** The colour of a status's dot (d139): purple under 3 plays, green by how near the target, strong green when retained. */
const SWATCH_COLOUR: Readonly<Record<StatusColour, number>> = { purple: C.purple, green: C.leafLight, strongGreen: C.green };
const STATUS_COLOURS = ['purple', 'green', 'strongGreen'] as const satisfies readonly StatusColour[];

/** How many days This week looks back, today among them. */
const WEEK_DAYS = 7;
/** This week's columns from the page's right edge: the arrow of a line that opens, the date due and the days played; the bars start on the right of the name. */
const WEEK = { name: 118, due: 36, days: 32, arrow: 8, gap: 6 } as const;
const BAR_MARKS = ['right', 'missed', 'often'] as const satisfies readonly BarMark[];
/** The height of a bar's box in a ruled line, and of the key's, in fine pixels. */
const BOX_ROWS = 20;

/** A line of This week: a piece played, or one set and not played. */
type WeekRow = PlayedPiece & { readonly due: string | null };

/** A number of a status, or a dash when there is none yet. */
const shown = (value: number | null): string => (value === null ? '-' : String(Math.round(value)));

/**
 * The teacher's screen behind the academic hat (ft_1_26), three pages behind three tabs at its head, the players under them:
 *
 * - This week (AC12), where the hat opens: every piece played in the last seven days, each bar coloured by how it went, then
 *   the pieces set and not played. A piece opens on the Analyze screen.
 * - Homework: the chosen player's curriculum pieces, most urgent first, each with its colour, deadline, priority, level,
 *   expected level, predicted level at the deadline and delta (AC2), measured from the player's practice log by the queries
 *   (`teacherStatuses`). A piece's name opens it for setting; Add puts a new one on (AC3).
 * - Settings: how the game is set up for this player, a line a page with what it is for.
 *
 * Each page's tools stand on its toolbar with their words. An adult's page, so a list with words (as the admin page). Stays
 * open 30 minutes after the last press, or until the lock. Written in her register (d145): ruled lines, no book.
 */
export class TeacherScene extends TeacherPage {
  /** An administrative screen, no gameplay: the toolbar, no band. */
  protected override keepsToolbar = true;
  /** No player here (d088): the toolbar shows no name, rank, XP or settings. */
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private player = '';
  private view: TeacherView = 'week';
  private page = 0;
  /** What was played in the last days, and on how many days for how many minutes; null while it is read. */
  private week: { rows: WeekRow[]; days: number; minutes: number } | null = null;
  /** The chosen player's curriculum and its statuses, most urgent first; null while they are read (or when they cannot be). */
  private curriculum: Curriculum | null = null;
  private statuses: PieceStatus[] | null = null;
  /** The pieces the player is stuck in now, in Learn's Notes or Pulse (ft_1_64 rule 18). */
  private stuck: ReadonlySet<string> = new Set();
  private failed = false;

  constructor() {
    super('teacher');
  }

  init(data?: TeacherData): void {
    this.player = data?.player ?? '';
    // back from one of a player's pages she is on the page she left; the hat opens This week, or the list a given piece waits for
    this.view = data?.view ?? (data?.player ? this.view : giving.piece ? 'homework' : 'week');
    this.week = null;
    this.page = data?.page ?? 0;
    this.curriculum = null;
    this.statuses = null;
    this.stuck = new Set();
    this.failed = false;
  }

  override create(): void {
    const { profiles, pieces } = contextOf(this);
    if (!profiles.profiles.some((p) => p.id === this.player)) this.player = profiles.profile.id;
    super.create();
    guardTeacher(this);
    const { player, visit } = this;
    void Promise.all([profiles.curriculumOf(player), profiles.bookSourcesOf(player).catch(() => null)]).then(([curriculum, sources]) => {
      if (this.visit !== visit) return;
      const log = sources?.practice ?? null;
      this.stuck = new Set(Object.entries(sources?.learning ?? {}).flatMap(([piece, progress]) => (stuckNow(progress) ? [piece] : [])));
      if (curriculum === null) this.failed = true;
      else {
        const today = dayString(new Date());
        this.curriculum = curriculum;
        this.week = log === null ? null : this.weekOf(log, curriculum, today);
        this.statuses = teacherStatuses(curriculum, log ?? EMPTY_PRACTICE_LOG, (id) => pieces.find(id)?.chart.bars.length, today, (iso) => dayString(new Date(iso)));
      }
      this.redraw();
    });
  }

  protected override back(): void {
    // leaving the teacher's screen lets a given piece go: it never waits for the next one who opens it
    giving.piece = null;
    leaveFor(this, 'teacher');
  }

  /** The pieces played in the last seven days, then the pieces set and not played (ft_1_26.AC12), the soonest due first. */
  private weekOf(log: PracticeLog, curriculum: Curriculum, today: string): NonNullable<TeacherScene['week']> {
    const { pieces } = contextOf(this);
    const dayOf = (iso: string) => dayString(new Date(iso));
    const barsOf = (id: string) => pieces.find(id)?.chart.bars.length;
    const days = lastDays(today, WEEK_DAYS);
    const due = new Map(curriculum.pieces.map((p) => [p.piece, p.deadline]));
    const played = playedLately(log, days, dayOf, barsOf);
    const seen = new Set(played.map((p) => p.piece));
    const idle = curriculum.pieces.filter((p) => !seen.has(p.piece)).sort((a, b) => a.deadline.localeCompare(b.deadline))
      .map((p) => ({ piece: p.piece, days: 0, bars: Array.from({ length: barsOf(p.piece) ?? 0 }, () => null), missed: [] }));
    const minutes = practiceMinutesOn(log, days, dayOf);
    const playedOn = new Set(log.bars.map((b) => dayOf(b.at)));
    return {
      rows: [...played, ...idle].map((p) => ({ ...p, due: due.get(p.piece) ?? null })),
      days: days.filter((d) => playedOn.has(d)).length, minutes: Math.round(minutes.reduce((sum, m) => sum + m, 0)),
    };
  }

  protected draw(): void {
    this.sky();
    const book = this.register({ across: true });
    const { left } = book;
    const below = this.drawPlayers(this.drawTabs(book), left);
    // a log that cannot be read says so on its own page; the pieces set still stand on theirs
    if (this.failed || (this.view === 'week' && this.curriculum !== null && this.week === null)) this.label(left.x, below, t('admin.failed'), C.dim, { maxWidth: left.w });
    else if (this.view === 'week') this.drawWeek(book, below);
    else if (this.view === 'homework') {
      this.drawAdd(book);
      this.drawHomework(book, this.drawGiving(below, left));
    }
    else this.drawSetup(book, below);
  }

  /** The three pages at the head, the one open filled, and the lesson studio, for every player at once, at the right end (ft_1_43 rule 2). */
  private drawTabs(book: RegisterLayout): number {
    // two rows higher than a ruled line, for the letters that hang under it
    const y = book.top + 6, height = REGISTER.row + 2;
    let x = book.left.x;
    for (const view of VIEWS) {
      const label = t(`teacher.view.${view}`), width = this.textWidth(label) + 14;
      this.button({ x: x + width / 2, y, width, height, look: 'ink', inkBox: true, inkFilled: true, label, labelWidth: width - 6, onClick: () => startScene(this, 'teacher', { player: this.player, view }) }).setActive(view === this.view);
      x += width + 5;
    }
    const studio = t('teacher.studio'), width = this.textWidth(studio) + 12;
    this.button({ x: book.right.x + book.right.w - width / 2, y, width, height, look: 'ink', inkBox: true, label: studio, labelWidth: width - 6, onClick: () => this.openStudio() });
    return y + REGISTER.row;
  }

  /** This week (ft_1_26.AC12): a ruled line a piece, its bars coloured by how they went, the days it was played on and the date it is due. */
  private drawWeek(book: RegisterLayout, top: number): void {
    const { week } = this;
    if (week === null) return;
    const { left, right } = book;
    const end = right.x + right.w;
    if (week.days > 0) {
      const said = t('teacher.week.played', { days: week.days, of: WEEK_DAYS, minutes: week.minutes });
      this.label(end - this.textWidth(said), book.top + REGISTER.row + 6, said, C.umberDark);
    }
    // what was written of the last lesson, where the next one starts from (ft_1_26.AC4): a press opens that day
    const lesson = this.curriculum === null ? null : lastLesson(this.curriculum, dayString(new Date()));
    if (lesson !== null) {
      const said = t('teacher.week.lesson', { day: dayAndMonth(lesson.day), text: lesson.text });
      const { lines, scale } = noteLines(said, end - left.x, (v) => this.textWidth(v));
      const height = REGISTER.row * lines.length;
      lines.forEach((line, i) => this.scaled(left.x, top + 2 + i * REGISTER.row, line, C.ink, scale));
      this.button({
        x: (left.x - INK_INDENT + end) / 2, y: top - 1 + height / 2, width: end - left.x + INK_INDENT, height, look: 'ink', iconOnly: true, label: said,
        onClick: () => startScene(this, 'teacherCalendar', { player: this.player, day: lesson.day }),
      });
      top += height;
    }
    if (week.rows.length === 0) {
      this.note({ x: left.x, w: end - left.x }, top + 2, t('teacher.week.none'), C.dim);
      return;
    }
    const due = end - WEEK.arrow - WEEK.due;
    const at = { bars: left.x + WEEK.name, days: due - WEEK.gap - WEEK.days, due, end };
    const barsRoom = at.days - WEEK.gap - at.bars;
    for (const key of ['bars', 'days', 'due'] as const) this.label(at[key], top + 2, t(`teacher.week.${key}`), C.umberDark);
    const first = top + REGISTER.row;
    const fit = registerRows(first, book.bottom - REGISTER.row, REGISTER.row);
    const slice = pageOf(week.rows.length, this.page, { singlePageMax: fit.single, perPage: fit.paged });
    const rows = week.rows.slice(slice.first, slice.first + slice.count);
    // one table over both columns: no gutter
    this.ruling({ ...book, left: { x: left.x, w: end - left.x }, right: { x: end, w: 0 } }, Array.from({ length: rows.length + 1 }, (_, i) => first + i * REGISTER.row - 2), [], top, top);
    const names = pieceNames(contextOf(this).pieces);
    rows.forEach((row, i) => this.drawWeekRow(row, names, first + i * REGISTER.row, at, barsRoom, left.x));
    this.drawMarksKey({ x: left.x, w: end - left.x }, first + rows.length * REGISTER.row + 2, rows.some((r) => r.missed.length > 0 && !weekBars(r.bars.length, barsRoom).numbered), rows.some((r) => this.stuck.has(r.piece)));
    if (slice.paged) this.pager(slice, (page) => startScene(this, 'teacher', { player: this.player, view: 'week', page }));
  }

  private drawWeekRow(row: WeekRow, names: PieceNames, y: number, at: { bars: number; days: number; due: number; end: number }, barsRoom: number, x: number): void {
    const chart = contextOf(this).pieces.find(row.piece)?.chart;
    const stuck = this.stuck.has(row.piece);
    const room = at.bars - x - WEEK.gap - (stuck ? STUCK.cells : 0);
    // a long name in smaller letters before it is cut: a book piece's number stands at its end
    const name = names.fit(row.piece, (room - 1) / SMALLEST_BUTTON_SCALE, (v) => this.textWidth(v));
    this.button({
      // the whole line, bars and all
      x: (x - INK_INDENT + at.end) / 2, y: y + 4, width: at.end - x + INK_INDENT, height: REGISTER.row, look: 'ink', align: 'left', label: name, labelWidth: room, disabled: !chart,
      // a piece not played has nothing to analyse: it opens on what was set
      onClick: () => (row.days > 0 ? startScene(this, 'analyze', { chartId: row.piece, teacher: this.player }) : startScene(this, 'teacherPiece', { player: this.player, piece: row.piece })),
    });
    if (stuck) this.drawStuck(x + this.textWidth(name) * fitScale(this.textWidth(name), room, SMALLEST_BUTTON_SCALE) + 3, y);
    const played = row.days > 0;
    this.label(at.days, y, played ? String(row.days) : '-', played ? C.ink : C.dim);
    const due = row.due === null ? '-' : dayAndMonth(row.due);
    this.scaled(at.due, y, due, row.due === null ? C.dim : C.ink, fitScale(this.textWidth(due), WEEK.due - 2, SMALLEST_BUTTON_SCALE));
    if (!chart) return;
    this.label(at.end - this.textWidth('›'), y, '›', C.ink);
    const bars = weekBars(row.bars.length, barsRoom);
    if (bars.strip > 0) this.fineImage(at.bars * 2, y * 2 - 2, barBoxes(row.bars, bars, BOX_ROWS), BAR_MARK_PALETTE);
    if (bars.numbered) {
      row.bars.forEach((mark, bar) => {
        const n = String(printedBar(chart, bar));
        const scale = SMALLEST_BUTTON_SCALE;
        this.scaled(at.bars + (bar * bars.step + bars.width / 2) / 2 - (this.textWidth(n) * scale) / 2, y, n, mark === null ? C.dim : C.ink, scale);
      });
    } else if (row.missed.length > 0) {
      const from = at.bars + bars.strip + 4;
      const worst = formatBarList(row.missed, chart);
      const scale = fitScale(this.textWidth(worst), at.bars + barsRoom - from, SMALLEST_BUTTON_SCALE);
      this.scaled(from, y, this.wholeRanges(row.missed.map((r) => formatBarList([r], chart)), (at.bars + barsRoom - from) / scale), C.redDark, scale);
    }
  }

  /** The mark of a piece the student is stuck in now: a red disc with !, at (`x`, `y`) of a line's letters. */
  private drawStuck(x: number, y: number): void {
    const { size } = STUCK, r = size / 2;
    this.root.add(new SharpImage(this, x, y - 0.5, { width: size, height: size, parts: [ellipse(r, r, r, r, { fill: C.redDark }), text('!', r, size * 0.2, size * 0.6, C.white)] }, new Map(), this.root.scaleX).setName('stuck'));
  }

  /** As many of the ranges, the worst first, as fit `room`: never half a number. */
  private wholeRanges(ranges: readonly string[], room: number): string {
    let shown = ranges[0] ?? '';
    for (const range of ranges.slice(1)) {
      if (this.textWidth(`${shown}, ${range}`) > room) break;
      shown = `${shown}, ${range}`;
    }
    return shown;
  }

  /** What the bars' marks say, a box and its words each, under the list. */
  private drawMarksKey(line: { x: number; w: number }, y: number, numbers: boolean, stuck: boolean): void {
    const boxes = [...BAR_MARKS.map((mark) => ({ mark, words: t(`teacher.week.${mark}`) })), { mark: null, words: t('teacher.week.unplayed') }];
    // the red numbers beside a long piece's strip, said in their own red
    const worst = numbers ? t('teacher.week.worst') : '';
    const stuckWords = stuck ? t('teacher.key.stuck') : '';
    const written = [...boxes.map((b) => b.words), worst, stuckWords].reduce((sum, w) => sum + this.textWidth(w), 0) * SMALLEST_BUTTON_SCALE;
    const gap = Math.min(10, (line.w - written - (boxes.length + (stuck ? 1 : 0)) * 10) / (boxes.length + (stuck ? 1 : 0)));
    let x = line.x;
    for (const { mark, words } of boxes) {
      this.fineImage(Math.round(x * 2), y * 2 - 1, barBoxes([mark], { step: 16, width: 16 }, 18), BAR_MARK_PALETTE);
      this.scaled(x + 10, y, words, C.umberDark, SMALLEST_BUTTON_SCALE);
      x += 10 + this.textWidth(words) * SMALLEST_BUTTON_SCALE + gap;
    }
    if (numbers) this.scaled(x, y, worst, C.redDark, SMALLEST_BUTTON_SCALE);
    if (stuck) this.drawStuckKey(numbers ? x + this.textWidth(worst) * SMALLEST_BUTTON_SCALE + gap : x, y);
  }

  /** What the mark of `drawStuck` says, under the list. */
  private drawStuckKey(x: number, y: number): void {
    this.drawStuck(x, y);
    this.scaled(x + STUCK.size + 2, y, t('teacher.key.stuck'), C.umberDark, SMALLEST_BUTTON_SCALE);
  }

  /** How the game is set up for this player: a line a page, its button and what it is for. */
  private drawSetup(book: RegisterLayout, top: number): void {
    const ready = this.curriculum !== null;
    const lines = [
      // the characters for this player: on, days, how often, piece, neediness; the wanderers sent (ft_1_37)
      { key: 'cast', to: 'teacherCast', disabled: !ready },
      // the key-light policy for this player's teaching runs (ft_Y_06 rule 6), only where the device lights keys (rule 8)
      ...(keyLightsOnDevice(contextOf(this)) ? [{ key: 'keys', to: 'teacherKeyLights', disabled: !ready } as const] : []),
      // a young player: the key light after a wait, colour notes (ft_1_61)
      { key: 'young', to: 'teacherYoung', disabled: !ready },
      { key: 'learnHelp', to: 'teacherLearnHelp', disabled: false },
      // First sight: a focus and passages a day, and the passages read (ft_1_49 rule 13)
      { key: 'sight', to: 'teacherSight', disabled: !ready },
      // Kiur's placing round: when it comes, what it found, its levels taken back (ft_1_74)
      { key: 'startLevels', to: 'teacherStartLevels', disabled: false },
    ] as const;
    const width = Math.max(...lines.map(({ key }) => this.textWidth(t(`teacher.${key}`)))) + 14;
    const x = book.left.x, note = { x: x + width + 8, w: book.right.x + book.right.w - x - width - 8 };
    lines.forEach(({ key, to, disabled }, i) => {
      const y = top + 4 + i * (REGISTER.row + 5);
      const label = t(`teacher.${key}`);
      this.button({ x: x + width / 2, y: y + 4, width, height: REGISTER.row + 3, look: 'ink', inkBox: true, label, labelWidth: width - 6, disabled, onClick: () => startScene(this, to, { player: this.player }) });
      this.note(note, y, t(`teacher.setup.${key}`), C.umberDark);
    });
  }

  /** A piece put on this player's curriculum (AC3), beside the names: the page's first tool stands by its list. */
  private drawAdd(book: RegisterLayout): void {
    const label = t('teacher.add'), width = this.textWidth(label) + 12;
    this.button({
      x: book.right.x + book.right.w - width / 2, y: book.top + REGISTER.row + 10, width, height: REGISTER.row, look: 'ink', inkBox: true, label, labelWidth: width - 6,
      // no curriculum read, nothing to put it on
      disabled: this.curriculum === null, onClick: () => startScene(this, 'teacherPiece', { player: this.player }),
    });
  }

  /** The curriculum pieces (AC2), most urgent first: a ruled line a piece. */
  private drawHomework(book: RegisterLayout, below: number): void {
    const { pieces } = contextOf(this);
    const { left } = book;
    const { statuses, curriculum } = this;
    if (statuses === null || curriculum === null) return;
    if (statuses.length === 0) {
      const lines = this.ruledText(left, below, t('teacher.empty'), C.dim);
      this.note(left, below + lines * REGISTER.row, t('teacher.empty.add'), C.dim);
      return;
    }
    const first = below + REGISTER.row;
    // a line kept under the list for the key of the dots
    const fit = registerRows(first, book.bottom - REGISTER.row, REGISTER.row);
    const slice = pageOf(statuses.length, this.page, { singlePageMax: fit.single, perPage: fit.paged });
    const byPiece = new Map(curriculum.pieces.map((p) => [p.piece, p]));
    const names = pieceNames(pieces);
    const rows = statuses.slice(slice.first, slice.first + slice.count).map((status) => ({ status, cells: rowCells(status, byPiece.get(status.piece)!, names.whole(status.piece)) }));
    const at = this.columnsOf(book, rows.map((r) => r.cells));
    // the headings over the ruling, the ruling under every line the page holds, then a line a piece
    for (const key of ['deadline', ...MARKS] as const) this.label(at[key], below + 2, t(`teacher.col.${key}`), C.umberDark);
    const lines = slice.paged ? fit.paged : fit.single;
    const rules = Array.from({ length: lines + 1 }, (_, i) => first + i * REGISTER.row - 2);
    // the red margin runs between the status dots and the names, clear of both
    this.ruling(book, rules, [at.deadline - COLUMN.rule, ...at.rules], below, first + lines * REGISTER.row - 2);
    rows.forEach(({ status, cells }, i) => {
      const y = first + i * REGISTER.row;
      const stuck = this.stuck.has(status.piece);
      this.fineImage((left.x - 1) * 2, y * 2, inkDot(SWATCH_COLOUR[status.colour], DOT.fine, status.colour === 'strongGreen'));
      const room = at.deadline - at.piece - NAME_ROOM - (status.medal ? MEDAL.cells : 0) - (stuck ? STUCK.cells : 0);
      const name = names.fit(status.piece, room - 1, (v) => this.textWidth(v));
      // the piece's name opens it for setting (ft_1_26.AC3)
      this.button({
        x: at.piece - INK_INDENT + (room + INK_INDENT) / 2, y: y + 4, width: room + INK_INDENT, height: REGISTER.row + 2, look: 'ink', align: 'left',
        label: name, labelWidth: room, onClick: () => startScene(this, 'teacherPiece', { player: this.player, piece: status.piece }),
      });
      if (status.medal) this.fineImage((at.piece + this.textWidth(name) + 3) * 2, y * 2 + 1, inkDot(MEDAL_COLOUR[status.medal], MEDAL.fine));
      if (stuck) this.drawStuck(at.piece + this.textWidth(name) + 3 + (status.medal ? MEDAL.cells : 0), y);
      this.label(at.deadline, y, cells.deadline, C.ink);
      for (const key of MARKS) this.label(at[key], y, cells[key], key === 'delta' && cells.delta.startsWith('-') && cells.delta !== '-' ? C.redDark : C.ink);
      // the marks open what they are made of: the piece's plays, their statistics and the trend (ft_1_26.AC5)
      if (pieces.find(status.piece)) {
        const end = book.right.x + book.right.w;
        this.label(end - this.textWidth('›'), y, '›', C.ink);
        const from = book.right.x - 2;
        this.button({
          x: (from + end) / 2, y: y + 4, width: end - from, height: REGISTER.row, look: 'ink', iconOnly: true, label: `${t('teacher.stats')}: ${name}`, tooltip: t('teacher.stats'),
          onClick: () => startScene(this, 'teacherStats', { player: this.player, piece: status.piece, page: slice.page }),
        });
      }
    });
    this.drawKey(book.right, first + lines * REGISTER.row + 1);
    if (rows.some(({ status }) => this.stuck.has(status.piece))) this.drawStuckKey(left.x, first + lines * REGISTER.row + 1);
    if (slice.paged) this.pager(slice, (page) => startScene(this, 'teacher', { player: this.player, view: 'homework', page }));
  }

  /** What the dots before the names say, a dot and its word each, under the list on the right page. */
  private drawKey(page: { x: number; w: number }, y: number): void {
    const gap = 5;
    const words = STATUS_COLOURS.map((colour) => t(`teacher.key.${colour}`));
    const room = page.w - STATUS_COLOURS.length * DOT.cells - (words.length - 1) * gap;
    const scale = Math.min(SMALLEST_SCALE, fitScale(words.reduce((sum, w) => sum + this.textWidth(w), 0), room, SMALLEST_BUTTON_SCALE));
    let x = page.x;
    STATUS_COLOURS.forEach((colour, i) => {
      this.fineImage(x * 2, y * 2, inkDot(SWATCH_COLOUR[colour], DOT.fine, colour === 'strongGreen'));
      this.scaled(x + DOT.cells, y, words[i]!, C.umberDark, scale);
      x += DOT.cells + this.textWidth(words[i]!) * scale + gap;
    });
  }

  /** The piece given from the manager's page, when one waits: add it to this player's curriculum, or not now. */
  private drawGiving(top: number, page: { x: number; w: number }): number {
    const given = giving.piece;
    const chart = given ? contextOf(this).pieces.find(given)?.chart : undefined;
    if (!given || !chart || this.curriculum === null) return top;
    const name = contextOf(this).profiles.profiles.find((p) => p.id === this.player)?.name ?? '';
    const clip = (v: string) => clipToWidth(v, page.w, (x) => this.textWidth(x));
    // the piece's name on a line of its own, then what to do with it: the name is never cut to make room for the buttons
    this.label(page.x, top + 2, t('teacher.give.piece', { title: pieceNames(contextOf(this).pieces).fit(given, page.w - this.textWidth(t('teacher.give.piece', { title: '' })), (v) => this.textWidth(v)) }), C.ink, { maxWidth: page.w });
    const y = top + REGISTER.row + 2;
    const on = this.curriculum.pieces.some((p) => p.piece === given);
    // already on the ringed player's curriculum: said, and its own line below opens it
    if (on) this.label(page.x, y + 2, clip(t('teacher.give.already', { name })), C.umberDark, { maxWidth: page.w });
    let x = page.x;
    let row = y;
    // the offer stays until the piece is saved on a curriculum (the form clears it) or let go
    const buttons: [string, () => void][] = [
      ...(on ? [] : [[t('teacher.give', { name }), () => startScene(this, 'teacherPiece', { player: this.player, piece: given })] as [string, () => void]]),
      [t('teacher.give.cancel'), () => {
        giving.piece = null;
        this.redraw();
      }],
    ];
    if (on) x = page.x + Math.min(page.w - 60, this.textWidth(t('teacher.give.already', { name })) + 16);
    for (const [label, onClick] of buttons) {
      const width = Math.min(page.w, this.textWidth(label) + 12);
      // a button that would run off the page goes on the next line
      if (x > page.x && x + width > page.x + page.w) {
        x = page.x;
        row += REGISTER.row;
      }
      this.button({ x: x + width / 2, y: row + 4, width, height: REGISTER.row - 2, look: 'ink', inkBox: true, label, labelWidth: width - 6, onClick });
      x += width + 12;
    }
    return row + REGISTER.row + 2;
  }

  /** The players along the head of the left page, as many lines as they take, the chosen one ringed: the row under them. */
  private drawPlayers(top: number, page: { x: number; w: number }): number {
    const { profiles } = contextOf(this);
    const players = profiles.profiles;
    const widths = players.map((p) => this.textWidth(p.name));
    const flow = flowLine(widths, page.w, NAME.gap);
    players.forEach((player, i) => {
      const { x, line } = flow[i]!;
      const left = page.x + x, y = top + line * NAME.h;
      const chosen = player.id === this.player;
      if (chosen) this.ringed(left - 2, y - 0.5, widths[i]! + 4, NAME.h - 2);
      this.button({
        x: left + widths[i]! / 2, y: y + 4, width: widths[i]! + 4, height: NAME.h, look: 'ink', label: player.name,
        onClick: () => startScene(this, 'teacher', { player: player.id }),
      }).setActive(chosen);
    });
    const lines = flow.length === 0 ? 1 : flow[flow.length - 1]!.line + 1;
    return top + lines * NAME.h + UNDER_NAMES;
  }

  /**
   * Where each column starts: the dot, the name and the date on the left page; the marks side by side on the right, as
   * wide as their widest word. `rules`: the rule between two marks, halfway across the room between them, so the
   * words stay clear of it when the room narrows to fit the page.
   */
  private columnsOf(book: RegisterLayout, rows: readonly Record<Column, string>[]): Record<Column, number> & { end: number; rules: number[] } {
    const widest = (key: Exclude<Column, 'piece'>) => Math.max(this.textWidth(t(`teacher.col.${key}` as const)), ...rows.map((r) => this.textWidth(r[key])));
    const widths = MARKS.map((key) => widest(key));
    const placed = placeColumns(widths, book.right.w - COLUMN.rule - OPENS, COLUMN.gap);
    const xs = placed.x.map((x) => book.right.x + x);
    const rules = xs.slice(1).map((x, i) => Math.round((xs[i]! + widths[i]! + x) / 2));
    const at = { piece: book.left.x + DOT.cells, deadline: book.left.x + book.left.w - widest('deadline'), end: book.right.x + placed.end, rules } as Record<Column, number> & { end: number; rules: number[] };
    MARKS.forEach((key, i) => { at[key] = xs[i]!; });
    return at;
  }

  /** The lesson studio in a new tab of this browser, marked as opened through the teacher's gate (ft_1_43.AC1; the new tab copies the mark). */
  private openStudio(): void {
    markStudioOpen(sessionStorage, Date.now());
    window.open(`${new URL('studio.html', contextOf(this).flags.pageBase).href}?lang=${language()}`, '_blank');
  }

  /** The open page's own tools with their words, and the lock (ft_1_07.AC8's lock, for her screen): it closes the screen and returns to the main menu. */
  protected override toolbarItems(): ToolbarItem[] {
    const { teacher } = contextOf(this);
    return [
      ...this.viewItems(),
      { label: t('admin.lock'), icon: LOCK, iconOnly: true, tooltip: t('admin.lock'), onClick: () => { teacher.lock.lock(); giving.piece = null; startScene(this, 'profiles'); } },
    ];
  }

  private viewItems(): ToolbarItem[] {
    const player = this.player;
    // no curriculum read, nothing to put it on
    const disabled = this.curriculum === null;
    switch (this.view) {
      case 'week': return [
        // the player's months with deadlines, tests, practice and her own lessons and notes (ft_1_26.AC4)
        { label: t('teacher.calendar'), onClick: () => startScene(this, 'teacherCalendar', { player }) },
        // the notes the player reads worst, from the trainer and played pieces, and their note drill (ft_1_51)
        { label: t('teacher.notes'), icon: TOOL_ICONS.drill, onClick: () => startScene(this, 'teacherNotes', { player }) },
        // per topic of the player's plans: the rung, the last results and a mark for what the game cannot hear (ft_1_43 rule 6)
        { label: t('teacher.marks'), onClick: () => startScene(this, 'teacherMarks', { player }) },
        // a radar of what the player can do, estimated from what the save counts (ft_1_47)
        { label: t('teacher.skills'), icon: TOOL_ICONS.learnGraph, onClick: () => startScene(this, 'teacherSkills', { player }) },
      ];
      case 'homework': return [
        // a helper for a few bars of a piece, with the game's three proposals (ft_1_55)
        { label: t('teacher.helper'), tooltip: t('teacher.helper.tip'), disabled, onClick: () => startScene(this, 'teacherHelper', { player }) },
        // a snippet mission for this player, sent as a list of its own (ft_Y_21, d318)
        { label: t('teacher.snippet'), tooltip: t('teacher.snippet.tip'), onClick: () => startScene(this, 'teacherSnippet', { player }) },
        // the plans given to this player, and a shipped plan to give, with its road shown first (core_16 rule 6)
        { label: t('teacher.plans'), disabled, onClick: () => startScene(this, 'teacherPlans', { player }) },
        // the teacher's own recall cards for the player, Kiur asks them as the lessons' (core_15 rule 1)
        { label: t('teacher.cards'), onClick: () => startScene(this, 'teacherCards', { player }) },
        // when she comes to test: the weekly days, the time, a test ordered for later (ft_1_26.AC9)
        { label: t('teacher.tests'), disabled, onClick: () => startScene(this, 'teacherTests', { player }) },
      ];
      case 'setup': return [
        // to the developer: a bug, an improvement, an idea or a letter (ft_1_26.AC6)
        { label: t('teacher.request'), icon: TOOL_ICONS.external, onClick: () => startScene(this, 'teacherRequest', { player }) },
        { label: t('teacher.password'), icon: ICONS.admin, onClick: () => startScene(this, 'teacherPassword', { player }) },
      ];
    }
  }
}

/** What a piece's row says in each column: a dash where nothing is measured yet. */
function rowCells(status: PieceStatus, set: CurriculumPiece, title: string): Record<Column, string> {
  return {
    piece: title, deadline: dayAndMonth(set.deadline), priority: String(set.priority), level: shown(status.level),
    expected: String(status.expected), predicted: shown(status.predicted), delta: shown(status.delta),
  };
}
