import { midiToSpelling } from '../core/chart/pitch';
import { REGISTER } from '../core/layout/register';
import { noteLines } from '../core/text/fitText';
import { noteLabel, type NoteNaming } from '../core/text/noteName';
import { t } from '../core/text/strings';
import chordsJson from '../../content/trainer/chords.json';
import { chordOfItem } from '../core/trainer/chordRecord';
import { chordLabel, loadChordContent } from '../core/trainer/chordTrainer';
import { itemMidi } from '../core/trainer/noteDrill';
import { earItemOf, intervalLabel, shapeOfItem } from '../core/trainer/trainerItems';
import { keyTonic } from '../core/editor/key';
import { language } from '../core/text/language';
import { daysBefore, drillItems, dueCount, itemTrouble, RECORD_WINDOWS, worstItems, type ItemRow, type PracticeRecord, type RecordWindow } from '../core/trainer/practiceRecord';
import type { StringKey } from '../core/text/strings';
import { dayString } from '../io/teacher/teacherDesk';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { startScene } from './scenes';
import { C, PALETTE } from './ui/pixel/palette';
import { TeacherPage } from './TeacherPage';

/** The kinds of item the page shows, in the order of its switch (ft_1_51 slices). */
export const RECORD_KINDS = ['note', 'chord', 'ear', 'shape'] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

/** Whose record, and which kind first (notes when left out). */
export interface TeacherNotesData {
  player: string;
  kind?: RecordKind;
}

const CHORDS = loadChordContent(chordsJson);

/** Per kind: the page's title, its empty and nothing-to-add lines, an item's name and the order of ties. */
const KINDS: Record<RecordKind, { title: StringKey; none: StringKey; nothingNext: StringKey; name: (item: string, naming: NoteNaming) => string; order?: (a: string, b: string) => number }> = {
  note: { title: 'teacher.notes', none: 'teacher.notes.none', nothingNext: 'teacher.notes.nothingNext', name: (item, naming) => noteName(itemMidi(item)!, naming), order: (a, b) => itemMidi(a)! - itemMidi(b)! },
  chord: {
    title: 'teacher.chords', none: 'teacher.chords.none', nothingNext: 'teacher.chords.nothingNext',
    name: (item, naming) => {
      const chord = chordOfItem(CHORDS, item);
      return chord ? chordLabel(chord, naming) : item.slice(item.indexOf(':') + 1);
    },
  },
  // a note heard by its name, an interval by its short name and way, + up, - down (ft_1_51 slice 3)
  ear: {
    title: 'teacher.ear', none: 'teacher.ear.none', nothingNext: 'teacher.ear.nothingNext',
    name: (item, naming) => {
      const asked = earItemOf(item);
      if (asked === null) return item;
      return 'midi' in asked ? noteName(asked.midi, naming) : intervalLabel(asked.semitones);
    },
  },
  // a scale or triad: its key's tonic (small for minor), the shape and the hand
  shape: {
    title: 'teacher.shapes', none: 'teacher.shapes.none', nothingNext: 'teacher.shapes.nothingNext',
    name: (item, naming) => {
      const choice = shapeOfItem(item);
      if (choice === null) return item;
      return t('teacher.shapes.name', {
        key: keyTonic(choice.fifths, choice.mode, naming, language()),
        shape: t(choice.shape === 'scale' ? 'teacher.shapes.scale' : 'teacher.shapes.triad'),
        hand: t(choice.hand === 'RH' ? 'teacher.shapes.rh' : 'teacher.shapes.lh'),
      });
    },
  },
};

/** A note's name with its octave, as the trainer names it (C4 is middle C). */
export function noteName(midi: number, naming: NoteNaming): string {
  const spelling = midiToSpelling(midi);
  return `${noteLabel(spelling, naming)}${spelling.octave}`;
}

/** A row's cells: asked, missed as a share, the median answer time and the median lateness in seconds; a dash for none. */
export function noteCells(row: Omit<ItemRow, 'item'>): { asked: string; missed: string; time: string; late: string } {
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
/** The space between the last kind and the left page's edge (art pixels). */
const KINDS_GAP = 6;
/** The space between two kinds. */
const KINDS_BETWEEN = 3;
/** The bar under the chosen kind and days: its height (art pixels). */
const CHOSEN_H = 2;
/** The columns' right edges as shares of the page's width; the note's name stands at the left. */
const COLUMNS = { asked: 0.42, missed: 0.6, time: 0.8, late: 1 } as const;

/**
 * The notes a player reads worst and the chords they play worst, and their drill (ft_1_51 rule 3): a grown-up's page, plain
 * (d145, d338). The left page lists every item of the kind shown, kept from the trainers and from played pieces, worst first,
 * a ruled line an item: its name, asked, missed share, the trainer's median answer time and the pieces' median lateness, a *
 * before an item on the drill's cards, and the switch between the kinds under the title. The right page reads the last 7 or 30 days or all,
 * and shows the kind's cards (how many are due today), the items Add would put in (the preview, d286), Add and Empty.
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
  private window: RecordWindow = 30;
  /** The kind shown: notes or chords. */
  private kind: RecordKind = 'note';
  private failed = false;

  constructor() {
    super('teacherNotes');
  }

  init(data: TeacherNotesData): void {
    this.player = data.player;
    this.kind = data.kind ?? 'note';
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

  /** The kind shown, for the tests. */
  get shownKind(): RecordKind {
    return this.kind;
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

  /** A solid bar under the chosen button of a row (centred at `cx`, top `top`), so the choice reads at a glance. */
  private chosenBar(cx: number, top: number, width: number): void {
    const bar = this.add.rectangle(Math.round(cx - width / 2 + 2), top + BUTTON_H / 2 + 1, width - 4, CHOSEN_H, PALETTE[C.ink]).setOrigin(0, 0);
    this.root.add(bar);
  }

  protected draw(): void {
    this.sky();
    const layout = this.register();
    const { left, right } = layout;
    const { profiles } = contextOf(this);
    const naming = profiles.noteNaming;
    const name = profiles.profiles.find((p) => p.id === this.player)?.name ?? '';
    const kind = KINDS[this.kind];
    const nameOf = (item: string) => kind.name(item, naming);
    const below = this.registerTitle(left, layout.top, t(kind.title)) + 4;
    this.label(right.x, layout.top, name, C.umberDark, { maxWidth: right.w });
    // the kinds under the title, across the page so their names read whole: a mode of the whole page, apart from the days'
    // filter on the right page
    // a gap at the page's edge, so the kinds do not read as one row with the days beyond the gutter
    const names = RECORD_KINDS.map((k) => t(KINDS[k].title));
    // each as wide as its own name asks, so the longest is not cut while the shortest has room to spare
    const spare = (left.w - KINDS_GAP - (names.length - 1) * KINDS_BETWEEN - names.reduce((sum, name) => sum + this.textWidth(name), 0)) / names.length;
    let kindX = left.x;
    RECORD_KINDS.forEach((k, i) => {
      const width = Math.floor(this.textWidth(names[i]!) + spare);
      const x = kindX + width / 2;
      kindX += width + KINDS_BETWEEN;
      this.button({ x, y: below + 4, width, height: BUTTON_H, look: 'ink', inkBox: true, label: names[i]!, labelWidth: width - 4, onClick: () => { this.kind = k; this.redraw(); } })
        .setActive(this.kind === k);
      if (this.kind === k) this.chosenBar(x, below + 4, width);
    });
    const book = this.book;
    if (book === null) return;
    const day = (iso: string) => dayString(new Date(iso));
    const now = new Date().toISOString();
    // the first day read: the window's days up to today
    const since = this.window === null ? null : daysBefore(day(now), this.window - 1);
    const rows = itemTrouble(book, this.kind, since, kind.order);
    const drilled = drillItems(book, this.kind);
    const held = new Set(drilled);

    // the left page: the column heads, then a line a note, worst first, as many as the page holds
    // the heads under the kind switch and the bar under its chosen button
    const head = below + REGISTER.row + CHOSEN_H + 2;
    const at = (share: number) => left.x + Math.round(left.w * share);
    const right_ = (x: number, y: number, value: string, color: number) => this.label(x - this.textWidth(value), y, value, color);
    // the heads smaller than the values, so the four fit over their columns
    for (const [key, share] of Object.entries(COLUMNS)) {
      const value = t(`teacher.notes.${key as keyof typeof COLUMNS}`);
      this.scaled(at(share) - this.textWidth(value) * HEAD_SCALE, head, value, C.umberDark, HEAD_SCALE);
    }
    if (rows.length === 0) this.note(left, head + REGISTER.row, t(kind.none), C.umber);
    // the key to the marks at the left page's foot, the rows above it
    const key = t('teacher.notes.key');
    const keyRows = noteLines(key, left.w, (line) => this.textWidth(line)).lines.length;
    this.note(left, layout.bottom - keyRows * REGISTER.row, key, C.umberDark);
    const room = Math.max(0, Math.floor((layout.bottom - keyRows * REGISTER.row - head - REGISTER.row) / REGISTER.row));
    // the last line says how many more there are
    const listed = rows.length > room ? Math.max(0, room - 1) : room;
    rows.slice(0, listed).forEach((row, i) => {
      const y = head + (i + 1) * REGISTER.row;
      // an unranked note (asked too few times) in a paler ink
      const ink = row.trouble === null ? C.umber : C.ink;
      this.label(left.x, y, `${held.has(row.item) ? '* ' : ''}${nameOf(row.item)}`, ink);
      const cells = noteCells(row);
      for (const key of Object.keys(COLUMNS) as (keyof typeof COLUMNS)[]) right_(at(COLUMNS[key]), y, cells[key], ink);
    });
    if (rows.length > listed && room > 0) this.label(left.x + left.w - this.textWidth(`+${rows.length - listed}`), head + (listed + 1) * REGISTER.row, `+${rows.length - listed}`, C.umber);

    // the right page: the days read, the drill's cards, the items Add puts in, Add and Empty
    let y = below;
    const third = Math.floor((right.w - 8) / 3);
    RECORD_WINDOWS.forEach((w, i) => {
      const label = w === null ? t('teacher.notes.all') : t('teacher.notes.days', { n: w });
      const x = right.x + third / 2 + i * (third + 4);
      this.button({ x, y: y + 4, width: third, height: BUTTON_H, look: 'ink', inkBox: true, label, labelWidth: third - 6, onClick: () => { this.window = w; this.redraw(); } })
        .setActive(this.window === w);
      if (this.window === w) this.chosenBar(x, y + 4, third);
    });
    y += REGISTER.row + 4;
    this.label(right.x, y, t('teacher.notes.cards', { n: drilled.length, due: dueCount(book, this.kind, now, day) }), C.ink, { maxWidth: right.w });
    y += REGISTER.row;
    if (drilled.length > 0) y += this.note(right, y, drilled.map(nameOf).join(' '), C.umberDark) * REGISTER.row;
    const next = worstItems(book, this.kind, undefined, since, kind.order);
    y += REGISTER.row;
    y += this.note(right, y, next.length > 0 ? t('teacher.notes.next') : t(kind.nothingNext), C.umberDark) * REGISTER.row;
    if (next.length > 0) y += this.note(right, y, next.map(nameOf).join(' '), C.ink) * REGISTER.row;
    y += 4;
    const width = Math.floor((right.w - 6) / 2);
    const id = this.player;
    this.button({
      x: right.x + width / 2, y: y + 4, width, height: BUTTON_H, look: 'ink', inkBox: true, label: t('teacher.notes.add', { n: next.length }), labelWidth: width - 6,
      disabled: next.length === 0, onClick: () => this.change(() => profiles.addDrillItems(next, id)),
    });
    // Empty a row lower and at the far edge, away from Add, so a slip does not take the cards out
    this.button({
      x: right.x + right.w - width / 2, y: y + REGISTER.row + 10, width, height: BUTTON_H, look: 'ink', inkBox: true, label: t('teacher.notes.empty'), labelWidth: width - 6,
      disabled: drilled.length === 0, onClick: () => this.change(() => profiles.emptyDrillKind(this.kind, id)),
    });
    y += 2 * REGISTER.row + 12;
    if (this.failed) y += this.note(right, y, t('admin.failed'), C.redDark) * REGISTER.row;
    this.ruleToFoot(layout, below);
  }
}
