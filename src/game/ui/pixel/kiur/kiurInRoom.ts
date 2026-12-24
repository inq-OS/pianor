import { projectPoint, type RoomCamera } from '../../../../core/layout/room.ts';
import type { KiurAct } from '../../../../core/room/kiurLife.ts';
import type { RoomPoint } from '../../../../core/room/kiurPerches.ts';
import type { RoomPicture } from '../keri/roomPicture.ts';
import { KIUR_LIGHT, ROOM_DEPTH } from '../keri/roomLight.ts';
import { lensPlace } from '../paint/painter.ts';
import { kiurLook, kiurZoom } from './kiurMotion.ts';
import { KIUR_INKS, paintKiur } from './kiurModel.ts';
import type { Rider } from './rider.ts';

/**
 * Kiur drawn into the painted living room at a moment (ft_1_66 rule 8): posed by `kiurMotion.ts`, in the light of the part of the
 * room he is in, and cut off by whatever stands nearer to the viewer, told by the room's own depth. So he goes behind the easel
 * or the chandelier with no layers to keep up by hand.
 */

/** The picture he is drawn in, in fine pixels, and the point in it under his feet: room for his wings held high and his tail. */
export const KIUR_BOX = { w: 92, h: 84, feetX: 46, feetY: 60 } as const;
/** From the middle of his body down to his feet, standing and sitting, at his own size (`leg` in `kiurModel.ts`). */
const TALL = { stand: 16, sit: 11 } as const;
/** He is this much nearer than the point he sits on, in metres, so what he sits on never cuts his feet. */
const BEFORE = 0.16;
/** No pixel, in a rider's picture. */
const CLEAR = 0;
/** Which column of the light table each of the game's colours is in. */
const COLUMN = new Map(KIUR_INKS.map((ink, i) => [ink, i]));

/** Where a point of the room shows on its painted picture, in fine pixels. */
export function roomPlace(camera: RoomCamera, at: RoomPoint): { x: number; y: number } {
  const p = projectPoint(camera, at.x, at.y, at.z);
  return lensPlace(p.x, p.y);
}

/**
 * Draws him as he is at `time` of `act` into `out` (`KIUR_BOX`, the room's palette, cleared by the caller) and returns where that
 * box's corner lies on the room's picture, in fine pixels. With a `rider` the student sits on his back.
 */
export function drawKiur(act: KiurAct, time: number, camera: RoomCamera, room: Pick<RoomPicture, 'depth' | 'kiurTones'>, out: Uint8Array, rider?: Rider): { x: number; y: number } {
  const { at, pose } = kiurLook(act, time), zoom = kiurZoom(camera, at);
  const p = roomPlace(camera, at);
  const { w, h, feetX, feetY } = KIUR_BOX, x = Math.round(p.x) - feetX, y = Math.round(p.y) - feetY;
  const bird = paintKiur({ ...pose, zoom, w, h, ox: feetX, oy: feetY - TALL[pose.legs === 'sit' ? 'sit' : 'stand'] * zoom, bare: true });
  const depth = room.depth.frames[0]!, tones = room.kiurTones.frames[0]!, rows = tones.height / KIUR_LIGHT.cols;
  // the open air past the windows is `far`: whatever is out there is before it
  const away = Math.min(ROOM_DEPTH.far, (Math.hypot(at.x - camera.x, at.z - camera.z) - BEFORE) / ROOM_DEPTH.step);
  // one light for the whole bird, of the part of the room his body is in
  const cell = (v: number, most: number): number => Math.max(0, Math.min(most - 1, Math.floor(v / KIUR_LIGHT.cell)));
  const light = (cell(p.y - 14, rows) * KIUR_LIGHT.cols + cell(p.x, KIUR_LIGHT.cols)) * tones.width;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const ink = bird.pixels[j * w + i]!, px = x + i, py = y + j;
    if (ink === 0 || px < 0 || py < 0 || px >= depth.width || py >= depth.height) continue;
    if (depth.pixels[py * depth.width + px]! < away) continue;
    out[j * w + i] = tones.pixels[light + COLUMN.get(ink)!]!;
  }
  if (!rider) return { x, y };
  const up = rider.from(pose.yaw), back = feetY - (TALL.stand + 5) * zoom + (pose.crouch ?? 0), left = Math.round(feetX - up.seat.x), top = Math.round(back - up.seat.y);
  for (let j = 0; j < up.h; j++) for (let i = 0; i < up.w; i++) {
    const ink = up.pixels[j * up.w + i]!, bx = left + i, by = top + j, px = x + bx, py = y + by;
    if (ink === CLEAR || bx < 0 || by < 0 || bx >= w || by >= h || px < 0 || py < 0 || px >= depth.width || py >= depth.height) continue;
    if (depth.pixels[py * depth.width + px]! >= away) out[by * w + bx] = ink;
  }
  return { x, y };
}
