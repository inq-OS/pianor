import { midiToSpelling } from '../core/chart/pitch';
import { REGISTER } from '../core/layout/register';
import { missedWhere, type MissedPiece } from '../core/analysis/missedWhere';
import { formatBarList } from '../core/piece/barList';
import type { PracticeLog } from '../core/progression/practiceLog';
import { PLATE_MIN_SCALE } from '../core/text/clip';
import { fitScale, noteLines, SMALLEST_BUTTON_SCALE } from '../core/text/fitText';
import { noteLabel, type NoteNaming } from '../core/text/noteName';
import { t } from '../core/text/strings';
import chordsJson from '../../content/trainer/chords.json';
import { chordOfItem } from '../core/trainer/chordRecord';
import { chordLabel, loadChordContent } from '../core/trainer/chordTrainer';
import { itemMidi, noteItem } from '../core/trainer/noteDrill';
import { earItemOf, intervalLabel, shapeOfItem } from '../core/trainer/trainerItems';
import { keyTonic } from '../core/editor/key';
import { language } from '../core/text/language';
import { daysBefore, drillItems, dueCount, itemTrouble, RECORD_WINDOWS, worstItems, type ItemRow, type PracticeRecord, type RecordWindow } from '../core/trainer/practiceRecord';
import type { StringKey } from '../core/text/strings';
import { dayString } from '../io/teacher/teacherDesk';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { pieceNames } from './pieceNames';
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
  /** The days read first, and the note whose places are open: coming back from a place (ft_1_26.AC14). */
  window?: RecordWindow;
  midi?: number;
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
/** The least room round a kind's name in its box, both sides together. */
const KIND_PAD = 5;
/** The bar under the chosen kind and days: its height (art pixels). */
const CHOSEN_H = 2;
/** The room of the arrow at a line's end, of a note whose places open and of a place that opens. */
const ARROW = 8;
/** A place's bars take at most this share of its line, its name the rest. */
const PLACE_BARS = 0.4;
/** An ink button's label stands this far in from its left edge. */
const INK_INDENT = 6;
/** The columns' right edges as shares of the page's width; the note's name stands at the left. */
const COLUMNS = { asked: 0.42, missed: 0.6, time: 0.8, late: 1 } as const;

/**
 * The notes a player reads worst and the chords they play worst, and their drill (ft_1_51 rule 3): a grown-up's page, plain
 * (d145, d338). The left page lists every item of the kind shown, kept from the trainers and from played pieces, worst first,
 * a ruled line an item: its name, asked, missed share, the trainer's median answer time and the pieces' median lateness, a *
 * before an item on the drill's cards, and the switch between the kinds under the title. The right page reads the last 7 or 30 days or all,
 * and shows the kind's cards (how many are due today), the items Add would put in (the preview, d286), Add and Empty. A press on a note missed in a piece puts its places there instead (ft_1_26.AC14):
 * the pieces and bars it is missed in, each opening the Analyze screen there.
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
  /** The player's bar plays, null while read or when their save cannot be read. */
  private log: PracticeLog | null = null;
  /** The note whose places stand on the right page (ft_1_26.AC14); null for the cards. */
  private midi: number | null = null;

  constructor() {
    super('teacherNotes');
  }

  init(data: TeacherNotesData): void {
    this.player = data.player;
    this.kind = data.kind ?? 'note';
    this.window = data.window === undefined ? 30 : data.window;
    this.midi = data.midi ?? null;
    this.book = null;
    this.log = null;
    this.failed = false;
  }

  override create(): void {
    super.create();
    guardTeacher(this);
    this.read();
  }

  private read(): void {
    const player = this.player;
    const { profiles } = contextOf(this);
    void Promise.all([profiles.practiceRecordOf(player), profiles.practiceLogOf(player).catch(() => null)]).then(([book, log]) => {
      if (!this.scene.isActive() || this.player !== player) return;
      this.book = book;
      this.log = log;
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
    // each as wide as its own name asks; where they do not all fit, every name shrinks alike, so none is cut
    const line = left.w - KINDS_GAP - (names.length - 1) * KINDS_BETWEEN;
    const asked = names.reduce((sum, name) => sum + this.textWidth(name), 0);
    const shrink = Math.min(1, (line - names.length * KIND_PAD) / asked);
    const spare = (line - asked * shrink) / names.length;
    let kindX = left.x;
    RECORD_KINDS.forEach((k, i) => {
      const width = Math.floor(this.textWidth(names[i]!) * shrink + spare);
      const x = kindX + width / 2;
      kindX += width + KINDS_BETWEEN;
      this.button({ x, y: below + 4, width, height: BUTTON_H, look: 'ink', inkBox: true, label: names[i]!, labelWidth: width - 2, onClick: () => { this.kind = k; this.midi = null; this.redraw(); } })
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
    // the notes' places in played pieces, only those of a piece this build holds
    const { pieces } = contextOf(this);
    const where = this.kind === 'note' && this.log !== null ? missedWhere(this.log, since, day) : new Map<number, MissedPiece[]>();
    const placesOf = (item: string) => (where.get(itemMidi(item) ?? -1) ?? []).filter((p) => pieces.find(p.piece));
    // the notes' columns leave the page's edge to the arrow of a note whose places open
    const columns = this.kind === 'note' ? left.w - ARROW : left.w;
    // a note's short name lets the first column stand further left, so the heads keep apart
    const shares = this.kind === 'note' ? { ...COLUMNS, asked: 0.38 } : COLUMNS;

    // the left page: the column heads, then a line a note, worst first, as many as the page holds
    // the heads under the kind switch and the bar under its chosen button
    const head = below + REGISTER.row + CHOSEN_H + 2;
    const at = (share: number) => left.x + Math.round(columns * share);
    const right_ = (x: number, y: number, value: string, color: number) => this.label(x - this.textWidth(value), y, value, color);
    // the heads smaller than the values, so the four fit over their columns
    for (const [key, share] of Object.entries(shares)) {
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
      const shown = `${held.has(row.item) ? '* ' : ''}${nameOf(row.item)}`;
      const midi = itemMidi(row.item);
      if (midi !== null && placesOf(row.item).length > 0) {
        // the whole line opens the note's places on the right page, and closes them
        const chosen = midi === this.midi;
        this.button({
          x: left.x + left.w / 2, y: y + 4, width: left.w + 4, height: REGISTER.row, look: 'ink', iconOnly: true, label: t('teacher.notes.places', { note: nameOf(row.item) }),
          onClick: () => { this.midi = chosen ? null : midi; this.redraw(); },
        }).setActive(chosen);
        this.label(left.x + left.w - this.textWidth('›'), y, '›', ink);
        if (chosen) this.ringed(left.x, y, this.textWidth(shown), 8);
      }
      this.label(left.x, y, shown, ink);
      const cells = noteCells(row);
      for (const key of Object.keys(COLUMNS) as (keyof typeof COLUMNS)[]) right_(at(shares[key]), y, cells[key], ink);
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
    if (this.midi !== null) {
      this.drawPlaces(right, y, layout.bottom, this.midi, placesOf(noteItem(this.midi)), noteName(this.midi, naming));
      return;
    }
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
    if (this.failed) this.note(right, y, t('admin.failed'), C.redDark);
  }

  /** The pieces `midi` is missed in, a line each with its bars, the most missed first; a press opens the piece at the worst one. */
  private drawPlaces(page: { x: number; w: number }, top: number, bottom: number, midi: number, places: readonly MissedPiece[], name: string): void {
    const { pieces } = contextOf(this);
    this.label(page.x, top, t(places.length > 0 ? 'teacher.notes.where' : 'teacher.notes.nowhere', { note: name }), C.ink, { maxWidth: page.w });
    const backY = bottom - REGISTER.row;
    let y = top + REGISTER.row;
    const names = pieceNames(pieces);
    const shown = places.slice(0, Math.max(0, Math.floor((backY - REGISTER.row - y) / REGISTER.row)));
    const end = page.x + page.w - ARROW;
    for (const place of shown) {
      const chart = pieces.find(place.piece)!.chart;
      const ranges = place.bars.map(({ bar }) => formatBarList([{ first: bar, last: bar }], chart));
      const barsRoom = Math.floor((page.w - ARROW) * PLACE_BARS);
      const scale = fitScale(this.textWidth(ranges.join(', ')), barsRoom, SMALLEST_BUTTON_SCALE);
      const bars = this.wholeRanges(ranges, barsRoom / scale);
      const room = Math.floor(page.w - ARROW - this.textWidth(bars) * scale - 4);
      const { bar } = place.bars[0]!;
      this.button({
        x: page.x + (page.w - INK_INDENT) / 2, y: y + 4, width: page.w + INK_INDENT, height: REGISTER.row, look: 'ink', align: 'left',
        label: names.fit(place.piece, room / PLATE_MIN_SCALE, (v) => this.textWidth(v)), labelWidth: room,
        onClick: () => startScene(this, 'analyze', { chartId: place.piece, teacher: this.player, note: { midi, bar, window: this.window } }),
      });
      this.scaled(end - this.textWidth(bars) * scale, y, bars, C.redDark, scale);
      this.label(page.x + page.w - this.textWidth('›'), y, '›', C.ink);
      y += REGISTER.row;
    }
    if (places.length > 0) this.note(page, y, places.length > shown.length ? `+${places.length - shown.length}` : t('teacher.notes.whereKey'), C.umberDark);
    const label = t('teacher.notes.toCards');
    const width = Math.ceil(this.textWidth(label)) + 12;
    this.button({ x: page.x + width / 2, y: backY + 4, width, height: BUTTON_H, look: 'ink', inkBox: true, label, onClick: () => { this.midi = null; this.redraw(); } });
  }
}
