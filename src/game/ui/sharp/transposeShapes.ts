import type { MoveMiss } from '../../../core/transpose';
import { C } from '../pixel/palette';
import { ellipse, line, polygon, pt, text, type SharpIcon, type SharpPart } from './shapes';

/**
 * The marks of transposing (ft_1_72 rules 2 and 5), the application layer (d338): how far the tune was moved, and what a wrong key
 * missed. TODO(painter, R2) in ft_1_72.
 */
const INTERVAL_RATIO = 1.5;

/**
 * The move as musicians name it, `size` cells tall: an arrow the way the tune went and the interval's number (5: a fifth). A
 * semitone that keeps every letter is no 1: a sharp up, a flat down. A `?` while the start is not `found`.
 */
export function movedMark(move: { readonly up: boolean; readonly interval: number; readonly found: boolean }, size: number): SharpIcon {
  const way = move.up ? -1 : 1, x = size * 0.36, c = size / 2, tip = c + way * size * 0.42, back = tip - way * size * 0.32;
  const arrow = [polygon([pt(x, tip), pt(x - size * 0.26, back), pt(x + size * 0.26, back)], C.umberDark), line([pt(x, back), pt(x, c - way * size * 0.42)], size * 0.16, C.umberDark, 'butt')];
  const far = move.found && move.interval === 1
    ? signParts(move.up ? 1 : -1, size, size * 0.58, C.umberDark)
    : [text(move.found ? String(move.interval) : '?', size * 1.08, size * 0.16, size * 0.68, C.umberDark)];
  return { width: size * INTERVAL_RATIO, height: size, parts: [...arrow, ...far] };
}

/**
 * What stands over the empty place after a wrong key: the sign the note has, or the way from the key played to the right one,
 * `far` when that is more than a step, and from the written note when that was played (`old-place`).
 */
export type MissMark = { readonly miss: 'sign'; readonly alter: number } | { readonly miss: 'again' } | { readonly miss: Exclude<MoveMiss, 'sign'>; readonly up: boolean; readonly far: boolean };

/** A miss `size` cells across, in red on a light disc: the note's own sharp, flat or natural; an arrow the way to go, short or long, or one each way for a note that stood often enough; the written note with the arrow the tune moved. */
export function missMark(mark: MissMark, size: number): SharpIcon {
  const c = size / 2;
  const disc = [ellipse(c, c, c, c, { fill: C.redDark }), ellipse(c, c, c - 0.7, c - 0.7, { fill: C.cream })];
  return { width: size, height: size, parts: [...disc, ...(mark.miss === 'sign' ? signParts(mark.alter, size) : mark.miss === 'again' ? bothWays(size) : wayParts(mark.miss === 'old-place', mark.up, mark.far, size))] };
}

/** The sign a missing note has, `size` cells across, told before it is played: as in a miss, but in ink. */
export function signMark(alter: number, size: number): SharpIcon {
  const c = size / 2;
  return { width: size, height: size, parts: [ellipse(c, c, c, c, { fill: C.umberDark }), ellipse(c, c, c - 0.5, c - 0.5, { fill: C.cream }), ...signParts(alter, size, 0, C.ink)] };
}

/** The way to a missing note from the one before it, `size` cells across, told before it is played: as in a miss, but in ink. */
export function wayMark(way: { readonly up: boolean; readonly far: boolean }, size: number): SharpIcon {
  const c = size / 2;
  return { width: size, height: size, parts: [ellipse(c, c, c, c, { fill: C.umberDark }), ellipse(c, c, c - 0.5, c - 0.5, { fill: C.cream }), ...wayParts(false, way.up, way.far, size, C.ink)] };
}

/** Home, `size` cells across: a small house over the place where a tune is to end, on the disc of a mark. */
export function homeMark(size: number): SharpIcon {
  const c = size / 2, at = (x: number, y: number) => pt(x * size, y * size);
  return { width: size, height: size, parts: [
    ellipse(c, c, c, c, { fill: C.umberDark }), ellipse(c, c, c - 0.5, c - 0.5, { fill: C.cream }),
    polygon([at(0.3, 0.48), at(0.7, 0.48), at(0.7, 0.76), at(0.3, 0.76)], C.ink), polygon([at(0.5, 0.18), at(0.82, 0.5), at(0.18, 0.5)], C.ink),
    polygon([at(0.44, 0.58), at(0.56, 0.58), at(0.56, 0.76), at(0.44, 0.76)], C.cream),
  ] };
}

/** A beat of the bar counted in, `size` cells across: its number on the disc of a mark. */
export function beatMark(beat: number, size: number): SharpIcon {
  const c = size / 2;
  return { width: size, height: size, parts: [ellipse(c, c, c, c, { fill: C.umberDark }), ellipse(c, c, c - 0.7, c - 0.7, { fill: C.cream }), text(String(beat), c, size * 0.14, size * 0.72, C.ink)] };
}

/** A line's key over its clef, `size` cells tall: `C`, `Cm`. */
export function keyMark(name: string, size: number): SharpIcon {
  return { width: size * 0.8 * Math.max(1, name.length), height: size, parts: [text(name, 0, size * 0.14, size * 0.72, C.ink, 'left')] };
}

function signParts(alter: number, size: number, left = 0, colour: number = C.redDark): SharpPart[] {
  const at = (x: number, y: number) => pt(left + x * size, y * size), thin = size * 0.06, thick = size * 0.11;
  if (alter > 0) {
    return [line([at(0.41, 0.24), at(0.41, 0.8)], thin, colour), line([at(0.59, 0.2), at(0.59, 0.76)], thin, colour), line([at(0.3, 0.44), at(0.7, 0.36)], thick, colour), line([at(0.3, 0.64), at(0.7, 0.56)], thick, colour)];
  }
  if (alter < 0) return [line([at(0.4, 0.18), at(0.4, 0.78)], thin, colour), line([at(0.4, 0.52), at(0.54, 0.44), at(0.63, 0.53), at(0.56, 0.66), at(0.4, 0.78)], thick * 0.8, colour)];
  return [line([at(0.41, 0.2), at(0.41, 0.66)], thin, colour), line([at(0.59, 0.34), at(0.59, 0.8)], thin, colour), line([at(0.41, 0.42), at(0.59, 0.36)], thick, colour), line([at(0.41, 0.64), at(0.59, 0.58)], thick, colour)];
}

/** Up and down alike: any other place will do. */
function bothWays(size: number): SharpPart[] {
  const c = size / 2, half = size * 0.18;
  return ([-1, 1] as const).flatMap((way) => {
    const tip = c + way * size * 0.4, back = tip - way * size * 0.2;
    return [polygon([pt(c, tip), pt(c - half, back), pt(c + half, back)], C.redDark), line([pt(c, back), pt(c, c + way * size * 0.06)], size * 0.13, C.redDark, 'butt')];
  });
}

function wayParts(fromNote: boolean, up: boolean, far: boolean, size: number, colour: number = C.redDark): SharpPart[] {
  const c = size / 2, way = up ? -1 : 1, half = size * 0.2, tall = size * 0.24;
  const reach = fromNote || far ? 0.38 : 0.2, tip = c + way * size * reach, back = tip - way * tall;
  const from = c - way * size * (fromNote ? 0.12 : reach);
  const arrow = [polygon([pt(c, tip), pt(c - half, back), pt(c + half, back)], colour), line([pt(c, back), pt(c, from)], size * 0.13, colour, 'butt')];
  return fromNote ? [...arrow, ellipse(c, c - way * size * 0.22, size * 0.21, size * 0.14, { fill: C.umberDark })] : arrow;
}
