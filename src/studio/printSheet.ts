/**
 * What the studio prints (ft_1_43 rule 9), for the teacher's folder: a lesson as its steps, each with its picture, the words
 * said in full and the teacher's own notes; a plan as its board and a numbered outline. The sheet is made when the browser is
 * about to print (the 🖨 press or Ctrl+P) and taken away after; the browser's own preview shows it first (d286).
 */
import type { LessonSource, LessonStep } from '../core/lessons/source';
import type { Plan } from '../core/plans/plan';
import { notesFor } from '../core/studio/live';
import { t, type StringKey } from '../core/text/strings';
import { CARD_BAND } from './desk';
import { h } from './dom';
import { SYMBOL } from './planDesk';
import { outlineOf, type OutlineRow } from './planLayout';
import { STEP_SYMBOL } from './view';

/** The press that prints what is open. */
export const printButton = (): HTMLElement => h('button', { 'data-action': 'print', title: t('studio.print'), 'aria-label': t('studio.print'), onclick: () => window.print() }, '🖨');

/** The picture of a step with nothing on its paper is only its cards: what the student is asked. */
function drawn(step: LessonStep, picture: Element | null): Element | null {
  const [, , width, height] = (picture?.getAttribute('viewBox') ?? '').split(' ').map(Number);
  const empty = !step.blocks.some((b) => b.type === 'staff' || b.type === 'keys' || b.type === 'fingers' || (b.type === 'sound' && b.shown));
  if (picture && empty) picture.setAttribute('viewBox', `0 ${CARD_BAND - 4} ${width!} ${height! - CARD_BAND + 4}`);
  return picture;
}

/** `picture` draws step `i` as the desk does. */
export function lessonSheet(lesson: LessonSource, name: string, picture: (i: number) => Element | null): HTMLElement {
  return h('div', { class: 'printSheet', 'data-part': 'print' }, h('h1', {}, name), ...lesson.steps.map((step, i) => {
    const said = step.blocks.flatMap((b) => (b.type === 'say' && !b.teacherOnly ? [b.text] : []));
    return h('section', { class: 'printStep' }, h('h2', {}, `${i + 1} ${STEP_SYMBOL[step.kind]} ${t(`studio.step.${step.kind}` as StringKey)}`),
      h('div', { class: 'printPicture' }, drawn(step, picture(i))),
      ...said.map((text) => h('p', {}, `🎓 ${text}`)), ...notesFor(lesson, i).map((text) => h('p', { class: 'printNote' }, `📝 ${text}`)));
  }));
}

export function planSheet(plan: Plan, title: string, name: (id: string) => string, board: Element | null): HTMLElement {
  const list = (rows: readonly OutlineRow[]): HTMLElement => h('ol', {}, ...rows.map(({ id, inside }) => {
    const node = plan.nodes.find((n) => n.id === id)!;
    return h('li', {}, `${SYMBOL[node.kind]} ${name(id)}${node.kind === 'trainer' ? ` ×${node.plays}` : ''}`, inside.length > 0 && list(inside));
  }));
  return h('div', { class: 'printSheet', 'data-part': 'print' }, h('h1', {}, title), h('div', { class: 'printBoard' }, board), list(outlineOf(plan)));
}
