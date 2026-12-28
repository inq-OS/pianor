/**
 * The studio's start page (ft_1_43 rule 1): the teacher's lessons, each renamed, copied or removed on its row, and every
 * shipped lesson to copy, by area of the catalog and found by a word of its name. It draws and passes presses on; the
 * edits are in `src/core/studio/studio.ts`.
 */
import { areaNameKey, type Catalog } from '../core/lessons/catalog';
import { LESSON_TITLE_MAX, type LessonSource } from '../core/lessons/source';
import { copyShippedLesson, duplicateLesson, newLesson, removeLesson, renameLesson, type Studio } from '../core/studio/studio';
import { topicName } from '../core/studio/names';
import { PLAN_TITLE_MAX, type Plan } from '../core/plans/plan';
import { namePlan, newPlan, removePlan } from '../core/studio/planBoard';
import { isStringKey, t, type StringKey } from '../core/text/strings';
import { h } from './dom';
import { STEP_SYMBOL, foundAreas, myRows, shippedRows, type LessonRow } from './view';

export interface StartPage {
  studio: Studio;
  shipped: readonly LessonSource[];
  catalog: Catalog;
  /** The lesson the last edit added, tinted so the teacher sees where it went. */
  added: string | null;
  /** The name of the lesson just removed, and the way back. */
  removed: string | null;
  undo: () => void;
  /** What the teacher looks for among the shipped lessons, and the areas open; kept over a redraw. */
  look: { find: string; open: Set<string> };
  /** Keeps the studio as `change` makes it from the one kept now: text just typed may be newer than what is drawn. */
  edit: (change: (studio: Studio) => Studio) => Studio;
  open: (id: string) => void;
  /** The shipped plans one of the teacher's may start from, each with its name. */
  plans: readonly { plan: Plan; name: string }[];
  openPlan: (id: string) => void;
  /** The students' rows (rule 6). */
  students: HTMLElement | null;
}

const areaName = (area: string) => t(areaNameKey(area) as StringKey);
const stepWord = (kind: LessonRow['steps'][number]) => t(`studio.step.${kind}` as StringKey);
/** The steps as symbols alone, their words in the tooltip. */
const signs = (row: LessonRow) => h('span', { class: 'signs', title: row.steps.map(stepWord).join(', ') }, row.steps.map((kind) => STEP_SYMBOL[kind]).join(' '));

export function drawStartPage(page: StartPage): HTMLElement[] {
  return [...(page.students ? [page.students] : []), myLessons(page), myPlans(page), shippedLessons(page)];
}

/** The teacher's plans (rule 5): a new one from an empty board or a shipped plan, and each opened, renamed or removed on its row. */
function myPlans({ studio, plans, edit, openPlan }: StartPage): HTMLElement {
  const from = h('select', { 'aria-label': t('studio.plans.from'), id: 'plan-from' }, h('option', { value: '' }, t('studio.plans.empty')), ...plans.map(({ plan, name }) => h('option', { value: plan.id }, name)));
  const mine = studio.plans ?? [];
  return h('section', { class: 'card', 'data-part': 'plans' },
    h('h2', {}, '⇣ ', t('studio.plans')),
    h('div', { class: 'row newLesson' }, h('span', {}, `${t('studio.plans.from')}:`), from,
      h('button', { class: 'primary', 'data-action': 'new-plan', onclick: () => {
        const start = plans.find(({ plan }) => plan.id === from.value);
        openPlan(edit((s) => newPlan(s, start?.name ?? t('studio.plans.untitled'), start?.plan)).plans!.at(-1)!.id);
      } }, '＋ ', t('studio.plans.new'))),
    ...(mine.length === 0 ? [h('p', { class: 'note' }, t('studio.plans.none'))] : mine.map((plan) => h('div', { class: 'row', 'data-plan': plan.id },
      h('span', { class: 'name' }, h('input', { class: 'title', type: 'text', maxlength: String(PLAN_TITLE_MAX), value: plan.title ?? '', 'aria-label': t('studio.plan.name'), title: t('studio.plan.name'), onchange: (e) => { const typed = (e.target as HTMLInputElement).value; edit((s) => namePlan(s, plan.id, typed)); } })),
      h('span', { class: 'signs note' }, t('studio.plans.boxes', { n: plan.nodes.filter((n) => n.kind !== 'group').length })),
      h('button', { class: 'primary', onclick: () => openPlan(plan.id) }, '✎ ', t('studio.open')),
      h('button', { class: 'danger', title: t('studio.undoBrings'), 'aria-label': t('studio.plans.remove'), 'data-action': 'remove-plan', onclick: () => edit((s) => removePlan(s, plan.id)) }, '🗑')))));
}

function myLessons({ studio, shipped, catalog, added, removed, undo, edit, open }: StartPage): HTMLElement {
  const rows = myRows(studio);
  const topic = h('select', { 'aria-label': t('studio.topic'), id: 'topic' }, ...catalog.areas.map((area) => h('optgroup', { label: areaName(area.id) },
    ...area.topics.map(({ id }) => h('option', { value: id }, topicName(id))))));
  const origin = (row: LessonRow) => {
    if (!row.from) return t('studio.version', { version: row.version });
    const from = shipped.find((s) => s.id === row.from!.lesson);
    return t('studio.copyOf', { name: topicName(from?.topic ?? row.from.lesson), version: row.from.version });
  };
  return h('section', { class: 'card', 'data-part': 'mine' },
    h('h2', {}, '✎ ', t('studio.mine')),
    h('div', { class: 'row newLesson' }, topic,
      h('button', { class: 'primary', onclick: () => {
        const next = edit((s) => newLesson(s, topic.value));
        open(next.lessons.at(-1)!.source.id);
      } }, '✎ ', t('studio.newLesson'))),
    removed !== null && h('p', { class: 'row', role: 'status', 'data-part': 'removed' }, `🗑 ${removed}`, h('button', { onclick: undo }, '↶ ', t('studio.undo'))),
    ...(rows.length === 0 ? [h('p', { class: 'note' }, t('studio.none'))] : rows.map((row) => h('div', { class: row.id === added ? 'row new' : 'row', 'data-lesson': row.id },
      h('span', { class: 'name' },
        h('input', { class: 'title', type: 'text', maxlength: String(LESSON_TITLE_MAX), value: row.name, 'aria-label': t('studio.name'), title: t('studio.name'),
          onchange: (e) => {
            const typed = (e.target as HTMLInputElement).value;
            if (typed.trim() !== row.name) edit((s) => renameLesson(s, row.id, typed));
          } }),
        h('span', { class: 'note' }, row.named && !row.from ? `${topicName(row.topic)}, ${origin(row)}` : origin(row))),
      signs(row),
      h('button', { class: 'primary', onclick: () => open(row.id) }, '✎ ', t('studio.open')),
      h('button', { title: t('studio.duplicate'), 'aria-label': t('studio.duplicate'), 'data-action': 'duplicate', onclick: () => edit((s) => duplicateLesson(s, row.id, t('studio.copyMark'))) }, '⧉'),
      h('button', { class: 'danger', title: t('studio.removeLesson.undo'), 'aria-label': t('studio.removeLesson'), 'data-action': 'remove', onclick: () => edit((s) => removeLesson(s, row.id)) }, '🗑')))));
}

function shippedLessons({ studio, shipped, catalog, look, edit }: StartPage): HTMLElement {
  const rows = shippedRows(studio, shipped);
  const list = h('div', { 'data-part': 'areas' });
  /** Only the list is drawn again as the teacher types, so the box keeps its focus. */
  const drawList = () => {
    const areas = foundAreas(rows, catalog, look.find, topicName, areaName);
    const finding = look.find.trim() !== '';
    list.replaceChildren(...areas.map((area) => h('details', { 'data-area': area.id, open: finding || look.open.has(area.id), ontoggle: (e) => {
      if (finding) return;
      if ((e.target as HTMLDetailsElement).open) look.open.add(area.id); else look.open.delete(area.id);
    } },
      h('summary', {}, areaName(area.id), h('span', { class: 'note' }, ` ${area.rows.length}`)),
      ...area.rows.map((row) => h('div', { class: 'row', 'data-shipped': row.id },
        h('span', { class: 'name' }, topicName(row.topic)),
        signs(row),
        h('span', { class: 'note copies' }, row.copies > 0 ? t('studio.copies', { n: row.copies }) : ''),
        h('button', { onclick: () => edit((s) => copyShippedLesson(s, shipped.find((l) => l.id === row.id)!, (key) => (isStringKey(key) ? t(key) : key))) }, '⧉ ', t('studio.copy')))))));
    if (areas.length === 0) list.replaceChildren(h('p', { class: 'note' }, t('studio.findNone')));
  };
  drawList();
  return h('section', { class: 'card', 'data-part': 'shipped' },
    h('div', { class: 'cardHead' }, h('h2', {}, '♪ ', t('studio.shipped')),
      h('input', { type: 'search', value: look.find, placeholder: `🔍 ${t('studio.find')}`, 'aria-label': t('studio.find'), 'data-action': 'find', oninput: (e) => { look.find = (e.target as HTMLInputElement).value; drawList(); } })),
    list);
}
