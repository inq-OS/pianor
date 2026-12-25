import type Phaser from 'phaser';
import { pageOf } from '../core/layout/paging';
import { flowLine, REGISTER, registerRows, type RegisterLayout } from '../core/layout/register';
import { DEFAULT_PRESENCE_RULES } from '../core/island/presenceRules';
import type { CastHolder, CastSetting } from '../core/island/cast';
import { t, type StringKey } from '../core/text/strings';
import { dayString } from '../io/teacher/teacherDesk';
import { CHARACTERS, TUG_RULES, WANDERER_RULES } from './adventure/scenesData';
import { lineText } from './adventure/sceneScript';
import { contextOf } from './context';
import { pieceTitle } from '../core/text/pieceTitle';
import { pieceNames } from './pieceNames';
import { DAY_HOURS, JITTER_STEPS } from '../core/island/castHours';
import { castChanged, changedMembers, castLines, castValues, paintCastHour, stepChance, stepJitter, stepNeediness, toggleCastDay, toggleOn, toggleSend, withPiece, type CastFormRules, type CastKind, type CastLine } from './teacher/castForm';
import { WEEK_ORDER } from './teacher/testsForm';
import { C, PALETTE } from './ui/pixel/palette';
import { inkDot } from './ui/pixel/paint/register';
import { type ToolbarItem } from './ui/pixel/PixelScene';
import type { PianoTarget } from './ui/piano/PianoNavigator';
import { NAV_TAG_SMALL } from './ui/sharp/pianoNavShapes';
import { spreadRow } from '../core/navigation/pianoNavigation';
import type { Rect } from '../core/layout/rect';
import { TeacherPage } from './TeacherPage';

/** One of the cast as the page lists it: a character of Keri or a wanderer the teacher can send. */
export interface CastMember {
  readonly id: string;
  readonly kind: CastKind;
  readonly name: string;
}

/** An inked box on a line: its place from the first (0), word, press, width and whether it is greyed. */
export type PieceBox = (i: number, label: string, onClick: () => void, w?: number, disabled?: boolean) => void;

/** A name at the head of the left page, a step or day button, and the room between two (an inked box each, d130). */
const NAME = { h: 15, ring: 9, gap: 8 } as const;
export const STEP = { w: 26, gap: 3 } as const;
const DAY = { w: 16, gap: 2 } as const;
/** The week's grid: a weekday a row this high, its hours in 24 cells across both pages after the weekday's button. */
const GRID = { row: 12, head: 7, after: 4, every: 3 } as const;
/** A day's hours on the piano's notes: eight a page, the page that is set most first. */
const PIANO_HOURS = 8, HOURS_BY_PIANO = [8, 16, 0] as const;

export const FORM_RULES: CastFormRules = { presence: DEFAULT_PRESENCE_RULES, wanderers: WANDERER_RULES, get tugShares() { return TUG_RULES.levels.map((l) => l.share); } };

/** Every character the cast holds (never the teacher herself), then the wanderers. */
export function castMembers(): CastMember[] {
  const characters = [...CHARACTERS.values()].filter((c) => c.kind !== 'teacher')
    .map((c): CastMember => ({ id: c.id, kind: 'character', name: c.name.kind === 'generated' ? c.id : lineText(c.name.name) }));
  const wanderers = WANDERER_RULES.wanderers.map((w): CastMember => ({ id: w.id, kind: 'wanderer', name: lineText(w.name) }));
  return [...characters, ...wanderers];
}

/**
 * A page that sets the cast (ft_1_37, ft_1_50): the characters and wanderers along the head of the page, the chosen
 * one ringed; then a ruled line a setting, its value at the left page's edge and its buttons in inked boxes on the right
 * page (as `TeacherTestsScene`). Every press changes the page's draft and shows it; Save on the toolbar keeps the whole
 * draft and stays here (several of the cast are set in one visit). A name whose settings are not saved yet has an ink dot
 * after it; Back with anything not saved says so first and leaves without saving on a second press (d286, d293). Pick lists
 * the pieces down both pages, the chosen one marked. The teacher's page keeps a player's cast over the device's defaults
 * (`TeacherCastScene`), the admin's character dashboard keeps the defaults (`AdminCastScene`).
 * The rules are `teacher/castForm.ts` and `core/island/cast.ts`.
 */
export abstract class CastPage<T extends CastHolder> extends TeacherPage {
  /** An administrative screen, no gameplay: the toolbar, no band. */
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  protected chosen = '';
  /** The cast as saved, and the draft the presses change; null while read, or when it cannot be. */
  protected saved: T | null = null;
  protected draft: T | null = null;
  /** The device's defaults under this page's settings (the teacher's page); none under the defaults themselves. */
  protected defaults: CastHolder = {};
  /** Picking a piece for the chosen one, at this page of the list (-1: the page of the piece it plays now); null when not. */
  protected picking: number | null = null;
  /** The week's grid of the chosen one's hours is open (ft_1_50.AC8). */
  protected timing = false;
  /** While a press on the grid is held: whether the hours it crosses are set on or off; null when not pressed. */
  private painting: boolean | null = null;
  /** The grid's cell the held press painted last (row, hour); null before the first. */
  private painted: { row: number; hour: number } | null = null;
  protected status = '';
  private saving = false;
  /** Back was pressed once with something not saved: a second press leaves without saving. */
  protected leaving = false;

  /** Reads what this page sets; null when it cannot be read. */
  protected abstract readCast(): Promise<T | null>;
  /** Keeps `next`; false when it was not kept. */
  protected abstract keep(next: T): Promise<boolean>;
  /** Where Back goes once nothing holds the page. */
  protected abstract leavePage(): void;
  /** The heading at the head of the left page. */
  protected abstract heading(): string;
  /** Keeps the page behind its password; called at the end of `create`. */
  protected abstract guard(): void;

  /** The lines of one of the cast on this page, top to bottom. */
  protected linesOf(kind: CastKind): CastLine[] {
    return castLines(kind);
  }

  /** The setting under this page's own for one of the cast: the device's default on the teacher's page. */
  protected baseOf(id: string): CastSetting {
    return this.defaults.cast?.characters?.[id] ?? {};
  }

  protected resetCast(): void {
    this.chosen = castMembers()[0]?.id ?? '';
    this.saved = null;
    this.draft = null;
    this.defaults = {};
    this.picking = null;
    this.timing = false;
    this.painting = null;
    this.status = '';
    this.saving = false;
    this.leaving = false;
  }

  override create(): void {
    super.create();
    this.guard();
    // a drag on the week's grid ends wherever the press is let go
    const release = () => { this.painting = null; this.painted = null; };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    const reading = this.readingKey();
    void Promise.all([this.readCast(), this.readDefaults()]).then(([cast, defaults]) => {
      if (!this.scene.isActive() || this.readingKey() !== reading) return;
      this.defaults = defaults;
      if (cast === null) this.status = t('admin.failed');
      else { this.saved = cast; this.draft = cast; }
      this.redraw();
    });
  }

  /** What the read is for (the player): a read that comes back after the page moved on is dropped. */
  protected readingKey(): string {
    return '';
  }

  /** The device's defaults under this page (the teacher's): none under the admin's own. */
  protected readDefaults(): Promise<CastHolder> {
    return Promise.resolve({});
  }

  protected override back(): void {
    if (this.picking !== null) { this.picking = null; this.redraw(); return; }
    if (this.timing) { this.timing = false; this.pianoDay = null; this.redraw(); return; }
    if (this.unsaved() && !this.leaving) { this.leaving = true; this.redraw(); return; }
    this.leavePage();
  }

  /** Whether the draft holds anything not saved yet, by its contents. */
  protected unsaved(): boolean {
    return this.saved !== null && this.draft !== null && castChanged(this.saved, this.draft);
  }

  /** The draft as the page shows it now, for the tests. */
  get cast(): T | null {
    return this.draft;
  }

  protected draw(): void {
    this.sky();
    const book = this.register();
    const draft = this.draft;
    if (draft === null) {
      if (this.status) this.label(book.left.x, book.top, this.status, C.redDark, { maxWidth: book.left.w });
      return;
    }
    this.drawCast(book, draft);
  }

  /** The page under the heading once the cast is read: the chosen one's settings, or the piece list while picking. */
  protected drawCast(book: RegisterLayout, draft: T): void {
    const member = castMembers().find((m) => m.id === this.chosen);
    if (!member) return;
    if (this.picking !== null) this.drawPicker(book, member, this.picking);
    else if (this.timing) this.drawHours(book, draft, member);
    else this.drawForm(book, draft, member);
  }

  /** The cast along the head of the page, as many lines as they take, the chosen one ringed: the row under them. */
  private drawMembers(top: number, page: { x: number; w: number }): number {
    const all = castMembers();
    const changed = this.changed();
    const widths = all.map((m) => this.textWidth(m.name));
    const flow = flowLine(widths, page.w, NAME.gap);
    all.forEach((m, i) => {
      const { x, line } = flow[i]!;
      const left = page.x + x, y = top + line * NAME.h;
      const chosen = m.id === this.chosen;
      if (chosen) this.ringed(left - 2, y - 0.5, widths[i]! + 4, NAME.ring);
      this.button({
        x: left + widths[i]! / 2, y: y + 4, width: widths[i]! + 4, height: REGISTER.row + 2, look: 'ink', label: m.name, labelWidth: widths[i]! + 2,
        onClick: () => { this.chosen = m.id; this.redraw(); },
      }).setActive(chosen);
      // not saved yet: an ink dot after its name
      if (changed.includes(m.id)) this.unsavedDot(left + widths[i]! + 2, y);
    });
    const lines = flow.length === 0 ? 1 : flow[flow.length - 1]!.line + 1;
    return top + lines * NAME.h + 3;
  }

  /** The members whose settings are not saved yet. */
  protected changed(): string[] {
    return this.saved && this.draft ? changedMembers(this.saved, this.draft) : [];
  }

  /** The ink dot after a name whose settings are not saved yet. */
  protected unsavedDot(x: number, y: number): void {
    this.fineImage(x * 2, y * 2 + 3, inkDot(C.redDark, 7)).setName('castUnsaved');
  }

  /** A piece's title as the page writes it: the catalogue's, else its id. */
  protected pieceName(piece: string): string {
    const chart = contextOf(this).pieces.find(piece)?.chart;
    return chart ? pieceTitle(chart) : piece;
  }

  /** The cast along the head of the form, to go from one to the next; without it the form is headed by the chosen one's name. */
  protected membersRow = true;

  /** Lines that only say something about one of the cast, over its settings (none on the teacher's page). */
  protected factLines: (member: CastMember) => { name: string; value: string }[] = () => [];

  /** The `hard` line's value and its buttons (only the admin's dashboard has the line). */
  protected hardness: (draft: T, member: CastMember) => string = () => '';
  protected hardButtons: (draft: T, member: CastMember, box: PieceBox, change: (next: T) => void) => void = () => {};

  /** The `nature` line's value and what its button opens (only the admin's dashboard has the line). */
  protected natureWord: (draft: T, member: CastMember) => string = () => '';
  protected openNature: () => void = () => {};

  private drawForm(book: RegisterLayout, draft: T, member: CastMember): void {
    const { left, right } = book;
    const facts = this.factLines(member);
    const under = this.membersRow ? this.drawMembers(this.registerTitle(left, book.top, this.heading()), { x: left.x, w: right.x + right.w - left.x }) + 2 : this.registerTitle(left, book.top, member.name) + 2;
    facts.forEach((fact, row) => this.valueLine(left, under + row * REGISTER.row, fact.name, C.umberDark, fact.value, C.ink));
    const first = under + facts.length * REGISTER.row;
    const today = dayString(new Date());
    const id = member.id;
    const base = this.baseOf(id);
    const values = castValues(draft, id, member.kind, today, FORM_RULES, base);
    const change = (next: T) => { this.draft = next; this.status = ''; this.leaving = false; this.redraw(); };
    const valueOf: Record<CastLine, string> = {
      on: t(values.on ? 'teacher.cast.yes' : 'teacher.cast.no'),
      when: t('teacher.cast.whenValue', { n: values.days.length, often: values.often, jitter: values.jitter }),
      piece: values.piece !== undefined ? pieceNames(contextOf(this).pieces).fit(values.piece, this.valueRoom(left, t('teacher.cast.line.piece')), (v) => this.textWidth(v)) : t(member.kind === 'character' ? 'teacher.cast.own' : 'teacher.cast.learned'),
      hard: this.hardness(draft, member),
      nature: this.natureWord(draft, member),
      needy: t('teacher.cast.needs', { n: values.needy, shares: values.shares.join(' ') }),
      send: t(values.sent ? 'teacher.cast.sent' : 'teacher.cast.notSent'),
    };
    this.linesOf(member.kind).forEach((line, row) => {
      const y = first + row * REGISTER.row;
      this.valueLine(left, y, t(`teacher.cast.line.${line}`), C.umberDark, valueOf[line], C.ink);
      const box = (i: number, label: string, onClick: () => void, w: number = STEP.w, disabled = false) => this.button({
        x: right.x + i * (w + STEP.gap) + w / 2, y: y + 3, width: w, height: REGISTER.row, look: 'ink', inkBox: true, label, onClick, disabled,
      });
      if (line === 'on') box(0, t(values.on ? 'teacher.cast.off' : 'teacher.cast.on'), () => change(toggleOn(draft, id, base)), 40);
      if (line === 'when') box(0, t('teacher.cast.hours'), () => { this.timing = true; this.redraw(); }, 40);
      if (line === 'nature') box(0, t('admin.cast.dials'), () => this.openNature(), 40);
      if (line === 'needy') [-1, 1].forEach((by, i) => box(i, by > 0 ? '+1' : '-1', () => change(stepNeediness(draft, id, by, base))));
      if (line === 'piece') {
        box(0, t('teacher.cast.pick'), () => { this.picking = -1; this.redraw(); }, 40);
        // Own takes this page's pick away, back to the piece under it (the device's pick, else its own): greyed while there is none
        const ownPick = draft.cast?.characters?.[id]?.piece;
        box(1, t(member.kind === 'character' ? 'teacher.cast.ownPiece' : 'teacher.cast.learnedPiece'), () => change(withPiece(draft, id, undefined, base)), 40, ownPick === undefined);
      }
      if (line === 'hard') this.hardButtons(draft, member, (i, label, onClick, w, disabled) => { box(i, label, onClick, w, disabled); }, change);
      // a wanderer switched off does not come: nothing to send until it is on again
      if (line === 'send') box(0, t(values.sent ? 'teacher.cast.recall' : 'teacher.cast.send'), () => change(toggleSend(draft as never, id, today) as unknown as T), 40, !values.on && !values.sent);
    });
    this.foot(book, first);
  }

  /** The day of the week's grid chosen by its note, whose hours have the notes now (ft_1_90 rule 17), and the grid as drawn. */
  private pianoDay: number | null = null;
  private pianoGrid: { readonly x: number; readonly top: number; readonly cell: number; readonly toggle: (weekday: number, hour: number) => void } | null = null;

  /** In the week's grid a day's note opens its hours: the day first, then the evening, the night and the whole day. */
  protected override pianoTargets(): PianoTarget[] {
    const all = super.pianoTargets(), grid = this.pianoGrid;
    if (!grid || !this.timing || this.menuOpen) return all;
    const days = WEEK_ORDER.map((weekday) => t(`weekday.${weekday}` as StringKey));
    if (this.pianoDay === null) return all.map((target) => (days.includes(target.name) ? { ...target, press: () => { this.pianoDay = days.indexOf(target.name); } } : target));
    const row = this.pianoDay, weekday = WEEK_ORDER[row]!, y = grid.top + row * GRID.row, day = all.find(({ name }) => name === days[row]);
    const hours = HOURS_BY_PIANO.flatMap((from) => {
      const cells = Array.from({ length: PIANO_HOURS }, (_, i): Rect => ({ x: grid.x + (from + i) * grid.cell, y, w: grid.cell, h: GRID.row - 1 }));
      // under the day, so the hours' numbers over the grid stay in sight
      const tags = spreadRow(cells.map((r) => r.x + r.w / 2), NAV_TAG_SMALL.w + 1, NAV_TAG_SMALL.w / 2 + 1, this.px.width - NAV_TAG_SMALL.w / 2 - 1);
      return cells.map((r, i): PianoTarget => ({
        name: `${days[row]} ${from + i}`, order: from + i, rect: { x: r.x, y: r.y, width: r.w, height: r.h }, smallTagAt: { x: tags[i]!, y: y + GRID.row + 3 + NAV_TAG_SMALL.h / 2, tail: true },
        press: () => grid.toggle(weekday, from + i), point: (on) => this.markPianoLine(on ? r : null),
      }));
    });
    return [...hours, ...(day ? [day] : [])];
  }

  protected override pianoRow(): Rect | null {
    const grid = this.pianoGrid;
    return this.timing && this.pianoDay !== null && grid ? { x: 0, y: grid.top + this.pianoDay * GRID.row, w: this.px.width, h: GRID.row } : super.pianoRow();
  }

  protected override pianoClosed(): void {
    this.pianoDay = null;
    super.pianoClosed();
  }

  protected override pianoBack(): void {
    if (this.pianoDay === null || this.menuOpen) super.pianoBack();
    else this.pianoDay = null;
  }

  /**
   * The chosen one's week (ft_1_50.AC8, AC9): a row a weekday, its 24 hours in cells across both pages, an hour it comes
   * filled. A press on an hour turns it on or off and a drag sets every hour it crosses the same way; a weekday's button
   * turns its whole day on or off. Under the grid how often it comes on a day, and the variance that moves each window's
   * edges by up to so many minutes a day.
   */
  private drawHours(book: RegisterLayout, draft: T, member: CastMember): void {
    const { left, right } = book;
    const id = member.id;
    const base = this.baseOf(id);
    const values = castValues(draft, id, member.kind, dayString(new Date()), FORM_RULES, base);
    const change = (next: T) => { this.draft = next; this.status = ''; this.leaving = false; this.redraw(); };
    const head = this.registerTitle(left, book.top, t('teacher.cast.hoursFor', { name: member.name }));
    const x0 = left.x + DAY.w + GRID.after;
    const cell = Math.floor((right.x + right.w - x0) / DAY_HOURS);
    const top = head + GRID.head;
    for (let h = 0; h <= DAY_HOURS; h += GRID.every) this.scaled(x0 + h * cell - (h === DAY_HOURS ? 3 : 0), head - 1, String(h), C.umberDark, 0.6);
    const g = this.add.graphics();
    this.root.add(g);
    const on = (weekday: number, hour: number) => (values.hours[weekday] ?? []).some(([from, to]) => hour >= from && hour < to);
    WEEK_ORDER.forEach((weekday, r) => {
      const y = top + r * GRID.row;
      this.button({
        x: left.x + DAY.w / 2, y: y + GRID.row / 2 - 1, width: DAY.w, height: GRID.row - 1, look: 'ink', inkBox: true,
        label: t(`weekday.${weekday}` as StringKey), onClick: () => change(toggleCastDay(draft, id, weekday, base)),
      }).setActive(values.days.includes(weekday));
      for (let h = 0; h < DAY_HOURS; h++) {
        const x = x0 + h * cell;
        g.fillStyle(PALETTE[C.umberLight]!, 1).fillRect(x, y, cell, GRID.row - 1);
        g.fillStyle(PALETTE[on(weekday, h) ? C.tealDark : C.cream]!, 1).fillRect(x + 0.5, y + 0.5, cell - 1, GRID.row - 2);
        // a dark rule at the left of every sixth hour, so an hour is found at a glance
        if (h % 6 === 0) g.fillStyle(PALETTE[C.umberDark]!, 1).fillRect(x, y, 0.75, GRID.row - 1);
      }
    });
    // the grid's presses: one catcher over every cell, so a drag goes on from cell to cell
    this.pianoGrid = { x: x0, top, cell, toggle: (weekday, hour) => change(paintCastHour(draft, id, weekday, hour, !on(weekday, hour), base)) };
    const catcher = this.add.rectangle(x0, top, cell * DAY_HOURS, GRID.row * WEEK_ORDER.length, 0x000000, 0).setOrigin(0, 0).setInteractive({ useHandCursor: true }).setName('castHours');
    this.root.add(catcher);
    const at = (x: number, y: number) => ({ weekday: WEEK_ORDER[Math.floor(y / GRID.row)], hour: Math.floor(x / cell) });
    // every cell between the last one painted and this one, so a fast drag skips none
    const paint = (x: number, y: number) => {
      const draft = this.draft, value = this.painting;
      if (draft === null || value === null) return;
      const to = { row: Math.floor(y / GRID.row), hour: Math.floor(x / cell) };
      const from = this.painted ?? to;
      const steps = Math.max(Math.abs(to.row - from.row), Math.abs(to.hour - from.hour));
      let next = draft;
      for (let i = 0; i <= steps; i++) {
        const row = Math.round(from.row + ((to.row - from.row) * i) / Math.max(1, steps));
        const hour = Math.round(from.hour + ((to.hour - from.hour) * i) / Math.max(1, steps));
        const weekday = WEEK_ORDER[row];
        if (weekday !== undefined && hour >= 0 && hour < DAY_HOURS) next = paintCastHour(next, id, weekday, hour, value, base);
      }
      this.painted = to;
      if (castChanged(draft, next)) change(next);
    };
    catcher.on('pointerdown', (_p: Phaser.Input.Pointer, x: number, y: number) => {
      const { weekday, hour } = at(x, y);
      if (weekday === undefined) return;
      this.painting = !on(weekday, hour);
      this.painted = null;
      paint(x, y);
    });
    catcher.on('pointermove', (p: Phaser.Input.Pointer, x: number, y: number) => { if (p.isDown && this.painting !== null) paint(x, y); });
    const under = top + GRID.row * WEEK_ORDER.length + 3;
    const box = (row: number, i: number, label: string, onClick: () => void, disabled = false) => this.button({
      x: right.x + i * (STEP.w + STEP.gap) + STEP.w / 2, y: under + row * REGISTER.row + 3, width: STEP.w, height: REGISTER.row, look: 'ink', inkBox: true, label, onClick, disabled,
    });
    this.valueLine(left, under, t('teacher.cast.line.often'), C.umberDark, t('teacher.cast.percent', { n: values.often }), C.ink);
    [-10, 10].forEach((by, i) => box(0, i, t('teacher.cast.percent', { n: by > 0 ? `+${by}` : by }), () => change(stepChance(draft, id, by, FORM_RULES.presence, base))));
    this.valueLine(left, under + REGISTER.row, t('teacher.cast.line.jitter'), C.umberDark, t('teacher.cast.minutes', { n: values.jitter }), C.ink);
    // greyed at either end of the steps
    const ends = [JITTER_STEPS[0], JITTER_STEPS[JITTER_STEPS.length - 1]];
    ([-1, 1] as const).forEach((by, i) => box(1, i, by > 0 ? '+' : '-', () => change(stepJitter(draft, id, by, base)), values.jitter === ends[i]));
    // what a filled hour means and how the grid is set
    this.scaled(left.x, under + 2 * REGISTER.row, t('teacher.cast.hoursHint'), C.umberDark, 0.6);
    this.foot(book, under + 3 * REGISTER.row);
  }

  /** The page's foot: what went wrong, the warning before leaving unsaved, or that something is not saved yet. */
  protected foot(book: RegisterLayout, first = book.top): void {
    const last = this.ruleToFoot(book, first);
    if (this.status) this.label(book.left.x, last, this.status, C.redDark, { maxWidth: book.left.w });
    else if (this.leaving) this.label(book.left.x, last, t('teacher.cast.leave'), C.redDark, { maxWidth: book.left.w + book.right.w });
    else if (this.unsaved()) this.label(book.left.x, last, t('teacher.cast.unsaved'), C.umberDark, { maxWidth: book.left.w });
  }

  /** The pieces offered for picking, in the order the list shows them. */
  protected pickable(): { id: string; title: string; note?: string }[] {
    const { pieces } = contextOf(this);
    const names = pieceNames(pieces);
    return pieces.list().map((piece) => ({ id: piece.chart.id, title: names.whole(piece.chart.id) }));
  }

  /** The pieces this build offers, down the left page and on down the right; a click gives the chosen one that piece. */
  private drawPicker(book: RegisterLayout, member: CastMember, page: number): void {
    const first = this.registerTitle(book.left, book.top, t('teacher.cast.pickFor', { name: member.name })) + 2;
    const all = this.pickable();
    const names = pieceNames(contextOf(this).pieces);
    const current = this.draft?.cast?.characters?.[member.id]?.piece ?? this.baseOf(member.id).piece;
    const fit = registerRows(first, book.bottom, REGISTER.row);
    const paging = { singlePageMax: 2 * fit.single, perPage: 2 * fit.paged };
    // the list opens on the page of the piece it plays now (`picking` -1), so the choice is in sight at once
    if (page < 0) {
      const at = Math.max(0, all.findIndex((p) => p.id === current));
      page = all.length <= paging.singlePageMax ? 0 : Math.floor(at / paging.perPage);
      this.picking = page;
    }
    const slice = pageOf(all.length, page, paging);
    const lines = slice.paged ? fit.paged : fit.single;
    all.slice(slice.first, slice.first + slice.count).forEach((piece, i) => {
      const side = i < lines ? book.left : book.right;
      const y = first + (i % lines) * REGISTER.row;
      const note = piece.note === undefined ? 0 : this.textWidth(piece.note) + 4;
      if (piece.note !== undefined) this.label(side.x + side.w - note + 4, y, piece.note, C.umberDark);
      this.button({
        x: side.x + (side.w - note) / 2, y: y + 4, width: side.w - note, height: REGISTER.row + 2, look: 'ink', align: 'left',
        label: names.fit(piece.id, side.w - note - 6, (v) => this.textWidth(v)), labelWidth: side.w - note - 6,
        onClick: () => { if (this.draft) this.draft = withPiece(this.draft, member.id, piece.id, this.baseOf(member.id)); this.picking = null; this.leaving = false; this.redraw(); },
      }).setActive(piece.id === current);
    });
    const rules = Array.from({ length: lines + 1 }, (_, i) => first + i * REGISTER.row - 2);
    this.ruling(book, rules, [], first - 2, first + lines * REGISTER.row - 2);
    if (slice.paged) this.pager(slice, (next) => { this.picking = next; this.redraw(); });
  }

  /** Save keeps the draft; nothing to save while it is as saved. */
  protected override toolbarItems(): ToolbarItem[] {
    if (this.draft === null || this.picking !== null) return [];
    const draft = this.draft;
    return [{ label: t('teacher.save'), disabled: !this.unsaved(), onClick: () => void this.save(draft) }];
  }

  /** Keeps the draft; a failed save keeps the draft and says so. */
  private async save(next: T): Promise<void> {
    if (this.saving) return;
    this.saving = true;
    const reading = this.readingKey();
    const ok = await this.keep(next);
    this.saving = false;
    if (!this.scene.isActive() || this.readingKey() !== reading) return;
    if (ok) { this.saved = next; this.leaving = false; }
    this.status = ok ? '' : t('admin.failed');
    this.redraw();
  }
}
