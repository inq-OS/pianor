import { describe, expect, it } from 'vitest';
import keriJson from '../../../content/world/keri.json';
import crossroadsJson from '../../../content/scenes/crossroads.json';
import plazaJson from '../../../content/scenes/plaza.json';
import { sceneDataSchema } from '../scene/scene';
import { insideRing, loadWorld } from '../world/world';
import { ART_DETAIL, FRAME_MIN } from './frame';
import { PLAZA_PICTURE, plazaPlace, plazaPlan } from './plaza';

const KERI = loadWorld(keriJson);
const plan = plazaPlan();
const scene = sceneDataSchema.parse(plazaJson);

describe('the village plaza: its plan (ft_1_19)', () => {
  it('ft_1_19.AC1 the plaza is a scene of the world model, on the open ground between the houses at the lighthouse', () => {
    const place = plazaPlace(KERI);
    expect(insideRing(KERI.coast, place)).toBe(true);
    for (const id of ['building-2', 'building-3', 'red-shed', 'wood-shed']) {
      const house = KERI.buildings.find((b) => b.id === id)!;
      const far = Math.hypot(house.x - place.x, house.y - place.y);
      expect(far).toBeGreaterThan(house.short / 2);
      expect(far).toBeLessThan(26);
    }
  });

  it('ft_1_19.AC1 the picture fills every row of the target screen\'s main area, its bed near the middle', () => {
    expect(PLAZA_PICTURE).toEqual({ w: FRAME_MIN.width, h: FRAME_MIN.height });
    expect(plan.fine).toEqual({ w: FRAME_MIN.width * ART_DETAIL, h: FRAME_MIN.height * ART_DETAIL });
    expect(Math.abs(plan.bed.x - plan.fine.w / 2)).toBeLessThan(plan.fine.w * 0.06);
  });

  it('ft_1_24.AC9 the plaza and the crossroads lead to each other, and every way and place lies inside the picture', () => {
    expect(scene.exits.map((e) => e.to).sort()).toEqual(['crossroads', 'knoll', 'lighthouse-back', 'pier', 'room']);
    expect(sceneDataSchema.parse(crossroadsJson).exits.some((e) => e.to === 'plaza')).toBe(true);
    for (const { area } of scene.exits) {
      expect(area.x + area.w).toBeLessThanOrEqual(plan.fine.w);
      expect(area.y + area.h).toBeLessThanOrEqual(plan.fine.h);
    }
    // whoever stands here stands on the paving round the bed, never in it
    for (const { x, y, seat } of scene.places) {
      expect(Math.hypot((x - plan.bed.x) / 150, (y - plan.bed.y) / 62)).toBeLessThan(1);
      // one who sits has the hip on its rim
      if (seat) expect(Math.abs(Math.hypot((x - plan.bed.x) / 36, (y - plan.bed.y) / 18) - 1)).toBeLessThan(0.2);
      else expect(Math.hypot((x - plan.bed.x) / 40, (y - plan.bed.y) / 20)).toBeGreaterThan(1);
    }
  });
});
