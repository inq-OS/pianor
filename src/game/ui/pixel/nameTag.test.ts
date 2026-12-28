import { describe, expect, it } from 'vitest';
import { MAP_HOUSE, MAP_LAMP, MAP_MAIN, MAP_PLACES } from '../../../core/layout/keriMap';
import { around, overlap, rectBottom, rectRight, type Rect } from '../../../core/layout/rect';
import { inEveryLanguage, type StringKey } from '../../../core/text/strings';
import { nameTag, plateAt } from './nameTag';

describe('the places of the map with their names (ft_1_19.AC2)', () => {
  const places = Object.entries({ ...MAP_PLACES, house: MAP_HOUSE });
  /** What is pressed for a place, box and plate together, in the language `n`, on whole cells of two fine pixels as the scene makes it. */
  const pressed = (id: string, n: number): Rect => {
    const { box, tag } = places.find(([other]) => other === id)![1], key = (id === 'house' ? 'map.house' : `map.scene.${id}`) as StringKey;
    const both = around(box, plateAt(tag, nameTag(inEveryLanguage(key)[n]!, false))), x = Math.floor(both.x / 2) * 2, y = Math.floor(both.y / 2) * 2;
    return { x, y, w: Math.ceil(rectRight(both) / 2) * 2 - x, h: Math.ceil(rectBottom(both) / 2) * 2 - y };
  };

  it('ft_1_18.AC4 ft_1_19.AC2 no place\'s press area, its name included, lies over another\'s or off the screen, in every language', () => {
    inEveryLanguage('map.house').forEach((_, n) => places.forEach(([a], i) => {
      const one = pressed(a, n);
      expect(one.x >= 0 && one.y >= 0 && rectRight(one) <= MAP_MAIN.w && rectBottom(one) <= MAP_MAIN.h, `${a} ${n} ${JSON.stringify(one)}`).toBe(true);
      for (const [b] of places.slice(i + 1)) expect(overlap(one, pressed(b, n)), `${a} ${b} ${n}`).toBe(false);
    }));
  });

  it('ft_1_19.AC2 a press on the lighthouse, up to its lamp, goes to the plaza', () => {
    const { x, y, w, h } = MAP_PLACES['plaza']!.box;
    expect(MAP_LAMP.x > x && MAP_LAMP.x < x + w && MAP_LAMP.y > y && MAP_LAMP.y < y + h).toBe(true);
  });
});
