/**
 * What lies over a step's picture on the lessons desk, as the lesson screen draws it (core_17 rule 11): the dark round what the
 * step's spotlight lights, and what the teacher's pen drew in live mode and kept (ft_1_43 rule 7). While the light is chosen a
 * press on the staff or the keys says what it lights.
 */
import { placeStroke, type DrawnOn } from '../core/layout/keptDrawing';
import { keysSpot, pressSpan, staffSpot } from '../core/layout/lessonSpot';
import type { Rect } from '../core/layout/rect';
import { lightIn } from '../core/layout/spotlight';
import type { StaffLayout } from '../core/layout/staff';
import { earAt } from '../core/lessons/keyboard';
import type { Block, LessonSource } from '../core/lessons/source';
import { setBlock } from '../core/studio/edit';
import { spotOn, type Spotlight } from '../core/studio/spotEdit';
import { t } from '../core/text/strings';
import { PEN_COLOURS, penPath } from '../game/ui/penStroke';
import { h, hex, svg, type Child } from './dom';
import { KEYS, PAPER, PAPER_SCALE, STAGE, stagedKeys, stagedStaff, type StagedKey } from './stage';
import { chosenOutline } from './staffSvg';
import type { Desk, DeskState } from './tools';

/** A key of the picture, where it is drawn. */
export type KeyBox = Rect & { midi: number; black: boolean };
export type KeptDrawing = Extract<Block, { type: 'drawing' }>;

/** The step's paper: what the light darkens, between the step's name and the teacher's cards. */
const PAGE: Rect = { x: 8, y: 30, w: STAGE.width - 16, h: 136 };
/** Where the lesson screen's ear stands on the picture, left of the cards under the keyboard, and how far down the dark then goes. */
const EAR: Rect = { x: 14, y: 168, w: 20, h: 15 }, EAR_FOOT = 186;
/** How dark it is round the light, as in the lesson screen; while the light is chosen its notes and keys can still be read. */
const DARK = 0.55, DARK_CHOSEN = 0.3;

export const keyBoxes = (keys: readonly StagedKey[]): KeyBox[] => keys.map(({ midi, x, w, black }) => ({ midi, x, w, black, y: KEYS.y, h: black ? 26 : 42 }));

/** The note of the staff nearest a press at `x`, `y` of the layout. */
function nearestNote(layout: StaffLayout, count: number, x: number, y: number): number {
  const away = (n: StaffLayout['notes'][number]) => Math.hypot(n.x - x, (n.y - y) / 2);
  return layout.notes.filter((n) => n.index < count).reduce((best, n) => (away(n) < away(best) ? n : best)).index;
}

export interface OverPicture {
  lesson: LessonSource;
  at: number;
  chosen: number | null;
  /** The keyboard as it is drawn; null where the step shows none. */
  keys: readonly KeyBox[] | null;
  reminders: boolean;
  edit: Desk['edit'];
  choose: (next: Partial<DeskState>) => void;
}

/** The keyboard a light on the keys brings with it, as in the lesson screen, where nothing else on the step shows one. */
export function spotKeys(blocks: readonly Block[]): StagedKey[] | null {
  const spot = blocks.find((b): b is Spotlight => b.type === 'spotlight');
  return spot?.on === 'keys' ? stagedKeys(spot.span ?? []).map((k) => ({ ...k, lit: false })) : null;
}

/** The drawings and the light over the picture, in the order they lie. */
export function drawOver({ lesson, at, chosen, keys, reminders, edit, choose }: OverPicture): SVGElement[] {
  const { blocks } = lesson.steps[at]!, staff = blocks.find((b) => b.type === 'staff');
  const spotAt = blocks.findIndex((b) => b.type === 'spotlight'), spot = blocks[spotAt] as Spotlight | undefined;
  if (!spot && !blocks.some((b) => b.type === 'drawing')) return [];
  const layout = staff ? stagedStaff(staff, reminders) : null, k = 1 / PAPER_SCALE;
  const on: DrawnOn = { staff: layout ? { layout, page: 0, x: PAPER.x, y: PAPER.y, k, struck: staff!.notes.length } : null, keys, page: PAGE };
  const over = spot ? [drawLight(spot, chosen === spotAt)] : [];
  blocks.forEach((block, i) => { if (block.type === 'drawing') over.push(drawStrokes(block, i)); });
  if (spot && chosen === spotAt) over.push(...sheets(spot));
  return over;

  function drawLight(light: Spotlight, isChosen: boolean): SVGElement {
    const g = svg('g', { 'pointer-events': 'none', 'data-part': 'spotlight' }), box = boxOf(light);
    if (!box) return g;
    if (light.on === 'ear') g.append(svg('rect', { x: EAR.x, y: EAR.y, width: EAR.w, height: EAR.h, rx: 2, fill: '#fffaf0', stroke: '#683212' }), svg('text', { x: EAR.x + EAR.w / 2, y: EAR.y + 11, 'text-anchor': 'middle', class: 'card' }, '👂'));
    const { light: lit, shades } = lightIn(light.on === 'ear' ? { ...PAGE, h: EAR_FOOT - PAGE.y } : PAGE, box);
    for (const { x, y, w, h: high } of shades) g.append(svg('rect', { x, y, width: w, height: high, fill: '#000', opacity: isChosen ? DARK_CHOSEN : DARK }));
    g.append(svg('rect', { x: lit.x, y: lit.y, width: lit.w, height: lit.h, fill: 'none', stroke: '#f2b632', 'stroke-width': 1.5, 'data-part': 'light' }));
    return g;
  }

  function boxOf(light: Spotlight): Rect | null {
    if (light.on === 'ear') return earAt(lesson, at) ? EAR : null;
    if (light.on === 'keys') return keys && keysSpot(keys, light.span);
    const box = layout && staffSpot(layout, light.span);
    return box && { x: PAPER.x + box.x * k, y: PAPER.y + box.y * k, w: box.w * k, h: box.h * k };
  }

  function drawStrokes(block: KeptDrawing, i: number): SVGElement {
    const g = svg('g', { class: chosen === i ? 'blk chosen' : 'blk', 'data-block': i, 'data-part': 'kept-drawing' });
    const placed = block.strokes.flatMap((s) => { const points = placeStroke(s, on); return points ? [{ ink: s.ink, points }] : []; });
    for (const { ink, points } of placed) g.append(svg('path', { d: penPath(points, STAGE.width), fill: hex(PEN_COLOURS[ink]), 'data-kept': ink }));
    const all = placed.flatMap((s) => s.points), [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
    if (chosen === i && all.length > 0) g.append(chosenOutline(Math.min(...xs) - 3, Math.min(...ys) - 3, Math.max(...xs) - Math.min(...xs) + 6, Math.max(...ys) - Math.min(...ys) + 6));
    g.addEventListener('click', () => choose({ chosen: i }));
    return g;
  }

  /** Clear sheets over the staff and the keys: a press on one lights that note or key, and widens the light to it. */
  function sheets(light: Spotlight): SVGElement[] {
    const press = (to: Spotlight['on'], place: number) => edit((l) => {
      const kept = l.steps[at]?.blocks[spotAt];
      return kept?.type === 'spotlight' ? setBlock(l, at, spotAt, { ...kept, on: to, span: pressSpan(kept.on === to ? kept.span : undefined, place) }) : l;
    }, { chosen: spotAt });
    const made: SVGElement[] = [];
    if (layout && staff) {
      const sheet = svg('rect', { x: PAPER.x, y: PAPER.y, width: PAPER.w, height: PAPER.h, fill: 'transparent', class: 'hit', 'data-hit': 'spot-staff' });
      sheet.addEventListener('click', (e) => {
        const box = sheet.getBoundingClientRect(), unit = (PAPER.w * PAPER_SCALE) / box.width;
        press('staff', nearestNote(layout, staff.notes.length, (e.clientX - box.left) * unit, (e.clientY - box.top) * unit));
      });
      made.push(sheet);
    }
    for (const key of [...(keys ?? []).filter((one) => !one.black), ...(keys ?? []).filter((one) => one.black)]) {
      const sheet = svg('rect', { x: key.x, y: key.y, width: key.w, height: key.h, fill: 'transparent', class: 'key', 'data-spot-key': key.midi });
      sheet.addEventListener('click', () => press('keys', key.midi));
      made.push(sheet);
    }
    const box = boxOf(light);
    if (box) made.push(chosenOutline(box.x - 2, box.y - 2, box.w + 4, box.h + 4));
    return made;
  }
}

/** What the light is on: the staff or the keys, all of it or the notes pressed on the picture; or the ear. */
export function spotTools({ lesson, at, edit }: Desk, spot: Spotlight, i: number): Child[] {
  const put = (change: (kept: Spotlight) => Spotlight) => edit((l) => {
    const kept = l.steps[at]?.blocks[i];
    return kept?.type === 'spotlight' ? setBlock(l, at, i, change(kept)) : l;
  }, { chosen: i });
  const there = { staff: lesson.steps[at]!.blocks.some((b) => b.type === 'staff'), keys: true, ear: earAt(lesson, at) };
  return [
    h('div', { class: 'choices' }, ...(['staff', 'keys', 'ear'] as const).map((on) => h('button', { 'aria-pressed': String(spot.on === on), 'data-spot-on': on, disabled: !there[on], onclick: () => put((kept) => (kept.on === on ? kept : spotOn(kept, on))) }, on === 'ear' ? `👂 ${t('ear.playAgain')}` : t(`studio.block.${on}`)))),
    spot.on !== 'keys' && !there[spot.on] && h('p', { class: 'note', role: 'status' }, `⚠ ${t(spot.on === 'ear' ? 'studio.spot.noEar' : 'studio.spot.noStaff')}`),
    h('p', { class: 'note' }, t(`studio.spot.help.${spot.on}`)),
    spot.on !== 'ear' && h('button', { 'aria-pressed': String(!spot.span), 'data-action': 'spot-all', onclick: () => put((kept) => spotOn(kept, kept.on)) }, t(`studio.spot.all.${spot.on}`)),
  ];
}

/** A kept drawing's strokes taken back one by one, but for the last: the drawing itself is removed as any block is. */
export function drawingTools({ at, edit }: Desk, { strokes }: KeptDrawing, i: number): Child[] {
  return [
    h('p', { class: 'note' }, t('studio.drawing.help')),
    h('button', { 'data-action': 'stroke-back', disabled: strokes.length <= 1, onclick: () => edit((l) => {
      const kept = l.steps[at]?.blocks[i];
      return kept?.type === 'drawing' && kept.strokes.length > 1 ? setBlock(l, at, i, { ...kept, strokes: kept.strokes.slice(0, -1) }) : l;
    }, { chosen: i }) }, '↶ ', t('studio.live.undoStroke')),
  ];
}
