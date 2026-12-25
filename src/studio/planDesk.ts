/**
 * The plans desk (ft_1_43 rule 5): the teacher builds a road for a student from boxes. A press on a thing at the left puts it
 * after the box chosen (or between two, when the way between them is chosen), and chooses it, so a row of presses writes a row of
 * steps; the dot under a box is dragged to another to say that one comes after; what is chosen has its tools at the right,
 * where the same is done by lists. The board lays itself out (`planLayout.ts`); the edits are in `src/core/studio/planBoard.ts`.
 */
import type { Catalog } from '../core/lessons/catalog';
import { areaNameKey } from '../core/lessons/catalog';
import type { LessonSource } from '../core/lessons/source';
import { PLAN_ROUNDS_MAX, PLAN_TITLE_MAX, PLAN_TRAINERS, type Plan, type PlanRefs, type TestSpec } from '../core/plans/plan';
import { ownLessonName, topicName } from '../core/studio/names';
import { addBox, boxOf, hasNext, joinBoxes, moveBox, nameBox, neighbour, partBoxes, planLacks, removeBox, removeUnit, setRounds, setUnit, setWayTest, type Joined, type NewBox, type Place } from '../core/studio/planBoard';
import { t, type StringKey } from '../core/text/strings';
import { nodeName } from '../game/road/nodeName';
import type { GameContext } from '../game/context';
import { h, svg, type Child } from './dom';
import { layoutBoard, nextBox, type BoardBox, type BoardWay } from './planLayout';
import { foundAreas } from './view';

export interface PlanState {
  /** The box chosen, or the way from one box to the next; one of them at most. */
  chosen: string | null;
  way: { from: string; to: string } | null;
  /** Whether what is added after a box with something after it begins a branch, rather than standing in the line. */
  branch: boolean;
  /** The boxes of the loop the last way asked would have closed. */
  loop: readonly string[] | null;
  /** What the teacher looks for at the left, and the lists open there; kept over a redraw. */
  readonly look: { find: string; readonly lists: Set<string> };
}
export const newPlanState = (): PlanState => ({ chosen: null, way: null, branch: false, loop: null, look: { find: '', lists: new Set() } });

/** What a plan can be made of. */
export interface PlanParts {
  readonly shipped: readonly LessonSource[];
  readonly mine: readonly LessonSource[];
  readonly catalog: Catalog;
  readonly tests: readonly TestSpec[];
  /** The prize a new prize box gives. */
  readonly prize: string | undefined;
  /** The piece book, easiest first; null while it is being read. */
  readonly pieces: { readonly list: readonly { readonly id: string; readonly title: string }[]; readonly find: GameContext['pieces']['find'] } | null;
}

export interface PlanDeskProps {
  readonly plan: Plan;
  readonly state: PlanState;
  readonly parts: PlanParts;
  /** Keeps the plan as `change` makes it from the one kept now, and what is chosen then (asked once it is made). */
  edit(change: (plan: Plan) => Plan, then?: Partial<PlanState> | (() => Partial<PlanState>)): void;
  choose(next: Partial<PlanState>): void;
  rename(name: string): void;
  leave(): void;
  openLesson(id: string): void;
}

/** What the plan's boxes must name to be there: the lessons, tests and (once read) pieces the game has. */
export const planRefs = (parts: PlanParts): PlanRefs => ({
  // a lesson of the teacher's makes no recall cards yet, so a review has nothing to ask of it
  cards: new Set(parts.shipped.map((l) => l.id)),
  lessons: new Set([...parts.shipped, ...parts.mine].map((l) => l.id)),
  tests: new Set(parts.tests.map((s) => s.id)),
  ...(parts.pieces ? { pieces: new Set(parts.pieces.list.map((p) => p.id)) } : {}),
});

const SYMBOL: Readonly<Record<string, string>> = { lesson: '🎓', piece: '♪', test: '✓', review: '↻', milestone: '🎁', group: '▭', trainer: '⏱', helper: '✋' };
/** How many found pieces the list shows at once. */
const PIECES_SHOWN = 40;
/** The most characters of a name a box holds. */
const NAME_CHARS = 22;
/** How far the pointer moves before a press on a dot is a drag, in pixels. */
const DRAG_FROM = 6;

const testName = (spec: TestSpec) => t('studio.plan.testOf', { topics: spec.topics.map(topicName).join(', ') });

export function boxName(plan: Plan, id: string, parts: PlanParts): string {
  const node = boxOf(plan, id);
  if (!node) return id;
  if (node.title !== undefined) return node.title;
  if (node.kind === 'group') return t('studio.plan.unitNumber', { n: plan.nodes.filter((n) => n.kind === 'group').indexOf(node) + 1 });
  const spec = node.kind === 'test' ? parts.tests.find((s) => s.id === node.ref) : undefined;
  return spec ? testName(spec) : nodeName(plan, id, { find: (piece) => parts.pieces?.find(piece) }, parts.mine);
}

export function drawPlanDesk(props: PlanDeskProps): HTMLElement {
  const { plan, state, parts } = props;
  const name = (id: string) => boxName(plan, id, parts);
  const place = placeOf(plan, state);
  const lacks = planLacks(plan, planRefs(parts));
  const says = lacks.map(({ id, why }) => t(`studio.plan.lacks.${why}` as StringKey, { name: id === null ? '' : name(id) }));
  return h('div', { class: 'planDesk', 'data-part': 'plan-desk', 'data-plan-open': plan.id },
    h('div', { class: 'deskHead' }, h('button', { onclick: props.leave }, '⇤ ', t('studio.plans')),
      h('input', { class: 'title', type: 'text', maxlength: String(PLAN_TITLE_MAX), value: plan.title ?? '', 'aria-label': t('studio.plan.name'), onchange: (e) => props.rename((e.target as HTMLInputElement).value) }),
      h('p', { class: lacks.length === 0 ? 'note ready' : 'note', role: 'status', 'data-part': 'plan-status' }, lacks.length === 0 ? `✓ ${t('studio.plan.ready')}` : `⚠ ${says[0]!}`)),
    palette(props, place, name),
    h('div', { class: 'boardWrap', 'data-part': 'board' }, plan.nodes.length === 0 ? h('p', { class: 'note empty' }, t('studio.plan.start')) : board(props, name, new Set(lacks.map((l) => l.id)))),
    h('aside', { class: 'side' },
      state.loop && h('p', { class: 'trouble', role: 'alert' }, t('studio.plan.loop', { names: [...new Set(state.loop)].map(name).join(', ') })),
      ...tools(props, name)));
}

const placeOf = (plan: Plan, { chosen, way, branch }: PlanState): Place => {
  if (way && plan.links.some((l) => l.from === way.from && l.to === way.to)) return { between: way };
  return chosen !== null && boxOf(plan, chosen) ? { after: chosen, branch } : null;
};

/** What can be put on the board, with where a press puts it. */
function palette({ plan, state, parts, edit, choose }: PlanDeskProps, place: Place, name: (id: string) => string): HTMLElement {
  const put = (box: NewBox) => {
    let id: string | null = null;
    edit((kept) => { const made = addBox(kept, box, placeOf(kept, state)); id = made.id; return made.plan; }, () => ({ chosen: id, way: null, branch: false }));
  };
  const item = (box: NewBox, label: string) => {
    const there = plan.nodes.some((n) => n.kind === box.kind && n.ref === box.ref && box.ref !== undefined);
    return h('button', { class: 'part', 'data-part-kind': box.kind, 'data-part-ref': box.ref ?? '', onclick: () => put(box) }, `${SYMBOL[box.kind]} ${label}`, there && h('span', { class: 'there' }, ' ✓'));
  };
  const unit = place && 'after' in place && boxOf(plan, place.after)?.kind === 'group';
  const goes = place === null ? t('studio.plan.goesFree') : 'between' in place ? t('studio.plan.goesBetween') : t(unit ? 'studio.plan.goesInto' : 'studio.plan.goesAfter', { name: name(place.after) });
  const lists = h('div', { class: 'parts' });
  const list = (id: string, label: string, items: readonly Child[], open: boolean) => items.length > 0 && h('details', { 'data-list': id, open: open || state.look.lists.has(id), ontoggle: (e) => {
    if (open) return;
    if ((e.target as HTMLDetailsElement).open) state.look.lists.add(id); else state.look.lists.delete(id);
  } }, h('summary', {}, label), ...items);
  /** Only the lists are drawn again as the teacher types, so the box keeps its focus. */
  const drawLists = () => {
    const word = state.look.find.trim().toLowerCase(), finding = word !== '';
    const has = (label: string) => label.toLowerCase().includes(word);
    const areas = foundAreas(parts.shipped.map((l) => ({ id: l.id, topic: l.topic, version: l.version, steps: [] })), parts.catalog, state.look.find, topicName, (area) => t(areaNameKey(area) as StringKey));
    const found = (parts.pieces?.list ?? []).filter((p) => has(p.title));
    lists.replaceChildren(...[
      list('mine', t('studio.mine'), parts.mine.map((l) => ({ l, label: ownLessonName(parts.mine, l.id) })).filter(({ label }) => has(label)).map(({ l, label }) => item({ kind: 'lesson', ref: l.id }, label)), finding),
      ...areas.map((area) => list(area.id, t(areaNameKey(area.id) as StringKey), area.rows.map((r) => item({ kind: 'lesson', ref: r.id }, topicName(r.topic))), finding)),
      list('pieces', t('studio.plan.pieces'), [...found.slice(0, PIECES_SHOWN).map((p) => item({ kind: 'piece', ref: p.id }, p.title)), ...(found.length > PIECES_SHOWN ? [h('p', { class: 'note' }, t('studio.plan.moreFound', { n: found.length - PIECES_SHOWN }))] : [])], finding),
      list('trainers', t('studio.plan.trainers'), PLAN_TRAINERS.map((ref) => ({ ref, label: nodeName({ ...plan, nodes: [{ id: ref, kind: 'trainer', ref, plays: 1 }] }, ref, { find: () => undefined }) })).filter(({ label }) => has(label)).map(({ ref, label }) => item({ kind: 'trainer', ref, plays: 1 }, label)), finding),
      list('tests', t('studio.plan.tests'), parts.tests.filter((s) => has(testName(s))).map((s) => item({ kind: 'test', ref: s.id }, testName(s))), finding),
    ].filter((c) => c !== false));
    if (lists.childElementCount === 0) lists.replaceChildren(h('p', { class: 'note' }, t('studio.findNone')));
  };
  drawLists();
  return h('nav', { class: 'palette card', 'aria-label': t('studio.plan.add') },
    h('p', { class: 'goes', 'data-part': 'goes' }, `＋ ${goes}`),
    hasNext(plan, place) && h('div', { class: 'choices', 'data-part': 'in-line' }, ...([[false, '↓', 'studio.plan.inLine'], [true, '⑂', 'studio.plan.branch']] as const).map(([branch, sign, key]) => h('button', { class: 'part', 'aria-pressed': String(state.branch === branch), onclick: () => choose({ branch }) }, `${sign} ${t(key)}`))),
    h('div', { class: 'choices' }, item({ kind: 'group' }, t('studio.plan.unit')), item({ kind: 'review' }, t('road.review')), item({ kind: 'milestone', ...(parts.prize === undefined ? {} : { prize: parts.prize }) }, t('road.milestone'))),
    h('input', { type: 'search', value: state.look.find, placeholder: `🔍 ${t('studio.plan.find')}`, 'aria-label': t('studio.plan.find'), 'data-action': 'find-part', oninput: (e) => { state.look.find = (e.target as HTMLInputElement).value; drawLists(); } }),
    lists);
}

/** The board itself: units as frames, boxes, and the ways between them. */
function board({ plan, state, choose, edit }: PlanDeskProps, name: (id: string) => string, lacking: ReadonlySet<string | null>): SVGElement {
  const laid = layoutBoard(plan), loop = new Set(state.loop ?? []);
  const stage = svg('svg', { class: 'board', width: laid.w, height: laid.h, viewBox: `0 0 ${laid.w} ${laid.h}`, role: 'group', 'aria-label': t('studio.plan.board') },
    svg('defs', {}, svg('marker', { id: 'arrow', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 8, markerHeight: 8, orient: 'auto' }, svg('path', { d: 'M0 0 L8 4 L0 8 z', fill: '#683212' }))));
  // the click that ends a drag is no press on the board
  let dragged = false;
  stage.addEventListener('click', (e) => { if (e.target === stage && !dragged) choose({ chosen: null, way: null }); dragged = false; });
  const drawBox = (box: BoardBox): SVGElement => {
    const node = boxOf(plan, box.id)!, label = name(box.id), on = state.chosen === box.id;
    const short = label.length > NAME_CHARS ? `${label.slice(0, NAME_CHARS - 1)}…` : label;
    const head = `${SYMBOL[node.kind]} ${short}${node.kind === 'trainer' ? ` ×${node.plays}` : ''}`;
    const shape = svg('g', { class: `box ${node.kind}${box.unit ? ' unit' : ''}${on ? ' on' : ''}${loop.has(box.id) ? ' loop' : ''}`, tabindex: 0, role: 'button', 'aria-pressed': String(on), 'aria-label': label, 'data-box': box.id },
      svg('title', {}, label),
      svg('rect', { x: box.x, y: box.y, width: box.w, height: box.h, rx: 6, class: 'boxBack' }),
      svg('text', { x: box.x + 10, y: box.y + (box.unit ? 18 : box.h / 2 + 5) }, `${head}${lacking.has(box.id) ? ' ⚠' : ''}`));
    shape.addEventListener('click', () => choose({ chosen: box.id, way: null }));
    shape.addEventListener('keydown', (e) => {
      const key = (e).key;
      if (key === 'Enter' || key === ' ') { e.preventDefault(); choose({ chosen: box.id, way: null }); }
      if (key !== 'ArrowUp' && key !== 'ArrowDown' && key !== 'ArrowLeft' && key !== 'ArrowRight') return;
      e.preventDefault();
      const to = nextBox(laid, box.id, key);
      if (to !== null) choose({ chosen: to, way: null });
    });
    const x = box.x + box.w / 2, y = box.y + box.h;
    const dot = svg('g', { class: 'dot', 'data-dot': box.id }, svg('circle', { cx: x, cy: y, r: 14, fill: 'transparent' }), svg('circle', { cx: x, cy: y, r: 5, class: 'dotInk' }));
    dot.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); drag(box.id, x, y, e); });
    dot.addEventListener('click', (e) => { e.stopPropagation(); if (!dragged) choose({ chosen: box.id, way: null }); dragged = false; });
    shape.append(dot);
    return shape;
  };
  /** The dot under a box, held and let go over another: that one comes after. The way shows as it would be; a loop is refused where it is let go. */
  const drag = (from: string, x: number, y: number, start: PointerEvent) => {
    dragged = false;
    const line = svg('path', { class: 'dragged', d: `M${x} ${y}` });
    stage.append(line);
    const over = (e: PointerEvent) => document.elementsFromPoint(e.clientX, e.clientY).map((el) => el.closest('[data-box]')?.getAttribute('data-box')).find((id) => id && id !== from) ?? null;
    const move = (e: PointerEvent) => {
      dragged ||= Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > DRAG_FROM;
      if (!dragged) return;
      const area = stage.getBoundingClientRect();
      line.setAttribute('d', `M${x} ${y} L${e.clientX - area.left} ${e.clientY - area.top}`);
      const to = over(e);
      for (const el of stage.querySelectorAll('[data-box]')) el.classList.toggle('aim', el.getAttribute('data-box') === to);
      line.classList.toggle('refused', to !== null && joinBoxes(plan, from, to).loop !== null);
    };
    const end = (e: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      line.remove();
      for (const el of stage.querySelectorAll('.aim')) el.classList.remove('aim');
      const to = e.type === 'pointerup' && dragged ? over(e) : null;
      if (to !== null) join({ choose, edit, plan }, (p) => joinBoxes(p, from, to), to);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };
  const drawWay = ({ link, points }: BoardWay): SVGElement => {
    const d = `M${points.map((p) => `${p.x} ${p.y}`).join(' L')}`, on = state.way?.from === link.from && state.way.to === link.to;
    const label = `${name(link.from)} → ${name(link.to)}`, middle = points[Math.floor(points.length / 2)]!, before = points[Math.floor(points.length / 2) - 1]!;
    const shape = svg('g', { class: `way${on ? ' on' : ''}${link.kind === 'suggests' ? ' soft' : ''}`, tabindex: 0, role: 'button', 'aria-pressed': String(on), 'aria-label': label, 'data-way': `${link.from}>${link.to}` },
      svg('title', {}, label), svg('path', { d, class: 'wayInk', 'marker-end': 'url(#arrow)' }), svg('path', { d, class: 'wayHit' }));
    if (link.test !== undefined) shape.append(svg('text', { x: (middle.x + before.x) / 2 + 14, y: (middle.y + before.y) / 2 + 5, class: 'wayTest' }, '✓'));
    // the plus on a way says that something can be put there
    const x = (middle.x + before.x) / 2, y = (middle.y + before.y) / 2;
    shape.append(svg('circle', { cx: x, cy: y, r: 8, class: 'plus' }), svg('text', { x, y: y + 5, class: 'plusSign', 'text-anchor': 'middle' }, '+'));
    const pick = () => choose({ chosen: null, way: { from: link.from, to: link.to } });
    shape.addEventListener('click', pick);
    shape.addEventListener('keydown', (e) => { if ((e).key === 'Enter' || (e).key === ' ') { e.preventDefault(); pick(); } });
    return shape;
  };
  stage.append(...laid.boxes.filter((b) => b.unit).map(drawBox), ...laid.ways.map(drawWay), ...laid.boxes.filter((b) => !b.unit).map(drawBox));
  return stage;
}

/** A way or a unit asked: kept, or, when it closes a loop, not, with the loop shown. */
function join({ plan, choose, edit }: Pick<PlanDeskProps, 'plan' | 'choose' | 'edit'>, make: (plan: Plan) => Joined, chosen: string): void {
  const { loop } = make(plan);
  if (loop) choose({ chosen, way: null, loop });
  else edit((kept) => make(kept).plan, { chosen, way: null });
}

/** The tools of the chosen box or way; with neither, what to do. */
function tools(props: PlanDeskProps, name: (id: string) => string): Child[] {
  const { plan, state, parts, edit, openLesson } = props;
  const { way } = state, node = state.chosen === null ? undefined : boxOf(plan, state.chosen);
  const link = way && plan.links.find((l) => l.from === way.from && l.to === way.to);
  if (link) {
    return [h('div', { class: 'card tools', 'data-part': 'way-tools' }, h('h3', {}, t('studio.plan.way')), h('p', {}, `${name(link.from)} → ${name(link.to)}`),
      h('label', {}, t('studio.plan.wayTest'), h('select', { 'aria-label': t('studio.plan.wayTest'), onchange: (e) => { const test = (e.target as HTMLSelectElement).value || null; edit((p) => setWayTest(p, link.from, link.to, test)); } },
        h('option', { value: '' }, t('studio.plan.wayTest.none')), ...parts.tests.map((s) => h('option', { value: s.id, selected: s.id === link.test }, testName(s))))),
      h('button', { class: 'danger', 'data-key': 'Delete', 'data-action': 'part-way', title: t('studio.undoBrings'), onclick: () => edit((p) => partBoxes(p, link.from, link.to), { chosen: link.to, way: null }) }, '🗑 ', t('studio.plan.partWay')))];
  }
  if (!node) {
    if (plan.nodes.length === 0) return [];
    const hint = (sign: string, key: StringKey) => h('p', { class: 'hint' }, h('span', { class: 'sign', 'aria-hidden': 'true' }, sign), t(key));
    return [h('div', { class: 'card tools', 'data-part': 'plan-hints' }, hint('▭', 'studio.plan.hintBox'), hint('⊕', 'studio.plan.hintWay'), hint('○', 'studio.plan.hintDot'))];
  }
  const { id } = node, before = plan.links.filter((l) => l.to === id), units = plan.nodes.filter((n) => n.kind === 'group' && n.id !== id);
  const others = plan.nodes.filter((n) => n.id !== id && !before.some((l) => l.from === n.id));
  const holds = plan.nodes.filter((n) => n.group === id).length;
  const own = node.kind === 'lesson' && parts.mine.some((l) => l.id === node.ref);
  return [h('div', { class: 'card tools', 'data-part': 'box-tools' },
    h('h3', {}, `${SYMBOL[node.kind]} ${name(id)}`),
    h('div', { class: 'choices' }, ...([['earlier', '↑', 'studio.earlier'], ['later', '↓', 'studio.later']] as const).map(([to, sign, key]) => h('button', { 'data-action': `move-${to}`, disabled: neighbour(plan, id, to) === null, onclick: () => join(props, (p) => moveBox(p, id, to), id) }, `${sign} ${t(key)}`))),
    own && h('button', { onclick: () => openLesson(node.ref!) }, '✎ ', t('studio.plan.open')),
    h('label', {}, t('studio.plan.boxName'), h('input', { type: 'text', maxlength: String(PLAN_TITLE_MAX), value: node.title ?? '', placeholder: name(id), 'aria-label': t('studio.plan.boxName'), onchange: (e) => { const typed = (e.target as HTMLInputElement).value; edit((p) => nameBox(p, id, typed)); } })),
    node.kind === 'trainer' && h('label', {}, t('studio.plan.rounds'), h('input', { type: 'number', min: '1', max: String(PLAN_ROUNDS_MAX), value: String(node.plays ?? 1), 'aria-label': t('studio.plan.rounds'), onchange: (e) => { const rounds = Number((e.target as HTMLInputElement).value); edit((p) => setRounds(p, id, rounds)); } })),
    h('span', {}, t('studio.plan.after')),
    before.length === 0 && h('p', { class: 'note' }, t('studio.plan.afterNone')),
    ...before.map((l) => h('div', { class: 'hiddenRow', 'data-after': l.from }, h('span', {}, name(l.from)), h('button', { title: t('studio.plan.part', { name: name(l.from) }), 'aria-label': t('studio.plan.part', { name: name(l.from) }), onclick: () => edit((p) => partBoxes(p, l.from, id)) }, '✕'))),
    others.length > 0 && h('select', { 'aria-label': t('studio.plan.after'), onchange: (e) => { const from = (e.target as HTMLSelectElement).value; if (from) join(props, (p) => joinBoxes(p, from, id), id); } },
      h('option', { value: '' }, `＋ ${t('studio.plan.afterAdd')}`), ...others.map((n) => h('option', { value: n.id }, name(n.id)))),
    node.kind !== 'group' && units.length > 0 && h('label', {}, t('studio.plan.inUnit'), h('select', { 'aria-label': t('studio.plan.inUnit'), onchange: (e) => { const unit = (e.target as HTMLSelectElement).value || null; edit((p) => setUnit(p, id, unit)); } },
      h('option', { value: '' }, t('studio.plan.noUnit')), ...units.map((u) => h('option', { value: u.id, selected: u.id === node.group }, name(u.id))))),
    h('button', { class: 'danger', 'data-key': 'Delete', 'data-action': 'remove-box', title: t('studio.undoBrings'), onclick: () => edit((p) => removeBox(p, id), { chosen: before[0]?.from ?? null }) }, '🗑 ', t(holds > 0 ? 'studio.plan.removeFrame' : 'studio.plan.removeBox')),
    holds > 0 && h('button', { class: 'danger', 'data-action': 'remove-unit', title: t('studio.undoBrings'), onclick: () => edit((p) => removeUnit(p, id), { chosen: before[0]?.from ?? null }) }, '🗑 ', t('studio.plan.removeUnit', { n: holds })))];
}

