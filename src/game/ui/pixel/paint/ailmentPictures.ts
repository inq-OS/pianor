/**
 * What ails a character, painted (ft_1_73 rule 4): each a tiny scene of its own with its own ground, so it reads in the
 * thought over a head and on the dark wood of a round's top alike; ill, and the same made well. In fine pixels, 36 x 26,
 * its corners round. Lit from the upper left, a dark outline round what matters, nothing drawn finer than two pixels that
 * must be told apart. Pure data, no Phaser.
 */

/** The size of a picture. */
export const AILMENT_PICTURE = { w: 36, h: 26 } as const;
const { w: W, h: H } = AILMENT_PICTURE;

/** The paints, each run dark to light. */
const P = {
  ink: 0x1d1a22,
  sky: [0x5d9fd6, 0x86bfe8, 0xb4dcf4],
  grey: [0x59636f, 0x76828e, 0x97a2ac, 0xbcc5ca],
  sea: [0x1c4c86, 0x2f6fb0, 0x5b9cd2, 0xd8eef8],
  murk: [0x34444f, 0x4a5d69, 0x6b7f8a, 0xb2c0c6],
  bark: [0x3f2618, 0x68432a, 0x946540, 0xc0925f],
  pith: [0xc9a066, 0xf3dfae],
  leaf: [0x1f5a2c, 0x3a8a38, 0x74b848, 0xb2dc68],
  grass: [0x2f6a34, 0x55933e, 0x8abf56],
  dusk: [0x2a2f55, 0x434a7c, 0x6d6fa0, 0xa58fae],
  warm: [0xa8623a, 0xd89a58, 0xf0c88a],
  skin: [0xa85a42, 0xd98a66, 0xf2b48c],
  beard: [0x6d6d74, 0xa2a2a6, 0xd8d6d2],
  wool: [0x1d4b58, 0x2f7480, 0x55a0a4],
  red: [0x7c1a22, 0xc02c36, 0xe8646a],
  wall: [0x8d8676, 0xcfc6ae, 0xf2ead2],
  roof: [0x6e2a20, 0xa8432e, 0xd06a48],
  lamp: [0xe09028, 0xffd667, 0xfff4bc],
  cloud: [0x8792a0, 0xb6bfc9, 0xe6ebee],
} as const;

/** A picture as it is painted: a colour for each pixel. */
export interface Painting { readonly w: number; readonly h: number; readonly rgb: Int32Array }

class Easel implements Painting {
  readonly rgb: Int32Array;
  constructor(readonly w: number = W, readonly h: number = H) {
    this.rgb = new Int32Array(w * h).fill(-1);
  }
  put(x: number, y: number, colour: number): void {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.rgb[y * this.w + x] = colour;
  }
  rect(x0: number, y0: number, x1: number, y1: number, colour: number): void {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.put(x, y, colour);
  }
  /** The whole ground in bands from the top, each `colours` one as many rows as `rows` says, the last to the foot; the seams running into each other in uneven strokes. */
  bands(colours: readonly number[], rows: readonly number[]): void {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let left = y + (Math.sin(x * 0.55) + Math.sin(x * 0.23 + 1.7) > 0.6 ? 1 : 0), band = 0;
      while (band < rows.length && left >= rows[band]!) left -= rows[band++]!;
      this.put(x, y, colours[Math.min(band, colours.length - 1)]!);
    }
  }
  /** A solid round thing: `tones` dark to light over it, lit from the upper left (`from` 1), or from straight above (0); a dark line round it if `outlined`. */
  ball(cx: number, cy: number, rx: number, ry: number, tones: readonly number[], outlined = true, from = 1): void {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, d = Math.hypot(u, v);
      if (d <= 1) this.put(x, y, tones[Math.max(0, Math.min(tones.length - 1, Math.floor((from ? 0.62 - (u + v) * 0.48 : 0.5 - v * 0.7) * tones.length)))]!);
      else if (outlined && Math.hypot(Math.max(0, Math.abs(x + 0.5 - cx) - 1) / rx, (y + 0.5 - cy) / ry) <= 1) this.put(x, y, P.ink);
      else if (outlined && Math.hypot((x + 0.5 - cx) / rx, Math.max(0, Math.abs(y + 0.5 - cy) - 1) / ry) <= 1) this.put(x, y, P.ink);
    }
  }
  /** A round limb from `a` to `b`, `ra` to `rb` half thick, lit along its upper side, outlined. */
  limb(a: readonly [number, number], b: readonly [number, number], ra: number, rb: number, tones: readonly number[]): void {
    const dx = b[0] - a[0], dy = b[1] - a[1], long = Math.hypot(dx, dy);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const px = x + 0.5 - a[0], py = y + 0.5 - a[1], t = (px * dx + py * dy) / long, side = (dx * py - dy * px) / long;
      if (t < 0 || t > long) continue;
      const r = ra + ((rb - ra) * t) / long, k = side / r;
      if (Math.abs(k) <= 1) this.put(x, y, tones[Math.max(0, Math.min(tones.length - 1, Math.floor((0.5 - k * 0.5) * tones.length)))]!);
      else if (Math.abs(side) <= r + 1) this.put(x, y, P.ink);
    }
  }
}

/** A tuft of leaves: some clumps grown together in one outline, light leaves on their lit sides and a ragged edge. */
function tuft(on: Easel, cx: number, cy: number, r: number): void {
  const clumps = [[0.55, 0.3], [-0.6, 0.25], [0.35, -0.4], [-0.25, -0.35]] as const;
  for (const [dx, dy] of clumps) on.ball(cx + dx * r * 1.2, cy + dy * r, r * 0.8, r * 0.7, [P.leaf[0]]);
  for (const [dx, dy] of clumps) on.ball(cx + dx * r * 1.2, cy + dy * r, r * 0.8, r * 0.7, P.leaf.slice(0, 3), false);
  for (const [dx, dy] of clumps) on.put(Math.floor(cx + dx * r * 1.2 - 1), Math.floor(cy + dy * r - 1), P.leaf[3]);
  for (const [dx, dy] of [[-1.5, -0.3], [1.5, 0.1], [0.5, 1.2]] as const) on.put(Math.floor(cx + dx * r), Math.floor(cy + dy * r), P.leaf[1]);
}

/** A tune's note, its head's left upper corner at (`x`, `y`): dark with a light edge, so it stands on any ground. */
function note(on: Easel, x: number, y: number, colour: number, edge: number): void {
  const body: [number, number][] = [[1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], ...Array.from({ length: 6 }, (_, i): [number, number] => [3, -1 - i]), [4, -6], [4, -5], [5, -4]];
  for (const [dx, dy] of body) for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (!body.some(([bx, by]) => bx === dx + ex && by === dy + ey)) on.put(x + dx + ex, y + dy + ey, edge);
  for (const [dx, dy] of body) on.put(x + dx, y + dy, colour);
}

/** A cottage, its left wall's foot at (`x`, `y`), `w` wide and `h` to the eaves; its window and door `lit` or dark. */
function cottage(on: Easel, x: number, y: number, w: number, h: number, lit: boolean): void {
  const rise = Math.ceil(w * 0.42);
  on.rect(x - 1, y - h, x + w, y, P.ink);
  for (let j = 1; j <= h; j++) for (let i = 0; i < w; i++) on.put(x + i, y - j, P.wall[i > w * 0.62 ? 1 : 2]);
  for (let j = 0; j <= rise; j++) for (let i = -2 + j; i <= w + 1 - j; i++) on.put(x + i, y - h - 1 - j, i === -2 + j || i === w + 1 - j || j === rise ? P.ink : P.roof[i < w * 0.35 ? 2 : i > w * 0.7 ? 0 : 1]);
  on.rect(x - 1, y - h - 1, x + w, y - h - 1, P.roof[0]);
  const pane = Math.max(2, Math.round(w / 5)), door = Math.max(2, Math.round(w / 5));
  const left = x + w - pane - 2;
  on.rect(left - 1, y - h + 1, left + pane, y - h + 2 + pane, P.bark[0]);
  on.rect(left, y - h + 2, left + pane - 1, y - h + 1 + pane, lit ? P.lamp[1] : P.dusk[0]);
  if (lit) on.put(left, y - h + 2, P.lamp[2]);
  on.rect(x + 2, y - Math.ceil(h * 0.7), x + 1 + door, y - 1, lit ? P.lamp[0] : P.bark[1]);
}

/** Who sits in a boat: the hat's and the coat's paints. */
type Sitter = { readonly hat: readonly number[]; readonly coat: readonly number[]; /** The coat's second paint, in stripes across it. */ readonly stripes?: number };
const FISHERMAN: Sitter = { hat: P.red, coat: P.wool };
const SAILOR: Sitter = { hat: P.sea, coat: P.wall, stripes: P.sea[0] };
const NEIGHBOUR: Sitter = { hat: P.sea, coat: P.warm };

/** A rowing boat with a bearded man in it, its rim's left end at (`x`, `y`), rising `lean` rows a column; the man stays upright in it. */
function rowingBoat(on: Easel, x: number, y: number, who: Sitter, lean = 0): void {
  const put = (dx: number, dy: number, colour: number) => { on.put(x + dx, y + dy + Math.round(dx * lean), colour); };
  // him first: his coat stands behind the rim
  const man = (dx: number, dy: number, colour: number) => { on.put(x + dx, y + dy + Math.round(7 * lean), colour); };
  const him = ['..www..', '.wwwww.', '.sssss.', '.bbbbb.', 'ccbbbcc', 'ccccccc', 'ccccccc'];
  const paint: Record<string, readonly number[]> = { w: who.hat, s: P.skin, b: P.beard, c: who.coat };
  him.forEach((row, j) => [...row].forEach((c, i) => {
    const run = paint[c];
    if (run) man(4 + i, j - 7, c === 'c' && j % 2 === 1 && who.stripes !== undefined ? who.stripes : run[i < 3 ? 2 : i < 5 ? 1 : 0]!);
    else if (row[i - 1] !== undefined && paint[row[i - 1]!]) man(4 + i, j - 7, P.ink);
    else if (row[i + 1] !== undefined && paint[row[i + 1]!]) man(4 + i, j - 7, P.ink);
  }));
  const rows: readonly (readonly [number, number])[] = [[0, 15], [0, 15], [1, 14], [2, 13], [3, 12]];
  rows.forEach(([a, b], j) => { for (let i = a; i <= b; i++) put(i, j, i === a || i === b || a === 3 ? P.ink : j === 0 ? P.bark[3] : j === 1 ? P.bark[2] : j === 2 ? P.bark[1] : P.bark[0]); });
}

/** Water from row `top` down, its light lines broken, wider toward the foot. */
function water(on: Easel, top: number, tones: readonly number[]): void {
  for (let y = top; y < H; y++) for (let x = 0; x < W; x++) {
    const depth = (y - top) / (H - top), wave = Math.sin((x + y * 5) * (0.75 - depth * 0.35)) + Math.sin(x * 0.31 + y * 2.3);
    on.put(x, y, y === top ? tones[2]! : wave > 1.25 ? tones[2]! : wave < -0.7 ? tones[0]! : tones[1]!);
  }
}

/** A line of foam where a boat of 16 columns lies in the water. */
function wake(on: Easel, x: number, y: number, light: number): void {
  for (let i = -2; i < 18; i++) if (i % 5 !== 4) on.put(x + i, y + (i < 1 || i > 14 ? 0 : 1), light);
}

/** A heap of cloud: round tops along a flat foot, its lit side pale. */
function cloud(on: Easel, tops: readonly (readonly [number, number, number])[], tones: readonly number[]): void {
  for (const [cx, cy, r] of tops) on.ball(cx, cy, r * 1.35, r, tones, false, 0);
}

/** The fisherman's head: a woollen cap over a ruddy face, a round nose and a grey beard; glad and singing, or sorry with his mouth shut. */
function fisherman(on: Easel, glad: boolean, dy: number): void {
  on.ball(18, 14 + dy, 10, 8.5, P.beard);
  // his cap over it, then the face, the cap's fold over the brow
  on.ball(18, 7.5 + dy, 9.5, 7, P.red);
  on.ball(18, 1 + dy, 2, 1.8, P.red);
  for (let y = 9; y <= 17; y++) for (let x = 10; x <= 25; x++) if (((x + 0.5 - 18) / 7.4) ** 2 + ((y + 0.5 - 12.5) / 5) ** 2 <= 1) on.put(x, y + dy, P.skin[x < 15 ? 2 : x > 21 ? 0 : 1]);
  on.rect(9, 8 + dy, 26, 9 + dy, P.red[0]);
  for (let x = 10; x <= 25; x += 2) on.put(x, 8 + dy, P.red[2]);
  // eyes and brows: up and round when glad, the brows' inner ends raised when sorry
  for (const [eye, inner] of [[14, 1], [21, -1]] as const) {
    if (glad) for (const [dx, up] of [[-1, 1], [0, 0], [1, 1]] as const) on.put(eye + dx, 11 + up + dy, P.ink);
    else { on.rect(eye, 13 + dy, eye, 14 + dy, P.ink); on.put(eye + inner, 11 + dy, P.ink); on.put(eye, 11 + dy, P.ink); on.put(eye - inner, 12 + dy, P.ink); }
  }
  on.ball(18, 14 + dy, 2.1, 1.8, [P.skin[0], P.skin[0], P.skin[1]], false);
  if (glad) { on.ball(18, 18.5 + dy, 2.6, 2.4, [P.red[0]]); on.rect(17, 19 + dy, 18, 19 + dy, P.red[2]); }
  else for (const [x, y] of [[15, 19], [16, 18], [17, 18], [18, 18], [19, 18], [20, 19]] as const) on.put(x, y + dy, P.ink);
}

/** An accordion drawn out, its two cases hanging `sag` rows lower than its middle: keys on the right, buttons on the left, the folds of the bellows between. */
function accordion(on: Easel, sag: number): void {
  for (let x = 9; x <= 26; x++) {
    const drop = Math.round(sag * ((x - 17.5) / 9) ** 2) - (sag > 0 ? 1 : 0), fold = (x - 9) % 4, inset = fold === 0 || fold === 3 ? 1 : 0;
    on.rect(x, 7 + inset + drop, x, 21 - inset + drop, P.red[fold === 0 ? 0 : fold === 1 ? 2 : 1]);
    on.put(x, 6 + inset + drop, P.ink); on.put(x, 22 - inset + drop, P.ink);
  }
  for (const [x0, x1] of [[2, 8], [27, 33]] as const) {
    on.rect(x0, 4, x1, 24, P.ink);
    on.rect(x0 + 1, 5, x1 - 1, 23, P.bark[1]);
    on.rect(x0 + 1, 5, x1 - 1, 5, P.bark[2]);
  }
  for (let y = 6; y <= 22; y++) on.rect(29, y, 32, y, (y - 6) % 3 === 2 ? P.ink : P.wall[2]);
  for (const y of [8, 12, 16, 20]) for (const x of [4, 6]) on.put(x, y, P.lamp[2]);
}

/** An open notebook lying on its cover, a staff twice on each page. */
function notebook(on: Easel): void {
  on.rect(1, 3, 34, 24, P.ink);
  on.rect(2, 4, 33, 23, P.red[0]);
  on.rect(3, 4, 32, 22, P.wall[2]);
  on.rect(16, 4, 19, 22, P.wall[1]);
  on.rect(17, 4, 18, 22, P.wall[0]);
  for (const top of [7, 15]) for (let k = 0; k < 3; k++) for (const x0 of [4, 21]) on.rect(x0, top + 2 * k, x0 + 10, top + 2 * k, P.wall[0]);
}

/** A small note in ink on the notebook's page, its head at (`x`, `y`). */
function pageNote(on: Easel, x: number, y: number): void {
  on.rect(x, y, x + 1, y + 1, P.ink);
  on.rect(x + 2, y - 4, x + 2, y, P.ink);
}

/** A man in bed under a window, `asleep` or with his eyes wide open: his head on the pillow, the blanket up to his chin. */
function bed(on: Easel, asleep: boolean): void {
  on.rect(0, 0, W - 1, H - 1, P.dusk[1]);
  // the window with the moon in it, high while he lies awake, low when he sleeps
  on.rect(20, 1, 32, 11, P.bark[0]);
  on.rect(21, 2, 31, 10, P.dusk[0]);
  on.ball(asleep ? 23.5 : 28, asleep ? 9 : 5, 2.4, 2.4, [P.lamp[1], P.lamp[2]], false);
  for (const [x, y] of asleep ? ([[29, 4], [26, 3]] as const) : ([[23, 4], [24, 8]] as const)) on.put(x, y, P.wall[2]);
  on.rect(26, 1, 26, 11, P.bark[0]);
  on.rect(20, 11, 32, 12, P.bark[1]);
  // the bed's head and the pillow
  on.rect(0, 8, 2, H - 1, P.ink);
  on.rect(0, 9, 1, H - 1, P.bark[2]);
  on.ball(10, 16.5, 9, 4.6, P.wall);
  on.ball(11, 13, 5.6, 5.2, P.skin);
  for (const [x, y, n] of [[8, 7, 6], [6, 8, 9], [6, 9, 4], [5, 10, 3], [5, 11, 2]] as const) on.rect(x, y, x + n - 1, y, P.bark[0]);
  if (asleep) for (const x of [9, 14]) { on.rect(x, 13, x + 1, 13, P.ink); on.put(x - 1, 12, P.ink); }
  else for (const x of [8, 13]) { on.rect(x, 11, x + 2, 14, P.wall[2]); on.rect(x + 1, 12, x + 1, 13, P.ink); on.rect(x, 10, x + 2, 10, P.ink); }
  on.rect(11, 16, asleep ? 12 : 13, 16, P.red[0]);
  // the blanket, its fold turned over, a rise where his feet are
  for (let x = 3; x < W; x++) {
    const top = Math.round(18 - 2.4 * Math.exp(-(((x - 31) / 3) ** 2)));
    on.put(x, top - 1, P.ink);
    for (let y = top; y < H; y++) on.put(x, y, y < top + 2 ? P.wall[x < 22 ? 2 : 1] : (x + y) % 8 < 2 ? P.sea[2] : x > 26 ? P.sea[0] : P.sea[1]);
  }
}

/** The far side of a nest's rim and the hollow before it, its front's middle at (`cx`, `cy`): what sits in it comes between the two. */
function nestHollow(on: Easel, cx: number, cy: number): void {
  on.rect(cx - 5, cy - 3, cx + 5, cy - 3, P.ink);
  on.rect(cx - 7, cy - 2, cx + 7, cy - 2, P.bark[2]);
  on.rect(cx - 7, cy - 1, cx + 7, cy - 1, P.bark[0]);
}

/** The front of a nest: a bowl of twigs laid along it, its rim light. */
function nest(on: Easel, cx: number, cy: number): void {
  for (let j = 0; j <= 6; j++) {
    const half = Math.round(9 * Math.sqrt(1 - (j / 7.2) ** 2));
    for (let i = -half; i <= half; i++) on.put(cx + i, cy + j, i === -half || i === half || j === 6 ? P.ink : j === 0 ? P.pith[0] : (i + j * 4 + 40) % 7 < 3 ? P.bark[3] : i < 0 ? P.bark[2] : P.bark[1]);
  }
  for (const [dx, dy] of [[-10, -1], [10, -1], [-9, 1], [9, 2]] as const) on.put(cx + dx, cy + dy, P.bark[1]);
}

/** A round small bird looking left, its body's middle at (`cx`, `cy`), `size` times a nestling; the nestling's beak wide open. */
function bird(on: Easel, cx: number, cy: number, size: number): void {
  const small = size < 1.3;
  if (!small) on.limb([cx + 3 * size, cy + size], [cx + 7 * size, cy + 3 * size], 1.4, 0.9, P.bark);
  on.ball(cx, cy, 3.9 * size, 3.4 * size, small ? [P.pith[0], P.pith[1]] : [P.bark[1], P.bark[2], P.bark[3]]);
  on.ball(cx - 2 * size, cy - 3.2 * size, 2.7 * size, 2.5 * size, small ? [P.pith[0], P.pith[1]] : [P.bark[1], P.bark[2], P.bark[3]]);
  if (!small) on.ball(cx - 2, cy + 1.5, 3.4, 3, [P.pith[0], P.pith[1]], false);
  const ex = Math.round(cx - 3 * size), ey = Math.round(cy - 3.8 * size);
  on.rect(ex, ey, ex + (small ? 0 : 1), ey + 1, P.ink);
  const bx = Math.round(cx - 4.7 * size) - 1, by = Math.round(cy - 3 * size);
  for (const [dx, dy] of small ? [[0, -1], [-1, -2], [0, 1], [-1, 2]] : [[0, 0], [-1, 0], [0, 1], [-2, 0]]) on.put(bx + dx!, by + dy!, P.lamp[0]);
  if (small) on.put(bx, by, P.red[1]);
  for (const dx of [-1, 2]) on.put(Math.round(cx + dx * size), Math.round(cy + 3.4 * size) + 1, P.lamp[0]);
}

/** A fiddle lying along the picture, its scroll at the right, `strings` of the three that show drawn tight. */
function fiddle(on: Easel, strings: number): void {
  // the neck and scroll, then the two rounds of the body with the waist between, the fingerboard over it
  on.rect(21, 9, 33, 15, P.ink);
  on.rect(22, 10, 32, 14, P.bark[1]);
  on.ball(33, 12, 2.2, 3, P.bark);
  for (const x of [28, 31]) { on.rect(x, 8, x, 9, P.ink); on.rect(x, 15, x, 16, P.ink); }
  const body: readonly number[] = [P.roof[0], P.roof[1], P.roof[2], P.skin[1]];
  const half = (x: number) => (x < 9 ? 9 * Math.sqrt(Math.max(0, 1 - ((x - 8) / 7) ** 2)) : x < 12 ? 9 - (x - 8) * 0.8 : x < 15 ? 5.4 : x < 17 ? 5.4 + (x - 14) * 0.7 : 7.4 * Math.sqrt(Math.max(0, 1 - ((x - 17.5) / 5.5) ** 2)));
  const inside = (x: number, y: number) => x >= 1 && x <= 23 && Math.abs(y - 12) <= Math.min(8.5, half(x)) && half(x) > 1.5;
  for (let y = 2; y <= 22; y++) for (let x = 0; x <= 24; x++) {
    if (!inside(x, y)) { if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) on.put(x, y, P.ink); continue; }
    const k = (y - 12) / half(x);
    on.put(x, y, body[k < -0.5 ? 3 : k < 0.25 ? 2 : k < 0.7 ? 1 : 0]!);
  }
  on.rect(17, 9, 27, 15, P.ink);
  // the sound holes, the bridge, the tailpiece
  for (const y of [7, 17]) on.rect(7, y, 10, y, P.ink);
  on.rect(1, 10, 6, 14, P.ink);
  on.rect(13, 8, 13, 16, P.pith[1]);
  for (let k = 3 - strings; k < 3; k++) on.rect(7, 10 + 2 * k, 30, 10 + 2 * k, P.wall[2]);
}

/** The boat with its net beside it: hanging slack and empty in a grey sea, or `full`, hauled up out of a bright one. */
function net(on: Easel, full: boolean): void {
  if (full) on.bands([P.sky[1], P.sky[2]], [5]);
  else on.bands([P.grey[1], P.grey[2]], [5]);
  const level = full ? 14 : 10, top = full ? 5 : 13, deep = full ? 13 : 11;
  water(on, level, full ? P.sea : P.murk);
  rowingBoat(on, 0, level, FISHERMAN);
  on.limb([12, level], [25, 2], 0.6, 0.6, [P.bark[3]]);
  on.rect(25, 3, 25, top - 1, P.wall[2]);
  const half = (j: number) => (full ? Math.round(8.4 * Math.sin((Math.PI * (j + 2.4)) / (deep + 3))) : [1, 2, 2, 3, 3, 3, 3, 3, 2, 2, 1][j]!);
  for (let j = 0; j < deep; j++) for (let i = -half(j) - 1; i <= half(j) + 1; i++) {
    const rim = Math.abs(i) === half(j) || j === deep - 1;
    on.put(25 + i, top + j, Math.abs(i) > half(j) ? P.ink : rim ? P.wall[2] : (i + j + 60) % 6 === 0 || (i - j + 60) % 6 === 0 ? (full ? P.sea[1] : P.wall[0]) : full ? P.sea[0] : P.murk[0]);
  }
  if (!full) return;
  const fish = ['..kkkk..k', '.klllkkkl', 'kkllllll.', '.kmmmkkkm', '..kkkk..k'], paint: Record<string, number> = { k: P.ink, l: P.cloud[2], m: P.cloud[0] };
  for (const [x, y] of [[21, 6], [20, 11]] as const) fish.forEach((row, j) => [...row].forEach((c, i) => { if (paint[c] !== undefined) on.put(x + i, y + j, paint[c]); }));
  // what runs off it
  for (const [x, y] of [[22, 20], [25, 19], [28, 20], [25, 22]] as const) on.rect(x, y, x, y + 1, P.sea[3]);
}

/** The oak's branch across the top, five songs hanging from it as its leaves do, or fallen and faded in the grass. */
function songs(on: Easel, hang: boolean): void {
  if (hang) on.bands([P.sky[1], P.sky[2]], [13]);
  else on.bands([P.grey[2], P.grey[3]], [13]);
  on.rect(0, 23, W - 1, H - 1, P.grass[0]);
  for (let x = 0; x < W; x++) if (Math.sin(x * 1.9) > -0.2) on.put(x, 22, P.grass[1]);
  on.limb([-2, 5], [38, 2], 2.2, 1.6, P.bark);
  if (hang) {
    for (const [x, y] of [[4, 18], [15, 16], [26, 18]] as const) { on.rect(x + 3, 5, x + 3, y - 7, P.leaf[0]); note(on, x, y, P.leaf[0], P.leaf[3]); }
    for (const [x, r] of [[1, 2.4], [12, 2.6], [23, 2.6], [34, 2.6]] as const) tuft(on, x, 4, r);
    return;
  }
  // on the ground, one still on its way
  for (const [x, y] of [[1, 21], [11, 22], [26, 21]] as const) note(on, x, y, P.bark[1], P.grey[3]);
  note(on, 19, 14, P.bark[1], P.grey[3]);
}

/** A stream between two banks and the bridge over it: its near half alone, or `whole`, a tune walking across. */
function bridge(on: Easel, whole: boolean): void {
  if (whole) on.bands([P.sky[1], P.sky[2]], [10]);
  else on.bands([P.grey[2], P.grey[3]], [10]);
  water(on, 18, whole ? P.sea : P.murk);
  for (const [from, to] of [[0, 5], [30, W - 1]] as const) {
    on.rect(from, 15, to, H - 1, P.grass[0]);
    on.rect(from, 15, to, 15, P.grass[2]);
    on.rect(from === 0 ? to + 1 : from - 1, 15, from === 0 ? to + 1 : from - 1, H - 1, P.ink);
  }
  const end = whole ? 32 : 17;
  for (const x of [9, 16, 24]) if (x < end) { on.rect(x - 1, 16, x + 2, 23, P.ink); on.rect(x, 16, x, 22, P.bark[2]); on.rect(x + 1, 16, x + 1, 22, P.bark[1]); }
  on.rect(2, 12, end + 1, 16, P.ink);
  for (let x = 3; x <= end; x++) for (let y = 13; y <= 15; y++) on.put(x, y, x % 5 === 4 ? P.bark[0] : P.bark[y === 13 ? 3 : y === 14 ? 2 : 1]);
  // the broken end, its planks uneven
  if (!whole) { on.rect(18, 12, 19, 13, P.ink); on.put(18, 13, P.pith[1]); on.rect(18, 15, 18, 16, on.rgb[10 * W + 18]!); }
  for (const x of whole ? [3, 12, 21] : [3]) note(on, x, 9, P.ink, whole ? P.sky[2] : P.grey[3]);
  if (whole) note(on, 30, 9, P.ink, P.sky[2]);
  else note(on, 11, 9, P.ink, P.grey[3]);
}

/** A clear night over a dark rise, the moon at the upper right. */
function nightfall(on: Easel): void {
  on.bands([P.dusk[0], P.dusk[1]], [13]);
  for (const [x, y] of [[4, 4], [12, 7], [18, 3], [7, 10]] as const) on.put(x, y, P.wall[2]);
  on.ball(30, 5, 3.2, 3.2, [P.lamp[1], P.lamp[2]], false);
  on.rect(0, 22, W - 1, H - 1, P.leaf[0]);
}

const SCENES = {
  // the branch snapped half way: its outer half hangs by a strip of bark, its pale wood bare at the break
  'broken-branch': {
    ill: (on) => {
      on.bands([P.grey[2], P.grey[3]], [12]);
      on.limb([-2, 7], [15, 9], 4, 3, P.bark);
      on.limb([18, 12], [30, 24], 2.6, 1.6, P.bark);
      for (const [x, y, n] of [[14, 5, 2], [14, 6, 4], [14, 7, 2], [14, 8, 5], [14, 9, 3], [14, 10, 5], [14, 11, 2]] as const) for (let i = 0; i < n; i++) on.put(x + i, y, i === n - 1 ? P.pith[0] : P.pith[1]);
      for (const [x, y] of [[17, 11], [18, 10], [19, 11], [17, 13], [18, 12], [20, 12]] as const) on.put(x, y, P.pith[1]);
      tuft(on, 30, 15, 3.4); tuft(on, 24, 22, 3.2); tuft(on, 33, 22, 3);
      // two leaves on their way down
      for (const [x, y] of [[9, 18], [10, 18], [10, 19], [14, 22], [15, 22]] as const) on.put(x, y, P.leaf[1]);
    },
    well: (on) => {
      on.bands([P.sky[1], P.sky[2]], [13]);
      on.limb([-2, 16], [36, 9], 3.8, 2, P.bark);
      on.limb([15, 13], [22, 4], 1.6, 1, P.bark);
      for (const [x, y, r] of [[5, 9, 3.4], [13, 7, 3.6], [23, 4, 3.6], [31, 5, 3.6], [11, 21, 3.4], [21, 18, 3.6], [30, 16, 3.6]] as const) tuft(on, x, y, r);
    },
  },
  // the fisherman in a thick scarf up to his mouth, sorry
  'sore-throat': {
    ill: (on) => {
      on.bands([P.murk[1], P.murk[2]], [14]);
      fisherman(on, false, 1);
      on.ball(18, 28, 15, 5, P.wool);
      // the scarf wound round, its end hanging down with a fringe
      const scarf = (x: number, y: number, along: number) => { if (on.rgb[y * W + x] !== P.ink) on.put(x, y, along % 5 < 2 ? P.red[1] : y < 21 ? P.warm[2] : P.warm[1]); };
      on.ball(18, 21.5, 11, 3, [P.warm[1]]);
      for (let y = 19; y <= 24; y++) for (let x = 7; x <= 28; x++) if (((x + 0.5 - 18) / 11) ** 2 + ((y + 0.5 - 21.5) / 3) ** 2 <= 1) scarf(x, y, x + 1);
      on.rect(21, 21, 27, H - 1, P.ink);
      for (let y = 21; y < H; y++) for (let x = 22; x <= 26; x++) on.put(x, y, (y - 20) % 4 === 3 ? P.red[1] : x < 24 ? P.warm[2] : P.warm[1]);
    },
    well: (on) => {
      on.bands([P.warm[1], P.warm[2]], [14]);
      fisherman(on, true, 2);
      note(on, 30, 11, P.ink, P.warm[2]); note(on, 2, 8, P.ink, P.warm[2]);
    },
  },
  // the notes of a tune stop far short of a small dark house on the far rise
  'far-home': {
    ill: (on) => {
      on.bands([P.dusk[1], P.dusk[2], P.dusk[3]], [6, 5]);
      for (let x = 0; x < W; x++) { const top = Math.round(20 - 8 * (x / 35) ** 2); for (let y = top; y < H; y++) on.put(x, y, y === top ? P.grass[1] : (x * 3 + y * 5) % 11 === 0 ? P.grass[1] : P.grass[0]); }
      cottage(on, 29, 13, 5, 3, false);
      for (const [x, y] of [[2, 17], [9, 16]] as const) note(on, x, y, P.ink, P.dusk[3]);
    },
    // the house near, its windows lit, the last note at its door
    well: (on) => {
      on.bands([P.dusk[0], P.dusk[1], P.dusk[2]], [8, 7]);
      for (let x = 0; x < W; x++) for (let y = 21; y < H; y++) on.put(x, y, y === 21 ? P.grass[1] : (x * 3 + y * 5) % 11 === 0 ? P.grass[1] : P.grass[0]);
      cottage(on, 17, 23, 15, 9, true);
      for (const [x, y] of [[2, 13], [10, 18]] as const) note(on, x, y, P.lamp[1], P.dusk[0]);
      on.put(20, 23, P.lamp[0]); on.put(21, 24, P.lamp[0]); on.put(19, 24, P.lamp[0]);
    },
  },
  // one boat alone on a grey sea
  'lone-boat': {
    ill: (on) => {
      on.bands([P.grey[1], P.grey[2], P.grey[3]], [4, 5]);
      water(on, 12, P.murk);
      rowingBoat(on, 10, 16, FISHERMAN);
      wake(on, 10, 20, P.murk[3]);
    },
    // as grey, and a second boat beside it
    well: (on) => {
      on.bands([P.grey[1], P.grey[2], P.grey[3]], [4, 5]);
      water(on, 12, P.murk);
      rowingBoat(on, 19, 14, NEIGHBOUR);
      wake(on, 19, 18, P.murk[3]);
      rowingBoat(on, 1, 18, FISHERMAN);
      wake(on, 1, 22, P.murk[3]);
    },
  },
  // the boat under a low dark sky, rain over the sea
  'grey-sky': {
    ill: (on) => {
      on.bands([P.grey[1], P.grey[2]], [11]);
      water(on, 14, P.murk);
      cloud(on, [[3, 4, 5], [11, 3, 5.5], [20, 4, 6], [30, 3, 6]], [P.murk[0], P.grey[0], P.grey[1]]);
      rowingBoat(on, 10, 18, FISHERMAN);
      wake(on, 10, 22, P.murk[3]);
      // the rain in long slanting strokes, from the cloud down to the sea
      for (const [x, y, n] of [[5, 9, 6], [11, 10, 5], [28, 9, 7], [34, 10, 6], [4, 18, 5], [31, 19, 5], [23, 9, 3], [8, 16, 3], [35, 19, 4]] as const) for (let i = 0; i < n; i++) on.put(x - (i >> 1), y + i, P.sea[3]);
    },
    // the sky open, the sun on the water
    well: (on) => {
      on.bands([P.sky[0], P.sky[1], P.sky[2]], [5, 5]);
      on.ball(28, 6, 4, 4, [P.lamp[1], P.lamp[2]], false);
      cloud(on, [[4, 7, 2], [8, 6, 2.6], [12, 7, 2]], P.cloud);
      water(on, 13, P.sea);
      for (let y = 14; y < H; y += 2) for (let x = 28 - (y >> 2); x < 29 + (y >> 2); x++) if ((x + y) % 3 !== 0) on.put(x, y, P.lamp[1]);
      rowingBoat(on, 5, 17, FISHERMAN);
      wake(on, 5, 21, P.sea[3]);
    },
  },
  // the boat thrown up a steep wave, its bow in the air
  'rough-sea': {
    ill: (on) => {
      on.bands([P.grey[1], P.grey[2], P.grey[3]], [5, 6]);
      // the flank the boat climbs, then the crest that stands over it
      const top = (x: number) => (x < 19 ? 23 - 0.4 * x : 15.4 - 11 * Math.sin((Math.min(1, (x - 18) / 10) * Math.PI) / 2));
      rowingBoat(on, 1, 19, SAILOR, -0.4);
      for (let x = 0; x < W; x++) for (let from = Math.round(top(x)), y = from; y < H; y++) on.put(x, y, y < from + 2 ? P.sea[3] : y < from + 4 && x % 3 !== 0 ? P.sea[2] : (x + y * 2) % 9 < 2 ? P.sea[0] : P.sea[1]);
      // the crest curls over toward the boat, spray off it
      on.rect(20, 5, 30, 6, P.sea[3]); on.rect(18, 7, 24, 7, P.sea[3]); on.rect(18, 8, 19, 9, P.sea[3]); on.rect(21, 8, 27, 9, P.sea[0]);
      for (const [x, y] of [[16, 5], [15, 9], [18, 3], [22, 2], [25, 3], [16, 12]] as const) on.put(x, y, P.sea[3]);
    },
    // the same boat level on a flat sea
    well: (on) => {
      on.bands([P.sky[0], P.sky[1], P.sky[2]], [6, 6]);
      cloud(on, [[25, 5, 2], [29, 4, 2.8], [33, 5, 2]], P.cloud);
      water(on, 15, P.sea);
      rowingBoat(on, 9, 17, SAILOR);
      wake(on, 9, 21, P.sea[3]);
    },
  },
  // a tear in the accordion's bellows, the air hissing out of it
  'leaking-bellows': {
    ill: (on) => {
      on.bands([P.murk[1], P.murk[2]], [13]);
      accordion(on, 3);
      for (const [x, y, n] of [[17, 9, 3], [16, 10, 4], [17, 11, 3], [17, 12, 2], [18, 13, 2], [18, 14, 1]] as const) on.rect(x, y, x + n - 1, y, P.ink);
      cloud(on, [[18, 5, 1.6], [14, 3, 2], [21, 2.5, 2.2]], P.cloud);
    },
    // a patch sewn over the tear
    well: (on) => {
      on.bands([P.warm[1], P.warm[2]], [13]);
      accordion(on, 0);
      on.rect(14, 9, 21, 16, P.wool[2]);
      on.rect(14, 16, 21, 16, P.wool[1]); on.rect(21, 9, 21, 16, P.wool[1]);
      for (let k = 0; k < 8; k += 2) for (const [x, y] of [[14 + k, 8], [14 + k, 17], [13, 9 + k], [22, 9 + k]] as const) on.put(x, y, P.wall[2]);
    },
  },
  // rain on the open notebook, the ink of its notes run down the page
  'washed-notebook': {
    ill: (on) => {
      on.bands([P.grey[1], P.grey[2]], [12]);
      notebook(on);
      for (const [x, y] of [[8, 9], [24, 10]] as const) {
        on.ball(x + 1, y + 1, 3.2, 2.2, [P.sea[1], P.sea[2]], false);
        for (const [dx, long] of [[-1, 6], [1, 9], [3, 5]] as const) for (let i = 1; i <= long; i++) on.put(x + dx, y + 1 + i, i === long ? P.sea[1] : P.sea[2]);
      }
      pageNote(on, 13, 16); pageNote(on, 29, 9);
      for (const [x, y] of [[4, 1], [12, 0], [19, 2], [27, 0], [33, 3], [2, 11], [34, 14]] as const) for (let i = 0; i < 3; i++) on.put(x - (i === 2 ? 1 : 0), y + i, P.sea[3]);
    },
    // every note back on its page
    well: (on) => {
      on.bands([P.warm[1], P.warm[2]], [12]);
      notebook(on);
      for (const [x, y] of [[5, 10], [10, 8], [22, 10], [28, 9], [6, 17], [12, 18], [21, 17], [27, 18]] as const) pageNote(on, x, y);
    },
  },
  // awake in bed, the moon still high in the window
  'wide-awake': {
    ill: (on) => bed(on, false),
    // asleep, the morning far off and the lamp out
    well: (on) => bed(on, true),
  },
  // a nestling alone on the grass, its nest empty on the branch over it
  'lost-nestling': {
    ill: (on) => {
      on.bands([P.grey[2], P.grey[3]], [10]);
      on.rect(0, 21, W - 1, H - 1, P.grass[0]);
      for (let x = 0; x < W; x++) if (Math.sin(x * 1.9) > -0.2) on.put(x, 20 + (x % 3 === 0 ? -1 : 0), P.grass[1]);
      on.limb([16, 13], [38, 11], 1.3, 1.8, P.bark);
      nestHollow(on, 25, 5);
      nest(on, 25, 5);
      bird(on, 11, 17, 1);
    },
    // back in it, its mother beside it
    well: (on) => {
      on.bands([P.sky[1], P.sky[2]], [12]);
      on.limb([-2, 20], [38, 17], 2, 2.4, P.bark);
      bird(on, 25, 10, 1.6);
      nestHollow(on, 11, 13);
      bird(on, 12, 11, 1);
      nest(on, 11, 13);
      tuft(on, 33, 22, 3);
    },
  },
  // the fiddle's string gone with a crack, its end curled in the air
  'snapped-string': {
    ill: (on) => {
      on.bands([P.murk[1], P.murk[2]], [13]);
      fiddle(on, 2);
      // its two ends sprung up off the body, two pixels thick
      for (const [x, y] of [[23, 9], [23, 8], [24, 7], [25, 6], [26, 5], [27, 4], [28, 3], [29, 2], [31, 2], [32, 3], [32, 5], [30, 6], [29, 5]] as const) on.rect(x, y, x + 1, y, P.lamp[2]);
      for (const [x, y] of [[12, 9], [12, 8], [12, 7], [12, 6], [12, 5], [13, 4], [14, 3], [15, 2], [17, 2], [18, 3], [17, 4]] as const) on.rect(x, y, x + 1, y, P.lamp[2]);
    },
    // all drawn tight again
    well: (on) => {
      on.bands([P.warm[1], P.warm[2]], [13]);
      fiddle(on, 3);
    },
  },
  // the net deep under the boat, empty
  net: {
    ill: (on) => net(on, false),
    // hauled up, fish in it
    well: (on) => net(on, true),
  },
  // a bird silent on its twig
  call: {
    ill: (on) => {
      on.bands([P.grey[2], P.grey[3]], [12]);
      on.limb([-2, 22], [38, 19], 1.2, 1.6, P.bark);
      bird(on, 20, 14, 1.7);
      tuft(on, 33, 14, 3);
    },
    // it sings, its call on the air
    well: (on) => {
      on.bands([P.sky[1], P.sky[2]], [12]);
      on.limb([-2, 22], [38, 19], 1.2, 1.6, P.bark);
      bird(on, 26, 14, 1.7);
      note(on, 3, 16, P.ink, P.sky[2]); note(on, 9, 10, P.ink, P.sky[2]);
    },
  },
  // a cottage by night, a window lit: somebody was woken
  night: {
    ill: (on) => {
      nightfall(on);
      cottage(on, 17, 23, 15, 8, true);
      // the noise that woke them, jagged
      for (const [x, y] of [[3, 12], [9, 9]] as const) for (const [dx, dy] of [[0, 0], [1, 1], [2, 2], [3, 3], [2, 4], [1, 5], [2, 6], [3, 7], [4, 8]] as const) on.rect(x + dx, y + dy, x + dx + 1, y + dy, P.red[2]);
    },
    // dark again, a soft tune going past it
    well: (on) => {
      nightfall(on);
      cottage(on, 17, 23, 15, 8, false);
      note(on, 2, 18, P.lamp[2], P.dusk[0]); note(on, 9, 13, P.lamp[2], P.dusk[0]);
    },
  },
  // the old songs fallen from the oak, or back in its crown
  songs: { ill: (on) => songs(on, false), well: (on) => songs(on, true) },
  bridge: { ill: (on) => bridge(on, false), well: (on) => bridge(on, true) },
} as const satisfies Readonly<Record<string, { ill: (on: Easel) => void; well: (on: Easel) => void }>>;

export type PaintedAilment = keyof typeof SCENES;
export const PAINTED_AILMENTS = Object.keys(SCENES) as readonly PaintedAilment[];

/** Rounds the four corners off: how many pixels each of the first rows loses. */
const CORNER = [4, 2, 1, 1] as const;

/** A picture made by `draw`, its corners round. */
function pictured(draw: (on: Easel) => void): Painting {
  const on = new Easel();
  draw(on);
  CORNER.forEach((cut, j) => { for (let i = 0; i < cut; i++) for (const y of [j, H - 1 - j]) { on.rgb[y * W + i] = -1; on.rgb[y * W + W - 1 - i] = -1; } });
  return on;
}

/** The picture of `id`, ill or made well. */
export const paintAilment = (id: PaintedAilment, well: boolean): Painting => pictured(SCENES[id][well ? 'well' : 'ill']);

/** A tune by itself: two notes under one beam. */
export const paintTune = (): Painting => pictured((on) => {
  on.bands([P.warm[1], P.warm[2]], [13]);
  // the beam falls a little to the left; the light edge first, so the notes stand off the ground
  for (const [grow, colour] of [[1, P.wall[2]], [0, P.ink]] as const) {
    for (const [cx, cy, top] of [[11, 20, 6], [24, 18, 4]] as const) {
      on.ball(cx, cy, 4.2 + grow, 3 + grow, [colour], false);
      on.rect(cx + 2 - grow, top - grow, cx + 3 + grow, cy + grow, colour);
    }
    for (let x = 13 - grow; x <= 27 + grow; x++) { const y = Math.round(6 - (x - 13) / 7); on.rect(x, y - grow, x, y + 3 + grow, colour); }
  }
});

/** The thought round a picture: its size, and how far the picture lies in from its left and top. */
export const THOUGHT = { w: 52, h: 46, padX: 8, padY: 6 } as const;

/** `picture` in a thought: a cloud with a billowing edge, two small puffs leading down to the head under its middle. */
export function paintThought(picture: Painting): Painting {
  const on = new Easel(THOUGHT.w, THOUGHT.h);
  const billows: (readonly [number, number, number])[] = [
    [8, 11, 6.5], [16, 7, 6], [26, 6, 5.5], [36, 7, 6], [44, 11, 6.5], [46, 19, 5], [44, 27, 6.5], [35, 31, 5.5], [25, 32, 5], [16, 31, 5.5], [8, 27, 6.5], [6, 19, 5],
  ];
  const puffs: (readonly [number, number, number])[] = [[25, 40, 2.6], [26, 44, 1.5]];
  // the line round all of it first, the paper of the cloud over that, a shade along its foot
  for (const [cx, cy, r] of [...billows, ...puffs]) on.ball(cx, cy, r, r, [P.cloud[0]], false);
  for (const [cx, cy, r] of [...billows, ...puffs]) on.ball(cx, cy, r - 1, r - 1, [cy > 25 ? P.cloud[1] : P.cloud[2]], false);
  for (const [cx, cy, r] of [...billows, ...puffs]) on.ball(cx - 0.3, cy - (cy > 25 ? 1.2 : 0), r - 1.3, r - 1.3, [P.wall[2]], false);
  on.rect(8, 7, 43, 30, P.wall[2]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const colour = picture.rgb[y * W + x]!;
    if (colour >= 0) on.put(x + THOUGHT.padX, y + THOUGHT.padY, colour);
  }
  return on;
}
