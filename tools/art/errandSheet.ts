import type { SkyPhase } from '../../src/core/sky/skyPhase.ts';
import { errandSheetLayout } from '../../src/core/layout/errandSheet.ts';
import { hallSpot, roomPlan } from '../../src/core/layout/room.ts';
import type { FigureFrame } from '../../src/game/ui/pixel/actors/figure.ts';
import { hallwayFrames, hallwayScale, VISITOR_IDS, type VisitorId } from '../../src/game/ui/pixel/actors/visitors.ts';
import { createBitmap, toRgba, type Bitmap } from '../../src/game/ui/pixel/bitmap.ts';
import { deskBoardLayout } from '../../src/core/layout/deskBoard.ts';
import { clockFace, dayMark, deskCloseUpPicture } from '../../src/game/ui/pixel/deskArt.ts';
import { rankBadge } from '../../src/game/ui/pixel/rankArt.ts';
import { coinPicture, ERRAND_IDS, ERRAND_ITEM_PICTURES, ERRAND_PICTURES, errandSheet, ticketPicture, TICK_STATES, tickBox, TOKEN_IDS, type ErrandId, type TickState } from '../../src/game/ui/pixel/errandArt.ts';
import { renderText } from '../../src/game/ui/pixel/font.ts';
import { C, PALETTE } from '../../src/game/ui/pixel/palette.ts';
import { lensPlace } from '../../src/game/ui/pixel/paint/painter.ts';
import { roomArt } from '../../src/game/ui/pixel/keri/roomLife.ts';
import { paintRoom } from '../../src/game/ui/pixel/keri/roomPicture.ts';
import { privatePortrait } from '../../src/game/room/privatePortrait.ts';
import type { Overlay } from '../../src/game/ui/pixel/pack.ts';
import { rgbaPng } from './png.ts';
import { steamAt } from '../../src/game/ui/pixel/wisps.ts';

/**
 * The pictures of errands from home (ft_Y_17) on mock screens of 640 x 360 fine pixels, so a zoom of 3 is 1920 x 1080:
 * `room` the room at an hour, its door open and a visitor waiting in the hallway, the list open over it (every box state in its rows);
 * `desk` the same room with the list shut, so the open list on the desk (the student's board) shows;
 * `kit` every picture of the feature at the size the game draws it, the visitors at the hallway's size.
 * And `errandExports`: the errand pictures, the coin and the tokens as PNG files for the parent's phone page.
 * The look only: where the list opens and what a press does is the architect's.
 */

export type ErrandMock = 'room' | 'desk' | 'kit' | 'board';
const W = 640, H = 360;

/** An RGBA canvas of fine pixels, which takes palette bitmaps, cell bitmaps and figure frames. */
class Canvas {
  readonly rgba = new Uint8Array(W * H * 4);
  fill(colour: number, x0 = 0, y0 = 0, w = W, h = H): void {
    for (let y = Math.max(0, y0); y < Math.min(H, y0 + h); y++) for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x++) this.put(x, y, colour);
  }
  put(x: number, y: number, colour: number): void {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const o = (y * W + x) * 4;
    this.rgba[o] = (colour >> 16) & 255; this.rgba[o + 1] = (colour >> 8) & 255; this.rgba[o + 2] = colour & 255; this.rgba[o + 3] = 255;
  }
  /** A bitmap of the game's palette (index 0 clear), each pixel `scale` fine pixels (2 for a picture in layout cells). */
  bitmap(b: Bitmap, x: number, y: number, scale = 1, palette: readonly number[] = PALETTE): void {
    for (let j = 0; j < b.height * scale; j++) for (let i = 0; i < b.width * scale; i++) {
      const p = b.pixels[Math.floor(j / scale) * b.width + Math.floor(i / scale)]!;
      if (p !== 0) this.put(x + i, y + j, palette[p]!);
    }
  }
  /** A figure with its feet at (x, y), only where `inside` says it shows. */
  figure(f: FigureFrame, x: number, y: number, inside: (x: number, y: number) => boolean = () => true): void {
    for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) {
      const o = (j * f.w + i) * 4;
      if (f.rgba[o + 3] && inside(x - f.anchor.x + i, y - f.anchor.y + j)) this.put(x - f.anchor.x + i, y - f.anchor.y + j, (f.rgba[o]! << 16) | (f.rgba[o + 1]! << 8) | f.rgba[o + 2]!);
    }
  }
  text(s: string, x: number, y: number, colour: number, maxWidth?: number): void {
    this.bitmap(renderText(s, { color: colour, ...(maxWidth === undefined ? {} : { maxWidth }) }), x, y, 2);
  }
}

/** The mock list: eight errands in every state, as a parent might write them. */
const ROWS: readonly (readonly [ErrandId, string, TickState])[] = [
  ['bed', 'Make your bed', 'confirmed'],
  ['teeth', 'Brush teeth morning and evening', 'confirmed'],
  ['dishes', 'Dry the dishes after supper', 'ticked'],
  ['tidy-room', 'Toys back in the box', 'sentBack'],
  ['pet', 'Feed the cat', 'open'],
  ['homework', 'Maths homework', 'ticked'],
  ['plants', 'Water the plants on Sunday', 'open'],
  ['trash', 'Take the bin out', 'open'],
];

/** The opened list with its rows, its top left at (x, y) in fine pixels. */
function drawList(c: Canvas, x: number, y: number, rows: readonly (readonly [ErrandId, string, TickState])[]): void {
  const layout = errandSheetLayout(rows.length);
  c.bitmap(errandSheet(rows.length), x, y);
  layout.rows.forEach((row, i) => {
    const [id, words, state] = rows[i]!;
    c.bitmap(ERRAND_PICTURES[id](), x + row.picture.x * 2, y + row.picture.y * 2);
    const lines = renderText(words, { color: C.duskDeep, maxWidth: row.words.w });
    c.bitmap(lines, x + row.words.x * 2, y + (row.words.y + ((row.words.h - lines.height) >> 1)) * 2, 2);
    c.bitmap(tickBox(state), x + row.box.x * 2, y + row.box.y * 2);
  });
}

function roomMock(hour: SkyPhase, visitor: VisitorId, sheet = true): Canvas {
  const c = new Canvas();
  const art = roomArt(privatePortrait(null));
  const plan = roomPlan({ w: art.portrait.width, h: art.portrait.height });
  const room = paintRoom(plan.fine, plan.camera, hour, plan, art);
  const layer = (o: Overlay, frame = 0) => c.bitmap(o.frames[frame]!, o.x, o.y, 1, room.palette);
  c.bitmap(room.looks[1]!, 0, 0, 1, room.palette);
  // the desk at work while the list is open, the student's board (plan step 6), and the big mug's steam on the sill
  layer(room.busy, 1);
  c.bitmap(steamFrame(room.steamBusy, 1800), room.steamBusy.x, room.steamBusy.y, 1, room.palette);
  // the door open while the carrier waits, and the carrier in the hallway, seen only where the hallway shows
  layer(room.awake.door, 1);
  const spot = hallSpot(plan.camera), feet = lensPlace(spot.x, spot.y), hall = room.hall;
  const inside = (x: number, y: number) => {
    const i = x - hall.x, j = y - hall.y;
    return i >= 0 && j >= 0 && i < hall.frames[0]!.width && j < hall.frames[0]!.height && hall.frames[0]!.pixels[j * hall.frames[0]!.width + i] !== 0;
  };
  c.figure(hallwayFrames(visitor, hour)[0]!, Math.round(feet.x), Math.round(feet.y), inside);
  if (!sheet) return c;
  const layout = errandSheetLayout(ROWS.length);
  drawList(c, ((W - layout.width * 2) >> 1) - 40, 12, ROWS);
  return c;
}

/** The steam over a mug at `t` ms, as the game draws it (`wisps.ts`), in the colours its overlay holds. */
function steamFrame(steam: Overlay, t: number): Bitmap {
  const tones = steam.frames[0]!, w = tones.width, h = tones.height, mouth = (h - 1) * w + Math.floor(w / 2) - 1;
  const light = tones.pixels[mouth]!, mid = tones.pixels[mouth - 3 * w]!;
  if (light === 0 || mid === 0) throw new Error('the steam overlay has no colour at the mug\'s mouth');
  const out = createBitmap(w, h);
  steamAt(t, { w, h }, { light, mid }, 7, (x, y, tone) => { out.pixels[y * w + x] = tone; });
  return out;
}

function kitMock(hour: SkyPhase): Canvas {
  const c = new Canvas();
  c.fill(PALETTE[C.night]!);
  // the errand pictures at the game's size, each over its id's place on a row strip of parchment colour
  ERRAND_IDS.forEach((id, i) => {
    const x = 8 + (i % 7) * 29, y = 8 + Math.floor(i / 7) * 34;
    c.fill(PALETTE[C.buffLight]!, x - 2, y - 2, 28, 28);
    c.bitmap(ERRAND_PICTURES[id](), x, y);
  });
  // the box in its four states, on the sheet's colour
  TICK_STATES.forEach((state, i) => {
    const x = 216 + i * 38, y = 8;
    c.fill(PALETTE[C.buff]!, x - 3, y - 3, 34, 34);
    c.bitmap(tickBox(state), x, y);
  });
  // the backpack's things in slots (56 x 40)
  ['errand-list', 'errand-coin', ...TOKEN_IDS].forEach((id, i) => {
    const x = 216 + (i % 3) * 64, y = 50 + Math.floor(i / 3) * 48;
    c.fill(PALETTE[C.panelDark]!, x - 2, y - 2, 60, 44);
    c.bitmap(ERRAND_ITEM_PICTURES[id]!(), x, y);
  });
  // coins pile up with the count: errand coins, then the copper keepsake beside them
  ([['errand', 5], ['errand', 14], ['copper', 1], ['copper', 14]] as const).forEach(([kind, n], i) => {
    const x = 216 + i * 58, y = 146;
    c.fill(PALETTE[C.panelDark]!, x - 2, y - 2, 60, 44);
    c.bitmap(coinPicture(kind, n), x, y);
  });
  // a ticket at the size it is given at, with the parent's words on it
  const big = ticketPicture(200, 96);
  c.bitmap(big.picture, 8, 80);
  c.text('Cinema on Saturday', 8 + big.words.x, 80 + big.words.y + 4, C.duskDeep, big.words.w / 2);
  // the visitors at the hallway's size, idle and talking
  VISITOR_IDS.forEach((id, i) => {
    const x0 = 450 + i * 100;
    c.figure(hallwayFrames(id, hour)[0]!, x0, 300);
    c.figure(hallwayFrames(id, hour, hallwayScale(), 'talk')[0]!, x0 + 50, 300);
  });
  // the open list with three rows: how a short list looks
  drawList(c, 8, 200, ROWS.slice(3, 6));
  return c;
}

/**
 * The desk's close-up (ft_Y_17 step 6) as the room lays it out: the painted desk, and on it a list of eight errands in
 * every state, the clock with the day's repeating errands, the level and a week of minutes, today Thursday. The main area with the strip, under the corners.
 */
function boardMock(): Canvas {
  const c = new Canvas();
  c.fill(PALETTE[C.night]!);
  const l = deskBoardLayout({ w: W / 2, h: 163 }, 20);
  c.bitmap(deskCloseUpPicture(l), 0, 0);
  const centred = (r: { x: number; y: number; w: number; h: number }, b: Bitmap) => c.bitmap(b, r.x * 2 + Math.floor((r.w * 2 - b.width) / 2), r.y * 2 + Math.floor((r.h * 2 - b.height) / 2));
  ROWS.forEach((row, i) => {
    const cell = l.errands[i]!;
    centred(cell.picture, ERRAND_PICTURES[row[0]]());
    centred(cell.box, tickBox(row[2]));
  });
  // the clock at a quarter past four, a repeating list sent at three and one to come at six (its numbers the game writes)
  centred(l.clock, clockFace(l.clock.w * 2, 16 * 60 + 15, [{ minute: 15 * 60, done: true, colour: 0 }, { minute: 18 * 60, done: false, colour: 1 }]));
  const hub = { x: l.clock.x + l.clock.w / 2, y: l.clock.y + l.clock.h / 2 }, reach = l.clock.w / 2 - 12;
  ['12', '3', '6', '9'].forEach((n, k) => {
    const x = hub.x + Math.sin((k * Math.PI) / 2) * reach, y = hub.y - Math.cos((k * Math.PI) / 2) * reach;
    c.text(n, Math.round(x * 2 - n.length * 6), Math.round(y * 2 - 7), PALETTE[C.ink]!);
  });
  centred(l.level.picture, rankBadge(4));
  c.text('4', l.level.number.x * 2, l.level.number.y * 2, PALETTE[C.ink]!);
  c.fill(PALETTE[C.umberDark]!, l.xp.x * 2, l.xp.y * 2, l.xp.w * 2, l.xp.h * 2);
  c.fill(PALETTE[C.gold]!, l.xp.x * 2 + 2, l.xp.y * 2 + 2, Math.round((l.xp.w * 2 - 4) * 0.6), l.xp.h * 2 - 4);
  const minutes = [20, 35, 0, 50, 15, 8, 0], today = 3;
  l.days.forEach((d, i) => {
    const tall = Math.round((minutes[i]! / 50) * d.bar.h * 2);
    c.fill(PALETTE[C.umberDark]!, d.bar.x * 2, d.bar.y * 2, d.bar.w * 2, d.bar.h * 2);
    c.fill(PALETTE[C.buff]!, d.bar.x * 2 + 2, d.bar.y * 2, d.bar.w * 2 - 4, d.bar.h * 2 - 2);
    c.fill(PALETTE[i === today ? C.gold : C.leaf]!, d.bar.x * 2, d.bar.y * 2 + d.bar.h * 2 - tall, d.bar.w * 2, tall);
    c.text(String(minutes[i]), d.number.x * 2 + (minutes[i]! < 10 ? 6 : 0), d.number.y * 2, PALETTE[i === today ? C.goldDark : C.ink]!);
    if (i === today) centred(d.mark, dayMark(i, C.goldDark));
  });
  // the teacher's pieces, most urgent first: the level against the expected one (a tick), and the days to the deadline
  const pieces: [string, number, number, number][] = [['Ode to Joy', 0.4, 0.7, 3], ['Lullaby', 0.8, 0.6, 9], ['Old Waltz', 0.15, 0.3, 16]];
  l.notices.forEach((n, i) => {
    const [title, level, expected, days] = pieces[i]!;
    c.text(title, n.title.x * 2, n.title.y * 2, PALETTE[C.ink]!);
    c.fill(PALETTE[level >= expected ? C.leaf : C.gold]!, n.level.x * 2, n.level.y * 2, Math.round(n.level.w * 2 * level), n.level.h * 2);
    c.fill(PALETTE[C.ink]!, n.level.x * 2 + Math.round(n.level.w * 2 * expected), n.level.y * 2 - 2, 1, n.level.h * 2 + 4);
    c.text(String(days), n.days.x * 2, n.days.y * 2, PALETTE[days < 5 ? C.red : C.ink]!);
  });
  return c;
}

/** A mock as RGBA, ready for `rgbaPng`. */
export function errandMock(name: ErrandMock, hour: SkyPhase = 'day', visitor: VisitorId = 'ice-cream-seller'): { width: number; height: number; rgba: Uint8Array } {
  const c = name === 'kit' ? kitMock(hour) : name === 'board' ? boardMock() : roomMock(hour, visitor, name === 'room');
  return { width: W, height: H, rgba: c.rgba };
}

/**
 * The parent's phone page's pictures (ft_Y_17 plan step 3): every errand picture, the errand coin and the three tokens,
 * as PNG files with a clear background, each fine pixel `zoom` screen pixels (nearest neighbour), by their ids.
 */
export function errandExports(zoom = 4): Record<string, Uint8Array> {
  const out: Record<string, Uint8Array> = {};
  const add = (id: string, b: Bitmap) => { out[`${id}.png`] = rgbaPng(b.width, b.height, toRgba(b), zoom); };
  for (const id of ERRAND_IDS) add(id, ERRAND_PICTURES[id]());
  for (const id of ['errand-coin', ...TOKEN_IDS]) add(id, ERRAND_ITEM_PICTURES[id]!());
  return out;
}
