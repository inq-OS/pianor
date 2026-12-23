import type { ActorState } from '../../src/core/scene/actor.ts';
import type { SkyPhase } from '../../src/core/sky/skyPhase.ts';
import { generateFeatures, SAMPLE_CHILDREN, SAMPLE_PEOPLE } from '../../src/game/ui/pixel/actors/features.ts';
import { figureFrames, type FigureFrame, type FigureOptions } from '../../src/game/ui/pixel/actors/figure.ts';
import type { IndexedPicture } from './png.ts';

/**
 * The template character's sheet (`npm run art:render -- figures [hour]`): the six sample people in every state
 * (idle and its blink, talk, listen, play, the six walk frames), a row of the sample children (d154: idle, talk, listen,
 * a walk frame each), then a row of generated islanders, all lit by the hour as the scenes are. What the maintainer judges the template by (d142, d144), and what a painter looks at after
 * changing a number in `figureModel.ts`.
 */

const COLUMNS: readonly (readonly [ActorState, number])[] = [
  ['idle', 0], ['idle', 2], ['talk', 0], ['talk', 2], ['listen', 0], ['listen', 1], ['play', 0], ['play', 1],
  ['walk', 0], ['walk', 1], ['walk', 2], ['walk', 3], ['walk', 4], ['walk', 5],
];
/** The children's row: each sample child in these frames. */
const CHILD_COLUMNS: readonly (readonly [ActorState, number])[] = [['idle', 0], ['talk', 0], ['listen', 0], ['walk', 1]];
/** How many generated islanders the last row shows. */
export const GENERATED = 12;
const GAP = 4;
const BACKDROP = 0xc4b28c;

export function figureSheet(hour: SkyPhase = 'day'): IndexedPicture {
  // each person's states are drawn once, however many of their frames the sheet shows (the walk is six columns)
  const cellsOf = (features: Parameters<typeof figureFrames>[0], columns: readonly (readonly [ActorState, number])[]): FigureFrame[] => {
    const drawn = new Map<ActorState, readonly FigureFrame[]>();
    return columns.map(([state, frame]) => {
      let frames = drawn.get(state);
      if (!frames) drawn.set(state, (frames = figureFrames(features, state, { hour })));
      return frames[frame % frames.length]!;
    });
  };
  const rows: FigureFrame[][] = SAMPLE_PEOPLE.map(({ features }) => cellsOf(features, COLUMNS));
  rows.push(SAMPLE_CHILDREN.flatMap(({ features }) => cellsOf(features, CHILD_COLUMNS)));
  rows.push(Array.from({ length: GENERATED }, (_, i) => figureFrames(generateFeatures(i + 1), 'idle', { hour })[0]!));
  return sheetOf(rows);
}

/** Every sample person, grown-ups then children: the columns of the near sheets. */
const EVERYONE = [...SAMPLE_PEOPLE, ...SAMPLE_CHILDREN];
/** The size the near sheets are cast at: every fold, finger and nose shows, as in a near place. */
export const NEAR = 2;
/** The rows of the poses' sheet: every way a person can stand, turn, walk and sit. */
export const POSES: readonly { readonly name: string; readonly state: ActorState; readonly frame: number; readonly options: FigureOptions }[] = [
  { name: 'side', state: 'idle', frame: 0, options: {} },
  { name: 'toward', state: 'idle', frame: 0, options: { facing: 'toward' } },
  { name: 'away', state: 'idle', frame: 0, options: { facing: 'away' } },
  { name: 'talk', state: 'talk', frame: 2, options: {} },
  { name: 'walk', state: 'walk', frame: 1, options: {} },
  { name: 'log', state: 'idle', frame: 0, options: { seat: 'log' } },
  { name: 'ledge', state: 'idle', frame: 0, options: { seat: 'ledge' } },
  { name: 'brink', state: 'idle', frame: 0, options: { seat: 'brink' } },
];
/** The parts a person is judged by, each a share of the height from the top of the head to the soles (`draw-people` skill). */
export const PARTS: readonly { readonly name: string; readonly from: number; readonly to: number }[] = [
  { name: 'head', from: 0, to: 0.27 },
  { name: 'shoulders and arms', from: 0.2, to: 0.52 },
  { name: 'hands', from: 0.44, to: 0.68 },
  { name: 'hips and legs', from: 0.48, to: 0.86 },
  { name: 'feet', from: 0.8, to: 1 },
];

const near = (features: Parameters<typeof figureFrames>[0], pose: (typeof POSES)[number], hour: SkyPhase): FigureFrame =>
  figureFrames(features, pose.state, { ...pose.options, scale: NEAR, hour })[pose.frame]!;

/** `figures poses`: everyone at near size in every pose, a row each: do head, body, arms and seat belong to one person? */
export function posesSheet(hour: SkyPhase = 'day', people = EVERYONE): IndexedPicture {
  return sheetOf(POSES.map((pose) => people.map(({ features }) => near(features, pose, hour))));
}

/** `figures parts`: everyone from the side at near size, cut into the parts, a row each, to judge one part at a time. */
export function partsSheet(hour: SkyPhase = 'day', people = EVERYONE): IndexedPicture {
  const whole = people.map(({ features }) => near(features, POSES[0]!, hour));
  return sheetOf(PARTS.map((part) => whole.map((f, i) => {
    // a child's head is a bigger share of the height
    const child = people[i]!.features.age === 'child';
    const from = child && part.name === 'shoulders and arms' ? 0.34 : part.from, to = child && part.name === 'head' ? 0.42 : part.to;
    let top = 0;
    while (top < f.h && !f.rgba.subarray(top * f.w * 4, (top + 1) * f.w * 4).some((v) => v > 0)) top++;
    let left = f.w, right = 0;
    for (let o = 0; o < f.w * f.h; o++) if (f.rgba[o * 4 + 3]) { left = Math.min(left, o % f.w); right = Math.max(right, o % f.w + 1); }
    const tall = f.anchor.y - top, y0 = Math.round(top + tall * from), y1 = Math.min(f.h, Math.round(top + tall * to) + (to === 1 ? 2 : 0));
    const w = right - left, rgba = new Uint8Array(w * (y1 - y0) * 4);
    for (let y = y0; y < y1; y++) rgba.set(f.rgba.subarray((y * f.w + left) * 4, (y * f.w + right) * 4), (y - y0) * w * 4);
    return { ...f, w, h: y1 - y0, rgba };
  })));
}

/** Frames laid out in rows on the sheet's backdrop, standing on the row's foot. */
function sheetOf(rows: readonly (readonly FigureFrame[])[]): IndexedPicture {
  const cellW = Math.max(...rows.flat().map((f) => f.w));
  const cellHs = rows.map((row) => Math.max(...row.map((f) => f.h)));
  const tops = cellHs.map((_, r) => GAP + cellHs.slice(0, r).reduce((sum, h) => sum + h + GAP, 0));
  const width = Math.max(...rows.map((r) => r.length)) * (cellW + GAP) + GAP;
  const height = tops.at(-1)! + cellHs.at(-1)! + GAP;
  const palette: number[] = [0, BACKDROP];
  const places = new Map<number, number>();
  const pixels = new Uint16Array(width * height).fill(1);
  rows.forEach((row, r) =>
    row.forEach((f, c) => {
      const x0 = GAP + c * (cellW + GAP);
      const y0 = tops[r]! + cellHs[r]! - f.h;
      for (let y = 0; y < f.h; y++)
        for (let x = 0; x < f.w; x++) {
          const o = (y * f.w + x) * 4;
          if (!f.rgba[o + 3]) continue;
          const colour = (f.rgba[o]! << 16) | (f.rgba[o + 1]! << 8) | f.rgba[o + 2]!;
          let index = places.get(colour);
          if (index === undefined) {
            index = palette.push(colour) - 1;
            places.set(colour, index);
          }
          pixels[(y0 + y) * width + x0 + x] = index;
        }
    }),
  );
  return { width, height, pixels, palette };
}
