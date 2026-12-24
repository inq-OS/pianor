import { describe, expect, it } from 'vitest';
import { roomCamera, roomPlan } from '../../../../core/layout/room';
import { KiurLife, type KiurAct } from '../../../../core/room/kiurLife';
import { PERCHES, PERCH_IDS, type RoomPoint } from '../../../../core/room/kiurPerches';
import { singsAt } from '../../../../core/sound/kiurSong';
import { KIUR_BOX, roomPlace } from './kiurInRoom';
import { KIUR_INKS, paintKiur } from './kiurModel';
import { actSong, kiurLook, kiurZoom } from './kiurMotion';

/** Twelve minutes of his day, act after act. */
function day(seed: number): KiurAct[] {
  const life = new KiurLife(seed), out: KiurAct[] = [];
  for (let time = 0; time < 720_000; time += 100) {
    const act = life.at(time, { phase: 'dawn', window: false, hold: false, hush: false });
    if (act !== out.at(-1)) out.push(act);
  }
  return out;
}
const ACTS = [1, 2, 3, 4].flatMap(day);
const far = (a: RoomPoint, b: RoomPoint) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe('how Kiur moves (ft_1_66)', () => {
  it('ft_1_66.AC6 he goes from each act into the next with no jump, and is never faster than a small bird', () => {
    for (const act of ACTS) {
      expect(far(kiurLook(act, act.from).at, act.start)).toBeLessThan(0.03);
      expect(far(kiurLook(act, act.until).at, act.end)).toBeLessThan(0.03);
      for (let time = act.from; time < act.until - 33; time += 33) {
        const step = far(kiurLook(act, time).at, kiurLook(act, time + 33).at);
        expect(step / 0.033, `${act.doing} at ${Math.round(time - act.from)}`).toBeLessThan(7);
      }
    }
  });

  it('ft_1_66.AC7 in flight he stays inside the room: over the floor, under the ceiling and whole on the picture', () => {
    const camera = roomCamera(), { w: W } = roomPlan({ w: 10, h: 10 }).fine;
    for (const act of ACTS.filter(({ doing }) => doing === 'fly' || doing === 'songflight')) for (let time = act.from; time < act.until; time += 50) {
      const { at } = kiurLook(act, time);
      expect(at.y).toBeGreaterThan(-0.05);
      expect(at.y).toBeLessThan(2.15);
      const p = roomPlace(camera, at);
      expect(p.x).toBeGreaterThan(8);
      expect(p.x).toBeLessThan(W - 8);
    }
  });

  it('ft_1_66.AC6 every small act shows: he looks other than sitting still, wholly inside his picture and in his own colours', () => {
    const { w, h, feetX, feetY } = KIUR_BOX, inks = new Set([0, ...KIUR_INKS]);
    const still = paintKiur({ yaw: 30, w, h, ox: feetX, oy: feetY - 16, bare: true });
    for (const doing of ['wag', 'preen', 'stretch', 'shake', 'peck', 'walk', 'sing', 'doze', 'wake', 'land', 'fly', 'songflight'] as const) {
      // he wakes and dozes at other hours than the dawn watched here
      const spot = { x: PERCHES.bed.x, y: PERCHES.bed.y, z: PERCHES.bed.z };
      const act = ACTS.find((a) => a.doing === doing) ?? { doing, from: 0, until: 2600, start: spot, end: spot, perch: 'bed', yaw: 62, toYaw: 62, seed: 5 };
      let most = 0;
      for (let k = 1; k < 12; k++) {
        const { pose } = kiurLook(act, act.from + ((act.until - act.from) * k) / 12);
        const { pixels } = paintKiur({ ...pose, zoom: 1.16, w, h, ox: feetX, oy: feetY - 18, bare: true });
        let edge = 0, other = 0;
        for (let i = 0; i < pixels.length; i++) {
          const x = i % w, y = (i - x) / w;
          if (pixels[i] && (x === 0 || y === 0 || x === w - 1 || y === h - 1)) edge++;
          if (pixels[i] !== still.pixels[i]) other++;
          if (!inks.has(pixels[i]!)) throw new Error(`${doing}: colour ${pixels[i]}`);
        }
        expect(edge, `${doing}: cut off at the edge of his picture`).toBe(0);
        most = Math.max(most, other);
      }
      expect(most, doing).toBeGreaterThan(60);
    }
  });

  it('ft_1_66.AC8 turned to the student he shows both eyes, on every perch and from every way he sat', () => {
    for (const id of PERCH_IDS) for (const yaw of PERCHES[id].faces) {
      const { x, y, z } = PERCHES[id], spot = { x, y, z };
      const act: KiurAct = { doing: 'attend', from: 0, until: 500, start: spot, end: spot, perch: id, yaw, toYaw: yaw, seed: 3 };
      const { pose } = kiurLook(act, 400);
      expect(Math.abs(yaw + (pose.headYaw ?? 0)), `${id} ${yaw}`).toBeLessThan(55);
    }
  });

  it('ft_1_66.AC9 his bill opens on each note he sings, in his song and in the song flight', () => {
    for (const doing of ['sing', 'songflight'] as const) {
      const act = ACTS.find((a) => a.doing === doing)!, notes = actSong(act);
      expect(notes.length).toBeGreaterThan(3);
      const heard = notes.filter((note) => kiurLook(act, act.from + (note.at + note.lasts / 2) * 1000).pose.bill === 'sing');
      expect(heard.length / notes.length, doing).toBeGreaterThan(0.95);
      for (let t = 0; t < act.until - act.from; t += 40) if (!singsAt(notes, t / 1000)) expect(kiurLook(act, act.from + t).pose.bill).not.toBe('sing');
    }
  });

  it('he is drawn a little smaller at the back of the room than at the front, and never too small to read', () => {
    const camera = roomCamera(), sizes = PERCH_IDS.map((id) => kiurZoom(camera, PERCHES[id]));
    expect(kiurZoom(camera, PERCHES.sill)).toBeLessThan(kiurZoom(camera, PERCHES.pile));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(0.8);
  });
});
