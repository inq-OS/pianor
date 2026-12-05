import type { Curriculum } from '../core/curriculum/curriculum';
import { REGISTER, registerLayout, type RegisterLayout } from '../core/layout/register';
import { roadLayout, type RoadLayout } from '../core/layout/road';
import { GRADINGS, type Assignment } from '../core/plans/assignment';
import { giveAssignment, playerAssignments, takeBackAssignment } from '../core/plans/give';
import type { PlayerRoad } from '../core/plans/playerRoad';
import { fitScale, SMALLEST_BUTTON_SCALE } from '../core/text/fitText';
import { isStringKey, t, type StringKey } from '../core/text/strings';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { readRoadInput, roadsOf, type RoadInput } from './road/roadData';
import { SHIPPED_PLANS } from './road/shippedPlans';
import { startScene } from './scenes';
import { DAY_STEPS, PRIORITY_STEPS, draftAssignment, newPlanDraft, stepPlanDraft, type PlanDraft, type PlanField } from './teacher/plansForm';
import { createBitmap } from './ui/pixel/bitmap';
import { C } from './ui/pixel/palette';
import { PixelImage } from './ui/pixel/PixelObjects';
import type { ToolbarItem } from './ui/pixel/PixelScene';
import { SharpImage } from './ui/sharp/SharpImage';
import { roadPicture } from './ui/sharp/roadShapes';
import { TeacherPage } from './TeacherPage';

/** Whose plans: the player chosen on the teacher's list. */
export interface TeacherPlansData {
  player: string;
}

/** What the page shows: the plans given and those to give, one being written, or one asked to be taken back. */
type Stage = 'list' | 'form' | 'takeBack';

/** A step button and the room between two (an inked box each, as on the tests page). */
const STEP = { w: 22, gap: 2 } as const;
/** The road on the left page is laid out this many times larger and drawn smaller, so a whole plan fits as on the wall chart. */
const PREVIEW_ZOOM = 2;
/** A grading button: two a row, so each word fits whole. */
const GRADE = { w: 50, gap: 2 } as const;

/** A plan's name: its string key when the game ships it, else its id. */
export function planName(id: string): string {
  const key = `plan.${id}`;
  return isStringKey(key) ? t(key) : id;
}

/**
 * The teacher gives a plan to a player (core_16 rule 6, ft_1_26's Plans; the assigning desk of ft_1_43 inside the game):
 * the left page lists the plans given, each a press that asks to take it back; the right page the shipped plans, each a press
 * that opens the form. The form sets the opening day, the due day, the priority and the grading, and the left page draws
 * the road the player will see once it opens, before anything is kept (d286); Give on the toolbar keeps it in the player's
 * curriculum. Taking back shows the road it takes away and asks first; medals and plays stay (nothing earned is lost).
 * Written in the teacher's register (d145) in the application layer's sharp text (d338).
 */
export class TeacherPlansScene extends TeacherPage {
  /** An administrative screen, no gameplay: the toolbar, no band. */
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  protected override keyboardNavigation = true;
  private player = '';
  private roadIn: RoadInput | null = null;
  private stage: Stage = 'list';
  private draft: PlanDraft | null = null;
  /** The assignment asked to be taken back. */
  private asked: Assignment | null = null;
  private status = '';
  private saving = false;

  constructor() {
    super('teacherPlans');
  }

  init(data: TeacherPlansData): void {
    this.player = data.player;
    this.roadIn = null;
    this.stage = 'list';
    this.draft = null;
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
    const input = await readRoadInput(contextOf(this), player);
    if (!this.scene.isActive() || this.player !== player) return;
    this.roadIn = input;
    if (input.curriculum === null) this.status = t('admin.failed');
    this.redraw();
  }

  protected override back(): void {
    if (this.stage !== 'list') {
      this.go('list');
      return;
    }
    startScene(this, 'teacher', { player: this.player });
  }

  private go(stage: Stage): void {
    this.stage = stage;
    this.status = '';
    if (stage === 'list') {
      this.draft = null;
      this.asked = null;
    }
    this.redraw();
  }

  /** The player's assignments as saved, for the tests. */
  get given(): readonly Assignment[] {
    const curriculum = this.roadIn?.curriculum;
    return curriculum ? playerAssignments(curriculum, this.player) : [];
  }

  /** The road drawn on the left page (the draft's, or the one asked to be taken back), for the tests. */
  get preview(): RoadLayout | null {
    const at = this.previewRoad();
    return at ? roadLayout(at.plan, at.road, this.layoutBox()) : null;
  }

  private playerName(): string {
    return contextOf(this).profiles.profiles.find((p) => p.id === this.player)?.name ?? '';
  }

  /** The road the left page draws: the draft's plan as the player will see it on the day it opens, or the plan asked back as it is now. */
  private previewRoad(): PlayerRoad | null {
    const input = this.roadIn;
    const curriculum = input?.curriculum;
    if (!input || !curriculum) return null;
    if (this.stage === 'form' && this.draft) {
      const draft = this.draft;
      const next = giveAssignment(curriculum, draftAssignment(draft, this.player));
      return roadsOf(input, next, draft.opens > input.today ? draft.opens : input.today).find((r) => r.plan.id === draft.plan) ?? null;
    }
    if (this.stage === 'takeBack' && this.asked) {
      const asked = this.asked;
      const opens = asked.opens !== undefined && asked.opens > input.today ? asked.opens : input.today;
      return roadsOf(input, curriculum, opens).find((r) => r.plan.id === asked.plan) ?? null;
    }
    return null;
  }

  /** The room the road takes on the left page, under its heading (layout cells). */
  private previewBox(): { w: number; h: number } {
    // the layout alone: `register()` would paint the book again over the page
    const book = registerLayout(this.px.width, this.mainRows);
    const top = this.previewTop(book);
    return { w: book.left.w, h: Math.max(REGISTER.row * 2, book.bottom - top - 2) };
  }

  /** The box the road is laid out in: the left page's room, zoomed. */
  private layoutBox(): { w: number; h: number } {
    const box = this.previewBox();
    return { w: box.w * PREVIEW_ZOOM, h: box.h * PREVIEW_ZOOM };
  }

  private previewTop(book: RegisterLayout): number {
    return book.top + 4 * REGISTER.row;
  }

  protected draw(): void {
    this.sky();
    const book = this.register();
    if (this.stage === 'form' && this.draft) this.drawForm(book, this.draft);
    else if (this.stage === 'takeBack' && this.asked) this.drawTakeBack(book, this.asked);
    else this.drawList(book);
  }

  private drawList(book: RegisterLayout): void {
    const { left, right } = book;
    const first = this.registerTitle(left, book.top, t('teacher.plans')) + 4;
    this.label(left.x, first, this.playerName(), C.umberDark, { maxWidth: left.w });
    const curriculum = this.roadIn?.curriculum;
    if (!curriculum) {
      if (this.status) this.label(left.x, first + REGISTER.row, this.status, C.redDark, { maxWidth: left.w });
      return;
    }
    // the plans given: a press asks to take one back
    const given = playerAssignments(curriculum, this.player);
    let y = first + REGISTER.row;
    this.label(left.x, y, t('teacher.plans.given'), C.umberDark);
    if (given.length === 0) this.note(left, y + REGISTER.row, t('teacher.plans.none'), C.umber);
    given.slice(0, 6).forEach((a) => {
      y += REGISTER.row;
      // the opening day only while it is still to come
      const opens = a.opens !== undefined && a.opens > (this.roadIn?.today ?? '') ? `  ${t('teacher.plans.opens')} ${a.opens.slice(5)}` : '';
      const label = `${planName(a.plan)}  ${t('teacher.plans.due')} ${a.due === undefined ? '-' : a.due.slice(5)}${opens}`;
      this.button({ x: left.x + left.w / 2, y: y + 4, width: left.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label, labelWidth: left.w - 6, onClick: () => { this.asked = a; this.go('takeBack'); } });
    });
    // the plans to give, each opening the form
    let ry = book.top + 2;
    this.label(right.x, ry, t('teacher.plans.shipped'), C.umberDark);
    for (const plan of SHIPPED_PLANS.values()) {
      ry += REGISTER.row;
      const steps = plan.nodes.filter((n) => n.kind !== 'group').length;
      const label = `${planName(plan.id)}  ${t('teacher.plans.steps', { n: steps })}`;
      this.button({ x: right.x + right.w / 2, y: ry + 4, width: right.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label, labelWidth: right.w - 6, onClick: () => this.write(plan.id) });
    }
    this.ruleToFoot(book, first);
    if (this.status) this.note(right, book.bottom - 2 * REGISTER.row, this.status, C.umberDark);
  }

  private write(plan: string): void {
    if (!this.roadIn) return;
    this.draft = newPlanDraft(plan, this.roadIn.today);
    this.go('form');
  }

  private drawForm(book: RegisterLayout, draft: PlanDraft): void {
    const { left, right } = book;
    const first = this.registerTitle(left, book.top, planName(draft.plan)) + 4;
    this.drawPreview(book, first);
    // the fields: a ruled line each with its value, its step buttons under it
    const today = this.roadIn?.today ?? '';
    const day = (d: string | null) => (d === null ? '-' : d === today ? t('teacher.plans.today') : `${t(`weekday.${new Date(`${d}T00:00:00Z`).getUTCDay()}` as StringKey)} ${d}`);
    let y = book.top + 2;
    const field = (name: string, value: string, key: PlanField | null, steps: readonly number[]) => {
      this.valueLine(right, y, name, C.umberDark, value, C.ink);
      y += REGISTER.row;
      if (key !== null) this.steps(right.x, y, steps, (by) => this.step(key, by));
      y += REGISTER.row;
    };
    field(t('teacher.plans.opens'), day(draft.opens), 'opens', DAY_STEPS);
    field(t('teacher.plans.due'), day(draft.due), 'due', DAY_STEPS);
    field(t('teacher.plans.priority'), String(draft.priority), 'priority', PRIORITY_STEPS);
    this.label(right.x, y, t('teacher.plans.grading'), C.umberDark);
    y += REGISTER.row;
    GRADINGS.forEach((grading, i) => {
      // the chosen one ticked, as well as ringed, so it reads at a glance before Give (d286)
      const label = `${draft.grading === grading ? '✓ ' : ''}${t(`teacher.plans.grading.${grading}`)}`;
      const cx = right.x + (i % 2) * (GRADE.w + GRADE.gap) + GRADE.w / 2;
      this.button({ x: cx, y: y + 3 + Math.floor(i / 2) * REGISTER.row, width: GRADE.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label, labelWidth: GRADE.w - 4, tooltip: t(`teacher.plans.grading.${grading}.tip`), onClick: () => { this.draft = { ...draft, grading }; this.redraw(); } })
        .setActive(draft.grading === grading);
    });
    if (this.status) this.label(right.x, y + 2 * REGISTER.row + 2, this.status, C.redDark, { maxWidth: right.w });
  }

  private drawTakeBack(book: RegisterLayout, asked: Assignment): void {
    const { left, right } = book;
    const first = this.registerTitle(left, book.top, planName(asked.plan)) + 4;
    this.drawPreview(book, first);
    this.note(right, book.top + 2, t('teacher.plans.takeBack.ask', { plan: planName(asked.plan), name: this.playerName() }), C.ink);
    if (this.status) this.label(right.x, book.top + 4 * REGISTER.row, this.status, C.redDark, { maxWidth: right.w });
  }

  /** The heading and the road the player will see, on a dark ground as on their screen. */
  private drawPreview(book: RegisterLayout, first: number): void {
    const { left } = book;
    this.label(left.x, first, t('teacher.plans.preview', { name: this.playerName() }), C.umberDark, { maxWidth: left.w });
    const top = this.previewTop(book);
    const box = this.previewBox();
    const ground = createBitmap(box.w, box.h);
    ground.pixels.fill(C.night);
    this.root.add(new PixelImage(this, left.x, top, ground));
    const at = this.previewRoad();
    if (!at) return;
    const big = this.layoutBox();
    const layout = roadLayout(at.plan, at.road, big);
    this.root.add(new SharpImage(this, left.x, top, roadPicture(layout, big.w, big.h), new Map(), this.root.scaleX, 1 / PREVIEW_ZOOM));
  }

  private steps(x: number, y: number, steps: readonly number[], press: (by: number) => void): void {
    const labels = steps.map((by) => (by > 0 ? `+${by}` : String(by)));
    const scale = Math.min(...labels.map((label) => fitScale(this.textWidth(label), STEP.w - 4, SMALLEST_BUTTON_SCALE)));
    steps.forEach((by, j) => {
      const label = labels[j]!;
      const cx = x + j * (STEP.w + STEP.gap) + STEP.w / 2;
      const button = this.button({ x: cx, y: y + 3, width: STEP.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, iconOnly: true, label, onClick: () => press(by) });
      button.attach(this.scaled(cx - (this.textWidth(label) * scale) / 2, y + 3 - 3.5, label, C.ink, scale));
    });
  }

  private step(field: PlanField, by: number): void {
    if (!this.draft || !this.roadIn) return;
    this.draft = stepPlanDraft(this.draft, field, by, this.roadIn.today);
    this.redraw();
  }

  /** Give on the form, Take back on the ask: each keeps the curriculum and returns to the list. */
  protected override toolbarItems(): ToolbarItem[] {
    if (this.stage === 'form') return [{ label: t('teacher.plans.give'), disabled: this.saving, onClick: () => void this.give() }];
    if (this.stage === 'takeBack') return [{ label: t('teacher.plans.takeBack'), disabled: this.saving, onClick: () => void this.takeBack() }];
    return [];
  }

  private async give(): Promise<void> {
    const draft = this.draft;
    const curriculum = this.roadIn?.curriculum;
    if (!draft || !curriculum) return;
    const saved = await this.save(giveAssignment(curriculum, draftAssignment(draft, this.player)));
    if (!saved) return;
    this.go('list');
    this.status = t('teacher.plans.given.saved', { plan: planName(draft.plan), name: this.playerName() });
    this.redraw();
  }

  private async takeBack(): Promise<void> {
    const asked = this.asked;
    const curriculum = this.roadIn?.curriculum;
    if (!asked || !curriculum) return;
    const saved = await this.save(takeBackAssignment(curriculum, asked, this.player));
    if (!saved) return;
    this.go('list');
    this.status = t('teacher.plans.takenBack', { plan: planName(asked.plan) });
    this.redraw();
  }

  /** Saves the player's curriculum (its own document, d136); a failed save says so and keeps the page as it was. */
  private async save(next: Curriculum): Promise<boolean> {
    const player = this.player;
    this.saving = true;
    this.redraw();
    const ok = await contextOf(this).profiles.saveCurriculum(player, next);
    if (!this.scene.isActive() || this.player !== player) return false;
    this.saving = false;
    if (ok && this.roadIn) this.roadIn = { ...this.roadIn, curriculum: next };
    this.status = ok ? '' : t('admin.failed');
    this.redraw();
    return ok;
  }
}
