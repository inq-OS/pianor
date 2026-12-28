import { beforeAll, describe, expect, it } from 'vitest';
import { hallSpot, roomPlan } from '../../../../core/layout/room';
import { lensPlace } from '../paint/painter';
import { SKY_PHASES } from '../../../../core/sky/skyPhase';
import type { Bitmap } from '../bitmap';
import { C, PALETTE } from '../palette';
import { paletteFor } from '../sky/skyLooks';
import { PERCHES, PERCH_IDS } from '../../../../core/room/kiurPerches';
import { drawKiur, KIUR_BOX, roomPlace } from '../kiur/kiurInRoom';
import { roomArt } from './roomLife';
import { ROOM_DEPTH } from './roomLight';
import { packRoom, unpackRoom } from './roomPack';
import type { Overlay } from '../pack';
import { FIRE_LOOKS, FLAME_FRAMES, HOVER_COLOURS, ROOM_RUNS, paintRoom, poolStep, roomPalette, type RoomPicture } from './roomPicture';
import { VIEW } from './roomView';
import { ART_DETAIL } from '../../../../core/layout/frame';
import { ROOM, ROOM_OBJECTS, ROOM_PRESSABLES, pieceCorners, projectBounds } from '../../../../core/layout/room';
import { WOBBLE } from '../paint/painter';
import { lchOf } from '../paint/lab';
import { stripArt } from './stripArt';

const art = roomArt(null);
const plan = roomPlan({ w: art.portrait.width, h: art.portrait.height });
const { w: W, h: H } = plan.fine;

/** How bright a picture's pixels are in the box, 0 to 255 on average. */
function brightness(look: Bitmap, palette: readonly number[], box = { x: 0, y: 0, w: W, h: H }): number {
  let sum = 0;
  for (let y = box.y; y < box.y + box.h; y++) for (let x = box.x; x < box.x + box.w; x++) {
    const c = palette[look.pixels[y * W + x]!]!;
    sum += (((c >> 16) & 255) * 3 + ((c >> 8) & 255) * 5 + (c & 255) * 2) / 10;
  }
  return sum / (box.w * box.h);
}

describe('the painted warden\'s room (ft_1_18.AC3)', () => {
  const rooms = {} as Record<'day' | 'night', RoomPicture>;
  // Two rooms, each painted at rest and again awake (ft_1_20.AC15), take about 12 s, about seven times that under coverage,
  // and more on CI beside the other test files: 60 s ran out there for half of this. The knoll's and the rules'
  // tests have the same kind of margin.
  beforeAll(() => {
    for (const phase of ['day', 'night'] as const) rooms[phase] = paintRoom(plan.fine, plan.camera, phase, plan, art);
  }, 480_000);

  it('ft_Y_17 the hallway shows through the open door, inside the doorway, where the carrier stands', () => {
    const hall = rooms.day.hall, mask = hall.frames[0]!, door = plan.objects.door;
    const shown = mask.pixels.reduce((n, p) => n + (p ? 1 : 0), 0);
    expect(shown).toBeGreaterThan(400);
    // the mask lies within the door's button (layout cells, two fine pixels each, a ring's width of slack)
    expect(hall.x).toBeGreaterThanOrEqual(door.x * 2);
    expect(hall.x + mask.width).toBeLessThanOrEqual((door.x + door.w) * 2 + 12);
    // the carrier's feet stand over a shown pixel of the hallway's floor, a little above them
    const spot = hallSpot(plan.camera), feet = lensPlace(spot.x, spot.y);
    const at = (x: number, y: number) => mask.pixels[(y - hall.y) * mask.width + (x - hall.x)] ?? 0;
    expect(at(Math.round(feet.x), Math.round(feet.y) - 3)).not.toBe(0);
  });

  it('ft_1_66.AC3 the open left window is two frames over the shut window: sashes in, then the curtains blown in too, kept to the window\'s own place', () => {
    for (const phase of ['day', 'night'] as const) {
      const open = rooms[phase].windowOpen, [calm, blown] = open.frames as [Bitmap, Bitmap];
      expect(open.frames).toHaveLength(2);
      const shown = (f: Bitmap) => f.pixels.reduce((n, p) => n + (p ? 1 : 0), 0);
      // the sashes change a part of the window, the blown curtains more of it; neither reaches the room's far side
      expect(shown(calm)).toBeGreaterThan(300);
      expect(shown(blown)).toBeGreaterThan(shown(calm));
      expect(shown(blown)).toBeLessThan(0.05 * W * H);
      // the lighthouse window is on the room's left half
      expect(open.x + blown.width).toBeLessThan(W / 2);
      // the two looks differ where the curtains move
      expect(calm.pixels.some((p, i) => p !== blown.pixels[i])).toBe(true);
    }
  });

  it('ft_1_66.AC3 the window\'s open look travels from the build to the game', () => {
    const back = unpackRoom(packRoom(rooms.day));
    expect(back.windowOpen.frames).toHaveLength(rooms.day.windowOpen.frames.length);
    expect(back.windowOpen.x).toBe(rooms.day.windowOpen.x);
    expect(Array.from(back.windowOpen.frames[0]!.pixels)).toEqual(Array.from(rooms.day.windowOpen.frames[0]!.pixels));
  });

  it('ft_1_66.AC7 every perch of Kiur\'s stands on something painted there, and nothing stands before him', () => {
    const depth = rooms.day.depth.frames[0]!;
    const at = (x: number, y: number) => depth.pixels[y * W + x]! * ROOM_DEPTH.step;
    for (const id of PERCH_IDS) {
      const perch = PERCHES[id], p = roomPlace(plan.camera, perch), x = Math.round(p.x), y = Math.round(p.y);
      const away = Math.hypot(perch.x - plan.camera.x, perch.z - plan.camera.z);
      // just under his feet the room is as far off as he is; over them, where his body shows, it is no nearer
      expect(Math.min(...[1, 2, 3, 4].map((row) => Math.abs(at(x, y + row) - away))), `${id}: what he sits on`).toBeLessThan(0.2);
      for (const row of [4, 10, 16]) expect(at(x, Math.max(0, y - row)), `${id}: over his feet`).toBeGreaterThan(away - 0.16);
    }
  });

  it('ft_1_66.AC7 Kiur is cut off by what stands nearer than he is, and by nothing else', () => {
    const p = roomPlace(plan.camera, { x: 1.34, y: 0.75, z: 0.3 });
    const count = (z: number) => {
      const spot = { x: 1.34, y: 0.75, z }, out = new Uint8Array(KIUR_BOX.w * KIUR_BOX.h);
      drawKiur({ doing: 'attend', from: 0, until: 1000, start: spot, end: spot, perch: 'easel', yaw: 0, toYaw: 0, seed: 1 }, 500, plan.camera, rooms.day, out);
      return out.reduce((n, v) => n + (v ? 1 : 0), 0);
    };
    expect(p.y).toBeGreaterThan(0);
    // the note board hides most of him behind it, and nothing of him before it
    expect(count(0.25)).toBeLessThan(0.45 * count(1.2));
  });

  it('ft_1_66.AC6 Kiur is drawn in the light of where he is: darker by night in the room\'s corner than by day', () => {
    const seen = (room: RoomPicture) => {
      const out = new Uint8Array(KIUR_BOX.w * KIUR_BOX.h), { x, y, z } = PERCHES.post, spot = { x, y, z };
      drawKiur({ doing: 'attend', from: 0, until: 1000, start: spot, end: spot, perch: 'post', yaw: 0, toYaw: 0, seed: 1 }, 500, plan.camera, room, out);
      const lit = [...out].filter((v) => v !== 0).map((v) => lchOf(room.palette[v]!).l);
      return lit.reduce((sum, l) => sum + l, 0) / lit.length;
    };
    expect(seen(rooms.day)).toBeGreaterThan(seen(rooms.night) + 5);
  });

  it('ft_Y_17 the desk at work is an overlay on the left of the room by day, its steam over it; after dark, with the desk lamp lit, it reaches further', () => {
    const count = (o: Overlay) => o.frames[0]!.pixels.reduce((n, p) => n + (p ? 1 : 0), 0);
    const day = rooms.day.busy, night = rooms.night.busy;
    expect(day.frames).toHaveLength(FIRE_LOOKS.length);
    expect(count(day)).toBeGreaterThan(2000);
    // by day it changes only the desk, its chair and the bed's table: nothing right of the piano's middle
    expect(day.x + day.frames[0]!.width).toBeLessThan(W / 2);
    // the steam rises inside the busy look's box, over the sill
    const steam = rooms.day.steamBusy;
    expect(steam.x).toBeGreaterThanOrEqual(day.x);
    expect(steam.x + steam.frames[0]!.width).toBeLessThanOrEqual(day.x + day.frames[0]!.width);
    // at night the lamp's light on the walls round the desk is part of the change
    expect(count(night)).toBeGreaterThan(count(day));
  });

  it('ft_1_20.AC2 the lower left near the viewer is drawn: by night the near things take the moon\'s low light and are not one near-black mass', () => {
    const { w, h } = plan.fine;
    const look = rooms.night.looks[1]!, palette = rooms.night.palette;
    let dark = 0, all = 0;
    for (let y = Math.round(h * 0.6); y < h; y++) for (let x = 0; x < Math.round(w * 0.3); x++, all++) if (lchOf(palette[look.pixels[y * w + x]!]!).l < 12) dark++;
    // before the near fill 95% of it was under L* 12
    expect(dark / all).toBeLessThan(0.88);
  });

  it('ft_1_18.AC3 the room\'s palette is the game\'s own for the hour, the room\'s shades after it, then the island\'s shared runs the view in the windows is painted from', () => {
    const shades = Object.values(ROOM_RUNS).flat().length + 2;
    for (const phase of SKY_PHASES) {
      const palette = roomPalette(phase);
      expect(palette.slice(0, PALETTE.length)).toEqual(paletteFor(phase).slice(0, PALETTE.length));
      expect(palette.length).toBeLessThanOrEqual(256);
      // the room's own shades are the same at every hour and no two are one colour
      const own = palette.slice(PALETTE.length, PALETTE.length + shades);
      expect(own).toEqual(roomPalette('day').slice(PALETTE.length, PALETTE.length + shades));
      expect(new Set(own).size).toBe(shades);
      // the view's colours are the island's at that hour, place for place (docs/art-direction.md rule 25)
      expect(palette.slice(PALETTE.length + shades)).toEqual(VIEW.at(phase).slice(PALETTE.length));
      expect(palette.length - PALETTE.length - shades).toBeGreaterThan(40);
    }
    expect(roomPalette('night').slice(PALETTE.length + shades)).not.toEqual(roomPalette('day').slice(PALETTE.length + shades));
  });

  it('ft_1_18.AC3 through its windows the room shows the island in the island\'s own colours and nowhere else; at night the lighthouse\'s lantern is lit in the left wall\'s window', () => {
    const shades = Object.values(ROOM_RUNS).flat().length + 2;
    const first = PALETTE.length + shades;
    const side = projectBounds(plan.camera, pieceCorners('left', ROOM.windowSide)), left = projectBounds(plan.camera, pieceCorners('back', ROOM.windowLeft));
    const within = (r: { x: number; y: number; w: number; h: number }, x: number, y: number, m: number): boolean => x >= r.x - m && x < r.x + r.w + m && y >= r.y - m && y < r.y + r.h + m;
    const windows = [side, left, projectBounds(plan.camera, pieceCorners('back', ROOM.windowRight))];
    const ember = VIEW.fine.ember.map((p) => p + shades);
    const lit = { day: 0, night: 0 };
    for (const phase of ['day', 'night'] as const) {
      let view = 0, astray = 0;
      rooms[phase].looks[1]!.pixels.forEach((p, i) => {
        if (p < first) return;
        view++;
        const x = i % W, y = Math.floor(i / W);
        // a window leans and the lens wobbles: the glass lies within a few pixels of its planned opening
        if (!windows.some((r) => within(r, x, y, 8))) astray++;
        if (ember.includes(p) && within(side, x, y, 8)) lit[phase]++;
      });
      expect(view).toBeGreaterThan(W * H * 0.02);
      expect(astray).toBe(0);
    }
    expect(lit.night).toBeGreaterThan(30);
    expect(lit.day).toBe(0);
    // the same sea in both sea windows by day: the view is one picture behind the wall
    expect(new Set(rooms.day.looks[1]!.pixels.filter((p) => p >= first)).size).toBeGreaterThan(12);
    expect(left.w).toBeGreaterThan(40);
  });

  it('ft_1_18.AC3 ft_1_08.AC9 the picture fills its size with colours of the room\'s palette, in three looks of the fire that differ only near the stove, and only when it burns', () => {
    for (const [phase, room] of Object.entries(rooms)) {
      expect(room.looks).toHaveLength(3);
      for (const look of room.looks) {
        expect([look.width, look.height]).toEqual([W, H]);
        expect(look.pixels.every((p) => p > 0 && p < room.palette.length)).toBe(true);
        // a painting, not flat fills: many shades are in use
        expect(new Set(look.pixels).size).toBeGreaterThan(40);
      }
      const [low, , high] = room.looks;
      let left = 0, right = 0;
      low!.pixels.forEach((p, i) => {
        if (p === high!.pixels[i]) return;
        if (i % W < W / 2) left++;
        else right++;
      });
      if (phase === 'day') {
        // no fire by day: the looks are alike
        expect(left + right).toBe(0);
        continue;
      }
      // the stove stands on the right: its small red light changes that half far more than the other
      expect(right).toBeGreaterThan(200);
      expect(right).toBeGreaterThan(3 * left);
      expect(brightness(high!, room.palette)).toBeGreaterThan(brightness(low!, room.palette));
    }
  });

  it('ft_1_18.AC3 ft_1_14.AC8 by day the room is lit through its windows; at night it is darker, and the lamps and the fire still light it', () => {
    const day = brightness(rooms.day.looks[1]!, rooms.day.palette), night = brightness(rooms.night.looks[1]!, rooms.night.palette);
    expect(day).toBeGreaterThan(night * 1.3);
    expect(night).toBeGreaterThan(25);
    // warm lamplight shades are in the night picture
    const warm = rooms.night.palette.map((c, i) => (((c >> 16) & 255) > 200 && (c & 255) < 150 ? i : -1)).filter((i) => i >= 0);
    expect(rooms.night.looks[1]!.pixels.filter((p) => warm.includes(p)).length).toBeGreaterThan(400);
    expect(rooms.day.palette).not.toEqual(rooms.night.palette);
  });

  it('ft_1_08.AC9 ft_1_09.AC3 the things that move lie inside the picture, each with its frames: flames, the sea\'s glint, Kiur, steam, metronome, the shield', () => {
    const inside = (o: Overlay): boolean => o.x >= 0 && o.y >= 0 && o.x + o.frames[0]!.width <= W && o.y + o.frames[0]!.height <= H;
    for (const room of Object.values(rooms)) {
      const frames = { flames: FLAME_FRAMES, shimmer: 1, kiur: 2, steam: art.steam.length, metronome: art.metronome.length, shield: art.shields.length } as const;
      for (const [name, n] of Object.entries(frames) as [keyof typeof frames, number][]) {
        const overlay = room[name];
        expect(overlay.frames, name).toHaveLength(n);
        expect(inside(overlay), name).toBe(true);
        for (const f of overlay.frames) {
          expect([f.width, f.height], name).toEqual([overlay.frames[0]!.width, overlay.frames[0]!.height]);
          expect(f.pixels.every((p) => p < room.palette.length), name).toBe(true);
          expect(f.pixels.some((p) => p !== 0), name).toBe(true);
        }
      }
      // the flames move only while the stove burns (at dusk and by night)
      if (room === rooms.night) for (let i = 1; i < FLAME_FRAMES; i++) expect(room.flames.frames[i]!.pixels).not.toEqual(room.flames.frames[i - 1]!.pixels);
      // the flames are in the stove on the right, Kiur on the bed on the left, the shield where the plan hangs it
      expect(room.flames.x).toBeGreaterThan(W / 2);
      expect(room.kiur.x + room.kiur.frames[0]!.width).toBeLessThan(W / 2);
      // within the lens's wobble of its planned place, as the painted wall is
      expect(Math.abs(room.shield.x - plan.shield.x)).toBeLessThanOrEqual(Math.ceil(WOBBLE));
      expect(Math.abs(room.shield.y - plan.shield.y)).toBeLessThanOrEqual(Math.ceil(WOBBLE));
    }
  });

  /** Where each thing's button lies, in fine pixels. */
  const cells = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x * ART_DETAIL, y: r.y * ART_DETAIL, w: r.w * ART_DETAIL, h: r.h * ART_DETAIL });
  /** The middle of what an overlay's frame draws, and how many pixels that is. */
  const middle = (o: Overlay, n = 0) => {
    const frame = o.frames[n]!;
    let sx = 0, sy = 0, k = 0;
    frame.pixels.forEach((p, i) => {
      if (p === 0) return;
      sx += o.x + (i % frame.width); sy += o.y + Math.floor(i / frame.width); k++;
    });
    return { x: sx / k, y: sy / k, pixels: k };
  };
  const within = (at: { x: number; y: number }, box: { x: number; y: number; w: number; h: number }, m: number) => at.x > box.x - m && at.x < box.x + box.w + m && at.y > box.y - m && at.y < box.y + box.h + m;

  it('ft_1_20.AC14 the shield, the one thing a press reaches that has no second look, has a contour of light with ink outside it, round its place in the picture (a simple contour highlight)', () => {
    expect(ROOM_PRESSABLES.filter((thing) => !(ROOM_OBJECTS as readonly string[]).includes(thing))).toEqual(['shield']);
    const { hover } = rooms.day;
    expect(hover.frames).toHaveLength(1);
    const frame = hover.frames[0]!;
    const used = new Set(frame.pixels);
    used.delete(0);
    expect([...used].sort()).toEqual([HOVER_COLOURS.line, HOVER_COLOURS.edge].sort((a, b) => a - b));
    // the line is the light part; the ink is a single pixel round it
    expect(frame.pixels.filter((p) => p === HOVER_COLOURS.line).length).toBeGreaterThan(frame.pixels.filter((p) => p === HOVER_COLOURS.edge).length);
    // the middle of the contour lies in the shield's button
    expect(within(middle(hover), plan.shield, 12)).toBe(true);
  });

  it('ft_1_59 rule 8 the old books have a second look for each strength of the fire, the top one open, on and round the stack only', () => {
    for (const room of Object.values(rooms)) {
      const { booksOpen } = room;
      expect(booksOpen.frames).toHaveLength(room.looks.length);
      expect(booksOpen.frames[1]!.pixels.filter((p) => p !== 0).length).toBeGreaterThan(400);
      // on and round the stack's button; the ink line and the lens reach a few pixels past the shape
      const books = cells(plan.books), frame = booksOpen.frames[1]!;
      expect(within(booksOpen, books, 8)).toBe(true);
      expect(within({ x: booksOpen.x + frame.width, y: booksOpen.y + frame.height }, books, 8)).toBe(true);
    }
  });

  it('ft_1_20.AC15 each object has a second look for each strength of the fire, which changes the picture on and round the object only (the piano lid is closed and opens on hover)', () => {
    for (const room of Object.values(rooms)) {
      let all = 0;
      for (const thing of ROOM_OBJECTS) {
        const layer = room.awake[thing];
        expect(layer.frames, thing).toHaveLength(FIRE_LOOKS.length);
        const first = layer.frames[0]!;
        expect(layer.x >= 0 && layer.y >= 0 && layer.x + first.width <= W && layer.y + first.height <= H, thing).toBe(true);
        layer.frames.forEach((frame, n) => {
          expect([frame.width, frame.height], thing).toEqual([first.width, first.height]);
          expect(frame.pixels.every((p) => p < room.palette.length), thing).toBe(true);
          const at = middle(layer, n);
          // enough changes to be seen, and its middle lies on the object's button: the door's leaf swings a little out of its box
          expect(at.pixels, thing).toBeGreaterThan(300);
          expect(within(at, cells(plan.objects[thing]), 12), thing).toBe(true);
          // a clear pixel is the room at rest; a drawn one differs from it
          frame.pixels.forEach((p, i) => {
            if (p !== 0) expect(p, thing).not.toBe(room.looks[n]!.pixels[(layer.y + Math.floor(i / first.width)) * W + layer.x + (i % first.width)]);
          });
        });
        all += middle(layer, 1).pixels;
      }
      // the room stays the room: the four second looks together change little of it
      expect(all).toBeLessThan(W * H * 0.16);
    }
  });

  it('ft_1_20.AC15 at rest the piano\'s lid is down and the note board\'s stave is empty; awake the keys show and gold notes stand on the stave', () => {
    const room = rooms.day;
    const rgb = (index: number) => { const c = room.palette[index]!; return [(c >> 16) & 255, (c >> 8) & 255, c & 255] as const; };
    type Is = (r: number, g: number, b: number) => boolean;
    /** Of the pixels a second look changes, how many pass `is` awake, how many at rest, and how many pass `is` awake where `was` passed at rest. */
    const count = (thing: 'piano' | 'easel', is: Is, was: Is = () => false) => {
      const layer = room.awake[thing], frame = layer.frames[1]!;
      let awake = 0, rest = 0, turned = 0;
      frame.pixels.forEach((p, i) => {
        if (p === 0) return;
        const before = rgb(room.looks[1]!.pixels[(layer.y + Math.floor(i / frame.width)) * W + layer.x + (i % frame.width)]!);
        if (is(...rgb(p))) awake++;
        if (is(...before)) rest++;
        if (is(...rgb(p)) && was(...before)) turned++;
      });
      return { awake, rest, turned };
    };
    // the ivory of the keys and the open book's paper, pale against the walnut and the shut blue book
    const pale = count('piano', (r, g, b) => (r * 3 + g * 5 + b * 2) / 10 > 100);
    expect(pale.awake).toBeGreaterThan(250);
    expect(pale.awake).toBeGreaterThan(pale.rest * 3);
    // the chalked notes: gold on the dark green board
    const gold = count('easel', (r, g, b) => r > 200 && g > 130 && b < 130, (r, g, b) => g > r && g > b);
    expect(gold.awake).toBeGreaterThan(40);
    // where the notes stand awake the board was bare green at rest (its frame is lit as gold as chalk in either look)
    expect(gold.turned).toBeGreaterThan(40);
    expect(gold.turned).toBeGreaterThan(gold.awake / 3);
  });

  it('ft_1_08.AC10 the portrait is painted into the picture where the plan hangs it', () => {
    const look = rooms.day.looks[1]!;
    const other = paintRoom(plan.fine, plan.camera, 'day', { portrait: { ...plan.portrait, x: plan.portrait.x - 20 }, shield: plan.shield }, art).looks[1]!;
    let changed = 0, outside = 0;
    look.pixels.forEach((p, i) => {
      if (p === other.pixels[i]) return;
      changed++;
      const x = i % W, y = Math.floor(i / W);
      // the painted wall is not where a ruler would put it (the lens wobbles): the portrait hangs within the wobble of its planned place
      const m = Math.ceil(WOBBLE) + 1;
      if (x < plan.portrait.x - 20 - m || x >= plan.portrait.x + plan.portrait.w + m || y < plan.portrait.y - m || y >= plan.portrait.y + plan.portrait.h + m) outside++;
    });
    expect(changed).toBeGreaterThan(300);
    expect(outside).toBe(0);
  }, 180_000);

  it('ft_1_18.AC3 the packed room the build hands the game unpacks to the same pictures', () => {
    const packed = packRoom(rooms.night);
    // three looks and every overlay in about two thirds of the text the three looks have pixels (the pools' ragged
    // borders and the leaning set pack a sixth worse than the straight room did, d128; the pools' mixed borders a fiftieth more)
    expect(JSON.stringify(packed).length).toBeLessThan(2.05 * W * H);
    expect(packed.looks[0]!.length).toBeLessThan(packed.looks[1]!.length);
    const back = unpackRoom(JSON.parse(JSON.stringify(packed)) as typeof packed);
    expect(back.palette).toEqual(rooms.night.palette);
    back.looks.forEach((look, i) => expect(look.pixels).toEqual(rooms.night.looks[i]!.pixels));
    for (const name of ['flames', 'shimmer', 'kiur', 'steam', 'metronome', 'shield', 'plant', 'hover', 'booksOpen'] as const) {
      expect([back[name].x, back[name].y]).toEqual([rooms.night[name].x, rooms.night[name].y]);
      back[name].frames.forEach((f, i) => expect(f).toEqual(rooms.night[name].frames[i]));
    }
    // ft_1_20.AC15 each object's second look travels with it
    for (const thing of ROOM_OBJECTS) expect(back.awake[thing]).toEqual(rooms.night.awake[thing]);
  });

  it('ft_1_18.AC3 the strip under the picture is a dark board of the size asked for, with a line along its top', () => {
    const strip = stripArt(640, 66);
    expect([strip.width, strip.height]).toEqual([640, 66]);
    expect(strip.pixels.subarray(0, 640).every((p) => p === C.ink)).toBe(true);
    expect(strip.pixels.every((p) => p === C.ink || p === C.panel || p === C.panelDark || p === C.night)).toBe(true);
    expect(strip.pixels.filter((p) => p === C.panelDark).length).toBeGreaterThan(640 * 66 * 0.8);
  });
});

describe('the pools of light in the room', () => {
  const block = (lum: number) => new Set(Array.from({ length: 64 }, (_, i) => poolStep(lum, 0.5, false, i % 8, Math.floor(i / 8))));
  it('where two steps of light meet they are mixed in a narrow band, never a hard edge round a flat patch; inside a step the light is flat', () => {
    const floor = poolStep(1e-9 + 0.085, 0.5, false, 0, 0), step = 1.55;
    expect(block(floor * step ** 3.5).size).toBe(2);
    expect(block(floor * step ** 3).size).toBe(1);
    expect(poolStep(0, 0.5, false, 0, 0)).toBe(0);
  });
});
