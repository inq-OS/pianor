import type { LearnSettings } from '../core/learn/progress';
import type { RegisterLayout } from '../core/layout/register';
import { REGISTER } from '../core/layout/register';
import { clipToWidth } from '../core/text/clip';
import { t } from '../core/text/strings';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { startScene } from './scenes';
import { helpOn, LEARN_HELP_LINES, learnHelpChanged, learnHelpNote, setLearnHelp, setTeacherCounts, TEACHER_COUNTS, teacherCountsOf } from './teacher/learnHelpForm';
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

/**
 * The teacher's Learn help page for a player (ft_1_64 rule 10): the aids of Learn's layers, each on or off (Pulse's help
 * click after uneven runs, the book's tidy card), and Performance's allowed slips over the student's own (ft_1_67 rule 5). Laid out as the young-player page (`TeacherYoungScene`): a ruled line an aid, Yes and No ringed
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
    const first = this.registerTitle(left, book.top, t('teacher.learnHelp')) + 2;
    LEARN_HELP_LINES.forEach((line, row) => {
      const y = first + row * REGISTER.row;
      this.label(left.x, y, clipToWidth(t(`teacher.learnHelp.line.${line}`), left.w, (v) => this.textWidth(v)), C.umberDark);
      let x = right.x;
      // a choice: a written word, ringed in red ink while chosen, as on the young-player page (d145)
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
    });
    // Performance's lowest counting medal (ft_1_67 rule 5): the student's own choice, or the teacher's medal over it
    const countsY = first + LEARN_HELP_LINES.length * REGISTER.row;
    this.label(left.x, countsY, clipToWidth(t('teacher.learnHelp.line.counts'), left.w, (v) => this.textWidth(v)), C.umberDark);
    let countsX = right.x;
    const countsNow = teacherCountsOf(draft);
    for (const medal of TEACHER_COUNTS) {
      const label = medal === null ? t('teacher.learnHelp.counts.student') : t(`medal.${medal}`);
      const w = this.textWidth(label);
      const at = countsX + 4;
      const chosenNow = medal === countsNow;
      if (chosenNow) this.fineImage(at * 2 - RING_PAD - 4, countsY * 2 - RING_PAD - 1, inkRing(w * 2 + 8, (REGISTER.row - 4) * 2)).setName('learnHelpChosen');
      this.button({ x: at + w / 2, y: countsY + 4, width: w + 4, height: REGISTER.row + 2, look: 'ink', label, labelWidth: w + 2, onClick: () => this.change(setTeacherCounts(draft, medal)) }).setActive(chosenNow);
      countsX += w + CHOICE_GAP;
    }
    const notes = first + (LEARN_HELP_LINES.length + 1) * REGISTER.row;
    const last = this.ruleToFoot(book, first);
    // what the aid does under its line on the right page; what is not saved on the last line
    let y = notes;
    for (const line of LEARN_HELP_LINES) y += this.ruledText(right, y, learnHelpNote(line), C.umberDark) * REGISTER.row;
    this.ruledText(right, y, t('teacher.learnHelp.note.counts'), C.umberDark);
    if (this.status) this.label(left.x, last, this.status, C.redDark, { maxWidth: left.w });
    else if (this.leaving) this.label(left.x, last, t('teacher.cast.leave'), C.redDark, { maxWidth: left.w + right.w });
    else if (this.unsaved()) this.label(left.x, last, t('teacher.cast.unsaved'), C.umberDark, { maxWidth: left.w });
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
