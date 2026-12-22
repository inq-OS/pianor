import type { Curriculum } from '../core/curriculum/curriculum';
import { pageOf } from '../core/layout/paging';
import { REGISTER, registerRows, type RegisterLayout } from '../core/layout/register';
import { clipToWidth } from '../core/text/clip';
import { t } from '../core/text/strings';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { keyLightsOnDevice } from './keyLightsOnDevice';
import { startScene } from './scenes';
import { COLOUR_SWITCHES, rowColoursOf, youngHelpOn, youngStage, YOUNG_STAGES, YOUNG_SWITCHES, type YoungSwitch } from '../core/young/youngPlayer';
import { COLOUR_SETS } from '../core/young/colours';
import { becomesYoung, canStepLightAfter, canStepRowColours, setColours, setHelp, setStage, setYoung, stepLightAfter, stepRowColours, youngChanged, youngLines, type YoungLine } from './teacher/youngForm';
import { C } from './ui/pixel/palette';
import { inkRing, RING_PAD } from './ui/pixel/paint/register';
import { type ToolbarItem } from './ui/pixel/PixelScene';
import { TeacherPage } from './TeacherPage';

/** Whose page. */
export interface TeacherYoungData {
  player: string;
}

const isSwitch = (line: YoungLine): line is YoungSwitch => ([...YOUNG_SWITCHES, ...COLOUR_SWITCHES] as readonly string[]).includes(line);
/** The lines with a number beside their steps. */
const STEPPED: readonly YoungLine[] = ['lightAfter', 'rowColours'];
/** On a page too short for every line, the young line and the colour lines take the first page, the key light's the second. */
const FIRST_PAGE_LINES = 8;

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
  /** The page of lines shown, where they do not fit on one. */
  private page = 0;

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
    this.page = 0;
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
    const all = youngLines(keyLightsOnDevice(contextOf(this)));
    // the last lines hold the notes and what is not saved; a page too short for every line shows the colours, then the light
    const fit = registerRows(first, book.bottom - 2 * REGISTER.row, REGISTER.row);
    const slice = pageOf(all.length, this.page, { singlePageMax: fit.single, perPage: Math.min(FIRST_PAGE_LINES, fit.paged) });
    const lines = all.slice(slice.first, slice.first + slice.count);
    // the young line's ring is its value; only the wait shows a value, beside its steps
    const valueOf: Record<YoungLine, string> = {
      young: '', stage: '', colours: '',
      lightAfter: young ? t('teacher.young.seconds', { n: young.lightAfterS }) : '-',
      rowColours: young ? String(rowColoursOf(young)) : '-',
      grows: '', ring: '', prizes: '', letters: '', holds: '', staffColours: '', tint: '', shine: '', shimmer: '', marks: '', kiur: '',
    };
    lines.forEach((line, row) => {
      const y = first + row * REGISTER.row;
      const shown = valueOf[line];
      this.label(left.x + left.w - this.textWidth(shown), y, shown, STEPPED.includes(line) && !young ? C.dim : C.ink);
      // the lines of a player not young are dim: they do nothing until the player is marked young
      this.label(left.x, y, clipToWidth(t(`teacher.young.line.${line}`), left.w - this.textWidth(shown) - 6, (v) => this.textWidth(v)), line !== 'young' && !young ? C.dim : line === 'tint' && young && !youngHelpOn(young, 'staffColours') ? C.dim : C.umberDark);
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
      if (line === 'stage' && young) for (const stage of YOUNG_STAGES) choice(t(`teacher.young.stage.${stage}`), youngStage(young) === stage, () => this.change(setStage(draft, stage)));
      if (line === 'colours' && young) for (const set of COLOUR_SETS) choice(t(`teacher.young.colours.${set}`), (young.colours ?? 'classroom') === set, () => this.change(setColours(draft, set)));
      if (line === 'rowColours') {
        box('-', () => this.change(stepRowColours(draft, -1)), !canStepRowColours(draft, -1));
        box('+', () => this.change(stepRowColours(draft, 1)), !canStepRowColours(draft, 1));
      }
      if (line === 'lightAfter') {
        box('-', () => this.change(stepLightAfter(draft, -1)), !canStepLightAfter(draft, -1));
        box('+', () => this.change(stepLightAfter(draft, 1)), !canStepLightAfter(draft, 1));
      }
    });
    const notes = first + lines.length * REGISTER.row;
    // the last line keeps clear of the pager
    const last = this.ruleToFoot(slice.paged ? { ...book, bottom: book.bottom - REGISTER.pager } : book, first);
    // what the switch is for stays on the page; what the wait does sits under its steps; what is not saved on the last line
    // what the switch is for gives its room to what is not saved, as the key-lights page does
    const status = this.status !== '' || this.leaving || this.unsaved();
    if (lines.includes('young') && !status) this.label(left.x, notes, t('teacher.young.note'), C.umberDark, { maxWidth: left.w });
    // what the wait does, only where it fits above the pager (a short page with every light line has no room for it)
    const noteLight = t('teacher.young.noteLight');
    if (lines.includes('lightAfter') && notes + (this.textLines(noteLight, right.w).length - 1) * REGISTER.row <= last) this.ruledText(right, notes, noteLight, C.umberDark);
    if (slice.paged) this.pager(slice, (next) => { this.page = next; this.redraw(); });
    if (this.status) this.label(left.x, last, this.status, C.redDark, { maxWidth: left.w });
    else if (this.leaving) this.label(left.x, last, t('teacher.cast.leave'), C.redDark, { maxWidth: left.w + right.w });
    else if (this.unsaved()) this.label(left.x, last, t('teacher.cast.unsaved'), C.umberDark, { maxWidth: left.w });
  }

  protected override toolbarItems(): ToolbarItem[] {
    if (this.draft === null) return [];
    // Save keeps the draft as it is when pressed
    return [{ label: t('teacher.save'), disabled: !this.unsaved(), onClick: () => { if (this.draft) void this.save(this.draft); } }];
  }

  /** Saves the player's curriculum; a player just marked young gets their key light switched on (rule 2). A failed save keeps the draft and says so. */
  private async save(next: Curriculum): Promise<void> {
    if (this.saving || this.saved === null) return;
    this.saving = true;
    const player = this.player;
    const context = contextOf(this);
    const lightOn = becomesYoung(this.saved, next) && keyLightsOnDevice(context);
    // the light first: it is refused while the player is open in another window, and then nothing is changed
    const ok = (!lightOn || await context.profiles.setKeyLightsOf(player, true)) && await context.profiles.saveCurriculum(player, next);
    this.saving = false;
    if (!this.scene.isActive() || this.player !== player) return;
    if (ok) { this.saved = next; this.leaving = false; }
    this.status = ok ? '' : t('admin.failed');
    this.redraw();
  }
}
