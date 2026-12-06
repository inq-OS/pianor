/**
 * The lessons desk (ft_1_43 rule 3, the maintainer's pick): the teacher edits on a picture of the lesson screen as the student
 * will see it. Blocks come from the rail on the left onto the stage; a click chooses a block, whose tools sit on the right; a
 * teacher-only note never goes on the picture but in a green box beside it; the steps are small cards along the bottom. Every
 * change goes through `edit`, which keeps it (rule 8). The rules of the edits are in `src/core/studio/edit.ts`.
 */
import type { Block, FingerMarkBlock, LessonSource, StepKind } from '../core/lessons/source';
import { MARKS_MODES, STEP_KINDS } from '../core/lessons/source';
import { addBlock, addStep, moveStep, pressFingerKey, removeBlock, removeStep, setBlock, toggleNote } from '../core/studio/edit';
import { FINGER_COLOURS, fingerView } from '../core/layout/fingerMarks';
import { lessonKeyRange, lessonKeys } from '../core/layout/lessonKeys';
import { presetFingers } from '../core/fingering/preset';
import { midiToSpelling, noteName } from '../core/chart/pitch';
import { t, type StringKey } from '../core/text/strings';
import { KEYS, STAFF, STAGE, noteAt, stagedKeys, stagedNotes } from './stage';
import { STEP_SYMBOL } from './view';

type Child = Node | string | null | false;
export type H = <K extends keyof HTMLElementTagNameMap>(tag: K, props?: Record<string, string | boolean | undefined | ((e: Event) => void)>, ...children: Child[]) => HTMLElementTagNameMap[K];

/** The blocks on the rail, in its order; staff marks and free strokes come with ft_1_44's later slices. */
const RAIL: readonly { type: Block['type']; symbol: string }[] = [
  { type: 'say', symbol: '💬' }, { type: 'note', symbol: '📝' }, { type: 'staff', symbol: '𝄞' }, { type: 'keys', symbol: '🎹' }, { type: 'fingers', symbol: '🖐' }, { type: 'sound', symbol: '🔊' }, { type: 'task', symbol: '▶' },
];
type Fingers = Extract<Block, { type: 'fingers' }>;
const fingersOf = (blocks: readonly Block[]): Fingers | undefined => blocks.find((b): b is Fingers => b.type === 'fingers' && !b.teacherOnly);
const blockName = (type: Block['type']) => t(`studio.block.${type}` as StringKey);
const stepName = (kind: StepKind) => t(`studio.step.${kind}` as StringKey);

/** A new block of `type` on a step whose staff holds `notes`; finger marks are filled from the auto-fingering after the chords `before` (ft_1_44 rule 2). */
function emptyBlock(type: Block['type'], notes: readonly number[], before: readonly (readonly FingerMarkBlock[])[]): Block {
  switch (type) {
    case 'fingers': return { type, marks: notes.length ? presetFingers(notes, 'R', before) : [{ midi: 60, finger: 1 }] };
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
  // the finger marks as the student sees them at this step (ft_1_44): every step's marks a chord, those up to here drawn
  const placed = lesson.steps.map((s) => fingersOf(s.blocks));
  const chords = placed.flatMap((f) => (f ? [f.marks] : []));
  const chordsBefore = placed.slice(0, at).flatMap((f) => (f ? [f.marks] : []));
  const focus = placed.slice(0, at + 1).filter((f) => f !== undefined).length;
  const lastFingers = placed.slice(0, at + 1).filter((f) => f !== undefined).at(-1);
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
      edit(addBlock(lesson, at, emptyBlock(type, notesHere, chordsBefore)), { chosen: blocks.length });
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
    if (block.type === 'fingers' && block === fingersOf(blocks)) {
      const g = svg('g', { class: isChosen ? 'blk chosen' : 'blk', 'data-block': i });
      drawFingers(g, (midi, shown, slots) => edit(setBlock(lesson, at, i, { ...block, marks: pressFingerKey(block.marks, midi, shown, slots) }), { chosen: i }));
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

  if (lastFingers && !fingersOf(blocks)) {
    const g = svg('g', { class: 'blk', 'data-fingers-before': 'yes' });
    drawFingers(g, null);
    stage.append(g);
  }

  /**
   * The keyboard with the finger marks of the steps up to this one, laid out as the lesson screen lays them (`lessonKeys`):
   * a disc in the finger's colour with its number, a left hand's a rounded square, older steps fading, ties and rings; a
   * click on a key goes to `press` with the slot its mark is drawn at and the key's count of slots.
   */
  function drawFingers(g: SVGElement, press: ((midi: number, shown: number, slots: number) => void) | null): void {
    const view = fingerView(chords, focus, lastFingers?.mode ?? 'fade');
    const laid = lessonKeys(view, lessonKeyRange(chords), { x: KEYS.x, y: KEYS.y, w: KEYS.w, h: 42 });
    const lit = blocks.find((b): b is Extract<Block, { type: 'keys' }> => b.type === 'keys')?.notes ?? [];
    for (const k of [...laid.keys.filter((k) => !k.black), ...laid.keys.filter((k) => k.black)]) {
      const rect = svg('rect', { x: k.x, y: k.y, width: k.w, height: k.h, fill: lit.includes(k.midi) ? '#e8b848' : k.black ? '#222' : '#fbf6ea', stroke: '#555', 'stroke-width': 0.5, 'data-finger-key': k.midi, class: 'key' });
      if (press) {
        rect.addEventListener('click', () => {
          const mark = view.marks.find((m) => m.midi === k.midi && m.chord === focus);
          press(k.midi, mark?.slot ?? 0, k.black ? 3 : 5);
        });
      }
      g.append(rect);
    }
    for (const tie of laid.ties) {
      g.append(svg('line', { x1: tie.x1, y1: tie.y1, x2: tie.x2, y2: tie.y2, stroke: '#1d1b2a', 'stroke-width': 1.8, opacity: tie.opacity * 0.6, 'pointer-events': 'none' }));
      g.append(svg('line', { x1: tie.x1, y1: tie.y1, x2: tie.x2, y2: tie.y2, stroke: hex(FINGER_COLOURS[tie.finger]!), 'stroke-width': 1.1, opacity: tie.opacity, 'pointer-events': 'none' }));
    }
    for (const m of [...laid.marks].sort((a, b) => a.chord - b.chord)) {
      const attrs = { fill: hex(FINGER_COLOURS[m.finger]!), stroke: '#1d1b2a', 'stroke-width': 0.5, opacity: m.opacity, 'pointer-events': 'none', 'data-mark': `${m.midi}:${m.finger}:${m.chord}` };
      g.append(m.hand === 'L' ? svg('rect', { ...attrs, x: m.x - m.r, y: m.y - m.r, width: 2 * m.r, height: 2 * m.r, rx: m.r / 3 }) : svg('circle', { ...attrs, cx: m.x, cy: m.y, r: m.r }));
      if (m.ring) g.append(svg('circle', { cx: m.x, cy: m.y, r: m.r + 1.2, fill: 'none', stroke: '#1d1b2a', 'stroke-width': 0.5, opacity: m.opacity, 'pointer-events': 'none' }));
      g.append(svg('text', { x: m.x, y: m.y + m.r * 0.45, 'text-anchor': 'middle', class: 'finger', 'font-size': m.r * 1.3, 'pointer-events': 'none' }, String(m.finger)));
      g.append(svg('text', { x: m.x + m.r * 1.1, y: m.y + m.r * 1.1, class: 'fingerStep', 'font-size': m.r * 0.8, 'pointer-events': 'none' }, String(m.chord)));
    }
  }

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
    if (chosen.type === 'fingers') {
      const block = chosen;
      const put = (marks: FingerMarkBlock[]) => edit(setBlock(lesson, at, i, { ...block, marks }), { chosen: i });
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
      tools.push(h('label', {}, `${t('studio.fingers.mode')} `, h('select', { 'aria-label': t('studio.fingers.mode'), onchange: (e) => edit(setBlock(lesson, at, i, { ...block, mode: (e.target as HTMLSelectElement).value as Fingers['mode'] & string }), { chosen: i }) },
        ...MARKS_MODES.map((mode) => h('option', { value: mode, selected: (block.mode ?? 'fade') === mode }, t(`studio.fingers.mode.${mode}`))))));
      // the preset (rule 2): the fingers the auto-fingering gives the staff's notes, after the chords before
      const staffNotes = blocks.find((b): b is Extract<Block, { type: 'staff' }> => b.type === 'staff')?.notes ?? [];
      tools.push(h('button', { 'data-action': 'fingers-preset', disabled: staffNotes.length === 0, title: staffNotes.length === 0 ? t('studio.fingers.preset.none') : t('studio.fingers.preset'), onclick: () => put(presetFingers(staffNotes, block.marks[0]?.hand ?? 'R', chordsBefore)) }, '🖐 ', t('studio.fingers.preset')));
      if (staffNotes.length === 0) tools.push(h('p', { class: 'note' }, t('studio.fingers.preset.none')));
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

/** A colour as CSS hex. */
function hex(colour: number): string {
  return `#${colour.toString(16).padStart(6, '0')}`;
}
