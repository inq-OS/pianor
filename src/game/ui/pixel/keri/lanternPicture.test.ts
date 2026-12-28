import { beforeAll, describe, expect, it } from 'vitest';
import { lanternPlan } from '../../../../core/layout/lantern';
import { SKY_PHASES } from '../../../../core/sky/skyPhase';
import { PALETTE } from '../palette';
import { packLantern, unpackLantern } from './lanternPack';
import { LANTERN_CLOUDS, LANTERN_FRAMES, LIGHT_LOOKS, lanternPalette, lanternRuns, paintLantern, type LanternPicture } from './lanternPicture';

const plan = lanternPlan();
const { w: W, h: H } = plan.fine;

describe('the painted lantern of Keri\'s lighthouse, the main menu\'s picture (ft_1_07)', () => {
  const pictures = {} as Record<'day' | 'night', LanternPicture>;
  beforeAll(() => {
    for (const phase of ['day', 'night'] as const) pictures[phase] = paintLantern(plan, phase);
  }, 120_000);

  it('the palette is the game\'s own with Keri\'s runs and the lantern\'s iron after it, the same places at every hour', () => {
    for (const phase of SKY_PHASES) {
      const palette = lanternPalette(phase);
      expect(palette.slice(0, PALETTE.length)).toEqual([...PALETTE]);
      expect(palette.length).toBeLessThanOrEqual(256);
      expect(palette.length).toBe(lanternPalette('day').length);
    }
    expect(lanternRuns().iron!.length).toBeGreaterThanOrEqual(5);
  });

  it('one picture in each look of the sea, every pixel painted, the lantern in its iron and grand: a large share of the picture', () => {
    const { frames } = pictures.day;
    expect(frames).toHaveLength(LANTERN_FRAMES);
    for (const frame of frames) {
      expect([frame.width, frame.height]).toEqual([W, H]);
      expect(frame.pixels.every((p) => p >= PALETTE.length && p < pictures.day.palette.length)).toBe(true);
    }
    const iron = new Set(lanternRuns().iron);
    const used = frames[0]!.pixels.filter((p) => iron.has(p)).length;
    expect(used / (W * H)).toBeGreaterThan(0.05);
  });

  it('round the lantern there is only water with rocks in it, nothing of the coast', () => {
    const frame = pictures.day.frames[0]!, runs = lanternRuns();
    const left = Math.floor(plan.lantern.x - plan.lantern.ring);
    const share = (run: readonly number[]) => {
      const set = new Set(run);
      let n = 0;
      for (let y = plan.horizon; y < H; y++) for (let x = 0; x < left; x++) if (set.has(frame.pixels[y * W + x]!)) n++;
      return n / (left * (H - plan.horizon));
    };
    const water = share(runs.sea!), rock = share(runs.crag!);
    expect(water).toBeGreaterThan(0.75);
    expect(rock).toBeGreaterThan(0.05);
    // the rest is the foam at the rocks' feet
    expect(1 - water - rock).toBeLessThan(0.02);
    // most of a rock is dark, as in the 1991 game
    const dark = new Set(runs.crag!.slice(0, runs.crag!.length >> 1)), stone = frame.pixels.filter((p) => runs.crag!.includes(p));
    expect(stone.filter((p) => dark.has(p)).length / stone.length).toBeGreaterThan(0.5);
  });

  it('the looks move the sea, never the sky; the clouds are their own pictures that drift over the bare sky', () => {
    const [a, b] = pictures.day.frames;
    let sky = 0, below = 0;
    for (let i = 0; i < W * H; i++) {
      if (a!.pixels[i] === b!.pixels[i]) continue;
      if (i < (plan.horizon - 2) * W) sky++;
      else below++;
    }
    // most of the sea is lit by the game now (`paint/live.ts`); the looks still roll its swell
    expect(below).toBeGreaterThan(100);
    expect(sky).toBe(0);
    expect(pictures.day.clouds).toHaveLength(LANTERN_CLOUDS.length);
    const cloudy = new Set(lanternRuns().cloud);
    expect(a!.pixels.slice(0, (plan.horizon - 2) * W).some((p) => cloudy.has(p))).toBe(false);
  });

  it('the light is a small glint on the lens by day and burns at night, with its beam out over the sea, flickering through its looks', () => {
    const lit = (p: LanternPicture) => p.light.frames.map((f) => f.pixels.filter((v) => v).length);
    expect(pictures.day.light.frames).toHaveLength(LIGHT_LOOKS);
    expect(Math.max(...lit(pictures.day))).toBeLessThan(120);
    expect(Math.min(...lit(pictures.night))).toBeGreaterThan(1500);
    expect(new Set(lit(pictures.night)).size).toBeGreaterThan(1);
    // the light sits where the plan has it
    const { light } = pictures.night;
    expect(plan.light.x).toBeGreaterThan(light.x);
    expect(plan.light.x).toBeLessThan(light.x + light.frames[0]!.width);
    expect(plan.light.y).toBeGreaterThan(light.y);
    expect(plan.light.y).toBeLessThan(light.y + light.frames[0]!.height);
  });

  it('packed for the build and unpacked in the game, the picture is the same', () => {
    const back = unpackLantern(JSON.parse(JSON.stringify(packLantern(pictures.night))) as ReturnType<typeof packLantern>);
    expect(back.palette).toEqual(pictures.night.palette);
    expect(back.frames.map((f) => [...f.pixels])).toEqual(pictures.night.frames.map((f) => [...f.pixels]));
    expect([...back.light.frames[1]!.pixels]).toEqual([...pictures.night.light.frames[1]!.pixels]);
    expect(back.clouds.map((c) => [c.x, c.y])).toEqual(pictures.night.clouds.map((c) => [c.x, c.y]));
  });
});
