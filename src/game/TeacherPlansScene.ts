import type { Curriculum } from '../core/curriculum/curriculum';
import { REGISTER, registerLayout, type RegisterLayout } from '../core/layout/register';
import { roadLayout, type RoadLayout } from '../core/layout/road';
import { GRADINGS, type Assignment } from '../core/plans/assignment';
import { dropOwnPlan, keepOwnPlan, ownPlanId, playerAssignments, takeBackAssignment } from '../core/plans/give';
import { OWN_LESSONS_PLAN, ownLessonsGiven, takeBackOwnLesson } from '../core/plans/ownLessons';
import type { LessonSource } from '../core/lessons/source';
import { ownLessonName } from '../core/studio/names';
import { TEMPLATE_GOALS, type Plan } from '../core/plans/plan';
import { copyTemplate, isTemplate, nearestTemplate, type Template } from '../core/plans/template';
import type { PlayerRoad } from '../core/plans/playerRoad';
import { clipToWidth } from '../core/text/clip';
import { fitScale, SMALLEST_BUTTON_SCALE, SMALLEST_SCALE } from '../core/text/fitText';
import { isStringKey, t, type StringKey } from '../core/text/strings';
import { guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { readRoadInput, roadsOf, type RoadInput } from './road/roadData';
import { OFFERED_PLANS, PLAN_REFS, SHIPPED_PLANS } from './road/shippedPlans';
import { startScene } from './scenes';
import { newStarterDraft, starterWish, stepStarter, STARTER_STEPS, type StarterDraft, type StarterField } from './teacher/starterForm';
import { listPage, DAY_STEPS, PRIORITY_STEPS, giveDraft, newLessonDraft, newOwnPlanDraft, newPlanDraft, ownPlanGiven, stepPlanDraft, type PlanDraft, type PlanField } from './teacher/plansForm';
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
type Stage = 'list' | 'form' | 'takeBack' | 'starter';

/** What is asked to be taken back: an assignment, an own plan, or both (an own plan started and given). */
interface Asked {
  readonly plan: string;
  readonly assignment: Assignment | null;
}

/** The shipped plans the starter picks from: those with a version and a fit (core_16 rule 7). */
const TEMPLATES: readonly Template[] = [...OFFERED_PLANS.values()].filter(isTemplate);

/** A step button and the room between two (an inked box each, as on the tests page). */
const STEP = { w: 22, gap: 2 } as const;
/** The road on the left page is laid out this many times larger and drawn smaller, so a whole plan fits as on the wall chart. */
const PREVIEW_ZOOM = 2;
/** The most a long plan's road is made smaller to stand on the page whole; a longer one shows the page of its next step. */
const SMALLEST_PREVIEW_ZOOM = 5;
/** A grading button: two a row, so each word fits whole. */
const GRADE = { w: 50, gap: 2 } as const;

/**
 * A plan's name: its string key when the game ships it; the teacher's own copy of a template by the template's name and its
 * number past the first (`ownPlanId`); else its id.
 */
export function planName(id: string, curriculum?: Pick<Curriculum, 'plans'> | null): string {
  const key = `plan.${id}`;
  if (isStringKey(key)) return t(key);
  const own = curriculum?.plans?.find((p) => p.plan === id)?.own;
  if (own?.title !== undefined) return own.title;
  if (own?.template !== undefined) {
    const n = id.startsWith(`${own.template}-own-`) ? ` ${id.slice(own.template.length + 5)}` : '';
    return `${t('teacher.plans.own', { plan: planName(own.template) })}${n}`;
  }
  return id;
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
  /** The lessons the teacher wrote in the studio (ft_1_43.AC7), each one to give alone. */
  private lessons: readonly LessonSource[] = [];
  /** The plans the teacher wrote in the studio (ft_1_43 rule 5) that can be given. */
  private ownPlans: readonly Plan[] = [];
  /** The page of the teacher's plans and lessons to give, when they are more than the right page holds. */
  private lessonPage = 0;
  private stage: Stage = 'list';
  private draft: PlanDraft | null = null;
  /** The plan asked to be taken back. */
  private asked: Asked | null = null;
  /** The starter's wish, while the teacher sets it. */
  private starter: StarterDraft | null = null;
  /** The page of the plans given, when they are more than the left page holds. */
  private listPage = 0;
  private status = '';
  private saving = false;

  constructor() {
    super('teacherPlans');
  }

  init(data: TeacherPlansData): void {
    this.player = data.player;
    this.roadIn = null;
    this.lessons = [];
    this.ownPlans = [];
    this.lessonPage = 0;
    this.stage = 'list';
    this.draft = null;
    this.asked = null;
    this.starter = null;
    this.listPage = 0;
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
    const { teacher, pieces } = contextOf(this);
    const known = { ...PLAN_REFS, pieces: new Set(pieces.list().map((p) => p.chart.id)) };
    const [input, lessons, ownPlans] = await Promise.all([readRoadInput(contextOf(this), player), teacher.lessons().catch(() => []), teacher.plans(known).catch(() => [])]);
    if (!this.scene.isActive() || this.player !== player) return;
    this.roadIn = input;
    this.lessons = lessons;
    this.ownPlans = ownPlans;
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
      this.starter = null;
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
    return at ? this.previewLayout(at).layout : null;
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
      const next = giveDraft(curriculum, draft, this.player);
      return roadsOf(input, next, draft.opens > input.today ? draft.opens : input.today).find((r) => r.plan.id === draft.plan) ?? null;
    }
    if (this.stage === 'takeBack' && this.asked) {
      const asked = this.asked;
      const at = asked.assignment?.opens;
      const opens = at !== undefined && at > input.today ? at : input.today;
      return roadsOf(input, curriculum, opens).find((r) => r.plan.id === asked.plan) ?? null;
    }
    if (this.stage === 'starter') {
      const started = this.started();
      return started ? roadsOf(input, started.next).find((r) => r.plan.id === started.copy.id) ?? null : null;
    }
    return null;
  }

  /** The starter's pick: the template nearest the wish, its copy, and the curriculum with the copy kept (core_16 rule 7). */
  private started(): { template: Template; copy: Plan; next: Curriculum } | null {
    const curriculum = this.roadIn?.curriculum;
    if (!curriculum || !this.starter) return null;
    const near = nearestTemplate(TEMPLATES, starterWish(this.starter));
    if (!near) return null;
    const taken = [...SHIPPED_PLANS.keys(), ...(curriculum.plans ?? []).map((p) => p.plan)];
    const copy = copyTemplate(near.template, ownPlanId(near.template.id, taken), taken);
    return { template: near.template, copy, next: keepOwnPlan(curriculum, copy) };
  }

  /** The template the starter picked, while the teacher sets the wish, for the tests. */
  get startedFrom(): string | null {
    return this.stage === 'starter' ? (this.started()?.template.id ?? null) : null;
  }

  /** The room the road takes on the left page, under its heading (layout cells). */
  private previewBox(): { w: number; h: number } {
    // the layout alone: `register()` would paint the book again over the page
    const book = registerLayout(this.px.width, this.mainRows);
    const top = this.previewTop(book);
    return { w: book.left.w, h: Math.max(REGISTER.row * 2, book.bottom - top - 2) };
  }

  /** The road laid out for the left page, drawn as small as it takes to show the whole of it, for the teacher decides on all of it. */
  private previewLayout(at: PlayerRoad): { layout: RoadLayout; w: number; h: number; zoom: number } {
    const box = this.previewBox();
    for (let zoom = PREVIEW_ZOOM; ; zoom += 0.25) {
      const w = box.w * zoom, h = box.h * zoom;
      const layout = roadLayout(at.plan, at.road, { w, h });
      if (layout.pages === 1 || zoom >= SMALLEST_PREVIEW_ZOOM) return { layout, w, h, zoom };
    }
  }

  private previewTop(book: RegisterLayout): number {
    return book.top + 4 * REGISTER.row;
  }

  protected draw(): void {
    this.sky();
    const book = this.register();
    if (this.stage === 'form' && this.draft) this.drawForm(book, this.draft);
    else if (this.stage === 'takeBack' && this.asked) this.drawTakeBack(book, this.asked);
    else if (this.stage === 'starter' && this.starter) this.drawStarter(book, this.starter);
    else this.drawList(book);
  }

  private drawList(book: RegisterLayout): void {
    const { left, right } = book;
    // each page under its own heading on one line, so the two lists begin level: whose plans, and what there is to give
    const first = book.top + 2;
    const curriculum = this.roadIn?.curriculum;
    if (!curriculum) {
      if (this.status) this.label(left.x, first, this.status, C.redDark, { maxWidth: left.w });
      return;
    }
    // the plans given: a press asks to take one back
    const given = playerAssignments(curriculum, this.player);
    let y = first;
    this.heading(left.x, y, clipToWidth(t('teacher.plans.given', { name: this.playerName() }), left.w / SMALLEST_SCALE, (v) => this.textWidth(v)));
    // the teacher's own plans, started from a template, are given too
    const own = (curriculum.plans ?? []).filter((p) => p.own !== undefined && !given.some((a) => a.plan === p.plan));
    if (given.length === 0 && own.length === 0) this.note(left, y + REGISTER.row, t('teacher.plans.none'), C.umber);
    const rows: { label: string; asked: Asked }[] = [
      ...given.map((a) => {
        // the opening day only while it is still to come
        const opens = a.opens !== undefined && a.opens > (this.roadIn?.today ?? '') ? `  ${t('teacher.plans.opens')} ${a.opens.slice(5)}` : '';
        return { label: `${this.assignedName(a)}  ${t('teacher.plans.due')} ${a.due === undefined ? '-' : a.due.slice(5)}${opens}`, asked: { plan: a.plan, assignment: a } };
      }),
      ...own.map((p) => ({ label: planName(p.plan, curriculum), asked: { plan: p.plan, assignment: null } })),
    ];
    // as many rows as the page holds, a page at a time, so every plan given can be taken back
    const { rows: shown, page, pages } = listPage(rows, this.listPage, (book.bottom - y - 2 * REGISTER.row) / REGISTER.row);
    this.listPage = page;
    for (const { label, asked } of shown) {
      y += REGISTER.row;
      this.button({ x: left.x + left.w / 2, y: y + 4, width: left.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, align: 'left', label, labelWidth: left.w - 12, onClick: () => { this.asked = asked; this.go('takeBack'); } });
    }
    if (pages > 1) {
      const fy = book.bottom - REGISTER.row;
      const turn = (by: number, label: string, x: number) =>
        this.button({ x, y: fy + 3, width: STEP.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label, onClick: () => { this.listPage = (this.listPage + by + pages) % pages; this.redraw(); } });
      turn(-1, '‹', left.x + STEP.w / 2);
      this.label(left.x + STEP.w + 4, fy, `${this.listPage + 1}/${pages}`, C.umberDark);
      turn(1, '›', left.x + left.w - STEP.w / 2);
    }
    // the plans to give, each opening the form
    let ry = first;
    this.heading(right.x, ry, t('teacher.plans.shipped'));
    for (const plan of OFFERED_PLANS.values()) {
      ry += REGISTER.row;
      const steps = plan.nodes.filter((n) => n.kind !== 'group').length;
      this.countedRow(right, ry, planName(plan.id), steps, () => this.write(plan.id));
    }
    // the starter: the teacher's own copy of the template nearest the player
    ry += REGISTER.row + 4;
    this.button({ x: right.x + right.w / 2, y: ry + 4, width: right.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label: t('teacher.plans.start'), labelWidth: right.w - 6, onClick: () => { this.starter = newStarterDraft(); this.go('starter'); } });
    this.drawLessons(book, ry + REGISTER.row + 4);
    this.ruleToFoot(book, first);
    if (this.status) this.note(right, book.bottom - 2 * REGISTER.row, this.status, C.umberDark);
  }

  /** A section's heading, smaller than the names under it. */
  private heading(x: number, y: number, value: string): void {
    this.scaled(x, y, value, C.umberDark, SMALLEST_SCALE);
  }

  /** A box to press over `page`'s width: the name at its left, its number of steps at its right edge. */
  private countedRow(page: { x: number; w: number }, y: number, name: string, steps: number, onClick: () => void): void {
    const count = t('teacher.plans.steps', { n: steps });
    const room = page.w - this.textWidth(count) - 18;
    this.button({ x: page.x + page.w / 2, y: y + 4, width: page.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, align: 'left', label: clipToWidth(name, room, (v) => this.textWidth(v)), onClick });
    this.label(page.x + page.w - 6 - this.textWidth(count), y, count, C.umberDark);
  }

  /**
   * The teacher's own plans and lessons to give (ft_1_43 rule 5 and AC7), under the shipped plans: each a press that opens the
   * same form for that plan, or that lesson alone, its steps counted, ticked once given to the player; a plan changed in the
   * studio since it was given wears ↻ instead, and giving it again gives it as it now is; a page at a time when they are more than the page holds. None yet says where they come from.
   */
  private drawLessons(book: RegisterLayout, top: number): void {
    const { right } = book;
    this.heading(right.x, top, t('teacher.plans.mine'));
    if (this.lessons.length === 0 && this.ownPlans.length === 0) {
      this.note(right, top + REGISTER.row, t('teacher.plans.mine.none'), C.umber);
      return;
    }
    // the status line keeps the foot's last two rows
    const curriculum = this.roadIn?.curriculum ?? {};
    const given = new Set(ownLessonsGiven(curriculum, this.player).map((a) => a.node));
    const all: { name: string; steps: number; open: () => void }[] = [
      ...this.ownPlans.map((plan) => ({ name: `${{ no: '', same: '✓ ', changed: '↻ ' }[ownPlanGiven(curriculum, plan)]}${plan.title ?? plan.id}`, steps: plan.nodes.filter((n) => n.kind !== 'group').length, open: () => this.writeOwn(plan) })),
      // a lesson given to the player already is ticked, as the grading chosen is (giving it again changes its dates)
      ...this.lessons.map((lesson) => ({ name: `${given.has(lesson.id) ? '✓ ' : ''}${ownLessonName(this.lessons, lesson.id)}`, steps: lesson.steps.length, open: () => this.writeLesson(lesson.id) })),
    ];
    const { rows, page, pages } = listPage(all, this.lessonPage, (book.bottom - top - 3 * REGISTER.row) / REGISTER.row);
    this.lessonPage = page;
    let y = top;
    for (const { name, steps, open } of rows) {
      y += REGISTER.row;
      this.countedRow(right, y, name, steps, open);
    }
    if (pages > 1) {
      y += REGISTER.row;
      const turn = (by: number, label: string, x: number) =>
        this.button({ x, y: y + 4, width: STEP.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label, onClick: () => { this.lessonPage = (this.lessonPage + by + pages) % pages; this.redraw(); } });
      turn(-1, '‹', right.x + STEP.w / 2);
      this.label(right.x + STEP.w + 4, y + 1, `${this.lessonPage + 1}/${pages}`, C.umberDark);
      turn(1, '›', right.x + right.w - STEP.w / 2);
    }
  }

  /** A given assignment's name: a teacher's own lesson by its name, else its plan's. */
  private assignedName(a: Assignment): string {
    if (a.plan === OWN_LESSONS_PLAN && a.node !== undefined) return ownLessonName(this.lessons, a.node);
    return planName(a.plan, this.roadIn?.curriculum);
  }

  private writeLesson(lesson: string): void {
    if (!this.roadIn) return;
    this.draft = newLessonDraft(lesson, this.roadIn.today);
    this.go('form');
  }

  private writeOwn(plan: Plan): void {
    if (!this.roadIn) return;
    this.draft = newOwnPlanDraft(plan, this.roadIn.today);
    this.go('form');
  }

  /** What the draft gives, by its name. */
  private draftName(draft: PlanDraft): string {
    return draft.lesson !== undefined ? ownLessonName(this.lessons, draft.lesson) : draft.own?.title ?? planName(draft.plan);
  }

  private write(plan: string): void {
    if (!this.roadIn) return;
    this.draft = newPlanDraft(plan, this.roadIn.today);
    this.go('form');
  }

  private drawForm(book: RegisterLayout, draft: PlanDraft): void {
    const { left, right } = book;
    const first = this.registerTitle(left, book.top, this.draftName(draft)) + 4;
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

  private drawTakeBack(book: RegisterLayout, asked: Asked): void {
    const { left, right } = book;
    const name = asked.assignment ? this.assignedName(asked.assignment) : planName(asked.plan, this.roadIn?.curriculum);
    const first = this.registerTitle(left, book.top, name) + 4;
    this.drawPreview(book, first);
    // an own plan goes with every assignment of it, and the ask says so
    const ask = asked.assignment === null ? 'teacher.plans.takeBack.askOwn' : 'teacher.plans.takeBack.ask';
    this.note(right, book.top + 2, t(ask, { plan: name, name: this.playerName() }), C.ink);
    if (this.status) this.label(right.x, book.top + 4 * REGISTER.row, this.status, C.redDark, { maxWidth: right.w });
  }

  /**
   * The starter (core_16 rule 7): the age, the level, the weeks and the goal on the right page, and on the left the road of
   * the nearest template's copy as the player will see it, before Start keeps it (d286).
   */
  private drawStarter(book: RegisterLayout, draft: StarterDraft): void {
    const { left, right } = book;
    const started = this.started();
    const first = this.registerTitle(left, book.top, started ? t('teacher.plans.start.from', { plan: planName(started.template.id) }) : t('teacher.plans.start')) + 4;
    this.drawPreview(book, first);
    let y = book.top + 2;
    const field = (key: StarterField, name: string, value: number | null) => {
      this.valueLine(right, y, name, C.umberDark, value === null ? '-' : String(value), C.ink);
      y += REGISTER.row;
      this.steps(right.x, y, STARTER_STEPS[key], (by) => { this.starter = stepStarter(draft, key, by); this.redraw(); });
      y += REGISTER.row;
    };
    field('age', t('teacher.plans.age'), draft.age);
    field('level', t('teacher.plans.level'), draft.level);
    field('weeks', t('teacher.plans.weeks'), draft.weeks);
    this.label(right.x, y, t('teacher.plans.goal'), C.umberDark);
    y += REGISTER.row;
    TEMPLATE_GOALS.forEach((goal, i) => {
      const label = `${draft.goal === goal ? '✓ ' : ''}${t(`teacher.plans.goal.${goal}`)}`;
      const cx = right.x + (i % 2) * (GRADE.w + GRADE.gap) + GRADE.w / 2;
      this.button({ x: cx, y: y + 3 + Math.floor(i / 2) * REGISTER.row, width: GRADE.w, height: REGISTER.row - 2, look: 'ink', inkBox: true, label, labelWidth: GRADE.w - 4, onClick: () => { this.starter = { ...draft, goal }; this.redraw(); } })
        .setActive(draft.goal === goal);
    });
    if (this.status) this.label(right.x, y + 2 * REGISTER.row + 2, this.status, C.redDark, { maxWidth: right.w });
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
    const { layout, w, h, zoom } = this.previewLayout(at);
    this.root.add(new SharpImage(this, left.x, top, roadPicture(layout, w, h), new Map(), this.root.scaleX, 1 / zoom));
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
    if (this.stage === 'starter') return [{ label: t('teacher.plans.start.keep'), disabled: this.saving, onClick: () => void this.start() }];
    return [];
  }

  private async give(): Promise<void> {
    const draft = this.draft;
    const curriculum = this.roadIn?.curriculum;
    if (!draft || !curriculum) return;
    const saved = await this.save(giveDraft(curriculum, draft, this.player));
    if (!saved) return;
    this.go('list');
    const plan = this.draftName(draft);
    this.status = t('teacher.plans.given.saved', { plan, name: this.playerName() });
    this.redraw();
  }

  /** Takes back the assignment asked, and an own plan with every assignment of it, so the road no longer shows it. */
  private async takeBack(): Promise<void> {
    const asked = this.asked;
    const curriculum = this.roadIn?.curriculum;
    if (!asked || !curriculum) return;
    const name = asked.assignment ? this.assignedName(asked.assignment) : planName(asked.plan, curriculum);
    // a teacher's own lesson goes alone: its node and its dates; the others given stay
    const lesson = asked.plan === OWN_LESSONS_PLAN ? asked.assignment?.node : undefined;
    let next = lesson !== undefined ? takeBackOwnLesson(curriculum, lesson, this.player) : asked.assignment ? takeBackAssignment(curriculum, asked.assignment, this.player) : curriculum;
    if (lesson === undefined && curriculum.plans?.some((p) => p.plan === asked.plan && p.own !== undefined)) {
      for (const a of playerAssignments(next, this.player).filter((x) => x.plan === asked.plan)) next = takeBackAssignment(next, a, this.player);
      next = dropOwnPlan(next, asked.plan);
    }
    const saved = await this.save(next);
    if (!saved) return;
    this.go('list');
    this.status = t('teacher.plans.takenBack', { plan: name });
    this.redraw();
  }

  /** Keeps the starter's copy as the player's own plan; their road shows it from now. */
  private async start(): Promise<void> {
    const started = this.started();
    if (!started) return;
    const saved = await this.save(started.next);
    if (!saved) return;
    this.go('list');
    this.status = t('teacher.plans.start.kept', { plan: planName(started.copy.id, started.next), name: this.playerName() });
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
