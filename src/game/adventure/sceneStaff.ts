import type Phaser from 'phaser';
import type { Chart } from '../../core/chart';
import { staffSpaceLimits } from '../../core/layout/canvasSize';
import { exchangeStrip } from '../../core/layout/exchangeStrip';
import { layoutForSettings, layoutOnOnePage } from '../../core/layout/staffSettings';
import { contextOf } from '../context';
import { StaffView } from '../ui/staff/StaffView';
import type { ExchangeStaff } from './exchangeView';

/** The main area a staff lies over: its top in screen pixels, its height in layout rows and the pixel scale. */
export interface SceneFrame { readonly top: number; readonly rows: number; readonly scale: number }

const HINTS = { noteNames: false, fingers: false };

const optionsOf = (scene: Phaser.Scene, viewport: { width: number; height: number }) => {
  const { profiles } = contextOf(scene);
  return { viewport, ...staffSpaceLimits(scene.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming, unnamed: true };
};

/** The lower half of the main area, in screen pixels. */
function lowerHalf({ top, rows, scale }: SceneFrame): { y: number; h: number } {
  const above = Math.floor(rows / 2);
  return { y: top + above * scale, h: Math.max(1, Math.round((rows - above) * scale)) };
}

/**
 * An exchange's staff over a scene (ft_1_21.AC26): the player's staff settings on a parchment over the main area's lower half,
 * the strip with the tally kept free over the staff; with `level`, its top line stands where that chart's would.
 */
export function exchangeStaff(scene: Phaser.Scene, chart: Chart, frame: SceneFrame, level?: Chart, strip = true): ExchangeStaff {
  const { staffSettings } = contextOf(scene).profiles, { width } = scene.scale;
  const { y, h } = lowerHalf(frame), above = strip ? exchangeStrip(h) : 0;
  const options = optionsOf(scene, { width, height: h - above });
  const own = layoutForSettings(chart, options, staffSettings);
  const shift = level ? layoutForSettings(level, options, staffSettings).systems[0]!.topLineY - own.systems[0]!.topLineY : 0;
  // moved down as a whole on the same parchment
  const layout = { ...own, height: own.height - shift };
  return { view: new StaffView(scene, layout, undefined, HINTS, { x: 0, y: y + above + shift }, [], { x: 0, width, above: above + shift }), layout, area: { x: 0, y, w: width, h } };
}

/** Two answers of an exchange side by side on its parchment, each on a staff of its own under the strip, their top lines at one height (ft_1_21.AC37). */
export function answerStaves(scene: Phaser.Scene, charts: readonly Chart[], frame: SceneFrame): ExchangeStaff[] {
  const { y, h } = lowerHalf(frame), strip = exchangeStrip(h), w = Math.floor(scene.scale.width / charts.length);
  const layouts = charts.map((chart) => layoutForSettings(chart, optionsOf(scene, { width: w, height: h - strip }), contextOf(scene).profiles.staffSettings));
  const lowest = Math.max(...layouts.map((layout) => layout.systems[0]!.topLineY));
  return layouts.map((own, i) => {
    const shift = lowest - own.systems[0]!.topLineY, layout = { ...own, height: own.height - shift };
    return { view: new StaffView(scene, layout, undefined, HINTS, { x: i * w, y: y + strip + shift }, [], { x: i * w, width: w, above: strip + shift }), layout, area: { x: i * w, y, w, h } };
  });
}

/** What the band's staff leaves over it: a share of the main area, and rows on top of that. */
const BAND_ROWS = { above: 0.35, free: 70 };

/**
 * The band's staff over a scene (ft_1_83), at the foot of the main area, so the musicians and the place they play at stay in
 * view above. The whole tune is on it, so its beginning is in view when it goes round.
 */
export function bandStaff(scene: Phaser.Scene, chart: Chart, { top, rows, scale }: SceneFrame): ExchangeStaff {
  const above = Math.floor(rows * BAND_ROWS.above), height = Math.max(1, Math.round((rows - above - BAND_ROWS.free) * scale));
  const layout = layoutOnOnePage(chart, optionsOf(scene, { width: scene.scale.width, height }), contextOf(scene).profiles.staffSettings);
  const origin = { x: 0, y: top + (above + BAND_ROWS.free) * scale };
  return { view: new StaffView(scene, layout, undefined, HINTS, origin), layout, area: { x: 0, y: origin.y, w: scene.scale.width, h: height } };
}
