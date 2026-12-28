/**
 * The three answers of a pick (core_17 rule 11) on the lessons desk's picture: laid as the lesson screen lays them, in the
 * teacher's own order, the right one marked, which the student never sees. A press on one chooses it.
 */
import { pickCards, pickStaffLayout } from '../core/layout/pickCards';
import { DEFAULT_STAFF_SETTINGS } from '../core/layout/staffSettings';
import type { Rect } from '../core/layout/rect';
import type { AskedKeys, Block, Pick3 } from '../core/lessons/source';
import { optionAsk } from '../core/studio/pickEdit';
import { t } from '../core/text/strings';
import { svg } from './dom';
import { PAPER_SCALE, STAGE, stagedKeys } from './stage';
import { chosenOutline, drawStaff } from './staffSvg';
import type { DeskState } from './tools';

const RIGHT_INK = '#1f7a3a';
/** The picture's paper stands this far in from its edges. */
const EDGE = 12;
/** A letter of a card's words and a line of them, in the stage's units. */
const LETTER = 4.2, LINE = 9;

/** The question's answer the picture's keyboard edits: the teacher's own, or the one of three chosen; null for none. */
export function editedAnswer(chosen: Block | null, option: number): AskedKeys | null {
  if (chosen?.type !== 'task') return null;
  return chosen.ask ?? (chosen.pick ? optionAsk(chosen.pick, option) : null);
}

/** `text` in lines of at most `chars`, broken between words; what does not fit `most` lines is cut. */
function linesOf(text: string, chars: number, most: number): string[] {
  const lines = [''];
  for (const word of text.split(/\s+/)) {
    const longer = `${lines.at(-1)!} ${word}`.trim();
    if (longer.length <= chars || lines.at(-1) === '') lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines.length <= most ? lines : [...lines.slice(0, most - 1), `${lines[most - 1]!}…`];
}

function answerPicture(pick: Pick3, n: number, { x, y, w, h }: Rect): SVGElement[] {
  const { text, notes } = pick.options[n]!;
  if (text !== undefined) {
    const lines = linesOf(text, Math.floor((w - 8) / LETTER), Math.floor((h - 4) / LINE));
    return lines.map((line, i) => svg('text', { x: x + w / 2, y: y + h / 2 + 3 + (i - (lines.length - 1) / 2) * LINE, 'text-anchor': 'middle', class: 'card' }, line));
  }
  if (pick.of === 'staff') {
    const layout = pickStaffLayout(optionAsk(pick, n)!, { width: w * PAPER_SCALE, height: h * PAPER_SCALE }, {}, DEFAULT_STAFF_SETTINGS);
    // no `data-note`: only the step's own notes are chosen by a press
    const staff = drawStaff(layout, notes!, null);
    staff.querySelectorAll('[data-note]').forEach((head) => head.removeAttribute('data-note'));
    return [svg('g', { transform: `translate(${x} ${y}) scale(${1 / PAPER_SCALE})` }, staff)];
  }
  const keys = stagedKeys(notes!, { x: x + 4, w: w - 8 }), deep = h - 8;
  return [...keys.filter((k) => !k.black), ...keys.filter((k) => k.black)].map((k) =>
    svg('rect', { x: k.x, y: y + 4, width: k.w, height: k.black ? deep * 0.62 : deep, fill: k.lit ? '#e8b848' : k.black ? '#222' : '#fbf6ea', stroke: '#555', 'stroke-width': 0.3 }));
}

/** The answers of the pick among `blocks` with their top at `top`, and where the picture ends under them; null for a step without one. */
export function stagedPicks(blocks: readonly Block[], top: number, chosen: number | null, option: number, choose: (next: Partial<DeskState>) => void): { cards: SVGElement[]; foot: number } | null {
  const at = blocks.findIndex((b) => b.type === 'task' && b.pick !== undefined), block = blocks[at];
  if (block?.type !== 'task' || !block.pick) return null;
  const { pick } = block, boxes = pickCards(STAGE.width - 2 * EDGE, STAGE.height, pick.of, true).map((box) => ({ ...box, x: box.x + EDGE, y: top }));
  const cards = boxes.map((box, n) => {
    const { x, y, w, h } = box, right = n === pick.right;
    const g = svg('g', { class: 'blk', 'data-pick': n, role: 'button', 'aria-label': t('studio.pick.answer', { n: n + 1 }) },
      svg('rect', { x, y, width: w, height: h, rx: 2, fill: '#fffaf0', stroke: right ? RIGHT_INK : '#683212', 'stroke-width': right ? 2 : 1 }), ...answerPicture(pick, n, box),
      // a clear sheet over it: a press on a note or a key chooses the answer
      svg('rect', { x, y, width: w, height: h, fill: 'transparent' }));
    if (right) g.append(svg('text', { x: x + 4, y: y + 9, class: 'pickRight', 'pointer-events': 'none' }, '✓'));
    if (at === chosen && n === option && pick.of !== 'words') g.append(chosenOutline(x - 2, y - 2, w + 4, h + 4));
    g.addEventListener('click', () => choose({ chosen: at, option: n, fresh: true }));
    return g;
  });
  return { cards, foot: top + boxes[0]!.h + EDGE };
}
