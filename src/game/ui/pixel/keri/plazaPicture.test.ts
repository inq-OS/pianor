import { beforeAll, describe, expect, it } from 'vitest';
import keriJson from '../../../../../content/world/keri.json';
import { plazaPlan } from '../../../../core/layout/plaza';
import { SKY_PHASES } from '../../../../core/sky/skyPhase';
import { loadWorld } from '../../../../core/world/world';
import { PALETTE } from '../palette';
import { LIVE } from '../paint/live';
import { packPlaza, unpackPlaza } from './plazaPack';
import { paintPlaza, plazaPalette, plazaRuns, type PlazaPicture } from './plazaPicture';

const KERI = loadWorld(keriJson);
const plan = plazaPlan();
const { w: W, h: H } = plan.fine;

describe('the painted village plaza (ft_1_19)', () => {
  const pictures = {} as Record<'day' | 'dusk' | 'night' | 'planted', PlazaPicture>;
  beforeAll(() => {
    for (const phase of ['day', 'dusk', 'night'] as const) pictures[phase] = paintPlaza(KERI, plan, phase);
    pictures.planted = paintPlaza(KERI, plan, 'day', 'grown');
  }, 120_000);
  /** How many pixels of a run lie in a box of the picture. */
  const count = (p: PlazaPicture, run: string, x0 = 0, y0 = 0, x1 = W, y1 = H): number => {
    const places = new Set(plazaRuns()[run]);
    let n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (places.has(p.frames[0]!.pixels[y * W + x]!)) n++;
    return n;
  };

  it('ft_1_19.AC5 the palette keeps its places at every hour and fits a byte', () => {
    for (const phase of SKY_PHASES) {
      expect(plazaPalette(phase).slice(0, PALETTE.length)).toEqual([...PALETTE]);
      expect(plazaPalette(phase).length).toBeLessThanOrEqual(256);
      expect(plazaPalette(phase).length).toBe(plazaPalette('day').length);
    }
  });

  it('ft_1_19.AC1 one picture with every pixel painted, its sky bare: the clouds are their own pictures and pass behind the lighthouse', () => {
    const { frames, fore, clouds, palette } = pictures.day;
    expect(frames).toHaveLength(1);
    expect([frames[0]!.width, frames[0]!.height]).toEqual([W, H]);
    expect(frames[0]!.pixels.every((p) => p >= PALETTE.length && p < palette.length)).toBe(true);
    expect(count(pictures.day, 'cloud', 0, 0, 540, plan.horizon)).toBe(0);
    expect(clouds.length).toBeGreaterThanOrEqual(2);
    for (const c of clouds) expect(c.y + c.bitmap.height).toBeLessThanOrEqual(plan.horizon);
    // only the lighthouse stands before the sky, at the right
    expect(fore.x).toBeGreaterThan(W * 0.8);
    expect(fore.x + fore.frames[0]!.width).toBe(W);
  });

  it('the lighthouse stands behind the side building: its foot never shows on the blue roof', () => {
    expect(count(pictures.day, 'crag', 526, 196, 548, 204)).toBe(0);
  });

  it('ft_1_19.AC11 the sea\'s strokes are lit by the game, only where open sea shows', () => {
    const { layers } = pictures.day.water, up = layers.frames[LIVE.up]!;
    let strokes = 0, low = 0;
    up.pixels.forEach((c, i) => { if (c) { strokes++; if (layers.y + Math.floor(i / up.width) > 190) low++; } });
    expect(strokes).toBeGreaterThan(400);
    expect(low).toBe(0);
  });

  it('ft_1_19.AC13 every carnival flag is painted on its own for the wind, with the ropes apart; none is left in the still picture', () => {
    const { flags, ropes } = pictures.day;
    expect(flags).toHaveLength(35);
    for (const f of flags) {
      expect(f.x + f.bitmap.width).toBeLessThanOrEqual(W);
      expect(f.bitmap.pixels.some((p) => p)).toBe(true);
    }
    expect(ropes.frames[0]!.width).toBeGreaterThan(W * 0.8);
    // the near left corner is meadow under its flags: nothing of a flag's red there
    expect(count(pictures.day, 'tile', 0, 300, 230, H)).toBe(0);
  });

  it('ft_1_19.AC5 by night lamplight falls on the paving from the red shed and the cinema; by day no lamp burns, and at dusk only the panes glow', () => {
    expect(count(pictures.day, 'lamp')).toBe(0);
    expect(count(pictures.dusk, 'lamp')).toBe(0);
    expect(count(pictures.night, 'lamp')).toBeGreaterThan(6000);
    const shed = [318, 188, 408, 216] as const;
    expect(count(pictures.day, 'ember', ...shed)).toBe(0);
    for (const hour of ['dusk', 'night'] as const) expect(count(pictures[hour], 'ember', ...shed)).toBeGreaterThan(120);
    // the lighthouse's own windows, the boarded house and the boat shed stay dark
    for (const box of [[560, 60, W, 170], [530, 205, W, 300], [110, 225, 240, 268]] as const) expect(count(pictures.night, 'ember', ...box)).toBe(0);
    // no lamplight on the boat shed's gable: through its open door it would look lit inside
    expect(count(pictures.night, 'lamp', 196, 190, 264, 244)).toBe(0);
  });

  it('the bed waits for a tree: a grown one stands in it and changes nothing far from it but its shade', () => {
    const bare = pictures.day.frames[0]!.pixels, grown = pictures.planted.frames[0]!.pixels;
    let near = 0, far = 0;
    bare.forEach((c, i) => {
      if (c === grown[i]) return;
      if (Math.abs((i % W) - plan.bed.x) < 110 && Math.floor(i / W) > 180) near++;
      else far++;
    });
    expect(near).toBeGreaterThan(2500);
    expect(far).toBe(0);
  });

  it('ft_1_24.AC7 packs into text and comes back the same', () => {
    for (const phase of ['day', 'night'] as const) expect(unpackPlaza(packPlaza(pictures[phase]))).toEqual(pictures[phase]);
  });
});
