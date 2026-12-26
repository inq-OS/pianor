import type Phaser from 'phaser';
import type { Rect } from '../../core/layout/rect';
import type { ScreenArea } from '../HelpScene';
import { stavesOf } from '../ui/staff/StaffView';

/** One box round all of `areas`, or null when there are none. */
export function areaRound(areas: readonly ScreenArea[]): ScreenArea | null {
  if (areas.length === 0) return null;
  return { left: Math.min(...areas.map((a) => a.left)), top: Math.min(...areas.map((a) => a.top)), right: Math.max(...areas.map((a) => a.right)), bottom: Math.max(...areas.map((a) => a.bottom)) };
}

/** A box in screen pixels as an area. */
export const areaOf = (r: Rect): ScreenArea => ({ left: r.x, top: r.y, right: r.x + r.w, bottom: r.y + r.h });

/** Where a picture hangs on the screen; null for one that takes no room. */
export function areaOfPicture(picture: Phaser.GameObjects.GameObject & Partial<Phaser.GameObjects.Components.GetBounds>): ScreenArea | null {
  const bounds = picture.getBounds?.();
  return bounds && bounds.width > 0 ? { left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom } : null;
}

/** The first line of music on `scene`. */
export function staffArea(scene: Phaser.Scene): ScreenArea | null {
  return [...stavesOf(scene)].map((staff) => staff.firstLineArea()).find((area) => area !== null) ?? null;
}
