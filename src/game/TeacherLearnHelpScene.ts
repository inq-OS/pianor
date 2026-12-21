import type { AutotrainNumber } from '../core/autotrain/rules';
import type { LearnSettings } from '../core/learn/progress';
import { REGISTER, registerRows, type RegisterLayout } from '../core/layout/register';
import { clipToWidth } from '../core/text/clip';
import { t } from '../core/text/strings';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { startScene } from './scenes';
import {
  canStepTempoNumber, clearTempoNumber, helpOn, learnHelpChanged, learnHelpNote, learnHelpPages, ownTempoNumber, setLearnHelp, shownTempoNumber, stepTempoNumber,
  tempoNumberText, type LearnHelpLine, type LearnHelpPart,
} from './teacher/learnHelpForm';
import { C } from './ui/pixel/palette';
import { inkRing, RING_PAD } from './ui/pixel/paint/register';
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
const PART_TITLE = { learn: 'teacher.learnHelp', tempo: 'teacher.learnHelp.tempo', numbers: 'teacher.learnHelp.numbers' } as const satisfies Record<LearnHelpPart, string>;

/**
 * The teacher's Learn help page for a player (ft_1_64 rule 10, ft_1_35 rule 18): the aids of Learn's layers, each on or off
 * (Pulse's help click, the book's tidy card, the Tempo layer's aids), and the Tempo layer's numbers, a page each part: a
 * number's value at the left page's edge, the System config value dim while blank, its steps and a back-to-blank box on the
 * right page. Laid out as the young-player page (`TeacherYoungScene`): a ruled line an aid, Yes and No ringed
 * on the right page; every press changes the draft and shows it, Save keeps it in the player's learning settings and stays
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
    const first = this.registerTitle(left, book.top, t(PART_TITLE[part])) + 2;
    entries.forEach((entry, row) => {
      const y = first + row * REGISTER.row;
      if ('aid' in entry) this.aidLine(book, y, draft, entry.aid);
      else this.numberLine(book, y, draft, entry.number);
    });
    const last = this.ruleToFoot({ ...book, bottom: book.bottom - REGISTER.pager }, first);
    // what the aids do under their lines on the right page, where they fit; on the numbers' page, what blank means
    let y = first + entries.length * REGISTER.row;
    const notes = part === 'numbers' ? [t('teacher.learnHelp.numbersNote')] : part === 'tempo' ? [t('teacher.learnHelp.tempoNote')] : entries.map((e) => ('aid' in e ? learnHelpNote(e.aid) : null));
    for (const note of notes) {
      if (note === null || y + (this.textLines(note, right.w).length - 1) * REGISTER.row >= last) continue;
      y += this.ruledText(right, y, note, C.umberDark) * REGISTER.row;
    }
    this.pager({ page: index, pages: pages.length, first: index, count: 1, paged: pages.length > 1 }, (next) => { this.page = next; this.redraw(); });
    if (this.status) this.label(left.x, last, this.status, C.redDark, { maxWidth: left.w });
    else if (this.leaving) this.label(left.x, last, t('teacher.cast.leave'), C.redDark, { maxWidth: left.w + right.w });
    else if (this.unsaved()) this.label(left.x, last, t('teacher.cast.unsaved'), C.umberDark, { maxWidth: left.w });
  }

  /** An aid's line: its name on the left page, Yes and No on the right, the chosen one ringed in red ink (d145). */
  private aidLine(book: RegisterLayout, y: number, draft: LearnSettings, line: LearnHelpLine): void {
    const { left, right } = book;
    this.label(left.x, y, clipToWidth(t(`teacher.learnHelp.line.${line}`), left.w, (v) => this.textWidth(v)), C.umberDark);
    let x = right.x;
    const choice = (label: string, chosenNow: boolean, onClick: () => void) => {
      const w = this.textWidth(label);
      const at = x + 4;
      if (chosenNow) this.fineImage(at * 2 - RING_PAD - 4, y * 2 - RING_PAD - 1, inkRing(w * 2 + 8, (REGISTER.row - 4) * 2)).setName('learnHelpChosen');
      this.button({ x: at + w / 2, y: y + 4, width: w + 4, height: REGISTER.row + 2, look: 'ink', label, labelWidth: w + 2, onClick }).setActive(chosenNow);
      x += w + CHOICE_GAP;
    };
    const on = helpOn(draft, line);
    choice(t('teacher.keys.yes'), on, () => this.change(setLearnHelp(draft, line, true)));
    choice(t('teacher.keys.no'), !on, () => this.change(setLearnHelp(draft, line, false)));
  }

  /**
   * A Tempo number's line: its name, and its value at the left page's edge (the System config value, dim, while blank); on the
   * right page a step down and up within its tunable's bounds and back to blank, as the System config page's field is.
   */
  private numberLine(book: RegisterLayout, y: number, draft: LearnSettings, key: AutotrainNumber): void {
    const { left, right } = book;
    const own = ownTempoNumber(draft, key);
    const value = tempoNumberText(key, shownTempoNumber(draft, key));
    this.valueLine(left, y, t(`teacher.learnHelp.number.${key}`), C.umberDark, value, own === undefined ? C.dim : C.ink);
    let x = right.x;
    const box = (label: string, tooltip: string, onClick: () => void, disabled: boolean) => {
      this.button({ x: x + STEP.w / 2, y: y + 3, width: STEP.w, height: REGISTER.row + 1, look: 'ink', inkBox: true, label, labelWidth: STEP.w - 4, tooltip, onClick, disabled });
      x += STEP.w + STEP.gap;
    };
    box('-', t('teacher.learnHelp.down'), () => this.change(stepTempoNumber(draft, key, -1)), !canStepTempoNumber(draft, key, -1));
    box('+', t('teacher.learnHelp.up'), () => this.change(stepTempoNumber(draft, key, 1)), !canStepTempoNumber(draft, key, 1));
    box('x', t('teacher.learnHelp.blank'), () => this.change(clearTempoNumber(draft, key)), own === undefined);
  }

  protected override toolbarItems(): ToolbarItem[] {
    if (this.draft === null) return [];
    return [{ label: t('teacher.save'), disabled: !this.unsaved(), onClick: () => { if (this.draft) void this.save(this.draft); } }];
  }

  /** Saves the player's learning settings; a failed save keeps the draft and says so. */
  private async save(next: LearnSettings): Promise<void> {
    if (this.saving || this.saved === null) return;
    this.saving = true;
    const player = this.player;
    const ok = await contextOf(this).profiles.setLearnSettingsOf(player, next);
    this.saving = false;
    if (!this.scene.isActive() || this.player !== player) return;
    if (ok) { this.saved = next; this.leaving = false; }
    this.status = ok ? '' : t('admin.failed');
    this.redraw();
  }
}
