/**
 * The lessons desk (ft_1_43 rule 3, the maintainer's pick): the teacher edits on a picture of the lesson screen as the student
 * will see it. Blocks come from the rail on the left onto the stage; a click chooses a block, whose tools sit on the right; a
 * teacher-only note never goes on the picture but in a green box beside it; the steps are small cards along the bottom. Every
 * change goes through `edit`, which keeps it (rule 8). The rules of the edits are in `src/core/studio/edit.ts`.
 */
import type { Block, LessonSource, StepKind } from '../core/lessons/source';
import { STEP_KINDS } from '../core/lessons/source';
import { addBlock, addStep, moveStep, removeBlock, removeStep, setBlock, toggleNote } from '../core/studio/edit';
import { t, type StringKey } from '../core/text/strings';
import { KEYS, STAFF, STAGE, noteAt, stagedKeys, stagedNotes } from './stage';
import { STEP_SYMBOL } from './view';

type Child = Node | string | null | false;
export type H = <K extends keyof HTMLElementTagNameMap>(tag: K, props?: Record<string, string | boolean | undefined | ((e: Event) => void)>, ...children: Child[]) => HTMLElementTagNameMap[K];

/** The blocks on the rail, in its order; `marks` come with ft_1_44. */
const RAIL: readonly { type: Block['type']; symbol: string }[] = [
  { type: 'say', symbol: '💬' }, { type: 'note', symbol: '📝' }, { type: 'staff', symbol: '𝄞' }, { type: 'keys', symbol: '🎹' }, { type: 'sound', symbol: '🔊' }, { type: 'task', symbol: '▶' },
];
const blockName = (type: Block['type']) => t(`studio.block.${type}` as StringKey);
const stepName = (kind: StepKind) => t(`studio.step.${kind}` as StringKey);

function emptyBlock(type: Block['type'], notes: readonly number[]): Block {
  switch (type) {
    case 'say': return { type, text: '…' };
    case 'note': return { type, text: '…', teacherOnly: true };
    case 'staff': return { type, notes: notes.length ? [...notes] : [60], marks: [] };
    case 'keys': return { type, notes: notes.length ? [...notes] : [60] };
    case 'sound': return { type, notes: notes.length ? [...notes] : [60], shown: false };
    case 'task': return { type };
  }
}

export interface DeskState { step: number; chosen: number | null }

const SVG = 'http://www.w3.org/2000/svg';
/** Where the band of teacher cards starts on the stage (under the keyboard), and the height of one card's row. */
const CARD_BAND = 168;
const CARD_ROW = 18;
/** The most characters a card shows on the picture; the whole text is in its tools. */
const CARD_CHARS = 44;
const OUTLINE = '#7a1fa2';
/** A dashed outline and a ✎ tag round the chosen block on the picture. */
function chosenOutline(x: number, y: number, w: number, hgt: number): SVGElement {
  return svg('g', { class: 'chosenMark', 'data-chosen': 'yes' },
    svg('rect', { x, y, width: w, height: hgt, fill: 'none', stroke: OUTLINE, 'stroke-dasharray': '3 2', 'pointer-events': 'none' }),
    svg('rect', { x: x + w - 12, y: y - 6, width: 12, height: 10, rx: 2, fill: OUTLINE, 'pointer-events': 'none' }),
    svg('text', { x: x + w - 6, y: y + 2, 'text-anchor': 'middle', class: 'chosenTag', 'pointer-events': 'none' }, '✎'));
}
function svg(tag: string, attrs: Record<string, string | number>, ...children: (SVGElement | string)[]): SVGElement {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  for (const c of children) node.append(c);
  return node;
}

/**
 * The desk for `lesson` at `state`; `edit` keeps a changed lesson, `choose` moves to another step or block, `leave` goes back,
 * `play` plays the lesson from a step in the lesson screen.
 */
export function drawDesk(h: H, lesson: LessonSource, state: DeskState, edit: (next: LessonSource, then?: Partial<DeskState>) => void, choose: (next: Partial<DeskState>) => void, leave: () => void, name: string, play: (step: number) => void): HTMLElement {
  const step = lesson.steps[state.step] ?? lesson.steps[0]!;
  const at = lesson.steps.indexOf(step);
  const blocks = step.blocks;
  const notesHere = blocks.find((b): b is Extract<Block, { type: 'staff' }> => b.type === 'staff')?.notes ?? [];
  const chosen = state.chosen === null ? null : blocks[state.chosen] ?? null;
  // the teacher's cards have a band of their own under the keyboard, so they never cover the staff or the keys
  const cards = blocks.filter((b) => b.type === 'say').length;
  const height = CARD_BAND + CARD_ROW * Math.max(1, cards) + 6;

  // the rail: a block of each kind; a staff or keys block a step holds already is chosen instead of doubled
  const rail = h('nav', { class: 'rail', 'aria-label': t('studio.blocks') }, ...RAIL.map(({ type, symbol }) => h('button', {
    class: 'railItem', title: blockName(type), 'data-block-type': type,
    onclick: () => {
      const held = blocks.findIndex((b) => b.type === type);
      if (held >= 0 && type !== 'say' && type !== 'note') return choose({ chosen: held });
      edit(addBlock(lesson, at, emptyBlock(type, notesHere)), { chosen: blocks.length });
    },
  }, h('span', { class: 'sym' }, symbol), blockName(type))));

  // the stage: the lesson screen as the student sees this step (the teacher's note is never on it)
  const stage = svg('svg', { viewBox: `0 0 ${STAGE.width} ${height}`, class: 'stage', role: 'img', 'aria-label': t('studio.stage') });
  stage.append(svg('rect', { x: 0, y: 0, width: STAGE.width, height: 24, fill: '#4a3020' }));
  stage.append(svg('text', { x: STAGE.width / 2, y: 16, 'text-anchor': 'middle', class: 'stageTitle' }, `${STEP_SYMBOL[step.kind]} ${stepName(step.kind)}`));
  stage.append(svg('text', { x: STAGE.width - 8, y: 16, 'text-anchor': 'end', class: 'stageSteps' }, lesson.steps.map((_, i) => String(i + 1)).join(' ')));
  stage.append(svg('rect', { x: 8, y: 30, width: STAGE.width - 16, height: height - 38, rx: 3, fill: '#f3e2b8', stroke: '#c9a46a' }));
  let says = 0;
  blocks.forEach((block, i) => {
    const isChosen = state.chosen === i;
    if (block.type === 'staff') {
      const g = svg('g', { class: isChosen ? 'blk chosen' : 'blk', 'data-block': i });
      for (let l = 0; l < 5; l++) g.append(svg('line', { x1: STAFF.left, x2: STAFF.right, y1: STAFF.top + l * STAFF.gap, y2: STAFF.top + l * STAFF.gap, stroke: '#1d1b2a', 'stroke-width': 0.8 }));
      g.append(svg('text', { x: STAFF.left + 2, y: STAFF.top + 4 * STAFF.gap + 6, class: 'clef' }, '𝄞'));
      for (const n of stagedNotes(block.notes)) {
        for (const y of n.ledgers) g.append(svg('line', { x1: n.x - 7, x2: n.x + 7, y1: y, y2: y, stroke: '#1d1b2a', 'stroke-width': 0.8 }));
        if (n.sharp) g.append(svg('text', { x: n.x - 13, y: n.y + 3, class: 'acc' }, '♯'));
        g.append(svg('ellipse', { cx: n.x, cy: n.y, rx: 4.6, ry: 3.4, fill: '#1d1b2a', 'data-note': n.midi }));
      }
      // the staff takes clicks: a natural note at the line or space, a second click on it takes it off
      const hit = svg('rect', { x: STAFF.left, y: STAFF.top - 3 * STAFF.gap, width: STAFF.right - STAFF.left, height: 10 * STAFF.gap, fill: 'transparent', class: 'hit', 'data-hit': 'staff' });
      hit.addEventListener('click', (e) => {
        const box = stage.getBoundingClientRect();
        const y = ((e as MouseEvent).clientY - box.top) * (height / box.height);
        const notes = toggleNote(block.notes, noteAt(y));
        if (notes.length === 0) return;
        edit(setBlock(lesson, at, i, { ...block, notes }), { chosen: i });
      });
      g.append(hit);
      if (isChosen) g.append(chosenOutline(STAFF.left - 4, STAFF.top - 18, STAFF.right - STAFF.left + 8, 4 * STAFF.gap + 34));
      stage.append(g);
    }
    if (block.type === 'keys' || (block.type === 'sound' && block.shown)) {
      const g = svg('g', { class: isChosen ? 'blk chosen' : 'blk', 'data-block': i });
      const keys = stagedKeys(block.notes);
      for (const k of [...keys.filter((k) => !k.black), ...keys.filter((k) => k.black)]) {
        const rect = svg('rect', { x: k.x, y: KEYS.y, width: k.w, height: k.black ? 26 : 42, fill: k.lit ? '#e8b848' : k.black ? '#222' : '#fbf6ea', stroke: '#555', 'stroke-width': 0.5, 'data-key': k.midi, class: 'key' });
        rect.addEventListener('click', () => {
          const notes = toggleNote(block.notes, k.midi);
          if (notes.length > 0) edit(setBlock(lesson, at, i, { ...block, notes }), { chosen: i });
        });
        g.append(rect);
      }
      if (isChosen) g.append(chosenOutline(KEYS.x - 3, KEYS.y - 3, KEYS.w + 6, 48));
      stage.append(g);
    }
    if (block.type === 'say') {
      const g = svg('g', { class: isChosen ? 'blk chosen' : 'blk', 'data-block': i });
      const y = CARD_BAND + CARD_ROW * says++;
      g.append(svg('rect', { x: 60, y, width: 200, height: 16, rx: 2, fill: '#fffaf0', stroke: '#683212' }));
      g.append(svg('text', { x: 66, y: y + 11, class: 'card' }, `🎓 ${block.text.length > CARD_CHARS ? `${block.text.slice(0, CARD_CHARS - 1)}…` : block.text}`));
      if (isChosen) g.append(chosenOutline(58, y - 2, 204, 20));
      g.addEventListener('click', () => choose({ chosen: i }));
      stage.append(g);
    }
  });

  // the chosen block's tools, the step's kind, and the teacher's own notes beside the stage
  const tools: Child[] = [];
  if (chosen && state.chosen !== null) {
    const i = state.chosen;
    tools.push(h('h3', {}, `${RAIL.find((r) => r.type === chosen.type)!.symbol} ${blockName(chosen.type)}`));
    if (chosen.type === 'say') tools.push(h('textarea', { 'aria-label': blockName('say'), onchange: (e) => edit(setBlock(lesson, at, i, { ...chosen, text: (e.target as HTMLTextAreaElement).value.trim() || '…' }), { chosen: i }) }, chosen.text));
    if (chosen.type === 'staff' || chosen.type === 'keys' || chosen.type === 'sound') {
      tools.push(h('p', { class: 'note' }, t(chosen.type === 'staff' ? 'studio.staff.help' : 'studio.keys.help')));
      tools.push(h('button', { disabled: chosen.notes.length <= 1, onclick: () => edit(setBlock(lesson, at, i, { ...chosen, notes: chosen.notes.slice(0, -1) }), { chosen: i }) }, '⌫ ', t('studio.lastNote')));
    }
    if (chosen.type === 'sound') tools.push(h('button', { 'aria-pressed': chosen.shown ? 'true' : 'false', onclick: () => edit(setBlock(lesson, at, i, { ...chosen, shown: !chosen.shown }), { chosen: i }) }, chosen.shown ? '👁 ' : '🙈 ', t(chosen.shown ? 'studio.sound.shown' : 'studio.sound.hidden')));
    tools.push(h('button', { class: 'danger', title: t('studio.undoBrings'), onclick: () => edit(removeBlock(lesson, at, i), { chosen: null }) }, '🗑 ', t('studio.removeBlock')));
  } else tools.push(h('p', { class: 'note' }, t('studio.chooseBlock')));
  const notes = blocks.flatMap((b, i) => (b.type === 'note' ? [[b, i] as const] : []));
  const side = h('aside', { class: 'side' },
    h('div', { class: 'card tools', 'data-part': 'tools' }, ...tools),
    h('div', { class: 'card teacherOnly', 'data-part': 'teacher-notes' },
      h('h3', {}, '📝 ', t('studio.teacherOnly')),
      ...notes.map(([b, i]) => h('textarea', { 'aria-label': t('studio.teacherOnly'), 'data-block': String(i), onchange: (e) => edit(setBlock(lesson, at, i, { ...b, text: (e.target as HTMLTextAreaElement).value.trim() || '…' }), { chosen: null }) }, b.text)),
      notes.length === 0 && h('p', { class: 'note' }, t('studio.noTeacherNote'))),
  );

  // the steps along the foot: choose one, move it, add one after it, take it out
  const strip = h('div', { class: 'strip', 'data-part': 'steps' },
    ...lesson.steps.map((s, i) => h('button', { class: i === at ? 'stepCard on' : 'stepCard', 'data-step': String(i), onclick: () => choose({ step: i, chosen: null }) },
      h('span', { class: 'num' }, String(i + 1)), ` ${STEP_SYMBOL[s.kind]} ${stepName(s.kind)}`, h('span', { class: 'count', title: t('studio.blockCount', { n: s.blocks.length }) }, ` ▦ ${s.blocks.length}`))),
    h('span', { class: 'stepTools' },
      h('button', { title: t('studio.stepEarlier'), 'aria-label': t('studio.stepEarlier'), disabled: at === 0, onclick: () => edit(moveStep(lesson, at, -1), { step: at - 1, chosen: null }) }, '◂ ', t('studio.earlier')),
      h('button', { title: t('studio.stepLater'), 'aria-label': t('studio.stepLater'), disabled: at === lesson.steps.length - 1, onclick: () => edit(moveStep(lesson, at, 1), { step: at + 1, chosen: null }) }, t('studio.later'), ' ▸'),
      h('select', { 'aria-label': t('studio.addStep'), onchange: (e) => {
        const kind = (e.target as HTMLSelectElement).value as StepKind;
        if (kind) edit(addStep(lesson, at, kind), { step: at + 1, chosen: null });
      } }, h('option', { value: '' }, `＋ ${t('studio.addStep')}`), ...STEP_KINDS.map((k) => h('option', { value: k }, `${STEP_SYMBOL[k]} ${stepName(k)}`))),
      h('button', { title: t('studio.removeStep.undo'), 'aria-label': t('studio.removeStep'), disabled: lesson.steps.length <= 1, onclick: () => edit(removeStep(lesson, at), { step: Math.max(0, at - 1), chosen: null }) }, '🗑')),
  );

  return h('div', { class: 'desk', 'data-part': 'desk', 'data-lesson-open': lesson.id },
    h('div', { class: 'deskHead' }, h('button', { onclick: leave }, '⇤ ', t('studio.mine')), h('h2', {}, name),
      h('button', { class: 'main', 'data-action': 'play-step', title: t('studio.playStep.help', { n: at + 1 }), onclick: () => play(at) }, '▶ ', t('studio.playStep'))),
    rail, h('div', { class: 'stageWrap' }, stage), side, strip);
}
