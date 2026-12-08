import { midiToSpelling } from '../core/chart/pitch';
import { REGISTER } from '../core/layout/register';
import { noteLines } from '../core/text/fitText';
import { noteLabel, type NoteNaming } from '../core/text/noteName';
import { t } from '../core/text/strings';
import { daysBefore, drillDue, drillNotes, NOTE_WINDOWS, noteTrouble, worstNotes, type NoteRow, type NoteWindow, type PracticeRecord } from '../core/trainer/noteDrill';
import { dayString } from '../io/teacher/teacherDesk';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { startScene } from './scenes';
import { C } from './ui/pixel/palette';
import { TeacherPage } from './TeacherPage';

/** Whose notes. */
export interface TeacherNotesData {
  player: string;
}

/** A note's name with its octave, as the trainer names it (C4 is middle C). */
export function noteName(midi: number, naming: NoteNaming): string {
  const spelling = midiToSpelling(midi);
  return `${noteLabel(spelling, naming)}${spelling.octave}`;
}

/** A row's cells: asked, missed as a share, the median answer time and the median lateness in seconds; a dash for none. */
export function noteCells(row: NoteRow): { asked: string; missed: string; time: string; late: string } {
  return {
    asked: String(row.asked),
    missed: `${Math.round(row.missShare * 100)}%`,
    time: row.medianMs === null ? '-' : `${(row.medianMs / 1000).toFixed(1)}s`,
    late: row.lateMs === null ? '-' : `${(row.lateMs / 1000).toFixed(1)}s`,
  };
}

/** The column heads' size against the values'. */
const HEAD_SCALE = 0.6;
/** A button's height on the page (art pixels): its sharp label and its box. */
const BUTTON_H = REGISTER.row + 2;
/** The columns' right edges as shares of the page's width; the note's name stands at the left. */
const COLUMNS = { asked: 0.42, missed: 0.6, time: 0.8, late: 1 } as const;

/**
 * The notes a player reads worst, and their note drill (ft_1_51 rule 3): a grown-up's page, plain (d145, d338). The left
 * page lists every note kept from the trainer and from played pieces, worst first, a ruled line a note: the note, asked,
 * missed share, the trainer's median answer time and the pieces' median lateness, a * before a note on the drill's cards.
 * The right page reads the last 7 or 30 days or all, and shows the drill (its cards and how many are due today), the notes Add would put in (the preview, d286),
 * Add and Empty.
 */
export class TeacherNotesScene extends TeacherPage {
  /** An administrative screen, no gameplay: the toolbar, no band. */
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private player = '';
  /** The record and drill, null while read. */
  private book: PracticeRecord | null = null;
  /** The days read: the last 7, the last 30, or all kept (null). */
  private window: NoteWindow = 30;
  private failed = false;

  constructor() {
    super('teacherNotes');
  }

  init(data: TeacherNotesData): void {
    this.player = data.player;
    this.book = null;
    this.failed = false;
  }

  override create(): void {
    super.create();
    guardTeacher(this);
    this.read();
  }

  private read(): void {
    const player = this.player;
    void contextOf(this).profiles.practiceRecordOf(player).then((book) => {
      if (!this.scene.isActive() || this.player !== player) return;
      this.book = book;
      this.redraw();
    });
  }

  protected override back(): void {
    startScene(this, 'teacher', { player: this.player });
  }

  /** The record as the page shows it, for the tests. */
  get shown(): PracticeRecord | null {
    return this.book;
  }

  /** Add or Empty, written to the player's save, then read again. */
  private change(write: () => Promise<boolean>): void {
    void write().then((saved) => {
      if (!this.scene.isActive()) return;
      this.failed = !saved;
      this.read();
    });
  }

  protected draw(): void {
    this.sky();
    const layout = this.register();
    const { left, right } = layout;
    const { profiles } = contextOf(this);
    const naming = profiles.noteNaming;
    const name = profiles.profiles.find((p) => p.id === this.player)?.name ?? '';
    const below = this.registerTitle(left, layout.top, t('teacher.notes')) + 4;
    this.label(left.x, below, name, C.umberDark, { maxWidth: left.w });
    const book = this.book;
    if (book === null) return;
    const day = (iso: string) => dayString(new Date(iso));
    const now = new Date().toISOString();
    // the first day read: the window's days up to today
    const since = this.window === null ? null : daysBefore(day(now), this.window - 1);
    const rows = noteTrouble(book, since);
    const drilled = drillNotes(book);
    const held = new Set(drilled);

    // the left page: the column heads, then a line a note, worst first, as many as the page holds
    const head = below + REGISTER.row;
    const at = (share: number) => left.x + Math.round(left.w * share);
    const right_ = (x: number, y: number, value: string, color: number) => this.label(x - this.textWidth(value), y, value, color);
    // the heads smaller than the values, so the four fit over their columns
    for (const [key, share] of Object.entries(COLUMNS)) {
      const value = t(`teacher.notes.${key as keyof typeof COLUMNS}`);
      this.scaled(at(share) - this.textWidth(value) * HEAD_SCALE, head, value, C.umberDark, HEAD_SCALE);
    }
    if (rows.length === 0) this.note(left, head + REGISTER.row, t('teacher.notes.none'), C.umber);
    // the key to the marks at the left page's foot, the rows above it
    const key = t('teacher.notes.key');
    const keyRows = noteLines(key, left.w, (line) => this.textWidth(line)).lines.length;
    this.note(left, layout.bottom - keyRows * REGISTER.row, key, C.umberDark);
    const room = Math.max(0, Math.floor((layout.bottom - keyRows * REGISTER.row - head - REGISTER.row) / REGISTER.row));
    rows.slice(0, room).forEach((row, i) => {
      const y = head + (i + 1) * REGISTER.row;
      // an unranked note (asked too few times) in a paler ink
      const ink = row.trouble === null ? C.umber : C.ink;
      this.label(left.x, y, `${held.has(row.midi) ? '* ' : ''}${noteName(row.midi, naming)}`, ink);
      const cells = noteCells(row);
      for (const key of Object.keys(COLUMNS) as (keyof typeof COLUMNS)[]) right_(at(COLUMNS[key]), y, cells[key], ink);
    });
    if (rows.length > room && room > 0) this.label(left.x + left.w - this.textWidth(`+${rows.length - room}`), head + (room + 1) * REGISTER.row, `+${rows.length - room}`, C.umber);

    // the right page: the days read, the drill's cards, the notes Add puts in, Add and Empty
    let y = below;
    const third = Math.floor((right.w - 8) / 3);
    NOTE_WINDOWS.forEach((w, i) => {
      const label = w === null ? t('teacher.notes.all') : t('teacher.notes.days', { n: w });
      this.button({ x: right.x + third / 2 + i * (third + 4), y: y + 4, width: third, height: BUTTON_H, look: 'ink', inkBox: true, label, labelWidth: third - 6, onClick: () => { this.window = w; this.redraw(); } })
        .setActive(this.window === w);
    });
    y += REGISTER.row + 4;
    this.label(right.x, y, t('teacher.notes.cards', { n: drilled.length, due: drillDue(book, now, day) }), C.ink, { maxWidth: right.w });
    y += REGISTER.row;
    if (drilled.length > 0) y += this.note(right, y, drilled.map((m) => noteName(m, naming)).join(' '), C.umberDark) * REGISTER.row;
    const next = worstNotes(book, undefined, since);
    y += REGISTER.row;
    y += this.note(right, y, next.length > 0 ? t('teacher.notes.next') : t('teacher.notes.nothingNext'), C.umberDark) * REGISTER.row;
    if (next.length > 0) y += this.note(right, y, next.map((m) => noteName(m, naming)).join(' '), C.ink) * REGISTER.row;
    y += 4;
    const width = Math.floor((right.w - 6) / 2);
    const id = this.player;
    this.button({
      x: right.x + width / 2, y: y + 4, width, height: BUTTON_H, look: 'ink', inkBox: true, label: t('teacher.notes.add', { n: next.length }), labelWidth: width - 6,
      disabled: next.length === 0, onClick: () => this.change(() => profiles.addDrillNotes(next, id)),
    });
    // Empty a row lower and at the far edge, away from Add, so a slip does not take the cards out
    this.button({
      x: right.x + right.w - width / 2, y: y + REGISTER.row + 10, width, height: BUTTON_H, look: 'ink', inkBox: true, label: t('teacher.notes.empty'), labelWidth: width - 6,
      disabled: drilled.length === 0, onClick: () => this.change(() => profiles.emptyNoteDrill(id)),
    });
    y += 2 * REGISTER.row + 12;
    if (this.failed) y += this.note(right, y, t('admin.failed'), C.redDark) * REGISTER.row;
    this.ruleToFoot(layout, below);
  }
}
