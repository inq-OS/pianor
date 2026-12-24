import { C } from '../pixel/palette';
import { line, loop, pt, rect, type SharpIcon } from './shapes';

/** Whose loudness a bar shows: the student's `own` touch, a key `soft` as asked, one as soft that came after a wrong key (`late`, hollow), or one too `loud`. */
export type LoudLook = 'own' | 'soft' | 'late' | 'loud';
const INK: Readonly<Record<LoudLook, number>> = { own: C.umberDark, soft: C.leafDark, late: C.leafDark, loud: C.red };

/** How loud a key was struck as a bar that rises `share` of a box `w` by `h` cells from its foot (ft_1_83). The application layer (d338). */
export function loudBar(w: number, h: number, share: number, look: LoudLook): SharpIcon {
  const tall = Math.max(LEAST, h * share), y = h - tall, t = RIM / 2;
  return { width: w, height: h, parts: [look === 'late' ? loop([pt(t, y + t), pt(w - t, y + t), pt(w - t, h - t), pt(t, h - t)], RIM, INK.late) : rect(0, y, w, tall, INK[look])] };
}
/** How far up its box a loudness reaches, against the student's `usual` one, so soft and loud stand as far apart for every hand and keyboard. */
export const loudShare = (loudness: number, usual: number): number => Math.min(1, (USUAL * loudness) / Math.max(usual, QUIET));
const USUAL = 0.65;
/** A touch quieter than this stands lower than the usual place: there is no room for one much softer. */
const QUIET = 0.05;
/** The softest press still shows; the line of a hollow bar, in cells. */
const LEAST = 1.6;
const RIM = 0.6;

/** How loud a soft key may be: a dashed line `w` cells long over the notes to be played softly. */
export function loudLimit(w: number): SharpIcon {
  const count = Math.max(1, Math.round(w / (2 * DASH))), pitch = w / count;
  return { width: w, height: THICK, parts: Array.from({ length: count }, (_, i) => line([pt(i * pitch, THICK / 2), pt(i * pitch + pitch / 2, THICK / 2)], THICK, C.blue, 'butt')) };
}
const DASH = 2;
const THICK = 0.6;
