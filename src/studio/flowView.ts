/**
 * The flow of a lesson (ft_1_43 rule 10): its steps as boxes with their pictures, a diamond at the side of each that asks
 * something; a brown or green arrow leads on, a red one from under the diamond to where a wrong answer goes. The red dot is
 * dragged to any step, or the step chosen at the side. A ring of right answers is refused and shown red. The rules are in
 * `src/core/studio/ways.ts`.
 */
import { endlessRing } from '../core/lessons/flow';
import { LESSON_RULES } from '../core/lessons/run';
import type { LessonSource } from '../core/lessons/source';
import { asksOf, neverReached, setWay, waysIn, type Side, type Way } from '../core/studio/ways';
import { t, type StringKey } from '../core/text/strings';
import { h, svg, type Child } from './dom';
import { layoutFlow, STEP, type FlowWay } from './flowLayout';
import type { DeskState } from './tools';
import { STEP_SYMBOL } from './view';

export interface FlowProps {
  lesson: LessonSource;
  /** The step chosen. */
  at: number;
  /** The last way asked, not made: it would have closed a ring. */
  refused: DeskState['refused'] | null;
  edit: (change: (lesson: LessonSource) => LessonSource, then?: Partial<DeskState>) => void;
  choose: (next: Partial<DeskState>) => void;
  /** Whether step `i`'s ways can be changed: not in a player's view, nor a master's step in a version. */
  may: (i: number) => boolean;
  /** The picture of step `i`, as the desk draws it. */
  picture: (i: number) => Element | null;
}

const NAME_CHARS = 22;
/** Farther than this (px) from where the dot was pressed, the press is a drag. */
const DRAG_FROM = 6;
/** `AX-3 provisional:` a long lesson is drawn smaller to stand whole on the desk, to this share at the least; a longer one is moved sideways. */
const SMALLEST = 0.7;
/** A drag this near (px) the edge of the desk moves the flow along. */
const EDGE = 50;

/** What a step goes by: the first words said on it, else its kind. */
export function stepTitle(lesson: LessonSource, i: number): string {
  const step = lesson.steps[i]!, said = step.blocks.find((b) => b.type === 'say' && !b.teacherOnly);
  const text = said?.type === 'say' && said.text !== '…' ? said.text : t(`studio.step.${step.kind}` as StringKey);
  return `${i + 1} ${STEP_SYMBOL[step.kind]} ${text}`;
}
const cut = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 1)}…` : text);

/** A way asked: made on the lesson as kept, or, when it closes a ring, not, with the ring shown. */
function lead({ lesson, edit, choose }: FlowProps, from: number, side: Side, to: number | null): void {
  const { ring } = setWay(lesson, from, side, to);
  if (ring && to !== null) choose({ step: from, chosen: null, refused: { from, to, ring } });
  else edit((kept) => setWay(kept, from, side, to).lesson, { step: from, chosen: null });
}

export function drawFlow(props: FlowProps): HTMLElement {
  const { lesson, at, choose, may, picture, refused } = props;
  const no: Way | null = refused ? { from: refused.from, to: refused.to, side: 'right' } : null;
  const ways = [...waysIn(lesson), ...(no ? [no] : [])], asks = asksOf(lesson), laid = layoutFlow(lesson.steps.length, ways, (i) => asks[i] !== 'nothing');
  const unseen = new Set(neverReached(lesson)), red = new Set(refused?.ring ?? endlessRing(lesson) ?? []);
  const arrow = (id: string, fill: string) => svg('marker', { id, viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto' }, svg('path', { d: 'M0 0 L8 4 L0 8 z', fill }));
  const stage = svg('svg', { class: 'flow', style: `max-width: ${laid.w}px; min-width: ${Math.round(laid.w * SMALLEST)}px`, viewBox: `0 0 ${laid.w} ${laid.h}`, role: 'group', 'aria-label': t('studio.flow') },
    svg('defs', {}, arrow('onArrow', '#683212'), arrow('rightArrow', '#1f7a3a'), arrow('wrongArrow', '#b8302a')));
  // the click that ends a drag is no press on the board
  let dragged = false;

  const drawWay = (way: FlowWay): SVGElement => {
    const isNo = no !== null && way.side === 'right' && way.from === no.from && way.to === no.to;
    const asked = asks[way.from] !== 'nothing' && !isNo, look = isNo ? 'refused' : way.side === 'wrong' ? 'wrong' : asked ? 'right' : 'on';
    const d = `M${way.points.map((p) => `${p.x} ${p.y}`).join(' L')}`, [start, bend] = way.points;
    const label = `${way.side === 'wrong' ? '✗' : '→'} ${stepTitle(lesson, way.from)} → ${stepTitle(lesson, way.to)}`;
    const shape = svg('g', { class: `flowWay ${look}`, 'data-way': `${way.from}${way.side === 'wrong' ? 'x' : '>'}${way.to}` }, svg('title', {}, label), svg('path', { d, class: 'wayInk', 'marker-end': `url(#${isNo ? 'wrong' : look}Arrow)` }));
    if (asked) shape.append(way.points.length === 2 ? svg('text', { x: (start!.x + bend!.x) / 2, y: start!.y - 8, class: look, 'text-anchor': 'middle' }, '✓')
      : svg('text', { x: bend!.x + 8, y: bend!.y + (way.side === 'wrong' ? 4 : 6), class: look }, way.side === 'wrong' ? `✗ ${LESSON_RULES.wrongWays}×` : '✓'));
    return shape;
  };

  const drawBox = (i: number): SVGElement => {
    const { x, y } = laid.boxes[i]!, title = stepTitle(lesson, i), on = i === at;
    const label = unseen.has(i) ? `${title}. ${t('studio.flow.unseen')}` : title;
    const shape = svg('g', { class: `box${on ? ' on' : ''}${red.has(i) ? ' loop' : ''}${unseen.has(i) ? ' unseen' : ''}`, tabindex: 0, role: 'button', 'aria-pressed': String(on), 'aria-label': label, 'data-flow-step': i },
      svg('title', {}, label), svg('rect', { x, y, width: STEP.w, height: STEP.h, rx: 6, class: 'boxBack' }),
      svg('text', { x: x + 10, y: y + 19 }, `${cut(title, NAME_CHARS)}${asks[i] === 'medal' ? ' 🏅' : ''}${unseen.has(i) ? ' 🚫' : ''}`));
    const shown = picture(i);
    if (shown) {
      // the step's name stands in the box's head: the picture is what is under its own (its bar, its name, the steps' numbers)
      for (const head of [...shown.children].slice(0, 3)) head.remove();
      const [, , wide, high] = shown.getAttribute('viewBox')!.split(' ').map(Number);
      shown.setAttribute('viewBox', `8 29 ${wide! - 16} ${high! - 36}`);
      for (const [name, value] of Object.entries({ x: x + 6, y: y + STEP.head, width: STEP.w - 12, height: STEP.h - STEP.head - 6 })) shown.setAttribute(name, String(value));
      // only a picture here: a press on it chooses the step
      shown.setAttribute('class', 'stage small');
      shown.removeAttribute('role');
      shown.setAttribute('aria-hidden', 'true');
      shape.append(shown);
    }
    const pick = () => choose({ step: i, chosen: null });
    shape.addEventListener('click', () => { if (!dragged) pick(); });
    shape.addEventListener('dblclick', () => choose({ step: i, chosen: null, flow: false }));
    shape.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); }
      const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1;
      if (lesson.steps[to]) { e.preventDefault(); choose({ step: to, chosen: null }); }
    });
    if (asks[i] === 'nothing') return shape;
    const cx = x + STEP.w, cy = y + STEP.h / 2, r = STEP.diamond;
    shape.append(svg('path', { d: `M${cx - r} ${cy} L${cx} ${cy - r} L${cx + r} ${cy} L${cx} ${cy + r} z`, class: 'diamond' }), svg('text', { x: cx, y: cy + 5, 'text-anchor': 'middle' }, asks[i] === 'may' ? '?' : '↻'));
    if (asks[i] === 'may' && may(i)) {
      const dot = svg('g', { class: 'dot wrongDot', 'data-dot': i }, svg('title', {}, t('studio.flow.drag')), svg('circle', { cx, cy: cy + r + 5, r: 24, fill: 'transparent' }), svg('circle', { cx, cy: cy + r + 3, r: 9, class: 'dotInk' }), svg('path', { d: `M${cx - 3.5} ${cy + r - 0.5} l7 7 m0 -7 l-7 7`, class: 'dotSign' }));
      dot.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); drag(i, cx, cy + r, e); });
      shape.append(dot);
    }
    return shape;
  };

  /** The red dot held and let go over a step: a wrong answer goes there. The way shows as it would be. */
  const drag = (from: number, x: number, y: number, start: PointerEvent) => {
    dragged = false;
    const line = svg('path', { class: 'dragged', d: `M${x} ${y}` });
    stage.append(line);
    const over = (e: PointerEvent) => {
      const id = document.elementsFromPoint(e.clientX, e.clientY).map((el) => el.closest('[data-flow-step]')?.getAttribute('data-flow-step')).find((held) => held != null);
      return id == null || Number(id) === from ? null : Number(id);
    };
    const move = (e: PointerEvent) => {
      dragged ||= Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > DRAG_FROM;
      if (!dragged) return;
      const desk = wrap.getBoundingClientRect();
      wrap.scrollLeft += e.clientX > desk.right - EDGE ? EDGE / 2 : e.clientX < desk.left + EDGE ? -EDGE / 2 : 0;
      const area = stage.getBoundingClientRect(), unit = laid.w / area.width;
      line.setAttribute('d', `M${x} ${y} L${(e.clientX - area.left) * unit} ${(e.clientY - area.top) * unit}`);
      const to = over(e);
      for (const el of stage.querySelectorAll('[data-flow-step]')) el.classList.toggle('aim', el.getAttribute('data-flow-step') === String(to));
    };
    const end = (e: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      line.remove();
      for (const el of stage.querySelectorAll('.aim')) el.classList.remove('aim');
      const to = e.type === 'pointerup' && dragged ? over(e) : null;
      if (to !== null) lead(props, from, 'wrong', to);
      // the click that ends the drag comes before this, wherever it lands
      setTimeout(() => { dragged = false; });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  stage.append(...lesson.steps.map((_, i) => drawBox(i)), ...laid.ways.map(drawWay));
  const wrap = h('div', { class: 'boardWrap flowWrap', 'data-part': 'flow' }, stage);
  return h('div', { class: 'flowSide' }, wrap,
    ...[...unseen].map((i) => h('p', { class: 'note', 'data-part': 'unseen' }, `🚫 ${cut(stepTitle(lesson, i), 34)}: ${t('studio.flow.unseen')}`)));
}

/** Where the chosen step leads: after a right answer and after a wrong one, each chosen from a list, as the red dot does. */
export function wayTools(props: FlowProps): Child[] {
  const { lesson, at, may, choose, refused } = props;
  const asks = asksOf(lesson)[at]!, ways = waysIn(lesson).filter((w) => w.from === at);
  const list = (side: Side, first: string) => {
    const now = ways.find((w) => w.side === side)?.to, name = t(`studio.flow.${side === 'right' && asks === 'nothing' ? 'then' : side}`);
    const free = side === 'right' ? now === undefined || now === at + 1 : now === undefined;
    return h('label', {}, name, h('select', { 'aria-label': name, disabled: !may(at), onchange: (e) => { const to = (e.target as HTMLSelectElement).value; lead(props, at, side, to === '' ? null : Number(to)); } },
      h('option', { value: '', selected: free }, first),
      ...lesson.steps.flatMap((_, i) => (i === at || (side === 'right' && i === at + 1) ? [] : [h('option', { value: String(i), selected: !free && now === i }, cut(stepTitle(lesson, i), 34))]))));
  };
  const next = lesson.steps[at + 1] ? cut(stepTitle(lesson, at + 1), 34) : t('studio.flow.end');
  return [
    h('h3', {}, cut(stepTitle(lesson, at), 30)),
    h('button', { 'data-action': 'open-step', onclick: () => choose({ flow: false }) }, '✎ ', t('studio.flow.openStep')),
    list('right', next),
    asks === 'may' && list('wrong', `↻ ${t('studio.flow.again')}`),
    asks === 'may' && ways.some((w) => w.side === 'wrong') && h('p', { class: 'note' }, t('studio.flow.most', { n: LESSON_RULES.wrongWays })),
    asks !== 'may' && h('p', { class: 'note' }, t(`studio.flow.${asks}`)),
    !may(at) && h('p', { class: 'note' }, t('studio.flow.master')),
    refused ? h('p', { class: 'trouble', role: 'alert', 'data-part': 'ring' }, t('studio.flow.ring', { from: refused.from + 1, to: refused.to + 1 }))
      : endlessRing(lesson) && h('p', { class: 'trouble', role: 'alert', 'data-part': 'ring' }, t('studio.flow.ringNow')),
  ];
}
