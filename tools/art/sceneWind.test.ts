import { describe, expect, it } from 'vitest';
import { DOCKS } from '../../src/core/layout/docks';
import { DOCKS_HUT_HEADING, DOCKS_HUT_INSIDE_HEADING, DOCKS_HUT_WAY } from '../../src/core/layout/docksHut';
import { LIGHTHOUSE_HEADINGS } from '../../src/core/layout/lighthouseFoot';
import { PIER_FRONT, PIER_HEADING, PIER_PLATFORM_HEADING, PIER_STANDS } from '../../src/core/layout/pier';
import { PLAZA_HEADING } from '../../src/core/layout/plaza';
import { ROOM_WAY } from '../../src/core/layout/room';
import { windWay } from '../../src/core/sky/wind';
import { SCENE_LIVES } from '../../src/game/adventure/sceneLife';
import { footView } from '../../src/game/ui/pixel/keri/footSet';
import { insideView } from '../../src/game/ui/pixel/keri/hutInside';
import { hutView } from '../../src/game/ui/pixel/keri/hutPicture';
import { pierView } from '../../src/game/ui/pixel/keri/pierShape';
import { lookOver } from '../../src/game/ui/pixel/keri/plazaPicture';

/** The bearing a painter's camera looks along, from its right hand; `north` is where the plan's `z` points. */
const looksAlong = ({ right }: { right: readonly number[] }, north = 0): number => (Math.atan2(right[0]!, right[2]!) * 180) / Math.PI - 90 + north;
/** How far apart two bearings are, in degrees. */
const apart = (a: number, b: number): number => Math.abs(((((a - b) % 360) + 540) % 360) - 180);

describe('one wind blows over all of Keri\'s scenes (ft_1_14.AC9)', () => {
  it('ft_1_14.AC9 each view\'s bearing is the one its painter\'s camera looks along', () => {
    expect(apart(looksAlong(lookOver()), PLAZA_HEADING)).toBeLessThan(2);
    expect(apart(looksAlong(footView()), LIGHTHOUSE_HEADINGS.doors)).toBeLessThan(2);
    expect(apart(LIGHTHOUSE_HEADINGS.doors, LIGHTHOUSE_HEADINGS.back)).toBe(180);
    expect(apart(looksAlong(hutView(), DOCKS.heading), DOCKS_HUT_HEADING)).toBeLessThan(2);
    expect(apart(looksAlong(insideView(), DOCKS.heading), DOCKS_HUT_INSIDE_HEADING)).toBeLessThan(2);
    expect(apart(looksAlong(pierView()), PIER_HEADING)).toBeLessThan(2);
    // before her, at the walk's front, one looks from where her face looks back at her
    expect(apart(90 - (PIER_STANDS[PIER_FRONT].at + 180), PIER_PLATFORM_HEADING)).toBeLessThan(2);
    expect(windWay(DOCKS_HUT_INSIDE_HEADING)).toBe(DOCKS_HUT_WAY);
  });

  it('ft_1_14.AC9 the clouds go to the left on the knoll, over the plaza and behind the docks\' hut, and to the right only where one looks north', () => {
    const ways = Object.fromEntries(Object.entries(SCENE_LIVES).map(([id, { way }]) => [id, way]));
    expect(ROOM_WAY).toBe(-1);
    expect(ways).toEqual({ knoll: -1, plaza: -1, 'docks-hut': -1, 'docks-hut-inside': -1, crossroads: -1, 'lighthouse-foot': -1, 'lighthouse-back': 1, docks: 1, pier: 1, 'pier-platform': 1, 'pier-down': 1, 'under-water': -1 });
  });
});
