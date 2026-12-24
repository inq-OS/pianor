import { describe, expect, it } from 'vitest';
import { roomCamera, roomPlan } from '../../../../core/layout/room';
import { OUTSIDE } from '../../../../core/room/kiurFlight';
import type { KiurAct } from '../../../../core/room/kiurLife';
import { PERCHES } from '../../../../core/room/kiurPerches';
import { KIUR_LIGHT, ROOM_DEPTH } from '../keri/roomLight';
import { drawKiur, KIUR_BOX } from './kiurInRoom';
import { KIUR_INKS } from './kiurModel';
import { rider } from './rider';

const RED = 0xc02020;
/** A room painted flat: everything in it stands `depth` away, and its light gives each of his inks its own number. */
function flat(depth: number) {
  const { w, h } = roomPlan({ w: 10, h: 10 }).fine, rows = Math.ceil(h / KIUR_LIGHT.cell);
  const picture = (width: number, height: number, pixels: Uint8Array) => ({ x: 0, y: 0, ms: 0, frames: [{ width, height, pixels }] });
  const inks = KIUR_INKS.length, tones = new Uint8Array(rows * KIUR_LIGHT.cols * inks).map((_, i) => 100 + (i % inks));
  return { depth: picture(w, h, new Uint8Array(w * h).fill(depth)), kiurTones: picture(inks, rows * KIUR_LIGHT.cols, tones) } as unknown as Parameters<typeof drawKiur>[3];
}
const act = (at: { x: number; y: number; z: number }): KiurAct => ({ doing: 'look', from: 0, until: 1000, start: at, end: at, perch: 'sill', yaw: 62, toYaw: 62, seed: 5 });
const drawn = (at: { x: number; y: number; z: number }, depth: number, who?: ReturnType<typeof rider>): number[] => {
  const out = new Uint8Array(KIUR_BOX.w * KIUR_BOX.h);
  drawKiur(act(at), 500, roomCamera(), flat(depth), out, who);
  return [...out].filter((ink) => ink !== 0);
};

describe('Kiur drawn into the room', () => {
  it('ft_1_66.AC13 outside he shows through the window, where nothing stands, and the wall hides him', () => {
    const camera = roomCamera(), far = Math.hypot(OUTSIDE.x - camera.x, OUTSIDE.z - camera.z);
    expect(drawn(OUTSIDE, ROOM_DEPTH.far).length).toBeGreaterThan(50);
    expect(drawn(OUTSIDE, Math.floor((far - 0.5) / ROOM_DEPTH.step))).toEqual([]);
  });

  it('ft_1_66.AC14 the student sits on his back in the colours of the room, hidden by whatever hides him', () => {
    const who = rider({}, 'day', [0, 0x302018, 0xe0b090, RED]), { x, y, z } = PERCHES.piano;
    const alone = drawn({ x, y, z }, ROOM_DEPTH.far), both = drawn({ x, y, z }, ROOM_DEPTH.far, who);
    expect(alone.every((ink) => ink >= 100)).toBe(true);
    expect(both.filter((ink) => ink < 100).length).toBeGreaterThan(80);
    expect(drawn({ x, y, z }, 1, who)).toEqual([]);
  });
});
