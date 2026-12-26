import type { Chart } from '../core/chart/schema';
import { holdBars } from '../core/layout/lessonHolds';
import type { StaffLayout } from '../core/layout/staffTypes';
import { SCORE_COLOURS } from '../core/layout/scoreColour';
import type { NoteTouched } from '../core/lessons/touch';
import type { PixelScene } from './ui/pixel/PixelScene';
import { SharpImage } from './ui/sharp/SharpImage';
import { loudBar } from './ui/sharp/loudShapes';
import { DEFAULT_THEME, type StaffView } from './ui/staff/StaffView';

/** A loudness bar over its note, in staff spaces: as wide, at most as high, and so far over the highest note of its line. */
const BAR = { width: 0.9, height: 3, over: 1 } as const;
/** The arrow over a wrong one (art pixels). */
const ARROW = 5;

/** A note's time over it, in staff spaces: a line as long as the time it took (`unit` for the pace the phrase began at), at most `most`; how thick, how far over the notes, and its arrowheads. */
const PACE = { unit: 1.6, most: 3.6, thick: 0.3, over: 1.6, head: 0.8 } as const;

/** Over how high the notes of a line of music, their ornaments and its staff reach. */
const overLine = (layout: StaffLayout, system: number): number => Math.min(layout.systems[system]!.topLineY, ...layout.notes.filter((n) => n.system === system).flatMap((n) => [n.y - n.headRy, ...(n.stem ? [n.stem.y1, n.stem.y2] : [])]), ...(layout.ornaments ?? []).filter((o) => o.system === system).map((o) => o.y - layout.staffSpace));

/** Where the time of a note is shown: over the note; of a slide, over its line; of the grace notes before a note, over the first of them. */
function paceAt(layout: StaffLayout, chart: Chart, glyph: StaffLayout['notes'][number]): number {
  const small = layout.graces.find((grace) => grace.main === glyph.index), next = layout.notes.find((n) => n.index === glyph.index + 1);
  return small ? small.x : chart.notes[glyph.index]!.gliss !== undefined && next?.system === glyph.system ? (glyph.column + next.column) / 2 : glyph.column;
}

/**
 * How long each note took where the pace was to change: a line over it, longer for a slower note. Over one that did not change as asked, arrowheads show
 * which way it was to go, by their shape and not by the red alone: outward for more time, inward for less.
 */
function drawPaces(scene: PixelScene, view: { staff: StaffView; layout: StaffLayout; chart: Chart; top: number; layer: Phaser.GameObjects.Container; scale: number }, notes: readonly NoteTouched[]): void {
  const { staff, layout, chart, top, layer, scale } = view, S = layout.staffSpace / scale;
  for (const glyph of layout.notes) {
    const note = notes[glyph.index];
    if (!note || note.pace === null || layout.systems[glyph.system]!.page !== staff.currentPage) continue;
    const x = paceAt(layout, chart, glyph) / scale, y = (top + overLine(layout, glyph.system)) / scale - PACE.over * S, half = (Math.min(PACE.most, note.pace * PACE.unit) * S) / 2, head = PACE.head * S;
    const g = scene.add.graphics().fillStyle(note.paceRight ? DEFAULT_THEME.correct : SCORE_COLOURS.mistimedWorst, 1).fillRect(x - half, y - (PACE.thick * S) / 2, 2 * half, PACE.thick * S).setName(`pace:${glyph.index}`);
    if (!note.paceRight) for (const side of [-1, 1]) {
      const tip = x + side * (note.slower ? half + head : half), foot = x + side * (note.slower ? half : half + head);
      g.fillTriangle(foot, y - head * 0.7, foot, y + head * 0.7, tip, y);
    }
    layer.add(g);
  }
}

/**
 * How a phrase of a lesson was touched, once it did not count (ft_1_39 slice 4, d312): each note green or red (orange where only its pace was off), over it how long its key
 * was held against the part of its length it was to be held (the touch trainer's bars), where accents or a hairpin are asked how hard it was struck, and where the pace was to change how long it took.
 */
export function drawTouched(scene: PixelScene, view: { staff: StaffView; layout: StaffLayout; chart: Chart; top: number; layer: Phaser.GameObjects.Container; scale: number }, notes: readonly NoteTouched[]): void {
  const { staff, layout, chart, top, layer, scale } = view, S = layout.staffSpace;
  // slow grace notes are told by the line over them, for the note after them went right
  const small = new Set(layout.graces.map((grace) => grace.main));
  // a note off the asked pace alone is off the beat, not wrong (d384)
  const paced = notes.map((note, i) => note.paceRight || small.has(i));
  staff.setInks(new Map(notes.flatMap((note, i) => (note.heldRight && note.loudRight && !paced[i] ? [[i, SCORE_COLOURS.mistimedWorst] as const] : []))));
  notes.forEach((note, i) => staff.setNoteState(i, !note.heldRight || !note.loudRight ? 'wrong' : paced[i] ? 'correct' : 'pending'));
  staff.setCursor([0]);
  staff.setTouchMarks(holdBars(layout, chart, notes));
  drawPaces(scene, view, notes);
  const loudest = Math.max(...notes.map((note) => note.loudness ?? 0));
  if (loudest === 0) return;
  for (const glyph of layout.notes) {
    const note = notes[glyph.index]!, over = overLine(layout, glyph.system) - BAR.over * S;
    if (note.loudness === null || layout.systems[glyph.system]!.page !== staff.currentPage) continue;
    const wide = (BAR.width * S) / scale, high = (BAR.height * S) / scale;
    layer.add(new SharpImage(scene, glyph.column / scale - wide / 2, (top + over) / scale - high, loudBar(wide, high, note.loudness / loudest, note.loudRight ? 'soft' : 'loud'), new Map(), scale).setName(`loud:${glyph.index}`));
    if (note.loudRight) continue;
    // over a wrong one which way it was to go: harder up, softer down, told by its shape and not by its red alone
    const x = glyph.column / scale, foot = (top + over) / scale - high - ARROW / 2, tip = foot - ARROW, [base, point] = note.louder ? [foot, tip] : [tip, foot];
    layer.add(scene.add.graphics().fillStyle(DEFAULT_THEME.wrong, 1).fillTriangle(x - ARROW * 0.7, base, x + ARROW * 0.7, base, x, point).setName(`loudWay:${glyph.index}`));
  }
}
