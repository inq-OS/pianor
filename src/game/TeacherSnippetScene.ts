import type Phaser from 'phaser';
import wanderers from '../../content/world/wanderers.json';
import { firstPrintedBar } from '../core/chart';
import { openListOf, sendList, setPlayers, type Carrier, type Prize } from '../core/errands/errands';
import { printedSpan } from '../core/errands/printedBars';
import { snippetHand } from '../core/errands/snippet';
import { barAtPoint } from '../core/layout/barPick';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { pageOf } from '../core/layout/paging';
import { REGISTER, registerRows } from '../core/layout/register';
import type { StaffLayout } from '../core/layout/staff';
import { layoutForSettings } from '../core/layout/staffSettings';
import { t, type StringKey } from '../core/text/strings';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { pieceNames, type PieceNames } from './pieceNames';
import { startScene } from './scenes';
import {
  LIST_TITLE,
  CARRIERS, PRIZES, SNIPPET_FIELDS, SNIPPET_STEPS, handChoices, newSnippetDraft, pickBar, snippetList, snippetOf, stepSnippet,
  type Hand, type SnippetDraft, type SnippetField,
} from './teacher/snippetForm';
import { C } from './ui/pixel/palette';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { StaffView } from './ui/staff/StaffView';

/** Whose snippet: the player chosen on the teacher's list. */
export interface TeacherSnippetData {
  player: string;
  page?: number;
}

/** What the page shows: the pieces to pick from, the piece's staff to mark the bars on, the numbers, what will be sent, and the result. */
type Stage = 'piece' | 'bars' | 'form' | 'preview' | 'sent';

/** A step button's width and the room between two (an inked box each, as on the piece page). */
const STEP = { w: 22, gap: 4 } as const;
/** Layout rows above the staff for its heading. */
const STAFF_TOP = 18;

/** A carrier's name, as the parent's page writes it. */
export function carrierLabel(carrier: Carrier): string {
  if (carrier.kind === 'kiur') return t('home.carrier.kiur');
  if (carrier.kind === 'visitor') return t(`home.visitor.${carrier.id}` as StringKey);
  const wanderer = wanderers.wanderers.find((w) => w.id === carrier.id);
  return wanderer ? t(wanderer.name as StringKey) : carrier.id;
}

/** A prize in words, as the parent's page writes it (with no sum: the euros are the phone's). */
export function prizeLabel(prize: Prize): string {
  if (prize.kind === 'none') return t('home.prize.none');
  if (prize.kind === 'token') return t(`home.token.${prize.token}` as StringKey);
  // no × here: the pixel font has none
  return `${prize.count} ${t(`home.prize.${prize.kind}` as StringKey)}`;
}

/**
 * Writing a snippet mission (ft_Y_21 rule 8, d318): the teacher picks a piece, marks its first and last bar on the piece's own
 * staff (yellow, with A and B as in practice), sets the start tempo, the step (at most +5), the goal tempo, the clean laps
 * in a row, the hands, the carrier and the prize, previews what the player will get on the staff (d286), and sends it as a
 * list of its own through the game's home calls. The parent's page then shows its progress and confirms it.
 */
export class TeacherSnippetScene extends PixelScene {
  /** An administrative screen, no gameplay: the toolbar, no band. */
  protected override keepsToolbar = true;
  /** No player here (d088): the toolbar shows no name, rank, XP or settings. */
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  /** An administrative screen: the application layer, its words and icons sharp (d338). */
  protected override sharpText = true;
  private start: TeacherSnippetData = { player: '' };
  private stage: Stage = 'piece';
  private draft: SnippetDraft | null = null;
  private staffPage = 0;
  /** The staff on screen and where it starts (screen pixels), for a tap on a bar. */
  private staff: { layout: StaffLayout; view: StaffView; top: number } | null = null;
  /** What went wrong on the last send, or what was sent. */
  private status = '';
  private sending = false;
  /** The player has a list still open: a snippet can only go once it is done or taken back (said on the first page). */
  private listOpen = false;

  constructor() {
    super('teacherSnippet');
  }

  init(data: TeacherSnippetData): void {
    this.start = data;
    this.stage = 'piece';
    this.draft = null;
    this.staffPage = 0;
    this.staff = null;
    this.status = '';
    this.sending = false;
    this.listOpen = false;
  }

  override create(): void {
    super.create();
    guardTeacher(this);
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.onTap(pointer));
    const player = this.start.player;
    void contextOf(this).teacher.home.readBook().then((read) => {
      if (!this.scene.isActive() || !read.ok) return;
      this.listOpen = openListOf(read.book, player) !== undefined;
      if (this.listOpen) this.redraw();
    });
  }

  protected override back(): void {
    const to: Partial<Record<Stage, Stage>> = { bars: 'piece', form: 'bars', preview: 'form' };
    const next = to[this.stage];
    if (next === undefined) {
      startScene(this, 'teacher', { player: this.start.player });
      return;
    }
    this.go(next);
  }

  private go(stage: Stage): void {
    this.stage = stage;
    this.status = '';
    this.redraw();
  }

  private get playerName(): string {
    return contextOf(this).profiles.profiles.find((p) => p.id === this.start.player)?.name ?? '';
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

  private get names(): PieceNames {
    return pieceNames(contextOf(this).pieces);
  }

  /** Every piece this build offers, down the left page and on down the right; a click opens its staff to mark the bars. */
  private drawPicker(): void {
    const { pieces } = contextOf(this);
    const book = this.register();
    let first = this.registerTitle(book.left, book.top, t('teacher.snippet.pick')) + 2;
    // said before any work is done: the snippet could not be sent now
    if (this.listOpen) first += this.ruledText(book.left, first, t('teacher.snippet.listOpen', { name: this.playerName }), C.redDark) * REGISTER.row;
    const all = pieces.list();
    const fit = registerRows(first, book.bottom, REGISTER.row);
    const slice = pageOf(all.length, this.start.page ?? 0, { singlePageMax: 2 * fit.single, perPage: 2 * fit.paged });
    const lines = slice.paged ? fit.paged : fit.single;
    const width = (value: string) => this.textWidth(value);
    const names = pieceNames(pieces);
    all.slice(slice.first, slice.first + slice.count).forEach((piece, i) => {
      const page = i < lines ? book.left : book.right;
      const y = first + (i % lines) * REGISTER.row;
      this.button({
        x: page.x + page.w / 2, y: y + 4, width: page.w, height: REGISTER.row + 2, look: 'ink', align: 'left',
        label: names.fit(piece.chart.id, page.w - 6, width), labelWidth: page.w - 6,
        onClick: () => {
          // one hand or the other is a choice only in a piece for both hands (ft_Y_21 rule 1)
          const hands = handChoices(piece.chart.tracks.filter((t) => t.role === 'play').map((t) => t.hand ?? ''));
          this.draft = newSnippetDraft(piece.chart.id, piece.chart.tempoMap[0]!.bpm, hands);
          this.staffPage = 0;
          this.go('bars');
        },
      });
    });
    const rules = Array.from({ length: lines + 1 }, (_, i) => first + i * REGISTER.row - 2);
    this.ruling(book, rules, [], first - 2, first + lines * REGISTER.row - 2);
    if (slice.paged) this.pager(slice, (page) => startScene(this, 'teacherSnippet', { player: this.start.player, page }));
  }

  /**
   * The piece's own staff, the marked bars tinted with A (and the goal) over the first and B over the last. `marking`: a tap
   * on a bar marks it; otherwise it is the preview, with what will be sent written over it.
   */
  private drawStaff(draft: SnippetDraft, hint: string, marking: boolean): void {
    const { profiles, pieces } = contextOf(this);
    const chart = pieces.find(draft.piece)?.chart;
    if (!chart) return;
    const { width, height, scale } = this.px;
    const snippet = snippetOf(draft);
    const heading = marking
      ? hint
      : t('teacher.snippet.previewTitle', { carrier: carrierLabel(CARRIERS[draft.carrier]!), name: this.playerName, prize: prizeLabel(PRIZES[draft.prize]!) });
    this.label(8, 1, heading, C.gold, { maxWidth: width - 48 });
    if (marking) this.label(8, 10, this.names.fit(draft.piece, width - 48, (value) => this.textWidth(value)), C.white);
    if (!marking && snippet) {
      this.label(8, 10, t('home.snippet.goal', { ...printedSpan(snippet, firstPrintedBar(chart)), start: snippet.startBpm, goal: snippet.goalBpm, step: snippet.stepBpm, laps: snippet.goalLaps }), C.white, { maxWidth: width - 16 });
    }
    const top = this.mainTop + STAFF_TOP * scale;
    const options = {
      viewport: { width: this.scale.width, height: (height - STAFF_TOP - 4) * scale },
      ...staffSpaceLimits(this.scale.zoom),
      staffGap: profiles.staffGap,
      noteNaming: profiles.noteNaming,
    };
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
      const tint = Array.from({ length: last - bars.first + 1 }, (_, i) => bars.first + i);
      const letters = [{ bar: bars.first, text: snippet ? `${t('practice.markStart')} ♩${snippet.startBpm}→${snippet.goalBpm} ✓${snippet.goalLaps}` : t('practice.markStart') }];
      if (bars.last !== null) letters.push({ bar: bars.last, text: t('practice.markEnd') });
      view.setSectionMarks({ tint, letters });
    }
    if (marking) this.staff = { layout, view, top };
  }

  /** A tap on the staff while marking: the bar under it is the first, then the last. */
  private onTap(pointer: Phaser.Input.Pointer): void {
    const staff = this.staff;
    if (this.stage !== 'bars' || !staff || this.draft === null || this.pointerOnButton(pointer)) return;
    const bar = barAtPoint(staff.layout, pointer.x, pointer.y - staff.top, staff.view.currentPage);
    if (bar === null) return;
    this.draft = pickBar(this.draft, bar);
    this.redraw();
  }

  /** What the staff prints at the piece's first bar: 0 for a pick-up. */
  private firstOf(piece: string): 0 | 1 {
    const chart = contextOf(this).pieces.find(piece)?.chart;
    return chart ? firstPrintedBar(chart) : 1;
  }

  /** The piece's name over the left page, a ruled line a field with its value, and its steps in inked boxes on the right page. */
  private drawForm(draft: SnippetDraft): void {
    const book = this.register();
    const { left, right } = book;
    const first = this.registerTitle(left, book.top, this.names.whole(draft.piece)) + 4;
    const width = (value: string) => this.textWidth(value);
    const bars = draft.bars;
    const rows: [string, string][] = [
      [t('teacher.snippet.field.bars'), bars && bars.last !== null ? `${bars.first + this.firstOf(draft.piece)}-${bars.last + this.firstOf(draft.piece)}` : '-'],
      ...SNIPPET_FIELDS.map((field): [string, string] => [t(`teacher.snippet.field.${field}`), this.fieldValue(draft, field)]),
    ];
    rows.forEach(([name, value], i) => {
      const y = first + i * REGISTER.row;
      // a hand the piece fixes is shown dimmer, with no arrows: there is nothing to turn to
      const fixed = i > 0 && SNIPPET_FIELDS[i - 1] === 'hand' && draft.hands.length < 2;
      this.label(left.x + left.w - width(value), y, value, fixed ? C.umberDark : C.ink);
      this.label(left.x, y, name, C.umberDark, { maxWidth: left.w - width(value) - 6 });
      if (i === 0) {
        const label = t('teacher.snippet.bars');
        const w = width(label) + 12;
        this.button({ x: right.x + w / 2, y: y + 3, width: w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label, onClick: () => this.go('bars') });
        return;
      }
      const field = SNIPPET_FIELDS[i - 1]!;
      const [small, big] = SNIPPET_STEPS[field];
      if (fixed) return;
      const choice = field === 'hand' || field === 'carrier' || field === 'prize';
      const steps = choice || small === big ? [-small, small] : [-big, -small, small, big];
      steps.forEach((by, j) => {
        this.button({
          x: right.x + j * (STEP.w + STEP.gap) + STEP.w / 2, y: y + 3, width: STEP.w, height: REGISTER.row - 2, look: 'ink', inkBox: true,
          label: choice ? (by > 0 ? '>' : '<') : by > 0 ? `+${by}` : String(by),
          onClick: () => { this.draft = stepSnippet(draft, field, by); this.redraw(); },
        });
      });
    });
    // what went wrong on the last send, on the line under the fields
    const under = first + rows.length * REGISTER.row;
    this.ruleToFoot(book, first);
    if (this.status) this.ruledText(left, under, this.status, C.redDark);
  }

  /** Sent: the piece's name and what was sent, the page ruled to its foot; Back returns to the teacher's list. */
  private drawSent(draft: SnippetDraft): void {
    const book = this.register();
    const first = this.registerTitle(book.left, book.top, this.names.whole(draft.piece)) + 4;
    this.ruleToFoot(book, first);
    this.ruledText(book.left, first, this.status, C.ink);
  }

  /** The hand that will play: the teacher's pick, or both when the marked bars hold no note of that hand (`snippetHand`). */
  private handPlayed(draft: SnippetDraft): Hand {
    const snippet = snippetOf(draft);
    const chart = contextOf(this).pieces.find(draft.piece)?.chart;
    if (snippet === null || !chart || draft.hand === 'both') return draft.hand;
    return snippetHand(chart, snippet) ?? 'both';
  }

  private fieldValue(draft: SnippetDraft, field: SnippetField): string {
    switch (field) {
      case 'startBpm': return `♩${draft.startBpm}`;
      case 'goalBpm': return `♩${draft.goalBpm}`;
      case 'stepBpm': return `+${draft.stepBpm}`;
      case 'goalLaps': return `✓${draft.goalLaps}`;
      case 'hand': return t(`teacher.snippet.hand.${this.handPlayed(draft)}`);
      case 'carrier': return carrierLabel(CARRIERS[draft.carrier]!);
      case 'prize': return prizeLabel(PRIZES[draft.prize]!);
    }
  }

  protected override toolbarItems(): ToolbarItem[] {
    const draft = this.draft;
    if (draft === null || this.stage === 'piece' || this.stage === 'sent') return [];
    const whole = snippetOf(draft) !== null;
    if (this.stage === 'bars') return [{ label: t('teacher.snippet.next'), disabled: !whole, onClick: () => this.go('form') }];
    if (this.stage === 'form') {
      // the bars are changed from their own line (no second Bars button here)
      return [{ label: t('teacher.snippet.preview'), disabled: !whole, onClick: () => this.go('preview') }];
    }
    return [
      { label: t('teacher.snippet.send'), disabled: this.sending, onClick: () => void this.send(draft) },
      { label: t('teacher.snippet.change'), onClick: () => this.go('form') },
    ];
  }

  /** Sends the snippet as a list of its own (the player named to the book first when the book does not know them yet). */
  private async send(draft: SnippetDraft): Promise<void> {
    if (this.sending) return;
    const ctx = contextOf(this);
    const player = this.start.player;
    const id = `l-${Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('')}`;
    const list = snippetList(draft, { id, player, title: this.names.fit(draft.piece, LIST_TITLE, (text) => text.length) });
    if (list === null) return;
    this.sending = true;
    let open = false;
    const result = await ctx.teacher.home.change((book) => {
      let next = book;
      if (!next.players.some((p) => p.id === player)) {
        const named = setPlayers(next, ctx.profiles.profiles.map((p) => ({ id: p.id, name: p.name.slice(0, 40) })));
        if (!named.ok) return named;
        next = named.book;
      }
      open = openListOf(next, player) !== undefined;
      return sendList(next, list);
    });
    this.sending = false;
    if (!this.scene.isActive()) return;
    const snippet = list.errands[0]!.snippet!;
    if (result.ok) {
      this.stage = 'sent';
      this.status = t('teacher.snippet.sent', { title: list.errands[0]!.words, ...printedSpan(snippet, this.firstOf(snippet.piece)) });
    } else {
      this.stage = 'form';
      this.status = open ? t('teacher.snippet.listOpen', { name: this.playerName }) : result.why === 'offline' || result.why === 'unavailable' ? t('teacherHome.unavailable') : t('admin.failed');
    }
    this.redraw();
  }
}
