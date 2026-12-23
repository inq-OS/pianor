import { scenesFor } from './visit/islandVisit';
import { EMPTY_CAST_DEFAULTS, type CastDefaults } from '../core/admin/castDefaults';
import { placeColumns, type RegisterLayout } from '../core/layout/register';
import { clipToWidth } from '../core/text/clip';
import { t, type StringKey } from '../core/text/strings';
import { CHARACTERS, WANDERER_RULES } from './adventure/scenesData';
import { guardAdmin, guardPowerUser } from './adminGuard';
import { CastPage, castMembers, FORM_RULES, type CastMember, type PieceBox } from './CastPage';
import { contextOf } from './context';
import { pieceNames } from './pieceNames';
import { startScene } from './scenes';
import { withPiece, type CastLine, type CastKind } from './teacher/castForm';
import { byDifficulty, castRow, ownPieces, stepByDifficulty, type CastRow } from './teacher/castTable';
import { C } from './ui/pixel/palette';

/**
 * The table's columns, left to right: when it comes on the left page (its days, hours and variance in one cell, or that it
 * is off), what it plays on the right; the when and piece columns take the room the others leave (their words are cut).
 * Where it stands is on its own page, over its settings.
 */
const LEFT_COLUMNS = ['name', 'days', 'often'] as const;
const RIGHT_COLUMNS = ['piece', 'hard', 'needy'] as const;
/** The columns that give up room when a page's columns do not fit (their words are cut): one a page. */
const FLEX: readonly Column[] = ['days', 'piece'];
type Column = (typeof LEFT_COLUMNS)[number] | (typeof RIGHT_COLUMNS)[number];
const HEADS: Record<Column, StringKey> = {
  name: 'admin.cast.col.name', days: 'teacher.cast.line.when',
  often: 'teacher.cast.line.often', piece: 'teacher.cast.line.piece', hard: 'teacher.cast.line.hard', needy: 'teacher.cast.line.needy',
};
/** The table's writing is smaller than the form's (a grown-up's overview, d145), on rows to match; `lift` centres it on its row. */
const TABLE = { scale: 0.6, row: 9, lift: -2 } as const;
/** The room between two columns, and an unsaved dot's room after a name. */
const GAP = 6;
const DOT_ROOM = 6;

/**
 * Where the dashboard was opened: the admin menu (none), or a power user's errand manager (ft_1_50.AC10), from the room's
 * desk (`room`, no password asked: they gave theirs to play as themselves) or from the main menu's gear.
 */
export interface AdminCastData {
  readonly from?: 'teacherHome';
  readonly room?: boolean;
}

/**
 * The admin's character dashboard (ft_1_50): every character and wanderer of the game in one table, a row each, with what
 * it is set to for every player of this device: where it stands, whether it comes, its days and how often, the pieces it
 * plays and how hard they are (d157 points), and its neediness. A name opens its settings (`CastPage`'s form, with where it
 * stands and its own pieces over them, and Easier and Harder beside Pick and Own); Back returns to the table. Save keeps the
 * device's defaults (`pianor-admin/cast`, d342), under each player's teacher's cast.
 */
export class AdminCastScene extends CastPage<CastDefaults> {
  /** The table (true) or one member's settings. */
  private table = true;
  /** The table chooses: the form is headed by the chosen one's name, Back returns to the table. */
  protected override membersRow = false;

  constructor() {
    super('adminCast');
  }

  /** Opened from a power user's errand manager, and from their desk in the room; null from the admin menu. */
  private powerUser: { room: boolean } | null = null;

  init(data?: AdminCastData): void {
    this.resetCast();
    this.table = true;
    this.powerUser = data?.from === 'teacherHome' ? { room: data.room === true } : null;
  }

  /** Behind the admin password, or a power user's own (a player who is none goes to the main menu). */
  protected guard(): void {
    if (this.powerUser) guardPowerUser(this, this.powerUser);
    else guardAdmin(this);
  }

  protected heading(): string {
    return t('admin.cast');
  }

  protected readCast(): Promise<CastDefaults | null> {
    return contextOf(this).castDefaults.read().catch(() => EMPTY_CAST_DEFAULTS);
  }

  protected keep(next: CastDefaults): Promise<boolean> {
    return contextOf(this).castDefaults.save(next);
  }

  /** Back to the menu it was opened from; the errand manager keeps where its own Back leads. */
  protected leavePage(): void {
    if (this.powerUser) startScene(this, 'teacherHome');
    else startScene(this, 'admin');
  }

  /** The admin sets no sending (only the teacher sends a wanderer, to one player); a character's piece has how hard it is under it. */
  protected override linesOf(kind: CastKind): CastLine[] {
    return super.linesOf(kind).filter((line) => line !== 'send').flatMap((line) => (line === 'piece' && kind === 'character' ? [line, 'hard' as const] : [line]));
  }

  protected override back(): void {
    if (this.picking === null && !this.timing && !this.table) { this.table = true; this.redraw(); return; }
    super.back();
  }

  /** Whether the dashboard shows its table now (for the tests). */
  get showsTable(): boolean {
    return this.table && this.picking === null;
  }

  protected override drawCast(book: RegisterLayout, draft: CastDefaults): void {
    if (this.showsTable) this.drawTable(book, draft);
    else super.drawCast(book, draft);
  }

  /** What went wrong, the warning before leaving unsaved, or "not saved yet": on the right of the heading, where every view has room. */
  protected override foot(book: RegisterLayout): void {
    const said = this.status ? { text: this.status, color: C.redDark } : this.leaving ? { text: t('teacher.cast.leave'), color: C.redDark }
      : this.unsaved() ? { text: t('teacher.cast.unsaved'), color: C.umberDark } : null;
    if (said) this.note(book.right, book.top + 2, said.text, said.color);
  }

  private scenesOf(member: CastMember): string {
    const who = member.kind === 'character' ? CHARACTERS.get(member.id) : WANDERER_RULES.wanderers.find((w) => w.id === member.id);
    return (who ? scenesFor(who) : []).map((s) => t(`map.scene.${s}` as StringKey)).join(', ');
  }

  private difficultyOf(piece: string): number | undefined {
    return contextOf(this).pieces.find(piece)?.difficulty;
  }

  /** The words of one row's cells. */
  private cells(member: CastMember, row: CastRow): Record<Column, string> {
    const days = row.days === null ? t('admin.cast.whenSent')
      : row.days.length === 7 ? t('admin.cast.everyDay')
        : row.days.length === 0 ? t('teacher.tests.none') : row.days.map((d) => t(`weekday.${d}` as StringKey)).join(' ');
    const pieces = row.pieces.length === 0 ? t('teacher.cast.learned') : row.pieces.map((p) => this.pieceName(p)).join(', ');
    const hard = row.pieces.map((p) => this.difficultyOf(p)).map((d) => (d === undefined ? '?' : String(d))).join(' ');
    // its days, then its hours unless it comes all day, then the variance when there is one
    const allDay = row.hours !== null && row.hours !== 'byDay' && row.hours.length === 1 && row.hours[0]![0] === 0 && row.hours[0]![1] === 24;
    const windows = row.hours === null || allDay ? '' : row.hours === 'byDay' ? t('admin.cast.byDay') : row.hours.map(([from, to]) => `${from}-${to}`).join(' ');
    // one switched off: only that it does not come
    // every day goes without saying where the hours follow, so the column keeps room for them
    const when = !row.on ? t('admin.cast.off') : [row.days?.length === 7 && windows !== '' ? '' : days, windows, row.jitter ? t('teacher.cast.minutes', { n: row.jitter }) : ''].filter((v) => v !== '').join(', ');
    return {
      name: member.name, days: when,
      often: row.often === null ? '' : t('teacher.cast.percent', { n: row.often }),
      piece: row.picked ? `${pieces} *` : pieces, hard: hard === '' ? '' : hard,
      needy: t('teacher.cast.needs', { n: row.needy, shares: row.shares.join(' ') }),
    };
  }

  /** One row a member under a row of column heads; a name opens its settings, an ink dot after it while not saved. */
  private drawTable(book: RegisterLayout, draft: CastDefaults): void {
    const members = castMembers();
    const rows = members.map((m) => this.cells(m, castRow(draft, m.id, m.kind, FORM_RULES, CHARACTERS.get(m.id))));
    const first = this.registerTitle(book.left, book.top, this.heading()) + 2;
    const wide = (v: string) => this.textWidth(v) * TABLE.scale;
    // a cell of slack: a word measured to its width is never cut by rounding
    const widest = (key: Column) => Math.ceil(Math.max(wide(t(HEADS[key])), ...rows.map((r) => wide(r[key])))) + 1 + (key === 'name' ? DOT_ROOM : 0);
    const place = (keys: readonly Column[], page: { x: number; w: number }) => {
      const widths = keys.map(widest);
      const flex = keys.findIndex((key) => FLEX.includes(key));
      const over = widths.reduce((a, b) => a + b, 0) + (keys.length - 1) * GAP - page.w;
      if (flex >= 0 && over > 0) widths[flex] = Math.max(wide(t(HEADS[keys[flex]!])), widths[flex]! - over);
      const placed = placeColumns(widths, page.w, GAP);
      return keys.map((key, i) => ({ key, x: page.x + placed.x[i]!, w: Math.min(widths[i]!, page.w - placed.x[i]!) }));
    };
    const columns = [...place(LEFT_COLUMNS, book.left), ...place(RIGHT_COLUMNS, book.right)];
    const changed = this.changed();
    const write = (x: number, y: number, value: string, color: number, room: number) =>
      this.scaled(x, y + TABLE.lift, clipToWidth(value, room / TABLE.scale, (v) => this.textWidth(v)), color, TABLE.scale);
    for (const column of columns) write(column.x, first, t(HEADS[column.key]), C.umberDark, column.w);
    rows.forEach((cells, i) => {
      const y = first + (i + 1) * TABLE.row;
      const member = members[i]!;
      for (const column of columns) {
        const value = cells[column.key];
        if (column.key !== 'name') { write(column.x, y, value, C.ink, column.w); continue; }
        const w = Math.min(wide(value), column.w - DOT_ROOM);
        const button = this.button({
          x: column.x + w / 2, y: y + TABLE.row / 2 - 2, width: w + 4, height: TABLE.row - 1, look: 'ink', inkBox: true, label: value, ownLabel: true,
          onClick: () => { this.chosen = member.id; this.table = false; this.redraw(); },
        });
        button.attach(write(column.x, y, value, C.ink, w));
        if (changed.includes(member.id)) this.unsavedDot(column.x + w + 2, y - 2);
      }
    });
    const end = first + (rows.length + 1) * TABLE.row;
    const rules = Array.from({ length: rows.length + 2 }, (_, i) => first + i * TABLE.row - 2);
    this.ruling(book, rules, [], first - 2, end - 2);
    // what the marks mean, and that the teacher's settings for a player go over these
    const lines = this.textLines(t('admin.cast.note'), (book.right.x + book.right.w - book.left.x) / TABLE.scale);
    lines.forEach((line, i) => this.scaled(book.left.x, end + 2 + i * TABLE.row + TABLE.lift, line, C.umberDark, TABLE.scale));
    this.foot(book);
  }

  /** Where it stands and its own pieces level by level with their points, over its settings. */
  protected override factLines = (member: CastMember): { name: string; value: string }[] => {
    const facts = [{ name: t('admin.cast.col.where'), value: this.scenesOf(member) }];
    const def = CHARACTERS.get(member.id);
    if (member.kind === 'character' && def) {
      for (const own of ownPieces(def)) {
        facts.push({ name: t('admin.cast.level', { n: own.level }), value: t('admin.cast.withPoints', { title: this.pieceName(own.piece), points: this.difficultyOf(own.piece) ?? '?' }) });
      }
    }
    return facts;
  };

  /** The points of the pieces it plays now, as the table writes them. */
  protected override hardness = (draft: CastDefaults, member: CastMember): string =>
    castRow(draft, member.id, member.kind, FORM_RULES, CHARACTERS.get(member.id)).pieces.map((p) => this.difficultyOf(p) ?? '?').join(' ');

  /** Easier and Harder: the nearest piece in the difficulty order to the one it plays now (its pick, else its own level 1). */
  protected override hardButtons = (draft: CastDefaults, member: CastMember, box: PieceBox, change: (next: CastDefaults) => void): void => {
    const ranked = byDifficulty(contextOf(this).pieces.list().map((p) => ({ id: p.chart.id, difficulty: p.difficulty })));
    const now = castRow(draft, member.id, member.kind, FORM_RULES, CHARACTERS.get(member.id)).pieces[0];
    ([[-1, 'admin.cast.easier'], [1, 'admin.cast.harder']] as const).forEach(([by, key], i) => {
      const next = stepByDifficulty(ranked, now, by);
      box(i, t(key), () => { if (next !== undefined) change(withPiece(draft, member.id, next)); }, 40, next === undefined);
    });
  };

  /** The pieces easiest first, each with its points (d157). */
  protected override pickable(): { id: string; title: string; note?: string }[] {
    const { pieces } = contextOf(this);
    const names = pieceNames(pieces);
    const all = pieces.list().map((p) => ({ id: p.chart.id, difficulty: p.difficulty, title: names.whole(p.chart.id) }));
    const ranked = byDifficulty(all);
    const unranked = all.filter((p) => p.difficulty === undefined);
    return [...ranked.map((p) => ({ id: p.id, title: p.title, note: String(p.difficulty) })), ...unranked.map((p) => ({ id: p.id, title: p.title }))];
  }
}
