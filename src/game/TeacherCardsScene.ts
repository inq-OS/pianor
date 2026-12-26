import { REGISTER, type RegisterLayout } from '../core/layout/register';
import { layoutForSettings, layoutWholeOnPaper } from '../core/layout/staffSettings';
import { staffSpaceLimits } from '../core/layout/canvasSize';
import { lessonChart } from '../core/lessons/chart';
import { topicNameKey } from '../core/lessons/catalog';
import type { Knowledge } from '../core/knowledge/knowledge';
import { CARD_KINDS, type RecallCard } from '../core/recall/cards';
import { heldTeacherCards } from '../core/recall/teacherCards';
import { isStringKey, t } from '../core/text/strings';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { startScene } from './scenes';
import { asksFor, CARD_ASKS, cardDef, CARD_TOPICS, firstItem, heldAlready, newCardDraft, stepArea, stepIn, type CardDraft } from './teacher/cardForm';
import { C } from './ui/pixel/palette';
import type { ToolbarItem } from './ui/pixel/PixelScene';
import { StaffView } from './ui/staff/StaffView';
import { TeacherPage } from './TeacherPage';

/** Whose cards: the player chosen on the teacher's list. */
export interface TeacherCardsData {
  player: string;
}

/** A step button, the room between two (an inked box each, as on the plans page) and that before and after the pair that leaps, so the pairs read apart. */
const STEP = { w: 22, gap: 2, apart: 6 } as const;
/** A kind button: two a row, so each word fits whole. */
const KIND = { w: 50, gap: 2 } as const;
/** The cards listed on the left page above the preview. */
const LISTED = 4;

/**
 * The teacher's recall cards for a player (core_15 rule 1, slice 3; ft_1_43's card writing inside the game): the left page
 * lists the cards held, each a press that asks to remove it, and under them the first item the card being written will ask,
 * on a staff as Kiur shows it (d286). The right page sets the topic, the kind of answer and what it asks; Add on the toolbar
 * keeps it in the player's knowledge, due at once, so Kiur asks it on the player's next first visit (ft_1_46). Written in
 * the teacher's register (d145) in the application layer's sharp text (d338).
 */
export class TeacherCardsScene extends TeacherPage {
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private player = '';
  private knowledge: Knowledge | null = null;
  private draft: CardDraft = newCardDraft('D1');
  /** The card asked to be removed. */
  private asked: RecallCard | null = null;
  private status = '';
  private saving = false;
  private staff: StaffView | null = null;

  constructor() {
    super('teacherCards');
  }

  init(data: TeacherCardsData): void {
    this.player = data.player;
    this.knowledge = null;
    this.draft = newCardDraft('D1');
    this.asked = null;
    this.status = '';
    this.saving = false;
  }

  override create(): void {
    super.create();
    guardTeacher(this);
    void this.read();
  }

  private async read(): Promise<void> {
    const player = this.player;
    const knowledge = await contextOf(this).profiles.knowledgeOf(player);
    if (!this.scene.isActive() || this.player !== player) return;
    this.knowledge = knowledge;
    this.redraw();
  }

  protected override back(): void {
    if (this.asked !== null) {
      this.asked = null;
      this.status = '';
      this.redraw();
      return;
    }
    startScene(this, 'teacher', { player: this.player });
  }

  /** The teacher's cards the player holds, and the card being written, for the tests. */
  get shown(): { held: string[]; draft: CardDraft; asked: string | null } {
    return { held: this.held().map((c) => c.id), draft: this.draft, asked: this.asked?.id ?? null };
  }

  private held(): RecallCard[] {
    return this.knowledge ? heldTeacherCards(this.knowledge) : [];
  }

  private playerName(): string {
    return contextOf(this).profiles.profiles.find((p) => p.id === this.player)?.name ?? '';
  }

  protected override clear(): void {
    this.staff?.destroy();
    this.staff = null;
  }

  protected draw(): void {
    this.sky();
    const book = this.register();
    this.drawList(book);
    if (this.asked) this.drawRemove(book, this.asked);
    else this.drawForm(book);
  }

  private drawList(book: RegisterLayout): void {
    const { left } = book;
    const first = this.registerTitle(left, book.top, t('teacher.cards')) + 4;
    this.label(left.x, first, this.playerName(), C.umberDark, { maxWidth: left.w });
    if (this.knowledge === null) return;
    const held = this.held();
    let y = first + REGISTER.row;
    if (held.length === 0) this.note(left, y, t('teacher.cards.none'), C.umber);
    held.slice(0, LISTED).forEach((card, i) => {
      const label = `${this.asked?.id === card.id ? '✓ ' : ''}${cardLabel(card)}`;
      this.button({ x: left.x + left.w / 2, y: y + i * REGISTER.row + 4, width: left.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label, labelWidth: left.w - 6, onClick: () => { this.asked = card; this.status = ''; this.redraw(); } })
        .setActive(this.asked?.id === card.id);
    });
    if (held.length > LISTED) this.label(left.x, y + LISTED * REGISTER.row, `+${held.length - LISTED}`, C.umber);
    // the card being written: its first item on a staff, as Kiur will show it (d286)
    if (this.asked) return;
    y = first + (LISTED + 2) * REGISTER.row;
    this.label(left.x, y, t('teacher.cards.preview', { name: this.playerName() }), C.umberDark, { maxWidth: left.w });
    this.drawStaff(left, y + REGISTER.row, book.bottom - 2);
  }

  /** The draft's first item: the given notes and the answer, on a staff in the left page's room. */
  private drawStaff(page: { x: number; w: number }, top: number, bottom: number): void {
    const { scale } = this.px;
    const { profiles } = contextOf(this);
    const item = firstItem(this.draft);
    const chart = lessonChart({ ...item, played: item.answer.length }, true);
    const left = page.x * scale;
    const height = Math.max(1, (bottom - top) * scale);
    const options = { viewport: { width: page.w * scale, height }, ...staffSpaceLimits(this.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming };
    // a tune to find a place in is seen whole: no cursor turns its page
    const layout = (item.path ? layoutWholeOnPaper : layoutForSettings)(chart, options, profiles.staffSettings);
    this.staff = new StaffView(this, layout, undefined, { noteNames: false, fingers: false }, { x: left, y: this.mainTop + top * scale }, []);
    const given = item.shown.length;
    chart.notes.forEach((_, i) => this.staff!.setNoteState(i, i < given ? 'pending' : 'correct'));
  }

  private drawForm(book: RegisterLayout): void {
    const { right } = book;
    const draft = this.draft;
    let y = book.top + 2;
    // the topic and the ask, each stepped through; the kind, four buttons
    this.valueLine(right, y, t('teacher.cards.topic'), C.umberDark, topicName(draft.topic), C.ink);
    y += REGISTER.row;
    const onTopic = (topic: string) => { this.draft = { ...draft, topic, ask: 0 }; this.redraw(); };
    this.steps(right.x, y, (by) => onTopic(stepIn(CARD_TOPICS, draft.topic, by)), (by) => onTopic(stepArea(draft.topic, by)));
    y += REGISTER.row;
    this.valueLine(right, y, t('teacher.cards.ask'), C.umberDark, t(`teacher.cards.ask.${asksFor(draft.topic)[draft.ask]!.slug}` as 'teacher.cards.ask.half-up'), asksFor(draft.topic).length > 1 ? C.ink : C.umberDark);
    y += REGISTER.row;
    const asks = asksFor(draft.topic);
    if (asks.length > 1) this.steps(right.x, y, (by) => { this.draft = { ...draft, ask: (draft.ask + by + asks.length) % asks.length }; this.redraw(); });
    y += REGISTER.row;
    this.label(right.x, y, t('teacher.cards.kind'), C.umberDark);
    y += REGISTER.row;
    CARD_KINDS.forEach((kind, i) => {
      const label = `${draft.kind === kind ? '✓ ' : ''}${t(`teacher.cards.kind.${kind}`)}`;
      const cx = right.x + (i % 2) * (KIND.w + KIND.gap) + KIND.w / 2;
      this.button({ x: cx, y: y + 3 + Math.floor(i / 2) * REGISTER.row, width: KIND.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label, labelWidth: KIND.w - 4, tooltip: t(`teacher.cards.kind.${kind}.tip`), onClick: () => { this.draft = { ...draft, kind }; this.redraw(); } })
        .setActive(draft.kind === kind);
    });
    y += 2 * REGISTER.row + 2;
    if (this.status) this.note(right, y, this.status, this.status === t('admin.failed') ? C.redDark : C.umberDark);
    else if (this.duplicate()) this.note(right, y, t('teacher.cards.held', { name: this.playerName() }), C.umberDark);
  }

  private drawRemove(book: RegisterLayout, card: RecallCard): void {
    const { right } = book;
    const rows = this.note(right, book.top + 2, t('teacher.cards.remove.ask', { card: cardLabel(card), name: this.playerName() }), C.ink);
    if (this.status) this.note(right, book.top + 2 + (rows + 1) * REGISTER.row, this.status, C.redDark);
  }

  /** One back and one on; with `leap`, a whole subject back and on outside them. */
  private steps(x: number, y: number, press: (by: number) => void, leap?: (by: number) => void): void {
    const button = (j: number, label: string, onClick: () => void, tooltip?: string) => this.button({
      x: x + j * (STEP.w + STEP.gap) + (leap ? Math.ceil(j / 2) * STEP.apart : 0) + STEP.w / 2, y: y + 3, width: STEP.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label, onClick, ...(tooltip ? { tooltip } : {}),
    });
    const first = leap ? 1 : 0;
    if (leap) button(0, '«', () => leap(-1), t('teacher.cards.area.back'));
    button(first, '‹', () => press(-1));
    button(first + 1, '›', () => press(1));
    if (leap) button(3, '»', () => leap(1), t('teacher.cards.area.next'));
  }

  /** Add on the form, Remove on the ask. */
  protected override toolbarItems(): ToolbarItem[] {
    if (this.knowledge === null) return [];
    if (this.asked) return [{ label: t('teacher.cards.remove'), disabled: this.saving, onClick: () => void this.remove() }];
    // a card the player holds already is not added twice: Add waits, and the page says why
    return [{ label: t('teacher.cards.add'), disabled: this.saving || this.duplicate(), onClick: () => void this.addCard() }];
  }

  /** Whether the card being written is one the player holds already. */
  private duplicate(): boolean {
    return heldAlready(this.draft, (this.knowledge?.cards ?? []).map((c) => c.id));
  }

  private async addCard(): Promise<void> {
    const player = this.player;
    const def = cardDef(this.draft, (this.knowledge?.cards ?? []).map((c) => c.id));
    await this.save(() => contextOf(this).profiles.keepTeacherCards([def], new Date().toISOString(), player), t('teacher.cards.added', { name: this.playerName() }));
  }

  private async remove(): Promise<void> {
    const card = this.asked;
    if (!card) return;
    const player = this.player;
    const ok = await this.save(() => contextOf(this).profiles.removeTeacherCards([card.id], player), t('teacher.cards.removed'));
    // the page left, or another player's: nothing to draw here
    if (!this.scene.isActive() || this.player !== player) return;
    if (ok) this.asked = null;
    this.redraw();
  }

  /** Saves through `write`, then reads the player's knowledge again; a failed save says so and keeps the page. */
  private async save(write: () => Promise<boolean>, done: string): Promise<boolean> {
    const player = this.player;
    this.saving = true;
    this.redraw();
    const ok = await write().catch(() => false);
    if (!this.scene.isActive() || this.player !== player) return false;
    if (ok) this.knowledge = await contextOf(this).profiles.knowledgeOf(player);
    this.saving = false;
    this.status = ok ? done : t('admin.failed');
    this.redraw();
    return ok;
  }
}

function topicName(topic: string): string {
  const key = topicNameKey(topic);
  return isStringKey(key) ? t(key) : topic;
}

/** A held card as its list row: the topic, the kind and what it asks. */
function cardLabel(card: RecallCard): string {
  const ask = [...asksFor(card.topic), ...CARD_ASKS].find((a) => a.items.kind === card.ask.generator && JSON.stringify({ ...a.items, kind: undefined }) === JSON.stringify({ ...card.ask.args, kind: undefined }));
  const asks = ask ? t(`teacher.cards.ask.${ask.slug}` as 'teacher.cards.ask.half-up') : card.ask.generator;
  return `${topicName(card.topic)}  ${t(`teacher.cards.kind.${card.ask.kind}`)}  ${asks}`;
}
