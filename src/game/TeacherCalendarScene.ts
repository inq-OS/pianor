import type { DayString } from '../core/contracts';
import { addEntry, calendarDay, editEntry, MAX_ENTRY_TEXT, monthOf, monthWeeks, placeOf, removeEntry, restoreEntry, type OwnEntry } from '../core/curriculum/calendar';
import type { CalendarEntry, Curriculum } from '../core/curriculum/curriculum';
import { weekdayOf } from '../core/island/teacher';
import { monthGrid, practiceTint, shareLines } from '../core/layout/monthGrid';
import { REGISTER, type RegisterLayout } from '../core/layout/register';
import type { LessonSource } from '../core/lessons/source';
import { OWN_LESSONS_PLAN } from '../core/plans/ownLessons';
import { practiceMinutesOn } from '../core/progression/practiceTime';
import type { PracticeLog } from '../core/progression';
import { fitScale, noteLines, SMALLEST_BUTTON_SCALE } from '../core/text/fitText';
import { t, type StringKey } from '../core/text/strings';
import { dayString } from '../io/teacher/teacherDesk';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { pieceNames } from './pieceNames';
import { startScene } from './scenes';
import { dayAndMonth } from './teacher/dayAndMonth';
import { WEEK_ORDER } from './teacher/testsForm';
import { TeacherPage } from './TeacherPage';
import { planName } from './TeacherPlansScene';
import { ownLessonName } from '../core/studio/names';
import { C } from './ui/pixel/palette';
import { type ToolbarItem } from './ui/pixel/PixelScene';
import { CALENDAR_PALETTE, dayMark, paintDays, practiceBox, type DayMark } from './ui/pixel/paint/calendar';
import { openTextField } from './ui/textField';

/** Whose calendar, and the day it opens on (today when none). */
export interface TeacherCalendarData {
  player: string;
  day?: DayString;
}

interface Taken {
  readonly at: number;
  readonly entry: CalendarEntry;
}

/** The row of the weekdays' names over the days, and a mark's room before its words (cells). */
const HEADS = 9;
const MARK_ROOM = 7;

/**
 * The calendar of one player (ft_1_26.AC4): a month on the left page, each day tinted by its practice, with a mark for a
 * deadline, a test, a lesson and a note; on the right page the chosen day, where the teacher writes, changes and takes off
 * her lessons and notes. Each change is saved at once, and Undo brings back the entry taken off last. Her words stay in the
 * player's save on this device (d140). The rules are `core/curriculum/calendar.ts`.
 */
export class TeacherCalendarScene extends TeacherPage {
  /** An administrative screen, no gameplay: the toolbar, no band. */
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private player = '';
  private day: DayString = '';
  private curriculum: Curriculum | null = null;
  private log: PracticeLog | null = null;
  /** The lessons the teacher wrote, for the names of those given. */
  private lessons: readonly LessonSource[] = [];
  /** The entry taken off last and its place, for Undo. */
  private taken: Taken | null = null;
  /** The curriculum as last kept, with its Undo: what is shown again when a save fails. */
  private kept: { curriculum: Curriculum | null; taken: Taken | null } = { curriculum: null, taken: null };
  /** A press to leave was held back once, since the last save failed. */
  private held = false;
  private status = '';
  /** The saves under way, one after another. */
  private saving: Promise<void> = Promise.resolve();
  /** Leaves the field for her words, keeping them. */
  private leaveField: (() => void) | null = null;
  /** The right page, where a field for her words is laid. */
  private page: { x: number; w: number } = { x: 0, w: 0 };

  constructor() {
    super('teacherCalendar');
  }

  init(data: TeacherCalendarData): void {
    this.player = data.player;
    this.day = data.day ?? dayString(new Date());
    this.curriculum = null;
    this.log = null;
    this.taken = null;
    this.kept = { curriculum: null, taken: null };
    this.held = false;
    this.status = '';
    this.saving = Promise.resolve();
    this.leaveField = null;
  }

  override create(): void {
    super.create();
    guardTeacher(this);
    const player = this.player;
    const { profiles, teacher } = contextOf(this);
    void Promise.all([profiles.curriculumOf(player), profiles.practiceLogOf(player).catch(() => null), teacher.lessons().catch(() => [])]).then(([curriculum, log, lessons]) => {
      if (!this.scene.isActive() || this.player !== player) return;
      if (curriculum === null) this.status = t('admin.failed');
      this.curriculum = curriculum;
      this.kept = { curriculum, taken: null };
      this.log = log;
      this.lessons = lessons;
      this.redraw();
    });
  }

  protected override back(): void {
    this.leave(() => startScene(this, 'teacher', { player: this.player }));
  }

  /** The day shown and the curriculum as saved, for the tests. */
  get shown(): { day: DayString; curriculum: Curriculum | null } {
    return { day: this.day, curriculum: this.curriculum };
  }

  protected draw(): void {
    this.sky();
    const book = this.register();
    this.page = book.right;
    const { curriculum } = this;
    if (curriculum === null) {
      if (this.status) this.label(book.right.x, book.top, this.status, C.redDark, { maxWidth: book.right.w });
      return;
    }
    const today = dayString(new Date());
    this.drawMonth(book, curriculum, today);
    this.drawDay(book, curriculum, today);
    this.drawKey(book);
  }

  /** To another page once her last words are kept, since that page reads the save. When they could not be, the page stays once with the message. */
  private leave(go: () => void): void {
    this.settle();
    void this.saving.then(() => {
      if (!this.scene.isActive()) return;
      if (this.curriculum !== null && this.status !== '' && !this.held) this.held = true;
      else go();
    });
  }

  /** A press anywhere else keeps the words in the open field first. */
  private settle(): void {
    this.leaveField?.();
  }

  private choose(day: DayString): void {
    this.settle();
    this.day = day;
    this.redraw();
  }

  /** The month with its arrows, then a box a day; a press on a day opens it on the right page. */
  private drawMonth(book: RegisterLayout, curriculum: Curriculum, today: DayString): void {
    const { left } = book;
    const month = monthOf(this.day);
    const y = book.top + 5;
    const arrow = 18;
    const turn = (by: number) => {
      const to = monthOf(this.day, by);
      this.choose(monthOf(today) === to ? today : to);
    };
    const button = (x: number, width: number, label: string, onClick: () => void, disabled = false) =>
      this.button({ x: x + width / 2, y, width, height: REGISTER.row, look: 'ink', inkBox: true, label, labelWidth: width - 4, disabled, onClick });
    button(left.x, arrow, '<', () => turn(-1));
    const name = `${t(`month.${Number(month.slice(5, 7))}` as StringKey)} ${month.slice(0, 4)}`;
    const middle = left.x + arrow + 30;
    this.label(middle - this.textWidth(name) / 2 + 4, y - 4, name, C.ink);
    button(left.x + arrow + 68, arrow, '>', () => turn(1));
    const now = t('teacher.calendar.today'), nowWidth = this.textWidth(now) + 10;
    button(left.x + left.w - nowWidth, nowWidth, now, () => this.choose(today), this.day === today);

    const top = book.top + REGISTER.row + HEADS;
    const weeks = monthWeeks(this.day);
    const boxes = monthGrid({ x: left.x, y: top, w: left.w, h: book.bottom - REGISTER.row - top }, weeks.length);
    const days = weeks.flat();
    const minutes = this.log === null ? days.map(() => 0) : practiceMinutesOn(this.log, days, (iso) => dayString(new Date(iso)));
    const small = SMALLEST_BUTTON_SCALE;
    WEEK_ORDER.forEach((weekday, i) => {
      const word = t(`weekday.${weekday}` as StringKey), box = boxes[0]![i]!;
      this.scaled(box.x + (box.w - this.textWidth(word) * small) / 2, top - HEADS, word, C.umberDark, small);
    });
    const { w, h } = boxes[0]![0]!;
    this.fineImage(left.x * 2, top * 2, paintDays(7 * w * 2 + 1, weeks.length * h * 2 + 1, days.map((day, i) => {
      const box = boxes.flat()[i]!;
      const on = calendarDay(curriculum, day, today, this.player);
      const marks: DayMark[] = [
        ...(on.due.length + on.given.length > 0 ? ['due' as const] : []), ...(on.tests.length > 0 ? ['test' as const] : []),
        ...(['lesson', 'note'] as const).filter((kind) => on.own.some((e) => e.kind === kind)),
      ];
      return { box: { x: (box.x - left.x) * 2, y: (box.y - top) * 2, w: box.w * 2, h: box.h * 2 }, tint: practiceTint(minutes[i]!), marks, today: day === today, chosen: day === this.day };
    })), CALENDAR_PALETTE);
    days.forEach((day, i) => {
      const box = boxes.flat()[i]!;
      this.scaled(box.x + 3, box.y + 1, String(Number(day.slice(8))), day.startsWith(month.slice(0, 7)) ? C.ink : C.umberLight, small);
      this.button({ x: box.x + box.w / 2, y: box.y + box.h / 2, width: box.w, height: box.h, look: 'ink', iconOnly: true, label: dayAndMonth(day), onClick: () => this.choose(day) });
    });
  }

  /** The chosen day: its practice, what is due and tested, then her lessons and notes, each opened for writing by a press, with a cross that takes it off. */
  private drawDay(book: RegisterLayout, curriculum: Curriculum, today: DayString): void {
    const { right } = book;
    const { day } = this;
    const on = calendarDay(curriculum, day, today, this.player);
    const minutes = this.log === null ? 0 : Math.round(practiceMinutesOn(this.log, [day], (iso) => dayString(new Date(iso)))[0]!);
    const title = `${t(`weekday.${weekdayOf(day)}` as StringKey)} ${dayAndMonth(day)}`;
    this.label(right.x, book.top + 1, title, C.gold);
    if (minutes > 0) {
      const said = t('teacher.calendar.minutes', { n: minutes });
      const room = right.w - this.textWidth(title) - 8, scale = fitScale(this.textWidth(said), room, SMALLEST_BUTTON_SCALE);
      this.scaled(right.x + right.w - this.textWidth(said) * scale, book.top + 1, said, C.umberDark, scale);
    }
    // what she puts on the day, at one place whatever the day holds; the words are written on the line under the two
    const addY = book.top + REGISTER.row + 6;
    let x = right.x;
    for (const kind of ['lesson', 'note'] as const) {
      const label = `+ ${t(`teacher.calendar.${kind}`)}`, width = this.textWidth(label) + 12;
      this.button({ x: x + width / 2, y: addY, width, height: REGISTER.row, look: 'ink', inkBox: true, label, labelWidth: width - 4, onClick: () => this.write(kind, '', book.top + 2 * REGISTER.row + 2, (now, text) => addEntry(now, day, kind, text)) });
      x += width + 6;
    }
    let y = book.top + 2 * REGISTER.row + 4;
    const names = pieceNames(contextOf(this).pieces);
    const words = { x: right.x + MARK_ROOM, w: right.w - MARK_ROOM };
    const foot = book.bottom - REGISTER.row;
    const marked = (mark: DayMark) => this.fineImage(right.x * 2, y * 2 + 4, dayMark(mark), CALENDAR_PALETTE);
    const line = (mark: DayMark, value: string, onClick?: () => void): void => {
      if (y + REGISTER.row > foot) return;
      marked(mark);
      if (onClick) this.button({ x: words.x - 6 + (words.w + 6) / 2, y: y + 4, width: words.w + 6, height: REGISTER.row, look: 'ink', align: 'left', label: value, labelWidth: words.w, onClick });
      else this.scaled(words.x, y, value, C.ink, fitScale(this.textWidth(value), words.w, SMALLEST_BUTTON_SCALE));
      y += REGISTER.row;
    };
    for (const piece of on.due) {
      const due = t('teacher.calendar.due', { title: names.fit(piece, words.w - this.textWidth(t('teacher.calendar.due', { title: '' })), (v) => this.textWidth(v)) });
      const set = curriculum.pieces.some((p) => p.piece === piece);
      line('due', due, set ? () => this.leave(() => startScene(this, 'teacherPiece', { player: this.player, piece })) : undefined);
    }
    for (const given of on.given) {
      const title = given.plan === OWN_LESSONS_PLAN && given.node !== undefined ? ownLessonName(this.lessons, given.node) : planName(given.plan, curriculum);
      line('due', t('teacher.calendar.due', { title }), () => this.leave(() => startScene(this, 'teacherPlans', { player: this.player })));
    }
    for (const test of on.tests) {
      const said = test.piece !== undefined ? t('teacher.calendar.testOf', { title: names.whole(test.piece) }) : test.time === undefined ? t('teacher.calendar.testDay') : t('teacher.calendar.test');
      line('test', test.time === undefined ? said : `${said} ${test.time}`);
    }
    if (this.status) {
      y += this.note(right, y, this.status, C.redDark) * REGISTER.row;
    }
    const cross = 12, room = words.w - cross - 4;
    const said = on.own.map((entry) => noteLines(entry.text || t(`teacher.calendar.${entry.kind}`), room, (v) => this.textWidth(v)));
    const lines = shareLines(said.map((s) => s.lines.length), Math.floor((foot - y) / REGISTER.row));
    on.own.forEach((entry, i) => {
      const n = lines[i]!;
      if (n === 0) return;
      const all = said[i]!.lines;
      marked(entry.kind);
      this.drawOwn(curriculum, entry, { lines: all.length > n ? [...all.slice(0, n - 1), `${all[n - 1]!.slice(0, -1)}…`] : all, scale: said[i]!.scale }, { x: words.x, y, w: room, cross });
      y += n * REGISTER.row;
    });
    const hidden = lines.filter((n) => n === 0).length;
    if (hidden > 0) this.scaled(words.x, y, `+${hidden}`, C.umberDark, SMALLEST_BUTTON_SCALE);
  }

  /** One lesson or note over its lines, boxed as a thing to press: a press writes it anew, the cross takes it off. */
  private drawOwn(curriculum: Curriculum, entry: OwnEntry, said: { lines: readonly string[]; scale: number }, at: { x: number; y: number; w: number; cross: number }): void {
    const height = said.lines.length * REGISTER.row;
    // other words may be kept between the drawing and the press: the entry is looked up anew
    const was = curriculum.calendar[entry.at]!;
    const place = (now: Curriculum) => placeOf(now, was, entry.at, curriculum.calendar.length);
    this.button({
      x: at.x + at.w / 2 - 1, y: at.y + height / 2 - 2, width: at.w + 4, height: height - 1, look: 'ink', inkBox: true, iconOnly: true, label: `${t(`teacher.calendar.${entry.kind}`)}: ${entry.text}`,
      onClick: () => this.write(entry.kind, entry.text, at.y - 2, (now, text) => editEntry(now, place(now), text)),
    });
    said.lines.forEach((value, i) => this.scaled(at.x + 1, at.y + 1 + i * REGISTER.row, value, C.ink, said.scale));
    this.button({
      x: at.x + at.w + 4 + at.cross / 2, y: at.y + 4, width: at.cross, height: REGISTER.row - 1, look: 'ink', inkBox: true, label: '×', labelWidth: at.cross - 2, tooltip: t('teacher.calendar.remove'),
      onClick: () => {
        this.settle();
        const now = this.curriculum, off = now === null ? -1 : place(now);
        if (now === null || off < 0) return;
        void this.save(removeEntry(now, off), { at: off, entry: now.calendar[off]! });
      },
    });
  }

  /** A field over the row at `y` for an entry's words: Enter or a press anywhere else saves them, Esc leaves all as it was. */
  private write(kind: OwnEntry['kind'], value: string, y: number, change: (curriculum: Curriculum, text: string) => Curriculum): void {
    this.settle();
    const right = this.page;
    this.leaveField = openTextField(
      { scene: this, root: this.root, scale: this.px.scale, x: right.x - 2, y, w: right.w + 4, h: REGISTER.row + 3 },
      {
        value, label: t(`teacher.calendar.${kind}.words`), maxLength: MAX_ENTRY_TEXT, keepOnLeave: true,
        onDone: (text) => {
          this.leaveField = null;
          const now = this.curriculum;
          if (now === null) return;
          const next = change(now, text);
          if (next !== now) void this.save(next);
        },
        onCancel: () => { this.leaveField = null; },
      },
    );
  }

  /** What the marks and the tint say, under the month and the day. */
  private drawKey(book: RegisterLayout): void {
    const y = book.bottom - REGISTER.row + 4;
    const signs = [
      ...(['due', 'test', 'lesson', 'note'] as const).map((mark) => ({ picture: dayMark(mark), words: t(`teacher.calendar.key.${mark}`) })),
      { picture: practiceBox(), words: t('teacher.calendar.key.practice') },
    ];
    let { x } = book.left;
    for (const { picture, words } of signs) {
      this.fineImage(Math.round(x * 2), y * 2 + 7 - Math.floor(picture.height / 2), picture, CALENDAR_PALETTE);
      x += picture.width / 2 + 4;
      this.scaled(x, y, words, C.umberDark, SMALLEST_BUTTON_SCALE);
      x += this.textWidth(words) * SMALLEST_BUTTON_SCALE + 10;
    }
  }

  protected override toolbarItems(): ToolbarItem[] {
    const { taken } = this;
    if (taken === null) return [];
    return [{ label: t('teacher.calendar.undo'), onClick: () => {
      this.settle();
      if (this.curriculum !== null) void this.save(restoreEntry(this.curriculum, taken.at, taken.entry), null);
    } }];
  }

  /** Saves the curriculum as shown at once, so a press while a save is under way builds on it; a failed save says so and shows what is kept. */
  private save(next: Curriculum, taken: Taken | null = this.taken): Promise<void> {
    const { player } = this;
    const here = () => this.scene.isActive() && this.player === player;
    this.curriculum = next;
    this.taken = taken;
    if (here()) this.redraw();
    const { profiles } = contextOf(this);
    this.saving = this.saving.then(async () => {
      const ok = await profiles.saveCurriculum(player, next);
      if (!here()) return;
      this.held = false;
      if (ok) this.kept = { curriculum: next, taken };
      else if (this.curriculum === next) ({ curriculum: this.curriculum, taken: this.taken } = this.kept);
      this.status = ok ? '' : t('admin.failed');
      this.redraw();
    });
    return this.saving;
  }
}
