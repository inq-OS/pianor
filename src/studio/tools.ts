/**
 * The tools of the block chosen on the lessons desk (ft_1_43 rule 3): what stands on the desk's right for each kind of block.
 * Each change goes through the desk's `edit`; the rules are in `src/core/studio/`.
 */
import { areaNameKey, type Catalog } from '../core/lessons/catalog';
import { PITFALL_REASONS, type PitfallReason } from '../core/lessons/parts';
import { LESSON_RULES, playedSteps } from '../core/lessons/run';
import type { Block, FingerMarkBlock, LessonSource } from '../core/lessons/source';
import { MARKS_MODES } from '../core/lessons/source';
import { askExercise, CHECK_COUNT, countTask, exerciseOf, MAX_COUNT, type Exercise, type Task } from '../core/studio/exercises';
import { topicName } from '../core/studio/names';
import { removeBlock, setBlock } from '../core/studio/edit';
import { FINGER_COLOURS } from '../core/layout/fingerMarks';
import { presetFingers } from '../core/fingering/preset';
import { midiToSpelling, noteName } from '../core/chart/pitch';
import { isStringKey, t, type StringKey } from '../core/text/strings';
import { h, type Child } from './dom';

/** The step and block chosen on the desk. */
export interface DeskState { step: number; chosen: number | null }

/** What the tools need of the desk: the lesson, its step at `at`, the questions a task can ask and the finger marks of the steps before. */
export interface Desk {
  lesson: LessonSource;
  at: number;
  edit: (change: (lesson: LessonSource) => LessonSource, then?: Partial<DeskState>) => void;
  exercises: readonly Exercise[];
  catalog: Catalog;
  chordsBefore: readonly (readonly FingerMarkBlock[])[];
}

/** The blocks on the rail, in its order; staff marks and free strokes come with ft_1_44's later slices. */
export const RAIL: readonly { type: Block['type']; symbol: string }[] = [
  { type: 'say', symbol: '💬' }, { type: 'note', symbol: '📝' }, { type: 'staff', symbol: '𝄞' }, { type: 'keys', symbol: '🎹' }, { type: 'fingers', symbol: '🖐' }, { type: 'sound', symbol: '🔊' }, { type: 'task', symbol: '▶' },
];
export type Fingers = Extract<Block, { type: 'fingers' }>;
export const blockName = (type: Block['type']) => t(`studio.block.${type}` as StringKey);
/** A colour as CSS hex. */
export const hex = (colour: number): string => `#${colour.toString(16).padStart(6, '0')}`;

/** The tools of `chosen`, block `i` of the desk's step. */
export function blockTools(desk: Desk, chosen: Block, i: number): Child[] {
  const { lesson, at, edit, chordsBefore } = desk;
  const { blocks } = lesson.steps[at]!;
  const tools: Child[] = [];
  tools.push(h('h3', {}, `${RAIL.find((r) => r.type === chosen.type)!.symbol} ${blockName(chosen.type)}`));
  if (chosen.type === 'say') tools.push(h('textarea', { 'aria-label': blockName('say'), onchange: (e) => edit((l) => setBlock(l, at, i, { ...chosen, text: (e.target as HTMLTextAreaElement).value.trim() || '…' }), { chosen: i }) }, chosen.text));
  if (chosen.type === 'staff' || chosen.type === 'keys' || chosen.type === 'sound') {
    tools.push(h('p', { class: 'note' }, t(chosen.type === 'staff' ? 'studio.staff.help' : 'studio.keys.help')));
    tools.push(h('button', { disabled: chosen.notes.length <= 1, onclick: () => edit((l) => setBlock(l, at, i, { ...chosen, notes: chosen.notes.slice(0, -1) }), { chosen: i }) }, '⌫ ', t('studio.lastNote')));
  }
  if (chosen.type === 'fingers') {
    const block = chosen;
    const put = (marks: FingerMarkBlock[]) => edit((l) => setBlock(l, at, i, { ...block, marks }), { chosen: i });
    tools.push(h('p', { class: 'note' }, t('studio.fingers.help')));
    // each mark: its key, its finger 1 to 5, its hand, and a press that takes it off (the last one stays)
    for (const [n, mark] of block.marks.entries()) {
      const note = noteName(midiToSpelling(mark.midi));
      tools.push(h('div', { class: 'fingerRow', 'data-finger-row': String(mark.midi) },
        h('span', { class: 'fingerDot', style: `background:${hex(FINGER_COLOURS[mark.finger]!)}` }, String(mark.finger)), ` ${note} `,
        h('select', { 'aria-label': t('studio.fingers.finger', { note }), onchange: (e) => put(block.marks.map((m, j) => (j === n ? { ...m, finger: Number((e.target as HTMLSelectElement).value) } : m))) },
          ...[1, 2, 3, 4, 5].map((f) => h('option', { value: String(f), selected: f === mark.finger }, String(f)))),
        h('button', { title: t(`studio.fingers.hand.${mark.hand ?? 'R'}`), 'aria-label': t(`studio.fingers.hand.${mark.hand ?? 'R'}`), onclick: () => put(block.marks.map((m, j) => (j === n ? { ...m, hand: (m.hand ?? 'R') === 'R' ? 'L' as const : 'R' as const } : m))) }, mark.hand === 'L' ? `◧ ${t('studio.fingers.hand.L')}` : `● ${t('studio.fingers.hand.R')}`),
        h('button', { title: t('studio.fingers.remove', { note }), 'aria-label': t('studio.fingers.remove', { note }), disabled: block.marks.length <= 1, onclick: () => put(block.marks.filter((_, j) => j !== n)) }, '✕')));
    }
    // how the marks before this step show: fading (the default), staying, or gone
    tools.push(h('label', {}, `${t('studio.fingers.mode')} `, h('select', { 'aria-label': t('studio.fingers.mode'), onchange: (e) => edit((l) => setBlock(l, at, i, { ...block, mode: (e.target as HTMLSelectElement).value as Fingers['mode'] & string }), { chosen: i }) },
      ...MARKS_MODES.map((mode) => h('option', { value: mode, selected: (block.mode ?? 'fade') === mode }, t(`studio.fingers.mode.${mode}`))))));
    // the preset (rule 2): the fingers the auto-fingering gives the staff's notes, after the chords before
    const staffNotes = blocks.find((b): b is Extract<Block, { type: 'staff' }> => b.type === 'staff')?.notes ?? [];
    tools.push(h('button', { 'data-action': 'fingers-preset', disabled: staffNotes.length === 0, title: staffNotes.length === 0 ? t('studio.fingers.preset.none') : t('studio.fingers.preset'), onclick: () => put(presetFingers(staffNotes, block.marks[0]?.hand ?? 'R', chordsBefore)) }, '🖐 ', t('studio.fingers.preset')));
    if (staffNotes.length === 0) tools.push(h('p', { class: 'note' }, t('studio.fingers.preset.none')));
  }
  if (chosen.type === 'task') tools.push(...taskTools(desk, chosen, i));
  if (chosen.type === 'sound') tools.push(h('button', { 'aria-pressed': chosen.shown ? 'true' : 'false', onclick: () => edit((l) => setBlock(l, at, i, { ...chosen, shown: !chosen.shown }), { chosen: i }) }, chosen.shown ? '👁 ' : '🙈 ', t(chosen.shown ? 'studio.sound.shown' : 'studio.sound.hidden')));
  tools.push(h('button', { class: 'danger', title: t('studio.undoBrings'), onclick: () => edit((l) => removeBlock(l, at, i), { chosen: null }) }, '🗑 ', t('studio.removeBlock')));
  return tools;
}

/** What the task asks (the step's notes, or the questions of a topic), how many, and in a pitfall the mistake it is about. */
function taskTools({ lesson, at, edit, exercises, catalog }: Desk, block: Task, i: number): Child[] {
  const step = lesson.steps[at]!;
  const now = exerciseOf(block, exercises);
  const words = (key: string) => (isStringKey(key) ? t(key) : key);
  const run = block.items?.kind === 'rhythm' ? LESSON_RULES.rhythmRun : LESSON_RULES.tryRun;
  /** The count set on the task as kept: a number just typed may be newer than the one drawn. */
  const count = (n: (task: Task) => number | null) => edit((l) => {
    const kept = l.steps[at]?.blocks[i];
    return kept?.type === 'task' ? setBlock(l, at, i, countTask(kept, n(kept))) : l;
  }, { chosen: i });
  return [
    h('label', {}, t('studio.task.asks'), h('select', { 'aria-label': t('studio.task.asks'), onchange: (e) => {
      const picked = (e.target as HTMLSelectElement).value;
      const ask = (l: LessonSource) => askExercise(l, at, picked === '' ? null : exercises[Number(picked)]!, exercises, words);
      // the mark over the questions may come or go before it: the task stays chosen
      edit(ask, { chosen: ask(lesson).steps[at]!.blocks.findIndex((b) => b.type === 'task') });
    } },
    h('option', { value: '', selected: !block.items }, t('studio.task.notes')),
    !!block.items && !now && h('option', { value: '', selected: true, disabled: true }, t('studio.task.other')),
    ...catalog.areas.flatMap((area) => {
      const held = exercises.flatMap((x, n) => (x.topic.startsWith(area.id) ? [h('option', { value: String(n), selected: x === now }, topicName(x.topic))] : []));
      return held.length === 0 ? [] : [h('optgroup', { label: t(areaNameKey(area.id) as StringKey) }, ...held)];
    }))),
    playedSteps(lesson)[at]?.task ? null : h('p', { class: 'note' }, t('studio.task.nothing.help')),
    block.items ? h('div', { class: 'choices' },
      h('button', { 'aria-pressed': block.count === undefined ? 'true' : 'false', 'data-action': 'until-run', onclick: () => count(() => null) }, `↻ ${t('studio.task.untilRun', { n: run })}`),
      h('button', { 'aria-pressed': block.count === undefined ? 'false' : 'true', 'data-action': 'counted', onclick: () => count((kept) => kept.count ?? CHECK_COUNT) }, `🏅 ${t('studio.task.counted')}`),
      block.count !== undefined && h('input', { type: 'number', min: '1', max: String(MAX_COUNT), value: String(block.count), 'aria-label': t('studio.task.count'), onchange: (e) => { const typed = Number((e.target as HTMLInputElement).value); count(() => typed); } })) : null,
    step.kind === 'pitfall' && !block.items ? h('label', {}, t('studio.task.mistake'), h('select', { 'aria-label': t('studio.task.mistake'), onchange: (e) => {
      const reason = (e.target as HTMLSelectElement).value as PitfallReason | '';
      const next: Task = { ...block };
      if (reason === '') delete next.reason; else next.reason = reason;
      edit((l) => setBlock(l, at, i, next), { chosen: i });
    } }, h('option', { value: '', selected: block.reason === undefined }, '-'), ...PITFALL_REASONS.map((r) => h('option', { value: r, selected: r === block.reason }, t(`studio.mistake.${r}` as StringKey))))) : null,
  ];
}
