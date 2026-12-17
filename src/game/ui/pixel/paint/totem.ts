import { createBitmap, type Bitmap } from '../bitmap';
import type { SkyPhase } from '../../../../core/sky/skyPhase';
import { MAP_PAPER_LIGHT } from './mapPaper';
import { hash2 } from './noise';

/**
 * The player's totem on the room's one map (ft_1_62, the maintainer's call): a small carved post standing up off the map on
 * the next stage, pressed to play it. Of the sea and of music: a post of grey driftwood with a rope coiled round its foot, a band of blue waves carved and painted round it, and a treble clef of brass on its top. Standing, it is
 * painted square on, never laid on the table as the inked stages are. Pure data, no Phaser.
 */

/** The totem's size in fine pixels. */
export const TOTEM = { w: 18, h: 42 } as const;

/** The colours: place 0 clear, then the outline, the driftwood dark to light, the rope, the blue paint, the brass. */
export const TOTEM_PALETTE: readonly number[] = [
  0x000000,
  0x261a12, // 1 outline
  0x54453a, 0x7c6a58, 0xa8967c, 0xccbfa4, // 2-5 driftwood
  0x7e5f36, 0xbf9a5e, 0xe2c68c, // 6-8 rope
  0x1f3f7a, 0x2f62b4, 0x7aa6e4, 0xe6eef2, // 9-12 waves, foam
  0x7a5418, 0xc89632, 0xf2d27a, // 13-15 brass
];

const O = 1, WOOD = [2, 3, 4, 5] as const, ROPE = [6, 7, 8] as const, SEA = [9, 10, 11, 12] as const, BRASS = [13, 14, 15] as const;

/** The treble clef of brass on its top, drawn by hand: its loop, the spiral round its stem, the hook at its foot. */
const CLEF = [
  '.....##..',
  '....#..#.',
  '....#..#.',
  '....#.#..',
  '....##...',
  '...##....',
  '..#.#....',
  '.#..#....',
  '#...###..',
  '#..#.#.#.',
  '#..#.#..#',
  '.#...#..#',
  '..##.#.#.',
  '....###..',
  '.....#...',
  '.....#...',
  '..##.#...',
  '.#..##...',
  '.#...#...',
  '..###....',
] as const;

/** The totem's colours at `phase`, in the room's light as the map's paper takes it (`MAP_PAPER_LIGHT`). */
export function totemPalette(phase: SkyPhase): readonly number[] {
  const [r, g, b] = MAP_PAPER_LIGHT[phase];
  return TOTEM_PALETTE.map((c) => (Math.round(((c >> 16) & 255) * r) << 16) | (Math.round(((c >> 8) & 255) * g) << 8) | Math.round((c & 255) * b));
}

let painted: Bitmap | null = null;

type Put = (x: number, y: number, place: number) => void;

/** Paint the totem once: `TOTEM.w` by `TOTEM.h` fine pixels in `TOTEM_PALETTE`, its foot on the bottom row. */
export function paintTotem(): Bitmap {
  if (painted) return painted;
  const { w, h } = TOTEM;
  const out = createBitmap(w, h);
  const set: Put = (x, y, place) => {
    if (x >= 0 && y >= 0 && x < w && y < h) out.pixels[y * w + x] = place;
  };
  const cap = CLEF.length, face = cap + 2, waves = face + 8, foot = h - 5;
  // the capital the clef stands on, its top lit, and the post under it
  for (let y = cap; y < face; y++) wood(set, y, 2, 15);
  for (let x = 3; x <= 14; x++) set(x, cap, WOOD[3]);
  for (let y = face; y < foot; y++) wood(set, y, 4, 13);
  carveFace(set, face);
  paintWaves(set, waves);
  // the coil of rope at its foot: wider, a dark seam between its turns
  rope(set, foot, 5, 1, w - 2);
  for (const y of [foot + 2]) for (let x = 1; x <= w - 2; x++) if ((x + y) % 3 === 0) set(x, y, ROPE[0]);
  castClef(out, set);
  outline(out);
  painted = out;
  return out;
}

/** Driftwood across `l` to `r` on row `y`: lit from the left, grained along its length. */
function wood(set: Put, y: number, l: number, r: number): void {
  for (let x = l; x <= r; x++) {
    const t = (x - l) / Math.max(1, r - l);
    let tone = t < 0.25 ? 3 : t < 0.7 ? 2 : t < 0.9 ? 1 : 0;
    if (hash2(x, Math.floor(y / 4), 3) < 0.22) tone = Math.max(0, tone - 1);
    set(x, y, WOOD[tone]!);
  }
}

/** Rope wound round, `rows` deep from `top`, across `l` to `r`: tan turns, each with a dark line down to the right. */
function rope(set: Put, top: number, rows: number, l: number, r: number): void {
  for (let y = top; y < top + rows; y++) {
    for (let x = l; x <= r; x++) {
      const t = (x - l) / (r - l);
      set(x, y, (x + y * 2) % 4 === 0 ? ROPE[0] : t < 0.3 ? ROPE[2] : t > 0.75 ? ROPE[0] : ROPE[1]);
    }
  }
}

/** A face carved in the post from row `face`: a heavy brow, round eyes painted blue, a long nose, an open mouth singing. */
function carveFace(set: Put, face: number): void {
  for (let x = 4; x <= 13; x++) set(x, face, WOOD[0]);
  for (const ex of [6, 11]) {
    set(ex - 1, face + 2, SEA[1]); set(ex, face + 2, SEA[3]); set(ex - 1, face + 3, SEA[0]); set(ex, face + 3, O);
  }
  for (let y = face + 1; y <= face + 4; y++) set(8, y, WOOD[3]);
  set(9, face + 4, WOOD[0]);
  for (let x = 7; x <= 10; x++) set(x, face + 6, O);
  set(7, face + 5, WOOD[0]); set(10, face + 5, WOOD[0]);
}

/** The band of waves from row `top`, curling out past the post on both sides: deep blue, a lighter swell, a crest of foam. */
function paintWaves(set: Put, top: number): void {
  for (let y = top; y < top + 6; y++) {
    const wide = y >= top + 1 && y <= top + 4;
    const l = wide ? 2 : 3, r = wide ? 15 : 14;
    for (let x = l; x <= r; x++) {
      const crest = top + 2 + Math.round(Math.sin((x / 7) * Math.PI * 2) * 1.2);
      const t = (x - l) / (r - l);
      let place: number = y < crest ? SEA[1] : SEA[0];
      if (y === crest) place = t > 0.8 ? SEA[2] : SEA[3];
      else if (y === crest + 1) place = SEA[2];
      set(x, y, place);
    }
  }
  for (const [x, y] of [[1, top + 2], [16, top + 2], [1, top + 3], [16, top + 1]] as const) set(x, y, SEA[3]);
}

/** The clef of brass on the top, each stroke two pixels broad so it reads as brass and not as a scratch, lit on its left edges and dark on its right. */
function castClef(out: Bitmap, set: Put): void {
  const { width: w } = out;
  const cx = Math.round(w / 2) - 6;
  // a row clear over it for its outline
  CLEF.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === '#') { set(cx + x, y + 1, BRASS[1]); set(cx + x + 1, y + 1, BRASS[1]); }
  }));
  const brass = out.pixels.slice();
  const isBrass = (x: number, y: number) => x >= 0 && x < w && brass[y * w + x] === BRASS[1];
  for (let y = 1; y <= CLEF.length; y++) {
    for (let x = 0; x < w; x++) {
      if (!isBrass(x, y)) continue;
      if (!isBrass(x - 1, y) && !isBrass(x, y - 1)) set(x, y, BRASS[2]);
      else if (!isBrass(x + 1, y) && (y === CLEF.length || !isBrass(x, y + 1))) set(x, y, BRASS[0]);
    }
  }
}

/** A dark line round everything painted. */
function outline(out: Bitmap): void {
  const { width: w, height: h } = out;
  const body = out.pixels.slice();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (body[y * w + x] !== 0) continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const nx = x + dx!, ny = y + dy!;
        return nx >= 0 && ny >= 0 && nx < w && ny < h && body[ny * w + nx] !== 0;
      });
      if (near) out.pixels[y * w + x] = O;
    }
  }
}
