import type { Curriculum } from '../core/curriculum/curriculum';
import { REGISTER, registerRows, type RegisterLayout } from '../core/layout/register';
import { stickerSheet } from '../core/layout/stickerSheet';
import { clipToWidth } from '../core/text/clip';
import { language } from '../core/text/language';
import { reachTimes } from '../core/trainer/reachRecord';
import { t } from '../core/text/strings';
import { notesOnTheirOwn, type NoteFades } from '../core/young/fading';
import { lightWaitOf, type LightWait } from '../core/young/lightWait';
import { songCounts, type SongMark } from '../core/young/songRun';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { keyLightsOnDevice } from './keyLightsOnDevice';
import { startScene } from './scenes';
import { noteName } from './TeacherNotesScene';
import { COLOUR_SWITCHES, rowColoursOf, youngHelpOn, youngStage, YOUNG_STAGES, YOUNG_SWITCHES, type YoungSwitch, STAFF_TINTS, staffTintOf, songHand, songWay, type SongWay } from '../core/young/youngPlayer';
import { COLOUR_SETS } from '../core/young/colours';
import { becomesYoung, canStepLightAfter, canStepRowColours, setColours, setHand, setHelp, setStage, setYoung, stepLightAfter, stepRowColours, youngChanged, youngPages, type YoungLine, setTint } from './teacher/youngForm';
import { C } from './ui/pixel/palette';
import { type ToolbarItem } from './ui/pixel/PixelScene';
import { TeacherPage } from './TeacherPage';
import { YOUNG_SONGS } from './young/songs';

/** Whose page. */
export interface TeacherYoungData {
  player: string;
}

const isSwitch = (line: YoungLine): line is YoungSwitch => ([...YOUNG_SWITCHES, ...COLOUR_SWITCHES] as readonly string[]).includes(line);
/** The lines kept free under a page's settings for a save that failed; the notes show where there is more room. */
const NOTE_LINES = 1;
/** The room a page's heading takes, in cells. */
const HEADING = 24;

/** The room of one note's time on the right page, in cells. */
const TIME_W = 60;

/** A step button (an inked box, d130). */
const STEP = { w: 26, gap: 3 } as const;

/** The name of the songs' line for each way to play them: on the row, on the big staff. */
const SONG_LINES = {
  single: { right: ['teacher.young.line.songs', 'teacher.young.line.staffSongs'], left: ['teacher.young.line.leftSongs', 'teacher.young.line.leftStaffSongs'] },
  pairs: { right: ['teacher.young.line.pairSongs', 'teacher.young.line.pairStaffSongs'], left: ['teacher.young.line.leftPairSongs', 'teacher.young.line.leftPairStaffSongs'] },
} as const;

/**
 * The teacher marks a player young (ft_1_61 slice 1): yes or no, and the seconds before the awaited key lights (only where
 * the device lights keys, ft_Y_06 rule 8). Laid out as the key-lights page (`TeacherKeyLightsScene`): a ruled line a setting,
 * its value at the left page's edge and its choices in boxes on the right page, the chosen one filled; every press changes the draft and shows it, Save
 * keeps it in the player's curriculum and, for a player just marked young, switches their key light on once (rule 2); Back
 * with anything not saved says so first (d286, d293). The first page holds what every grown-up sets, how far the student is and
 * the key stickers to print; the pages after it hold every help (rule 15). The rules are `teacher/youngForm.ts`.
 */
export class TeacherYoungScene extends TeacherPage {
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private player = '';
  private saved: Curriculum | null = null;
  private draft: Curriculum | null = null;
  /** The student's songs and grown wait, read once; null until read or when it cannot be. */
  private progress: { songs: Readonly<Record<string, SongMark>>; lightWait: LightWait | undefined; notes: NoteFades } | null = null;
  /** Each note's middle time to its key, the slowest first (rule 20); null until read. */
  private times: ReturnType<typeof reachTimes> | null = null;
  private status = '';
  private saving = false;
  private leaving = false;
  /** The last save was kept and nothing changed since: Saved stands beside Save. */
  private kept = false;
  /** The page of lines shown, where they do not fit on one. */
  private page = 0;

  constructor() {
    super('teacherYoung');
  }

  init(data: TeacherYoungData): void {
    this.player = data.player;
    this.saved = null;
    this.draft = null;
    this.progress = null;
    this.times = null;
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
    const { profiles } = contextOf(this);
    void Promise.all([profiles.curriculumOf(player), profiles.youngProgressOf(player)]).then(([curriculum, progress]) => {
      if (!this.scene.isActive() || this.player !== player) return;
      this.progress = progress;
      if (curriculum === null) this.status = t('admin.failed');
      else { this.saved = curriculum; this.draft = curriculum; }
      this.redraw();
    });
    void profiles.practiceRecordOf(player).then((record) => {
      if (!this.scene.isActive() || this.player !== player) return;
      this.times = reachTimes(record);
      this.redraw();
    }).catch(() => undefined);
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

  /** What a line shows at the left page's edge: a number beside its steps. */
  private steppedValue(line: YoungLine, young: Curriculum['young']): string {
    if (line === 'rowColours') return young ? String(rowColoursOf(young)) : '-';
    if (line === 'lightAfter') return young ? t('teacher.young.seconds', { n: young.lightAfterS }) : '-';
    // how many notes stand as printed already, beside the switch that lets them
    if (line === 'fades' && young && youngHelpOn(young, 'fades')) return this.fadedNow();
    return '';
  }

  /** How many songs of the shelf the student has played, the way they are asked for now. */
  private songsOf(way: SongWay): string {
    const { played, clean, of } = songCounts(YOUNG_SONGS.map((s) => s.id), this.progress?.songs ?? {}, way);
    return played === 0 ? t('teacher.young.progress.none', { of }) : t('teacher.young.progress', { played, clean, of });
  }

  /** How many of the notes read stand on the staff as printed (rule 17); nothing before the first. */
  private fadedNow(): string {
    const read = notesOnTheirOwn(this.progress?.notes ?? {});
    return read === 0 ? '' : t('teacher.young.fades.now', { n: read });
  }

  /** A line's name; the songs' says which songs are counted: the stage's, the hand's (rule 18), with two notes at once (rule 19). */
  private lineName(line: YoungLine, young: Curriculum['young']): string {
    if (line !== 'songs') return t(`teacher.young.line.${line}`);
    const { onStaff, hand, pairs } = songWay(young);
    const [row, staff] = SONG_LINES[pairs ? 'pairs' : 'single'][hand];
    return t(onStaff ? staff : row);
  }

  /** The student's wait now where it has grown from the teacher's start (rule 4), else nothing. */
  private waitNow(young: NonNullable<Curriculum['young']>): string {
    const { startS, waitS } = lightWaitOf(this.progress?.lightWait, young);
    if (!youngHelpOn(young, 'grows') || waitS === startS) return '';
    return waitS === null ? t('teacher.young.light.off') : t('teacher.young.light.now', { n: waitS });
  }

  /** The page of key stickers in the colours and with the letters the form shows now, printed from a tab of its own. */
  private printStickers(young: NonNullable<Curriculum['young']>): void {
    const page = stickerSheet({ set: young.colours ?? 'classroom', letters: youngHelpOn(young, 'letters') ? contextOf(this).profiles.noteNaming : null, language: language() }, {
      title: t('teacher.young.stickers.title'), size: t('teacher.young.stickers.size'), where: t('teacher.young.stickers.where'),
    });
    contextOf(this).files.print('pianor-key-stickers.html', page);
  }

  private drawForm(book: RegisterLayout, draft: Curriculum): void {
    const { left, right } = book;
    const young = draft.young;
    // the last lines hold the notes and what is not saved
    const fit = registerRows(book.top + HEADING, book.bottom - NOTE_LINES * REGISTER.row, REGISTER.row);
    const pages = youngPages(young !== undefined, keyLightsOnDevice(contextOf(this)), fit.paged);
    this.page = Math.min(this.page, pages.length - 1);
    const { group, lines } = pages[this.page]!;
    const first = this.registerTitle(left, book.top, t(group === 'main' ? 'teacher.young' : `teacher.young.group.${group}`)) + 2;
    lines.forEach((line, row) => {
      const y = first + row * REGISTER.row;
      const shown = this.steppedValue(line, young);
      this.label(left.x + left.w - this.textWidth(shown), y, shown, C.ink);
      this.label(left.x, y, clipToWidth(this.lineName(line, young), left.w - this.textWidth(shown) - 6, (v) => this.textWidth(v)), line === 'tint' && young && !youngHelpOn(young, 'staffColours') ? C.dim : C.umberDark);
      let x = right.x;
      const box = (label: string, onClick: () => void, disabled: boolean) => {
        this.button({ x: x + STEP.w / 2, y: y + 3, width: STEP.w, height: REGISTER.row, look: 'ink', inkBox: true, label, labelWidth: STEP.w - 4, onClick, disabled });
        x += STEP.w + STEP.gap;
      };
      if (line === 'young') this.choiceBoxes(right, x, y, [
        { label: t('teacher.keys.yes'), chosen: young !== undefined, onClick: () => this.change(setYoung(draft, true)) },
        { label: t('teacher.keys.no'), chosen: young === undefined, onClick: () => this.change(setYoung(draft, false)) },
      ]);
      if (isSwitch(line) && young) this.choiceBoxes(right, x, y, [
        { label: t('teacher.keys.yes'), chosen: youngHelpOn(young, line), onClick: () => this.change(setHelp(draft, line, true)) },
        { label: t('teacher.keys.no'), chosen: !youngHelpOn(young, line), onClick: () => this.change(setHelp(draft, line, false)) },
      ]);
      if (line === 'stage' && young) this.choiceBoxes(right, x, y, YOUNG_STAGES.map((stage) => ({ label: t(`teacher.young.stage.${stage}`), chosen: youngStage(young) === stage, onClick: () => this.change(setStage(draft, stage)) })));
      if (line === 'hand' && young) this.choiceBoxes(right, x, y, (['right', 'left'] as const).map((hand) => ({ label: t(`teacher.young.hand.${hand}`), chosen: songHand(young) === hand, onClick: () => this.change(setHand(draft, hand)) })));
      if (line === 'tint' && young) this.choiceBoxes(right, x, y, STAFF_TINTS.map((tint) => ({ label: t(`teacher.young.tint.${tint || 'none'}`), chosen: staffTintOf(young) === tint, onClick: () => this.change(setTint(draft, tint)) })));
      if (line === 'colours' && young) this.choiceBoxes(right, x, y, COLOUR_SETS.map((set) => ({ label: t(`teacher.young.colours.${set}`), chosen: (young.colours ?? 'classroom') === set, onClick: () => this.change(setColours(draft, set)) })));
      if (line === 'rowColours') {
        box('-', () => this.change(stepRowColours(draft, -1)), !canStepRowColours(draft, -1));
        box('+', () => this.change(stepRowColours(draft, 1)), !canStepRowColours(draft, 1));
      }
      if (line === 'lightAfter') {
        box('-', () => this.change(stepLightAfter(draft, -1)), !canStepLightAfter(draft, -1));
        box('+', () => this.change(stepLightAfter(draft, 1)), !canStepLightAfter(draft, 1));
        if (young) this.label(x + STEP.gap, y, this.waitNow(young), C.umberDark);
      }
      if (line === 'songs' && young) this.label(x, y, clipToWidth(this.songsOf(songWay(young)), right.w, (v) => this.textWidth(v)), C.ink);
      if (line === 'stickers' && young) this.choiceBoxes(right, x, y, [{ label: t('teacher.young.stickers.print'), chosen: false, onClick: () => this.printStickers(young) }]);
    });
    const notes = first + lines.length * REGISTER.row;
    // the last line keeps clear of the pager
    const last = this.ruleToFoot({ ...book, bottom: book.bottom - REGISTER.pager }, first);
    // what the switch is for, while it is the one question
    if (!young) this.label(left.x, notes, t('teacher.young.note'), C.umberDark, { maxWidth: left.w });
    // what the wait does, only where it fits above the pager (a short page with every light line has no room for it)
    const noteLight = t('teacher.young.noteLight');
    if (lines.includes('lightAfter') && notes + (this.textLines(noteLight, right.w).length - 1) * REGISTER.row <= last) this.ruledText(right, notes, noteLight, C.umberDark);
    // under the light's own lines: how long each note takes the student now, the slowest first
    if (group === 'light' && lines.at(-1) === YOUNG_SWITCHES.at(-1)) this.drawTimes(book, notes, last);
    if (pages.length > 1) this.pager({ page: this.page, pages: pages.length, first: 0, count: lines.length, paged: true }, (next) => { this.page = next; this.redraw(); });
    if (this.status) this.label(left.x, last, this.status, C.redDark, { maxWidth: left.w });
  }

  /** The notes' times to the key on the right page's lines from `y` to `last`, as many as fit, then how many more there are. */
  private drawTimes({ left, right }: RegisterLayout, y: number, last: number): void {
    if (this.times === null) return;
    this.label(left.x, y, t('teacher.young.times'), C.umberDark, { maxWidth: left.w });
    if (this.times.length === 0) { this.label(right.x, y, t('teacher.young.times.none'), C.umber, { maxWidth: right.w }); return; }
    const naming = contextOf(this).profiles.noteNaming;
    const across = Math.floor(right.w / TIME_W), cells = across * (Math.floor((last - y) / REGISTER.row) + 1);
    const shown = this.times.length > cells ? cells - 1 : this.times.length;
    const at = (i: number, text: string, colour: number) => this.label(right.x + (i % across) * TIME_W, y + Math.floor(i / across) * REGISTER.row, text, colour);
    this.times.slice(0, shown).forEach(({ midi, medianMs }, i) => at(i, t('teacher.young.times.one', { note: noteName(midi, naming), s: (medianMs / 1000).toFixed(1) }), C.ink));
    if (shown < this.times.length) at(shown, `+${this.times.length - shown}`, C.umber);
  }

  protected override toolbarItems(): ToolbarItem[] {
    if (this.draft === null) return [];
    // Save keeps the draft as it is when pressed
    return [this.saveItem({ unsaved: this.unsaved(), leaving: this.leaving, saved: this.kept }, () => { if (this.draft) void this.save(this.draft); })];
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
    if (ok) { this.saved = next; this.leaving = false; this.kept = true; }
    this.status = ok ? '' : t('admin.failed');
    this.redraw();
  }
}
