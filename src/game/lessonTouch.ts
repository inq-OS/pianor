import type { Chart } from '../core/chart/schema';
import { holdBars } from '../core/layout/lessonHolds';
import type { StaffLayout } from '../core/layout/staffTypes';
import type { NoteTouched } from '../core/lessons/touch';
import { C } from './ui/pixel/palette';
import type { PixelScene } from './ui/pixel/PixelScene';
import { SharpImage } from './ui/sharp/SharpImage';
import { loudBar } from './ui/sharp/loudShapes';
import type { StaffView } from './ui/staff/StaffView';

/** A loudness bar over its note, in staff spaces: as wide, at most as high, and so far over the highest note of its line. */
const BAR = { width: 0.9, height: 3, over: 1 } as const;
/** The arrow over a wrong one (art pixels). */
const ARROW = 5;

/**
 * How a phrase of a lesson was touched, once it did not count (ft_1_39 slice 4, d312): each note green or red, over it how long its key
 * was held against the part of its length it was to be held (the touch trainer's bars), and where accents are asked how hard it was struck.
 */
export function drawTouched(scene: PixelScene, view: { staff: StaffView; layout: StaffLayout; chart: Chart; top: number; layer: Phaser.GameObjects.Container; scale: number }, notes: readonly NoteTouched[]): void {
  const { staff, layout, chart, top, layer, scale } = view, S = layout.staffSpace;
  notes.forEach((note, i) => staff.setNoteState(i, note.heldRight && note.loudRight ? 'correct' : 'wrong'));
  staff.setCursor([0]);
  staff.setTouchMarks(holdBars(layout, chart, notes));
  const loudest = Math.max(...notes.map((note) => note.loudness ?? 0));
  if (loudest === 0) return;
  for (const glyph of layout.notes) {
    const note = notes[glyph.index]!, line = layout.notes.filter((n) => n.system === glyph.system);
    const over = Math.min(layout.systems[glyph.system]!.topLineY, ...line.flatMap((n) => [n.y - n.headRy, ...(n.stem ? [n.stem.y1, n.stem.y2] : [])])) - BAR.over * S;
    if (note.loudness === null || layout.systems[glyph.system]!.page !== staff.currentPage) continue;
    const wide = (BAR.width * S) / scale, high = (BAR.height * S) / scale;
    layer.add(new SharpImage(scene, glyph.column / scale - wide / 2, (top + over) / scale - high, loudBar(wide, high, note.loudness / loudest, note.loudRight ? 'soft' : 'loud'), new Map(), scale).setName(`loud:${glyph.index}`));
    if (note.loudRight) continue;
    // over a wrong one which way it was to go: harder up, softer down, told by its shape and not by its red alone
    const x = glyph.column / scale, foot = (top + over) / scale - high - ARROW / 2, tip = foot - ARROW, [base, point] = note.accent ? [foot, tip] : [tip, foot];
    layer.add(scene.add.graphics().fillStyle(C.red, 1).fillTriangle(x - ARROW * 0.7, base, x + ARROW * 0.7, base, x, point).setName(`loudWay:${glyph.index}`));
  }
}
