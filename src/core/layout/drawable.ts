import type { Chart } from '../chart/index.ts';
import { layoutStaff } from './staff.ts';

/** The screen size the drawability check lays a chart out for (it only asks whether the layout throws). */
const REFERENCE_VIEWPORT = { width: 1280, height: 720 } as const;

/** True when the staff can show this chart: its layout throws on notation it does not draw yet. Lays the whole chart out. */
export function staffDraws(chart: Chart): boolean {
  try {
    layoutStaff(chart, { viewport: REFERENCE_VIEWPORT });
    return true;
  } catch {
    return false;
  }
}
