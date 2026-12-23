import { setWhen, takeBack, tunesWait, type Placing } from '../core/placing';
import { REGISTER } from '../core/layout/register';
import { t } from '../core/text/strings';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { INTERVALS_LADDER, READING_LADDERS, VALUES_LADDER } from './profile/ladders';
import { startScene } from './scenes';
import { TeacherPage } from './TeacherPage';
import { C } from './ui/pixel/palette';
import type { ToolbarItem } from './ui/pixel/PixelScene';

/** Whose starting levels. */
export interface TeacherStartLevelsData {
  player: string;
}

type When = 'kiur' | 'next' | 'never';
const WHEN = ['kiur', 'next', 'never'] as const;

/**
 * The teacher's Starting levels page for a player (ft_1_74 rule 8): when Kiur brings the placing round (he decides, on the
 * next visit, never), when it was last played, and the levels it found that playing has not earned yet, which one press takes
 * back and another puts back. Laid out as the other settings pages of the register: every press changes the draft and shows
 * it, Save keeps it and stays here, Back with something not saved says so first (d286, d293).
 */
export class TeacherStartLevelsScene extends TeacherPage {
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private player = '';
  private saved: { placing: Placing; found: Readonly<Record<string, number>> } | null = null;
  private draft: { when: When; take: boolean } = { when: 'kiur', take: false };
  private status = '';
  private saving = false;
  private leaving = false;
  private kept = false;

  constructor() {
    super('teacherStartLevels');
  }

  init(data: TeacherStartLevelsData): void {
    this.player = data.player;
    this.saved = null;
    this.draft = { when: 'kiur', take: false };
    this.status = '';
    this.saving = false;
    this.leaving = false;
    this.kept = false;
  }

  override create(): void {
    super.create();
    guardTeacher(this);
    void this.read();
  }

  /** The player's save as it stands, and the draft at it. */
  private async read(): Promise<void> {
    const player = this.player;
    const saved = await contextOf(this).profiles.placingOf(player);
    if (!this.scene.isActive() || this.player !== player) return;
    if (saved === null) this.status = t('admin.failed');
    else {
      this.saved = saved;
      this.draft = { when: saved.placing.when ?? 'kiur', take: false };
    }
    this.redraw();
  }

  protected override back(): void {
    if (this.unsaved() && !this.leaving) { this.leaving = true; this.redraw(); return; }
    startScene(this, 'teacher', { player: this.player });
  }

  private unsaved(): boolean {
    return this.saved !== null && (this.draft.take || this.draft.when !== (this.saved.placing.when ?? 'kiur'));
  }

  private change(change: Partial<TeacherStartLevelsScene['draft']>): void {
    this.draft = { ...this.draft, ...change };
    this.kept = false;
    this.status = '';
    this.leaving = false;
    this.redraw();
  }

  protected draw(): void {
    this.sky();
    const book = this.register();
    const { left, right } = book;
    const { saved, draft } = this;
    if (saved === null) {
      if (this.status) this.label(left.x, book.top, this.status, C.redDark, { maxWidth: left.w });
      return;
    }
    const first = this.registerTitle(left, book.top, t('teacher.startLevels')) + 2;
    const line = (n: number) => first + n * REGISTER.row;
    this.ruleToFoot(book, first);
    this.label(left.x, line(0), t('teacher.startLevels.when'), C.umberDark);
    this.choiceBoxes(right, right.x + 4, line(0), WHEN.map((when) => ({ label: t(`teacher.startLevels.${when}`), chosen: draft.when === when, onClick: () => this.change({ when }) })));
    const { last } = saved.placing;
    let row = 1;
    const played = last ? t('teacher.startLevels.last', { day: last.day.slice(5), minutes: Math.max(1, Math.round(last.ms / 60_000)), tunes: last.tunes }) : t('teacher.startLevels.notYet');
    row += this.ruledText(left, line(row), played, C.umberDark);
    if (tunesWait(saved.placing)) row += this.ruledText(left, line(row), t('teacher.startLevels.waiting'), C.umberDark);
    this.ruledText(left, line(row + 1), t('teacher.startLevels.note'), C.buffDeep);
    // the found levels on the right page, under the choice
    const found = this.foundLines(saved.found);
    if (found.length === 0) {
      this.label(right.x, line(1), t('teacher.startLevels.none'), C.umberDark);
    } else {
      this.label(right.x, line(1), t('teacher.startLevels.found'), C.umberDark);
      const ink = draft.take ? C.buffDeep : C.ink;
      found.forEach((text, i) => this.label(right.x + 4, line(2 + i), text, ink, { maxWidth: right.w - 4 }));
      const at = 2 + found.length;
      this.choiceBoxes(right, right.x, line(at) + 4, [{ label: t(draft.take ? 'teacher.startLevels.putBack' : 'teacher.startLevels.takeBack'), chosen: false, onClick: () => this.change({ take: !draft.take }) }]);
      if (draft.take) this.label(right.x, line(at + 1) + 4, t('teacher.startLevels.taken'), C.redDark, { maxWidth: right.w });
    }
    if (this.status) this.label(left.x, line(row), this.status, C.redDark, { maxWidth: left.w });
  }

  /** The found levels as lines: the reading branches by their notes, three to a line, then lengths, then steps and leaps. */
  private foundLines(found: Readonly<Record<string, number>>): string[] {
    const branches = READING_LADDERS.flatMap((l) => (found[l.id] ? [`${l.branch?.mark ?? l.id}: ${found[l.id]}`] : []));
    const lines: string[] = [];
    for (let i = 0; i < branches.length; i += BRANCHES_A_LINE) lines.push(branches.slice(i, i + BRANCHES_A_LINE).join('   '));
    if (found[VALUES_LADDER.id]) lines.push(`${t('teacher.startLevels.values')}: ${found[VALUES_LADDER.id]}`);
    if (found[INTERVALS_LADDER.id]) lines.push(`${t('teacher.startLevels.intervals')}: ${found[INTERVALS_LADDER.id]}`);
    return lines;
  }

  protected override toolbarItems(): ToolbarItem[] {
    if (this.saved === null) return [];
    return [this.saveItem({ unsaved: this.unsaved(), leaving: this.leaving, saved: this.kept }, () => void this.save())];
  }

  /** Saves the draft over the player's save as it is now; a failed save keeps the draft and says so. */
  private async save(): Promise<void> {
    if (this.saving || !this.unsaved()) return;
    this.saving = true;
    const { player, draft } = this;
    const ok = await contextOf(this).profiles.changePlacing(player, (placing) => {
      const when = draft.when === (placing.when ?? 'kiur') ? placing : setWhen(placing, draft.when);
      return draft.take ? takeBack(when) : when;
    });
    this.saving = false;
    if (!this.scene.isActive() || this.player !== player) return;
    if (!ok) { this.status = t('admin.failed'); this.redraw(); return; }
    this.leaving = false;
    this.kept = true;
    await this.read();
  }
}

/** The branches' levels of a line, wide enough apart to read as pairs. */
const BRANCHES_A_LINE = 3;
