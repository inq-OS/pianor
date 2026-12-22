import type { MoveMiss } from '../../../core/singer';
import { C } from '../pixel/palette';
import { arc, ellipse, line, polygon, pt, type SharpIcon, type SharpPart } from './shapes';

/**
 * The singer's marks (ft_1_72 rules 2 and 5), the application layer (d338): the face by each line and what a wrong key missed.
 * TODO(painter, R2) in ft_1_72.
 */
export type SingerFace = 'hoarse' | 'waiting' | 'singing';

/** The singer `size` cells across: a scarf and a mouth that will not open, waiting, or singing. */
export function singerFace(face: SingerFace, size: number): SharpIcon {
  const c = size / 2, w = size * 0.07;
  const eye = (side: -1 | 1) => ellipse(c + side * size * 0.17, size * 0.36, size * 0.055, size * 0.075, { fill: C.umberDark });
  const mouth: SharpPart = face === 'singing'
    ? ellipse(c, size * 0.64, size * 0.12, size * 0.16, { fill: C.redDark })
    : face === 'waiting'
      ? line([pt(c - size * 0.12, size * 0.62), pt(c + size * 0.12, size * 0.62)], w, C.umberDark)
      : arc(c, size * 0.74, size * 0.14, 1.15 * Math.PI, 1.85 * Math.PI, w, C.umberDark);
  // the sore throat: a scarf round the chin, gone once the line can be sung
  const scarf = face === 'hoarse' ? [line([pt(size * 0.14, size * 0.8), pt(c, size * 0.93), pt(size * 0.86, size * 0.8)], size * 0.17, C.red), line([pt(size * 0.7, size * 0.86), pt(size * 0.78, size * 1.02)], size * 0.13, C.red)] : [];
  return { width: size, height: size * 1.1, parts: [ellipse(c, c, c, c, { fill: C.umberDark }), ellipse(c, c, c - size * 0.05, c - size * 0.05, { fill: C.cream }), eye(-1), eye(1), mouth, ...scarf] };
}

/**
 * What stands over the empty place after a wrong key: the sign the note has, or the way from the key played to the right one,
 * `far` when that is more than a step, and from the written note when that was played (`old-place`).
 */
export type MissMark = { readonly miss: 'sign'; readonly alter: number } | { readonly miss: Exclude<MoveMiss, 'sign'>; readonly up: boolean; readonly far: boolean };

/** A miss `size` cells across, in red on a light disc: the note's own sharp, flat or natural; an arrow the way to go, short or long; the written note with the arrow the tune moved. */
export function missMark(mark: MissMark, size: number): SharpIcon {
  const c = size / 2;
  const disc = [ellipse(c, c, c, c, { fill: C.redDark }), ellipse(c, c, c - 0.7, c - 0.7, { fill: C.cream })];
  return { width: size, height: size, parts: [...disc, ...(mark.miss === 'sign' ? signParts(mark.alter, size) : wayParts(mark.miss === 'old-place', mark.up, mark.far, size))] };
}

function signParts(alter: number, size: number): SharpPart[] {
  const at = (x: number, y: number) => pt(x * size, y * size), thin = size * 0.06, thick = size * 0.11;
  if (alter > 0) {
    return [line([at(0.41, 0.24), at(0.41, 0.8)], thin, C.redDark), line([at(0.59, 0.2), at(0.59, 0.76)], thin, C.redDark), line([at(0.3, 0.44), at(0.7, 0.36)], thick, C.redDark), line([at(0.3, 0.64), at(0.7, 0.56)], thick, C.redDark)];
  }
  if (alter < 0) return [line([at(0.4, 0.18), at(0.4, 0.78)], thin, C.redDark), line([at(0.4, 0.52), at(0.54, 0.44), at(0.63, 0.53), at(0.56, 0.66), at(0.4, 0.78)], thick * 0.8, C.redDark)];
  return [line([at(0.41, 0.2), at(0.41, 0.66)], thin, C.redDark), line([at(0.59, 0.34), at(0.59, 0.8)], thin, C.redDark), line([at(0.41, 0.42), at(0.59, 0.36)], thick, C.redDark), line([at(0.41, 0.64), at(0.59, 0.58)], thick, C.redDark)];
}

function wayParts(fromNote: boolean, up: boolean, far: boolean, size: number): SharpPart[] {
  const c = size / 2, way = up ? -1 : 1, half = size * 0.2, tall = size * 0.24;
  const reach = fromNote || far ? 0.38 : 0.2, tip = c + way * size * reach, back = tip - way * tall;
  const from = c - way * size * (fromNote ? 0.12 : reach);
  const arrow = [polygon([pt(c, tip), pt(c - half, back), pt(c + half, back)], C.redDark), line([pt(c, back), pt(c, from)], size * 0.13, C.redDark, 'butt')];
  return fromNote ? [...arrow, ellipse(c, c - way * size * 0.22, size * 0.21, size * 0.14, { fill: C.umberDark })] : arrow;
}
