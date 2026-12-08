import { midiToSpelling } from '../core/chart/pitch';
import { REGISTER } from '../core/layout/register';
import { noteLabel, type NoteNaming } from '../core/text/noteName';
import { t } from '../core/text/strings';
import { drillDue, noteTrouble, worstNotes, type NoteBook, type NoteRow } from '../core/trainer/noteDrill';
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

/** A row's cells: asked, missed as a share, the median answer time in seconds and the median lateness in ms; a dash for none. */
export function noteCells(row: NoteRow): { asked: string; missed: string; time: string; late: string } {
  return {
    asked: String(row.asked),
    missed: `${Math.round(row.missShare * 100)}%`,
    time: row.medianMs === null ? '-' : `${(row.medianMs / 1000).toFixed(1)}s`,
    late: row.lateMs === null ? '-' : `${Math.round(row.lateMs)}ms`,
  };
}

/** The columns' right edges as shares of the page's width; the note's name stands at the left. */
const COLUMNS = { asked: 0.42, missed: 0.6, time: 0.8, late: 1 } as const;

/**
 * The notes a player reads worst, and their note drill (ft_1_51 rule 3): a grown-up's page, plain (d145, d338). The left
 * page lists every note kept from the trainer and from played pieces, worst first, a ruled line a note: the note, asked,
 * missed share, the trainer's median answer time and the pieces' median lateness, a * before a note on the drill's cards.
 * The right page shows the drill (its cards and how many are due today), the notes Add would put in (the preview, d286),
 * Add and Empty.
 */
export class TeacherNotesScene extends TeacherPage {
  /** An administrative screen, no gameplay: the toolbar, no band. */
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private player = '';
  /** The record and drill, null while read. */
  private book: NoteBook | null = null;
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
    void contextOf(this).profiles.noteBookOf(player).then((book) => {
      if (!this.scene.isActive() || this.player !== player) return;
      this.book = book;
      this.redraw();
    });
  }

  protected override back(): void {
    startScene(this, 'teacher', { player: this.player });
  }

  /** The record as the page shows it, for the tests. */
  get shown(): NoteBook | null {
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
    const rows = noteTrouble(book);
    const held = new Set(book.drill.map((c) => c.midi));

    // the left page: the column heads, then a line a note, worst first, as many as the page holds
    const head = below + REGISTER.row;
    const at = (share: number) => left.x + Math.round(left.w * share);
    const right_ = (x: number, y: number, value: string, color: number) => this.label(x - this.textWidth(value), y, value, color);
    for (const [key, share] of Object.entries(COLUMNS)) right_(at(share), head, t(`teacher.notes.${key as keyof typeof COLUMNS}`), C.umberDark);
    if (rows.length === 0) this.note(left, head + REGISTER.row, t('teacher.notes.none'), C.umber);
    const room = Math.max(0, Math.floor((layout.bottom - head - REGISTER.row) / REGISTER.row));
    rows.slice(0, room).forEach((row, i) => {
      const y = head + (i + 1) * REGISTER.row;
      // an unranked note (asked too few times) in a paler ink
      const ink = row.trouble === null ? C.umber : C.ink;
      this.label(left.x, y, `${held.has(row.midi) ? '* ' : ''}${noteName(row.midi, naming)}`, ink);
      const cells = noteCells(row);
      for (const key of Object.keys(COLUMNS) as (keyof typeof COLUMNS)[]) right_(at(COLUMNS[key]), y, cells[key], ink);
    });
    if (rows.length > room && room > 0) this.label(left.x + left.w - this.textWidth(`+${rows.length - room}`), layout.bottom - REGISTER.row + 2, `+${rows.length - room}`, C.umber);

    // the right page: the drill's cards, the notes Add puts in, Add and Empty
    let y = below;
    const now = new Date().toISOString();
    this.label(right.x, y, t('teacher.notes.cards', { n: book.drill.length, due: drillDue(book, now, (iso) => dayString(new Date(iso))) }), C.ink, { maxWidth: right.w });
    y += REGISTER.row;
    if (book.drill.length > 0) y += this.note(right, y, book.drill.map((c) => noteName(c.midi, naming)).join(' '), C.umberDark) * REGISTER.row;
    const next = worstNotes(book);
    y += REGISTER.row;
    this.label(right.x, y, next.length > 0 ? t('teacher.notes.next') : t('teacher.notes.nothingNext'), C.umberDark, { maxWidth: right.w });
    y += REGISTER.row;
    if (next.length > 0) y += this.note(right, y, next.map((m) => noteName(m, naming)).join(' '), C.ink) * REGISTER.row;
    y += 4;
    const width = Math.floor((right.w - 6) / 2);
    const id = this.player;
    this.button({
      x: right.x + width / 2, y: y + 4, width, height: REGISTER.row - 2, look: 'ink', inkBox: true, label: t('teacher.notes.add', { n: next.length }),
      disabled: next.length === 0, onClick: () => this.change(() => profiles.addDrillNotes(next, id)),
    });
    this.button({
      x: right.x + right.w - width / 2, y: y + 4, width, height: REGISTER.row - 2, look: 'ink', inkBox: true, label: t('teacher.notes.empty'),
      disabled: book.drill.length === 0, onClick: () => this.change(() => profiles.emptyNoteDrill(id)),
    });
    y += REGISTER.row + 4;
    if (this.failed) this.note(right, y, t('admin.failed'), C.redDark);
    this.note(right, layout.bottom - 2 * REGISTER.row, t('teacher.notes.key'), C.umber);
    this.ruleToFoot(layout, below);
  }
}
