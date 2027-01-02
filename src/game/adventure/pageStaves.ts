import type Phaser from 'phaser';
import type { Chart } from '../../core/chart';
import { staffSpaceLimits } from '../../core/layout/canvasSize';
import type { Rect } from '../../core/layout/rect';
import { layoutInRect } from '../../core/layout/staffSettings';
import { contextOf } from '../context';
import { StaffView } from '../ui/staff/StaffView';
import type { ExchangeStaff } from './exchangeView';

/** A few bars on a page or a board, whole in `rect`, on one line or on the best of `perLine` bars to a line. */
export function rectStaff(scene: Phaser.Scene, chart: Chart, rect: Rect, perLine: readonly number[] = []): ExchangeStaff {
  return levelStaves(scene, [chart], [rect], perLine)[0]!;
}

/** Staves each fitted into its rectangle, their top lines at one height, so the same note stands as high on each. */
export function levelStaves(scene: Phaser.Scene, charts: readonly Chart[], rects: readonly Rect[], perLine: readonly number[] = []): ExchangeStaff[] {
  const { profiles } = contextOf(scene);
  const layouts = charts.map((chart, i) => layoutInRect(chart, { viewport: { width: rects[i]!.w, height: rects[i]!.h }, ...staffSpaceLimits(scene.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming, unnamed: true }, perLine));
  const lowest = Math.max(...layouts.map((layout) => layout.systems[0]!.topLineY));
  return layouts.map((own, i) => {
    // moved down as a whole on the same parchment
    const area = rects[i]!, shift = lowest - own.systems[0]!.topLineY, layout = shift === 0 ? own : { ...own, height: own.height - shift };
    return { view: new StaffView(scene, layout, undefined, { noteNames: false, fingers: false }, { x: area.x, y: area.y + shift }, [], shift === 0 ? undefined : { x: area.x, width: area.w, above: shift }), layout, area };
  });
}
