import type Phaser from 'phaser';
import type { Chart } from '../../core/chart';
import { staffSpaceLimits } from '../../core/layout/canvasSize';
import { BOARD_ROWS } from '../../core/layout/frame';
import { layoutForSettings, layoutOnOnePage } from '../../core/layout/staffSettings';
import { contextOf } from '../context';
import { StaffView } from '../ui/staff/StaffView';
import type { ExchangeStaff } from './exchangeView';

/** Rows kept free between the staff and the tug's board (the fact's chip stands over the staff's top while it shows, d312). */
const CHIP_ROWS = 14;

/**
 * The tug's staff over a scene (ft_1_21.AC33): the player's staff settings, laid out in the main area's lower part, from 35%
 * of its rows down to just above the board and the fact's chip, so the picture's top and the character's head stay in view.
 * `frame` is the main area: its top in screen pixels, its height in layout rows and the pixel scale.
 */
export function tugStaff(scene: Phaser.Scene, chart: Chart, frame: { readonly top: number; readonly rows: number; readonly scale: number }, laidOut = layoutForSettings): ExchangeStaff {
  const { profiles } = contextOf(scene);
  const rows = Math.floor(frame.rows * 0.35);
  const height = Math.max(1, Math.round((frame.rows - rows - BOARD_ROWS - CHIP_ROWS) * frame.scale));
  const options = { viewport: { width: scene.scale.width, height }, ...staffSpaceLimits(scene.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming };
  const layout = laidOut(chart, options, profiles.staffSettings);
  const origin = { x: 0, y: frame.top + rows * frame.scale };
  return { view: new StaffView(scene, layout, undefined, { noteNames: false, fingers: false }, origin), layout, area: { x: origin.x, y: origin.y, w: scene.scale.width, h: height } };
}

/**
 * The band's staff over a scene (ft_1_83): as tall as the tug's, at the foot of the main area, since no board stands under it,
 * so the musicians and the place they play at stay in view above. The whole tune is on it, so its beginning is in view when it goes round.
 */
export function bandStaff(scene: Phaser.Scene, chart: Chart, frame: { readonly top: number; readonly rows: number; readonly scale: number }): ExchangeStaff {
  return tugStaff(scene, chart, { ...frame, top: frame.top + (BOARD_ROWS + CHIP_ROWS) * frame.scale }, layoutOnOnePage);
}
