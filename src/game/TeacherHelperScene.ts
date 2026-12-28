import type Phaser from 'phaser';
import { defaultPlan } from '../core/plans/assignment';
import { numberIn, printedNumbers, type BarNumbering } from '../core/chart';
import { printedSpan } from '../core/errands/printedBars';
import { HELPER_RULES, canSendHelper, helperMark, helperProposals, helperState, helpersOf, missedPieces, openHelpers, type Helper, type HelperAsk } from '../core/plans/helper';
import { barAtPoint } from '../core/layout/barPick';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { pageOf } from '../core/layout/paging';
import { REGISTER, registerRows } from '../core/layout/register';
import type { StaffLayout } from '../core/layout/staff';
import { layoutForSettings } from '../core/layout/staffSettings';
import { EMPTY_PRACTICE_LOG } from '../core/progression/practiceLog';
import { t } from '../core/text/strings';
import { dayString } from '../io/teacher/teacherDesk';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { pieceNames, type PieceNames } from './pieceNames';
import { goTo, startScene, type ReturnTo } from './scenes';
import { HELPER_FIELDS, draftFromProposal, helperAskOf, newHelperDraft, pickHelperBar, stepHelper, type HelperDraft, type HelperField } from './teacher/helperForm';
import { sendAgain, sendHomework, type Sending } from './teacher/sendHomework';
import { handChoices } from './teacher/snippetForm';
import { C } from './ui/pixel/palette';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { StaffView } from './ui/staff/StaffView';

/** Whose helper: the player chosen on the teacher's list. */
export interface TeacherHelperData {
  player: string;
  page?: number;
  /** Opened from the practice screen's homework card with its numbers to change (ft_1_55.AC17); Back goes to `back`. */
  draft?: HelperDraft;
  back?: ReturnTo;
}

/** What the page shows: the proposals and the pieces, the piece's staff to mark the bars on, the numbers, what will be sent, and the result. */
type Stage = 'piece' | 'bars' | 'form' | 'preview' | 'sent';

const STEP = { w: 22, gap: 4 } as const;
const STAFF_TOP = 18;
/** A press on Send this soon after the preview showed is a double tap (d293). */
const DOUBLE_TAP_MS = 600;

/**
 * Sending a teacher's helper (ft_1_55 rule 6, AC8): the game offers up to three proposals from what the student misses
 * most, none sent by itself; the teacher takes one (or picks a piece and marks 2 to 4 bars on its own staff), sets the hand,
 * the clean plays and the days, sees the helper previewed on the staff (d286) and sends it. A plain, compact page (d338).
 */
export class TeacherHelperScene extends PixelScene {
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  protected override sharpText = true;
  protected override pianoByLine = true;
  private start: TeacherHelperData = { player: '' };
  private stage: Stage = 'piece';
  private draft: HelperDraft | null = null;
  private staffPage = 0;
  private staff: { layout: StaffLayout; view: StaffView; top: number } | null = null;
  private status = '';
  /** The status tells of a helper sent once more, not of one refused. */
  private sentAgain = false;
  private sending = false;
  /** When the preview showed: a press on Send this soon after is a double tap on Preview, never a send (d293). */
  private previewAt = 0;
  /** The proposals, read from the player's practice log once; free: whether a place is free for another helper now. */
  private proposals: HelperAsk[] = [];
  private free = true;
  /** The helpers sent and not done yet, listed so the same bars are not sent twice. */
  private open: Helper[] = [];
  /** The helpers that went home with plays left: a press sends one again (ft_1_55.AC4). */
  private home: Helper[] = [];

  constructor() {
    super('teacherHelper');
  }

  init(data: TeacherHelperData): void {
    this.start = data;
    this.stage = data.draft ? 'form' : 'piece';
    this.draft = data.draft ?? null;
    this.staffPage = 0;
    this.staff = null;
    this.status = '';
    this.sending = false;
    this.proposals = [];
    this.free = true;
    this.open = [];
    this.home = [];
  }

  override create(): void {
    super.create();
    guardTeacher(this);
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.onTap(pointer));
    void this.read();
  }

  /** The curriculum and the practice log of the player: the proposals and the places free. */
  private async read(): Promise<void> {
    const { profiles } = contextOf(this);
    const player = this.start.player;
    const [curriculum, log] = await Promise.all([profiles.curriculumOf(player).catch(() => null), profiles.practiceLogOf(player).catch(() => null)]);
    if (!this.scene.isActive() || curriculum === null) return;
    const today = dayString(new Date());
    const order = defaultPlan(curriculum).nodes.map((n) => n.id);
    this.open = openHelpers(curriculum, player, today);
    this.proposals = helperProposals(missedPieces(log ?? EMPTY_PRACTICE_LOG, order), this.open);
    this.free = canSendHelper(curriculum, player, today);
    this.home = helpersOf(curriculum, player).filter((h) => helperState(h, today) === 'home');
    this.redraw();
  }

  /** Sends a helper that went home again (`sendAgain`). */
  private async again(id: string): Promise<void> {
    if (this.sending) return;
    this.sending = true;
    const outcome = await sendAgain(contextOf(this).profiles, this.start.player, id, dayString(new Date()));
    this.sending = false;
    this.sentAgain = outcome === 'sent';
    this.status = outcome === 'sent' ? t('teacher.helper.again', { name: this.playerName }) : this.refused(outcome);
    if (!this.scene.isActive()) return;
    this.redraw();
    void this.read();
  }

  /** Why a helper was not sent, as the page says it. */
  private refused(outcome: Exclude<Sending, 'sent'>): string {
    return outcome === 'same' ? t('homework.same') : outcome === 'full' ? t('teacher.helper.full', { name: this.playerName }) : t('admin.failed');
  }

  protected override back(): void {
    const to: Partial<Record<Stage, Stage>> = { bars: 'piece', form: 'bars', preview: 'form' };
    const { back } = this.start;
    // from the practice screen the numbers are the first page, and the bars and the preview are reached from them
    const next = back ? (this.stage === 'bars' || this.stage === 'preview' ? 'form' : undefined) : to[this.stage];
    if (next === undefined && back) {
      goTo(this, back);
      return;
    }
    if (next === undefined) {
      startScene(this, 'teacher', { player: this.start.player });
      return;
    }
    this.go(next);
  }

  private go(stage: Stage): void {
    if (stage === 'preview') this.previewAt = this.time.now;
    this.stage = stage;
    this.status = '';
    this.redraw();
  }

  protected draw(): void {
    this.sky();
    this.staff = null;
    const draft = this.draft;
    if (this.stage === 'piece' || draft === null) this.drawPicker();
    else if (this.stage === 'bars') this.drawStaff(draft, t('teacher.snippet.barsHint'), true);
    else if (this.stage === 'preview') this.drawStaff(draft, '', false);
    else if (this.stage === 'sent') this.drawSent(draft);
    else this.drawForm(draft);
  }

  private chartOf(piece: string) {
    return contextOf(this).pieces.find(piece)?.chart;
  }

  private handsOf(piece: string) {
    return handChoices((this.chartOf(piece)?.tracks ?? []).filter((x) => x.role === 'play').map((x) => x.hand ?? ''));
  }

  /** A piece's title with a helper's mark after it in `room`: a long title is cut, never the bars, the hand and the plays, nor what tells it from another of its title. */
  private titled(piece: string, mark: string, room: number, before = ''): string {
    const width = (value: string) => this.textWidth(value);
    return `${before}${this.names.fit(piece, room - width(`${before} ${mark}`), width)} ${mark}`;
  }

  /** What the staff prints at the piece's first bar: 0 for a pick-up. */
  private firstOf(piece: string): BarNumbering {
    const chart = this.chartOf(piece);
    return chart ? printedNumbers(chart) : 1;
  }

  private markOf(piece: string, helper: Parameters<typeof helperMark>[0]): string {
    return helperMark(helper, this.firstOf(piece));
  }

  private get names(): PieceNames {
    return pieceNames(contextOf(this).pieces);
  }

  /** The proposals at the top of the left page, then every piece; a press opens the card or the piece's staff. */
  private drawPicker(): void {
    const { pieces } = contextOf(this);
    const book = this.register();
    let first = this.registerTitle(book.left, book.top, t('teacher.helper.pick')) + 2;
    first += this.ruledText(book.left, first, t('teacher.helper.open', { n: this.open.length, max: HELPER_RULES.maxOpen }), this.free ? C.umberDark : C.redDark) * REGISTER.row;
    const width = (value: string) => this.textWidth(value);
    const { names } = this;
    for (const h of this.open) {
      this.label(book.left.x, first, this.titled(h.piece, this.markOf(h.piece, h), book.left.w), C.umberDark);
      first += REGISTER.row;
    }
    this.proposals.forEach((p, i) => {
      const chart = this.chartOf(p.piece);
      if (!chart) return;
      const y = first + i * REGISTER.row;
      const mark = this.markOf(p.piece, { from: p.from, to: p.to, ...(p.hand === undefined ? {} : { hand: p.hand }), plays: p.plays ?? HELPER_RULES.playsDefault, clean: 0 });
      this.button({
        x: book.left.x + book.left.w / 2, y: y + 4, width: book.left.w, height: REGISTER.row, look: 'ink', align: 'left', inkBox: true,
        label: this.titled(p.piece, mark, book.left.w - 6, `${i + 1} `), labelWidth: book.left.w - 6,
        // a proposal goes straight to its preview on the staff (d286), with Change for the numbers
        onClick: () => { this.draft = draftFromProposal(p, chart.bars.length, this.handsOf(p.piece)); this.staffPage = 0; this.go('preview'); },
      });
    });
    first += Math.max(1, this.proposals.length) * REGISTER.row + 4;
    // what came of the last press on a helper gone home stands in the place of the line that asked for it
    if (this.home.length > 0 || this.status) {
      first += this.ruledText(book.left, first, this.status || t('teacher.helper.home'), !this.status ? C.umberDark : this.sentAgain ? C.ink : C.redDark) * REGISTER.row;
      this.home.forEach((h, i) => {
        const chart = this.chartOf(h.piece);
        if (!chart) return;
        this.button({
          x: book.left.x + book.left.w / 2, y: first + i * REGISTER.row + 4, width: book.left.w, height: REGISTER.row, look: 'ink', align: 'left', inkBox: true,
          label: this.titled(h.piece, this.markOf(h.piece, h), book.left.w - 6), labelWidth: book.left.w - 6,
          onClick: () => void this.again(h.id),
        });
      });
      first += this.home.length * REGISTER.row + 4;
    }
    const all = pieces.list();
    // the pieces go on under what stands on the left page, where a line of them still fits, and down the whole right page
    const fits = (top: number, room: 'single' | 'paged') => (book.bottom - top < REGISTER.row + REGISTER.pager ? 0 : registerRows(top, book.bottom, REGISTER.row)[room]);
    const slice = pageOf(all.length, this.start.page ?? 0, { singlePageMax: fits(first, 'single') + fits(book.top, 'single'), perPage: fits(first, 'paged') + fits(book.top, 'paged') });
    const room = slice.paged ? 'paged' : 'single';
    const shown = all.slice(slice.first, slice.first + slice.count);
    const under = fits(first, room);
    for (const { page, top, from, lines } of [{ page: book.left, top: first, from: 0, lines: under }, { page: book.right, top: book.top, from: under, lines: fits(book.top, room) }]) {
      if (lines === 0) continue;
      shown.slice(from, from + lines).forEach((piece, i) => this.button({
        x: page.x + page.w / 2, y: top + i * REGISTER.row + 4, width: page.w, height: REGISTER.row + 2, look: 'ink', align: 'left',
        label: names.fit(piece.chart.id, page.w - 6, width), labelWidth: page.w - 6,
        onClick: () => { this.draft = newHelperDraft(piece.chart.id, piece.chart.bars.length, this.handsOf(piece.chart.id)); this.staffPage = 0; this.go('bars'); },
      }));
      const end = page.x + page.w;
      this.ruling({ ...book, left: page, right: { x: end, w: 0 } }, Array.from({ length: lines + 1 }, (_, i) => top + i * REGISTER.row - 2), [], top, top);
    }
    if (slice.paged) this.pager(slice, (page) => startScene(this, 'teacherHelper', { player: this.start.player, page }));
  }

  /** The piece's own staff, the marked bars tinted; `marking`: a tap marks a bar, else it is the preview of what will be sent. */
  private drawStaff(draft: HelperDraft, hint: string, marking: boolean): void {
    const { profiles } = contextOf(this);
    const chart = this.chartOf(draft.piece);
    if (!chart) return;
    const { width, height, scale } = this.px;
    const ask = helperAskOf(draft);
    this.label(8, 1, marking ? hint : t('teacher.helper.previewTitle', { name: this.playerName }), C.gold, { maxWidth: width - 48 });
    if (marking) this.label(8, 10, this.names.fit(draft.piece, width - 48, (value) => this.textWidth(value)), C.white);
    if (!marking && ask) {
      const mark = this.markOf(draft.piece, { from: ask.from, to: ask.to, ...(ask.hand === undefined ? {} : { hand: ask.hand }), plays: ask.plays ?? draft.plays, clean: 0 });
      this.label(8, 10, `${mark}  ${t('teacher.helper.days', { n: draft.days })}`, C.white, { maxWidth: width - 16 });
    }
    const top = this.mainTop + STAFF_TOP * scale;
    const options = { viewport: { width: this.scale.width, height: (height - STAFF_TOP - 4) * scale }, ...staffSpaceLimits(this.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming };
    let layout = layoutForSettings(chart, options, { lines: 'all', barsPerLine: 'auto' });
    if (!layout.fits) layout = layoutForSettings(chart, options, { lines: 1, barsPerLine: 'auto' });
    const pages = layout.pageCount;
    this.staffPage = Math.min(this.staffPage, pages - 1);
    const view = this.own(new StaffView(this, layout, undefined, { noteNames: false, fingers: false }, { x: 0, y: top }));
    view.showPage(this.staffPage, false);
    if (pages > 1) {
      const turn = (page: number) => { this.staffPage = page; this.redraw(); };
      this.button({ x: width - 32, y: 6, width: 14, height: 12, label: '<', disabled: this.staffPage === 0, onClick: () => turn(this.staffPage - 1) });
      this.button({ x: width - 14, y: 6, width: 14, height: 12, label: '>', disabled: this.staffPage === pages - 1, onClick: () => turn(this.staffPage + 1) });
    }
    const bars = draft.bars;
    if (bars) {
      const last = bars.last ?? bars.first;
      view.setSectionMarks({ tint: Array.from({ length: last - bars.first + 1 }, (_, i) => bars.first + i), letters: [{ bar: bars.first, text: t('practice.markStart') }, ...(bars.last !== null ? [{ bar: bars.last, text: t('practice.markEnd') }] : [])] });
    }
    if (marking) this.staff = { layout, view, top };
  }

  private onTap(pointer: Phaser.Input.Pointer): void {
    const staff = this.staff;
    if (this.stage !== 'bars' || !staff || this.draft === null || this.pointerOnButton(pointer)) return;
    const bar = barAtPoint(staff.layout, pointer.x, pointer.y - staff.top, staff.view.currentPage);
    if (bar === null) return;
    this.draft = pickHelperBar(this.draft, bar);
    this.redraw();
  }

  private get playerName(): string {
    return contextOf(this).profiles.profiles.find((p) => p.id === this.start.player)?.name ?? '';
  }

  /** The piece's name over the left page, a ruled line a field with its value, and its steps in inked boxes on the right page. */
  private drawForm(draft: HelperDraft): void {
    const book = this.register();
    const { left, right } = book;
    const first = this.registerTitle(left, book.top, this.names.whole(draft.piece)) + 4;
    const width = (value: string) => this.textWidth(value);
    const bars = draft.bars;
    const rows: [string, string][] = [
      [t('teacher.snippet.field.bars'), bars && bars.last !== null ? `${numberIn(this.firstOf(draft.piece), bars.first)}-${numberIn(this.firstOf(draft.piece), bars.last)}` : '-'],
      ...HELPER_FIELDS.map((field): [string, string] => [t(`teacher.helper.field.${field}`), this.fieldValue(draft, field)]),
    ];
    rows.forEach(([name, value], i) => {
      const y = first + i * REGISTER.row;
      const fixed = i > 0 && HELPER_FIELDS[i - 1] === 'hand' && draft.hands.length < 2;
      this.label(left.x + left.w - width(value), y, value, fixed ? C.umberDark : C.ink);
      this.label(left.x, y, name, C.umberDark, { maxWidth: left.w - width(value) - 6 });
      if (i === 0) {
        const label = t('teacher.snippet.bars');
        const w = width(label) + 12;
        this.button({ x: right.x + w / 2, y: y + 3, width: w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label, onClick: () => this.go('bars') });
        return;
      }
      const field = HELPER_FIELDS[i - 1]!;
      if (fixed) return;
      [-1, 1].forEach((by, j) => {
        this.button({
          x: right.x + j * (STEP.w + STEP.gap) + STEP.w / 2, y: y + 3, width: STEP.w, height: REGISTER.row - 2, look: 'ink', inkBox: true,
          label: field === 'hand' ? (by > 0 ? '>' : '<') : by > 0 ? '+1' : '-1',
          onClick: () => { this.draft = stepHelper(draft, field, by); this.redraw(); },
        });
      });
    });
    const under = first + rows.length * REGISTER.row;
    this.ruleToFoot(book, first);
    if (this.status) this.ruledText(left, under, this.status, C.redDark);
  }

  private drawSent(draft: HelperDraft): void {
    const book = this.register();
    const first = this.registerTitle(book.left, book.top, this.names.whole(draft.piece)) + 4;
    this.ruleToFoot(book, first);
    this.ruledText(book.left, first, this.status, C.ink);
  }

  private fieldValue(draft: HelperDraft, field: HelperField): string {
    switch (field) {
      case 'hand': return t(`teacher.snippet.hand.${draft.hand}`);
      case 'plays': return `✓${draft.plays}`;
      case 'days': return t('teacher.helper.days', { n: draft.days });
    }
  }

  protected override toolbarItems(): ToolbarItem[] {
    const draft = this.draft;
    if (draft === null || this.stage === 'piece' || this.stage === 'sent') return [];
    const whole = helperAskOf(draft) !== null;
    if (this.stage === 'bars') return [{ label: t('teacher.snippet.next'), disabled: !whole, onClick: () => this.go('form') }];
    if (this.stage === 'form') return [{ label: t('teacher.snippet.preview'), disabled: !whole, onClick: () => this.go('preview') }];
    return [
      { label: t('teacher.snippet.send'), disabled: this.sending || !this.free, onClick: () => void this.send(draft) },
      { label: t('teacher.snippet.change'), onClick: () => this.go('form') },
    ];
  }

  /** Writes the helper into the player's curriculum (`sendHelper`), after the preview. */
  private async send(draft: HelperDraft): Promise<void> {
    const ask = helperAskOf(draft);
    if (this.sending || ask === null || this.time.now - this.previewAt < DOUBLE_TAP_MS) return;
    const { profiles } = contextOf(this);
    this.sending = true;
    const outcome = await sendHomework(profiles, this.start.player, ask, draft.barCount, dayString(new Date()));
    this.sending = false;
    if (!this.scene.isActive()) return;
    if (outcome === 'sent') {
      this.stage = 'sent';
      this.status = t('teacher.helper.sent', { name: this.playerName, ...printedSpan(ask, this.firstOf(ask.piece)) });
    } else {
      this.stage = 'form';
      this.status = this.refused(outcome);
    }
    this.redraw();
  }
}
