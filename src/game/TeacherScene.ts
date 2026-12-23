import { pageOf } from '../core/layout/paging';
import { flowLine, placeColumns, REGISTER, registerRows, type RegisterLayout } from '../core/layout/register';
import type { Medal, PieceStatus, StatusColour } from '../core/curriculum/play';
import { clipToWidth } from '../core/text/clip';
import { fitScale, SMALLEST_BUTTON_SCALE, SMALLEST_SCALE } from '../core/text/fitText';
import type { Curriculum, CurriculumPiece } from '../core/curriculum/curriculum';
import { pieceTitle } from '../core/text/pieceTitle';
import { language } from '../core/text/language';
import { t } from '../core/text/strings';
import { markStudioOpen } from '../studio/gate';
import { EMPTY_PRACTICE_LOG } from '../core/progression';
import { dayString } from '../io/teacher/teacherDesk';
import { teacherStatuses } from './teacher/teacherStatuses';
import { guardTeacher, leaveFor } from './adminGuard';
import { contextOf } from './context';
import { giving } from './teacher/giving';
import { keyLightsOnDevice } from './keyLightsOnDevice';
import { startScene } from './scenes';
import { C } from './ui/pixel/palette';
import { inkDot, inkRing, RING_PAD } from './ui/pixel/paint/register';
import { type ToolbarItem } from './ui/pixel/PixelScene';
import { TeacherPage } from './TeacherPage';
import { ICONS } from './ui/pixel/iconArt';
import { SIGHT_ICONS } from './ui/pixel/sightArt';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { LOCK } from './ui/pixel/sprites';

/** Which player the teacher is looking at, and the page of their list. */
export interface TeacherData {
  player?: string;
  page?: number;
}

/** A player's name in the row of names at the head of the left page: its height, and the room between two names. */
const NAME = { h: 11, gap: 8 } as const;
/** The room between the names and the table's headings. */
const UNDER_NAMES = 3;
/** The dot of a piece's status at the line's start, the room it takes, and its medal's dot, in fine pixels and cells. */
const DOT = { fine: 11, cells: 8 } as const;
const MEDAL = { fine: 9, cells: 7 } as const;
/** The room between two columns of marks, and between a column's words and the rule before it. */
const COLUMN = { gap: 8, rule: 4 } as const;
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

/** A number of a status, or a dash when there is none yet. */
const shown = (value: number | null): string => (value === null ? '-' : String(Math.round(value)));

/**
 * The teacher's screen behind the academic hat (ft_1_26): the players down the left, and the chosen player's
 * curriculum pieces, most urgent first, each with its colour, deadline, priority, level, expected level, predicted level at
 * the deadline and delta (ft_1_26.AC2), measured from the player's practice log by the queries (`teacherStatuses`). A
 * piece's name opens it for setting; Add puts a new one on (ft_1_26.AC3). An adult's page, so a list with words (as the
 * admin page). Stays open 30 minutes after her password, or until the lock.
 *
 * Written in her register (d145): the players along the head of the left page,
 * the chosen one ringed in red ink; then a ruled line a piece, its status's dot, its name and its date on the left page and
 * its marks on the right, as a class register is kept.
 */
export class TeacherScene extends TeacherPage {
  /** An administrative screen, no gameplay: the toolbar, no band. */
  protected override keepsToolbar = true;
  /** No player here (d088): the toolbar shows no name, rank, XP or settings. */
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private player = '';
  private page = 0;
  /** The chosen player's curriculum and its statuses, most urgent first; null while they are read (or when they cannot be). */
  private curriculum: Curriculum | null = null;
  private statuses: PieceStatus[] | null = null;
  private failed = false;

  constructor() {
    super('teacher');
  }

  init(data?: TeacherData): void {
    this.player = data?.player ?? '';
    this.page = data?.page ?? 0;
    this.curriculum = null;
    this.statuses = null;
    this.failed = false;
  }

  override create(): void {
    const { profiles, pieces } = contextOf(this);
    if (!profiles.profiles.some((p) => p.id === this.player)) this.player = profiles.profile.id;
    super.create();
    guardTeacher(this);
    const player = this.player;
    void Promise.all([profiles.curriculumOf(player), profiles.practiceLogOf(player).catch(() => null)]).then(([curriculum, log]) => {
      if (!this.scene.isActive() || this.player !== player) return;
      if (curriculum === null) this.failed = true;
      else {
        const today = dayString(new Date());
        this.curriculum = curriculum;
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

  protected draw(): void {
    const { pieces } = contextOf(this);
    this.sky();
    const book = this.register();
    const { left } = book;
    let below = this.drawPlayers(this.registerTitle(left, book.top, t('teacher.title')), left);
    // the lesson studio, for every player at once, at the head of the right page (the toolbar holds the player's pages, ft_1_43 rule 2)
    const studio = t('teacher.studio');
    const studioWidth = this.textWidth(studio) + 12;
    this.button({ x: book.right.x + book.right.w - studioWidth / 2, y: book.top + 6, width: studioWidth, height: REGISTER.row - 2, look: 'ink', inkBox: true, label: studio, labelWidth: studioWidth - 6, onClick: () => this.openStudio() });
    below = this.drawGiving(below, left);
    if (this.failed) this.label(left.x, below, t('admin.failed'), C.dim, { maxWidth: left.w });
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
    const rows = statuses.slice(slice.first, slice.first + slice.count).map((status) => {
      const chart = pieces.find(status.piece)?.chart;
      return { status, cells: rowCells(status, byPiece.get(status.piece)!, chart ? pieceTitle(chart) : status.piece) };
    });
    const at = this.columnsOf(book, rows.map((r) => r.cells));
    // the headings over the ruling, the ruling under every line the page holds, then a line a piece
    for (const key of ['deadline', ...MARKS] as const) this.label(at[key], below + 2, t(`teacher.col.${key}`), C.umberDark);
    const lines = slice.paged ? fit.paged : fit.single;
    const rules = Array.from({ length: lines + 1 }, (_, i) => first + i * REGISTER.row - 2);
    // the red margin runs between the status dots and the names, clear of both
    this.ruling(book, rules, [at.deadline - COLUMN.rule, ...at.rules, at.end + COLUMN.rule - 1], below, first + lines * REGISTER.row - 2);
    rows.forEach(({ status, cells }, i) => {
      const y = first + i * REGISTER.row;
      this.fineImage((left.x - 1) * 2, y * 2, inkDot(SWATCH_COLOUR[status.colour], DOT.fine));
      const room = at.deadline - at.piece - NAME_ROOM - (status.medal ? MEDAL.cells : 0);
      const name = clipToWidth(cells.piece, room, (v) => this.textWidth(v));
      // the piece's name opens it for setting (ft_1_26.AC3)
      this.button({
        x: at.piece - INK_INDENT + (room + INK_INDENT) / 2, y: y + 4, width: room + INK_INDENT, height: REGISTER.row + 2, look: 'ink', align: 'left',
        label: name, labelWidth: room, onClick: () => startScene(this, 'teacherPiece', { player: this.player, piece: status.piece }),
      });
      if (status.medal) this.fineImage((at.piece + this.textWidth(name) + 3) * 2, y * 2 + 1, inkDot(MEDAL_COLOUR[status.medal], MEDAL.fine));
      this.label(at.deadline, y, cells.deadline, C.ink);
      for (const key of MARKS) this.label(at[key], y, cells[key], key === 'delta' && cells.delta.startsWith('-') && cells.delta !== '-' ? C.redDark : C.ink);
    });
    this.drawKey(book.right, first + lines * REGISTER.row + 1);
    if (slice.paged) this.pager(slice, (page) => startScene(this, 'teacher', { player: this.player, page }));
  }

  /** What the dots before the names say, a dot and its word each, under the list on the right page. */
  private drawKey(page: { x: number; w: number }, y: number): void {
    const gap = 5;
    const words = STATUS_COLOURS.map((colour) => t(`teacher.key.${colour}`));
    const room = page.w - STATUS_COLOURS.length * DOT.cells - (words.length - 1) * gap;
    const scale = Math.min(SMALLEST_SCALE, fitScale(words.reduce((sum, w) => sum + this.textWidth(w), 0), room, SMALLEST_BUTTON_SCALE));
    let x = page.x;
    STATUS_COLOURS.forEach((colour, i) => {
      this.fineImage(x * 2, y * 2, inkDot(SWATCH_COLOUR[colour], DOT.fine));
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
    this.label(page.x, top + 2, clip(t('teacher.give.piece', { title: pieceTitle(chart) })), C.ink, { maxWidth: page.w });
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
      if (chosen) this.fineImage(left * 2 - RING_PAD - 4, y * 2 - RING_PAD - 1, inkRing(widths[i]! * 2 + 8, (NAME.h - 2) * 2));
      this.button({
        x: left + widths[i]! / 2, y: y + 4, width: widths[i]! + 4, height: REGISTER.row + 2, look: 'ink', label: player.name,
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
    const placed = placeColumns(widths, book.right.w - COLUMN.rule, COLUMN.gap);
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

  /** Adding a piece (ft_1_26.AC3), her own password, and the lock (ft_1_07.AC8's lock, for her screen): the lock closes it and returns to the main menu. */
  protected override toolbarItems(): ToolbarItem[] {
    const { teacher } = contextOf(this);
    return [
      { label: t('teacher.add'), icon: TOOL_ICONS.add, disabled: this.curriculum === null, onClick: () => startScene(this, 'teacherPiece', { player: this.player }) },
      // when she comes to test: the weekly days, the time, a test ordered for later (ft_1_26.AC9)
      { label: t('teacher.tests'), icon: TOOL_ICONS.tick, disabled: this.curriculum === null, onClick: () => startScene(this, 'teacherTests', { player: this.player }) },
      // the plans given to this player, and a shipped plan to give, with its road shown first (core_16 rule 6)
      { label: t('teacher.plans'), icon: TOOL_ICONS.steps, disabled: this.curriculum === null, onClick: () => startScene(this, 'teacherPlans', { player: this.player }) },
      // per topic of the player's plans: the rung, the last results and a mark for what the game cannot hear (ft_1_43 rule 6)
      { label: t('teacher.marks'), icon: TOOL_ICONS.scoreNumber, onClick: () => startScene(this, 'teacherMarks', { player: this.player }) },
      // the teacher's own recall cards for the player, Kiur asks them as the lessons' (core_15 rule 1)
      { label: t('teacher.cards'), icon: TOOL_ICONS.orderBook, onClick: () => startScene(this, 'teacherCards', { player: this.player }) },
      // a radar of what the player can do, estimated from what the save counts (ft_1_47)
      { label: t('teacher.skills'), icon: TOOL_ICONS.learnGraph, onClick: () => startScene(this, 'teacherSkills', { player: this.player }) },
      // the notes the player reads worst, from the trainer and played pieces, and their note drill (ft_1_51)
      { label: t('teacher.notes'), icon: TOOL_ICONS.drill, onClick: () => startScene(this, 'teacherNotes', { player: this.player }) },
      // a snippet mission for this player, sent as a list of its own (ft_Y_21, d318)
      { label: t('teacher.snippet'), icon: TOOL_ICONS.sectionShort, onClick: () => startScene(this, 'teacherSnippet', { player: this.player }) },
      // a helper for a few bars of a piece, with the game's three proposals (ft_1_55)
      { label: t('teacher.helper'), icon: TOOL_ICONS.head, disabled: this.curriculum === null, onClick: () => startScene(this, 'teacherHelper', { player: this.player }) },
      // the characters for this player: on, days, how often, piece, neediness; the wanderers sent (ft_1_37)
      { label: t('teacher.cast'), icon: TOOL_ICONS.head, disabled: this.curriculum === null, onClick: () => startScene(this, 'teacherCast', { player: this.player }) },
      // the key-light policy for this player's teaching runs (ft_Y_06 rule 6), only where the device lights keys (rule 8)
      ...(keyLightsOnDevice(contextOf(this))
        ? [{ label: t('teacher.keys'), icon: TOOL_ICONS.keyLight, disabled: this.curriculum === null, onClick: () => startScene(this, 'teacherKeyLights', { player: this.player }) }]
        : []),
      // a young player: the key light after a wait, colour notes later (ft_1_61)
      { label: t('teacher.young'), icon: TOOL_ICONS.young, disabled: this.curriculum === null, onClick: () => startScene(this, 'teacherYoung', { player: this.player }) },
      { label: t('teacher.learnHelp'), icon: TOOL_ICONS.learn, onClick: () => startScene(this, 'teacherLearnHelp', { player: this.player }) },
      // Kiur's placing round: when it comes, what it found, its levels taken back (ft_1_74)
      { label: t('teacher.startLevels'), icon: SIGHT_ICONS.level, onClick: () => startScene(this, 'teacherStartLevels', { player: this.player }) },
      { label: t('teacher.password'), icon: ICONS.admin, onClick: () => startScene(this, 'teacherPassword') },
      { label: t('admin.lock'), icon: LOCK, iconOnly: true, tooltip: t('admin.lock'), onClick: () => { teacher.lock.lock(); giving.piece = null; startScene(this, 'profiles'); } },
    ];
  }
}

/** What a piece's row says in each column: a dash where nothing is measured yet. The deadline is written month-day. */
function rowCells(status: PieceStatus, set: CurriculumPiece, title: string): Record<Column, string> {
  return {
    piece: title, deadline: set.deadline.slice(5), priority: String(set.priority), level: shown(status.level),
    expected: String(status.expected), predicted: shown(status.predicted), delta: shown(status.delta),
  };
}
