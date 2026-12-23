import { describe, expect, it } from 'vitest';
import type { ActorState } from '../../../../core/scene/actor';
import { FEATURE_SET, generateFeatures, lookFromFeatures, SAMPLE_CHILDREN, SAMPLE_PEOPLE, unknownFeatures, type FeatureKey } from './features';
import { FIGURE_GRID, figureFrames, templateActorNumbers, type FigureFrame } from './figure';
import { BODY_A, BODY_CHILD } from './figureModel';
import { ghostly, ramp } from './ramps';
import { TEMPLATE_STATES } from './states';

/** The template character (d142, d144): one body, drawn on MI2's grid, every look from features. */

const STATES = Object.keys(TEMPLATE_STATES) as ActorState[];
const opaque = (f: FigureFrame, x: number, y: number): boolean => f.rgba[(y * f.w + x) * 4 + 3]! > 0;

function box(f: FigureFrame): { minX: number; maxX: number; minY: number; maxY: number; count: number } {
  let minX = f.w, maxX = -1, minY = f.h, maxY = -1, count = 0;
  for (let y = 0; y < f.h; y++)
    for (let x = 0; x < f.w; x++)
      if (opaque(f, x, y)) {
        count++;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
  return { minX, maxX, minY, maxY, count };
}

/** Every block of the grid is one colour: the figure is cast at MI2's resolution, never finer. */
function onGrid(f: FigureFrame): boolean {
  const g = FIGURE_GRID;
  for (let y = 0; y < f.h; y++)
    for (let x = 0; x < f.w; x++) {
      const at = (y * f.w + x) * 4;
      const corner = (Math.floor(y / g) * g * f.w + Math.floor(x / g) * g) * 4;
      for (let c = 0; c < 4; c++) if (f.rgba[at + c] !== f.rgba[corner + c]) return false;
    }
  return true;
}

const same = (a: FigureFrame[], b: FigureFrame[]): boolean =>
  a.length === b.length && a.every((f, i) => Buffer.from(f.rgba).equals(Buffer.from(b[i]!.rgba)));

describe('the template character', () => {
  it('draws every sample person in every state on MI2\'s grid, standing at the anchor, clear of the frame\'s edge', () => {
    for (const { name, features } of SAMPLE_PEOPLE) {
      const numbers = templateActorNumbers(features);
      for (const state of STATES) {
        const frames = figureFrames(features, state);
        expect(frames.length, `${name} ${state}`).toBe(numbers.states[state].frames);
        for (const f of frames) {
          expect({ w: f.w, h: f.h }).toEqual(numbers.size);
          expect(f.anchor).toEqual(numbers.anchor);
          const b = box(f);
          expect(b.count, `${name} ${state}`).toBeGreaterThan(400);
          // the feet stand on the anchor's row (a ghost fades out above it)
          if (features.kind === 'ghost') expect(b.maxY).toBeLessThanOrEqual(f.anchor.y);
          else expect(b.maxY, `${name} ${state}`).toBe(f.anchor.y);
          expect(b.minX).toBeGreaterThanOrEqual(2);
          expect(b.minY).toBeGreaterThanOrEqual(2);
          expect(b.maxX).toBeLessThan(f.w - 2);
          expect(onGrid(f), `${name} ${state}`).toBe(true);
        }
      }
    }
  });

  it('is the same person, byte for byte, from the same features or the same seed', () => {
    const teacher = SAMPLE_PEOPLE[0]!.features;
    expect(same(figureFrames(teacher, 'talk'), figureFrames({ ...teacher }, 'talk'))).toBe(true);
    expect(generateFeatures('walker-7')).toEqual(generateFeatures('walker-7'));
    const people = new Set(Array.from({ length: 20 }, (_, i) => JSON.stringify(generateFeatures(i))));
    expect(people.size).toBe(20);
  });

  it('draws every option of every feature, and each shape option changes the picture', () => {
    const plain = figureFrames({}, 'idle')[0]!;
    const shapes: FeatureKey[] = ['skin', 'hair', 'headwear', 'beard', 'nose', 'face', 'top', 'bottom', 'feet', 'neckwear', 'held', 'pocket', 'build', 'height', 'belly', 'stoop', 'kind', 'age'];
    for (const key of Object.keys(FEATURE_SET) as FeatureKey[])
      for (const value of FEATURE_SET[key] as readonly string[]) {
        const f = figureFrames({ [key]: value }, 'idle')[0]!;
        expect(box(f).count, `${key}: ${value}`).toBeGreaterThan(400);
        expect(onGrid(f)).toBe(true);
        const isDefault = Buffer.from(f.rgba).equals(Buffer.from(plain.rgba));
        if (shapes.includes(key) && JSON.stringify(lookFromFeatures({ [key]: value })) !== JSON.stringify(lookFromFeatures({})))
          expect(isDefault, `${key}: ${value}`).toBe(false);
      }
    // It paints every option of every feature: alone it takes seconds, but beside the picture tests on a busy runner it passed 30 s.
  }, 120_000);

  it('draws the defaults for an unknown feature and names it for a content check', () => {
    const odd = { hair: 'mohawk', wings: 'yes', top: 'coat' };
    expect(unknownFeatures(odd)).toEqual(['hair: mohawk', 'wings: yes']);
    expect(lookFromFeatures(odd).hair).toBe(lookFromFeatures({}).hair);
    expect(lookFromFeatures(odd).top).toBe('coat');
    expect(unknownFeatures(SAMPLE_PEOPLE[1]!.features)).toEqual([]);
  });

  it('generates islanders from the feature set, never a ghost, a held thing or a pocket', () => {
    for (let i = 0; i < 60; i++) {
      const f = generateFeatures(i);
      expect(unknownFeatures(f)).toEqual([]);
      expect(f.kind ?? 'living').toBe('living');
      expect(f.held ?? 'none').toBe('none');
      expect(f.pocket ?? 'none').toBe('none');
    }
  });

  it('plays only with an instrument; anyone else stays idle', () => {
    const visitor = SAMPLE_PEOPLE[3]!.features;
    const guard = SAMPLE_PEOPLE[1]!.features;
    expect(same(figureFrames(visitor, 'play'), figureFrames(visitor, 'idle'))).toBe(true);
    expect(templateActorNumbers(visitor).states.play).toEqual({ frames: 4, fps: TEMPLATE_STATES.idle.fps, loop: true });
    expect(templateActorNumbers(guard).states.play).toEqual({ frames: 4, fps: 4, loop: true });
    expect(same(figureFrames(guard, 'play'), figureFrames(guard, 'idle'))).toBe(false);
  });

  it('takes the scene\'s hour light, as the pictures do; a ghost keeps its own glow', () => {
    const farmer = SAMPLE_PEOPLE[5]!.features;
    const ghost = SAMPLE_PEOPLE[2]!.features;
    expect(same(figureFrames(farmer, 'idle', { hour: 'day' }), figureFrames(farmer, 'idle'))).toBe(true);
    const night = figureFrames(farmer, 'idle', { hour: 'night' })[0]!;
    expect(same([night], figureFrames(farmer, 'idle').slice(0, 1))).toBe(false);
    expect(box(night).count).toBe(box(figureFrames(farmer, 'idle')[0]!).count);
    expect(same(figureFrames(ghost, 'idle', { hour: 'night' }), figureFrames(ghost, 'idle'))).toBe(true);
  });

  it('draws the sample children in every state on MI2\'s grid, standing at the anchor, clear of the frame\'s edge (d154)', () => {
    for (const { name, features } of SAMPLE_CHILDREN) {
      expect(unknownFeatures(features), name).toEqual([]);
      const numbers = templateActorNumbers(features);
      for (const state of STATES)
        for (const f of figureFrames(features, state)) {
          expect({ w: f.w, h: f.h }).toEqual(numbers.size);
          const b = box(f);
          expect(b.count, `${name} ${state}`).toBeGreaterThan(250);
          expect(b.maxY, `${name} ${state}`).toBe(f.anchor.y);
          expect(b.minX).toBeGreaterThanOrEqual(2);
          expect(b.maxX).toBeLessThan(f.w - 2);
          expect(onGrid(f), `${name} ${state}`).toBe(true);
        }
    }
  });

  it('draws a child about two thirds of a grown-up\'s height, with a grown-up\'s head: about three heads tall (d154)', () => {
    const height = (features: Record<string, string>) => { const b = box(figureFrames(features, 'idle')[0]!); return b.maxY - b.minY + 1; };
    const ratio = height({ age: 'child' }) / height({});
    expect(ratio).toBeGreaterThan(0.6);
    expect(ratio).toBeLessThan(0.75);
    const heads = (body: typeof BODY_A) => (body.foot + body.leg + body.torso + body.neck + body.head) / body.head;
    expect(heads(BODY_CHILD)).toBeGreaterThan(2.9);
    expect(heads(BODY_CHILD)).toBeLessThan(3.4);
    expect(heads(BODY_A)).toBeGreaterThan(4.3);
    // the student's body by default, any body when asked
    expect(same(figureFrames({ age: 'child' }, 'idle'), figureFrames({ age: 'child' }, 'idle', { body: BODY_CHILD }))).toBe(true);
    expect(same(figureFrames({ age: 'child' }, 'idle'), figureFrames({ age: 'child' }, 'idle', { body: BODY_A }))).toBe(false);
  });

  it('gives a child a child\'s face: never a beard or a stoop, the same snub nose whatever the nose (d154)', () => {
    const child = { age: 'child' } as const;
    expect(same(figureFrames({ ...child, beard: 'full', stoop: 'stooped' }, 'idle'), figureFrames(child, 'idle'))).toBe(true);
    expect(same(figureFrames({ ...child, nose: 'long' }, 'talk'), figureFrames({ ...child, nose: 'bulb' }, 'talk'))).toBe(true);
    // a grown-up on the student's body is not a child: the face is what tells them apart too
    expect(same(figureFrames(child, 'idle'), figureFrames({}, 'idle', { body: BODY_CHILD }))).toBe(false);
    expect(lookFromFeatures(child).child).toBe(true);
    expect(lookFromFeatures({}).child).toBe(false);
  });

  it('draws a striped top in rows of its trim, sleeves too, and a stocking cap past the back of the head (the student)', () => {
    const colours = (f: FigureFrame) => { const c = new Set<number>(); for (let i = 0; i < f.rgba.length; i += 4) if (f.rgba[i + 3]) c.add((f.rgba[i]! << 16) | (f.rgba[i + 1]! << 8) | f.rgba[i + 2]!); return c; };
    const trim = lookFromFeatures({ trimColour: 'navy' }).ramps.trim;
    const plain = colours(figureFrames({ top: 'shirt', topColour: 'sail', trimColour: 'navy' }, 'idle')[0]!);
    const striped = colours(figureFrames({ top: 'striped', topColour: 'sail', trimColour: 'navy' }, 'idle')[0]!);
    expect(trim.filter((c) => striped.has(c)).length).toBeGreaterThan(trim.filter((c) => plain.has(c)).length);
    const student = { age: 'child', headwear: 'stocking' } as const;
    const bare = box(figureFrames({ age: 'child' }, 'idle')[0]!);
    expect(box(figureFrames(student, 'idle')[0]!).minX).toBeLessThan(bare.minX);
  });

  it('is drawn at a standing place\'s size, never scaled as a bitmap, and stays clear of the edge', () => {
    const guard = SAMPLE_PEOPLE[1]!.features;
    const small = figureFrames(guard, 'idle', { scale: 0.5 })[0]!;
    const big = figureFrames(guard, 'walk', { scale: 1.5 })[2]!;
    const normal = figureFrames(guard, 'idle')[0]!;
    expect(small.h).toBeLessThan(normal.h);
    expect(big.h).toBeGreaterThan(normal.h);
    expect(templateActorNumbers(guard, { scale: 0.5 }).size).toEqual({ w: small.w, h: small.h });
    for (const f of [small, big]) {
      const b = box(f);
      expect(b.maxY).toBe(f.anchor.y);
      expect(b.minX).toBeGreaterThanOrEqual(2);
      expect(b.maxX).toBeLessThan(f.w - 2);
      expect(b.minY).toBeGreaterThanOrEqual(2);
      expect(onGrid(f)).toBe(true);
    }
  });
});

it('never draws a raised brow on a hat', () => {
  const hat = { ...SAMPLE_PEOPLE[3]!.features, hair: 'bald', headwear: 'beanie', held: 'none' }, look = lookFromFeatures(hat);
  for (const facing of [undefined, 'toward'] as const) {
    const up = figureFrames(hat, 'talk', { scale: 2, ...(facing && { facing }) })[3]!, b = box(up);
    const cap = Math.round(b.minY + (b.maxY - b.minY) * 0.08);
    for (let y = b.minY; y < cap; y++) for (let x = 0; x < up.w; x++) {
      const i = (y * up.w + x) * 4;
      if (opaque(up, x, y)) expect(look.ramps.accent).toContain((up.rgba[i]! << 16) | (up.rgba[i + 1]! << 8) | up.rgba[i + 2]!);
    }
  }
});

describe('the noses, as the 1991 game\'s people have them', () => {
  it('are all small: two blocks past the face at most, right under the eye, never hanging over the mouth', () => {
    for (const nose of FEATURE_SET.nose) {
      const f = figureFrames({ skin: 'fair', hair: 'none', nose, beard: 'none', held: 'none' }, 'idle', { scale: 2 })[0]!, b = box(f), high = b.maxY - b.minY;
      const front = (part: number): number => { const y = Math.round(b.minY + high * part); let x = f.w - 1; while (!opaque(f, x, y)) x--; return x; };
      const brow = front(0.1), rows = Array.from({ length: 30 }, (_, i) => 0.1 + i * 0.004), far = Math.max(...rows.map(front));
      expect(far - brow, nose).toBeGreaterThan(0);
      expect((far - brow) / high, nose).toBeLessThanOrEqual(0.045);
      expect(front(0.185), `${nose} over the mouth`).toBeLessThanOrEqual(brow);
    }
  });
});

describe('the build of a person, as the 1991 game\'s people have it', () => {
  /** How wide the figure is at `part` of its height from the top. */
  const wide = (f: FigureFrame, part: number): number => {
    const b = box(f), y = Math.round(b.minY + (b.maxY - b.minY) * part);
    let min = f.w, max = 0;
    for (let x = 0; x < f.w; x++) if (opaque(f, x, y)) { min = Math.min(min, x); max = Math.max(max, x); }
    return (max - min + 1) / (b.maxY - b.minY + 1);
  };
  const plain = { ...SAMPLE_PEOPLE[3]!.features, hair: 'short', held: 'none' };

  it('from the side is no broader over the shoulders than the head, and the shoulders fall', () => {
    const f = figureFrames(plain, 'idle', { scale: 2 })[0]!;
    expect(wide(f, 0.28)).toBeLessThan(0.22);
    expect(wide(f, 0.28)).toBeLessThan(wide(f, 0.42));
    for (const part of [0.3, 0.4, 0.5]) expect(wide(f, part)).toBeLessThan(0.32);
  });

  it('from the front has shoulders that fall from the neck to the arms', () => {
    const f = figureFrames(plain, 'idle', { scale: 2, facing: 'toward' })[0]!;
    expect(wide(f, 0.26)).toBeLessThan(0.3);
    expect(wide(f, 0.42)).toBeGreaterThan(wide(f, 0.26) + 0.08);
    expect(wide(f, 0.42)).toBeLessThan(0.45);
  });
});

describe('a figure larger than life size', () => {
  const guard = SAMPLE_PEOPLE[1]!.features;

  it('has the face and outline it has at life size, the nose too', () => {
    const one = figureFrames(guard, 'idle')[0]!, two = figureFrames(guard, 'idle', { scale: 2 })[0]!;
    const solid = (f: FigureFrame, x: number, y: number) => f.rgba[(y * f.w + x) * 4 + 3]! > 0;
    // every pixel of the small one beside the pixel at its place in the large one, both counted from the feet
    let differs = 0, all = 0;
    for (let y = 0; y < one.h; y++) for (let x = 0; x < one.w; x++) {
      const X = Math.round((x + 0.5 - one.anchor.x) * 2 + two.anchor.x), Y = Math.round((y + 0.5 - one.anchor.y - 1) * 2 + two.anchor.y + 1);
      const big = X >= 0 && Y >= 0 && X < two.w && Y < two.h && solid(two, X, Y), small = solid(one, x, y);
      if (small) all++;
      if (small !== big) differs++;
    }
    expect(differs / all).toBeLessThan(0.15);
    const reach = (f: FigureFrame) => { const b = box(f), low = b.minY + Math.round((b.maxY - b.minY) * 0.18); let most = 0; for (let y = b.minY; y < low; y++) for (let x = 0; x < f.w; x++) if (solid(f, x, y)) most = Math.max(most, x - f.anchor.x); return most; };
    expect(Math.abs(reach(two) / 2 - reach(one))).toBeLessThanOrEqual(1.5);
  });

  it('is the same figure sampled finer: its build and stance grow with it, at any size', () => {
    const one = box(figureFrames(guard, 'idle')[0]!);
    for (const scale of [1.3, 1.7, 2]) {
      const f = figureFrames(guard, 'idle', { scale })[0]!, b = box(f);
      expect(onGrid(f)).toBe(true);
      expect(b.maxY).toBe(f.anchor.y);
      expect(Math.abs((b.maxY - b.minY) / (one.maxY - one.minY) - scale)).toBeLessThan(0.08);
      expect(Math.abs((b.maxX - b.minX) / (one.maxX - one.minX) - scale)).toBeLessThan(0.14); // a block of life size is a twentieth of the width
    }
  });

  /** How many of a figure's pixels have each tone of a ramp, deep to high; `rim` counts only those on its outline. */
  const tones = (f: FigureFrame, of: readonly number[], rim = false): number[] => {
    const n = of.map(() => 0);
    for (let y = 1; y < f.h - 1; y++) for (let x = 1; x < f.w - 1; x++) {
      if (!opaque(f, x, y) || (rim && opaque(f, x - 1, y) && opaque(f, x + 1, y) && opaque(f, x, y - 1) && opaque(f, x, y + 1))) continue;
      const i = (y * f.w + x) * 4, at = of.indexOf(((f.rgba[i]! << 16) | (f.rgba[i + 1]! << 8) | f.rgba[i + 2]!) >>> 0);
      if (at >= 0) n[at]!++;
    }
    return n;
  };

  it('is painted flat: a coat is one light tone and its folds, with no ring of shade round it', () => {
    const coat = lookFromFeatures(guard).ramps.top, near = figureFrames(guard, 'idle', { scale: 2 })[0]!;
    const all = tones(near, coat), rim = tones(near, coat, true), sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
    expect(all[3]! / sum(all)).toBeGreaterThan(0.4);
    expect((all[2]! + all[3]!) / sum(all)).toBeGreaterThan(0.75);
    expect(all[2]! / sum(all)).toBeGreaterThan(0.1);
    expect(rim[0]! / sum(rim)).toBeLessThan(0.15);
  });

  it('keeps an eye as large in the face as at life size', () => {
    const ink = (f: FigureFrame): number => {
      const b = box(f), low = b.minY + (b.maxY - b.minY) * 0.2;
      let n = 0;
      for (let y = Math.round(b.minY + (b.maxY - b.minY) * 0.09); y < low; y++) for (let x = f.anchor.x; x < f.w; x++) { const i = (y * f.w + x) * 4; if (opaque(f, x, y) && f.rgba[i]! + f.rgba[i + 1]! + f.rgba[i + 2]! < 120) n++; }
      return n;
    };
    const bare = SAMPLE_PEOPLE[3]!.features;
    const one = ink(figureFrames(bare, 'idle')[0]!), two = ink(figureFrames(bare, 'idle', { scale: 2 })[0]!);
    expect(one).toBeGreaterThan(0);
    expect(two).toBe(one * 4);
  });
});

describe('the template\'s colour ramps', () => {
  const lightness = (c: number): number => Math.max((c >> 16) & 255, (c >> 8) & 255, c & 255) + Math.min((c >> 16) & 255, (c >> 8) & 255, c & 255);

  it('makes five tones round the mid, from deep to high', () => {
    const r = ramp(0x2c3a74);
    expect(r).toHaveLength(5);
    expect(r[2]).toBe(0x2c3a74);
    for (let i = 1; i < 5; i++) expect(lightness(r[i]!)).toBeGreaterThan(lightness(r[i - 1]!));
    expect(ramp(0x808080)[0]).not.toBe(0x808080);
  });

  it('turns any colour a ghost\'s pale sea-green', () => {
    for (const mid of [0xc8302a, 0x2c3a74, 0xe4a01c]) {
      const tone = ghostly(mid)[2];
      const [r, g, b] = [(tone >> 16) & 255, (tone >> 8) & 255, tone & 255];
      expect(g).toBeGreaterThan(r);
      expect(b).toBeGreaterThan(r);
    }
  });
});
