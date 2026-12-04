import type { Curriculum } from '../core/curriculum/curriculum';
import { pageOf } from '../core/layout/paging';
import { REGISTER, registerRows, type RegisterLayout } from '../core/layout/register';
import { clipToWidth } from '../core/text/clip';
import { pieceTitle } from '../core/text/pieceTitle';
import { t } from '../core/text/strings';
import { CHARACTERS } from './adventure/scenesData';
import { lineText } from './adventure/sceneScript';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { keyLightsOnDevice } from './keyLightsOnDevice';
import { startScene } from './scenes';
import {
  anyLevel, chosenCharacters, KEY_LIGHTS_LINES, keyLightsChanged, listedPieces, markPiece, pieceMarks, policyOf, sanctuaryUnit, stepMaxLevel, stepSanctuary,
  toggleAllow, toggleCharacter, type KeyLightsLine,
} from './teacher/keyLightsForm';
import { C } from './ui/pixel/palette';
import { inkRing, RING_PAD } from './ui/pixel/paint/register';
import { type ToolbarItem } from './ui/pixel/PixelScene';
import { TeacherPage } from './TeacherPage';
import { gapBetween } from '../core/text/fitText';

/** Whose key lights. */
export interface TeacherKeyLightsData {
  player: string;
}

/** A step button, a wider word button, and the room between two (an inked box each, d130). */
const STEP = { w: 26, gap: 3 } as const;
const WORD = 30;
/** The room between two chosen-or-not words on a line. */
const CHOICE_GAP = 9;
/** The least room between two choices, and the room kept clear of the page's edge, in cells. */
const MIN_CHOICE_GAP = 4;
const PAGE_MARGIN = 4;

/** The characters a teaching run can belong to (never the teacher herself), with their names. */
function characters(): { id: string; name: string }[] {
  return [...CHARACTERS.values()].filter((c) => c.kind !== 'teacher')
    .map((c) => ({ id: c.id, name: c.name.kind === 'generated' ? c.id : lineText(c.name.name) }));
}

/**
 * The teacher's key-light policy for a player (ft_Y_06 rule 6, slice 4): whether the light is offered in this player's
 * teaching runs, for which characters, up to which level, after how many mistakes in a bar or the piece where it is not
 * (the sanctuary), and each curriculum piece allowed or denied. Laid out as the characters page (`TeacherCastScene`): a
 * ruled line a setting, its value at the left page's edge and its buttons in inked boxes on the right page; every press
 * changes the draft and shows it, Save keeps it in the player's curriculum and stays here, Back with anything not saved says
 * so first (d286, d293). Choose opens the pieces, one a line, each with ✓ and ✗.
 * Opened from the teacher's toolbar only where the device lights keys (rule 8); the rules are `teacher/keyLightsForm.ts`.
 */
export class TeacherKeyLightsScene extends TeacherPage {
  /** An administrative screen, no gameplay: the toolbar, no band. */
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private player = '';
  /** The curriculum as saved, and the draft the presses change; null while read, or when it cannot be. */
  private saved: Curriculum | null = null;
  private draft: Curriculum | null = null;
  /** The player's level now, for the level line (1 until read). */
  private level = 1;
  /** The pieces' list at this page; null on the first page of settings. */
  private picking: number | null = null;
  private status = '';
  private saving = false;
  /** Back was pressed once with something not saved: a second press leaves without saving. */
  private leaving = false;

  constructor() {
    super('teacherKeyLights');
  }

  init(data: TeacherKeyLightsData): void {
    this.player = data.player;
    this.saved = null;
    this.draft = null;
    this.level = 1;
    this.picking = null;
    this.status = '';
    this.saving = false;
    this.leaving = false;
  }

  override create(): void {
    super.create();
    guardTeacher(this);
    // nothing about lighting where the device cannot light keys (rule 8): back to her screen
    if (!keyLightsOnDevice(contextOf(this))) { startScene(this, 'teacher', { player: this.player }); return; }
    const player = this.player;
    const { profiles } = contextOf(this);
    void Promise.all([profiles.curriculumOf(player), profiles.levelOf(player).catch(() => null)]).then(([curriculum, level]) => {
      if (!this.scene.isActive() || this.player !== player) return;
      if (curriculum === null) this.status = t('admin.failed');
      else { this.saved = curriculum; this.draft = curriculum; }
      this.level = level ?? 1;
      this.redraw();
    });
  }

  protected override back(): void {
    if (this.picking !== null) { this.picking = null; this.redraw(); return; }
    if (this.unsaved() && !this.leaving) { this.leaving = true; this.redraw(); return; }
    startScene(this, 'teacher', { player: this.player });
  }

  private unsaved(): boolean {
    return this.saved !== null && this.draft !== null && keyLightsChanged(this.saved, this.draft);
  }

  /** The draft's policy as the page shows it now, for the tests. */
  get policy(): Curriculum['keyLights'] | null {
    return this.draft === null ? null : this.draft.keyLights;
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
    if (this.picking !== null) this.drawPieces(book, draft, this.picking);
    else this.drawForm(book, draft);
  }

  private drawForm(book: RegisterLayout, draft: Curriculum): void {
    const { left, right } = book;
    const first = this.registerTitle(left, book.top, t('teacher.keys')) + 2;
    const policy = policyOf(draft);
    const allowed = policy.allow === true;
    const cast = characters();
    const chosen = chosenCharacters(draft, cast.map((c) => c.id));
    const marks = pieceMarks(draft);
    const sanctuary = policy.sanctuary;
    const valueOf: Record<KeyLightsLine, string> = {
      allow: t(allowed ? 'teacher.cast.yes' : 'teacher.cast.no'),
      characters: chosen.length === cast.length ? t('teacher.keys.all') : chosen.length === 0 ? t('teacher.keys.none')
        : cast.filter((c) => chosen.includes(c.id)).map((c) => c.name).join(' '),
      level: policy.maxLevel === undefined ? t('teacher.keys.anyLevel', { now: this.level }) : t('teacher.keys.upTo', { n: policy.maxLevel, now: this.level }),
      sanctuary: sanctuary === undefined ? t('teacher.keys.sanctuaryOff')
        : t(sanctuary.unit === 'bar' ? 'teacher.keys.sanctuaryBar' : 'teacher.keys.sanctuaryPiece', { n: sanctuary.after }),
      pieces: marks.allow + marks.deny === 0 ? t('teacher.keys.noneSet') : t('teacher.keys.marks', marks),
    };
    // the characters and the level only narrow an offer: greyed, and their buttons off, while nothing is offered
    const narrows = (line: KeyLightsLine) => line === 'characters' || line === 'level';
    KEY_LIGHTS_LINES.forEach((line, row) => {
      const y = first + row * REGISTER.row;
      const shown = clipToWidth(valueOf[line], left.w - 30, (v) => this.textWidth(v));
      this.label(left.x + left.w - this.textWidth(shown), y, shown, narrows(line) && !allowed ? C.dim : C.ink);
      // one line a setting: a name too long beside its value is cut, never wrapped onto the next line
      this.label(left.x, y, clipToWidth(t(`teacher.keys.line.${line}`), left.w - this.textWidth(shown) - 6, (v) => this.textWidth(v)), C.umberDark);
      let x = right.x;
      // a step or an action: a word in an inked box
      const box = (label: string, onClick: () => void, w: number = STEP.w, disabled = false) => {
        w = Math.max(w, this.textWidth(label) + 10);
        const made = this.button({ x: x + w / 2, y: y + 3, width: w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label, labelWidth: w - 4, onClick, disabled });
        x += w + STEP.gap;
        return made;
      };
      // a choice: a written word, ringed in red ink while chosen, as the player's name on her screen (d145)
      const choice = (label: string, chosenNow: boolean, onClick: () => void, disabled = false, gap = CHOICE_GAP) => {
        const w = this.textWidth(label);
        const at = x + 4;
        // a greyed choice shows no ring: nothing reads as chosen on a line that does not apply
        if (chosenNow && !disabled) this.fineImage(at * 2 - RING_PAD - 4, y * 2 - RING_PAD - 1, inkRing(w * 2 + 8, (REGISTER.row - 4) * 2)).setName('keyLightsChosen');
        this.button({ x: at + w / 2, y: y + 4, width: w + 4, height: REGISTER.row - 2, look: 'ink', label, labelWidth: w + 2, onClick, disabled }).setActive(chosenNow);
        x += w + gap;
      };
      if (line === 'allow') {
        choice(t('teacher.keys.yes'), allowed, () => { if (!allowed) this.change(toggleAllow(draft)); });
        choice(t('teacher.keys.no'), !allowed, () => { if (allowed) this.change(toggleAllow(draft)); });
      }
      if (line === 'characters') {
        // the names keep clear of the page's edge: closer together where a long language's would reach it
        const gap = gapBetween(cast.map((c) => this.textWidth(c.name)), right.w - 2 * PAGE_MARGIN - 4, CHOICE_GAP, MIN_CHOICE_GAP);
        for (const c of cast) choice(c.name, chosen.includes(c.id), () => this.change(toggleCharacter(draft, c.id, cast.map((m) => m.id))), !allowed, gap);
      }
      if (line === 'level') {
        box('-1', () => this.change(stepMaxLevel(draft, -1, this.level)), STEP.w, !allowed || policy.maxLevel === 1);
        box('+1', () => this.change(stepMaxLevel(draft, 1, this.level)), STEP.w, !allowed || policy.maxLevel === undefined);
        box(t('teacher.keys.any'), () => this.change(anyLevel(draft)), WORD, !allowed || policy.maxLevel === undefined);
      }
      if (line === 'sanctuary') {
        box('-1', () => this.change(stepSanctuary(draft, -1)), STEP.w, sanctuary === undefined);
        box('+1', () => this.change(stepSanctuary(draft, 1)), STEP.w, sanctuary?.after === 9);
        x += 4;
        choice(t('teacher.keys.bar'), sanctuary?.unit === 'bar', () => this.change(sanctuaryUnit(draft, 'bar')), sanctuary === undefined);
        choice(t('teacher.keys.piece'), sanctuary?.unit === 'piece', () => this.change(sanctuaryUnit(draft, 'piece')), sanctuary === undefined);
      }
      if (line === 'pieces') box(t('teacher.keys.set'), () => { this.picking = 0; this.redraw(); }, WORD);
    });
    // under the settings: the player decides (left), and pieces she picks are free (right); what is not saved on the last line
    const notes = first + KEY_LIGHTS_LINES.length * REGISTER.row;
    const last = this.ruleToFoot(book, first);
    this.ruledText(right, notes, t('teacher.keys.noteWhere'), C.umberDark);
    if (this.status || this.leaving || this.unsaved()) this.drawStatus(book, last);
    else this.label(left.x, notes, t('teacher.keys.noteSwitch'), C.umberDark, { maxWidth: left.w });
  }

  /** What is not saved, or what failed, on the last line. */
  private drawStatus(book: RegisterLayout, last: number): void {
    const { left } = book;
    if (this.status) this.label(left.x, last, this.status, C.redDark, { maxWidth: left.w });
    else if (this.leaving) this.label(left.x, last, t('teacher.cast.leave'), C.redDark, { maxWidth: book.left.w + book.right.w });
    else if (this.unsaved()) this.label(left.x, last, t('teacher.cast.unsaved'), C.umberDark, { maxWidth: left.w });
  }

  /** The curriculum's pieces a line each: its name and mark on the left page, ✓ and ✗ on the right; the same press again takes the mark back. */
  private drawPieces(book: RegisterLayout, draft: Curriculum, page: number): void {
    const { pieces } = contextOf(this);
    const { left, right } = book;
    const first = this.registerTitle(left, book.top, t('teacher.keys.piecesTitle')) + 2;
    const all = listedPieces(draft);
    const marks = policyOf(draft).pieces ?? {};
    // the last line holds the note, or what is not saved
    const fit = registerRows(first, book.bottom - REGISTER.row, REGISTER.row);
    const slice = pageOf(all.length, page, { singlePageMax: fit.single, perPage: fit.paged });
    if (all.length === 0) this.label(left.x, first, t('teacher.keys.noPieces'), C.dim, { maxWidth: left.w });
    all.slice(slice.first, slice.first + slice.count).forEach((id, i) => {
      const y = first + i * REGISTER.row;
      const mark = marks[id];
      // the mark alone, so the title keeps the room; a piece without one follows the first page
      const value = mark === 'allow' ? t('teacher.keys.allow') : mark === 'deny' ? t('teacher.keys.deny') : '-';
      this.label(left.x + left.w - this.textWidth(value), y, value, mark === undefined ? C.dim : C.ink);
      const chart = pieces.find(id)?.chart;
      this.label(left.x, y, clipToWidth(chart ? pieceTitle(chart) : id, left.w - this.textWidth(value) - 6, (v) => this.textWidth(v)), C.ink);
      (['allow', 'deny'] as const).forEach((kind, k) => {
        this.button({
          x: right.x + k * (STEP.w + STEP.gap) + STEP.w / 2, y: y + 3, width: STEP.w, height: REGISTER.row - 2, look: 'ink', inkBox: true,
          label: t(kind === 'allow' ? 'teacher.keys.allow' : 'teacher.keys.deny'), onClick: () => this.change(markPiece(draft, id, kind)),
        }).setActive(mark === kind);
      });
    });
    const last = this.ruleToFoot(book, first);
    if (this.status || this.leaving || this.unsaved()) this.drawStatus(book, last);
    else this.label(left.x, last, t('teacher.keys.piecesNote'), C.umberDark, { maxWidth: left.w + right.w });
    if (slice.paged) this.pager(slice, (next) => { this.picking = next; this.redraw(); });
  }

  /** Save keeps the draft; nothing to save while it is as saved. */
  protected override toolbarItems(): ToolbarItem[] {
    if (this.draft === null) return [];
    const draft = this.draft;
    return [{ label: t('teacher.save'), disabled: !this.unsaved(), onClick: () => void this.save(draft) }];
  }

  /** Saves the player's curriculum (its own save document, d136); a failed save keeps the draft and says so. */
  private async save(next: Curriculum): Promise<void> {
    if (this.saving) return;
    this.saving = true;
    const player = this.player;
    const ok = await contextOf(this).profiles.saveCurriculum(player, next);
    this.saving = false;
    if (!this.scene.isActive() || this.player !== player) return;
    if (ok) { this.saved = next; this.leaving = false; }
    this.status = ok ? '' : t('admin.failed');
    this.redraw();
  }
}
