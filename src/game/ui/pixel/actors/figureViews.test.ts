import { describe, expect, it } from 'vitest';
import type { ActorState } from '../../../../core/scene/actor';
import { lookFromFeatures, SAMPLE_CHILDREN, SAMPLE_PEOPLE } from './features';
import { FIGURE_GRID, figureFrames, type FigureFrame, type FigureOptions } from './figure';
import { walkerFrames, WALKER_FRAMES, type WalkerView } from './mapWalker';

/** The template character walking away, coming nearer and seated, and the small one that walks the map (ft_1_24, d144). */

const PEOPLE = [...SAMPLE_PEOPLE, ...SAMPLE_CHILDREN].filter(({ features }) => features.kind !== 'ghost');
const FISHERMAN = { ...SAMPLE_PEOPLE[4]!.features, held: 'rod' } as const;

function box(f: { w: number; h: number; rgba: Uint8Array }): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = f.w, maxX = -1, minY = f.h, maxY = -1;
  for (let y = 0; y < f.h; y++)
    for (let x = 0; x < f.w; x++)
      if (f.rgba[(y * f.w + x) * 4 + 3]) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  return { minX, maxX, minY, maxY };
}
const height = (f: FigureFrame): number => { const b = box(f); return b.maxY - b.minY + 1; };
const colours = (rgba: Uint8Array): Set<number> => { const c = new Set<number>(); for (let i = 0; i < rgba.length; i += 4) if (rgba[i + 3]) c.add((rgba[i]! << 16) | (rgba[i + 1]! << 8) | rgba[i + 2]!); return c; };

describe('a person seen from the front and from behind', () => {
  it('walks in step with the side view: as many frames, the same height, on the same ground', () => {
    for (const { name, features } of PEOPLE) {
      const bare = { ...features, held: 'none' };
      const side = figureFrames(bare, 'walk');
      for (const facing of ['toward', 'away'] as const) {
        const frames = figureFrames(bare, 'walk', { facing });
        expect(frames.length).toBe(side.length);
        frames.forEach((f, i) => {
          expect(f.anchor).toEqual(side[i]!.anchor);
          expect(Math.abs(height(f) - height(side[i]!)), `${name} ${facing} ${i}`).toBeLessThanOrEqual(4 * FIGURE_GRID);
          expect(Math.abs(box(f).maxY - f.anchor.y), `${name} ${facing} ${i}`).toBeLessThanOrEqual(2 * FIGURE_GRID);
          const b = box(f);
          expect(b.minX).toBeGreaterThanOrEqual(2);
          expect(b.maxX).toBeLessThan(f.w - 2);
        });
      }
    }
  });

  it('keeps its proportions at a far place: every view fits the frame at half and at one and a half size', () => {
    for (const scale of [0.5, 1.5])
      for (const options of [{}, { facing: 'toward' }, { facing: 'away' }] satisfies FigureOptions[]) {
        const full = height(figureFrames({}, 'walk', options)[0]!);
        const f = figureFrames({}, 'walk', { ...options, scale })[0]!;
        expect(height(f) / full).toBeGreaterThan(scale * 0.88);
        expect(height(f) / full).toBeLessThan(scale * 1.14);
      }
  });

  it('takes a step from the side as long as its size asks', () => {
    // how far the lowest rows, the feet, reach from the first to the last pixel in the widest step
    const step = (scale: number): number => Math.max(...figureFrames({ held: 'none' }, 'walk', { scale }).map((f) => {
      let from = f.w, to = -1;
      for (let y = f.anchor.y - Math.round(6 * scale); y <= f.anchor.y; y++) for (let x = 0; x < f.w; x++) if (f.rgba[(y * f.w + x) * 4 + 3]) { from = Math.min(from, x); to = Math.max(to, x); }
      return to - from + 1;
    }));
    expect(Math.abs(step(0.5) / step(1) - 0.5)).toBeLessThan(0.1);
  });

  it('shows no face from behind, and both feet take the step in turn', () => {
    const eye = 0x1a100c;
    expect(colours(figureFrames({}, 'idle', { facing: 'toward' })[0]!.rgba).has(eye)).toBe(true);
    expect(colours(figureFrames({}, 'idle', { facing: 'away' })[0]!.rgba).has(eye)).toBe(false);
    const steps = figureFrames({}, 'walk', { facing: 'away' }).map((f) => Buffer.from(f.rgba).toString('base64'));
    expect(new Set(steps).size).toBeGreaterThanOrEqual(4);
  });
});

describe('a bald head with a fringe of hair', () => {
  it('has its hair down to the collar behind, so no bare neck looks like a face', () => {
    const look = lookFromFeatures(FISHERMAN);
    const skin = new Set<number>(look.ramps.skin), coat = new Set<number>(look.ramps.top);
    for (const scale of [1, 2])
      for (const f of figureFrames(FISHERMAN, 'walk', { facing: 'away', scale })) {
        const b = box({ ...f, h: Math.round(f.h * 0.3) }), middle = f.anchor.x;
        for (let x = middle - 2 * FIGURE_GRID; x <= middle + 2 * FIGURE_GRID; x++)
          for (let y = b.minY; y < f.anchor.y; y++) {
            const i = (y * f.w + x) * 4, c = (f.rgba[i]! << 16) | (f.rgba[i + 1]! << 8) | f.rgba[i + 2]!;
            if (f.rgba[i + 3] && coat.has(c)) break;
            expect(f.rgba[i + 3]! > 0 && skin.has(c), `size ${scale}, ${x},${y}`).toBe(false);
          }
      }
  });
});

describe('a bald head from the side', () => {
  it('has the same hair down the nape: its lowest lock lies on the collar', () => {
    const bare = { ...FISHERMAN, beard: 'none', held: 'none' }, look = lookFromFeatures(bare);
    const hair = new Set<number>(look.ramps.hair), coat = new Set<number>(look.ramps.top);
    for (const scale of [1, 2])
      for (const f of figureFrames(bare, 'walk', { scale })) {
        const at = (x: number, y: number): number => { const i = (y * f.w + x) * 4; return f.rgba[i + 3] ? (f.rgba[i]! << 16) | (f.rgba[i + 1]! << 8) | f.rgba[i + 2]! : -1; };
        let touches = 0;
        for (let x = 0; x < f.w; x++) for (let y = 0; y < f.anchor.y; y++) if (hair.has(at(x, y)) && coat.has(at(x, y + 1))) touches++;
        expect(touches, `size ${scale}`).toBeGreaterThanOrEqual(FIGURE_GRID);
      }
  });
});

describe('a person on the brink of a floor, seen over it', () => {
  it('sits with the back to the viewer, no legs in sight, and the head turned to the side', () => {
    const look = lookFromFeatures({ ...FISHERMAN, held: 'none' });
    const [f] = figureFrames(look, 'idle', { seat: 'brink' }), b = box(f!), stands = box(figureFrames(look, 'idle')[0]!);
    const has = (ramp: readonly number[]): boolean => { for (let i = 0; i < f!.rgba.length; i += 4) if (f!.rgba[i + 3] && ramp.includes((f!.rgba[i]! << 16) | (f!.rgba[i + 1]! << 8) | f!.rgba[i + 2]!)) return true; return false; };
    expect(has(look.ramps.feet)).toBe(false);
    expect(b.maxY - f!.anchor.y).toBeLessThanOrEqual(FIGURE_GRID);
    expect((b.maxY - b.minY) / (stands.maxY - stands.minY)).toBeLessThan(0.7);
    // the nose reaches out past the face on one side only
    const face = box({ ...f!, h: Math.round(b.minY + (b.maxY - b.minY) * 0.4) });
    expect(face.maxX - f!.anchor.x).toBeGreaterThan(f!.anchor.x - face.minX);
  });

  it('holds a rod out over the water, its line and float beside him, whole in the frame at any size', () => {
    for (const scale of [1, 1.85]) for (const f of figureFrames(FISHERMAN, 'talk', { seat: 'brink', scale })) {
      const b = box(f), bare = box(figureFrames({ ...FISHERMAN, held: 'none' }, 'talk', { seat: 'brink', scale })[0]!);
      expect(b.minY).toBeGreaterThan(0);
      expect(b.minY).toBeLessThan(bare.minY);
      expect(f.w - 1 - b.maxX).toBeGreaterThanOrEqual(FIGURE_GRID);
    }
  });
});

describe('a seated person', () => {
  it('sits on a log with the feet on the ground, lower than standing', () => {
    for (const { name, features } of PEOPLE) {
      const stand = figureFrames({ ...features, held: 'none' }, 'idle')[0]!;
      for (const state of ['idle', 'talk', 'listen'] as ActorState[])
        for (const f of figureFrames({ ...features, held: 'none' }, state, { seat: 'log' })) {
          expect(box(f).maxY, `${name} ${state}`).toBe(f.anchor.y);
          expect(height(f)).toBeLessThan(height(stand) * 0.88);
        }
    }
  });

  it('hangs the legs over a ledge, and the fishing line reaches the water below it', () => {
    const [f] = figureFrames(FISHERMAN, 'idle', { seat: 'ledge', water: 90 });
    expect(Math.abs(box(f!).maxY - f!.anchor.y - 90)).toBeLessThanOrEqual(2 * FIGURE_GRID);
    const [bare] = figureFrames({ ...FISHERMAN, held: 'none' }, 'idle', { seat: 'ledge' });
    expect(box(bare!).maxY - bare!.anchor.y).toBeGreaterThan(10);
  });
});

describe('a fish held out on a stick', () => {
  it('is whole inside the frame, standing, walking and seated, at every size', () => {
    for (const scale of [0.31, 0.5, 1, 1.5, 2])
      for (const seat of ['none', 'log', 'ledge'] as const)
        for (const state of ['idle', 'walk', 'talk', 'listen'] as ActorState[])
          for (const f of figureFrames({ ...FISHERMAN, held: 'fish' }, state, { scale, ...(seat === 'none' ? {} : { seat }) }))
            expect(f.w - 1 - box(f).maxX, `${state} ${seat} ${scale}`).toBeGreaterThanOrEqual(FIGURE_GRID);
  });
});

describe('the small figure that walks the map', () => {
  it('is a speck of about 4 by 8 fine pixels, a child a row shorter, with its feet on the last row in every view', () => {
    const size = (features: Record<string, string>, view: WalkerView): { w: number; h: number } => {
      const frames = walkerFrames(lookFromFeatures(features), view);
      expect(frames).toHaveLength(WALKER_FRAMES);
      expect(frames[0]!.rgba).not.toEqual(frames[1]!.rgba);
      for (const f of frames) expect(box(f).maxY).toBe(f.h - 1);
      const b = box(frames[0]!);
      return { w: (b.maxX - b.minX + 1) * FIGURE_GRID, h: (b.maxY - b.minY + 1) * FIGURE_GRID };
    };
    for (const view of ['side', 'toward', 'away'] as const) {
      expect(size({ headwear: 'beanie' }, view)).toEqual({ w: 4, h: 8 });
      expect(size({ age: 'child' }, view)).toEqual({ w: 4, h: 6 });
    }
  });

  it('tells people apart by the hat and the coat: both show in every view', () => {
    const look = lookFromFeatures({ headwear: 'beanie', accentColour: 'red', topColour: 'mustard', top: 'sweater' });
    for (const view of ['side', 'toward', 'away'] as const)
      for (const f of walkerFrames(look, view)) {
        expect(colours(f.rgba).has(look.ramps.accent[2])).toBe(true);
        expect(colours(f.rgba).has(look.ramps.top[2])).toBe(true);
      }
  });
});
