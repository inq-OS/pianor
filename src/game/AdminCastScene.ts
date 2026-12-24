import { scenesFor } from './visit/islandVisit';
import { EMPTY_CAST_DEFAULTS, type CastDefaults } from '../core/admin/castDefaults';
import { DIALS, dialAt, dialsOf, dialStepped, type Dial, type Dials, type Nature } from '../core/character/nature';
import { placeColumns, REGISTER, type RegisterLayout } from '../core/layout/register';
import { clipToWidth } from '../core/text/clip';
import { fitScale } from '../core/text/fitText';
import { t, type StringKey } from '../core/text/strings';
import { CHARACTERS, WANDERER_RULES } from './adventure/scenesData';
import { guardAdmin, guardPowerUser } from './adminGuard';
import { CastPage, castMembers, FORM_RULES, type CastMember, type PieceBox } from './CastPage';
import { contextOf } from './context';
import { auditionAlike, shippedDials } from './humming';
import { pieceNames } from './pieceNames';
import { startScene } from './scenes';
import { withDial, withNature, withPiece, type CastLine, type CastKind } from './teacher/castForm';
import { byDifficulty, castRow, ownPieces, stepByDifficulty, type CastRow } from './teacher/castTable';
import { C, PALETTE } from './ui/pixel/palette';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import type Phaser from 'phaser';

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
/** A dial's line: its height, the steps' width, the track between them and its knob, and the room the word at either end keeps. */
const DIAL = { row: 17, step: 14, gap: 4, word: 62, thick: 3, knob: 7 } as const;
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
  /** The chosen one's dials are open (ft_1_82 rule 3). */
  private turning = false;
  /** The tracks' place on the page as last drawn, one for all five: its left end and its length. */
  private track = { x: 0, w: 1 };
  /** What is heard now: the dials as they stand, or as saved; null when nothing is. */
  private sounding: 'now' | 'saved' | null = null;
  /** The last turn of a dial changed nothing in the phrases heard: the page says so, or the turn would look broken. */
  private alike = false;
  /** The knob held and where it is dragged to: heard and kept in the draft when let go. */
  private held: { dial: Dial; value: number } | null = null;
  /** The table chooses: the form is headed by the chosen one's name, Back returns to the table. */
  protected override membersRow = false;

  constructor() {
    super('adminCast');
  }

  /** Opened from a power user's errand manager, and from their desk in the room; null from the admin menu. */
  private powerUser: { room: boolean } | null = null;

  init(data?: AdminCastData): void {
    this.resetCast();
    this.turning = false;
    this.sounding = null;
    this.held = null;
    this.alike = false;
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
    return super.linesOf(kind).filter((line) => line !== 'send').flatMap((line) => (line === 'piece' ? [line, ...(kind === 'character' ? ['hard' as const] : []), ...(shippedDials(this.chosen) ? ['nature' as const] : [])] : [line]));
  }

  override create(): void {
    super.create();
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.drag(p));
    this.input.on('pointerup', () => this.letGo());
    this.input.on('pointerupoutside', () => this.letGo());
    this.events.once('shutdown', () => this.hush());
  }

  protected override back(): void {
    if (this.turning) { this.turning = false; this.held = null; this.hush(); this.redraw(); return; }
    if (this.picking === null && !this.timing && !this.table) { this.table = true; this.redraw(); return; }
    super.back();
  }

  /** Whether the dashboard shows its table now (for the tests). */
  get showsTable(): boolean {
    return this.table && this.picking === null;
  }

  protected override drawCast(book: RegisterLayout, draft: CastDefaults): void {
    if (this.showsTable) this.drawTable(book, draft);
    else if (this.turning) this.drawDials(book, draft);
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

  protected override natureWord = (draft: CastDefaults, member: CastMember): string =>
    t(draft.cast.characters?.[member.id]?.nature ? 'admin.cast.natureTurned' : 'admin.cast.natureOwn');

  protected override openNature = (): void => { this.turning = true; this.alike = false; this.redraw(); };

  /** The dials the chosen one plays by in `cast`. */
  private dialsIn(cast: CastDefaults, own: Dials): Dials {
    return dialsOf(own, cast.cast.characters?.[this.chosen]?.nature);
  }

  /** Lets the chosen one be heard by the dials as they stand now, or as they are saved. */
  private hear(which: 'now' | 'saved'): void {
    const own = shippedDials(this.chosen);
    const from = which === 'now' ? this.draft : this.saved;
    if (!own || !from) return;
    this.sounding = which;
    this.alike = false;
    void contextOf(this).audio.audition.play(this.chosen, this.dialsIn(from, own), () => {
      this.sounding = null;
      // a knob held is never redrawn under the hand
      if (this.scene.isActive() && this.held === null) this.redraw();
    });
  }

  private hush(): void {
    this.sounding = null;
    contextOf(this).audio.audition.stop();
  }

  /** What is heard now, for the tests. */
  get heard(): 'now' | 'saved' | null {
    return this.sounding;
  }

  /** A dial set: shown, and heard at once (d286: before it is saved). */
  private turn(dial: Dial, value: number, own: Dials): void {
    if (!this.draft) return;
    const before = this.dialsIn(this.draft, own);
    if (before[dial] === value) { this.redraw(); return; }
    this.draft = withDial(this.draft, this.chosen, dial, value, own);
    this.status = '';
    this.leaving = false;
    this.hear('now');
    this.alike = auditionAlike(this.chosen, before, this.dialsIn(this.draft, own));
    this.redraw();
  }

  private drag(pointer: Phaser.Input.Pointer): void {
    if (!this.held) return;
    const { track } = this;
    const value = dialAt((this.artPoint(pointer).x - track.x) / track.w);
    if (value === this.held.value) return;
    this.held = { ...this.held, value };
    this.redraw();
  }

  private letGo(): void {
    if (!this.held) return;
    const { dial, value } = this.held;
    this.held = null;
    const own = shippedDials(this.chosen);
    if (own) this.turn(dial, value, own);
  }

  /**
   * The chosen one's five dials (ft_1_82 rule 3), a line each: the word at either end of a track, a step to either side, a
   * knob where it stands and a mark where its own way is. A press on the track or a drag sets it. Under them it is heard
   * as it stands now or as saved; Undo turns every dial back to the saved, Usual to its own.
   */
  private drawDials(book: RegisterLayout, draft: CastDefaults): void {
    const member = castMembers().find((m) => m.id === this.chosen);
    const own = shippedDials(this.chosen);
    if (!member || !own) return;
    const now = this.dialsIn(draft, own);
    const top = this.registerTitle(book.left, book.top, t('admin.cast.natureFor', { name: member.name })) + 6;
    const end = book.right.x + book.right.w;
    const inset = DIAL.word + 2 * DIAL.gap + DIAL.step;
    const track = this.track = { x: book.left.x + inset, w: end - book.left.x - 2 * inset };
    const g = this.add.graphics();
    this.root.add(g);
    DIALS.forEach((dial, i) => {
      const y = top + i * DIAL.row;
      const middle = y + 4;
      const value = this.held?.dial === dial ? this.held.value : now[dial];
      const low = t(`admin.cast.${dial}.low`), high = t(`admin.cast.${dial}.high`);
      const fits = (word: string) => fitScale(this.textWidth(word), DIAL.word);
      this.scaled(book.left.x + DIAL.word - this.textWidth(low) * fits(low), y, low, C.ink, fits(low));
      this.scaled(end - DIAL.word, y, high, C.ink, fits(high));
      ([-1, 1] as const).forEach((by) => this.button({
        x: by < 0 ? track.x - DIAL.gap - DIAL.step / 2 : track.x + track.w + DIAL.gap + DIAL.step / 2, y: middle, width: DIAL.step, height: REGISTER.row, look: 'ink', inkBox: true,
        label: by < 0 ? '-' : '+', disabled: value === (by < 0 ? 0 : 1), onClick: () => this.turn(dial, dialStepped(now[dial], by), own),
      }));
      const at = (v: number) => track.x + v * track.w;
      g.fillStyle(PALETTE[C.umberLight]!, 1).fillRect(track.x, middle - DIAL.thick / 2, track.w, DIAL.thick);
      g.fillStyle(PALETTE[C.tealDark]!, 1).fillRect(track.x, middle - DIAL.thick / 2, at(value) - track.x, DIAL.thick);
      g.fillStyle(PALETTE[C.umberDark]!, 1).fillRect(at(own[dial]) - 0.5, middle - DIAL.knob / 2 - 1.5, 1, DIAL.knob + 3);
      g.fillStyle(PALETTE[C.tealDark]!, 1).fillCircle(at(value), middle, DIAL.knob / 2);
      const catcher = this.add.rectangle(track.x - DIAL.gap / 2, y - 3, track.w + DIAL.gap, DIAL.row - 2, 0x000000, 0).setOrigin(0, 0).setInteractive({ useHandCursor: true }).setName(`dial.${dial}`);
      this.root.add(catcher);
      catcher.on('pointerdown', (p: Phaser.Input.Pointer) => { this.held = { dial, value: now[dial] }; this.drag(p); });
    });
    const y = top + DIALS.length * DIAL.row + 5;
    const same = this.saved !== null && DIALS.every((d) => this.dialsIn(this.saved!, own)[d] === now[d]);
    const w = 72;
    const box = (i: number, label: string, onClick: () => void, disabled: boolean, which?: 'now' | 'saved') => {
      const on = which !== undefined && this.sounding === which;
      this.button({
        x: book.left.x + i * (w + DIAL.gap) + w / 2, y: y + 3, width: w, height: REGISTER.row + 2, look: 'ink', inkBox: true, label, disabled,
        icon: !which ? TOOL_ICONS.undo : on ? TOOL_ICONS.stop : TOOL_ICONS.play,
        onClick: on ? () => { this.hush(); this.redraw(); } : onClick,
      });
    };
    box(0, t('admin.cast.hearNow'), () => { this.hear('now'); this.redraw(); }, false, 'now');
    box(1, t('admin.cast.hearSaved'), () => { this.hear('saved'); this.redraw(); }, same && this.sounding !== 'saved', 'saved');
    const setAll = (nature?: Nature) => { this.draft = withNature(draft, this.chosen, nature); this.leaving = false; this.hear('now'); this.redraw(); };
    const keptNature = this.saved?.cast.characters?.[this.chosen]?.nature;
    box(2, t('admin.cast.dialsUndo'), () => setAll(keptNature), same);
    box(3, t('admin.cast.ownWay'), () => setAll(), draft.cast.characters?.[this.chosen]?.nature === undefined);
    this.scaled(book.left.x, y + REGISTER.row + 4, t(this.alike ? 'admin.cast.dialsAlike' : 'admin.cast.dialsHint'), C.umberDark, TABLE.scale);
    this.foot(book);
  }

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
