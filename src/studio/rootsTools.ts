/**
 * The roots a step is played on (core_17 rule 11) on the lessons desk: which, how many steps go round them together, and a
 * look at the step on each. The rules are in `src/core/studio/rootsEdit.ts`.
 */
import { rootFits } from '../core/lessons/roots';
import type { LessonSource } from '../core/lessons/source';
import { ROOT_STEPS, furthestWith, groupOf, mayHaveRoots, rootName, setLast, toggleRoot } from '../core/studio/rootsEdit';
import { language } from '../core/text/language';
import { defaultNoteNaming, noteLabel } from '../core/text/noteName';
import { t } from '../core/text/strings';
import { h, type Child } from './dom';
import type { Desk, DeskState } from './tools';

export interface RootsProps {
  /** The lesson as written. */
  lesson: LessonSource;
  at: number;
  /** The root the picture shows the step on, by its place among them; null, as written. */
  looked: number | null;
  edit: Desk['edit'];
  choose: (next: Partial<DeskState>) => void;
  /** Whether step `i` can be changed here: a master's step in a version cannot. */
  may: (i: number) => boolean;
}

/** The name of the root `by` half steps from the written one, without its octave. */
export function rootWord(lesson: LessonSource, at: number, by: number): string {
  const name = rootName(lesson, at, by);
  return name ? noteLabel(name, defaultNoteNaming(language())).replaceAll('#', '♯').replace(/(?<=.)b/g, '♭') : '';
}

/** Whether words are said or picked in steps `first` to `last`: they stay as written on every root. */
const hasWords = (lesson: LessonSource, first: number, last: number) => lesson.steps.slice(first, last + 1).some((s) => s.blocks.some((b) => (b.type === 'say' && !b.teacherOnly) || (b.type === 'task' && b.pick?.of === 'words')));

/** The card of step `at`'s roots; null for a step that cannot have any. */
export function rootsCard({ lesson, at, looked, edit, choose, may }: RootsProps): HTMLElement | null {
  const group = groupOf(lesson, at);
  if (!group && !mayHaveRoots(lesson, at)) return null;
  const card = (...children: Child[]) => h('div', { class: 'card tools', 'data-part': 'roots' }, h('h3', {}, '↻ ', t('studio.roots')), ...children);
  const look = group && h('div', { class: 'choices', 'data-part': 'roots-look' }, h('span', { class: 'note' }, '👁 ', t('studio.roots.look')), ...group.roots.map((by, round) =>
    h('button', { 'data-look-root': String(round), 'aria-pressed': String(looked === round || (looked === null && by === 0)), 'aria-label': `${t('studio.roots.look')}: ${rootWord(lesson, group.first, by)}`, onclick: () => choose({ chosen: null, root: by === 0 ? null : round }) }, `${round + 1}. ${rootWord(lesson, group.first, by)}`)));
  // a step that goes along: its roots are chosen on the first of them
  if (group && at !== group.first) {
    return card(h('p', { class: 'note' }, t('studio.roots.with', { n: group.first + 1 })), look,
      h('button', { 'data-action': 'roots-first', onclick: () => choose({ step: group.first, chosen: null }) }, '✎ ', t('studio.roots.open', { n: group.first + 1 })));
  }
  const roots = group?.roots ?? [0], last = group?.last ?? at;
  // up to the first step that cannot be changed here
  const reach = furthestWith(lesson, at);
  let furthest = at;
  while (furthest < reach && may(furthest + 1)) furthest++;
  return card(
    h('p', { class: 'note' }, t(may(at) ? 'studio.roots.help' : 'studio.roots.master')),
    h('div', { class: 'choices roots' }, ...ROOT_STEPS.map((by) => {
      const place = roots.indexOf(by), name = rootWord(lesson, at, by), fits = by === 0 || rootFits(lesson, at, last, by);
      return h('button', { 'data-root': String(by), 'aria-pressed': String(place >= 0), 'aria-label': name, disabled: !may(at) || (!fits && place < 0), title: fits ? name : t('studio.roots.noRoom'), onclick: () => edit((l) => toggleRoot(l, at, by), { chosen: null }) }, name, group !== null && place >= 0 && h('sup', {}, String(place + 1)));
    })),
    group && furthest > at && h('label', {}, `${t('studio.roots.together')} `, h('select', { 'aria-label': t('studio.roots.together'), disabled: !may(at), onchange: (e) => { const to = Number((e.target as HTMLSelectElement).value); edit((l) => setLast(l, at, to), { chosen: null }); } },
      ...Array.from({ length: furthest - at + 1 }, (_, n) => at + n).map((to) => h('option', { value: String(to), selected: to === last }, to === at ? t('studio.roots.alone') : t('studio.roots.steps', { from: at + 1, to: to + 1 }))))),
    look,
    group && hasWords(lesson, group.first, group.last) && h('p', { class: 'note', 'data-part': 'roots-words' }, '💬 ', t('studio.roots.words')),
  );
}
