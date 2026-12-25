/**
 * The students desk (ft_1_43 rule 6, the assigning desk): what each student was given and how far they are, and a form that
 * gives a plan or a lesson to one or several of them. The start page shows each student in a row (`drawStudents`); a press opens
 * one, with the form at the left, their plans in the middle, and their topics at the right. Nothing is given before the road it
 * makes is shown (d286). The standing is in `src/core/studio/standing.ts`, the saves in `studentStore.ts`.
 */
import type { Curriculum } from '../core/curriculum/curriculum';
import type { TopicReport } from '../core/knowledge/report';
import { topicReport } from '../core/knowledge/report';
import type { LessonSource } from '../core/lessons/source';
import { DEFAULT_PLAN_ID, GRADINGS, type Assignment, type Grading } from '../core/plans/assignment';
import { playerAssignments } from '../core/plans/give';
import { OWN_LESSONS_PLAN } from '../core/plans/ownLessons';
import type { Plan } from '../core/plans/plan';
import type { PlayerRoad } from '../core/plans/playerRoad';
import { ownLessonName, topicName } from '../core/studio/names';
import { planStanding, topicsBegun } from '../core/studio/standing';
import { isStringKey, t } from '../core/text/strings';
import type { GameContext } from '../game/context';
import { nodeName } from '../game/road/nodeName';
import { planName } from '../game/road/planName';
import { roadsOf, type RoadInput } from '../game/road/roadData';
import { planTopics } from '../game/teacher/markTopics';
import { giveDraft, newLessonDraft, newOwnPlanDraft, newPlanDraft, ownPlanGiven, type PlanDraft } from '../game/teacher/plansForm';
import { h, type Child } from './dom';

export interface Student { readonly id: string; readonly name: string }
/** What can be given: `plan:`, `own:` (a plan of the teacher's) or `lesson:` (one of theirs), then the id. */
export interface GiveForm { what: string; readonly to: Set<string>; opens: string; due: string; priority: number; grading: Grading }

export interface StudentsDesk {
  readonly students: readonly Student[];
  /** Each student's saves as read; one not read yet is missing. */
  readonly read: ReadonlyMap<string, RoadInput>;
  readonly shipped: readonly Plan[];
  /** The teacher's plans that can be given, and those that still lack something. */
  readonly own: readonly Plan[];
  readonly unfinished: readonly Plan[];
  readonly lessons: readonly LessonSource[];
  readonly pieces: Pick<GameContext['pieces'], 'find'>;
}

export interface StudentPageProps extends StudentsDesk {
  readonly student: string;
  readonly form: GiveForm;
  /** What the last press did, or why it did not. */
  readonly said: { readonly text: string; readonly bad: boolean } | null;
  readonly busy: boolean;
  open(student: string): void;
  leave(): void;
  /** The form changed: drawn again. */
  change(next: Partial<Omit<GiveForm, 'to'>>): void;
  tick(student: string, on: boolean): void;
  give(draft: PlanDraft, name: string): void;
  takeBack(plan: string, assignment: Assignment | null, name: string): void;
}

/** The first values of the form: nothing chosen, this student ticked, open from today. */
export const newGiveForm = (student: string, today: string): GiveForm => ({ what: '', to: new Set([student]), opens: today, due: '', priority: newPlanDraft('', today).priority, grading: 'medal' });

/** The draft the form writes; null while nothing (or something no longer there) is chosen. */
export function formDraft(form: GiveForm, own: readonly Plan[], today: string): PlanDraft | null {
  const at = form.what.indexOf(':'), kind = form.what.slice(0, at), id = form.what.slice(at + 1);
  const plan = kind === 'own' ? own.find((p) => p.id === id) : undefined;
  if (at < 0 || (kind === 'own' && !plan)) return null;
  const made = kind === 'lesson' ? newLessonDraft(id, today) : plan ? newOwnPlanDraft(plan, today) : newPlanDraft(id, today);
  const opens = form.opens < today ? today : form.opens;
  return { ...made, opens, due: form.due === '' ? null : form.due < opens ? opens : form.due, priority: form.priority, grading: form.grading };
}

const roadPlanName = (plan: Plan, curriculum: Curriculum | null): string => (plan.id === DEFAULT_PLAN_ID ? t('studio.students.pieces') : planName(plan.id, curriculum));
const day = (iso: string) => `${Number(iso.slice(8))}.${Number(iso.slice(5, 7))}.`;

/** A plan as a row of small squares, one a step: filled when done, ringed when next, red when late; its name in the tooltip. */
function steps(road: PlayerRoad, today: string, name: (id: string) => string): HTMLElement {
  const at = planStanding(road, today);
  return h('span', { class: 'stepRow', role: 'img', 'aria-label': t('studio.students.done', { done: at.done, of: at.steps.length }) }, ...at.steps.map(({ id, state }) => {
    const late = at.late.includes(id);
    return h('span', { class: `stepSquare ${state === 'done' || state === 'ahead' ? 'done' : late ? 'late' : id === at.next ? 'next' : ''}`, title: name(id) });
  }));
}

/** The start page's row of each student: every plan on their road, how far, and what comes next. */
export function drawStudents(desk: StudentsDesk, open: (student: string) => void): HTMLElement | null {
  if (desk.students.length === 0) return null;
  return h('section', { class: 'card', 'data-part': 'students' },
    h('h2', {}, '☺ ', t('studio.students')),
    ...desk.students.map((student) => {
      const input = desk.read.get(student.id), roads = input ? roadsOf(input) : [];
      return h('div', { class: 'row', 'data-student': student.id },
        h('span', { class: 'name' }, student.name),
        h('div', { class: 'planLines' }, ...(!input ? [h('span', { class: 'note' }, '…')] : roads.length === 0 ? [h('span', { class: 'note' }, t('studio.students.noPlan'))] : roads.map((road) => standingLine(desk, input, road)))),
        h('button', { class: 'primary', 'aria-label': `${t('studio.open')}: ${student.name}`, onclick: () => open(student.id) }, '✎ ', t('studio.open')));
    }));
}

function standingLine(desk: StudentsDesk, input: RoadInput, road: PlayerRoad): HTMLElement {
  const at = planStanding(road, input.today), name = (id: string) => nodeName(road.plan, id, desk.pieces, desk.lessons);
  return h('div', { class: 'planLine', 'data-standing': road.plan.id },
    h('b', {}, roadPlanName(road.plan, input.curriculum)), ' ', h('span', { class: 'count' }, `${at.done}/${at.steps.length}`), steps(road, input.today, name),
    at.next !== null && h('span', { class: 'nextStep' }, `→ ${name(at.next)}`),
    at.late.length > 0 && h('span', { class: 'lateSign' }, `⚠ ${t('studio.students.late', { n: at.late.length })}`));
}

export function drawStudentPage(props: StudentPageProps): HTMLElement {
  const input = props.read.get(props.student), name = props.students.find((s) => s.id === props.student)?.name ?? '';
  return h('div', { class: 'studentPage', 'data-part': 'student-page', 'data-student-open': props.student },
    h('div', { class: 'deskHead' }, h('button', { onclick: props.leave }, '⇤ ', t('studio.students')),
      h('div', { class: 'choices', role: 'group', 'aria-label': t('studio.students') }, ...props.students.map((s) => h('button', { class: 'part', 'aria-pressed': String(s.id === props.student), onclick: () => props.open(s.id) }, s.name))),
      props.said && h('p', { class: props.said.bad ? 'trouble' : 'note ready', role: 'status', 'data-part': 'said' }, props.said.text)),
    giveCard(props, input),
    h('section', { class: 'card', 'data-part': 'given' }, h('h2', {}, t('teacher.plans.given', { name })), ...(input ? [...preview(props, input), ...given(props, input)] : [h('p', { class: 'note' }, '…')])),
    h('section', { class: 'card', 'data-part': 'topics' }, h('h2', {}, t('studio.students.topics')), ...(input ? topics(input) : [])));
}

/** The form: what, to whom, when. The road it makes stands beside it, over the plans given. */
function giveCard(props: StudentPageProps, input: RoadInput | undefined): HTMLElement {
  const { form, own, unfinished, lessons, shipped, change } = props, today = input?.today ?? form.opens;
  const draft = formDraft(form, own, today), curriculum = input?.curriculum ?? null;
  const mark = (plan: Plan) => ({ no: '', same: '✓ ', changed: '↻ ' })[curriculum ? ownPlanGiven(curriculum, plan) : 'no'];
  const option = (value: string, label: string, disabled = false) => h('option', { value, selected: value === form.what, disabled }, label);
  const group = (label: string, options: readonly HTMLElement[]) => options.length > 0 && h('optgroup', { label }, ...options);
  const names = [...lessons];
  const what = draft && (draft.lesson !== undefined ? ownLessonName(names, draft.lesson) : draft.own?.title ?? planName(draft.plan));
  const field = (label: string, control: HTMLElement) => h('label', {}, h('span', {}, label), control);
  return h('section', { class: 'card tools giveForm', 'data-part': 'give' },
    h('h2', {}, t('teacher.plans.give')),
    h('select', { 'aria-label': t('studio.students.what'), onchange: (e) => change({ what: (e.target as HTMLSelectElement).value }) },
      option('', t('studio.students.what')),
      group(t('studio.plans'), [...own.map((p) => option(`own:${p.id}`, `${mark(p)}${p.title ?? p.id}`)), ...unfinished.map((p) => option(`own:${p.id}`, `⚠ ${p.title ?? p.id}`, true))]),
      group(t('studio.mine'), lessons.map((l) => option(`lesson:${l.id}`, ownLessonName(names, l.id)))),
      group(t('studio.students.shipped'), shipped.map((p) => option(`plan:${p.id}`, planName(p.id))))),
    h('fieldset', {}, h('legend', {}, t('studio.students.to')), ...props.students.map((s) => h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: form.to.has(s.id), 'aria-label': s.name, onchange: (e) => props.tick(s.id, (e.target as HTMLInputElement).checked) }), s.name))),
    h('div', { class: 'days' },
      field(t('teacher.plans.opens'), h('input', { type: 'date', min: today, value: form.opens, 'aria-label': t('teacher.plans.opens'), onchange: (e) => change({ opens: (e.target as HTMLInputElement).value || today }) })),
      field(t('teacher.plans.due'), h('input', { type: 'date', min: form.opens, value: form.due, 'aria-label': t('teacher.plans.due'), onchange: (e) => change({ due: (e.target as HTMLInputElement).value }) }))),
    h('div', { class: 'days' },
      field(t('teacher.plans.priority'), h('input', { type: 'number', min: '1', max: '10', value: String(form.priority), 'aria-label': t('teacher.plans.priority'), onchange: (e) => change({ priority: Math.min(10, Math.max(1, Math.round(Number((e.target as HTMLInputElement).value)) || 1)) }) })),
      field(t('teacher.plans.grading'), h('select', { 'aria-label': t('teacher.plans.grading'), onchange: (e) => change({ grading: (e.target as HTMLSelectElement).value as Grading }) }, ...GRADINGS.map((g) => h('option', { value: g, selected: g === form.grading, title: t(`teacher.plans.grading.${g}.tip`) }, t(`teacher.plans.grading.${g}`)))))),
    h('button', { class: 'primary', 'data-action': 'give', disabled: !draft || form.to.size === 0 || props.busy, onclick: () => { if (draft && what) props.give(draft, what); } }, '✓ ', t('teacher.plans.give')));
}

/** What the student opened here will see on the day it opens (d286). */
function preview(props: StudentPageProps, input: RoadInput): Child[] {
  const { curriculum } = input, draft = formDraft(props.form, props.own, input.today);
  if (!curriculum || !draft) return [];
  const road = roadsOf(input, giveDraft(curriculum, draft, props.student), draft.opens > input.today ? draft.opens : input.today).find((r) => r.plan.id === draft.plan);
  if (!road) return [];
  const name = (id: string) => nodeName(road.plan, id, props.pieces, props.lessons), at = planStanding(road, input.today);
  const list = road.road.nodes.filter((n) => n.kind !== 'group').map((n) => h('li', { class: n.state === 'done' || n.state === 'ahead' ? 'done' : n.id === at.next ? 'next' : '' }, name(n.id)));
  return [h('div', { class: 'givePreview', 'data-part': 'give-preview' }, h('b', {}, t('teacher.plans.preview', { name: props.students.find((s) => s.id === props.student)?.name ?? '' })), h('ol', {}, ...list))];
}

/** Every plan on the student's road, and the given ones still to open, each with its way back. */
function given(props: StudentPageProps, input: RoadInput): Child[] {
  const { curriculum, today } = input;
  if (!curriculum) return [h('p', { class: 'trouble' }, t('admin.failed'))];
  const roads = roadsOf(input), mine = playerAssignments(curriculum, props.student);
  const back = (plan: string, assignment: Assignment | null, name: string) => h('button', { class: 'danger', title: t('studio.undoBrings'), 'aria-label': `${t('teacher.plans.takeBack')}: ${name}`, disabled: props.busy, onclick: () => props.takeBack(plan, assignment, name) }, '🗑 ', t('teacher.plans.takeBack'));
  const dates = (a: Assignment | undefined) => a && [a.opens !== undefined && a.opens > today && `${t('teacher.plans.opens')} ${day(a.opens)}`, a.due !== undefined && `${t('teacher.plans.due')} ${day(a.due)}`].filter((x) => x !== false).join(', ');
  const rows = roads.map((road) => {
    const id = road.plan.id, own = curriculum.plans?.some((p) => p.plan === id && p.own !== undefined) ?? false;
    const whole = mine.find((a) => a.plan === id && a.node === undefined), single = id === OWN_LESSONS_PLAN;
    return h('div', { class: 'givenPlan', 'data-given': id }, standingLine(props, input, road), dates(whole) ? h('span', { class: 'note' }, dates(whole)!) : null,
      !single && (whole ?? own) && back(id, whole ?? null, roadPlanName(road.plan, curriculum)),
      ...(single ? mine.filter((a) => a.plan === id).map((a) => { const name = ownLessonName(props.lessons, a.node!); return h('div', { class: 'hiddenRow', 'data-given-lesson': a.node! }, h('span', {}, name, ' ', h('span', { class: 'note' }, dates(a) ?? '')), back(id, a, name)); }) : []));
  });
  // given for a later day: not on the road yet
  const later = mine.filter((a) => a.opens !== undefined && a.opens > today && !roads.some((r) => r.plan.id === a.plan)).map((a) => {
    const name = a.plan === OWN_LESSONS_PLAN && a.node !== undefined ? ownLessonName(props.lessons, a.node) : planName(a.plan, curriculum);
    return h('div', { class: 'givenPlan', 'data-given': a.plan }, h('b', {}, name), h('span', { class: 'note' }, dates(a) ?? ''), back(a.plan, a, name));
  });
  return rows.length + later.length === 0 ? [h('p', { class: 'note' }, t('teacher.plans.none'))] : [...rows, ...later];
}

/** The topics begun: the rung, the last three results with their trend, the answer time and the teacher's marks. */
function topics(input: RoadInput): Child[] {
  const begun = topicsBegun(planTopics(roadsOf(input)).map((topic) => topicReport(input.knowledge, topic)));
  if (begun.length === 0) return [h('p', { class: 'note' }, t('studio.students.noTopics'))];
  return [h('table', { class: 'topics' }, h('tbody', {}, ...begun.map((r) => h('tr', { 'data-topic': r.topic, class: r.trend === 'down' ? 'down' : '' },
    h('th', { scope: 'row' }, topicName(r.topic)), h('td', {}, t(`mastery.${r.rung}`)), h('td', { class: 'results' }, results(r)), h('td', {}, r.latencyMs === null ? '' : t('teacher.marks.seconds', { s: (r.latencyMs / 1000).toFixed(1) })),
    h('td', {}, Object.entries(r.marks).map(([quality, mark]) => { const key = `teacher.marks.quality.${quality}`; return `${isStringKey(key) ? t(key) : quality} ${mark}`; }).join(', '))))))];
}

const results = (r: TopicReport): string => [...[...r.last].reverse().map((x) => `${Math.round(x.share * 100)}%`), ...(r.trend === null ? [] : [t(`teacher.marks.trend.${r.trend}`)])].join(' ');
