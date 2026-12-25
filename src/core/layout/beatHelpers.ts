import { barIndexAtTick, type Chart } from '../chart';
import { laneDots } from './beatLane';
import type { Playhead } from './playhead';
import type { Rect } from './rect';
import type { StaffLayout } from './staff';

/**
 * The line and the first-beat flash of core_13 (rules 3 and 5): where the line stands at a tick, when the frame of the
 * staff lights and how strongly. Pure: the view only paints them, and they decide nothing.
 */

/** The line and the flash keep this far over the first staff's top line and under the last staff's bottom line, in staff spaces. */
const LINE_PAD = 1.2;
const FRAME_PAD = 2;

/**
 * The line's way through `chart` as laid out in `layout`: where it stands at a tick of the chart drawn, null before the
 * piece (the count-in has no line, as the lane has no wave). It stands on every note as it sounds and on the lane's beat
 * dots, and runs evenly from each to the next, across the bar lines too, so neither the room of an accidental nor a bar as
 * wide as its notes makes it jump. At the end of a line it reaches the bar line as the time ends and goes on at the next
 * line's first note; after the piece it waits at the last bar line.
 */
export function beatLine(layout: StaffLayout, chart: Chart): (tick: number) => Playhead | null {
  const S = layout.staffSpace;
  const firstTick = chart.bars[0]!.startTick;
  const dots = laneDots(layout, chart, 'above').filter((d) => d.note || d.kind !== 'ghost');
  // a note drawn away from its time (a whole note centred in its bar) has a dot of its own beside the beat's: the beat's counts
  const onBeat = new Set(dots.filter((d) => d.grid).map((d) => d.tick));
  const ways = layout.systems.map((s) => {
    const last = layout.bars.filter((b) => b.system === s.index).at(-1);
    const points = dots.filter((d) => d.system === s.index && (d.grid || !onBeat.has(d.tick))).map(({ tick, x }) => ({ tick, x }));
    const end = last && chart.bars[last.index];
    if (last && end) points.push({ tick: end.endTick, x: last.x + last.width });
    return points.sort((a, b) => a.tick - b.tick);
  });
  return (tick) => {
    if (tick < firstTick) return null;
    let index = 0;
    ways.forEach((points, i) => { if (points[0] && points[0].tick <= tick) index = i; });
    const system = layout.systems[index]!;
    const points = ways[index]!;
    let k = 0;
    while (k + 1 < points.length && points[k + 1]!.tick <= tick) k++;
    const [from, to] = [points[k], points[k + 1]];
    if (!from) return null;
    const x = !to || tick <= from.tick ? from.x : from.x + ((tick - from.tick) / (to.tick - from.tick)) * (to.x - from.x);
    return { system: index, page: system.page, x, y1: system.topLineY - LINE_PAD * S, y2: system.bottomLineY + LINE_PAD * S };
  };
}

/**
 * The flash's times. `AX-3 provisional:` a soft rise and a slower fall. Two flashes are never less than `apartMs` apart, so
 * the frame lights at most twice a second however fast the bars go (a light that blinks three times a second or more can
 * harm a photosensitive player).
 */
export const FLASH = { riseMs: 70, fadeMs: 280, apartMs: 500 } as const;

/**
 * When the frame last lit (null: not yet) once `beat`, the click just heard, is known: on a bar's first beat, but not less
 * than `FLASH.apartMs` after the flash before, so short bars are skipped. A millisecond is let go for the clock's rounding.
 */
export function barFlash(last: number | null, beat: { beatInBar: number; atMs: number } | null): number | null {
  if (!beat || beat.beatInBar !== 0) return last;
  return last !== null && Math.abs(beat.atMs - last) < FLASH.apartMs - 1 ? last : beat.atMs;
}

/** How brightly the frame shines at `nowMs`, 0 to 1, after the flash that began at `atMs`: one soft pulse. */
export function flashLight(atMs: number | null, nowMs: number): number {
  if (atMs === null) return 0;
  const t = nowMs - atMs;
  if (t <= 0 || t >= FLASH.riseMs + FLASH.fadeMs) return 0;
  const share = t < FLASH.riseMs ? t / FLASH.riseMs : 1 - (t - FLASH.riseMs) / FLASH.fadeMs;
  return Math.sin((share * Math.PI) / 2) ** 2;
}

/** The line of music the frame lights round: the one with `tick`, the first before the piece. */
export function flashSystem(layout: StaffLayout, chart: Chart, tick: number): number {
  const last = chart.bars.at(-1)!;
  const bar = barIndexAtTick(chart.bars, Math.max(chart.bars[0]!.startTick, Math.min(last.endTick - 1, tick)));
  return layout.bars[Math.max(0, bar)]?.system ?? 0;
}

/** The frame round a line of music: its staves and its highest and lowest notes, inside the sheet's top and left edge. */
export function frameOf(layout: StaffLayout, system: number): Rect {
  const S = layout.staffSpace;
  const line = layout.systems[system]!;
  const notes = layout.notes.filter((n) => n.system === system);
  const top = Math.max(0.2 * S, Math.min(line.topLineY - FRAME_PAD * S, ...notes.map((n) => Math.min(n.y - n.headRy, n.stem?.y1 ?? n.y, n.stem?.y2 ?? n.y) - 0.6 * S)));
  const bottom = Math.max(line.bottomLineY + FRAME_PAD * S, ...notes.map((n) => Math.max(n.y + n.headRy, n.stem?.y1 ?? n.y, n.stem?.y2 ?? n.y) + 0.6 * S));
  const left = Math.max(0.4 * S, line.left - 1.8 * S); // clear of the brace of two staves
  return { x: left, y: top, w: line.right + 0.6 * S - left, h: bottom - top };
}
