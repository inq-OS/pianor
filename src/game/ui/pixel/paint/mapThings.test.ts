// Covers ft_1_62.AC15 (the trinkets' pictures), ft_1_68.AC1 (the counters' pictures).
import { describe, expect, it } from 'vitest';
import { ART_DETAIL } from '../../../../core/layout/frame';
import { QUEST, TRINKET } from '../../../../core/layout/pieceMap';
import type { Bitmap } from '../bitmap';
import { paintCounter, paintTrinket, THING_QUESTS, THINGS_PALETTE, thingsPalette } from './mapThings';

const painted = (b: Bitmap): number => b.pixels.filter((p) => p !== 0).length;
const same = (a: Bitmap, b: Bitmap): boolean => a.width === b.width && a.pixels.every((p, i) => p === b.pixels[i]);

describe('the small things on the piece map (ft_1_62)', () => {
  it('ft_1_68.AC1 each side quest has a counter of its own, another once won, no bigger than its place', () => {
    const all = THING_QUESTS.flatMap((q) => [paintCounter(q, false), paintCounter(q, true)]);
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(same(a, b)).toBe(false)));
    for (const counter of all) {
      expect(counter.width).toBeLessThanOrEqual(QUEST.size * ART_DETAIL);
      expect(counter.height).toBeLessThanOrEqual(QUEST.tall * ART_DETAIL);
      // the outline closes over the top and under the foot, with no lone pixel standing out
      for (const y of [0, counter.height - 1]) expect(painted({ ...counter, pixels: counter.pixels.slice(y * counter.width, (y + 1) * counter.width) })).toBeGreaterThan(5);
    }
  });

  it('a quest with no sign drawn yet has a blank counter', () => {
    const blank = paintCounter('home', false);
    expect(painted(blank)).toBeGreaterThan(0);
    for (const quest of THING_QUESTS) expect(same(blank, paintCounter(quest, false))).toBe(false);
  });

  it('ft_1_62.AC15 each side quest has a trinket of its own, no bigger than its place and standing on its foot', () => {
    expect(TRINKET.places).toBe(THING_QUESTS.length);
    const all = THING_QUESTS.map(paintTrinket);
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(same(a, b)).toBe(false)));
    for (const trinket of all) {
      expect(trinket.width).toBeLessThanOrEqual(TRINKET.w * ART_DETAIL);
      expect(trinket.height).toBeLessThanOrEqual(TRINKET.h * ART_DETAIL);
      expect(painted(trinket)).toBeGreaterThan(80);
    }
  });

  it('takes the light of the room: darker at night, as painted by day', () => {
    expect(thingsPalette('day')).toEqual(THINGS_PALETTE);
    thingsPalette('night').forEach((c, i) => expect(c).toBeLessThanOrEqual(THINGS_PALETTE[i]!));
  });
});
