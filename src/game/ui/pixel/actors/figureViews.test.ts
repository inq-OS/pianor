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

/** The columns of the pixels of `ramp` between two rows. */
function columns(f: FigureFrame, ramp: readonly number[], from: number, to: number): number[] {
  const xs: number[] = [];
  for (let y = Math.max(0, Math.round(from)); y < Math.min(f.h, to); y++) for (let x = 0; x < f.w; x++) {
    const o = (y * f.w + x) * 4;
    if (f.rgba[o + 3] && ramp.includes((f.rgba[o]! << 16) | (f.rgba[o + 1]! << 8) | f.rgba[o + 2]!)) xs.push(x);
  }
  return xs;
}
const mean = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('a person seen from the side', () => {
  it('faces one way with the whole body, standing and in every seat: the eye, the open front of the coat, the knees', () => {
    const look = lookFromFeatures({ ...FISHERMAN, held: 'none', top: 'coat', belly: 'none' });
    for (const scale of [1, 2]) for (const seat of [undefined, 'log', 'ledge'] as const) {
      const f = figureFrames(look, 'idle', { scale, ...(seat ? { seat } : {}) })[0]!, b = box(f), chin = b.minY + 21 * scale;
      const middle = (ramp: readonly number[], from: number, to: number): number => mean(columns(f, ramp, from, to));
      expect(middle([0x1a100c], b.minY, chin), `eye ${seat} ${scale}`).toBeGreaterThan(middle([...look.ramps.skin, ...look.ramps.hair], b.minY, chin));
      expect(middle(look.ramps.accent, chin, chin + 10 * scale), `chest ${seat} ${scale}`).toBeGreaterThan(middle(look.ramps.top, chin, chin + 10 * scale));
      if (seat) expect(Math.max(...columns(f, look.ramps.bottom, chin, f.h)), `knees ${seat} ${scale}`).toBeGreaterThan(Math.max(...columns(f, look.ramps.top, chin, f.h)));
    }
  });

  it('holds a rod seated with both hands before the sleeves, neither lying on the other arm', () => {
    const look = lookFromFeatures({ ...FISHERMAN, top: 'coat' });
    const f = figureFrames(look, 'idle', { seat: 'ledge', scale: 2 })[0]!, chin = f.anchor.y - 22 * 2;
    const hands = columns(f, look.ramps.skin, chin, f.anchor.y);
    expect(hands.length).toBeGreaterThan(60);
    expect(Math.min(...hands)).toBeGreaterThan(mean(columns(f, look.ramps.accent, chin, f.anchor.y)));
  });
});

describe('boots', () => {
  it('stand apart from each other, on a slim person too', () => {
    for (const { name, features } of PEOPLE.filter((p) => p.features.feet === 'boots')) {
      const look = lookFromFeatures({ ...features, held: 'none', top: 'shirt', bottom: 'trousers' }), f = figureFrames(look, 'idle', { scale: 2 })[0]!, tall = f.anchor.y - box(f).minY;
      const gap = (y: number): boolean => { const xs = [...new Set(columns(f, look.ramps.feet, y, y + 1))].sort((a, b) => a - b); return xs.some((x, i) => i > 0 && x - xs[i - 1]! > 1); };
      for (let y = f.anchor.y - Math.round(tall * 0.13); y < f.anchor.y - Math.round(tall * 0.06); y++) expect(gap(y), `${name} row ${f.anchor.y - y}`).toBe(true);
    }
  });
});

describe('a waistcoat from behind', () => {
  it('is one plain piece with no slit in it', () => {
    const look = lookFromFeatures({ ...SAMPLE_PEOPLE[5]!.features, neckwear: 'none' }), f = figureFrames(look, 'idle', { facing: 'away', scale: 2 })[0]!;
    const tall = f.anchor.y - box(f).minY;
    expect(columns(f, look.ramps.trim, box(f).minY + tall * 0.3, box(f).minY + tall * 0.44)).toEqual([]);
  });
});

describe('a rod held up over the water by one who sits on a ledge', () => {
  it('ends just over the cap, its float hanging clear of the boots, whole in the frame at any size', () => {
    for (const scale of [0.33, 1, 1.5]) for (const f of figureFrames(FISHERMAN, 'talk', { seat: 'ledge', scale })) {
      const b = box(f), bare = box(figureFrames({ ...FISHERMAN, held: 'none' }, 'talk', { seat: 'ledge', scale })[0]!), cast = Math.max(1, scale);
      expect(b.minY).toBeGreaterThan(0);
      expect(b.minY).toBeLessThan(bare.minY);
      expect(bare.minY - b.minY, `size ${scale}`).toBeLessThan(20 * cast);
      expect(b.maxX).toBeGreaterThanOrEqual(bare.maxX);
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

describe('a guitar on the lap of one who sits', () => {
  const HAT = SAMPLE_PEOPLE[5]!.features;
  it('is held before the body, inside the frame, and the hand moves on the strings while it is played', () => {
    for (const scale of [0.33, 0.6, 1.5]) {
      const [bare] = figureFrames({ ...HAT, held: 'none' }, 'idle', { seat: 'ledge', scale }), frames = figureFrames({ ...HAT, held: 'guitar', heldColour: 'tan' }, 'play', { seat: 'ledge', scale });
      for (const f of frames) {
        // the neck reaches out before the knees' side of the body, and is not cut off by the frame
        expect(box(f).maxX).toBeLessThan(f.w - 1);
        expect(f.anchor).toEqual(expect.objectContaining({ x: bare!.anchor.x }));
      }
      if (scale >= 1) expect(new Set(frames.map((f) => Buffer.from(f.rgba).toString('base64'))).size).toBeGreaterThan(1);
    }
  });
});

describe('an accordion worn before the chest', () => {
  const RED = lookFromFeatures({ held: 'accordion', heldColour: 'scarlet' });
  const widest = (f: FigureFrame): number => box(f).maxX;

  it('ft_1_82.AC28 stays inside its frame at every size and from every side, standing, playing, walking and talking', () => {
    expect(RED.held).toBe('accordion');
    for (const scale of [0.5, 1, 1.5])
      for (const facing of ['side', 'toward', 'away'] as const)
        for (const state of ['idle', 'play', 'walk', 'talk'] as const satisfies readonly ActorState[])
          figureFrames({ held: 'accordion', heldColour: 'scarlet' }, state, { scale, ...(facing === 'side' ? {} : { facing }) }).forEach((f, i) => {
            const b = box(f), name = `${facing} ${state} ${scale} ${i}`;
            expect(b.minX, name).toBeGreaterThanOrEqual(1);
            expect(b.maxX, name).toBeLessThan(f.w - 1);
          });
  });

  it('ft_1_82.AC28 is drawn out and pressed in again as it plays', () => {
    const frames = figureFrames({ held: 'accordion', heldColour: 'scarlet' }, 'play'), wide = frames.map(widest);
    expect(frames.length).toBe(4);
    expect(wide[2]! - wide[0]!).toBeGreaterThanOrEqual(3);
    expect(wide[1]).toBeLessThan(wide[2]!);
    expect(wide[3]).toBeLessThan(wide[2]!);
  });
});
