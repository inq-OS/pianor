import { pagerBoxes } from '../core/layout/cardGrid';
import { AUTOTRAIN_RULES, type AutotrainNumber } from '../core/autotrain/rules';
import type { LearnSettings } from '../core/learn/progress';
import { REGISTER, registerRows, type RegisterLayout } from '../core/layout/register';
import { clipToWidth } from '../core/text/clip';
import { t } from '../core/text/strings';
import { LAP_RULES, type LapNumber } from '../core/transport/lapStreak';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { startScene } from './scenes';
import {
  canStepLapNumber, clearLapNumber, ownLapNumber, shownLapNumber, stepLapNumber,
  canStepTempoNumber, clearTempoNumber, helpChanged, helpOn, learnHelpChanged, learnHelpNote, learnHelpPages, ownTempoNumber, setLearnHelp, setTeacherCounts, shownTempoNumber, stepTempoNumber,
  PIANO_STAVES, pianoStavesOf, setPianoStaves, TEACHER_COUNTS, teacherCountsOf, tempoNumberShown, tempoNumberText, type LearnHelpLine, type LearnHelpPart,
} from './teacher/learnHelpForm';
import { C } from './ui/pixel/palette';
import { inkDot } from './ui/pixel/paint/register';
import { type ToolbarItem } from './ui/pixel/PixelScene';
import { TeacherPage } from './TeacherPage';

/** Whose Learn help. */
export interface TeacherLearnHelpData {
  player: string;
}

/** The room between two chosen-or-not words on a line. */
const CHOICE_GAP = 9;
/** A step button (an inked box, d130), as on the young-player page. */
const STEP = { w: 22, gap: 3 } as const;
/** Each part's heading. */
const PART_TITLE = { notes: 'teacher.learnHelp', learn: 'teacher.learnHelp', counts: 'teacher.learnHelp', book: 'teacher.learnHelp.book', stand: 'teacher.learnHelp.stand', playing: 'teacher.learnHelp.stand', rhythm: 'teacher.learnHelp.stand', band: 'teacher.learnHelp.band', laps: 'teacher.learnHelp.laps', piano: 'teacher.learnHelp.piano', tempo: 'teacher.learnHelp.tempo', numbers: 'teacher.learnHelp.numbers' } as const satisfies Record<LearnHelpPart, string>;
/** A number's line: what it shows, and what its buttons do to the draft. */
interface SteppedLine {
  name: string;
  value: string;
  /** The System config value, written beside a number the teacher set, with no unit so that it stays on its line. */
  standard: string;
  /** The teacher set it for this player. */
  own: boolean;
  can(by: 1 | -1): boolean;
  step(by: 1 | -1): LearnSettings;
  clear(): LearnSettings;
}
/** The Yes and No boxes' width: the same for both, so the chosen one fills a box as wide as the other. */
const CHOICE_W = 34;

/**
 * The teacher's Learn help page for a player (ft_1_64 rule 10, ft_1_35 rule 18): the aids of Learn's layers, each on or off
 * (Pulse's help click, the book's tidy card, the Tempo layer's aids), Performance's lowest counting medal over the student's own
 * (ft_1_67 rule 5, a line of choices beside Pulse's aid), and the Tempo layer's numbers, a page each part: a
 * number's value at the left page's edge, the System config value pale while blank (the default beside a set one), its steps
 * on the right page and a back-to-default box only where the number is set. Laid out as the young-player page
 * (`TeacherYoungScene`): a ruled line an aid, Yes and No in boxes on the right page, the chosen one filled and a mark beside
 * a line changed from its default; Not saved yet sits beside Save; every press changes the draft and shows it, Save keeps it in the player's learning settings and stays
 * here, Back with anything not saved says so first (d286, d293). The rules are `teacher/learnHelpForm.ts`.
 */
export class TeacherLearnHelpScene extends TeacherPage {
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private player = '';
  private saved: LearnSettings | null = null;
  private draft: LearnSettings | null = null;
  private status = '';
  private saving = false;
  private leaving = false;
  /** The last save was kept and nothing changed since: Saved stands beside Save. */
  private kept = false;
  /** The page of lines shown. */
  private page = 0;

  constructor() {
    super('teacherLearnHelp');
  }

  init(data: TeacherLearnHelpData): void {
    this.player = data.player;
    this.saved = null;
    this.draft = null;
    this.status = '';
    this.saving = false;
    this.leaving = false;
    this.kept = false;
    this.page = 0;
  }

  override create(): void {
    super.create();
    guardTeacher(this);
    const player = this.player;
    void contextOf(this).profiles.learnSettingsOf(player).then((settings) => {
      if (!this.scene.isActive() || this.player !== player) return;
      if (settings === null) this.status = t('admin.failed');
      else { this.saved = settings; this.draft = settings; }
      this.redraw();
    });
  }

  protected override back(): void {
    if (this.unsaved() && !this.leaving) { this.leaving = true; this.redraw(); return; }
    startScene(this, 'teacher', { player: this.player });
  }

  private unsaved(): boolean {
    return this.saved !== null && this.draft !== null && learnHelpChanged(this.saved, this.draft);
  }

  /** The draft as the page shows it now, for the tests. */
  get learnHelp(): LearnSettings | null {
    return this.draft;
  }

  private change(next: LearnSettings): void {
    this.draft = next;
    this.kept = false;
    this.status = '';
    this.leaving = false;
    this.redraw();
  }

  protected draw(): void {
    this.sky();
    const book = this.register();
    const draft = this.draft;
    if (draft === null) {
      if (this.status) this.label(book.left.x, book.top, this.status, C.redDark, { maxWidth: book.left.w });
      return;
    }
    this.drawForm(book, draft);
  }

  private drawForm(book: RegisterLayout, draft: LearnSettings): void {
    const { left, right } = book;
    // the pages are cut for the rows below the heading, the pager's room and the last line's (what is not saved)
    const head = REGISTER.row * 2 + 2;
    const pages = learnHelpPages(registerRows(book.top + head, book.bottom - REGISTER.row, REGISTER.row).paged);
    const index = Math.min(pages.length - 1, Math.max(0, this.page));
    const { part, entries } = pages[index]!;
    const sameParts = pages.filter((p) => p.part === part);
    const title = part === 'numbers' ? t(PART_TITLE[part], { page: sameParts.indexOf(pages[index]!) + 1, pages: sameParts.length }) : t(PART_TITLE[part]);
    const first = this.registerTitle(left, book.top, title) + 2;
    entries.forEach((entry, row) => {
      const y = first + row * REGISTER.row;
      if ('aid' in entry) this.aidLine(book, y, draft, entry.aid);
      else if ('counts' in entry) this.countsLine(book, y, draft);
      else if ('staves' in entry) this.stavesLine(book, y, draft);
      else if ('lap' in entry) this.lapLine(book, y, draft, entry.lap);
      else this.numberLine(book, y, draft, entry.number);
    });
    const last = this.ruleToFoot({ ...book, bottom: book.bottom - REGISTER.pager }, first);
    const rowsEnd = first + entries.length * REGISTER.row;
    if (part !== 'tempo' && part !== 'numbers') {
      // what each aid does, in the lines' order, under them down the left page and on down the right one
      let page = left;
      let y = rowsEnd;
      for (const note of entries.map((e) => ('aid' in e ? learnHelpNote(e.aid) : 'counts' in e ? t('teacher.learnHelp.note.counts') : 'staves' in e ? t('teacher.learnHelp.note.staves') : null))) {
        if (note === null) continue;
        const foot = (side: typeof left, from: number) => from + (this.textLines(note, side.w).length - 1) * REGISTER.row;
        if (page === left && foot(left, y) >= last) [page, y] = [right, rowsEnd];
        if (foot(page, y) >= last) continue;
        y += this.ruledText(page, y, note, C.umberDark) * REGISTER.row;
      }
    } else {
      // the part's note at the foot of the left page, a free line apart from the last row, above the status line
      const note = part === 'numbers' ? t('teacher.learnHelp.numbersNote') : t('teacher.learnHelp.tempoNote');
      const lines = this.textLines(note, left.w).length;
      const y = Math.max(rowsEnd + REGISTER.row, last - lines * REGISTER.row);
      if (y + (lines - 1) * REGISTER.row < last) this.ruledText(left, y, note, C.umberDark);
    }
    this.turner(book, index, pages.length);
    if (this.status) this.label(left.x, last, this.status, C.redDark, { maxWidth: left.w });
  }

  /** The pager: Previous and Next in boxes at the pages' foot, the page's number between them on their line. */
  private turner(book: RegisterLayout, index: number, count: number): void {
    if (count < 2) return;
    const y = pagerBoxes(this.px.width, this.px.height).previous.y;
    const h = REGISTER.row + 1;
    const wide = (label: string) => this.textWidth(label) + 14;
    const box = (x: number, label: string, disabled: boolean, to: number) =>
      this.button({ x, y: y + h / 2, width: wide(label), height: h, look: 'ink', inkBox: true, label, labelWidth: wide(label) - 4, disabled, onClick: () => { this.page = to; this.redraw(); } });
    const previous = t('menu.previous'), next = t('menu.next');
    box(book.left.x + wide(previous) / 2, previous, index === 0, index - 1);
    box(book.right.x + book.right.w - wide(next) / 2, next, index === count - 1, index + 1);
    this.label(0, y + h / 2 - 4, t('menu.page', { page: index + 1, pages: count }), C.dim).centerAt(book.mid);
  }

  /** An aid's line: its name on the left page, Yes and No on the right, the chosen one filled. */
  private aidLine(book: RegisterLayout, y: number, draft: LearnSettings, line: LearnHelpLine): void {
    const { left, right } = book;
    this.label(left.x, y, clipToWidth(t(`teacher.learnHelp.line.${line}`), left.w, (v) => this.textWidth(v)), C.umberDark);
    let x = right.x + 4;
    const on = helpOn(draft, line);
    const choice = (label: string, chosenNow: boolean, onClick: () => void) => {
      this.button({ x: x + CHOICE_W / 2, y: y + 3, width: CHOICE_W, height: REGISTER.row, look: 'ink', inkBox: true, inkFilled: true, label, labelWidth: CHOICE_W - 4, onClick }).setActive(chosenNow);
      x += CHOICE_W + CHOICE_GAP;
    };
    choice(t('teacher.keys.yes'), on, () => this.change(setLearnHelp(draft, line, true)));
    choice(t('teacher.keys.no'), !on, () => this.change(setLearnHelp(draft, line, false)));
    // a red dot where the line is not at its default
    if (helpChanged(draft, line)) this.fineImage(x * 2, y * 2 + 5, inkDot(C.redDark, 9)).setName('learnHelpChanged');
  }

  /**
   * Performance's lowest counting medal (ft_1_67 rule 5): its name on the left page, the student's own choice and the
   * medals on the right, in the boxes of the aids, the chosen one filled.
   */
  private countsLine(book: RegisterLayout, y: number, draft: LearnSettings): void {
    const { left, right } = book;
    this.label(left.x, y, clipToWidth(t('teacher.learnHelp.line.counts'), left.w, (v) => this.textWidth(v)), C.umberDark);
    const now = teacherCountsOf(draft);
    this.choiceBoxes(right, right.x + 4, y, TEACHER_COUNTS.map((medal) => ({
      label: medal === null ? t('teacher.learnHelp.counts.student') : t(`medal.${medal}`),
      chosen: medal === now,
      onClick: () => this.change(setTeacherCounts(draft, medal)),
    })));
  }

  /** On how many staves the notes of the piano navigation stand (ft_1_90 rule 19): as the student reads them, or the first 1 to 4; greyed while it is off. */
  private stavesLine(book: RegisterLayout, y: number, draft: LearnSettings): void {
    const { left, right } = book, off = !helpOn(draft, 'pianoKeys');
    this.label(left.x, y, clipToWidth(t('teacher.learnHelp.line.staves'), left.w, (v) => this.textWidth(v)), off ? C.dim : C.umberDark);
    const now = pianoStavesOf(draft);
    this.choiceBoxes(right, right.x + 4, y, PIANO_STAVES.map((staves) => ({
      label: staves === null ? t('teacher.learnHelp.staves.grow') : String(staves), chosen: staves === now, onClick: () => this.change(setPianoStaves(draft, staves)),
    })), off);
  }

  /**
   * A Tempo number's line: its name, and its value at the left page's edge (the System config value, dim, while blank); on the
   * right page a step down and up within its tunable's bounds and back to blank, as the System config page's field is.
   */
  private numberLine(book: RegisterLayout, y: number, draft: LearnSettings, key: AutotrainNumber): void {
    this.steppedLine(book, y, {
      name: t(`teacher.learnHelp.number.${key}`), value: tempoNumberShown(key, shownTempoNumber(draft, key)), standard: tempoNumberText(key, AUTOTRAIN_RULES[key]),
      own: ownTempoNumber(draft, key) !== undefined, can: (by) => canStepTempoNumber(draft, key, by), step: (by) => stepTempoNumber(draft, key, by), clear: () => clearTempoNumber(draft, key),
    });
  }

  /** A number of the laps of marked bars (core_03 rule 11), stepped as a Tempo number is. */
  private lapLine(book: RegisterLayout, y: number, draft: LearnSettings, key: LapNumber): void {
    const laps = (n: number) => t('teacher.learnHelp.unit.laps', { n });
    this.steppedLine(book, y, {
      name: t(`teacher.learnHelp.lap.${key}`), value: laps(shownLapNumber(draft, key)), standard: String(LAP_RULES[key]),
      own: ownLapNumber(draft, key) !== undefined, can: (by) => canStepLapNumber(draft, key, by), step: (by) => stepLapNumber(draft, key, by), clear: () => clearLapNumber(draft, key),
    });
  }

  private steppedLine(book: RegisterLayout, y: number, line: SteppedLine): void {
    const { left, right } = book;
    this.valueLine(left, y, line.name, C.umberDark, line.value, line.own ? C.ink : C.buffDeep);
    let x = right.x;
    const box = (label: string, tooltip: string, onClick: () => void, disabled: boolean) => {
      this.button({ x: x + STEP.w / 2, y: y + 3, width: STEP.w, height: REGISTER.row, look: 'ink', inkBox: true, label, labelWidth: STEP.w - 4, tooltip, onClick, disabled });
      x += STEP.w + STEP.gap;
    };
    box('-', t('teacher.learnHelp.down'), () => this.change(line.step(-1)), !line.can(-1));
    box('+', t('teacher.learnHelp.up'), () => this.change(line.step(1)), !line.can(1));
    // back to the default only where the number is set; its default is written beside it, pale
    if (line.own) {
      box('x', t('teacher.learnHelp.blank'), () => this.change(line.clear()), false);
      this.label(x + 4, y, t('teacher.learnHelp.default', { value: line.standard }), C.buffDeep, { maxWidth: right.x + right.w - x - 4 });
    }
  }

  protected override toolbarItems(): ToolbarItem[] {
    if (this.draft === null) return [];
    return [this.saveItem({ unsaved: this.unsaved(), leaving: this.leaving, saved: this.kept }, () => { if (this.draft) void this.save(this.draft); })];
  }

  /** Saves the player's learning settings; a failed save keeps the draft and says so. */
  private async save(next: LearnSettings): Promise<void> {
    if (this.saving || this.saved === null) return;
    this.saving = true;
    const player = this.player;
    const ok = await contextOf(this).profiles.setLearnSettingsOf(player, next);
    this.saving = false;
    if (!this.scene.isActive() || this.player !== player) return;
    if (ok) { this.saved = next; this.leaving = false; this.kept = true; }
    this.status = ok ? '' : t('admin.failed');
    this.redraw();
  }
}
