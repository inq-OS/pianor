import type { Curriculum } from '../core/curriculum/curriculum';
import { REGISTER, type RegisterLayout } from '../core/layout/register';
import { clipToWidth } from '../core/text/clip';
import { t } from '../core/text/strings';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { keyLightsOnDevice } from './keyLightsOnDevice';
import { startScene } from './scenes';
import { youngHelpOn, YOUNG_SWITCHES, type YoungSwitch } from '../core/young/youngPlayer';
import { becomesYoung, canStepLightAfter, setHelp, setYoung, stepLightAfter, youngChanged, youngLines, type YoungLine } from './teacher/youngForm';
import { C } from './ui/pixel/palette';
import { inkRing, RING_PAD } from './ui/pixel/paint/register';
import { type ToolbarItem } from './ui/pixel/PixelScene';
import { TeacherPage } from './TeacherPage';

/** Whose page. */
export interface TeacherYoungData {
  player: string;
}

const isSwitch = (line: YoungLine): line is YoungSwitch => (YOUNG_SWITCHES as readonly string[]).includes(line);

/** A step button (an inked box, d130). */
const STEP = { w: 26, gap: 3 } as const;
/** The room between two chosen-or-not words on a line. */
const CHOICE_GAP = 9;

/**
 * The teacher marks a player young (ft_1_61 slice 1): yes or no, and the seconds before the awaited key lights (only where
 * the device lights keys, ft_Y_06 rule 8). Laid out as the key-lights page (`TeacherKeyLightsScene`): a ruled line a setting,
 * its value at the left page's edge and its buttons on the right page; every press changes the draft and shows it, Save
 * keeps it in the player's curriculum and, for a player just marked young, switches their key light on once (rule 2); Back
 * with anything not saved says so first (d286, d293). The rules are `teacher/youngForm.ts`.
 */
export class TeacherYoungScene extends TeacherPage {
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private player = '';
  private saved: Curriculum | null = null;
  private draft: Curriculum | null = null;
  private status = '';
  private saving = false;
  private leaving = false;

  constructor() {
    super('teacherYoung');
  }

  init(data: TeacherYoungData): void {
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
    void contextOf(this).profiles.curriculumOf(player).then((curriculum) => {
      if (!this.scene.isActive() || this.player !== player) return;
      if (curriculum === null) this.status = t('admin.failed');
      else { this.saved = curriculum; this.draft = curriculum; }
      this.redraw();
    });
  }

  protected override back(): void {
    if (this.unsaved() && !this.leaving) { this.leaving = true; this.redraw(); return; }
    startScene(this, 'teacher', { player: this.player });
  }

  private unsaved(): boolean {
    return this.saved !== null && this.draft !== null && youngChanged(this.saved, this.draft);
  }

  /** The draft's young player as the page shows it now, for the tests. */
  get young(): Curriculum['young'] | null {
    return this.draft === null ? null : this.draft.young;
  }

  private change(next: Curriculum): void {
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

  private drawForm(book: RegisterLayout, draft: Curriculum): void {
    const { left, right } = book;
    const first = this.registerTitle(left, book.top, t('teacher.young')) + 2;
    const young = draft.young;
    const lines = youngLines(keyLightsOnDevice(contextOf(this)));
    // the young line's ring is its value; only the wait shows a value, beside its steps
    const valueOf: Record<YoungLine, string> = {
      young: '',
      lightAfter: young ? t('teacher.young.seconds', { n: young.lightAfterS }) : '-',
      grows: '', ring: '', prizes: '',
    };
    lines.forEach((line, row) => {
      const y = first + row * REGISTER.row;
      const shown = valueOf[line];
      this.label(left.x + left.w - this.textWidth(shown), y, shown, line === 'lightAfter' && !young ? C.dim : C.ink);
      // the lines of a player not young are dim: they do nothing until the player is marked young
      this.label(left.x, y, clipToWidth(t(`teacher.young.line.${line}`), left.w - this.textWidth(shown) - 6, (v) => this.textWidth(v)), line !== 'young' && !young ? C.dim : C.umberDark);
      let x = right.x;
      const box = (label: string, onClick: () => void, disabled: boolean) => {
        this.button({ x: x + STEP.w / 2, y: y + 3, width: STEP.w, height: REGISTER.row + 1, look: 'ink', inkBox: true, label, labelWidth: STEP.w - 4, onClick, disabled });
        x += STEP.w + STEP.gap;
      };
      // a choice: a written word, ringed in red ink while chosen, as on the key-lights page (d145)
      const choice = (label: string, chosenNow: boolean, onClick: () => void) => {
        const w = this.textWidth(label);
        const at = x + 4;
        if (chosenNow) this.fineImage(at * 2 - RING_PAD - 4, y * 2 - RING_PAD - 1, inkRing(w * 2 + 8, (REGISTER.row - 4) * 2)).setName('youngChosen');
        this.button({ x: at + w / 2, y: y + 4, width: w + 4, height: REGISTER.row + 2, look: 'ink', label, labelWidth: w + 2, onClick }).setActive(chosenNow);
        x += w + CHOICE_GAP;
      };
      if (line === 'young') {
        choice(t('teacher.keys.yes'), young !== undefined, () => this.change(setYoung(draft, true)));
        choice(t('teacher.keys.no'), young === undefined, () => this.change(setYoung(draft, false)));
      }
      if (isSwitch(line) && young) {
        choice(t('teacher.keys.yes'), youngHelpOn(young, line), () => this.change(setHelp(draft, line, true)));
        choice(t('teacher.keys.no'), !youngHelpOn(young, line), () => this.change(setHelp(draft, line, false)));
      }
      if (line === 'lightAfter') {
        box('-', () => this.change(stepLightAfter(draft, -1)), !canStepLightAfter(draft, -1));
        box('+', () => this.change(stepLightAfter(draft, 1)), !canStepLightAfter(draft, 1));
      }
    });
    const notes = first + lines.length * REGISTER.row;
    const last = this.ruleToFoot(book, first);
    // what the switch is for stays on the page; what the wait does sits under its steps; what is not saved on the last line
    this.label(left.x, notes, t('teacher.young.note'), C.umberDark, { maxWidth: left.w });
    if (lines.includes('lightAfter')) this.ruledText(right, notes, t('teacher.young.noteLight'), C.umberDark);
    if (this.status) this.label(left.x, last, this.status, C.redDark, { maxWidth: left.w });
    else if (this.leaving) this.label(left.x, last, t('teacher.cast.leave'), C.redDark, { maxWidth: left.w + right.w });
    else if (this.unsaved()) this.label(left.x, last, t('teacher.cast.unsaved'), C.umberDark, { maxWidth: left.w });
  }

  protected override toolbarItems(): ToolbarItem[] {
    if (this.draft === null) return [];
    const draft = this.draft;
    return [{ label: t('teacher.save'), disabled: !this.unsaved(), onClick: () => void this.save(draft) }];
  }

  /** Saves the player's curriculum; a player just marked young gets their key light switched on (rule 2). A failed save keeps the draft and says so. */
  private async save(next: Curriculum): Promise<void> {
    if (this.saving || this.saved === null) return;
    this.saving = true;
    const player = this.player;
    const context = contextOf(this);
    const lightOn = becomesYoung(this.saved, next) && keyLightsOnDevice(context);
    const ok = await context.profiles.saveCurriculum(player, next) && (!lightOn || await context.profiles.setKeyLightsOf(player, true));
    this.saving = false;
    if (!this.scene.isActive() || this.player !== player) return;
    if (ok) { this.saved = next; this.leaving = false; }
    this.status = ok ? '' : t('admin.failed');
    this.redraw();
  }
}
