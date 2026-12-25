/**
 * The students desk (ft_1_43 rule 6, the assigning desk): what each student was given and how far they are, and a form that
 * gives a plan or a lesson to one or several of them. The start page shows each student in a row (`drawStudents`); a press opens
 * one, with the form at the left, their plans in the middle, and their topics at the right. Nothing is given before the road it
 * makes is shown (d286). The standing is in `src/core/studio/standing.ts`, the saves in `studentStore.ts`.
 */
import { isCalendarDay } from '../core/contracts';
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
  /** The names of players whose save cannot be read. */
  readonly damaged: readonly string[];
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
  /** Other days for an assignment this student holds. */
  days(assignment: Assignment, opens: string, due: string | null, name: string): void;
  takeBack(plan: string, assignment: Assignment | null, name: string): void;
}

/** The first values of the form: nothing chosen, this student ticked, open from today. */
export const newGiveForm = (student: string, today: string): GiveForm => ({ what: '', to: new Set([student]), opens: today, due: '', priority: newPlanDraft('', today).priority, grading: 'medal' });

/** Whether the days can be given: real days, the opening one not before `first`, the due one not before that. */
export const daysFit = (opens: string, due: string, first: string): boolean => isCalendarDay(opens) && opens >= first && (due === '' || (isCalendarDay(due) && due >= opens));

/** The draft the form writes; null while nothing (or something no longer there) is chosen, or its days do not fit. */
export function formDraft(form: GiveForm, own: readonly Plan[], today: string): PlanDraft | null {
  const at = form.what.indexOf(':'), kind = form.what.slice(0, at), id = form.what.slice(at + 1);
  const plan = kind === 'own' ? own.find((p) => p.id === id) : undefined;
  if (at < 0 || (kind === 'own' && !plan) || !daysFit(form.opens, form.due, today)) return null;
  const made = kind === 'lesson' ? newLessonDraft(id, today) : plan ? newOwnPlanDraft(plan, today) : newPlanDraft(id, today);
  return { ...made, opens: form.opens, due: form.due === '' ? null : form.due, priority: form.priority, grading: form.grading };
}

/** The last day a day box takes: without it a year of five digits can be typed. */
const LAST_DAY = '9999-12-31';
/** A box for a day. Typing passes through days not meant (the year 0002), so it is told only once the box is left or Enter is pressed. */
function dayBox(label: string, value: string, min: string, set: (day: string) => void): HTMLInputElement {
  const box = h('input', { type: 'date', min, max: LAST_DAY, value, 'aria-label': label, onblur: () => { if (box.value !== value) set(box.value); }, onkeydown: (e) => { if ((e as KeyboardEvent).key === 'Enter') box.blur(); } });
  return box;
}

const roadPlanName = (plan: Plan, curriculum: Curriculum | null): string => (plan.id === DEFAULT_PLAN_ID ? t('studio.students.pieces') : planName(plan.id, curriculum));
const day = (iso: string) => `${Number(iso.slice(8))}.${Number(iso.slice(5, 7))}.`;

/** A plan as a row of small squares, one a step: filled when done, ringed when next, red when late; its name in the tooltip. */
function steps(road: PlayerRoad, today: string, name: (id: string) => string): HTMLElement {
  const at = planStanding(road, today);
  return h('span', { class: 'stepRow', role: 'img', 'aria-label': t('studio.students.done', { done: at.done, of: at.steps.length }) }, ...at.steps.map(({ id, state }) => {
    const late = id === (at.next ?? at.late[0]) && at.late.includes(id);
    return h('span', { class: `stepSquare ${state === 'done' || state === 'ahead' ? 'done' : late ? 'late' : id === at.next ? 'next' : ''}`, title: name(id) });
  }));
}

/** What was given to the student for a later day, and is not on their road yet. */
const toCome = ({ curriculum, today }: RoadInput, student: string): Assignment[] => (curriculum ? playerAssignments(curriculum, student).filter((a) => a.opens !== undefined && a.opens > today) : []);
const givenName = (desk: StudentsDesk, a: Assignment, curriculum: Curriculum | null) => (a.plan === OWN_LESSONS_PLAN && a.node !== undefined ? ownLessonName(desk.lessons, a.node) : planName(a.plan, curriculum));

/** The start page's row of each student: every plan on their road, how far, what comes next and by when, and what opens later. */
export function drawStudents(desk: StudentsDesk, open: (student: string) => void): HTMLElement | null {
  if (desk.students.length + desk.damaged.length === 0) return null;
  return h('section', { class: 'card', 'data-part': 'students' },
    h('h2', {}, '☺ ', t('studio.students')),
    ...desk.students.map((student) => {
      const input = desk.read.get(student.id), roads = input ? roadsOf(input) : [];
      const later = input ? toCome(input, student.id).map((a) => h('div', { class: 'planLine note' }, `${givenName(desk, a, input.curriculum)}, ${t('teacher.plans.opens')} ${day(a.opens!)}`)) : [];
      const late = input !== undefined && roads.some((r) => planStanding(r, input.today).late.length > 0);
      return h('div', { class: 'row', 'data-student': student.id },
        h('span', { class: 'name' }, student.name, late && h('span', { class: 'lateSign', title: t('studio.students.late') }, ' ⚠')),
        h('div', { class: 'planLines' }, ...(!input ? [h('span', { class: 'note' }, '…')] : input.curriculum === null ? [h('span', { class: 'trouble' }, t('studio.students.unread'))]
          : roads.length + later.length === 0 ? [h('span', { class: 'note' }, t('studio.students.noPlan'))] : [...roads.map((road) => standingLine(desk, input, road)), ...later])),
        h('button', { class: 'primary', 'aria-label': `${t('studio.open')}: ${student.name}`, onclick: () => open(student.id) }, '✎ ', t('studio.open')));
    }),
    ...desk.damaged.map((name) => h('div', { class: 'row' }, h('span', { class: 'name' }, name), h('span', { class: 'trouble' }, t('studio.students.unread')))));
}

function standingLine(desk: StudentsDesk, input: RoadInput, road: PlayerRoad): HTMLElement {
  const at = planStanding(road, input.today), name = (id: string) => nodeName(road.plan, id, desk.pieces, desk.lessons);
  return h('div', { class: 'planLine', 'data-standing': road.plan.id },
    h('b', {}, roadPlanName(road.plan, input.curriculum)), ' ', h('span', { class: 'count' }, `${at.done}/${at.steps.length}`), steps(road, input.today, name),
    at.next !== null && h('span', { class: 'nextStep' }, `→ ${name(at.next)}`),
    at.due !== null && h('span', { class: at.late.length > 0 ? 'lateSign' : 'note' }, `${at.late.length > 0 ? '⚠ ' : ''}${t('teacher.plans.due')} ${day(at.due)}`));
}

export function drawStudentPage(props: StudentPageProps): HTMLElement {
  const input = props.read.get(props.student), name = props.students.find((s) => s.id === props.student)?.name ?? '';
  return h('div', { class: 'studentPage', 'data-part': 'student-page', 'data-student-open': props.student },
    h('div', { class: 'deskHead' }, h('button', { onclick: props.leave }, '⇤ ', t('studio.students')),
      h('div', { class: 'choices', role: 'group', 'aria-label': t('studio.students') }, ...props.students.map((s) => h('button', { class: 'part', 'aria-pressed': String(s.id === props.student), onclick: () => props.open(s.id) }, s.name))),
      props.said && h('p', { class: props.said.bad ? 'trouble' : 'note ready', role: 'status', 'data-part': 'said' }, props.said.text)),
    giveCard(props, input),
    h('section', { class: 'card', 'data-part': 'given' }, h('h2', {}, t('teacher.plans.given', { name })), ...(input ? [...preview(props, input), ...given(props, input)] : [h('p', { class: 'note' }, '…')])),
    h('section', { class: 'card', 'data-part': 'topics' }, h('h2', {}, t('studio.students.topics')), ...(input ? topics(input, props.student) : [])));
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
      field(t('teacher.plans.opens'), dayBox(t('teacher.plans.opens'), form.opens, today, (opens) => change({ opens }))),
      field(t('teacher.plans.due'), dayBox(t('teacher.plans.due'), form.due, form.opens, (due) => change({ due })))),
    !daysFit(form.opens, form.due, today) && h('p', { class: 'trouble', 'data-part': 'days-trouble' }, t('studio.students.daysWrong')),
    h('div', { class: 'days' },
      field(t('teacher.plans.priority'), h('input', { type: 'number', min: '1', max: '10', value: String(form.priority), 'aria-label': t('teacher.plans.priority'), onchange: (e) => change({ priority: Math.min(10, Math.max(1, Math.round(Number((e.target as HTMLInputElement).value)) || 1)) }) })),
      field(t('teacher.plans.grading'), h('select', { 'aria-label': t('teacher.plans.grading'), onchange: (e) => change({ grading: (e.target as HTMLSelectElement).value as Grading }) }, ...GRADINGS.map((g) => h('option', { value: g, selected: g === form.grading, title: t(`teacher.plans.grading.${g}.tip`) }, t(`teacher.plans.grading.${g}`)))))),
    h('button', { class: 'primary', 'data-action': 'give', disabled: !draft || form.to.size === 0 || props.busy, onclick: () => { if (draft && what) props.give(draft, what); } }, `✓ ${t('teacher.plans.give')}: ${props.students.filter((s) => form.to.has(s.id)).map((s) => s.name).join(', ')}`));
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

/** Every plan on the student's road, and the given ones still to open, each with its days to change and its way back. */
function given(props: StudentPageProps, input: RoadInput): Child[] {
  const { curriculum, today } = input;
  if (!curriculum) return [h('p', { class: 'trouble' }, t('studio.students.unread'))];
  const roads = roadsOf(input), mine = playerAssignments(curriculum, props.student);
  const back = (plan: string, assignment: Assignment | null, name: string) => h('button', { class: 'danger', title: t('studio.undoBrings'), 'aria-label': `${t('teacher.plans.takeBack')}: ${name}`, disabled: props.busy, onclick: () => props.takeBack(plan, assignment, name) }, '🗑 ', t('teacher.plans.takeBack'));
  /** The days of an assignment, changed for this student alone; days that do not fit are not kept, and the box shows the kept one again. */
  const row = (a: Assignment, name: string) => {
    const opens = a.opens ?? today, due = a.due ?? '', first = opens < today ? opens : today;
    const set = (nextOpens: string, nextDue: string) => { if (daysFit(nextOpens, nextDue, first)) props.days(a, nextOpens, nextDue === '' ? null : nextDue, name); else props.change({}); };
    const box = (label: string, value: string, min: string, change: (day: string) => void) => { const made = dayBox(`${label}: ${name}`, value, min, change); made.disabled = props.busy; return h('label', {}, `${label} `, made); };
    return h('div', { class: 'givenDays' }, box(t('teacher.plans.opens'), opens, first, (d) => set(d, due)), box(t('teacher.plans.due'), due, opens, (d) => set(opens, d)), back(a.plan, a, name));
  };
  const lessonRow = (a: Assignment) => h('div', { class: 'givenLesson', 'data-given-lesson': a.node! }, h('span', {}, givenName(props, a, curriculum)), row(a, givenName(props, a, curriculum)));
  const rows = roads.map((road) => {
    const id = road.plan.id, own = curriculum.plans?.some((p) => p.plan === id && p.own !== undefined) ?? false, name = roadPlanName(road.plan, curriculum);
    const whole = mine.find((a) => a.plan === id && a.node === undefined), line = standingLine(props, input, road);
    if (id === OWN_LESSONS_PLAN) return h('div', { class: 'givenPlan', 'data-given': id }, line, ...mine.filter((a) => a.plan === id && a.node !== undefined && (a.opens ?? today) <= today).map(lessonRow));
    return h('div', { class: 'givenPlan', 'data-given': id }, line, whole ? row(whole, name) : own && back(id, null, name));
  });
  // given for a later day: not on the road yet
  const later = toCome(input, props.student).map((a) => h('div', { class: 'givenPlan', 'data-given': a.plan }, h('b', {}, givenName(props, a, curriculum)), row(a, givenName(props, a, curriculum))));
  return rows.length + later.length === 0 ? [h('p', { class: 'note' }, t('teacher.plans.none'))] : [...rows, ...later];
}

/** The topics begun, of the plans still to open too: the rung, the last three results with their trend, the answer time and the teacher's marks. */
function topics(input: RoadInput, student: string): Child[] {
  const last = toCome(input, student).map((a) => a.opens!).sort().at(-1);
  const begun = topicsBegun(planTopics(roadsOf(input, input.curriculum, last)).map((topic) => topicReport(input.knowledge, topic)));
  if (begun.length === 0) return [h('p', { class: 'note' }, t('studio.students.noTopics'))];
  const heads = ['studio.students.topic', 'studio.students.rung', 'studio.students.results', 'studio.students.time', 'teacher.marks'] as const;
  return [h('table', { class: 'topics' }, h('thead', {}, h('tr', {}, ...heads.map((key) => h('th', { scope: 'col' }, t(key))))), h('tbody', {}, ...begun.map((r) => h('tr', { 'data-topic': r.topic, class: r.trend === 'down' ? 'down' : '' },
    h('th', { scope: 'row' }, topicName(r.topic)), h('td', {}, t(`mastery.${r.rung}`)), h('td', { class: 'results' }, results(r)), h('td', {}, r.latencyMs === null ? '' : t('teacher.marks.seconds', { s: (r.latencyMs / 1000).toFixed(1) })),
    h('td', {}, Object.entries(r.marks).map(([quality, mark]) => { const key = `teacher.marks.quality.${quality}`; return `${isStringKey(key) ? t(key) : quality} ${mark}`; }).join(', '))))))];
}

const results = (r: TopicReport): string => [...[...r.last].reverse().map((x) => `${Math.round(x.share * 100)}%`), ...(r.trend === null ? [] : [t(`teacher.marks.trend.${r.trend}`)])].join(' ');
