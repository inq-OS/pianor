import { createBitmap, type Bitmap } from './bitmap';
import { C } from './palette';

/**
 * The pictures of the stand's panel (ft_1_08.AC11), one per trainer, drawn here at their own size (64 x 48 fine pixels)
 * in the manner of the 1997 game's inventory items (the 1997 game has many good examples; `projects/painter/vocabulary/mi3.md`): a fat thing, a dozen colours, a rim in its own colour gone dark and
 * never black, one glint at the upper left, a checker only on glass. Drawn from shapes, not from a pack: no free pack
 * has an ear or a sight at this size (use-free-art-packs). The first sketches were approved.
 */

export const STAND_ART = { w: 64, h: 48 } as const;

type Pen = (x: number, y: number, colour: number) => void;

function canvas(): { bitmap: Bitmap & { pixels: Uint8Array }; at: (x: number, y: number) => number; pen: Pen } {
  const bitmap = createBitmap(STAND_ART.w, STAND_ART.h);
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < STAND_ART.w && y < STAND_ART.h;
  return {
    bitmap,
    at: (x, y) => (inside(x, y) ? bitmap.pixels[y * STAND_ART.w + x]! : C.clear),
    pen: (x, y, colour) => {
      if (inside(x, y)) bitmap.pixels[Math.floor(y) * STAND_ART.w + Math.floor(x)] = colour;
    },
  };
}

const within = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

/** Every pixel on the edge of what is drawn takes the dark of its own colour (`dark`), so the thing has a rim and no black line. */
function rimmed(bitmap: Bitmap & { pixels: Uint8Array }, dark: (colour: number) => number): Bitmap {
  const { w, h } = STAND_ART;
  const src = bitmap.pixels.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = src[y * w + x]!;
    if (c === C.clear) continue;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const xx = x + dx!, yy = y + dy!;
      return xx < 0 || yy < 0 || xx >= w || yy >= h || src[yy * w + xx] === C.clear;
    });
    if (edge) bitmap.pixels[y * w + x] = dark(c);
  }
  return bitmap;
}

/** How far each pixel of `inside` lies from its edge, in steps of one pixel (0 outside, 1 on the edge). */
function depthIn(inside: (x: number, y: number) => boolean): Float32Array {
  const { w, h } = STAND_ART;
  const depth = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    let best = 9;
    for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) {
      const d = Math.hypot(dx, dy);
      if (d < best && !inside(x + dx, y + dy)) best = d;
    }
    depth[y * w + x] = best;
  }
  return depth;
}

const EAR = { LIGHT: C.skin, MID: C.skinShade, SHADE: C.brownLight, DEEP: C.legDark, HOLE: C.brownDark } as const;

/** The ear's outline: a tall round top, narrowing to the lobe, its front (toward the sound) straighter. */
function inEar(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < 39 && y < STAND_ART.h && (within(x, y, 25, 18.5, 14.5, 17) || within(x, y, 23, 34, 9.5, 10.5));
}

/** The ear's skin at a point `d` pixels inside its edge: lit from the upper left; the rim rolls round its top and back, not its front. */
function earSkin(x: number, y: number, d: number): number {
  const t = (x - 25) / 13 + (y - 20) / 16;
  // the lobe: soft, one tone lighter at its front
  if (y >= 35) return x < 22 || t < 0.9 ? EAR.MID : EAR.SHADE;
  const onRim = !(x > 32 && y > 13);
  // the rolled rim: lit on its outside, a dark fold where it turns in
  if (onRim && d < 4.2) return t < 0.1 ? EAR.LIGHT : EAR.MID;
  if (onRim && d < 6) return EAR.DEEP;
  return t < -0.6 ? EAR.LIGHT : t < 0.5 ? EAR.MID : EAR.SHADE;
}

/** The sound running in from the right: three gold arcs, the nearest the palest, and an eighth note riding the outer one. */
function soundIn(bitmap: Bitmap & { pixels: Uint8Array }, pen: Pen): void {
  const arcs = [C.goldLight, C.gold, C.goldDark];
  [8, 13, 18].forEach((r, k) => {
    for (let a = -55; a <= 55; a += 2) {
      const x = Math.round(42 + r * Math.cos((a * Math.PI) / 180)), y = Math.round(26 + r * Math.sin((a * Math.PI) / 180));
      if (x <= 41) continue;
      pen(x, y, arcs[k]!);
      if (x + 1 < STAND_ART.w && bitmap.pixels[y * STAND_ART.w + x + 1] === C.clear) pen(x + 1, y, C.goldDark);
    }
  });
  for (let y = 7; y < 16; y++) for (let x = 51; x < 60; x++) if (within(x, y, 55, 12, 2.8, 2.1)) pen(x, y, C.ink);
  for (let y = 2; y < 12; y++) pen(57, y, C.ink);
  for (const [x, y] of [[58, 3], [59, 4], [60, 5], [60, 6], [59, 7]] as const) pen(x, y, C.ink);
  pen(54, 11, C.silver);
}

/**
 * The ear trainer (ft_1_10): a big ear, sharply listening, sound running into it in gold. Told from a bean by what an
 * ear has: a thick rim (the helix) that rolls round its top and back with a dark fold inside it, the rim's root curling
 * down into the bowl, a dark bowl with the hole, the little flap in front of the hole and a soft lobe below.
 */
export function listeningEar(): Bitmap {
  const { bitmap, pen } = canvas();
  const depth = depthIn(inEar);
  for (let y = 0; y < STAND_ART.h; y++) for (let x = 0; x < STAND_ART.w; x++) {
    const d = depth[y * STAND_ART.w + x]!;
    if (d > 0) pen(x, y, earSkin(x, y, d));
    // the bowl: dark, lower and toward the front, with the hole in it
    if (within(x, y, 29, 24, 6.5, 7)) pen(x, y, within(x, y, 31, 26, 2.8, 3.2) ? EAR.HOLE : x + y > 55 ? EAR.DEEP : EAR.SHADE);
  }
  // the rim's root: from the front of the top it curls down and in, over the bowl
  for (let a = -40; a <= 120; a += 3) {
    const x = 28 + 6 * Math.cos((a * Math.PI) / 180), y = 15 + 5.4 * Math.sin((a * Math.PI) / 180);
    for (let k = 0; k < 2; k++) pen(x + k, y, a < 40 ? EAR.LIGHT : EAR.MID);
  }
  // the flap in front of the hole
  for (let y = 22; y < 31; y++) for (let x = 33; x < 39; x++) if (within(x, y, 35.5, 26.5, 2.6, 3.6)) pen(x, y, x < 35 ? EAR.LIGHT : EAR.MID);
  const dark: Readonly<Record<number, number>> = { [EAR.LIGHT]: EAR.SHADE, [EAR.MID]: EAR.SHADE, [EAR.SHADE]: EAR.DEEP, [EAR.DEEP]: EAR.HOLE, [EAR.HOLE]: EAR.HOLE };
  rimmed(bitmap, (c) => dark[c] ?? EAR.HOLE);
  // one glint on the rim at the upper left
  for (const [x, y] of [[16, 9], [17, 8], [18, 7], [17, 9]] as const) pen(x, y, C.downLight);
  soundIn(bitmap, pen);
  return bitmap;
}

const SIGHT = { cx: 25.5, cy: 21.5, glass: 15.5, ring: 20 } as const;

/** The spyglass's barrel behind its eyepiece, off to the lower right: leather with brass bands, wider toward the ring. */
function barrel(x: number, y: number): number | null {
  const u = (x - SIGHT.cx + (y - SIGHT.cy)) / Math.SQRT2, v = (-(x - SIGHT.cx) + (y - SIGHT.cy)) / Math.SQRT2;
  const half = 11 - (u - 10) * 0.12;
  if (u < 10 || u > 40 || Math.abs(v) > half) return null;
  const band = (u > 24 && u < 27) || u > 37;
  const lit = v < -half * 0.35;
  if (band) return lit ? C.goldLight : C.gold;
  return lit ? C.brownLight : v > half * 0.5 ? C.brownDark : C.brown;
}

/** The eyepiece: pale glass in three flat tones from the upper left (a checker only where two meet) in a brass ring. */
function eyepiece(x: number, y: number): number | null {
  const { cx, cy, glass, ring } = SIGHT;
  const r = Math.hypot(x - cx, y - cy);
  if (r < glass) {
    const d = x - cx + (y - cy), checker = (x + 2 * y) % 5 === 0;
    const k = d < -8 || (checker && d < -3) ? 0 : d < 9 || (checker && d < 13) ? 1 : 2;
    return [C.downLight, C.down, C.downShade][k]!;
  }
  if (r >= ring) return null;
  const lit = Math.cos(Math.atan2(y - cy, x - cx) + (135 * Math.PI) / 180);
  const band = (r - glass) / (ring - glass);
  if (lit > 0.6 && band > 0.3 && band < 0.75) return C.goldLight;
  return lit > -0.25 ? C.gold : lit > -0.8 ? C.goldDark : C.brown;
}

/** On the glass: five staff lines, red cross hairs stopping short of the note, and the note, a fat tilted head with its stem and flag. */
function staffInSight(pen: Pen): void {
  const { cx, cy, glass, ring } = SIGHT;
  const mx = Math.floor(cx), my = Math.floor(cy);
  for (const ly of [-8, -4, 0, 4, 8]) for (let x = 0; x < STAND_ART.w; x++) if (Math.abs(x - cx) < glass - 1 && Math.hypot(x - cx, ly) < glass - 1) pen(x, my + ly, C.ink);
  for (let d = -ring - 1; d <= ring + 1; d++) {
    if (Math.abs(d) < 8) continue;
    pen(Math.floor(cx + d + 0.5), my + 1, C.red);
    pen(mx + 1, Math.floor(cy + d), C.red);
  }
  const cos = Math.cos(0.4), sin = Math.sin(0.4);
  for (let y = my - 5; y <= my + 5; y++) for (let x = mx - 6; x <= mx + 6; x++) {
    const u = x - cx, v = y - cy;
    if (((u * cos + v * sin) / 4.4) ** 2 + ((-u * sin + v * cos) / 3.1) ** 2 <= 1) pen(x, y, C.ink);
  }
  for (let y = my - 12; y < my; y++) { pen(mx + 3, y, C.ink); pen(mx + 4, y, C.ink); }
  for (const [dx, dy] of [[5, -12], [6, -11], [7, -10], [7, -9], [8, -8], [8, -7], [7, -6]] as const) pen(mx + dx, my + dy, C.ink);
}

/**
 * The note-name trainer (ft_0_17): a note on a staff of five lines, seen through the eyepiece of a brass spyglass whose
 * barrel runs off to the lower right, with red cross hairs on the note. The five lines and the flag make it a note,
 * the barrel makes the ring a spyglass and not a clock's face.
 */
export function noteInSight(): Bitmap {
  const { bitmap, pen } = canvas();
  for (let y = 0; y < STAND_ART.h; y++) for (let x = 0; x < STAND_ART.w; x++) {
    const c = eyepiece(x, y) ?? barrel(x, y);
    if (c !== null) pen(x, y, c);
  }
  staffInSight(pen);
  const dark: Readonly<Record<number, number>> = {
    [C.down]: C.downShade, [C.downLight]: C.downShade, [C.downShade]: C.silverDark, [C.goldLight]: C.goldDark, [C.gold]: C.brown,
    [C.goldDark]: C.brownDark, [C.brown]: C.brownDark, [C.brownLight]: C.brownDark, [C.brownDark]: C.brownDark, [C.red]: C.redDark, [C.ink]: C.ink,
  };
  rimmed(bitmap, (c) => dark[c] ?? C.ink);
  // a glint on the glass at the upper left, and on the note's head
  const { cx, cy } = SIGHT;
  for (let a = 200; a < 250; a += 4) pen(Math.floor(cx + 12 * Math.cos((a * Math.PI) / 180)), Math.floor(cy + 12 * Math.sin((a * Math.PI) / 180)), C.white);
  pen(Math.floor(cx) - 2, Math.floor(cy) - 1, C.silver);
  return bitmap;
}

/**
 * The scales and chords trainer (ft_1_29): three wooden steps going up to the right with a black note on each, a scale
 * climbing. AX-3 provisional: a first sketch from shapes so the trainer can be reached; the painter draws the real one
 * (the TODO in the feature file).
 */
export function scaleSteps(): Bitmap {
  const { bitmap, pen } = canvas();
  const STEP_W = 20, RISE = 12, FLOOR = 46;
  for (let x = 2; x < 62; x++) {
    const step = Math.min(2, Math.floor((x - 2) / STEP_W));
    const top = FLOOR - RISE * (step + 1);
    for (let y = top; y < FLOOR; y++) pen(x, y, y < top + 3 ? C.goldLight : C.gold);
  }
  for (let step = 0; step < 3; step++) {
    const cx = 2 + step * STEP_W + 9, cy = FLOOR - RISE * (step + 1) - 4;
    for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 5; x <= cx + 5; x++) if (within(x, y, cx, cy, 4.5, 3)) pen(x, y, C.ink);
    for (let y = cy - 14; y <= cy; y++) { pen(cx + 4, y, C.ink); pen(cx + 3, y, C.ink); }
  }
  rimmed(bitmap, (c) => (c === C.goldLight ? C.goldDark : c === C.gold ? C.brown : C.brownDark));
  // a glint on each head
  for (let step = 0; step < 3; step++) pen(2 + step * STEP_W + 7, FLOOR - RISE * (step + 1) - 6, C.silver);
  return bitmap;
}

/**
 * Chord from its name (ft_1_29 slice B): three black notes stacked on one stem, a chord, on a wooden board. AX-3
 * provisional: a first sketch from shapes; the painter draws the real one (the TODO in the feature file).
 */
export function chordBoard(): Bitmap {
  const { bitmap, pen } = canvas();
  for (let y = 4; y < 46; y++) for (let x = 6; x < 58; x++) if (within(x, y, 32, 25, 27, 22)) pen(x, y, y < 10 ? C.goldLight : C.gold);
  for (const cy of [33, 26, 19]) {
    for (let y = cy - 3; y <= cy + 3; y++) for (let x = 22; x <= 34; x++) if (within(x, y, 28, cy, 5, 3)) pen(x, y, C.ink);
  }
  for (let y = 8; y <= 33; y++) { pen(33, y, C.ink); pen(34, y, C.ink); }
  rimmed(bitmap, (c) => (c === C.goldLight ? C.goldDark : c === C.gold ? C.brown : C.brownDark));
  for (const cy of [33, 26, 19]) pen(26, cy - 2, C.silver);
  return bitmap;
}

/** The guitar's own directions: u runs along the strings from the end of the body to the head, v across them, down to the right. */
const alongGuitar = (x: number, y: number) => ({ u: (x - 20) * 0.88 - (y - 30) * 0.47 + 13, v: (x - 20) * 0.47 + (y - 30) * 0.88 });

/** The guitar's body: the wide lower part and the shoulders, with the waist between them. */
function inGuitarBody(x: number, y: number): boolean {
  const { u, v } = alongGuitar(x, y);
  return within(u, v, 13, 0, 13, 14.5) || within(u, v, 27.5, 0, 9.5, 11) || (u > 16 && u < 27 && Math.abs(v) < 9.6);
}

/** The top of the body at (u, v), `deep` pixels in from its edge: dark binding, the wood lit from the upper left, the sound hole and the bridge. */
function guitarTop(u: number, v: number, deep: number): number {
  if (Math.abs(u - 9.5) < 1.4 && Math.abs(v) < 6.5) return u > 9.9 ? C.brown : C.brownDark;
  const hole = Math.hypot(u - 25.5, v);
  if (hole < 5) return u - 25.5 - v > 2.6 ? C.brown : C.brownDark;
  if (hole < 6 || deep < 2) return C.orangeDark;
  const lit = -v * 0.8 - (u - 14) * 0.35;
  return lit > 7 ? C.goldLight : lit < -8.5 ? C.orange : C.orangeLight;
}

/** The neck with its frets, and the head, a little wider, with the nut and the pegs; `clear` beside them. */
function guitarNeck(u: number, v: number): number {
  const out = Math.abs(v);
  if (u > 30.5 && u < 51.5 && out <= 2.6) return (u - 30.5) % 5.5 < 1.1 ? C.silver : v < -1.4 ? C.brown : C.brownDark;
  if (u >= 51.5 && u < 59.5 && out <= 3.8) return u < 52.6 ? C.cream : v < -1.8 ? C.brownLight : C.brown;
  return u >= 53 && u < 59 && out > 3.8 && out <= 6 && (u - 53) % 3.4 < 1.8 ? C.silver : C.clear;
}

/** Backing tracks (ft_1_81): a nylon-string guitar lying aslant, seen from the front, the side of its body dark under the top. */
export function guitar(): Bitmap {
  const { bitmap, pen } = canvas();
  const top = depthIn(inGuitarBody);
  for (let y = 0; y < STAND_ART.h; y++) for (let x = 0; x < STAND_ART.w; x++) {
    const { u, v } = alongGuitar(x, y), deep = top[y * STAND_ART.w + x]!;
    if (deep > 0) pen(x, y, guitarTop(u, v, deep));
    else if ([[1, 1], [1, 2], [0, 2], [2, 3]].some(([dx, dy]) => inGuitarBody(x - dx!, y - dy!))) pen(x, y, C.brownDark);
    const neck = guitarNeck(u, v);
    if (neck !== C.clear) pen(x, y, neck);
  }
  // one glint at the upper left
  for (let i = 0; i < 4; i++) pen(13 + i, 21 - i, C.white);
  return bitmap;
}

/**
 * The student's band (ft_1_83): a page with four lines of notes under each other, each musician's in its own colour. AX-3
 * provisional: a first sketch from shapes; the painter draws the real one (the TODO in the feature file).
 */
export function bandPage(): Bitmap {
  const { bitmap, pen } = canvas();
  const { w, h } = STAND_ART;
  for (let y = 3; y < h - 3; y++) for (let x = 4; x < w - 4; x++) pen(x, y, x > w - 8 || y > h - 7 ? C.downShade : C.down);
  rimmed(bitmap, () => C.brownLight);
  // each note a bar: how far in, how long, how far up its line
  const lines: readonly [number, readonly (readonly [number, number, number])[]][] = [
    [C.ink, [[9, 8, 1], [19, 6, 3], [27, 8, 2], [37, 6, 3], [45, 9, 1]]],
    [C.blue, [[9, 16, 0], [27, 8, 1], [37, 16, 0]]],
    [C.orangeDark, [[9, 9, 2], [9, 9, 0], [27, 9, 2], [27, 9, 0], [45, 9, 2], [45, 9, 0]]],
    [C.green, [[9, 16, 1], [27, 26, 0]]],
  ];
  lines.forEach(([colour, notes], i) => {
    for (const [x, long, up] of notes) for (let dx = 0; dx < long; dx++) for (let dy = 0; dy < 2; dy++) pen(x + dx, 13 + i * 9 - up * 2 + dy, colour);
  });
  return bitmap;
}

/**
 * Kiur's Learn (ft_1_32 rule 14): an open music book, a staff on its right page with a row of notes growing bar by bar
 * (one note, then two, then three). AX-3 provisional: a first sketch from shapes; the painter draws the real one (the
 * TODO in ft_1_32).
 */
export function learnBook(): Bitmap {
  const { bitmap, pen } = canvas();
  const { w, h } = STAND_ART;
  // the cover, then two cream pages meeting at the spine in the middle
  for (let y = 8; y < h - 4; y++) for (let x = 3; x < w - 3; x++) pen(x, y, C.brown);
  for (let y = 6; y < h - 7; y++) for (let x = 6; x < w - 6; x++) pen(x, y, x === w / 2 || x === w / 2 - 1 ? C.downShade : C.down);
  rimmed(bitmap, (c) => (c === C.brown ? C.brownDark : c === C.down || c === C.downShade ? C.brownLight : C.ink));
  // a staff on each page
  for (const left of [9, w / 2 + 3]) for (let line = 0; line < 5; line++) for (let x = left; x < left + w / 2 - 12; x++) pen(x, 14 + line * 4, C.dim);
  // notes growing: bar 1 one note, bar 2 two, bar 3 three (heads 3 x 3, stems up)
  const note = (x: number, y: number) => {
    for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 4; dx++) pen(x + dx, y + dy, C.ink);
    for (let dy = -10; dy < 1; dy++) pen(x + 3, y + dy, C.ink);
  };
  [[12, 26]].forEach(([x, y]) => note(x!, y!));
  [[20, 24], [25, 22]].forEach(([x, y]) => note(x!, y!));
  [[w / 2 + 5, 26], [w / 2 + 11, 24], [w / 2 + 17, 22]].forEach(([x, y]) => note(x!, y!));
  // the bar lines between them
  for (const x of [18, w / 2 + 23]) for (let y = 14; y < 31; y++) pen(x, y, C.dim);
  // a glint on the cover's upper left
  pen(5, 10, C.brownLight);
  pen(6, 10, C.brownLight);
  return bitmap;
}

/**
 * Kiur's Tug (ft_1_21.AC14): a thick rope across with the red rag tied in its middle, as on the tug's board. AX-3
 * provisional: a first sketch from shapes; the painter draws the real one (the TODO in ft_1_32).
 */
export function tugRope(): Bitmap {
  const { bitmap, pen } = canvas();
  const { w } = STAND_ART;
  const hemp = [C.buffDeep, C.buffDark, C.buff, C.buffLight] as const;
  // the rope sags a little in the middle; its strands twist in stripes that lean
  for (let x = 2; x < w - 2; x++) {
    const sag = Math.round(3 * Math.sin((Math.PI * (x - 2)) / (w - 4)));
    for (let dy = 0; dy < 7; dy++) {
      const y = 18 + sag + dy;
      const band = ((x + dy * 2) % 6) < 3 ? 2 : 1;
      pen(x, y, dy === 1 ? C.buffLight : dy === 5 ? C.buffDark : hemp[band]);
    }
  }
  // the rag: knotted on the rope's middle, its two tails hanging down
  const cx = w / 2;
  for (let y = 16; y < 28; y++) for (let x = cx - 4; x < cx + 4; x++) pen(x, y, y < 18 || y > 25 ? C.redDark : C.red);
  for (let y = 28; y < 42; y++) {
    const swing = Math.round((y - 28) / 4);
    for (let dx = 0; dx < 3; dx++) {
      pen(cx - 5 - swing + dx, y, dx === 0 ? C.redDark : C.red);
      pen(cx + 2 + swing + dx, y, dx === 2 ? C.redDark : C.red);
    }
  }
  pen(cx - 2, 19, C.redLight);
  pen(cx - 1, 19, C.redLight);
  return rimmed(bitmap, (c) => (c === C.red || c === C.redLight ? C.redDark : c === C.redDark ? C.ink : C.groove));
}

/**
 * The lesson book (ft_1_39): a cream page with three white keys and the black key between the first two, a red bracket over
 * the white key and the black key beside it: a half step, the first lesson. AX-3 provisional: a first sketch from shapes;
 * the painter draws the real one (the TODO in ft_1_39).
 */
export function lessonKeys(): Bitmap {
  const { bitmap, pen } = canvas();
  const { w, h } = STAND_ART;
  // the page
  for (let y = 4; y < h - 2; y++) for (let x = 4; x < w - 4; x++) pen(x, y, C.down);
  // three white keys, 14 wide, from the page's foot up
  const left = 11, keyW = 14, top = 20, foot = h - 6;
  for (let k = 0; k < 3; k++) for (let y = top; y < foot; y++) for (let x = left + k * keyW; x < left + (k + 1) * keyW - 1; x++) pen(x, y, C.white);
  // the black key between the first two
  for (let y = top; y < top + 15; y++) for (let x = left + keyW - 4; x < left + keyW + 4; x++) pen(x, y, C.ink);
  rimmed(bitmap, (c) => (c === C.down ? C.brownLight : c === C.white ? C.dim : C.ink));
  // the bracket: over the first white key's middle and the black key's
  const a = left + 5, b = left + keyW, y0 = 12;
  for (let x = a; x <= b; x++) { pen(x, y0, C.red); pen(x, y0 + 1, C.red); }
  for (const x of [a, b]) for (let y = y0; y < y0 + 5; y++) { pen(x, y, C.red); pen(x + 1, y, C.red); }
  // a glint on the page's upper left
  pen(6, 6, C.white);
  return bitmap;
}

/**
 * The touch trainer (ft_1_60): a card of paper with a bit of staff, three notes on it with their stems down, a dot over each
 * head and one slur over the dots: portato as it is written. AX-3 provisional: a first sketch from shapes; the painter draws
 * the real one (TODO(painter, R2) in ft_1_60).
 */
export function touchSlur(): Bitmap {
  const { bitmap, pen } = canvas();
  for (let y = 6; y < 44; y++) for (let x = 3; x < 61; x++) pen(x, y, y < 9 ? C.white : C.cream);
  // three staff lines
  for (const ly of [28, 33, 38]) for (let x = 6; x < 58; x++) pen(x, ly, C.dim);
  const heads = [{ cx: 17, cy: 33 }, { cx: 32, cy: 28 }, { cx: 47, cy: 33 }];
  for (const { cx, cy } of heads) {
    for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 4; x <= cx + 4; x++) if (within(x, y, cx, cy, 3.8, 2.6)) pen(x, y, C.ink);
    // the stem down from the head's left, the dot over the head
    for (let y = cy; y <= cy + 9; y++) pen(cx - 3, y, C.ink);
    for (let y = cy - 6; y <= cy - 5; y++) for (let x = cx - 1; x <= cx; x++) pen(x, y, C.ink);
  }
  // the slur over the dots, from the first note to the last
  for (let x = 13; x <= 51; x++) {
    const t = (x - 32) / 19;
    const y = Math.round(23 - 9 * (1 - t * t));
    pen(x, y, C.ink);
    pen(x, y + 1, C.ink);
  }
  rimmed(bitmap, (c) => (c === C.cream || c === C.white ? C.brownLight : c === C.dim ? C.dim : C.ink));
  return bitmap;
}

/**
 * Transposing (ft_1_72 rule 7): five staff lines on a card, a pale note low, an arrow going up and the same note in ink higher.
 * AX-3 provisional: a first sketch from shapes; the painter draws the real one (TODO(painter, R2) in ft_1_72).
 */
export function movedNote(): Bitmap {
  const { bitmap, pen } = canvas();
  for (let y = 5; y < 45; y++) for (let x = 3; x < 61; x++) pen(x, y, y < 8 ? C.white : C.cream);
  for (const ly of [13, 19, 25, 31, 37]) for (let x = 6; x < 58; x++) pen(x, ly, C.dim);
  const note = (cx: number, cy: number, ink: number) => {
    for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 5; x <= cx + 5; x++) if (within(x, y, cx, cy, 4.6, 3.1)) pen(x, y, ink);
    for (let y = cy - 14; y <= cy; y++) pen(cx + 4, y, ink);
  };
  note(15, 37, C.brownLight);
  note(48, 25, C.ink);
  // the arrow between them
  for (let y = 21; y <= 35; y++) for (let x = 30; x <= 32; x++) pen(x, y, C.blue);
  for (let i = 0; i < 7; i++) for (let x = 31 - i; x <= 31 + i; x++) pen(x, 14 + i, C.blue);
  rimmed(bitmap, (c) => (c === C.cream || c === C.white ? C.brownLight : c));
  return bitmap;
}

/**
 * Endings (ft_1_75 rule 8): five staff lines on a card, two notes stepping down, a dashed empty place after them and the final bar line.
 * AX-3 provisional: a first sketch from shapes; the painter draws the real one (TODO(painter, R2) in ft_1_75).
 */
export function openEnding(): Bitmap {
  const { bitmap, pen } = canvas();
  for (let y = 5; y < 45; y++) for (let x = 3; x < 61; x++) pen(x, y, y < 8 ? C.white : C.cream);
  for (const ly of [13, 19, 25, 31, 37]) for (let x = 6; x < 58; x++) pen(x, ly, C.dim);
  for (const [cx, cy] of [[12, 25], [25, 28]] as const) {
    for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 5; x <= cx + 5; x++) if (within(x, y, cx, cy, 4.6, 3.1)) pen(x, y, C.ink);
    for (let y = cy - 14; y <= cy; y++) pen(cx + 4, y, C.ink);
  }
  // the empty place, dashed, three on and two off
  for (let i = 0; i < 32; i++) if (i % 5 < 3) for (const x of [34, 35, 47, 48]) pen(x, 10 + i, C.blue);
  for (let i = 0; i < 15; i++) if (i % 5 < 3) for (const y of [10, 11, 40, 41]) pen(34 + i, y, C.blue);
  // the end of the tune: a thin line and a thick one
  for (let y = 13; y <= 37; y++) for (const x of [52, 55, 56, 57]) pen(x, y, C.ink);
  rimmed(bitmap, (c) => (c === C.cream || c === C.white ? C.brownLight : c));
  return bitmap;
}

/**
 * Notes by ear (ft_1_92 rule 7): two notes with a dashed empty place between them, and sound coming up out of it. AX-3 provisional:
 * a first sketch from shapes; the painter draws the real one (TODO(painter, R2) in ft_1_92).
 */
export function notesByEar(): Bitmap {
  const { bitmap, pen } = canvas();
  for (let y = 5; y < 45; y++) for (let x = 3; x < 61; x++) pen(x, y, y < 8 ? C.white : C.cream);
  for (const ly of [25, 31, 37]) for (let x = 6; x < 58; x++) pen(x, ly, C.dim);
  for (const [cx, cy] of [[13, 34], [51, 31]] as const) {
    for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 5; x <= cx + 5; x++) if (within(x, y, cx, cy, 4.6, 3.1)) pen(x, y, C.ink);
    for (let y = cy - 14; y <= cy; y++) pen(cx + 4, y, C.ink);
  }
  for (let i = 0; i < 18; i++) if (i % 5 < 3) for (const x of [25, 26, 38, 39]) pen(x, 23 + i, C.blue);
  for (let i = 0; i < 15; i++) if (i % 5 < 3) for (const y of [23, 24, 39, 40]) pen(25 + i, y, C.blue);
  // two arcs over the empty place, opening upward
  for (const r of [6, 11]) for (let x = 32 - r; x <= 32 + r; x++) for (let y = 9; y <= 21; y++) if (Math.abs(Math.hypot(x - 32, y - 22) - r) < 0.9 && 22 - y > Math.abs(x - 32) * 0.7) pen(x, y, C.blue);
  rimmed(bitmap, (c) => (c === C.cream || c === C.white ? C.brownLight : c));
  return bitmap;
}

/**
 * A steady beat (ft_1_77 rule 7): four notes at even distances on one line, each over its dot of the beat lane. AX-3 provisional:
 * a first sketch from shapes; the painter draws the real one (TODO(painter, R2) in ft_1_77).
 */
export function evenBeats(): Bitmap {
  const { bitmap, pen } = canvas();
  for (let y = 5; y < 45; y++) for (let x = 3; x < 61; x++) pen(x, y, y < 8 ? C.white : C.cream);
  for (const ly of [11, 17, 23, 29]) for (let x = 6; x < 58; x++) pen(x, ly, C.dim);
  for (const cx of [12, 25, 38, 51]) {
    for (let y = 20; y <= 26; y++) for (let x = cx - 5; x <= cx + 5; x++) if (within(x, y, cx, 23, 4.6, 3.1)) pen(x, y, C.ink);
    for (let y = 10; y <= 23; y++) pen(cx + 4, y, C.ink);
    for (let y = 34; y <= 40; y++) for (let x = cx - 3; x <= cx + 3; x++) if (within(x, y, cx, 37, 3.2, 3.2)) pen(x, y, C.blue);
  }
  rimmed(bitmap, (c) => (c === C.cream || c === C.white ? C.brownLight : c));
  return bitmap;
}

/**
 * A slow pace (ft_1_96 rule 7): a long weight hanging from the top, the way it swings to either side, and under it two notes far
 * apart, one at each end of the swing. AX-3 provisional: a first sketch from shapes; the painter draws the real one
 * (TODO(painter, R2) in ft_1_96).
 */
export function slowSwing(): Bitmap {
  const { bitmap, pen } = canvas();
  for (let y = 5; y < 45; y++) for (let x = 3; x < 61; x++) pen(x, y, y < 8 ? C.white : C.cream);
  for (let x = 6; x < 58; x++) pen(x, 38, C.dim);
  for (let x = 28; x <= 35; x++) for (const y of [8, 9]) pen(x, y, C.ink);
  const reach = 21;
  // the way of the weight, dashed
  for (let deg = -50; deg <= 50; deg++) if (Math.abs(deg) % 14 < 8) pen(Math.round(32 + reach * Math.sin((deg * Math.PI) / 180)), Math.round(9 + reach * Math.cos((deg * Math.PI) / 180)), C.blue);
  const ex = 32 + reach * Math.sin((-38 * Math.PI) / 180), ey = 9 + reach * Math.cos((-38 * Math.PI) / 180);
  for (let i = 0; i <= 40; i++) for (const d of [0, 1]) pen(Math.round(32 + ((ex - 32) * i) / 40) + d, Math.round(9 + ((ey - 9) * i) / 40), C.brownDark);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 64; x++) if (within(x, y, ex, ey, 4.2, 4.2)) pen(x, y, within(x, y, ex - 1.2, ey - 1.2, 1.6, 1.6) ? C.goldLight : C.gold);
  for (const cx of [13, 50]) {
    for (let y = 35; y <= 41; y++) for (let x = cx - 5; x <= cx + 5; x++) if (within(x, y, cx, 38, 4.6, 3.1)) pen(x, y, C.ink);
    for (let y = 26; y <= 38; y++) pen(cx + 4, y, C.ink);
  }
  rimmed(bitmap, (c) => (c === C.cream || c === C.white ? C.brownLight : c));
  return bitmap;
}

/** A thick sheet in light at the top and in shade at the right and the foot, its lower right corner turned up. */
function curledSheet(pen: Pen): void {
  const colourAt = (x: number, y: number, cut: number): number => {
    if (cut > -6 && x > 55 && y > 39) return cut > -2 ? C.brownLight : C.white;
    if (y < 6 || x < 4) return C.white;
    return x > 58 || y > 42 ? C.downShade : C.cream;
  };
  for (let y = 3; y < 46; y++) for (let x = 2; x < 62; x++) if (x + y <= 101) pen(x, y, colourAt(x, y, x + y - 101));
}

/** A note on a line at y 22, its head leaning up to the right as an engraver's does, its stem two wide. */
function leaningNote(pen: Pen, cx: number, hollow: boolean): void {
  for (let y = 17; y <= 27; y++) for (let x = cx - 7; x <= cx + 7; x++) {
    const dx = x - cx;
    if (within(dx, y - 22 + dx * 0.28, 0, 0, 5.9, 3.7)) pen(x, y, hollow && within(dx, y - 22 + dx * 0.5, 0, 0, 3.9, 1.5) ? C.cream : C.ink);
  }
  for (let y = 7; y <= 20; y++) for (const x of [cx + 4, cx + 5]) pen(x, y, C.ink);
  if (!hollow) for (const [x, y] of [[cx - 3, 21], [cx - 2, 20]] as const) pen(x, y, C.silver);
}

/** A held key's bar, glossy; or its place still empty, dashed. */
function heldBar(pen: Pen, x0: number, x1: number, full: boolean): void {
  const gloss = (y: number) => (y < 32 ? C.leafLight : y > 35 ? C.leafDark : C.leaf);
  for (let y = 29; y <= 38; y++) for (let x = x0; x <= x1; x++) {
    const side = x === x0 || x === x1, end = y === 29 || y === 38;
    if (side && end) continue;
    if (full) pen(x, y, side || end ? C.leafDark : gloss(y));
    else if ((side || end) && (x + y) % 4 < 2) pen(x, y, C.brownDark);
  }
  if (full) for (const x of [x0 + 2, x0 + 3, x0 + 4]) pen(x, 31, C.white);
}

/**
 * Joining notes (ft_1_91 rule 7): two notes under one slur, their hold bars end to end, and a third with its dot over a short
 * bar. AX-3 provisional: a first sketch from shapes; the painter draws the real one (TODO(painter, R2) in ft_1_91).
 */
export function joinedNotes(): Bitmap {
  const { bitmap, pen } = canvas();
  for (let y = 5; y < 45; y++) for (let x = 3; x < 61; x++) pen(x, y, y < 8 ? C.white : C.cream);
  for (const ly of [19, 25, 31]) for (let x = 6; x < 58; x++) pen(x, ly, C.dim);
  for (const cx of [13, 31, 49]) {
    for (let y = 22; y <= 28; y++) for (let x = cx - 5; x <= cx + 5; x++) if (within(x, y, cx, 25, 4.6, 3.1)) pen(x, y, C.ink);
    for (let y = 25; y <= 35; y++) pen(cx - 4, y, C.ink);
  }
  for (let x = 12; x <= 32; x++) for (const thick of [0, 1]) pen(x, Math.round(18 - 7 * (1 - ((x - 22) / 10) ** 2)) + thick, C.ink);
  for (let y = 16; y <= 18; y++) for (let x = 48; x <= 50; x++) pen(x, y, C.ink);
  for (const [x0, x1] of [[8, 25], [27, 44], [46, 51]] as const) for (let y = 38; y <= 42; y++) for (let x = x0; x <= x1; x++) pen(x, y, C.blue);
  rimmed(bitmap, (c) => (c === C.cream || c === C.white ? C.brownLight : c));
  return bitmap;
}

/**
 * The rhythm trainer (ft_1_78 rule 11): a thick sheet, its corner curled, with a half note and two quarters on one line, each over a
 * bar as long as it is held: two full and glossy, the last still an empty dashed place, as on the trainer's own lane.
 */
export function heldTaps(): Bitmap {
  const { bitmap, pen } = canvas();
  curledSheet(pen);
  for (let x = 6; x < 58; x++) pen(x, 22, C.dim);
  leaningNote(pen, 12, true);
  leaningNote(pen, 36, false);
  leaningNote(pen, 50, false);
  heldBar(pen, 7, 29, true);
  heldBar(pen, 32, 42, true);
  heldBar(pen, 45, 55, false);
  // the curl's own edge stays darker than the sheet's
  return rimmed(bitmap, (c) => (c === C.brownLight ? C.brown : C.brownLight));
}

/**
 * Major and minor (ft_1_76 rule 7): one note on one line of a staff twice, on the light half of a card as it is and on the dark half
 * with a flat. AX-3 provisional: a first sketch from shapes; the painter draws the real one (TODO(painter, R2) in ft_1_76).
 */
export function twoColours(): Bitmap {
  const { bitmap, pen } = canvas();
  for (let y = 5; y < 45; y++) for (let x = 3; x < 61; x++) pen(x, y, x < 32 ? (y < 8 ? C.white : C.cream) : C.silver);
  for (const ly of [13, 19, 25, 31, 37]) for (let x = 6; x < 58; x++) pen(x, ly, C.dim);
  for (const cx of [17, 50]) {
    for (let y = 22; y <= 28; y++) for (let x = cx - 5; x <= cx + 5; x++) if (within(x, y, cx, 25, 4.6, 3.1)) pen(x, y, C.ink);
    for (let y = 11; y <= 25; y++) pen(cx + 4, y, C.ink);
  }
  // the flat before the second: its stem and its bowl
  for (let y = 14; y <= 29; y++) for (const x of [36, 37]) pen(x, y, C.ink);
  for (let y = 20; y <= 29; y++) for (let x = 37; x <= 43; x++) if (within(x, y, 37, 24.5, 6, 5) && !within(x, y, 37, 24, 3.4, 2.6)) pen(x, y, C.ink);
  rimmed(bitmap, (c) => (c === C.cream || c === C.white ? C.brownLight : c));
  return bitmap;
}

/**
 * The colour row (ft_1_61): three fat glass marbles, red, gold and green, in the hollows of an oak board, each with its light
 * from the upper left, the colour it throws back at its foot and one glint.
 */
export function colourDots(): Bitmap {
  const { bitmap, at, pen } = canvas();
  // the board: its top seen a little from above, its front edge in shade, its corners worn round
  for (let y = 25; y <= 42; y++) for (let x = 2; x < 62; x++) {
    const slant = Math.max(0, 33 - y) * 0.35, worn = y === 25 || y === 42 ? 2 : y === 26 || y === 41 ? 1 : 0;
    if (x < 2 + slant + worn || x > 61 - slant - worn) continue;
    const grain = (x * 3 + Math.round(3 * Math.sin(x / 9)) + y * 17) % 29 < 7 && y % 3 === 0;
    pen(x, y, y >= 38 ? (y === 38 ? C.buffLight : grain ? C.brown : C.buffDeep) : grain ? C.buffDark : C.buff);
  }
  const marbles = [
    { cx: 12, tones: [C.redDark, C.red, C.redLight, C.pinkLight] },
    { cx: 32, tones: [C.goldDark, C.gold, C.goldLight, C.white] },
    { cx: 52, tones: [C.leafDark, C.leaf, C.leafLight, C.moonLight] },
  ] as const;
  const r = 9.3, cy = 22;
  for (const { cx, tones: [dark, mid, light, pale] } of marbles) {
    // its shade on the board, away from the light
    for (let y = 28; y <= 36; y++) for (let x = cx - 9; x <= cx + 12; x++) if (at(x, y) !== C.clear && within(x, y, cx + 2, 32, 9.6, 3.4)) pen(x, y, C.buffDeep);
    for (let y = cy - 10; y <= cy + 10; y++) for (let x = cx - 10; x <= cx + 10; x++) {
      const u = (x - cx) / r, v = (y - cy) / r, d = Math.hypot(u, v);
      if (d > 1) continue;
      // glass: lit at the upper left, dark across its middle right, and the light that went through it glowing low on the right
      const lit = -(u + v) / Math.SQRT2, through = Math.hypot(u - 0.42, v - 0.46);
      pen(x, y, d > 0.89 ? dark : through < 0.27 ? light : lit > 0.5 ? light : lit < -0.12 && through > 0.4 ? dark : mid);
    }
    for (const [x, y] of [[-4, -5], [-3, -5], [-5, -4], [-4, -4], [-3, -4], [-5, -3], [-4, -3]] as const) pen(cx + x, cy + y, pale);
    pen(cx - 4, cy - 4, C.white);
    pen(cx - 3, cy - 5, C.white);
  }
  const wood: Record<number, number> = { [C.buff]: C.brown, [C.buffDark]: C.brown, [C.buffLight]: C.brown, [C.buffDeep]: C.brownDark, [C.brown]: C.brownDark };
  rimmed(bitmap, (c) => wood[c] ?? c);
  return bitmap;
}
