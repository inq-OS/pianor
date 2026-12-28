import { describe, expect, it } from 'vitest';
import { paintSky } from '../../src/game/ui/pixel/keri/kit/sky';
import { SEA_DEEP, seaBody } from '../../src/game/ui/pixel/keri/kit/water';
import { PICTURES, type ToolPicture } from './pictures';

/** The views that look up a tower: the sky stretches up the tall picture (its own palest row lies elsewhere) and no sea shows. */
const LOOKING_UP: ReadonlySet<string> = new Set(['lighthouse-foot', 'lighthouse-back']);
/** The walk round the pier's platform turns its sky and sea with the view (and has no one horizon to measure from), one looks steeply down from its rocks, and under the water there is no sky. */
const NO_LEVEL_SEA: ReadonlySet<string> = new Set(['pier-platform', 'pier-walk', 'pier-down', 'under-water']);
/** The room's windows and the drawn map are not painted at a scene's size or in its runs. */
const SCENES = Object.keys(PICTURES).filter((name) => name !== 'room' && name !== 'map');
const LEVEL = SCENES.filter((name) => !LOOKING_UP.has(name) && !NO_LEVEL_SEA.has(name));

const middle = (of: number[]): number => of.sort((a, b) => a - b)[of.length >> 1]!;

/** The share of the picture's sky pixels that are exactly the shared sky's. */
function sharedSky({ bitmap, runs, horizon }: ToolPicture): number {
  const sky = new Set(runs.sky), want = new Uint8Array(bitmap.width * bitmap.height);
  paintSky((x, y, c) => { want[y * bitmap.width + x] = c; }, runs.sky!, { width: bitmap.width, horizon: horizon! });
  let all = 0, same = 0;
  for (let i = 0; i < horizon! * bitmap.width; i++) if (sky.has(bitmap.pixels[i]!)) { all++; if (bitmap.pixels[i] === want[i]) same++; }
  return same / all;
}

/** How far the sea's middle tone lies from the shared sea's at each depth that shows enough water, along the run (0 to 1). */
function seaOff({ bitmap, runs, horizon }: ToolPicture): { depth: number; off: number }[] {
  const place = new Map(runs.sea!.map((c, i) => [c, i / (runs.sea!.length - 1)]));
  return Array.from({ length: SEA_DEEP }, (_, k) => k + 3).flatMap((depth) => {
    const y = Math.ceil(horizon!) + depth, tones: number[] = [];
    if (y >= bitmap.height) return [];
    for (let x = 0; x < bitmap.width; x++) { const at = place.get(bitmap.pixels[y * bitmap.width + x]!); if (at !== undefined) tones.push(at); }
    return tones.length < 100 ? [] : [{ depth, off: middle(tones) - seaBody(depth) }];
  });
}

describe('one sky and one sea over all of Keri (art-direction rule 27)', () => {
  it.each(LEVEL)('%s has the shared sky and the shared sea by day', (name) => {
    const picture = PICTURES[name]!('day');
    expect(sharedSky(picture)).toBeGreaterThan(0.95);
    // the shallows and the light's road are paler, and only reflections are a little darker: no scene has a dark band of its own
    for (const { depth, off } of seaOff(picture)) {
      expect(off, `${name}, ${depth} rows under the horizon`).toBeGreaterThan(-0.15);
      expect(off, `${name}, ${depth} rows under the horizon`).toBeLessThan(0.32);
    }
  });

  it.each([...SCENES.filter((name) => name !== 'under-water'), 'room'])('%s has a sky of small steps, as fine as the palettes leave room for: no bands', (name) => {
    expect(PICTURES[name]!('day').runs.sky!.length).toBeGreaterThanOrEqual(13);
  });
});
